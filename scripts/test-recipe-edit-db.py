#!/usr/bin/env python3
"""Recipe editing: a recipe and its ingredients saved together, on real local PostgreSQL
(20261211120000_v11_update_recipe.sql).

A disposable database from the isolated test baseline (never a remote dump): the recipes and their
ingredients, the name normalization of the stock commands, then the migration, applied twice. Each
scenario says what is written and, when the save is refused, that nothing was.
"""
import importlib.util
import json
from pathlib import Path
import uuid

spec = importlib.util.spec_from_file_location("stock_tests", Path(__file__).with_name("test-v10-stock-db.py"))
stock = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stock)
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, B, ROOT, RECIPE, FLOUR = stock.A, stock.B, stock.ROOT, stock.RECIPE, stock.PRODUCT
MILK = "10000000-0000-4000-8000-000000000002"
OTHERS = "30000000-0000-4000-8000-000000000002"
MIGRATION = "20261211120000_v11_update_recipe.sql"


def apply() -> None:
    run(file=ROOT / "supabase/migrations" / MIGRATION)


def stamp(recipe: str = RECIPE) -> str:
    return run("SELECT updated_at FROM recipes WHERE id=" + literal(recipe) + ";")


def recipe_fields(recipe: str = RECIPE) -> str:
    # The helper keeps the last line of the output: a line break of the steps is written « / ».
    return run("SELECT concat_ws(' | ',name,coalesce(description,'-'),replace(instructions,E'\\n',' / '),coalesce(cuisine_category,'-'),coalesce(meal_type,'-'),"
               "prep_time,cook_time,rest_time,servings,difficulty,coalesce(nutrition_info::text,'-')) FROM recipes WHERE id=" + literal(recipe) + ";")


def ingredients(recipe: str = RECIPE) -> str:
    return run("SELECT coalesce(string_agg(concat_ws(':',order_index,ingredient_name,coalesce(trim_scale(quantity)::text,'-'),coalesce(unit,'-'),"
               "is_essential,coalesce(notes,'-'),coalesce(inventory_product_id::text,'-')),' ; ' ORDER BY order_index),'aucun')"
               " FROM recipe_ingredients WHERE recipe_id=" + literal(recipe) + ";")


def ingredient_ids(recipe: str = RECIPE) -> list:
    return run("SELECT string_agg(id::text,',' ORDER BY order_index NULLS FIRST) FROM recipe_ingredients WHERE recipe_id="
               + literal(recipe) + ";").split(",")


def snapshot(recipe: str = RECIPE) -> str:
    return stamp(recipe) + " # " + recipe_fields(recipe) + " # " + ingredients(recipe)


RECIPE_FIELDS = {"name": "Pain de campagne", "description": "Une mie serrée", "instructions": "Pétrir.\nCuire 40 min.",
                 "cuisine_category": "Française", "meal_type": "Dîner", "prep_time": 20, "cook_time": 40, "rest_time": 90,
                 "servings": 6, "difficulty": 2}


def save(recipe_fields: dict, items: list, owner: str | None = A, expected: str | None = None, recipe: str = RECIPE,
         error: str | None = None, role: str | None = None):
    sql = ("SELECT public.update_recipe_with_ingredients(" + literal(recipe) + ","
           + ("NULL" if expected == "" else literal(expected or stamp(recipe))) + "::timestamptz,"
           + literal(json.dumps(recipe_fields)) + "::jsonb," + literal(json.dumps(items)) + "::jsonb);")
    output = run(sql, owner=owner, role=role, error=error)
    return output if error else json.loads(output)


def tests() -> None:
    run("UPDATE recipes SET nutrition_info='{\"kcal\":300}' WHERE id=" + literal(RECIPE) + ";")

    def saves_everything_at_once():
        flour = ingredient_ids()[0]
        before = stamp()
        result = save(RECIPE_FIELDS, [
            {"id": flour, "ingredient_name": "  farine ", "quantity": 500, "unit": "g", "is_essential": True, "notes": None},
            {"ingredient_name": "Lait", "quantity": 0.25, "unit": "l", "is_essential": False, "notes": "tiède"},
            {"ingredient_name": "Sel", "quantity": None, "unit": "", "is_essential": True, "notes": ""},
        ])
        equal(result["recipe_id"], RECIPE)
        equal(result["ingredients"], 3)
        assert stamp() != before, "updated_at moves"
        equal(recipe_fields(), "Pain de campagne | Une mie serrée | Pétrir. / Cuire 40 min. | Française | Dîner | 20 | 40 | 90 | 6 | 2 | -")
        # Same name, case and spaces apart: the stock link stays. A new name is linked by its normalized name, or not at all.
        equal(ingredients(), "0:farine:500:g:t:-:" + FLOUR + " ; 1:Lait:0.25:l:f:tiède:" + MILK + " ; 2:Sel:-:-:t:-:-")
    check("the recipe and its ingredients are written together, in order, the stock links kept or found, the nutrition cleared",
          saves_everything_at_once)

    def renamed_ingredient_loses_its_old_link():
        ids = ingredient_ids()
        run("UPDATE recipe_ingredients SET inventory_product_id=" + literal(MILK) + " WHERE id=" + literal(ids[2]) + ";")
        save(RECIPE_FIELDS, [
            {"id": ids[0], "ingredient_name": "Farine", "quantity": 500, "unit": "g"},
            {"id": ids[2], "ingredient_name": "Fleur de sel", "quantity": 1, "unit": "pincée"},
        ])
        # « Sel » was linked to the milk by hand; renamed, it is no longer « Sel »: its link is not carried over.
        equal(ingredients(), "0:Farine:500:g:t:-:" + FLOUR + " ; 1:Fleur de sel:1:pincée:t:-:-")
    check("a renamed ingredient does not keep the link of its former name", renamed_ingredient_loses_its_old_link)

    def a_link_set_by_hand_survives_when_the_name_stays():
        ids = ingredient_ids()
        run("UPDATE recipe_ingredients SET inventory_product_id=" + literal(MILK) + " WHERE id=" + literal(ids[1]) + ";")
        save(RECIPE_FIELDS, [
            {"id": ids[0], "ingredient_name": "Farine", "quantity": 450, "unit": "g"},
            {"id": ids[1], "ingredient_name": "FLEUR DE SEL", "quantity": 1, "unit": "pincée"},
        ])
        equal(ingredients(), "0:Farine:450:g:t:-:" + FLOUR + " ; 1:FLEUR DE SEL:1:pincée:t:-:" + MILK)
    check("a link chosen earlier survives while the ingredient keeps its name", a_link_set_by_hand_survives_when_the_name_stays)

    def stale_edit_is_refused():
        before = snapshot()
        save(RECIPE_FIELDS | {"name": "Écrasé"}, [{"ingredient_name": "Rien"}], expected="2020-01-01T00:00:00Z", error="RECIPE_CHANGED")
        save(RECIPE_FIELDS | {"name": "Écrasé"}, [{"ingredient_name": "Rien"}], expected="", error="RECIPE_CHANGED")
        equal(snapshot(), before)
    check("an edit read before another change is refused, and writes nothing", stale_edit_is_refused)

    def someone_elses_recipe_is_not_found():
        mine, theirs = snapshot(), snapshot(OTHERS)
        save(RECIPE_FIELDS, [{"ingredient_name": "Rien"}], owner=B, expected=stamp(), error="RECIPE_NOT_FOUND")
        save(RECIPE_FIELDS, [{"ingredient_name": "Rien"}], owner=A, recipe=OTHERS, expected=stamp(OTHERS), error="RECIPE_NOT_FOUND")
        save(RECIPE_FIELDS, [{"ingredient_name": "Rien"}], owner=None, role="authenticated", expected=stamp(), error="NOT_AUTHENTICATED")
        save(RECIPE_FIELDS, [{"ingredient_name": "Rien"}], owner=None, role="anon", expected=stamp(), error="permission denied")
        equal(snapshot(), mine)
        equal(snapshot(OTHERS), theirs)
    check("another person's recipe, no session or the anonymous role: refused, nothing written", someone_elses_recipe_is_not_found)

    def invalid_payloads_write_nothing():
        before = snapshot()
        good = [{"ingredient_name": "Farine", "quantity": 1, "unit": "kg"}]
        refused = [
            (RECIPE_FIELDS | {"name": "  "}, good, "INVALID_RECIPE"),
            ({k: v for k, v in RECIPE_FIELDS.items() if k != "instructions"}, good, "INVALID_RECIPE"),
            ({k: v for k, v in RECIPE_FIELDS.items() if k != "servings"}, good, "INVALID_RECIPE"),
            (RECIPE_FIELDS | {"user_id": B}, good, "INVALID_RECIPE"),
            (RECIPE_FIELDS | {"servings": 0}, good, "INVALID_RECIPE"),
            (RECIPE_FIELDS | {"servings": 2.5}, good, "INVALID_RECIPE"),
            (RECIPE_FIELDS | {"servings": "4"}, good, "INVALID_RECIPE"),
            (RECIPE_FIELDS | {"difficulty": 6}, good, "INVALID_RECIPE"),
            (RECIPE_FIELDS | {"prep_time": -1}, good, "INVALID_RECIPE"),
            (RECIPE_FIELDS | {"name": "x" * 256}, good, "INVALID_RECIPE"),
            (RECIPE_FIELDS, [], "INVALID_RECIPE"),
            (RECIPE_FIELDS, [{"ingredient_name": "x"}] * 101, "INVALID_RECIPE"),
            (RECIPE_FIELDS, [{"quantity": 1}], "INVALID_INGREDIENT"),
            (RECIPE_FIELDS, [{"ingredient_name": " "}], "INVALID_INGREDIENT"),
            (RECIPE_FIELDS, [{"ingredient_name": "Farine", "recipe_id": OTHERS}], "INVALID_INGREDIENT"),
            (RECIPE_FIELDS, [{"ingredient_name": "Farine", "quantity": "1"}], "INVALID_INGREDIENT"),
            (RECIPE_FIELDS, [{"ingredient_name": "Farine", "quantity": 0}], "INVALID_QUANTITY"),
            (RECIPE_FIELDS, [{"ingredient_name": "Farine", "quantity": 100000000}], "INVALID_QUANTITY"),
            # The columns' own sizes: meal_type VARCHAR(50), unit VARCHAR(50).
            (RECIPE_FIELDS | {"meal_type": "x" * 51}, good, "INVALID_RECIPE"),
            (RECIPE_FIELDS, [{"ingredient_name": "Farine", "unit": "x" * 51}], "INVALID_INGREDIENT"),
            (RECIPE_FIELDS, [{"ingredient_name": "Farine", "quantity": -2}], "INVALID_QUANTITY"),
            # The second ingredient is refused after the first was written: the whole save is undone.
            (RECIPE_FIELDS | {"name": "À moitié"}, [{"ingredient_name": "Farine", "quantity": 1}, {"ingredient_name": ""}], "INVALID_INGREDIENT"),
        ]
        for fields, items, error in refused:
            save(fields, items, error=error)
        sql = ("SELECT public.update_recipe_with_ingredients(" + literal(RECIPE) + "," + literal(stamp()) + "::timestamptz,"
               + literal(json.dumps(RECIPE_FIELDS)) + "::jsonb,NULL);")
        run(sql, owner=A, error="INVALID_RECIPE")
        equal(snapshot(), before)
    check("a missing, blank, foreign or out-of-range field is refused, and nothing is written, even half-way",
          invalid_payloads_write_nothing)

    def optional_fields_clear():
        save(RECIPE_FIELDS | {"description": None, "cuisine_category": "", "meal_type": None},
             [{"ingredient_name": "Farine"}, {"ingredient_name": "Safran", "quantity": 0.001, "unit": "x" * 50}])
        equal(recipe_fields(), "Pain de campagne | - | Pétrir. / Cuire 40 min. | - | - | 20 | 40 | 90 | 6 | 2 | -")
        equal(ingredients(), "0:Farine:-:-:t:-:" + FLOUR + " ; 1:Safran:0.001:" + "x" * 50 + ":t:-:-")
    check("a description, cuisine or meal left empty is cleared; an ingredient without quantity stays without; 0,001 and a 50-letter unit are kept",
          optional_fields_clear)

    def runs_with_the_callers_rights():
        equal(run("SELECT prosecdef FROM pg_proc WHERE proname='update_recipe_with_ingredients';"), "f")
        equal(run("SELECT has_function_privilege('anon','public.update_recipe_with_ingredients(uuid,timestamptz,jsonb,jsonb)','EXECUTE');"), "f")
        equal(run("SELECT has_function_privilege('authenticated','public.update_recipe_with_ingredients(uuid,timestamptz,jsonb,jsonb)','EXECUTE');"), "t")
    check("the function runs with the caller's rights; only a signed-in person may call it", runs_with_the_callers_rights)

    def applies_twice_without_writing():
        before = snapshot()
        apply()
        equal(snapshot(), before)
    check("the migration runs twice and writes no recipe", applies_twice_without_writing)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-schema.sql")
        run(file=ROOT / "supabase/migrations/20261008151704_v10_reliability_commands.sql")
        # Production columns that the isolated baseline does not rebuild (20250804120000_enhance_recipes_cipher.sql).
        run("ALTER TABLE public.recipes ADD COLUMN IF NOT EXISTS nutrition_info jsonb;")
        apply()
        apply()  # idempotent
        tests()
        print(f"{stock.checks} groups passed for recipe editing on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
