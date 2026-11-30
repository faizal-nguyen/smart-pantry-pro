#!/usr/bin/env python3
"""V11-05 E3 storage locations on real local PostgreSQL (20261130150000_v11_05_e3_storage_locations.sql).

Same disposable database as test-shopping-direct-writes-db.py, D15 included. Lots of two more
accounts, shaped like production (« congélateur », « Réfrigérateur », blanks) plus « Cave » and
« cave », are written before the migration. Then:
* the backfill gives every lot its location, synonyms brought back to Frigo and Congélateur,
  without changing a version, a date or the stock revision, and leaves a disabled trigger disabled;
* every earlier stock, menu, shopping, link, menu edit and receipt scenario is replayed with the
  derivation trigger in place, and each lot written there gets its location;
* the trigger derives the location from the text for a direct write, adjust_inventory,
  transfer_shopping and undo_stock, and two concurrent writes create one location;
* locations are private to their account, bounded, never renamed, and refused while a lot is in;
* the SQL base list is the TypeScript one (packages/shared/src/storage-locations.ts).
"""
import concurrent.futures
import importlib.util
import json
from pathlib import Path
import subprocess
import uuid

spec = importlib.util.spec_from_file_location("d15_tests", Path(__file__).with_name("test-shopping-direct-writes-db.py"))
d15 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d15)
receipts, shop, week, stock = d15.receipts, d15.shop, d15.week, d15.stock
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, ROOT = stock.A, stock.ROOT
C = "00000000-0000-4000-8000-0000000000c3"
D = "00000000-0000-4000-8000-0000000000d4"
# A lot whose account is gone from auth.users: inventory.user_id has no foreign key, so production may hold some.
ORPHAN = "00000000-0000-4000-8000-0000000000e5"
MIGRATION = "20261130150000_v11_05_e3_storage_locations.sql"
MIGRATIONS = d15.MIGRATIONS + [MIGRATION]
LONG = "x" * 100


def apply() -> None:
    run(file=ROOT / "supabase/migrations" / MIGRATION)


def lots_fingerprint() -> str:
    return run("SELECT coalesce(string_agg(id||':'||stock_version||':'||updated_at,',' ORDER BY id),'') FROM inventory;")


def revision(owner: str) -> str:
    return run("SELECT coalesce((SELECT revision FROM stock_context_versions WHERE user_id=" + literal(owner) + "),0);")


def location(owner: str, name: str) -> str:
    """The id of an account's location, found by its name's key."""
    return run("SELECT id FROM storage_locations WHERE user_id=" + literal(owner) + " AND name_key=stock_normalize_name(" + literal(name) + ");")


def located(lot: str) -> str:
    return run("SELECT coalesce(location_id::text,'none') FROM inventory WHERE id=" + literal(lot) + ";")


def lot(owner: str, product: str, place: str | None, as_owner: bool = False, version: int = 0) -> str:
    """A lot written directly; by its owner under RLS, or as production held it before the migration."""
    identity = str(uuid.uuid4())
    columns = "id,user_id,product_id,quantity,unit,location" + ("" if as_owner else ",stock_version,updated_at")
    values = (literal(identity) + "," + literal(owner) + "," + literal(product) + ",1,'kg',"
              + ("NULL" if place is None else literal(place))
              + ("" if as_owner else "," + str(version) + ",'2026-11-01 08:00:00+00'"))
    run("INSERT INTO inventory(" + columns + ") VALUES(" + values + ");", owner=owner if as_owner else None)
    return identity


def production_lots() -> dict:
    run("INSERT INTO auth.users VALUES(" + literal(C) + "),(" + literal(D) + ") ON CONFLICT DO NOTHING;")
    peas = shop.product("Petits pois E3", "kg")
    places = {"congel1": "congélateur", "congel2": "congélateur", "congel3": " Congélateur ", "fridge": "Réfrigérateur",
              "cave": "Cave", "cave2": "cave", "blank": "", "spaces": "   ", "none": None, "pantry": "Placard ", "long": LONG}
    lots = {name: lot(C, peas, place, version=index + 3) for index, (name, place) in enumerate(places.items())}
    lots["d_cave"] = lot(D, peas, "Cave", version=1)
    lots["orphan"] = lot(ORPHAN, peas, "Cave", version=2)
    # The backfill suspends the triggers in force and gives each its mode back: off, always or replica.
    run("CREATE FUNCTION e3_noop() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;"
        " CREATE TRIGGER e3_disabled BEFORE UPDATE ON inventory FOR EACH ROW EXECUTE FUNCTION e3_noop();"
        " ALTER TABLE inventory DISABLE TRIGGER e3_disabled;"
        " CREATE TRIGGER e3_always BEFORE UPDATE ON inventory FOR EACH ROW EXECUTE FUNCTION e3_noop();"
        " ALTER TABLE inventory ENABLE ALWAYS TRIGGER e3_always;"
        " CREATE TRIGGER e3_replica BEFORE UPDATE ON inventory FOR EACH ROW EXECUTE FUNCTION e3_noop();"
        " ALTER TABLE inventory ENABLE REPLICA TRIGGER e3_replica;")
    return {"product": peas, **lots}


def backfill(lots: dict) -> None:
    def too_long_refused():
        # The lot text was never bounded: a longer one stops the migration with its count, changing nothing.
        long_lot = lot(C, lots["product"], "y" * 101)
        output = run(file=ROOT / "supabase/migrations" / MIGRATION, error="E3: 1 lot(s) have a location over 100 characters")
        assert "shorten them" in output, output
        equal(run("SELECT to_regclass('public.storage_locations') IS NULL;"), "t")
        run("DELETE FROM inventory WHERE id=" + literal(long_lot) + ";")
    check("a lot text over 100 characters stops the migration with its count, and nothing changes", too_long_refused)
    before, revisions = lots_fingerprint(), (revision(C), revision(D))
    apply()

    def every_lot_located():
        equal(run("SELECT string_agg(name||':'||kind,',' ORDER BY name) FROM storage_locations WHERE user_id=" + literal(C) + ";"),
              "Cave:other,Congélateur:freezer,Frigo:fridge,Placard:pantry," + LONG + ":other")
        for name, place in (("congel1", "Congélateur"), ("congel2", "Congélateur"), ("congel3", "Congélateur"), ("fridge", "Frigo"),
                            ("cave", "Cave"), ("cave2", "Cave"), ("pantry", "Placard"), ("long", LONG)):
            equal(located(lots[name]), location(C, place))
        for name in ("blank", "spaces", "none"):
            equal(located(lots[name]), "none")
        equal(located(lots["d_cave"]), location(D, "Cave"))
        assert location(D, "Cave") != location(C, "Cave")
        equal(located(lots["orphan"]), location(ORPHAN, "Cave"))
    check("the backfill locates every lot, an account's gone from auth.users included, one location per account and name", every_lot_located)

    def nothing_else_moves():
        equal(lots_fingerprint(), before)
        equal((revision(C), revision(D)), revisions)
        equal(run("SELECT string_agg(tgname||':'||tgenabled::text,',' ORDER BY tgname) FROM pg_trigger"
                  " WHERE tgrelid='public.inventory'::regclass AND NOT tgisinternal;"),
              "e3_always:A,e3_disabled:D,e3_replica:R,update_inventory_updated_at:O,v10_inventory_cache:O,v10_inventory_unit:O,v10_inventory_version:O,"
              "v11_inventory_location:O")
        apply()
        equal(lots_fingerprint(), before)
        equal(run("SELECT count(*) FROM storage_locations;"), "7")
    check("the backfill changes no version, date or revision, gives each trigger its mode back, and runs twice", nothing_else_moves)
    run("DROP TRIGGER e3_disabled ON inventory; DROP TRIGGER e3_always ON inventory; DROP TRIGGER e3_replica ON inventory; DROP FUNCTION e3_noop();")
    accounts = ",".join(literal(account) for account in (C, D, ORPHAN))
    run("DELETE FROM inventory WHERE user_id IN (" + accounts + ");"
        " DELETE FROM storage_locations WHERE user_id IN (" + accounts + ");"
        " DELETE FROM products WHERE id=" + literal(lots["product"]) + ";")


def replay() -> None:
    d15.replay()

    def replayed_lots_located():
        # The scenarios leave no lot with a text at their end: the commands are checked one by one below.
        equal(run("SELECT count(*) FROM inventory WHERE nullif(btrim(location),'') IS NOT NULL AND location_id IS NULL;"), "0")
        equal(run("SELECT count(*) FROM inventory WHERE (location_id IS NULL) <> (nullif(btrim(location),'') IS NULL);"), "0")
    check("no lot left by the replayed scenarios has a text without location, or a location without text", replayed_lots_located)


def derivation() -> None:
    rice = shop.product("Riz E3", "kg")

    def direct_writes():
        mine = lot(C, rice, "Frigidaire", as_owner=True)
        equal(located(mine), location(C, "Frigo"))
        equal(run("SELECT name||':'||kind FROM storage_locations WHERE id=" + literal(located(mine)) + ";"), "Frigo:fridge")
        run("UPDATE inventory SET location='Congélo' WHERE id=" + literal(mine) + ";", owner=C)
        equal(located(mine), location(C, "Congélateur"))
        run("UPDATE inventory SET location='Garage' WHERE id=" + literal(mine) + ";", owner=C)
        equal(run("SELECT kind FROM storage_locations WHERE id=" + literal(located(mine)) + ";"), "other")
        run("UPDATE inventory SET location_id=" + literal(location(C, "Frigo")) + " WHERE id=" + literal(mine) + ";", owner=C)
        equal(located(mine), location(C, "Garage"))
        run("UPDATE inventory SET location='  ' WHERE id=" + literal(mine) + ";", owner=C)
        equal(located(mine), "none")
    check("a direct write derives its location from the text, which wins over a written location_id", direct_writes)

    def commands():
        mine = lot(C, rice, "Placard", as_owner=True)
        moved = stock.command("adjust_inventory", {"items": [{"id": mine, "quantity": 1, "unit": "kg",
                                                              "expected_version": stock.version(mine), "location": "Réfrigérateur"}]})
        stock.execute(moved, owner=C)
        equal(located(mine), location(C, "Frigo"))
        stock.execute(stock.command("undo_stock", {"original_command_id": moved["command_id"]}), owner=C)
        equal(run("SELECT location FROM inventory WHERE id=" + literal(mine) + ";"), "Placard")
        equal(located(mine), location(C, "Placard"))
        bought = shop.seed("Riz E3", 2, "kg", purchased=True, owner=C)
        stock.execute(stock.command("transfer_shopping", {"items": [{"id": bought, "expected_version": shop.version(bought),
                                                                     "location": "Cellier"}]}), owner=C)
        equal(run("SELECT count(*) FROM inventory WHERE user_id=" + literal(C) + " AND location_id=" + literal(location(C, "Cellier")) + ";"), "1")
    check("adjust_inventory, undo_stock and transfer_shopping locate the lot through the same text", commands)

    def concurrent_creation():
        def write(_index: int) -> str:
            return lot(C, rice, "Abri de jardin", as_owner=True)
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            written = list(pool.map(write, range(2)))
        equal(run("SELECT count(*) FROM storage_locations WHERE user_id=" + literal(C) + " AND name='Abri de jardin';"), "1")
        equal(located(written[0]), located(written[1]))
    check("two concurrent writes of a new location create it once", concurrent_creation)


def privacy_and_rules() -> None:
    cave = location(C, "Cellier")

    def private():
        equal(run("SELECT count(*) FROM storage_locations;", owner=D), "0")
        run("INSERT INTO storage_locations(user_id,name) VALUES(" + literal(C) + ",'Grenier');", owner=D, error="row-level security")
        equal(run("WITH u AS (UPDATE storage_locations SET kind='pantry' WHERE id=" + literal(cave) + " RETURNING 1) SELECT count(*) FROM u;", owner=D), "0")
        equal(run("WITH d AS (DELETE FROM storage_locations WHERE id=" + literal(cave) + " RETURNING 1) SELECT count(*) FROM d;", owner=D), "0")
        run("SELECT count(*) FROM storage_locations;", role="anon", error="permission denied")
        # A lot written in another account's name is refused, and the location it named goes with it.
        run("INSERT INTO inventory(user_id,product_id,quantity,unit,location) VALUES(" + literal(D) + "," + literal(shop.product("Riz E3", "kg"))
            + ",1,'kg','Grenier de C');", owner=C, error="row-level security")
        equal(run("SELECT count(*) FROM storage_locations WHERE name='Grenier de C';"), "0")
        run("SELECT private.storage_location_for(" + literal(C) + ",'Cave');", owner=C, error="permission denied for function")
        run("SELECT * FROM private.storage_base_locations();", owner=C, error="permission denied for function")
        theirs = lot(D, shop.product("Riz E3", "kg"), "Grenier", as_owner=True)
        run("UPDATE inventory SET location_id=" + literal(cave) + " WHERE id=" + literal(theirs) + ";", owner=D)
        equal(located(theirs), location(D, "Grenier"))
        run("ALTER TABLE inventory DISABLE TRIGGER v11_inventory_location;")
        try:
            run("UPDATE inventory SET location_id=" + literal(cave) + " WHERE id=" + literal(theirs) + ";", error="inventory_location_fk")
        finally:
            run("ALTER TABLE inventory ENABLE TRIGGER v11_inventory_location;")
    check("a location is private to its account, its functions out of reach; a lot never points to another account's location", private)

    def rules():
        run("UPDATE storage_locations SET name='Cave' WHERE id=" + literal(cave) + ";", owner=C, error="permission denied")
        equal(run("WITH u AS (UPDATE storage_locations SET kind='pantry',sort_order=3 WHERE id=" + literal(cave) + " RETURNING 1) SELECT count(*) FROM u;", owner=C), "1")
        for name, error in (("", "storage_locations_name"), (" Grenier", "storage_locations_name"), ("y" * 101, "storage_locations_name"),
                            ("CELLIER", "storage_locations_key")):
            run("INSERT INTO storage_locations(user_id,name) VALUES(" + literal(C) + "," + literal(name) + ");", owner=C, error=error)
        run("INSERT INTO storage_locations(user_id,name,kind) VALUES(" + literal(C) + ",'Grenier','attic');", owner=C, error="storage_locations_kind")
        equal(run("INSERT INTO storage_locations(user_id,name,kind) VALUES(" + literal(C) + ",'Cave à vin','other') RETURNING name_key;", owner=C), "cave a vin")
        run("INSERT INTO inventory(user_id,product_id,quantity,unit,location) VALUES(" + literal(C) + "," + literal(shop.product("Riz E3", "kg"))
            + ",1,'kg'," + literal("z" * 101) + ");", owner=C, error="inventory_location_length")
        mine = lot(C, shop.product("Riz E3", "kg"), "Placard", as_owner=True)
        stock.execute(stock.command("adjust_inventory", {"items": [{"id": mine, "quantity": 1, "unit": "kg",
                                                                    "expected_version": stock.version(mine), "location": "z" * 101}]}),
                      owner=C, error="inventory_location_length")
    check("never renamed, kind and order editable, names bounded and unique, lot text bounded even through the RPC", rules)

    def deletion():
        run("DELETE FROM storage_locations WHERE id=" + literal(cave) + ";", owner=C, error="inventory_location_fk")
        run("UPDATE inventory SET location='Placard' WHERE location_id=" + literal(cave) + ";", owner=C)
        equal(run("WITH d AS (DELETE FROM storage_locations WHERE id=" + literal(cave) + " RETURNING 1) SELECT count(*) FROM d;", owner=C), "1")
        # private.delete_user_rows erases in name order and retries a foreign key refusal: lots first, then locations.
        run("DELETE FROM storage_locations WHERE user_id=" + literal(C) + ";", error="inventory_location_fk")
        run("DELETE FROM inventory WHERE user_id=" + literal(C) + "; DELETE FROM shopping_list WHERE user_id=" + literal(C)
            + "; DELETE FROM storage_locations WHERE user_id=" + literal(C) + ";")
    check("a location holding lots is refused deletion; an account's lots then locations are erased", deletion)


def same_base_list() -> None:
    def same():
        script = ("import('./packages/shared/src/storage-locations.ts')"
                  ".then(m => console.log(JSON.stringify(m.baseStorageLocationKeys())))")
        node = subprocess.run(["node", "--import", "tsx", "-e", script], cwd=ROOT, text=True, capture_output=True, check=True)
        sql = run("SELECT json_agg(json_build_object('name',name,'kind',kind,'keys',keys) ORDER BY ord) FROM private.storage_base_locations();")
        equal(json.loads(sql), json.loads(node.stdout))
    check("the SQL base list is the TypeScript one", same)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-personalization-schema.sql")
        run(shop.PRODUCTION_MIRROR)
        run(week.MENU_MIRROR)
        for name in d15.MIGRATIONS:
            run(file=ROOT / "supabase/migrations" / name)
        backfill(production_lots())
        replay()
        derivation()
        privacy_and_rules()
        same_base_list()
        print(f"{stock.checks} groups passed with storage locations on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
