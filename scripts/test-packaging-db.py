#!/usr/bin/env python3
"""V11-05 E9 on real local PostgreSQL (20261202090000_v11_05_e9_packaging.sql).

Same disposable database as test-lot-dates-db.py, every migration of its chain applied. The stock
commands are replaced again: every earlier scenario is replayed on them, with capability 11. Then the
packaging of a product (« 1 boîte = 400 g »): a product setting of the account, bounded and private;
the conversion through it, case for case the same as packages/shared/src/quantities.ts; and the
cooking of a recipe in grams from a lot in boîtes, only with the packaging its preview declared.
"""
import importlib.util
import json
from pathlib import Path
import uuid

spec = importlib.util.spec_from_file_location("lot_dates_tests", Path(__file__).with_name("test-lot-dates-db.py"))
dates = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dates)
review, prices, bulk = dates.review, dates.prices, dates.bulk
receipts, edit, links, week, shop, stock = dates.receipts, dates.edit, dates.links, dates.week, dates.shop, dates.stock
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, B, ROOT = stock.A, stock.B, stock.ROOT
MIGRATION = "20261202090000_v11_05_e9_packaging.sql"
MIGRATIONS = dates.MIGRATIONS + [MIGRATION]
CASES = json.loads((ROOT / "packages/shared/src/__fixtures__/unit-conversion-cases.json").read_text())


def apply() -> None:
    run(file=ROOT / "supabase/migrations" / MIGRATION)


def replay() -> None:
    """Every earlier scenario, in the order of test-lot-dates-db.py, on the replaced commands."""
    stock.tests(cache_table_is_complete=True)
    stock.routine_tests(capability=11)
    week.profile.tests()
    week.pantry.tests()
    week.units.tests()
    week.menu.tests()
    run(shop.UNIQUE_CATALOGUE)
    shop.tests()
    week.tests()
    links.tests()
    edit.tests()
    # The duplicate-plans scenario replays 20261126090000 (capability 6): the later bodies are put back.
    run(file=ROOT / "supabase/migrations" / receipts.MIGRATIONS[-1])
    prices.apply()
    review.apply()
    dates.apply()
    apply()
    receipts.tests()
    prices.tests()
    bulk.tests()
    review.tests()
    dates.tests(capability=11)
    # Its last group applies 20261201150000 again: the E9 bodies and constraints are put back.
    apply()


def packaging(product: str, count_unit: str | None, quantity: float | None, unit: str | None, owner: str = A) -> None:
    """The packaging of a product for an account, written as the client writes it."""
    run("INSERT INTO pantry_product_settings(user_id,product_id,equivalence_count_unit,equivalence_quantity,equivalence_unit) VALUES("
        + literal(owner) + "," + literal(product) + "," + ("NULL" if count_unit is None else literal(count_unit)) + ","
        + ("NULL" if quantity is None else str(quantity)) + "," + ("NULL" if unit is None else literal(unit))
        + ") ON CONFLICT (user_id,product_id) DO UPDATE SET equivalence_count_unit=excluded.equivalence_count_unit,"
        + "equivalence_quantity=excluded.equivalence_quantity,equivalence_unit=excluded.equivalence_unit;", owner=owner)


def setting_version(product: str, owner: str = A) -> int:
    return int(run("SELECT settings_version FROM pantry_product_settings WHERE user_id=" + literal(owner)
                   + " AND product_id=" + literal(product) + ";"))


def product_of(item: str) -> str:
    return run("SELECT product_id FROM inventory WHERE id=" + literal(item) + ";")


def recipe(name: str, ingredient: str, quantity: float, unit: str) -> str:
    identity = run("INSERT INTO recipes(user_id,name,instructions,servings) VALUES(" + literal(A) + "," + literal(name)
                   + ",'Mélanger.',4) RETURNING id;")
    run("INSERT INTO recipe_ingredients(recipe_id,ingredient_name,quantity,unit,order_index) VALUES(" + literal(identity) + ","
        + literal(ingredient) + "," + str(quantity) + "," + literal(unit) + ",0);")
    return identity


def cook(recipe_id: str, lot: str, amount: float, unit: str, equivalences: list | None, **extra) -> dict:
    command = stock.recipe_command(recipe=recipe_id)
    if equivalences is not None:
        command["payload"]["equivalences"] = equivalences
    command["payload"].update(extra)
    return command, [{"ingredient_index": 0, "inventory_id": lot, "quantity": amount, "unit": unit, "expected_version": stock.version(lot)}]


def tests(capability: int = 11) -> None:
    """The packaging of a product; replayed by later steps with their own capability."""
    def same_conversion_as_typescript():
        for case in CASES:
            equivalence = "NULL" if case["equivalence"] is None else literal(json.dumps(case["equivalence"])) + "::jsonb"
            sql = ("SELECT private.stock_quantity_for(" + str(case["quantity"]) + "," + literal(case["from"]) + ","
                   + literal(case["to"]) + "," + equivalence + ");")
            if "error" in case:
                run(sql, error=case["error"])
            else:
                assert abs(float(run(sql)) - case["result"]) <= 1e-9, (case, run(sql))
        run("SELECT private.stock_quantity_for(1,'boîte','g',NULL);", owner=A, error="permission denied")
    check("the conversion through a packaging is the shared case table, case for case", same_conversion_as_typescript)

    def a_packaging_is_a_bounded_private_setting():
        tomatoes = shop.product("Tomates pelées E9", "boîte")
        packaging(tomatoes, " boîte ", 400, " g ")
        equal(run("SELECT equivalence_count_unit||'='||trim_scale(equivalence_quantity)||equivalence_unit||' v'||settings_version"
                  + " FROM pantry_product_settings WHERE product_id=" + literal(tomatoes) + ";", owner=A), "boîte=400g v0")
        packaging(tomatoes, "bocal", 0.5, "kg")
        equal(setting_version(tomatoes), 1)
        for count_unit, quantity, unit in (("g", 400, "g"), ("pièce", 1, "g"), ("boîte", 0, "g"), ("boîte", 100001, "g"),
                                           ("boîte", 400, "pièce"), ("boîte", 400, "sachet"), ("", 400, "g"), ("b" * 41, 400, "g"),
                                           ("boîte", None, "g"), (None, 400, "g"), ("boîte", 400, None)):
            run("INSERT INTO pantry_product_settings(user_id,product_id,equivalence_count_unit,equivalence_quantity,equivalence_unit) VALUES("
                + literal(A) + "," + literal(shop.product("Refusé E9", "boîte")) + "," + ("NULL" if count_unit is None else literal(count_unit))
                + "," + ("NULL" if quantity is None else str(quantity)) + "," + ("NULL" if unit is None else literal(unit)) + ");",
                owner=A, error="pantry_product_settings_")
        # A packaging alone is a useful setting; removing it from an otherwise empty row is refused (the client deletes it).
        run("UPDATE pantry_product_settings SET equivalence_count_unit=NULL,equivalence_quantity=NULL,equivalence_unit=NULL WHERE product_id="
            + literal(tomatoes) + ";", owner=A, error="pantry_product_settings_useful")
        equal(run("WITH u AS (UPDATE pantry_product_settings SET equivalence_quantity=1 WHERE user_id=" + literal(A)
                  + " RETURNING 1) SELECT count(*) FROM u;", owner=B), "0")
        run("SELECT equivalence_quantity FROM pantry_product_settings;", role="anon", error="permission denied")
        # A setting changed refreshes the stock caches of its account only.
        run("INSERT INTO stock_context_versions(user_id,revision) VALUES(" + literal(A) + ",0),(" + literal(B) + ",0) ON CONFLICT DO NOTHING;")
        before = run("SELECT coalesce(max(revision) FILTER (WHERE user_id=" + literal(A) + "),0)||':'||coalesce(max(revision) FILTER (WHERE user_id="
                     + literal(B) + "),0) FROM stock_context_versions;")
        # Review 2026-12-02: a staple ticked is not a packaging: no refresh.
        run("UPDATE pantry_product_settings SET is_staple=true WHERE product_id=" + literal(tomatoes) + ";", owner=A)
        equal(run("SELECT coalesce(max(revision) FILTER (WHERE user_id=" + literal(A) + "),0)||':'||coalesce(max(revision) FILTER (WHERE user_id="
                  + literal(B) + "),0) FROM stock_context_versions;"), before)
        packaging(tomatoes, "boîte", 400, "g")
        after = run("SELECT coalesce(max(revision) FILTER (WHERE user_id=" + literal(A) + "),0)||':'||coalesce(max(revision) FILTER (WHERE user_id="
                    + literal(B) + "),0) FROM stock_context_versions;")
        assert int(after.split(":")[0]) > int(before.split(":")[0]) and after.split(":")[1] == before.split(":")[1], (before, after)
    check("a packaging is a product setting of the account: all or nothing, bounded, trimmed, private, refreshing its caches",
          a_packaging_is_a_bounded_private_setting)

    def cooking_through_the_declared_packaging():
        equal(run("SELECT stock_routine_capabilities();", owner=A), str(capability))
        lot = review.lot("Tomates concassées E9", 2, "boîte", "Placard", product_unit="boîte")
        product = product_of(lot)
        sauce = recipe("Sauce E9", "tomates concassées", 200, "g")
        # No packaging: unchanged, the units do not convert.
        command, allocations = cook(sauce, lot, 0.5, "boîte", None)
        stock.execute(command, allocations, error="UNIT_UNKNOWN")
        packaging(product, "boîte", 400, "g")
        declared = [{"product_id": product, "settings_version": setting_version(product)}]
        # Set since the preview: never applied unseen.
        command, allocations = cook(sauce, lot, 0.5, "boîte", None)
        stock.execute(command, allocations, error="EQUIVALENCE_CHANGED")
        command, allocations = cook(sauce, lot, 0.5, "boîte", [{"product_id": product, "settings_version": setting_version(product) + 1}])
        stock.execute(command, allocations, error="EQUIVALENCE_CHANGED")
        # Too much or too little through the packaging is refused like any other amount.
        command, allocations = cook(sauce, lot, 0.6, "boîte", declared)
        stock.execute(command, allocations, error="INSUFFICIENT_QUANTITY")
        command, allocations = cook(sauce, lot, 0.5, "boîte", declared)
        result = stock.execute(command, allocations)
        equal(review.state(lot), "1.5 boîte @Placard")
        # Replayed: the same receipt, nothing debited twice.
        equal(stock.execute(command, allocations)["command_id"], result["command_id"])
        equal(review.state(lot), "1.5 boîte @Placard")
        dates.undo(command)
        equal(review.state(lot), "2 boîte @Placard")
        # A third of a box: within the tolerance of the packaging's factor.
        third = review.lot("Pois chiches E9", 1, "contenant", "Placard", product_unit="contenant")
        packaging(product_of(third), "contenant", 300, "g")
        salad = recipe("Salade E9", "pois chiches", 100, "g")
        command, allocations = cook(salad, third, 0.333333333, "contenant",
                                    [{"product_id": product_of(third), "settings_version": setting_version(product_of(third))}])
        stock.execute(command, allocations)
        equal(review.state(third), "0.666666667 contenant @Placard")
    check("a recipe in grams is cooked from a lot in boîtes through the packaging its preview declared, on its version; undone",
          cooking_through_the_declared_packaging)

    def only_the_exact_product_of_this_account():
        own = review.lot("Haricots rouges E9", 2, "boîte", "Placard", product_unit="boîte")
        other = review.lot("Haricots rouges bio E9", 2, "boîte", "Placard", product_unit="boîte")
        packaging(product_of(own), "boîte", 250, "g")
        chili = recipe("Chili E9", "haricots rouges", 250, "g")
        declared = [{"product_id": product_of(own), "settings_version": setting_version(product_of(own))}]
        # The lot of another product, met by its name, never takes this packaging.
        command, allocations = cook(chili, other, 1, "boîte", declared)
        stock.execute(command, allocations, error="UNIT_UNKNOWN")
        # Another account's packaging is neither read nor declarable.
        packaging(product_of(other), "boîte", 250, "g", owner=B)
        command, allocations = cook(chili, other, 1, "boîte", [{"product_id": product_of(other), "settings_version": 0}])
        stock.execute(command, allocations, error="EQUIVALENCE_CHANGED")
        # A packaging in another unit than the lot's: the lot does not convert.
        packaging(product_of(other), "sachet", 250, "g")
        command, allocations = cook(chili, other, 1, "boîte", [{"product_id": product_of(other), "settings_version": setting_version(product_of(other))}])
        stock.execute(command, allocations, error="UNIT_UNKNOWN")
        # Review 2026-12-02: undeclared, a packaging that would not apply is not called a change.
        command, allocations = cook(chili, other, 1, "boîte", None)
        stock.execute(command, allocations, error="UNIT_UNKNOWN")
        command, allocations = cook(chili, own, 1, "boîte", declared)
        stock.execute(command, allocations)
        equal(review.state(own), "1 boîte @Placard")
    check("only the packaging of the lot's own product, for this account, in the lot's unit", only_the_exact_product_of_this_account)

    def malformed_declarations_are_refused():
        lot = review.lot("Maïs E9", 1, "boîte", "Placard", product_unit="boîte")
        product = product_of(lot)
        packaging(product, "boîte", 300, "g")
        corn = recipe("Salade de maïs E9", "maïs", 150, "g")
        good = {"product_id": product, "settings_version": setting_version(product)}
        for equivalences in ({"product_id": product}, [product], [{"product_id": "maïs", "settings_version": 0}],
                             [{"product_id": product, "settings_version": "0"}], [{"product_id": product, "settings_version": -1}],
                             [good, dict(good, product_id=product.upper())], [good] * 101):
            command, allocations = cook(corn, lot, 0.5, "boîte", equivalences)
            stock.execute(command, allocations, error="INVALID_COMMAND")
        # Review 2026-12-02: nothing written, not even the command.
        equal(review.state(lot), "1 boîte @Placard")
        equal(run("SELECT count(*) FROM stock_commands WHERE command_id=" + literal(command["command_id"]) + ";"), "0")
        # A declared packaging is checked on its version even when no lot of the recipe uses it.
        unused = shop.product("Bocal inutilisé E9", "bocal")
        packaging(unused, "bocal", 300, "g")
        stale = {"product_id": unused, "settings_version": setting_version(unused) + 1}
        command, allocations = cook(corn, lot, 0.5, "boîte", [good, stale])
        stock.execute(command, allocations, error="EQUIVALENCE_CHANGED")
        command, allocations = cook(corn, lot, 0.5, "boîte", [good])
        stock.execute(command, allocations)
    check("a malformed declaration of packagings is refused as a command, before any write", malformed_declarations_are_refused)

    def a_lot_in_grams_for_a_recipe_in_boites():
        # Review 2026-12-02: the other way, a lot in grams of a product counted in boîtes.
        lot = review.lot("Concentré de tomate E9", 280, "g", "Placard", product_unit="boîte")
        packaging(product_of(lot), "boîte", 140, "g")
        stew = recipe("Ragoût E9", "concentré de tomate", 1, "boîte")
        command, allocations = cook(stew, lot, 140, "g", [{"product_id": product_of(lot), "settings_version": setting_version(product_of(lot))}])
        stock.execute(command, allocations)
        equal(review.state(lot), "140 g @Placard")
    check("a recipe in boîtes takes grams from a lot in grams through the packaging, the other way", a_lot_in_grams_for_a_recipe_in_boites)

    def nothing_moves_on_existing_settings():
        before = run("SELECT md5(string_agg(user_id||':'||product_id||':'||settings_version||':'||updated_at,',' ORDER BY user_id,product_id))"
                     + " FROM pantry_product_settings;")
        apply()
        equal(run("SELECT md5(string_agg(user_id||':'||product_id||':'||settings_version||':'||updated_at,',' ORDER BY user_id,product_id))"
                  + " FROM pantry_product_settings;"), before)
    check("the migration runs twice and writes no setting", nothing_moves_on_existing_settings)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-personalization-schema.sql")
        run(shop.PRODUCTION_MIRROR)
        run(week.MENU_MIRROR)
        review.waste_table()
        for name in dates.MIGRATIONS:
            run(file=ROOT / "supabase/migrations" / name)
        # Settings from before E9: unchanged, versions included.
        milk = shop.product("Lait E9", "l")
        run("INSERT INTO pantry_product_settings(user_id,product_id,is_staple) VALUES(" + literal(A) + "," + literal(milk) + ",true);", owner=A)
        before = run("SELECT settings_version||':'||updated_at FROM pantry_product_settings WHERE product_id=" + literal(milk) + ";")
        apply()
        equal(run("SELECT settings_version||':'||updated_at||':'||coalesce(equivalence_count_unit,'-') FROM pantry_product_settings WHERE product_id="
                  + literal(milk) + ";"), before + ":-")
        apply()  # idempotent
        replay()
        tests()
        print(f"{stock.checks} groups passed with the packaging of a product on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
