#!/usr/bin/env python3
"""V11-05 E5 bulk edit on real local PostgreSQL: one adjust_inventory for several lots.

Same disposable database as test-pantry-settings-db.py, every migration of its chain applied, no new
migration: the stock page moves several lots or marks them empty in one command. Checks that the
command is all or nothing (a stale version on one lot writes nothing, not even its receipt), that it
moves and empties several lots at once, and that undo_stock restores them all, or none when one has
changed since.
"""
import importlib.util
import json
from pathlib import Path
import uuid

spec = importlib.util.spec_from_file_location("settings_tests", Path(__file__).with_name("test-pantry-settings-db.py"))
settings = importlib.util.module_from_spec(spec)
spec.loader.exec_module(settings)
shop, week, stock = settings.shop, settings.week, settings.stock
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, ROOT = stock.A, stock.ROOT
MIGRATIONS = settings.MIGRATIONS


def lot(name: str, quantity: float, unit: str, place: str | None) -> str:
    identity = str(uuid.uuid4())
    run("INSERT INTO inventory(id,user_id,product_id,quantity,unit,location) VALUES(" + literal(identity) + "," + literal(A) + ","
        + literal(shop.product(name, unit)) + "," + str(quantity) + "," + literal(unit) + "," + ("NULL" if place is None else literal(place)) + ");")
    return identity


def state(lots: list[str]) -> str:
    return run("SELECT string_agg(quantity::float8||' '||unit||' @'||coalesce(location,'-')||' v'||stock_version,', ' ORDER BY array_position("
               + "ARRAY[" + ",".join(literal(item) + "::uuid" for item in lots) + "],id)) FROM inventory WHERE id IN ("
               + ",".join(literal(item) for item in lots) + ");")


def adjust(lots: list[str], **change) -> dict:
    items = []
    for item in lots:
        quantity, unit, version = run("SELECT quantity::float8||'|'||unit||'|'||stock_version FROM inventory WHERE id=" + literal(item) + ";").split("|")
        items.append({"id": item, "quantity": float(quantity), "unit": unit, "expected_version": int(version), **change})
    return stock.command("adjust_inventory", {"items": items})


def tests() -> None:
    rice, oil, peas = lot("Riz lot E5", 2, "paquet", "Placard"), lot("Huile lot E5", 0.75, "l", None), lot("Petits pois lot E5", 400, "g", "Congélateur")
    lots = [rice, oil, peas]

    def moved_and_undone_together():
        before = state(lots)
        moved = adjust(lots, location="Cave")
        result = stock.execute(moved)
        equal(len(result["changes"]), 3)
        equal(state(lots), "2 paquet @Cave v1, 0.75 l @Cave v1, 400 g @Cave v1")
        stock.execute(stock.command("undo_stock", {"original_command_id": moved["command_id"]}))
        equal(state(lots).replace(" v2", ""), before.replace(" v0", ""))
    check("several lots move in one command, and undo puts them all back", moved_and_undone_together)

    def stale_version_writes_nothing():
        before, receipts = state(lots), run("SELECT count(*) FROM stock_commands WHERE user_id=" + literal(A) + ";")
        stale = adjust(lots, quantity=0)
        stale["payload"]["items"][1]["expected_version"] -= 1
        stock.execute(stale, error="CONFLICT")
        equal(state(lots), before)
        equal(run("SELECT count(*) FROM stock_commands WHERE user_id=" + literal(A) + ";"), receipts)
    check("one lot at a stale version refuses the whole command: nothing written, not even its receipt", stale_version_writes_nothing)

    def emptied_then_undo_refused_if_changed():
        emptied = adjust(lots, quantity=0)
        stock.execute(emptied)
        equal(run("SELECT string_agg(quantity::float8::text,',') FROM inventory WHERE id IN (" + ",".join(literal(item) for item in lots) + ");"), "0,0,0")
        after = state(lots)
        run("UPDATE inventory SET quantity=1 WHERE id=" + literal(oil) + ";")
        stock.execute(stock.command("undo_stock", {"original_command_id": emptied["command_id"]}), error="UNDO_CONFLICT")
        equal(state([rice, peas]), ", ".join(after.split(", ")[i] for i in (0, 2)))
    check("several lots marked empty in one command; undo restores none when one changed since", emptied_then_undo_refused_if_changed)

    def receipt_replayed():
        moved = adjust([rice, peas], location="Frigo")
        first = stock.execute(moved)
        again = stock.execute(moved)
        equal(json.dumps(again["changes"], sort_keys=True), json.dumps(first["changes"], sort_keys=True))
        equal(run("SELECT count(*) FROM stock_movements WHERE command_id=" + literal(moved["command_id"]) + ";"), "2")
    check("the same bulk command sent twice writes once", receipt_replayed)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-personalization-schema.sql")
        run(shop.PRODUCTION_MIRROR)
        run(week.MENU_MIRROR)
        for name in MIGRATIONS:
            run(file=ROOT / "supabase/migrations" / name)
        run(shop.UNIQUE_CATALOGUE)
        tests()
        print(f"{stock.checks} groups passed with bulk stock edits on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
