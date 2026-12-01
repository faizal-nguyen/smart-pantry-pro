#!/usr/bin/env python3
"""V11-05 E8 on real local PostgreSQL (20261201100000_v11_05_e8_review_inventory.sql).

Same disposable database as test-shopping-line-prices-db.py, every migration of its chain applied,
and food_waste_events as production has it (its migration, Supabase's default grants). The stock
commands are replaced: every earlier scenario is replayed on them, with capability 9. Then
review_inventory: a segment of lots, each kept, set to a quantity, consumed or wasted, in one
command; its losses written in the same transaction; undone together, all or nothing; a location
given to a lot that has none; the values refused before any write; the links of losses neither
forged nor edited directly.
"""
import importlib.util
import json
from pathlib import Path
import uuid

spec = importlib.util.spec_from_file_location("line_prices_tests", Path(__file__).with_name("test-shopping-line-prices-db.py"))
prices = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prices)
bulk = prices.bulk
receipts, edit, links, week, shop, stock = prices.receipts, prices.edit, prices.links, prices.week, prices.shop, prices.stock
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, B, ROOT = stock.A, stock.B, stock.ROOT
WASTE = "20260513020000_create_food_waste_events.sql"
MIGRATION = "20261201100000_v11_05_e8_review_inventory.sql"
MIGRATIONS = prices.MIGRATIONS + [MIGRATION]


def waste_table() -> None:
    """The table as production has it: its migration, and Supabase's default grants."""
    run(file=ROOT / "supabase/migrations" / WASTE)
    run("GRANT SELECT,INSERT,UPDATE,DELETE ON public.food_waste_events TO authenticated;")


def apply() -> None:
    run(file=ROOT / "supabase/migrations" / MIGRATION)


def replay() -> None:
    """Every earlier scenario, in the order of test-shopping-line-prices-db.py, on the replaced commands."""
    stock.tests(cache_table_is_complete=True)
    stock.routine_tests(capability=9)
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
    apply()
    receipts.tests()
    prices.tests()
    bulk.tests()


def lot(name: str, quantity: float, unit: str | None, place: str | None = None, owner: str = A, product_unit: str = "kg") -> str:
    identity = str(uuid.uuid4())
    run("INSERT INTO inventory(id,user_id,product_id,quantity,unit,location) VALUES(" + literal(identity) + "," + literal(owner) + ","
        + literal(shop.product(name, product_unit)) + "," + str(quantity) + "," + ("NULL" if unit is None else literal(unit)) + ","
        + ("NULL" if place is None else literal(place)) + ");")
    return identity


def state(item: str) -> str:
    return run("SELECT trim_scale(quantity)::text||' '||coalesce(unit,'-')||' @'||coalesce(location,'-') FROM inventory WHERE id=" + literal(item) + ";")


def at(item: str, action: str, **fields) -> dict:
    return {"id": item, "expected_version": stock.version(item), "action": action, **fields}


def review(items: list, owner: str = A, error: str | None = None, identity: str | None = None):
    return stock.execute(stock.command("review_inventory", {"items": items}, identity), owner=owner, error=error)


def wastes(command: str) -> str:
    return run("SELECT coalesce(string_agg(product_name||' '||trim_scale(quantity)||' '||coalesce(unit_type,'-')||' '||reason||' '||coalesce(trim_scale(estimated_cost_eur)::text,'-')"
               "||' '||coalesce(notes,'-'),', ' ORDER BY product_name),'') FROM food_waste_events WHERE stock_command_id=" + literal(command) + ";")


def tests() -> None:
    def four_actions_in_one_command():
        kept, set_to, eaten, wasted = lot("Riz E8", 2, "kg"), lot("Lait E8", 1, "l", product_unit="l"), lot("Farine E8", 500, "g"), lot("Sucre E8", 3, "kg")
        before = stock.version(kept)
        result = review([at(kept, "keep"), at(set_to, "set_quantity", quantity=500, unit="ml"), at(eaten, "consumed"),
                         at(wasted, "waste", quantity=500, unit="g", reason="spoiled", cost=1.5, notes="moisi")])
        equal(state(kept), "2 kg @-")
        assert stock.version(kept) == before + 1, "a kept lot is touched: version and updated_at move"
        equal(state(set_to), "0.5 l @-")
        equal(state(eaten), "0 g @-")
        equal(state(wasted), "2.5 kg @-")
        equal(wastes(result["command_id"]), "Sucre E8 0.5 kg spoiled 1.5 moisi")
        equal(len(result["waste_ids"]), 1)
        equal(run("SELECT id FROM food_waste_events WHERE stock_command_id=" + literal(result["command_id"]) + ";"), result["waste_ids"][0])
        assert "food_waste_events" in result["affected_tables"] and "inventory" in result["affected_tables"]
        equal(len(result["changes"]), 4)
    check("a segment keeps, sets, consumes and wastes in one command; its loss is written in the same transaction", four_actions_in_one_command)

    def whole_lot_and_units():
        whole, grams, bare = lot("Beurre E8", 1, "kg"), lot("Sel E8", 1, "kg"), lot("Pâtes E8", 2, None)
        result = review([at(whole, "waste", whole_lot=True, reason="expired"), at(grams, "waste", quantity=1000, unit="g", reason="other"),
                         at(bare, "keep")])
        equal(state(whole), "0 kg @-")
        equal(state(grams), "0 kg @-")
        # A lot without unit takes its product's: kept without converting anything.
        equal(state(bare), "2 kg @-")
        equal(wastes(result["command_id"]), "Beurre E8 1 kg expired - -, Sel E8 1 kg other - -")
        empty = lot("Œufs E8", 4, None)
        review([at(empty, "consumed")])
        equal(state(empty), "0 kg @-")
    check("the whole lot is wasted exactly, a loss in another unit is converted, a lot without unit is kept or consumed", whole_lot_and_units)

    def all_or_nothing():
        first, second = lot("Yaourt E8", 4, "pièce", product_unit="pièce"), lot("Crème E8", 1, "l", product_unit="l")
        # Another version than the lot's (a negative one is malformed: INVALID_COMMAND).
        stale = {**at(second, "keep"), "expected_version": stock.version(second) + 1}
        review([at(first, "waste", quantity=2, unit="pièce", reason="expired"), stale], error="CONFLICT")
        equal(state(first), "4 pièce @-")
        equal(run("SELECT count(*) FROM food_waste_events WHERE product_name='Yaourt E8';"), "0")
        review([at(first, "waste", quantity=2, unit="pièce", reason="expired"), at(second, "waste", quantity=1, unit="l", reason="lost")], error="INVALID_COMMAND")
        equal(state(first), "4 pièce @-")
        equal(run("SELECT count(*) FROM food_waste_events WHERE product_name='Yaourt E8';"), "0")
    check("a stale lot or a refused value writes nothing: neither stock nor loss", all_or_nothing)

    def values_refused_before_writing():
        item = lot("Huile E8", 1, "l", product_unit="l")
        cases = [
            ([at(item, "waste", quantity=1, unit="l", reason="perdu")], "INVALID_COMMAND"),
            ([at(item, "waste", quantity="NaN", unit="l", reason="other")], "INVALID_QUANTITY"),
            ([at(item, "waste", quantity=1, unit="l", reason="other", cost=100001)], "INVALID_COMMAND"),
            ([at(item, "waste", quantity=1, unit="l", reason="other", cost="NaN")], "INVALID_COMMAND"),
            ([at(item, "waste", quantity=1, unit="l", reason="other", notes="x" * 501)], "INVALID_COMMAND"),
            ([at(item, "waste", quantity=0, unit="l", reason="other")], "INVALID_QUANTITY"),
            ([at(item, "waste", quantity=2, unit="l", reason="other")], "INSUFFICIENT_QUANTITY"),
            ([at(item, "set_quantity", quantity=-1, unit="l")], "INVALID_QUANTITY"),
            ([at(item, "keep", location="  ")], "INVALID_COMMAND"),
            ([at(item, "keep", location="x" * 101)], "INVALID_COMMAND"),
            ([at(item, "jeter")], "INVALID_COMMAND"),
            ([{"id": item, "action": "keep"}], "CONFLICT"),
            # Review 2026-12-01: malformed values are known refusals, never a server error.
            ([{**at(item, "keep"), "expected_version": 1.5}], "INVALID_COMMAND"),
            ([{**at(item, "keep"), "expected_version": 1e30}], "INVALID_COMMAND"),
            ([{**at(item, "keep"), "expected_version": "5"}], "INVALID_COMMAND"),
            ([{**at(item, "keep"), "id": "abc"}], "INVALID_COMMAND"),
            ([{"action": "keep", "expected_version": 1}], "INVALID_COMMAND"),
            (["x"], "INVALID_COMMAND"),
            ([at(item, "set_quantity", quantity=1e30, unit="l")], "INVALID_QUANTITY"),
            ([at(item, "set_quantity", quantity=1000000001, unit="l")], "INVALID_QUANTITY"),
            ([at(item, "waste", quantity=1e30, unit="l", reason="other")], "INVALID_QUANTITY"),
            ([at(item, "keep"), at(item, "consumed")], "DUPLICATE_ITEM"),
            ([at(item, "keep"), {**at(item, "consumed"), "id": item.upper()}], "DUPLICATE_ITEM"),
            ([at(item, "keep")] * 0, "INVALID_COMMAND"),
            ([at(item, "keep")] + [at(lot("Lot E8 " + str(index), 1, "kg"), "keep") for index in range(100)], "INVALID_COMMAND"),
        ]
        for items, code in cases:
            review(items, error=code)
        # Within the bound as typed, beyond it once converted into the lot's unit.
        heavy = lot("Farine E8", 1, "g", product_unit="g")
        review([at(heavy, "set_quantity", quantity=1000000000, unit="kg")], error="INVALID_QUANTITY")
        equal(state(heavy), "1 g @-")
        equal(state(item), "1 l @-")
        equal(run("SELECT count(*) FROM food_waste_events WHERE product_name='Huile E8';"), "0")
    check("unknown reasons, non-finite or too large values, empty locations and oversized segments are refused before any write", values_refused_before_writing)

    def location_for_a_lot_without_one():
        unplaced, placed = lot("Lentilles E8", 1, "kg"), lot("Pois E8", 1, "kg", place="Frigo")
        result = review([at(unplaced, "keep", location="Placard")])
        equal(state(unplaced), "1 kg @Placard")
        assert run("SELECT location_id IS NOT NULL FROM inventory WHERE id=" + literal(unplaced) + ";") == "t", "the location is derived from its text"
        review([at(placed, "keep", location="Placard")], error="CONFLICT")
        review([at(placed, "set_quantity", quantity=2, unit="kg", location="Placard")], error="CONFLICT")
        stock.execute(stock.command("undo_stock", {"original_command_id": result["command_id"]}))
        equal(state(unplaced), "1 kg @-")
        equal(run("SELECT coalesce(location_id::text,'-') FROM inventory WHERE id=" + literal(unplaced) + ";"), "-")
    check("a lot without location receives one, derived; a lot already placed is a conflict; undo takes it back", location_for_a_lot_without_one)

    def undone_together():
        rice, milk = lot("Riz undo E8", 2, "kg"), lot("Lait undo E8", 1, "l", product_unit="l")
        result = review([at(rice, "waste", quantity=1, unit="kg", reason="spoiled"), at(milk, "consumed")])
        undo = stock.execute(stock.command("undo_stock", {"original_command_id": result["command_id"]}))
        equal(state(rice), "2 kg @-")
        equal(state(milk), "1 l @-")
        equal(wastes(result["command_id"]), "")
        assert "food_waste_events" in undo["affected_tables"]
        # A loss deleted by hand since: the undo restores the stock all the same.
        again = review([at(rice, "waste", quantity=1, unit="kg", reason="spoiled")])
        run("DELETE FROM food_waste_events WHERE stock_command_id=" + literal(again["command_id"]) + ";", owner=A)
        stock.execute(stock.command("undo_stock", {"original_command_id": again["command_id"]}))
        equal(state(rice), "2 kg @-")
    check("undo restores the stock and erases the losses of the segment together, even a loss deleted since", undone_together)

    def undo_refused_touches_nothing():
        changed, wasted = lot("Farine conflit E8", 2, "kg"), lot("Sucre conflit E8", 2, "kg")
        result = review([at(changed, "set_quantity", quantity=1, unit="kg"), at(wasted, "waste", quantity=1, unit="kg", reason="other")])
        stock.execute(stock.command("adjust_inventory", {"items": [{"id": changed, "quantity": 0.5, "unit": "kg", "expected_version": stock.version(changed)}]}))
        stock.execute(stock.command("undo_stock", {"original_command_id": result["command_id"]}), error="UNDO_CONFLICT")
        equal(state(wasted), "1 kg @-")
        equal(wastes(result["command_id"]), "Sucre conflit E8 1 kg other - -")
    check("an undo refused leaves the stock and the losses as they are", undo_refused_touches_nothing)

    def a_kept_lot_changed_since_does_not_block():
        kept, wasted = lot("Café E8", 2, "paquet", product_unit="paquet"), lot("Thé E8", 2, "boîte", product_unit="boîte")
        result = review([at(kept, "keep"), at(wasted, "waste", quantity=1, unit="boîte", reason="spoiled")])
        stock.execute(stock.command("adjust_inventory", {"items": [{"id": kept, "quantity": 1, "unit": "paquet", "expected_version": stock.version(kept)}]}))
        stock.execute(stock.command("undo_stock", {"original_command_id": result["command_id"]}))
        equal(state(kept), "1 paquet @-")
        equal(state(wasted), "2 boîte @-")
        equal(wastes(result["command_id"]), "")
        # A kept lot given a location and changed since cannot be put back: the whole undo is refused.
        placed, other = lot("Chocolat E8", 1, "kg"), lot("Miel E8", 1, "kg")
        moved = review([at(placed, "keep", location="Placard"), at(other, "consumed")])
        stock.execute(stock.command("adjust_inventory", {"items": [{"id": placed, "quantity": 0.5, "unit": "kg", "expected_version": stock.version(placed)}]}))
        stock.execute(stock.command("undo_stock", {"original_command_id": moved["command_id"]}), error="UNDO_CONFLICT")
        equal(state(other), "0 kg @-")
    check("a lot kept without location and changed since has nothing to restore: the undo goes on", a_kept_lot_changed_since_does_not_block)

    def replayed_once():
        item = lot("Jambon E8", 4, "tranche", product_unit="tranche")
        operation = stock.command("review_inventory", {"items": [at(item, "waste", quantity=1, unit="tranche", reason="leftover")]})
        first = stock.execute(operation)
        equal(stock.execute(operation), first)
        equal(run("SELECT count(*) FROM food_waste_events WHERE stock_command_id=" + literal(first["command_id"]) + ";"), "1")
        equal(state(item), "3 tranche @-")
        changed = {**operation, "payload": {"items": [{**operation["payload"]["items"][0], "quantity": 2}]}}
        stock.execute(changed, error="IDEMPOTENCY_CONFLICT")
    check("the same segment sent twice writes once, with the same losses", replayed_once)

    def links_neither_forged_nor_edited():
        item = lot("Poulet E8", 2, "kg")
        result = review([at(item, "waste", quantity=1, unit="kg", reason="spoiled", cost=4)])
        event = result["waste_ids"][0]
        run("UPDATE food_waste_events SET estimated_cost_eur=99 WHERE id=" + literal(event) + ";", owner=A)
        equal(run("SELECT trim_scale(estimated_cost_eur) FROM food_waste_events WHERE id=" + literal(event) + ";"), "4")
        insert = ("INSERT INTO food_waste_events(user_id,product_name,quantity,reason,stock_command_id) VALUES(" + literal(A)
                  + ",'Faux',1,'other'," + literal(result["command_id"]) + ");")
        run(insert, owner=A, error="row-level security")
        other = review([at(lot("Poisson B E8", 1, "kg", owner=B), "waste", quantity=1, unit="kg", reason="other")], owner=B)
        run(insert.replace(literal(result["command_id"]), literal(other["command_id"])), owner=A, error="row-level security")
        # The former path of a loss writes a row without link: still allowed, and still editable.
        run("INSERT INTO food_waste_events(user_id,product_name,quantity,reason) VALUES(" + literal(A) + ",'Ancienne perte E8',1,'other');", owner=A)
        run("UPDATE food_waste_events SET notes='ok' WHERE product_name='Ancienne perte E8';", owner=A)
        equal(run("SELECT notes FROM food_waste_events WHERE product_name='Ancienne perte E8';"), "ok")
        review([at(item, "keep")], owner=B, error="ITEM_NOT_FOUND")
        run("SELECT public.execute_stock_command(" + literal(json.dumps(stock.command("review_inventory", {"items": [at(item, "keep")]}))) + "::jsonb,'[]'::jsonb);",
            role="anon", error="permission denied")
        equal(run("SELECT count(*) FROM food_waste_events WHERE user_id=" + literal(B) + ";", owner=A), "0")
    check("a loss linked to a command is neither edited nor forged directly; accounts stay apart; anon is refused", links_neither_forged_nor_edited)

    def command_purged_keeps_losses():
        item = lot("Tomates E8", 1, "kg")
        result = review([at(item, "waste", whole_lot=True, reason="spoiled")])
        run("DELETE FROM stock_commands WHERE command_id=" + literal(result["command_id"]) + ";")
        equal(run("SELECT coalesce(stock_command_id::text,'-') FROM food_waste_events WHERE id=" + literal(result["waste_ids"][0]) + ";"), "-")
    check("a command purged one day leaves its losses, unlinked", command_purged_keeps_losses)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-personalization-schema.sql")
        run(shop.PRODUCTION_MIRROR)
        run(week.MENU_MIRROR)
        waste_table()
        for name in MIGRATIONS:
            run(file=ROOT / "supabase/migrations" / name)
        apply()  # idempotent
        replay()
        tests()
        print(f"{stock.checks} groups passed with the inventory review on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
