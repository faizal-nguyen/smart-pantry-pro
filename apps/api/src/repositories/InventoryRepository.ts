import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '../types/supabase.js';
import { BaseRepository } from './BaseRepository.js';
import { sanitizeSearchQuery } from '../utils/sanitization.js';
import { NotFoundError, BadRequestError } from '../utils/errors.js';

type InventoryItem = Database['public']['Tables']['inventory']['Row'];

export class InventoryRepository extends BaseRepository<InventoryItem, 'inventory'> {
  constructor(supabase: SupabaseClient<Database>) {
    super(supabase, 'inventory');
  }

  /**
   * Find items expiring soon (within specified days)
   */
  async findExpiringSoon(userId: string, withinDays: number = 7): Promise<InventoryItem[]> {
    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() + withinDays);

    const { data, error } = await this.table()
      .select('*')
      .eq('user_id', userId)
      .lte('expiration_date', expirationDate.toISOString())
      .order('expiration_date', { ascending: true });

    if (error) throw error;
    return (data || []) as InventoryItem[];
  }

  /**
   * Find items by category
   */
  async findByCategory(userId: string, category: string): Promise<InventoryItem[]> {
    const { data, error } = await this.table()
      .select('*')
      .eq('user_id', userId)
      .eq('category', category)
      .order('name', { ascending: true });

    if (error) throw error;
    return (data || []) as InventoryItem[];
  }

  /**
   * Search items by name
   * Uses sanitized query to prevent SQL injection via ILIKE
   */
  async search(userId: string, query: string): Promise<InventoryItem[]> {
    // CRITICAL: Sanitize search query to prevent SQL injection
    const sanitizedQuery = sanitizeSearchQuery(query);

    const { data, error } = await this.table()
      .select('*')
      .eq('user_id', userId)
      .ilike('name', `%${sanitizedQuery}%`)
      .order('name', { ascending: true });

    if (error) throw error;
    return (data || []) as InventoryItem[];
  }

  /**
   * Update item quantity
   */
  async updateQuantity(
    id: string,
    userId: string,
    quantityChange: number
  ): Promise<InventoryItem> {
    // First get current item
    const current = await this.findById(id, userId);
    if (!current) {
      throw new NotFoundError('Item not found');
    }

    const newQuantity = (current.quantity || 0) + quantityChange;

    if (newQuantity < 0) {
      throw new BadRequestError('Quantity cannot be negative');
    }

    return this.update(id, userId, { quantity: newQuantity });
  }
}
