#!/usr/bin/env python3
"""Real PostgreSQL test of the V11-03 E0 reference queries (supabase/checks/v11-03-e0-*.sql),
in two disposable local databases.

`reduced` holds only the tables the main query reads, with the fewest columns: no stored facets,
no catalog visibility, no optional table, and a difficulty kept as text. Both files must run there without an error, report what is
absent, and count what is there. `full` holds the production shapes, the optional tables but one,
and fictive rows whose every count is known: each key is compared with it. Both files are sent as
one query, as the Supabase SQL editor sends them: read-only, and never a title, a note, a collection
name, a review text or an identifier in the output. Uses the local test server described in
docs/implementations/V10-01.md (Unix socket only, never TCP, never an existing database).
"""
import json
import os
from pathlib import Path
import re
import subprocess
import uuid

ROOT = Path(__file__).resolve().parents[1]
PSQL = os.environ.get("V10_TEST_PSQL", "/opt/homebrew/opt/postgresql@16/bin/psql")
SOCKET = "/private/tmp/smart-grocery-v10-pg"
PORT = "55438"
SUFFIX = uuid.uuid4().hex[:12]
REDUCED, FULL = "v1103e0_reduced_" + SUFFIX, "v1103e0_full_" + SUFFIX
REFERENCE = ROOT / "supabase/checks/v11-03-e0-reference.sql"
OPTIONAL = ROOT / "supabase/checks/v11-03-e0-optional.sql"
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.I)
checks = 0

A, B, C = "00000000-0000-4000-8000-00000000000a", "00000000-0000-4000-8000-00000000000b", "00000000-0000-4000-8000-00000000000c"
P1, P2 = "10000000-0000-4000-8000-000000000001", "10000000-0000-4000-8000-000000000002"
R1, R2, R3, R4 = (f"30000000-0000-4000-8000-00000000000{n}" for n in range(1, 5))
C1, C2, C3 = (f"40000000-0000-4000-8000-00000000000{n}" for n in range(1, 4))
U1, U2, U3 = (f"50000000-0000-4000-8000-00000000000{n}" for n in range(1, 4))
RC1, RC2, RC3 = (f"60000000-0000-4000-8000-00000000000{n}" for n in range(1, 4))

REDUCED_FIXTURE = f"""
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE TABLE public.recipes (id uuid PRIMARY KEY, user_id uuid, name text, prep_time integer, difficulty text);
CREATE TABLE public.recipe_ingredients (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), recipe_id uuid, ingredient_name text);
CREATE TABLE public.recipes_catalog (id uuid PRIMARY KEY, title text, ingredients_json jsonb);
CREATE TABLE public.user_recipes (id uuid PRIMARY KEY, user_id uuid, recipe_id uuid);
CREATE TABLE public.routine_recipe_favorites (user_id uuid, recipe_id uuid, recipe_source text);
CREATE TABLE public.recipe_interactions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, metadata jsonb, created_at timestamptz DEFAULT now());
CREATE TABLE public.cooking_journal_entries (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid);
CREATE TABLE public.inventory (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid);
INSERT INTO auth.users VALUES ('{A}');
INSERT INTO public.recipes VALUES ('{R1}', '{A}', 'SENTINELLE-TITRE', 10, 'facile');
INSERT INTO public.recipe_ingredients(recipe_id, ingredient_name) VALUES ('{R1}', 'SENTINELLE-INGREDIENT');
INSERT INTO public.recipes_catalog VALUES ('{C1}', 'SENTINELLE-CATALOGUE', '[]');
INSERT INTO public.user_recipes VALUES ('{U1}', '{A}', '{C1}');
INSERT INTO public.inventory(user_id) VALUES ('{A}');
"""

FULL_FIXTURE = f"""
CREATE EXTENSION pg_trgm;
CREATE EXTENSION unaccent;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE TABLE public.products (id uuid PRIMARY KEY, name text);
CREATE TABLE public.recipes (id uuid PRIMARY KEY, user_id uuid, name text NOT NULL, is_public boolean DEFAULT false,
  prep_time integer, cook_time integer DEFAULT 0, rest_time integer DEFAULT 0, difficulty integer, meal_type text,
  cuisine_category text, tags text[] DEFAULT '{{}}', source_type text, recipe_facets jsonb DEFAULT '{{}}',
  created_at timestamptz, updated_at timestamptz);
CREATE INDEX recipes_name_trgm ON public.recipes USING gin (name gin_trgm_ops);
CREATE TABLE public.recipe_ingredients (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), recipe_id uuid NOT NULL,
  ingredient_name text NOT NULL, inventory_product_id uuid REFERENCES public.products(id));
CREATE TABLE public.recipes_catalog (id uuid PRIMARY KEY, title text NOT NULL, description text, ingredients_json jsonb NOT NULL,
  servings integer DEFAULT 4, prep_time integer DEFAULT 0, cook_time integer DEFAULT 0, rest_time integer DEFAULT 0,
  difficulty integer DEFAULT 3, tags text[] DEFAULT '{{}}', source text, meal_style text, verified_status boolean DEFAULT false,
  search_vector tsvector);
CREATE INDEX idx_recipes_catalog_search ON public.recipes_catalog USING gin (search_vector);
CREATE TABLE public.user_recipes (id uuid PRIMARY KEY, user_id uuid NOT NULL, recipe_id uuid, is_from_catalog boolean DEFAULT true,
  custom_ingredients_json jsonb, custom_modifications jsonb DEFAULT '{{}}', personal_rating integer, personal_notes text,
  collections text[] DEFAULT '{{}}', times_cooked integer DEFAULT 0);
CREATE UNIQUE INDEX v10_user_catalog_unique ON public.user_recipes (user_id, recipe_id) WHERE is_from_catalog;
CREATE TABLE public.routine_recipe_favorites (user_id uuid, recipe_id uuid, recipe_source text, PRIMARY KEY (user_id, recipe_id));
CREATE TABLE public.recipe_interactions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, metadata jsonb, created_at timestamptz DEFAULT now());
CREATE TABLE public.cooking_journal_entries (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, voided_at timestamptz);
CREATE TABLE public.inventory (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, quantity_quality text, date_kind text, expiry_date date);
CREATE TABLE public.recipe_collections (id uuid PRIMARY KEY, user_id uuid, name text, is_public boolean DEFAULT false);
CREATE TABLE public.collection_recipes (collection_id uuid, recipe_id uuid);
CREATE TABLE public.user_collections (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, name text);
CREATE TABLE public.catalog_ratings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, recipe_id uuid, rating integer, review_text text);
CREATE TABLE public.pantry_product_settings (user_id uuid, product_id uuid, equivalence_count_unit text);
ALTER TABLE public.recipes_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY catalog_read_verified ON public.recipes_catalog FOR SELECT USING (verified_status = true);
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
CREATE POLICY recipes_public_read ON public.recipes FOR SELECT USING (is_public);

INSERT INTO auth.users VALUES ('{A}'), ('{B}'), ('{C}');
INSERT INTO public.products VALUES ('{P1}', 'SENTINELLE-PRODUIT'), ('{P2}', 'SENTINELLE-PRODUIT-2');
INSERT INTO public.recipes(id, user_id, name, is_public, prep_time, cook_time, rest_time, difficulty, meal_type, cuisine_category, tags,
    source_type, recipe_facets, created_at, updated_at) VALUES
  ('{R1}', '{A}', 'SENTINELLE-TITRE', false, 10, 20, 0, 2, 'Dîner', 'Française', '{{SENTINELLE-TAG}}', 'manual',
   '{{"protein_families":["poulet"],"dietary_flags":["sans_porcin"],"generated_by":"prp-239-pr3","generated_at":"2026-05-21T00:00:00Z"}}',
   '2026-05-01', '2026-06-01'),
  ('{R2}', '{A}', 'SENTINELLE-TITRE-2', false, 0, 0, 0, 3, NULL, NULL, '{{}}', 'assistant_chef',
   '{{"protein_families":[],"dietary_flags":["vegetarien","vegan"],"generated_by":"prp-239-prd","generated_at":"2026-10-01T00:00:00Z"}}',
   '2026-10-01', '2026-10-01'),
  ('{R3}', '{B}', 'SENTINELLE-TITRE-3', true, 5, 5, 0, 3, 'lunch', 'italienne', '{{}}', 'manual', NULL, '2026-11-10', '2026-11-10'),
  ('{R4}', '{B}', 'SENTINELLE-TITRE-4', false, NULL, 0, 0, NULL, 'Petit_Déjeuner', NULL, '{{}}', 'manual', '{{}}', '2026-11-20', '2026-11-20');
INSERT INTO public.recipe_ingredients(recipe_id, ingredient_name, inventory_product_id) VALUES
  ('{R1}', 'SENTINELLE-INGREDIENT', '{P1}'), ('{R1}', 'SENTINELLE-INGREDIENT', '{P2}'), ('{R1}', 'SENTINELLE-INGREDIENT', NULL),
  ('{R3}', 'SENTINELLE-INGREDIENT', '{P1}');
INSERT INTO public.recipes_catalog(id, title, description, ingredients_json, servings, prep_time, cook_time, rest_time, difficulty, tags,
    source, meal_style, verified_status, search_vector) VALUES
  ('{C1}', 'SENTINELLE-CATALOGUE', 'SENTINELLE-DESCRIPTION', '[{{"name":"SENTINELLE-A"}},{{"ingredient_name":"SENTINELLE-B","quantity":1}}]',
   4, 0, 0, 0, 3, '{{Dinner}}', 'scraping', NULL, true, to_tsvector('simple', 'sentinelle')),
  ('{C2}', 'SENTINELLE-CATALOGUE-2', NULL, '["SENTINELLE-SEL"]', 2, 15, 30, 0, 4, '{{}}', 'partnership', 'quick', true, NULL),
  ('{C3}', 'SENTINELLE-CATALOGUE-3', NULL, '[]', 4, 10, 10, 0, 3, '{{}}', 'community', NULL, false, NULL);
INSERT INTO public.user_recipes(id, user_id, recipe_id, is_from_catalog, custom_ingredients_json, personal_rating, personal_notes,
    collections, times_cooked) VALUES
  ('{U1}', '{A}', '{C1}', true, NULL, 5, 'SENTINELLE-NOTE', '{{SENTINELLE-COLLECTION,Soirs}}', 2),
  ('{U2}', '{A}', '{C3}', true, '[]', 4, NULL, '{{}}', 0),
  ('{U3}', '{A}', NULL, false, '[{{"name":"SENTINELLE-PERSO"}}]', 3, 'SENTINELLE-NOTE-2', '{{Soirs}}', 0);
INSERT INTO public.routine_recipe_favorites VALUES
  ('{A}', '{R1}', 'recipes'), ('{A}', '{U2}', 'user_recipes'), ('{A}', '{C1}', 'recipes_catalog'),
  ('{A}', gen_random_uuid(), 'auto'), ('{B}', '{R1}', 'recipes');
INSERT INTO public.recipe_interactions(user_id, metadata, created_at) VALUES
  ('{A}', '{{"library_lifecycle":true,"action":"queue"}}', now() - interval '1 day'),
  ('{A}', '{{"library_lifecycle":true,"action":"shown"}}', now() - interval '2 days'),
  ('{A}', '{{"library_lifecycle":true,"action":"viewed"}}', now() - interval '3 days'),
  ('{A}', '{{"source":"suggestion"}}', now()),
  ('{B}', '{{"library_lifecycle":true,"action":"cooked"}}', now() - interval '40 days');
INSERT INTO public.cooking_journal_entries(user_id, voided_at) VALUES ('{A}', NULL), ('{A}', NULL), ('{A}', now());
INSERT INTO public.inventory(user_id, quantity_quality, date_kind, expiry_date) VALUES
  ('{A}', 'measured', 'use_by', '2026-12-10'), ('{A}', 'unknown', 'unknown', NULL), ('{B}', 'estimated', 'unknown', '2026-12-12');
INSERT INTO public.recipe_collections VALUES
  ('{RC1}', '{A}', 'SENTINELLE-COLLECTION', true), ('{RC2}', '{A}', 'SENTINELLE-COLLECTION-2', false), ('{RC3}', '{B}', 'SENTINELLE-COLLECTION-3', false);
INSERT INTO public.collection_recipes VALUES ('{RC1}', '{R1}'), ('{RC1}', '{R3}'), ('{RC3}', '{R1}');
INSERT INTO public.user_collections(user_id, name) VALUES ('{A}', 'Soirs'), ('{A}', 'SENTINELLE-VIDE');
INSERT INTO public.catalog_ratings(user_id, recipe_id, rating, review_text) VALUES ('{A}', '{C1}', 5, 'SENTINELLE-AVIS'), ('{B}', '{C2}', 3, NULL);
INSERT INTO public.pantry_product_settings VALUES ('{A}', '{P1}', 'boîte'), ('{A}', '{P2}', NULL);
"""


def command(database):
    return [PSQL, "-X", "-q", "-A", "-t", "-h", SOCKET, "-p", PORT, "-d", database, "-v", "ON_ERROR_STOP=1"]


def run(sql, *, database):
    result = subprocess.run(command(database), input=sql, text=True, capture_output=True)
    assert result.returncode == 0, result.stderr
    return result.stdout.strip()


def check(label, condition):
    global checks
    assert condition, label
    checks += 1


def query(path, database):
    """One query string, as the Supabase SQL editor sends the whole file; nothing in it may leak."""
    result = subprocess.run(command(database) + ["-c", path.read_text()], text=True, capture_output=True)
    assert result.returncode == 0, result.stderr
    check(f"{path.name} returns no row content", "SENTINELLE" not in result.stdout.upper())
    check(f"{path.name} returns no identifier", not UUID.search(result.stdout))
    report = json.loads(result.stdout)
    check(f"{path.name} runs in a read-only transaction", report["read_only"] is True)
    return report


def expect(report, expected, path=""):
    """Every expected key, nested, equal to the report's value."""
    for key, value in expected.items():
        assert key in report, f"{path}{key} missing"
        if isinstance(value, dict):
            expect(report[key], value, f"{path}{key}.")
        else:
            check(f"{path}{key} = {value!r} (got {report[key]!r})", report[key] == value)


def reduced():
    run(REDUCED_FIXTURE, database=REDUCED)
    report = query(REFERENCE, REDUCED)
    expect(report, {
        "a_comptes": {"accounts": 1, "with_own_recipes": 1, "with_user_recipes": 1, "with_lots": 1},
        "b_perimetre": {"recipes_rows": 1, "recipes_public": 0, "catalog_rows": 1, "catalog_visible": 0,
                        "saved_catalog_max": 1, "saved_catalog_not_visible_max": 1, "postgrest_db_max_rows": None},
        "c_facettes_recipes": {"facets_object": 0, "with_ingredients": 1, "with_ingredients_no_families_key": 1},
        "d_durees": {"recipes": {"unknown": 1}},
        # A difficulty kept as text (a column changed outside the migrations) reads unknown, never an error.
        "e_difficulte": {"recipes": {"null": 1, "d3": 0}},
        "i_collections_notes_favoris": {"favorites_total": 0, "d5_candidates_total": 0, "recipes_is_favorite_true": 0},
        "j_historique_stock": {"lifecycle_rows_total": 0, "journal_active_total": 0, "lots_total": 1,
                               "lots_quality": {"unknown": 1, "measured": 0}},
        "k_schema": {"catalog_col_verified_status": False, "recipes_col_recipe_facets": False, "user_recipes_col_collections": False,
                     "table_recipe_collections": False, "table_pantry_product_settings": False,
                     "catalog_read_policies": 0, "user_recipes_unique_saved_index": False},
    })
    optional = query(OPTIONAL, REDUCED)["tables"]
    check("without any optional table, each is reported absent, with no count",
          all(item == {"present": False, "rows": None, "accounts": None, "max_per_account": None, "extra": None, "extra2": None}
              for item in optional.values()) and len(optional) == 6)


def full():
    run(FULL_FIXTURE, database=FULL)
    report = query(REFERENCE, FULL)
    expect(report, {
        "query": "v11-03-e0-reference",
        "a_comptes": {"accounts": 3, "with_own_recipes": 2, "with_user_recipes": 1, "with_lots": 2,
                      "owning_public_recipes": 1, "recipes_owner_not_an_account": 0},
        "b_perimetre": {"recipes_rows": 4, "recipes_public": 1, "own_max": 2, "public_of_others_max": 1,
                        "user_recipes_rows": 3, "user_recipes_max": 3, "user_recipes_custom_max": 1,
                        "catalog_rows": 3, "catalog_visible": 2, "saved_catalog_max": 2, "saved_catalog_visible_max": 1,
                        "saved_catalog_not_visible_max": 1, "saved_catalog_twice_max": 0,
                        "cards_today_max": 8, "cards_dedup_max": 7, "cards_personal_max": 5,
                        "engine_own_over_1000": 0, "engine_user_recipes_over_1000": 0, "engine_catalog_over_200": False,
                        "client_recipes_read_max": 3},
        "c_facettes_recipes": {"facets_object": 2, "with_ingredients": 2, "families_nonempty": 1,
                               "with_ingredients_no_families_key": 1, "generated_pr3": 1, "generated_prd_assistant": 1,
                               "generated_other": 0, "no_generator": 2, "updated_after_generation": 1,
                               "created_after_last_pr3": 3, "source_assistant_chef": 1, "vegetarien_flag_without_ingredients": 1},
        "d_durees": {
            "recipes": {"known": 2, "zero": 1, "unknown": 1, "zero_created_before_2026_11_06": 1,
                        "le_15": 1, "le_30": 1, "le_60": 0, "gt_60": 0},
            "catalog_visible": {"known": 1, "zero": 1, "unknown": 0, "default_signature": 1, "le_60": 1,
                                "zero_by_source": {"scraping": 1, "partnership": 0, "none": 0}},
            "user_recipes": {"custom_structurally_unknown": 1, "catalog_known": 0, "catalog_zero": 1, "catalog_not_visible": 1}},
        "e_difficulte": {
            "recipes": {"d1": 0, "d2": 1, "d3": 2, "d4": 0, "d5": 0, "null": 1},
            "catalog_visible": {"d3": 1, "d4": 1, "null": 0, "d3_default_signature": 1}},
        "f_repas_cuisine": {"recipes_meal_known": 3, "recipes_meal_distinct": 3, "recipes_meal_lunch": 1, "recipes_meal_dinner": 1,
                            "recipes_meal_main_other": 0, "recipes_meal_breakfast_group": 1, "recipes_meal_snack_group": 0,
                            "recipes_cuisine_known": 2, "recipes_cuisine_distinct": 2, "catalog_meal_known": 0,
                            "catalog_cuisine_known": 0, "catalog_meal_style_known": 1, "catalog_tags_nonempty": 1,
                            "catalog_meal_word_in_tags": 1},
        "g_recherche": {"catalog_visible_search_vector": 1, "catalog_search_trigger": False, "catalog_search_gin_index": True,
                        "trigram_indexes_recipe_tables": 1, "ext_pg_trgm": True, "ext_unaccent": True,
                        "recipes_tags_nonempty": 1, "user_recipes_personal_tags_nonempty": 0},
        "h_ingredients": {"recipes_without_rows": 2, "recipes_p50": 1, "recipes_p95": 3, "recipes_max": 3, "rows_total": 4,
                          "rows_linked_product": 3, "linked_products_visible_max": 2, "catalog_not_array": 0, "catalog_empty": 0,
                          "catalog_p50": 1, "catalog_p95": 2,
                          "catalog_elements": {"total": 3, "object_name": 1, "object_ingredient_name": 1, "string": 1,
                                               "with_quantity": 1, "with_product_id": 0},
                          "user_recipes_source": {"override": 0, "custom": 2, "catalog_visible": 1, "none": 0,
                                                  "effective_without_ingredients": 1}},
        "i_collections_notes_favoris": {"user_recipes_with_collections": 2, "collection_memberships": 3,
                                        "collection_names_max_per_account": 2,
                                        "rating": {"r1": 0, "r2": 0, "r3": 1, "r4": 1, "r5": 1, "null": 0},
                                        "d5_candidates_total": 1, "d5_candidates_max": 1, "d5_candidates_fav_on_catalog_id": 1,
                                        "personal_notes_nonempty": 2, "personal_notes_shown_as_description": 1,
                                        "personal_notes_hidden_today": 1, "favorites_total": 5, "favorites_max_per_account": 4,
                                        "favorites_by_source": {"auto": 1, "recipes": 2, "user_recipes": 1, "recipes_catalog": 1},
                                        "favorites_unresolvable": 2, "favorites_catalog_id_with_saved_copy": 1,
                                        "recipes_is_favorite_true": 0, "user_recipes_times_cooked_positive": 1},
        "j_historique_stock": {"lifecycle_rows_total": 4, "lifecycle_rows_max": 3, "lifecycle_rows_30d_max": 3,
                               "lifecycle_days_to_20000_min": 199970,
                               "lifecycle_by_action": {"queue": 1, "unqueue": 0, "shown": 1, "viewed": 1, "cooked": 1, "other": 0},
                               "lifecycle_first_row_age_days": 40, "interactions_rows_max": 4,
                               "journal_active_total": 2, "journal_voided_total": 1, "journal_active_max": 2,
                               "journal_accounts_over_200": 0, "lots_total": 3, "lots_max": 2,
                               "lots_quality": {"measured": 1, "estimated": 1, "unknown": 1, "dated_known_kind": 1,
                                                "measured_and_dated": 1}},
        "k_schema": {"catalog_col_meal_type": False, "catalog_col_cuisine_category": False, "catalog_col_verified_status": True,
                     "catalog_col_recipe_facets": False, "user_recipes_col_recipe_facets": False,
                     "user_recipes_col_collections": True, "recipes_col_recipe_facets": True, "recipes_col_is_favorite": False,
                     "table_recipe_collections": True, "table_collection_recipes": True, "table_user_collections": True,
                     "table_catalog_ratings": True, "table_recipe_reviews": False, "table_pantry_product_settings": True,
                     "catalog_read_policies": 1, "catalog_read_policy_open": False, "catalog_read_policy_verified": True,
                     "recipes_read_policies": 1, "recipes_read_policy_open": False, "user_recipes_unique_saved_index": True},
    })
    optional = query(OPTIONAL, FULL)["tables"]
    expect(optional, {
        "recipe_collections": {"present": True, "rows": 3, "accounts": 2, "max_per_account": 2, "extra": 1, "extra2": None},
        "collection_recipes": {"present": True, "rows": 3, "accounts": 2, "max_per_account": 2, "extra": 2},
        "user_collections": {"present": True, "rows": 2, "accounts": 1, "max_per_account": 2, "extra": 1, "extra2": 1},
        "catalog_ratings": {"present": True, "rows": 2, "accounts": 2, "max_per_account": 1, "extra": 1},
        "recipe_reviews": {"present": False, "rows": None, "extra": None},
        "pantry_product_settings": {"present": True, "rows": 2, "accounts": 1, "max_per_account": 2, "extra": 1},
    })


def main():
    for database in (REDUCED, FULL):
        run(f"CREATE DATABASE {database};", database="postgres")
    try:
        reduced()
        full()
    finally:
        for database in (REDUCED, FULL):
            run(f"DROP DATABASE IF EXISTS {database} WITH (FORCE);", database="postgres")
    print(f"V11-03 E0 reference queries: {checks} checks passed on real local PostgreSQL.")


if __name__ == "__main__":
    main()
