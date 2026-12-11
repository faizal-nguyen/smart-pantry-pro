/**
 * Manual augmentation for tables missing from the auto-generated
 * `types.ts`.
 *
 * Background: `src/integrations/supabase/types.ts` was generated when
 * the project only had 6 tables (inventory, products, recipes,
 * recipe_ingredients, recipe_conversations, shopping_list). Several
 * later migrations (20250829000001_create_meal_planning_tables.sql,
 * 20250830000002_create_contextual_system_tables.sql, ...) added 40+
 * tables that never made it back into the generated types because no
 * one re-ran `supabase gen types typescript --project-id ...` after
 * deploying them. The remote regen needs an authenticated CLI session
 * we don't have here.
 *
 * This file fills the gap *only* for the 3 tables actively consumed
 * by code that fails to compile today (`useMealPlanningAnalysis.ts`):
 *   - user_meal_preferences  (cf. 20250829000001 §95)
 *   - weekly_meal_plans      (cf. 20250830000002, plus column adds in 20250829000001)
 *   - meal_plan_entries      (cf. 20250829000001 §54)
 *
 * Everything else in the codebase that calls `supabase.from(...)` on
 * other missing tables falls back to the same loosely-typed
 * generic — they were already untyped before this file existed, so
 * nothing regresses.
 *
 * When the user runs `supabase login` + `supabase gen types typescript
 * --project-id jwoxacnflphclslpqfzs > src/integrations/supabase/types.ts`,
 * delete this file — the canonical regeneration will subsume it.
 */
import type { LibraryRecipeRow, RecipeCatalogRow } from '@smart/shared';
import type { Database as BaseDatabase, Json } from './types';

// ---- user_meal_preferences ------------------------------------------
// cf. supabase/migrations/20250829000001_create_meal_planning_tables.sql §95
interface UserMealPreferencesRow {
  id: string;
  user_id: string;
  dietary_restrictions: string[];
  allergies: string[];
  cuisine_preferences: string[];
  cooking_skill_level: 'beginner' | 'intermediate' | 'advanced';
  max_prep_time: number;
  max_cook_time: number;
  busy_days: string[];
  family_size: number;
  weekly_budget: number;
  strict_budget_mode: boolean;
  nutritional_goals: Json;
  equipment_available: string[];
  prefer_local: boolean;
  organic_preference: 'none' | 'some' | 'all';
  max_trip_frequency: number;
  created_at: string;
  updated_at: string;
}

type UserMealPreferencesInsert = {
  id?: string;
  user_id: string;
  dietary_restrictions?: string[];
  allergies?: string[];
  cuisine_preferences?: string[];
  cooking_skill_level?: 'beginner' | 'intermediate' | 'advanced';
  max_prep_time?: number;
  max_cook_time?: number;
  busy_days?: string[];
  family_size?: number;
  weekly_budget?: number;
  strict_budget_mode?: boolean;
  nutritional_goals?: Json;
  equipment_available?: string[];
  prefer_local?: boolean;
  organic_preference?: 'none' | 'some' | 'all';
  max_trip_frequency?: number;
  created_at?: string;
  updated_at?: string;
};

type UserMealPreferencesUpdate = Partial<UserMealPreferencesInsert>;

// ---- weekly_meal_plans ----------------------------------------------
// Base in 20250830000002_create_contextual_system_tables.sql, columns
// extended in 20250829000001_create_meal_planning_tables.sql.
interface WeeklyMealPlansRow {
  id: string;
  user_id: string;
  week_start_date: string;
  status: string;
  family_size: number | null;
  dietary_restrictions: string[] | null;
  nutritional_summary: Json | null;
  shopping_list: Json | null;
  alternative_options: Json | null;
  created_at: string;
  updated_at: string;
}

type WeeklyMealPlansInsert = {
  id?: string;
  user_id: string;
  week_start_date: string;
  status?: string;
  family_size?: number | null;
  dietary_restrictions?: string[] | null;
  nutritional_summary?: Json | null;
  shopping_list?: Json | null;
  alternative_options?: Json | null;
  created_at?: string;
  updated_at?: string;
};

type WeeklyMealPlansUpdate = Partial<WeeklyMealPlansInsert>;

// ---- meal_plan_entries ----------------------------------------------
// cf. supabase/migrations/20250829000001_create_meal_planning_tables.sql §54
interface MealPlanEntriesRow {
  id: string;
  meal_plan_id: string;
  day_of_week: number;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  recipe_id: string | null;
  recipe_reference: Json | null;
  recipe_name: string;
  servings: number;
  estimated_cost: number;
  prep_time: number;
  cook_time: number;
  nutritional_info: Json;
  required_ingredients: Json;
  missing_ingredients: Json;
  notes: string | null;
  preparation_tips: Json;
  confidence: number;
  created_at: string;
  /** V11-01 E1 (20261124090000): what the meal plans changed this many times; written by its trigger. */
  version: number;
  /** The consume_recipe command that cooked this meal; written and cleared by the stock commands only. */
  cooked_command_id: string | null;
  /** V11-01 E3 (20261126090000): the meal a leftover comes from; written by update_menu only. */
  leftover_of: string | null;
}

type MealPlanEntriesInsert = {
  id?: string;
  meal_plan_id: string;
  day_of_week: number;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  recipe_id?: string | null;
  recipe_reference?: Json | null;
  recipe_name: string;
  servings?: number;
  estimated_cost?: number;
  prep_time?: number;
  cook_time?: number;
  nutritional_info?: Json;
  required_ingredients?: Json;
  missing_ingredients?: Json;
  notes?: string | null;
  preparation_tips?: Json;
  confidence?: number;
  created_at?: string;
};

type MealPlanEntriesUpdate = Partial<MealPlanEntriesInsert>;

// ---- media_assets ---------------------------------------------------
// cf. supabase/migrations/20260507130000_create_media_assets.sql (PRP-220.24 §5.3)
type MediaAssetKind =
  | 'thumbnail'
  | 'cover'
  | 'image'
  | 'video'
  | 'audio'
  | 'transcript'
  | 'embed_snapshot';

type MediaAssetOrigin =
  | 'source_link'
  | 'official_embed'
  | 'thumbnail_snapshot'
  | 'user_upload'
  | 'personal_archive_upload'
  | 'permitted_download'
  | 'generated';

type MediaRightsStatus =
  | 'link_only'
  | 'user_provided'
  | 'platform_embed'
  | 'licensed'
  | 'unknown'
  | 'blocked';

type MediaRightsBasis =
  | 'created_by_user'
  | 'user_has_permission'
  | 'platform_native_download'
  | 'personal_backup'
  | 'licensed';

type MediaStorageProvider = 'cloudinary' | 'supabase' | 's3' | 'external';

interface MediaAssetsRow {
  id: string;
  user_id: string;
  import_id: string | null;
  recipe_id: string | null;
  kind: MediaAssetKind;
  origin: MediaAssetOrigin;
  rights_status: MediaRightsStatus;
  rights_basis: MediaRightsBasis | null;
  rights_policy_version: string | null;
  rights_attested_at: string | null;
  storage_provider: MediaStorageProvider | null;
  storage_bucket: string | null;
  storage_key: string | null;
  public_url: string | null;
  source_url: string | null;
  mime_type: string | null;
  byte_size: number | null;
  duration_seconds: number | null;
  width: number | null;
  height: number | null;
  checksum_sha256: string | null;
  derived_from_media_asset_id: string | null;
  metadata: Json;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

type MediaAssetsInsert = {
  id?: string;
  user_id: string;
  import_id?: string | null;
  recipe_id?: string | null;
  kind: MediaAssetKind;
  origin: MediaAssetOrigin;
  rights_status: MediaRightsStatus;
  rights_basis?: MediaRightsBasis | null;
  rights_policy_version?: string | null;
  rights_attested_at?: string | null;
  storage_provider?: MediaStorageProvider | null;
  storage_bucket?: string | null;
  storage_key?: string | null;
  public_url?: string | null;
  source_url?: string | null;
  mime_type?: string | null;
  byte_size?: number | null;
  duration_seconds?: number | null;
  width?: number | null;
  height?: number | null;
  checksum_sha256?: string | null;
  derived_from_media_asset_id?: string | null;
  metadata?: Json;
  deleted_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

type MediaAssetsUpdate = Partial<MediaAssetsInsert>;

// ---- media_jobs -----------------------------------------------------
// cf. supabase/migrations/20260507130001_create_media_jobs.sql (PRP-220.24 §5.4 + §5.14)
type MediaJobType = 'thumbnail' | 'transcode' | 'transcript' | 'scan' | 'delete';
type MediaJobStatus = 'queued' | 'running' | 'done' | 'failed';

interface MediaJobsRow {
  id: string;
  user_id: string;
  media_asset_id: string | null;
  job_type: MediaJobType;
  status: MediaJobStatus;
  locked_at: string | null;
  locked_by: string | null;
  error_code: string | null;
  error_message: string | null;
  attempts: number;
  idempotency_key: string | null;
  metadata: Json;
  created_at: string;
  updated_at: string;
}

type MediaJobsInsert = {
  id?: string;
  user_id: string;
  media_asset_id?: string | null;
  job_type: MediaJobType;
  status?: MediaJobStatus;
  locked_at?: string | null;
  locked_by?: string | null;
  error_code?: string | null;
  error_message?: string | null;
  attempts?: number;
  idempotency_key?: string | null;
  metadata?: Json;
  created_at?: string;
  updated_at?: string;
};

type MediaJobsUpdate = Partial<MediaJobsInsert>;

// V10-01 additions are derived from the local migration, not a production type regeneration.
type WithStockFields<T extends 'inventory' | 'shopping_list'> = {
  Row: BaseDatabase['public']['Tables'][T]['Row'] & { unit: string | null; stock_version: number };
  Insert: BaseDatabase['public']['Tables'][T]['Insert'] & { unit?: string | null; stock_version?: number };
  Update: BaseDatabase['public']['Tables'][T]['Update'] & { unit?: string | null; stock_version?: number };
  Relationships: BaseDatabase['public']['Tables'][T]['Relationships'];
};
// Local migration contract V10-03; this is not generated from the remote database.
type LotMetadata={ date_kind:'use_by'|'best_before'|'unknown';quantity_quality:'measured'|'estimated'|'unknown' };
// V11-05 E3 (20261130150000): derived by the database from the location text, never written by the app.
type LotLocation={ location_id:string|null };
// V11-05 E4 (20261201150000): the day a lot was opened; the day it entered its kind of location (database only).
type LotDates={ opened_at:string|null; stored_since:string|null };
type WithLotMetadata={
  Row:WithStockFields<'inventory'>['Row'] & LotMetadata & LotLocation & LotDates;
  Insert:WithStockFields<'inventory'>['Insert'] & Partial<LotMetadata> & Partial<Pick<LotDates,'opened_at'>>;
  Update:WithStockFields<'inventory'>['Update'] & Partial<LotMetadata> & Partial<Pick<LotDates,'opened_at'>>;
  Relationships:WithStockFields<'inventory'>['Relationships'];
};
type CatalogRow = RecipeCatalogRow & {
  ingredients_json: Json; nutrition_json: Json; normalized_title: string | null;
  rest_time: number; meal_type?: string | null; calories_per_serving: number | null;
  quality_score: number; import_count: number; total_cook_time: number | null;
};
type UserLibraryRow = Omit<LibraryRecipeRow,'catalog_recipe' | 'custom_modifications' | 'custom_ingredients_json'> & {
  custom_ingredients_json: Json | null; custom_modifications: Json;
  personal_tags: string[]; collections: string[]; added_date: string; last_cooked_date: string | null;
  times_cooked: number; is_shared: boolean; shared_with: string[];
};
// V11-05 E6 (D9): the price of the whole line, written by shopping_update only; null means unknown.
// The review mark is null on a row an undo put back from a snapshot older than the column (read as false).
type ShoppingLinePrice = { estimated_line_price: number | null; line_price_review: boolean | null };
type ShoppingListTable = {
  Row: WithStockFields<'shopping_list'>['Row'] & ShoppingLinePrice;
  Insert: WithStockFields<'shopping_list'>['Insert'] & Partial<ShoppingLinePrice>;
  Update: WithStockFields<'shopping_list'>['Update'] & Partial<ShoppingLinePrice>;
  Relationships: WithStockFields<'shopping_list'>['Relationships'];
};
type LooseTable<Row,RequiredKeys extends keyof Row = never> = {
  Row: Row; Insert: Partial<Row> & Pick<Row,RequiredKeys>; Update: Partial<Row>; Relationships: [];
};

// ---- Augmented Database type ----------------------------------------

export type Database = Omit<BaseDatabase, 'public'> & {
  public: Omit<BaseDatabase['public'], 'Tables' | 'Functions'> & {
    // Refonte (20261211120000): a recipe and its ingredients saved together, under the caller's rights.
    Functions: {
      update_recipe_with_ingredients: {
        Args: { p_recipe_id: string; p_expected_updated_at: string; p_recipe: Json; p_ingredients: Json };
        Returns: Json;
      };
    };
    Tables: Omit<BaseDatabase['public']['Tables'],'inventory' | 'shopping_list'> & {
      inventory: WithLotMetadata;
      shopping_list: ShoppingListTable;
      recipes_catalog: LooseTable<CatalogRow,'title' | 'ingredients_json'>;
      user_recipes: Omit<LooseTable<UserLibraryRow,'user_id'>,'Relationships'> & { Relationships: [{ foreignKeyName: 'user_recipes_recipe_id_fkey'; columns: ['recipe_id']; isOneToOne: false; referencedRelation: 'recipes_catalog'; referencedColumns: ['id'] }] };
      stock_commands: LooseTable<{ user_id: string; command_id: string; command_type: string; payload_version: number; payload: Json; result: Json; reverses_command_id: string | null; created_at: string },'user_id' | 'command_id' | 'command_type' | 'payload_version' | 'payload'>;
      stock_movements: LooseTable<{ id: string; user_id: string; command_id: string; inventory_id: string; delta: number; unit: string; version_after: number; snapshot: Json; source_shopping: Json | null; created_at: string }>;
      stock_context_versions: LooseTable<{ user_id: string; revision: number }>;
      user_collections: LooseTable<{ id: string; user_id: string; name: string; description: string | null; color: string | null; icon: string | null; created_at: string; updated_at: string },'user_id' | 'name'>;
      recipe_collections: LooseTable<{ id: string; user_id: string; name: string; description: string | null; is_public: boolean; created_at: string; updated_at: string },'user_id' | 'name'>;
      routine_recipe_favorites: LooseTable<{ user_id:string; recipe_id:string; recipe_source:'auto'|'recipes'|'user_recipes'|'recipes_catalog'; created_at:string },'user_id'|'recipe_id'|'recipe_source'>;
      user_product_photos: LooseTable<{ user_id: string; product_id: string; photo_path: string; updated_at: string },'user_id' | 'product_id' | 'photo_path'>;
      mobile_routine_preferences: LooseTable<{ user_id: string; introduction: 'new'|'stock'|'recipe'|'done'|'skipped'; stock_view:'list'|'grid'; aisle_order:string[]|null; updated_at:string },'user_id'>;
      // V11-01 (20261125090000): « Je l'ai déjà », an ingredient name linked to a product of the account's stock.
      ingredient_product_links: LooseTable<{ user_id: string; ingredient_key: string; product_id: string; created_at: string; updated_at: string },'user_id' | 'ingredient_key' | 'product_id'>;
      // V11-05 E3 (20261130150000, 20261130150100): the account's locations and product settings, written under RLS.
      storage_locations: LooseTable<{ id: string; user_id: string; name: string; name_key: string; kind: 'fridge'|'freezer'|'pantry'|'other'; sort_order: number; created_at: string },'user_id' | 'name'>;
      // V11-05 E4 (20261201150000): the account's own duration after opening, and the marker hidden.
      pantry_product_settings: LooseTable<{ user_id: string; product_id: string; is_staple: boolean; min_quantity: number | null; min_unit: string | null; opened_shelf_life_days: number | null; conservation_hidden: boolean; settings_version: number; created_at: string; updated_at: string },'user_id' | 'product_id'>;
      user_meal_preferences: {
        Row: UserMealPreferencesRow;
        Insert: UserMealPreferencesInsert;
        Update: UserMealPreferencesUpdate;
        Relationships: [];
      };
      weekly_meal_plans: {
        Row: WeeklyMealPlansRow;
        Insert: WeeklyMealPlansInsert;
        Update: WeeklyMealPlansUpdate;
        Relationships: [];
      };
      meal_plan_entries: {
        Row: MealPlanEntriesRow;
        Insert: MealPlanEntriesInsert;
        Update: MealPlanEntriesUpdate;
        Relationships: [
          {
            foreignKeyName: 'meal_plan_entries_meal_plan_id_fkey';
            columns: ['meal_plan_id'];
            isOneToOne: false;
            referencedRelation: 'weekly_meal_plans';
            referencedColumns: ['id'];
          },
        ];
      };
      media_assets: {
        Row: MediaAssetsRow;
        Insert: MediaAssetsInsert;
        Update: MediaAssetsUpdate;
        Relationships: [
          {
            foreignKeyName: 'media_assets_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'media_assets_import_id_fkey';
            columns: ['import_id'];
            isOneToOne: false;
            referencedRelation: 'social_recipe_imports';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'media_assets_recipe_id_fkey';
            columns: ['recipe_id'];
            isOneToOne: false;
            referencedRelation: 'recipes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'media_assets_derived_from_fkey';
            columns: ['derived_from_media_asset_id'];
            isOneToOne: false;
            referencedRelation: 'media_assets';
            referencedColumns: ['id'];
          },
        ];
      };
      media_jobs: {
        Row: MediaJobsRow;
        Insert: MediaJobsInsert;
        Update: MediaJobsUpdate;
        Relationships: [
          {
            foreignKeyName: 'media_jobs_media_asset_id_fkey';
            columns: ['media_asset_id'];
            isOneToOne: false;
            referencedRelation: 'media_assets';
            referencedColumns: ['id'];
          },
        ];
      };
    };
  };
};

// Re-export discriminator types so service code can reuse them
// without re-declaring the unions.
export type {
  Json,
  MediaAssetKind,
  MediaAssetOrigin,
  MediaRightsStatus,
  MediaRightsBasis,
  MediaStorageProvider,
  MediaJobType,
  MediaJobStatus,
};
