#!/usr/bin/env python3
"""V11-05 E6 on real local PostgreSQL (20261130160000_v11_05_e6_line_price_aisles.sql).

Same disposable database as test-stock-bulk-db.py, every migration of its chain applied. The list's
commands are replaced: every earlier stock, menu, shopping, link, menu edit and receipt scenario is
replayed on them, with capability 8. Then the line price (D9): written by shopping_update only,
bounded, the historical estimated_price never touched; a merge or a reduction that changes the
quantity of a priced line clears its price and marks it for review; undo restores both. And the
account's aisle order (D8): bounded, private to its account.
"""
import importlib.util
from pathlib import Path
import uuid

spec = importlib.util.spec_from_file_location("bulk_tests", Path(__file__).with_name("test-stock-bulk-db.py"))
bulk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bulk)
settings = bulk.settings
locations = settings.locations
d15 = locations.d15
receipts, edit, links, week, shop, stock = d15.receipts, d15.receipts.edit, d15.receipts.links, d15.week, d15.shop, d15.stock
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, B, ROOT = stock.A, stock.B, stock.ROOT
MIGRATION = "20261130160000_v11_05_e6_line_price_aisles.sql"
MIGRATIONS = bulk.MIGRATIONS + [MIGRATION]


def apply() -> None:
    run(file=ROOT / "supabase/migrations" / MIGRATION)


def replay() -> None:
    """Every earlier scenario, in the order of test-receipt-scans-db.py, on the replaced commands."""
    stock.tests(cache_table_is_complete=True)
    stock.routine_tests(capability=8)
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
    apply()
    receipts.tests()


def prices(identity: str) -> str:
    return run("SELECT coalesce(trim_scale(estimated_line_price)::text,'-')||'|'||line_price_review||'|'||coalesce(trim_scale(estimated_price)::text,'-')"
               "||'|'||trim_scale(quantity) FROM shopping_list WHERE id=" + literal(identity) + ";")


def priced(name: str, quantity: float, unit: str, line_price: float | None, old_price: float | None = 1.2) -> str:
    """A row as production holds it, with a historical price, then given a line price by shopping_update."""
    identity = shop.seed(name, quantity, unit)
    if old_price is not None:
        run("UPDATE shopping_list SET estimated_price=" + str(old_price) + " WHERE id=" + literal(identity) + ";")
    if line_price is not None:
        shop.execute("shopping_update", [shop.at(identity, estimated_line_price=line_price)])
    return identity


def tests() -> None:
    def line_price_written_by_update_only():
        rice = priced("Riz E6", 1, "kg", 3.5)
        equal(prices(rice), "3.5|false|1.2|1")
        shop.execute("shopping_update", [shop.at(rice, estimated_line_price=None)])
        equal(prices(rice), "-|false|1.2|1")
        for value in (-1, 100001, "trois"):
            shop.execute("shopping_update", [shop.at(rice, estimated_line_price=value)], error="INVALID_COMMAND")
        shop.execute("shopping_update", [shop.at(rice, quantity=2)])
        equal(prices(rice), "-|false|1.2|2")
        run("UPDATE shopping_list SET estimated_line_price=1 WHERE id=" + literal(rice) + ";", owner=A, error="permission denied")
        run("UPDATE shopping_list SET estimated_line_price=-1 WHERE id=" + literal(rice) + ";", error="shopping_list_line_price")
    check("a line price is written by shopping_update only, bounded; the historical price stays as it was", line_price_written_by_update_only)

    def merge_clears_and_marks():
        milk = priced("Lait E6", 1, "l", 2.4)
        added = shop.add(shop.item("Lait E6", 500, "ml"))
        equal(added["shopping_changes"][0]["outcome"], "merged")
        equal(prices(milk), "-|true|1.2|1.5")
        shop.undo(added)
        equal(prices(milk), "2.4|false|1.2|1")
        shop.add(shop.item("Lait E6", 1, "l"))
        shop.execute("shopping_update", [shop.at(milk, estimated_line_price=4.8)])
        equal(prices(milk), "4.8|false|1.2|2")
        flour = priced("Farine E6", 1, "kg", None)
        shop.add(shop.item("Farine E6", 500, "g"))
        equal(prices(flour), "-|false|1.2|1.5")
    check("a merge that changes the quantity clears a line price and marks it; undo restores both; no price, no mark", merge_clears_and_marks)

    def reduce(identity: str, quantity: float) -> None:
        # As menu_add_missing calls it, under a command of its own: its journal refers to it.
        command = str(uuid.uuid4())
        run("INSERT INTO stock_commands(user_id,command_id,command_type,payload_version,payload) VALUES(" + literal(A) + ","
            + literal(command) + ",'menu_add_missing',1,'{}');"
            " SELECT private.shopping_reduce(" + literal(A) + "," + literal(command) + ",(SELECT s FROM shopping_list s WHERE id="
            + literal(identity) + ")," + str(quantity) + ");")

    def reduction_clears_and_marks():
        beans = priced("Haricots E6", 600, "g", 3)
        reduce(beans, 200)
        equal(prices(beans), "-|true|1.2|400")
        empty = priced("Pois chiches E6", 600, "g", None)
        reduce(empty, 200)
        equal(prices(empty), "-|false|1.2|400")
    check("a reduction by the menu clears a line price and marks it", reduction_clears_and_marks)

    def old_snapshot_restored():
        # A removal journaled before the migration has neither key: undo puts the row back all the same.
        oats = priced("Flocons E6", 1, "kg", None)
        removed = shop.execute("shopping_remove", [shop.at(oats)])
        run("UPDATE shopping_movements SET before=before-'estimated_line_price'-'line_price_review' WHERE command_id=" + literal(removed["command_id"]) + ";")
        shop.undo(removed)
        equal(run("SELECT coalesce(line_price_review::text,'null')||'|'||coalesce(estimated_line_price::text,'-') FROM shopping_list WHERE id=" + literal(oats) + ";"), "false|-")
    check("undo puts back a row journaled before the migration, its mark false rather than unknown", old_snapshot_restored)

    def update_without_price_clears_a_stale_one():
        # Review of E6: a price does not survive a change of quantity or unit it was not given with.
        pasta = priced("Pâtes E6", 500, "g", 2)
        shop.execute("shopping_update", [shop.at(pasta, quantity=500, store_section="Épicerie salée")])
        equal(prices(pasta), "2|false|1.2|500")
        grown = shop.execute("shopping_update", [shop.at(pasta, quantity=1000)])
        equal(prices(pasta), "-|true|1.2|1000")
        shop.undo(grown)
        equal(prices(pasta), "2|false|1.2|500")
        shop.execute("shopping_update", [shop.at(pasta, quantity=750, estimated_line_price=2.345)])
        equal(prices(pasta), "2.35|false|1.2|750")
        shop.execute("shopping_update", [shop.at(pasta, unit="kg", quantity=0.75)])
        equal(prices(pasta), "-|true|1.2|0.75")
        for bound in (0, 100000):
            shop.execute("shopping_update", [shop.at(pasta, estimated_line_price=bound)])
            equal(prices(pasta), str(bound) + "|false|1.2|0.75")
    check("an update that changes the quantity or the unit without a price clears a line price and marks it; a price is kept to the cent", update_without_price_clears_a_stale_one)

    def receipt_clears_a_stale_price():
        # Review of E6: a receipt that changes the quantity of a priced line clears its price and marks it.
        flour = priced("Farine E6 ticket", 1, "kg", 3.5)
        salt = priced("Sel E6 ticket", 1, "kg", 0.9)
        receipt = receipts.scan(2)
        applied = receipts.reconcile(receipt, receipts.line(0, "Farine", 400, "g", flour), receipts.line(1, "Sel", 1, "kg", salt))
        equal(prices(flour), "-|true|1.2|0.4")
        equal(prices(salt), "0.9|false|1.2|1")
        shop.undo(applied)
        equal(prices(flour), "3.5|false|1.2|1")
    check("a receipt that changes the quantity of a priced line clears its price and marks it; undo restores both", receipt_clears_a_stale_price)

    def aisle_order_bounded_and_private():
        order = "ARRAY['fruits-et-legumes','cremerie','autres']"
        run("INSERT INTO mobile_routine_preferences(user_id,aisle_order) VALUES(" + literal(A) + "," + order + ")"
            " ON CONFLICT (user_id) DO UPDATE SET aisle_order=EXCLUDED.aisle_order;", owner=A)
        equal(run("SELECT array_to_string(aisle_order,',') FROM mobile_routine_preferences WHERE user_id=" + literal(A) + ";"), "fruits-et-legumes,cremerie,autres")
        equal(run("SELECT count(*) FROM mobile_routine_preferences WHERE aisle_order IS NOT NULL;", owner=B), "0")
        for bad in ("ARRAY[''::text]", "ARRAY[' '::text]", "ARRAY['cremerie','cremerie']", "ARRAY[repeat('x',61)]",
                    "(SELECT array_agg(i::text) FROM generate_series(1,31) i)", "ARRAY[NULL::text]", "'{}'::text[]"):
            run("UPDATE mobile_routine_preferences SET aisle_order=" + bad + " WHERE user_id=" + literal(A) + ";", owner=A,
                error="mobile_routine_preferences_aisle_order")
        # Another account neither changes nor creates this account's order.
        run("UPDATE mobile_routine_preferences SET aisle_order=ARRAY['autres'] WHERE user_id=" + literal(A) + ";", owner=B)
        equal(run("SELECT array_to_string(aisle_order,',') FROM mobile_routine_preferences WHERE user_id=" + literal(A) + ";"), "fruits-et-legumes,cremerie,autres")
        run("INSERT INTO mobile_routine_preferences(user_id,aisle_order) VALUES(" + literal(A) + ",ARRAY['autres']);", owner=B, error="row-level security")
        run("UPDATE mobile_routine_preferences SET aisle_order=NULL WHERE user_id=" + literal(A) + ";", owner=A)
    check("the aisle order is bounded and private to its account; none means the default order", aisle_order_bounded_and_private)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-personalization-schema.sql")
        run(shop.PRODUCTION_MIRROR)
        run(week.MENU_MIRROR)
        for name in MIGRATIONS:
            run(file=ROOT / "supabase/migrations" / name)
        apply()  # idempotent
        replay()
        tests()
        print(f"{stock.checks} groups passed with line prices and aisle order on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
