import { calendarDaysUntil, findTopUpLot, normalizeIngredientName } from '@smart/shared';
/**
 * useInventory - Enhanced inventory hook with optimistic updates
 * Phase 1 Implementation: Fast UI feedback + real-time sync ready
 *
 * Features:
 * - Optimistic updates for instant UI feedback
 * - Rollback on error
 * - Real-time sync integration (via useRealtime)
 * - Voice output integration for announcements
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { voiceOutputService } from "@/services/voice/voiceOutputService";
import { dispatchAgentDbChanged, useAgentDbInvalidation } from "@/lib/agentEvents";
import { commandForIntent, executeStockCommand, finishIntent, pendingIntent } from "@/services/stockCommands";
import { useAuthSessionOptional } from "@/hooks/useAuthenticatedUser";

/**
 * Envelope `products.nutrition_json` (PRP-225, miroir
 * `apps/api/src/services/products/productTypes.ts#ProductNutritionEnvelope`).
 * Le client n'utilise que `per100g` pour le moment — c'est la base de
 * tous les calculs recette.
 */
export interface ProductNutritionEnvelope {
  source?: 'openfoodfacts' | 'manual' | 'estimated';
  per100g?: {
    energyKcal?: number;
    proteinG?: number;
    carbsG?: number;
    sugarG?: number;
    fatG?: number;
    saturatedFatG?: number;
    fiberG?: number;
    saltG?: number;
  };
  /** Open Food Facts scores of a packaged product. */
  scores?: {
    nutriScore?: 'a' | 'b' | 'c' | 'd' | 'e' | 'unknown';
    novaGroup?: 1 | 2 | 3 | 4;
  };
}

export interface Product {
  id: string;
  name: string;
  category: string;
  unit_type: string;
  barcode?: string;
  brand?: string | null;
  image_url?: string;
  nutrition_json?: ProductNutritionEnvelope | null;
  /** Open Food Facts details, when the product was found there. */
  ingredients_text?: string | null;
  allergens_json?: { allergensTags?: string[]; tracesTags?: string[] } | null;
  off_product_code?: string | null;
  enrichment_status?: 'none' | 'pending' | 'enriched' | 'ambiguous' | 'failed' | 'stale';
}

export interface InventoryItem {
  created_at?: string;
  updated_at?: string;
  id: string;
  product_id: string;
  quantity: number;
  unit?: string;
  stock_version?: number;
  date_kind?: 'use_by'|'best_before'|'unknown';
  quantity_quality?: 'measured'|'estimated'|'unknown';
  /** Owner's lot details: remaining level, opened packaging, or storage checks. */
  notes?: string | null;
  expiry_date?: string;
  /** Written as text; null for no location (V11-05 E3: the database derives the location from it). */
  location?: string | null;
  /** V11-05 E4: the day the lot was opened (never in the future); an opened lot never takes an add. */
  opened_at?: string | null;
  /** V11-05 E4: the day the lot entered its kind of location, written by the database; null before E4. */
  stored_since?: string | null;
  product?: Product;
  user_id?: string;
}

interface OptimisticState {
  pendingUpdates: Map<string, Partial<InventoryItem>>;
  pendingDeletes: Set<string>;
  pendingAdds: InventoryItem[];
}

interface UseInventoryOptions {
  enableVoiceFeedback?: boolean;
  enableOptimisticUpdates?: boolean;
}

/**
 * A correction waiting for its result renames the lot otherwise than the one retried: the name sent
 * (compared as a product name) or, when none was sent, a new name now.
 */
function renamedOtherwise(pending: { payload: { items: Array<{ product_name?: string }> } }, typed: string | undefined, rename: string | undefined): boolean {
  if (typed === undefined) return false;
  const sent = pending.payload.items[0]?.product_name;
  return sent !== undefined ? normalizeIngredientName(sent) !== normalizeIngredientName(typed) : rename !== undefined;
}

export const useInventory = (options: UseInventoryOptions = {}) => {
  const { enableVoiceFeedback = false, enableOptimisticUpdates = true } = options;
  const { user } = useAuthSessionOptional();

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const writing = useRef(false);
  const beginWrite = () => {
    if (writing.current) throw new Error('Une modification du stock est déjà en cours.');
    writing.current = true; setIsSyncing(true);
  };
  const requireOwner = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || session.user.id !== user?.id) throw new Error('Reconnectez-vous au compte qui a commencé cette action.');
  };

  // Track optimistic state for rollback
  const optimisticRef = useRef<OptimisticState>({
    pendingUpdates: new Map(),
    pendingDeletes: new Set(),
    pendingAdds: []
  });

  // Snapshot for rollback
  const snapshotRef = useRef<InventoryItem[]>([]);

  const takeSnapshot = useCallback(() => {
    snapshotRef.current = [...inventory];
  }, [inventory]);

  const rollback = useCallback(() => {
    setInventory(snapshotRef.current);
    optimisticRef.current = {
      pendingUpdates: new Map(),
      pendingDeletes: new Set(),
      pendingAdds: []
    };
  }, []);

  const fetchInventory = async () => {
    try {
      setError(null);
      const { data, error: fetchError } = await supabase
        .from('inventory')
        .select(`
          *,
          product:products(*)
        `)
        .eq('user_id', user?.id ?? '')
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      const rows = data || [];
      setInventory(rows);

    } catch (err) {
      console.error('Error fetching inventory:', err);
      setError(err instanceof Error ? err : new Error('Failed to fetch inventory'));
    }
  };

  // Perf audit 2026-05-21 — le catalogue `products` est gros (toutes les
  // recettes seedees creent des produits avec `nutrition_json`) et n'est
  // utile que pour les autocompletes / dialogs d'ajout. On le charge
  // paresseusement la premiere fois qu'un consommateur en a besoin.
  const productsLoadedRef = useRef(false);
  const productsInflightRef = useRef<Promise<void> | null>(null);

  const fetchProducts = async () => {
    if (productsInflightRef.current) return productsInflightRef.current;
    const p = (async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from('products')
          .select('*')
          .order('name');

        if (fetchError) throw fetchError;
        setProducts(data || []);
        productsLoadedRef.current = true;
      } catch (err) {
        console.error('Error fetching products:', err);
      } finally {
        productsInflightRef.current = null;
      }
    })();
    productsInflightRef.current = p;
    return p;
  };

  /**
   * Lazy-load le catalogue `products` a la demande. Idempotent : si deja
   * charge (ou en vol), no-op. A appeler depuis chaque dialog/autocomplete
   * qui consomme `products` (`useEffect(() => { void loadProducts() }, [])`).
   */
  const loadProducts = useCallback(async () => {
    if (productsLoadedRef.current) return;
    await fetchProducts();
  }, []);

  const addProduct = async (productData: Omit<Product, 'id'>) => {
    try {
      const { data, error: insertError } = await supabase
        .from('products')
        .insert([productData])
        .select()
        .single();

      if (insertError) throw insertError;

      setProducts(prev => [...prev, data]);
      return data;
    } catch (err: unknown) {
      // 2026-05-18 — recover from `idx_products_normalized_name_unique`
      // violations. The DB normalises name via
      // `lower(unaccent(trim(name)))` (migration 20260508120000).
      // Another caller (previous run, assistant, shared catalog) may
      // already own the product; we fetch and return it so the bulk
      // add stops failing on every second attempt.
      const pgError = err as { code?: string };
      if (pgError?.code === '23505') {
        const normalized = productData.name
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu, '')
          .toLowerCase()
          .trim();
        const { data: existing, error: fetchError } = await supabase
          .from('products')
          .select('*')
          .eq('normalized_name', normalized)
          .maybeSingle();
        if (!fetchError && existing) {
          setProducts(prev =>
            prev.some(p => p.id === existing.id) ? prev : [...prev, existing],
          );
          return existing;
        }
      }
      console.error('Error adding product:', err);
      throw err;
    }
  };

  /**
   * An add joins the one matching lot of its product (see findTopUpLot)
   * instead of creating a row. Lots are read fresh: bulk adds run back to back.
   * The intent survives a lost response, so a retry never adds twice.
   */
  const topUpExistingLot = async (userId: string, add: Omit<InventoryItem, 'id' | 'product'>) => {
    const { data: lots, error: lotsError } = await supabase.from('inventory').select('*, product:products(*)')
      .eq('user_id', userId).eq('product_id', add.product_id).order('created_at', { ascending: true });
    if (lotsError) throw lotsError;
    const rows = (lots ?? []) as InventoryItem[];
    // The product catalogue loads lazily: the lots carry the product unit too.
    const hit = findTopUpLot(rows.map(lot => ({ ...lot, unit: lot.unit ?? lot.product?.unit_type ?? null })),
      { quantity: add.quantity, unit: add.unit ?? rows[0]?.product?.unit_type ?? null, expiry_date: add.expiry_date, location: add.location });
    if (!hit) return null;
    const intent = `inventory-add:${hit.lot.id}`;
    const pending = await pendingIntent(intent);
    const command = pending ?? await commandForIntent('adjust_inventory', intent, { items: [{
      id: hit.lot.id, quantity: hit.total, unit: hit.lot.unit ?? '', expected_version: hit.lot.stock_version ?? 0,
    }] });
    const result = await executeStockCommand(command);
    await finishIntent(intent);
    if (pending) throw new Error('Un ajout précédent à ce lot vient d’être confirmé. Vérifie sa quantité avant d’en ajouter.');
    await fetchInventory();
    if (enableVoiceFeedback && hit.lot.product?.name) voiceOutputService.announceItemAdded(hit.lot.product.name, add.quantity, hit.lot.unit ?? '');
    return { ...hit.lot, unit: hit.lot.unit ?? undefined, quantity: hit.total, top_up_command_id: result.command_id };
  };

  const addToInventory = async (inventoryData: Omit<InventoryItem, 'id' | 'product'>): Promise<InventoryItem & { top_up_command_id?: string }> => {
    beginWrite();
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user || userData.user.id !== user?.id) throw new Error('Reconnectez-vous à ce compte pour ajouter ce lot.');
      const topUp = await topUpExistingLot(userData.user.id, { ...inventoryData, unit: inventoryData.unit ?? products.find(p => p.id === inventoryData.product_id)?.unit_type });
      if (topUp) return topUp;

      // Generate temporary ID for optimistic update
      const tempId = `temp-${Date.now()}`;
      const optimisticItem: InventoryItem = {
        ...inventoryData,
        id: tempId,
        user_id: userData.user.id,
        product: products.find(p => p.id === inventoryData.product_id)
      };

      // Optimistic add
      if (enableOptimisticUpdates) {
        takeSnapshot();
        setInventory(prev => [optimisticItem, ...prev]);
        optimisticRef.current.pendingAdds.push(optimisticItem);
      }

      const { data, error: insertError } = await supabase
        .from('inventory')
        .insert([{ ...inventoryData, unit: inventoryData.unit ?? products.find(p => p.id === inventoryData.product_id)?.unit_type, user_id: userData.user.id }])
        .select(`
          *,
          product:products(*)
        `)
        .single();

      if (insertError) {
        if (enableOptimisticUpdates) rollback();
        throw insertError;
      }

      // Replace temp item with real item
      setInventory(prev => enableOptimisticUpdates ? prev.map(item => item.id === tempId ? data : item) : [data, ...prev]);

      // Clear from pending
      optimisticRef.current.pendingAdds =
        optimisticRef.current.pendingAdds.filter(i => i.id !== tempId);

      // Voice feedback
      if (enableVoiceFeedback && data.product?.name) {
        voiceOutputService.announceItemAdded(
          data.product.name,
          inventoryData.quantity,
          data.product.unit_type
        );
      }

      dispatchAgentDbChanged(["inventory"]);

      return data;
    } catch (err) {
      console.error('Error adding to inventory:', err);
      throw err;
    } finally { writing.current = false; setIsSyncing(false); }
  };

  /**
   * One lot corrected in one adjust_inventory. `expectedVersion` is the version the caller read (the
   * quick steps keep the one of their first step); `reportError: false` leaves the refusal to the caller.
   * `product_name` (stock fix 2026-12-06) is sent only when it names another product than the lot's.
   */
  const updateInventoryItem = async (id: string, edit: Partial<InventoryItem> & { product_name?: string },
    options: { expectedVersion?: number; reportError?: boolean } = {}) => {
    const item = inventory.find(row => row.id === id);
    if (!item) throw new Error('Ce lot n’est plus disponible. Actualisez le stock.');
    const { product_name: typedName, ...updates } = edit;
    const rename = typedName !== undefined && normalizeIngredientName(typedName) !== normalizeIngredientName(item.product?.name ?? '')
      ? typedName.trim() : undefined;
    const intent = `inventory-adjust:${id}`;
    beginWrite();
    if (enableOptimisticUpdates) {
      takeSnapshot();
      setInventory(prev => prev.map(row => row.id !== id ? row
        : { ...row, ...updates, ...(rename && row.product ? { product: { ...row.product, name: rename } } : {}) }));
    }
    setIsSyncing(true);
    try {
      await requireOwner();
      const pending = await pendingIntent(intent);
      if (pending && pending.command_type !== 'adjust_inventory') throw new Error('L’action précédente reste à vérifier.');
      if (pending && (pending.payload.items[0].quantity !== (updates.quantity ?? item.quantity) || pending.payload.items[0].unit !== (updates.unit ?? item.unit ?? item.product?.unit_type ?? '') ||
        ('location' in updates && pending.payload.items[0].location !== updates.location) || ('expiry_date' in updates && pending.payload.items[0].expiry_date !== (updates.expiry_date || null)) ||
        ('date_kind' in updates && pending.payload.items[0].date_kind!==updates.date_kind) || ('quantity_quality' in updates && pending.payload.items[0].quantity_quality!==updates.quantity_quality) ||
        ('opened_at' in updates && pending.payload.items[0].opened_at!==(updates.opened_at || null)) || renamedOtherwise(pending, typedName, rename))) throw new Error('Réessayez la correction précédente avant de modifier sa saisie.');
      const command = pending ?? await commandForIntent('adjust_inventory', intent, { items: [{
        id, quantity: updates.quantity ?? item.quantity,
        unit: updates.unit ?? item.unit ?? item.product?.unit_type ?? '',
        expected_version: options.expectedVersion ?? item.stock_version ?? 0,
        ...(updates.location !== undefined ? { location: updates.location } : {}),
        ...(updates.expiry_date !== undefined ? { expiry_date: updates.expiry_date || null } : {}),
        ...(updates.date_kind!==undefined ? { date_kind:updates.date_kind } : {}),
        ...(updates.quantity_quality!==undefined ? { quantity_quality:updates.quantity_quality } : {}),
        // V11-05 E4: the day the lot was opened, or null for « pas encore ouvert ».
        ...(updates.opened_at!==undefined ? { opened_at:updates.opened_at || null } : {}),
        ...(rename !== undefined ? { product_name: rename } : {}),
      }] });
      const result = await executeStockCommand(command);
      await finishIntent(intent);
      await fetchInventory();
      return result;
    } catch (err) {
      if (enableOptimisticUpdates) rollback();
      if (options.reportError !== false) setError(err instanceof Error ? err : new Error('Correction non confirmée.'));
      throw err;
    } finally { writing.current = false; setIsSyncing(false); }
  };

  /**
   * V11-05 E5 — several lots moved or marked empty in one adjust_inventory: all or nothing, undone
   * in one undo_stock. Each lot keeps its quantity and unit unless given; it is written on the
   * version read. A response lost on the way is replayed as is; another edit waiting is settled
   * first and the user checks again, never run in place of the new one.
   */
  const adjustLots = async (changes: Array<{ id: string; quantity?: number; location?: string | null; opened_at?: string | null; expected_version?: number }>) => {
    if (!changes.length) throw new Error('Sélectionne au moins un lot.');
    if (changes.length > 100) throw new Error('Réduis la sélection à 100 lots au plus.');
    // In id order, as the command treats them: the same edit always makes the same payload.
    const items = [...changes].sort((a, b) => a.id.localeCompare(b.id)).map(change => {
      const item = inventory.find(row => row.id === change.id);
      if (!item) throw new Error('Un des lots n’est plus dans ton stock. Actualise et vérifie la sélection.');
      return {
        id: item.id, quantity: change.quantity ?? item.quantity, unit: item.unit ?? item.product?.unit_type ?? '',
        expected_version: change.expected_version ?? item.stock_version ?? 0,
        ...(change.location !== undefined ? { location: change.location } : {}),
        ...(change.opened_at !== undefined ? { opened_at: change.opened_at } : {}),
      };
    });
    const intent = 'inventory-bulk';
    beginWrite();
    if (enableOptimisticUpdates) {
      takeSnapshot();
      setInventory(prev => prev.map(row => {
        const change = changes.find(entry => entry.id === row.id);
        if (!change) return row;
        const { expected_version: _version, ...shown } = change;
        return { ...row, ...shown };
      }));
    }
    let readAgain = false;
    try {
      await requireOwner();
      const pending = await pendingIntent(intent);
      const sameRequest = pending?.command_type === 'adjust_inventory' && JSON.stringify(pending.payload.items) === JSON.stringify(items);
      const command = pending ?? await commandForIntent('adjust_inventory', intent, { items });
      const result = await executeStockCommand(command);
      await finishIntent(intent);
      await fetchInventory();
      readAgain = true;
      if (pending && !sameRequest) throw new Error('Ta modification groupée précédente vient d’être confirmée. Vérifie la sélection et confirme de nouveau.');
      return result;
    } catch (err) {
      // The stock just read is the truth: putting the snapshot back would show the state before.
      if (enableOptimisticUpdates && !readAgain) rollback();
      throw err;
    } finally { writing.current = false; setIsSyncing(false); }
  };

  /**
   * Stock fix 2026-12-06 — a lot entered by mistake, removed in one remove_inventory on the version
   * read: nothing is counted as eaten or wasted, and undo_stock puts it back whole. A response lost on
   * the way is replayed as is.
   */
  const removeInventoryItem = async (id: string, expectedVersion?: number) => {
    const item = inventory.find(row => row.id === id);
    if (!item) throw new Error('Ce lot n’est plus dans ton stock. Actualise le stock.');
    const intent = `inventory-remove:${id}`;
    beginWrite();
    if (enableOptimisticUpdates) {
      takeSnapshot();
      setInventory(prev => prev.filter(row => row.id !== id));
      optimisticRef.current.pendingDeletes.add(id);
    }
    try {
      await requireOwner();
      const pending = await pendingIntent(intent);
      if (pending && pending.command_type !== 'remove_inventory') throw new Error('L’action précédente reste à vérifier.');
      const command = pending ?? await commandForIntent('remove_inventory', intent, { items: [{ id, expected_version: expectedVersion ?? item.stock_version ?? 0 }] });
      const result = await executeStockCommand(command);
      await finishIntent(intent);
      optimisticRef.current.pendingDeletes.delete(id);
      if (enableVoiceFeedback && item.product?.name) voiceOutputService.announceItemRemoved(item.product.name);
      await fetchInventory();
      return result;
    } catch (err) {
      if (enableOptimisticUpdates) rollback();
      throw err;
    } finally { writing.current = false; setIsSyncing(false); }
  };

  /**
   * Consume an item (decrease quantity with optimistic update)
   */
  const consumeItem = async (id: string, amount: number = 1) => {
    const item = inventory.find(i => i.id === id);
    if (!item) throw new Error('Item not found');

    const intent = `inventory-consume:${id}`;
    beginWrite();
    try {
      await requireOwner();
      const pending = await pendingIntent(intent);
      if (pending && pending.command_type !== 'consume_inventory') throw new Error('L’action précédente reste à vérifier.');
      // A lost response is replayed as is. A new amount must not run in its place (audit 2026-11-07):
      // the previous one, which may already have landed, is settled first, then the user checks.
      const unit = item.unit ?? item.product?.unit_type ?? '';
      const previous = pending?.command_type === 'consume_inventory' ? pending.payload.items[0] : null;
      const sameRequest = !!previous && previous.quantity === amount && previous.unit === unit;
      const command = pending ?? await commandForIntent('consume_inventory', intent, { items: [{
        id, quantity: amount, unit, expected_version: item.stock_version ?? 0,
      }] });
      const result = await executeStockCommand(command);
      await finishIntent(intent);
      await fetchInventory();
      if (pending && !sameRequest) throw new Error('Ta consommation précédente vient d’être confirmée. Vérifie ton stock avant de recommencer.');
      return result;
    } finally { writing.current = false; setIsSyncing(false); }
  };

  /**
   * Restock an item (increase quantity with optimistic update)
   */
  const restockItem = async (id: string, amount: number = 1) => {
    const item = inventory.find(i => i.id === id);
    if (!item) throw new Error('Item not found');

    const newQuantity = item.quantity + amount;
    await updateInventoryItem(id, { quantity: newQuantity });
  };

  /**
   * Get items expiring soon
   */
  const getExpiringItems = useCallback((withinDays: number = 7): InventoryItem[] => {
    return inventory.filter(item => { const days = calendarDaysUntil(item.expiry_date); return item.quantity>0 && days != null && days>=0 && days<=withinDays; });
  }, [inventory]);

  /**
   * Search inventory
   */
  const searchInventory = useCallback((query: string): InventoryItem[] => {
    const lowerQuery = query.toLowerCase();
    return inventory.filter(item =>
      item.product?.name.toLowerCase().includes(lowerQuery) ||
      item.product?.category?.toLowerCase().includes(lowerQuery) ||
      item.location?.toLowerCase().includes(lowerQuery)
    );
  }, [inventory]);

  /**
   * Handle real-time update from other devices/users
   */
  const handleRealtimeUpdate = useCallback((payload: {
    itemId: string;
    action: string;
    item?: InventoryItem;
  }) => {
    switch (payload.action) {
      case 'add':
        if (payload.item) {
          setInventory(prev => {
            // Avoid duplicates
            if (prev.some(i => i.id === payload.item!.id)) return prev;
            return [payload.item!, ...prev];
          });
        }
        break;
      case 'update':
        if (payload.item) {
          setInventory(prev =>
            prev.map(item =>
              item.id === payload.itemId ? { ...item, ...payload.item } : item
            )
          );
        }
        break;
      case 'delete':
        setInventory(prev => prev.filter(item => item.id !== payload.itemId));
        break;
    }
  }, []);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      // Perf audit 2026-05-21 — on ne charge plus `products` au mount.
      // L'inventaire ramene deja `product:products(*)` joint pour chaque
      // ligne ; le catalogue complet n'est utile que dans les dialogs
      // (autocomplete / ajout) qui appellent `loadProducts()` a l'ouverture.
      await fetchInventory();
      setLoading(false);
    };

    loadData();
  }, [user?.id]);

  // PRP-221: refetch when the voice agent has touched inventory or
  // products (a new auto-created product cascades into name/category
  // displayed alongside inventory rows). Pour `products` on ne refetch
  // que si on l'a deja charge une fois (sinon : lazy-load au prochain
  // besoin).
  useAgentDbInvalidation(['inventory', 'products'], () => {
    const tasks: Promise<unknown>[] = [fetchInventory()];
    if (productsLoadedRef.current) tasks.push(fetchProducts());
    return Promise.all(tasks);
  });

  return {
    // Data
    inventory,
    products,
    loading,
    error,
    isSyncing,

    // Basic CRUD
    addProduct,
    addToInventory,
    updateInventoryItem,
    adjustLots,
    removeInventoryItem,

    // Enhanced operations
    consumeItem,
    restockItem,

    // Queries
    getExpiringItems,
    searchInventory,

    // Lazy catalog loader — consumers that need `products` (autocomplete,
    // bulk-add dialogs) must call this in a mount effect.
    loadProducts,

    // Sync
    refetch: () => Promise.all([fetchInventory(), fetchProducts()]),
    /** Re-reads the stock lots only, without the large product catalogue. */
    refetchInventory: fetchInventory,
    handleRealtimeUpdate,

    // Optimistic state info
    hasPendingChanges:
      optimisticRef.current.pendingUpdates.size > 0 ||
      optimisticRef.current.pendingDeletes.size > 0 ||
      optimisticRef.current.pendingAdds.length > 0
  };
};
