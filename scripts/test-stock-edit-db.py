#!/usr/bin/env python3
"""Stock: remove a lot, rename its product, on real local PostgreSQL (20261206120000_v11_stock_remove_rename.sql).

Same disposable database as test-packaging-db.py, every migration of its chain applied. The stock
commands are replaced again: every earlier scenario is replayed on them, with capability 12. Then
remove_inventory (a lot entered by mistake: deleted, journaled, nothing counted as eaten or wasted,
put back whole by undo_stock, identity, version and dates included) and the product_name of
adjust_inventory (the lot moves to the product of that name, found or created by the server; undone
with the rest of the correction).
"""
import importlib.util
from pathlib import Path
import uuid

spec = importlib.util.spec_from_file_location("packaging_tests", Path(__file__).with_name("test-packaging-db.py"))
packaging = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packaging)
dates, review, prices, bulk = packaging.dates, packaging.review, packaging.prices, packaging.bulk
receipts, edit, links, week, shop, stock = packaging.receipts, packaging.edit, packaging.links, packaging.week, packaging.shop, packaging.stock
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, B, ROOT = stock.A, stock.B, stock.ROOT
MIGRATION = "20261206120000_v11_stock_remove_rename.sql"
MIGRATIONS = packaging.MIGRATIONS + [MIGRATION]
PAST = "2026-11-02"


def apply() -> None:
    run(file=ROOT / "supabase/migrations" / MIGRATION)


def replay() -> None:
    """Every earlier scenario, in the order of test-packaging-db.py, on the replaced commands."""
    stock.tests(cache_table_is_complete=True)
    stock.routine_tests(capability=12)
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
    packaging.apply()
    apply()
    receipts.tests()
    prices.tests()
    bulk.tests()
    review.tests()
    dates.tests(capability=12)
    # The idempotence scenarios of E4 and E9 apply their own bodies again: this one is put back each time.
    packaging.apply()
    apply()
    packaging.tests(capability=12)
    apply()


def whole(item: str) -> str:
    """Every column of a lot, or « absent »."""
    return run("SELECT coalesce((SELECT to_jsonb(i)::text FROM inventory i WHERE id=" + literal(item) + "),'absent');")


def at(item: str) -> dict:
    return {"id": item, "expected_version": stock.version(item)}


def remove(items: list, owner: str = A, error: str | None = None, identity: str | None = None):
    return stock.execute(stock.command("remove_inventory", {"items": items}, identity), owner=owner, error=error)


def undo(result: dict, owner: str = A, error: str | None = None):
    return stock.execute(stock.command("undo_stock", {"original_command_id": result["command_id"]}), owner=owner, error=error)


def product_of(item: str) -> str:
    return run("SELECT p.name FROM inventory i JOIN products p ON p.id=i.product_id WHERE i.id=" + literal(item) + ";")


def tests() -> None:
    def removed_then_put_back_whole():
        equal(run("SELECT stock_routine_capabilities();", owner=A), "12")
        item = review.lot("Yaourts S12", 4, "pièce", "Frigo", product_unit="pièce")
        stock.execute(dates.adjust(item, 4, "pièce", opened_at=PAST))
        dates.stored(item, PAST)
        run("UPDATE inventory SET expiry_date='2026-12-20',date_kind='best_before' WHERE id=" + literal(item) + ";")
        before, version = whole(item), stock.version(item)
        revision = int(run("SELECT revision FROM stock_context_versions WHERE user_id=" + literal(A) + ";"))
        result = remove([at(item)])
        equal(whole(item), "absent")
        equal(result["changes"], [{"id": item, "before_quantity": 4, "after_quantity": 0, "unit": "pièce", "stock_version": version}])
        equal(result["affected_tables"], ["inventory"])
        # Nothing eaten nor wasted, no shopping row to put back one day.
        equal(run("SELECT count(*) FROM food_waste_events WHERE stock_command_id=" + literal(result["command_id"]) + ";"), "0")
        equal(run("SELECT count(*) FROM cooking_journal_entries WHERE stock_command_id=" + literal(result["command_id"]) + ";"), "0")
        equal(run("SELECT count(*)||':'||count(source_shopping) FROM stock_movements WHERE command_id=" + literal(result["command_id"]) + ";"), "1:0")
        assert int(run("SELECT revision FROM stock_context_versions WHERE user_id=" + literal(A) + ";")) > revision
        # Replayed: the same receipt, nothing removed twice.
        replayed = stock.execute(stock.command("remove_inventory", {"items": [{"id": item, "expected_version": version}]}, result["command_id"]))
        equal(replayed, result)
        back = undo(result)
        # The same lot: identity, version, dates and location.
        equal(whole(item), before)
        equal(back["changes"], [{"id": item, "before_quantity": 0, "after_quantity": 4, "unit": "pièce", "stock_version": version}])
        undo(result, error="ALREADY_UNDONE")
    check("a lot removed is deleted and journaled, nothing counted as eaten or wasted; undone, it comes back whole", removed_then_put_back_whole)

    def an_empty_lot_is_removed_too():
        item = review.lot("Moutarde S12", 0, "pot", "Placard", product_unit="pot")
        result = remove([at(item)])
        equal(whole(item), "absent")
        undo(result)
        equal(review.state(item), "0 pot @Placard")
    check("a lot at zero (« Épuisés ») is removed and put back the same way", an_empty_lot_is_removed_too)

    def refused_before_any_write():
        item, other = review.lot("Beurre S12", 1, "plaquette", "Frigo", product_unit="plaquette"), review.lot("Crème S12", 1, "pot", "Frigo", product_unit="pot")
        theirs = review.lot("Fromage S12", 1, "kg", "Frigo", owner=B)
        identity = str(uuid.uuid4())
        remove([{"id": item, "expected_version": stock.version(item) + 1}], error="CONFLICT", identity=identity)
        remove([{"id": item}], error="CONFLICT", identity=identity)
        remove([at(theirs)], error="ITEM_NOT_FOUND", identity=identity)
        remove([at(item), at(theirs)], error="ITEM_NOT_FOUND", identity=identity)
        # All or nothing: one stale lot keeps both.
        remove([at(item), {"id": other, "expected_version": stock.version(other) + 1}], error="CONFLICT", identity=identity)
        remove([at(item), dict(at(item), id=item.upper())], error="DUPLICATE_ITEM", identity=identity)
        for items in ([], [at(item)] * 101, [{"id": "beurre", "expected_version": 0}], [{"id": item, "expected_version": "0"}],
                      [{"id": item, "expected_version": -1}], [item], [None]):
            remove(items, error="INVALID_COMMAND", identity=identity)
        stock.execute(stock.command("remove_inventory", {"items": {"id": item}}, identity), error="INVALID_COMMAND")
        equal(review.state(item), "1 plaquette @Frigo")
        equal(review.state(other), "1 pot @Frigo")
        equal(review.state(theirs), "1 kg @Frigo")
        equal(run("SELECT count(*) FROM stock_commands WHERE command_id=" + literal(identity) + ";"), "0")
        # Another account neither removes nor undoes.
        result = remove([at(item)])
        undo(result, owner=B, error="COMMAND_NOT_FOUND")
        undo(result)
    check("a stale, foreign, repeated or malformed lot is refused before any write", refused_before_any_write)

    def undo_refused_when_it_cannot_be_put_back():
        item = review.lot("Confiture S12", 1, "pot", "Placard", product_unit="pot")
        result = remove([at(item)])
        # The same lot again (only an undo could write it): never two.
        run("INSERT INTO inventory(id,user_id,product_id,quantity,unit) SELECT " + literal(item) + ",user_id,(snapshot->>'product_id')::uuid,2,'pot'"
            " FROM stock_movements WHERE command_id=" + literal(result["command_id"]) + ";")
        undo(result, error="UNDO_CONFLICT")
        equal(review.state(item), "2 pot @-")
        run("DELETE FROM inventory WHERE id=" + literal(item) + ";")
        # Its product gone since: nothing to put it back on.
        gone = review.lot("Gelée de coing S12", 1, "pot", "Placard", product_unit="pot")
        result = remove([at(gone)])
        run("DELETE FROM products WHERE name='Gelée de coing S12';")
        undo(result, error="UNDO_CONFLICT")
        equal(whole(gone), "absent")
    check("an undo is refused when the lot exists again or its product is gone", undo_refused_when_it_cannot_be_put_back)

    def a_hundred_lots_at_once():
        product = shop.product("Bocal S12", "pièce")
        rows = run("WITH n AS (INSERT INTO inventory(id,user_id,product_id,quantity,unit,location) SELECT gen_random_uuid()," + literal(A) + ","
                   + literal(product) + ",g,'pièce','Cellier S12' FROM generate_series(1,100) g RETURNING id,stock_version)"
                   " SELECT string_agg(id||':'||stock_version,',') FROM n;")
        items = [{"id": row.split(":")[0], "expected_version": int(row.split(":")[1])} for row in rows.split(",")]
        before = run("SELECT md5(string_agg(to_jsonb(i)::text,',' ORDER BY id)) FROM inventory i WHERE product_id=" + literal(product) + ";")
        result = remove(items)
        equal(len(result["changes"]), 100)
        equal(run("SELECT count(*) FROM inventory WHERE product_id=" + literal(product) + ";"), "0")
        undo(result)
        equal(run("SELECT md5(string_agg(to_jsonb(i)::text,',' ORDER BY id)) FROM inventory i WHERE product_id=" + literal(product) + ";"), before)
    check("a hundred lots are removed in one command and put back whole by one undo", a_hundred_lots_at_once)

    def removed_again_after_its_undo():
        item = review.lot("Lentilles S12", 1, "kg", "Placard")
        before = whole(item)
        first = remove([at(item)])
        undo(first)
        # Back on the same version: removed again from it, and put back again.
        second = remove([at(item)])
        equal(whole(item), "absent")
        undo(second)
        equal(whole(item), before)
        undo(first, error="ALREADY_UNDONE")
    check("a lot put back can be removed again, and that removal undone in turn", removed_again_after_its_undo)

    def put_back_after_its_location_was_deleted():
        item = review.lot("Cidre S12", 2, "bouteille", "Cave S12", product_unit="bouteille")
        result = remove([at(item)])
        # The lot was the last one there: its location could be deleted since.
        run("DELETE FROM storage_locations WHERE user_id=" + literal(A) + " AND name='Cave S12';")
        undo(result)
        equal(review.state(item), "2 bouteille @Cave S12")
        equal(run("SELECT l.name FROM inventory i JOIN storage_locations l ON l.user_id=i.user_id AND l.id=i.location_id WHERE i.id=" + literal(item) + ";"), "Cave S12")
    check("a lot put back after its location was deleted finds that location again", put_back_after_its_location_was_deleted)

    def earlier_commands_stay_undoable():
        item = review.lot("Riz S12", 2, "kg", "Placard")
        eaten = stock.execute(stock.consume(0.5, unit="kg", lot=item))
        removed = remove([at(item)])
        stock.execute(stock.command("undo_stock", {"original_command_id": eaten["command_id"]}), error="UNDO_CONFLICT")
        undo(removed)
        equal(review.state(item), "1.5 kg @Placard")
        # Same identity and version: the meal before it is undone in turn.
        stock.execute(stock.command("undo_stock", {"original_command_id": eaten["command_id"]}))
        equal(review.state(item), "2 kg @Placard")
    check("a lot put back keeps its identity and version: a command from before its removal is undone in turn", earlier_commands_stay_undoable)

    def renamed_to_a_new_or_existing_product():
        item = review.lot("Tomate S12", 1, "kg", "Frigo")
        category = run("SELECT category FROM products WHERE name='Tomate S12';")
        result = stock.execute(dates.adjust(item, 0.8, "kg", product_name="  Tomates cerises S12 ", opened_at=PAST))
        equal(product_of(item), "Tomates cerises S12")
        equal(review.state(item), "0.8 kg @Frigo")
        equal(dates.dates(item).split(" ")[0], PAST)
        # Created by the server for a name never seen: the unit of the lot, the category of the old product.
        equal(run("SELECT category||' '||unit_type FROM products WHERE name='Tomates cerises S12';"), category + " kg")
        undo(result)
        equal(product_of(item), "Tomate S12")
        equal(review.state(item), "1 kg @Frigo")
        # A name already in the catalogue, whatever its case or accents: that product, none created.
        shop.product("Pâte feuilletée S12", "rouleau")
        count = run("SELECT count(*) FROM products;")
        stock.execute(dates.adjust(item, 1, "kg", product_name="pate FEUILLETEE s12"))
        equal(product_of(item), "Pâte feuilletée S12")
        equal(run("SELECT count(*) FROM products;"), count)
        # The same product named again: nothing moves but the version.
        stock.execute(dates.adjust(item, 1, "kg", product_name="Pâte feuilletée S12"))
        equal(product_of(item), "Pâte feuilletée S12")
        # Trimmed of every space the API trims, whatever the locale: tabs, line breaks, no-break and wide spaces.
        stock.execute(dates.adjust(item, 1, "kg", product_name="\u3000\tTomate grappe S12\u00a0\n"))
        equal(product_of(item), "Tomate grappe S12")
    check("a lot renamed moves to the product of that name, found or created by the server; undone with the correction",
          renamed_to_a_new_or_existing_product)

    def rename_refused_before_any_write():
        item = review.lot("Poivron S12", 2, "pièce", "Frigo", product_unit="pièce")
        theirs = review.lot("Poireau S12", 1, "kg", "Frigo", owner=B)
        identity = str(uuid.uuid4())
        for name in ("", "   ", "\t", "\n", "\u00a0", " \u3000\u202f ", "p" * 121, 12, None, ["Poivron"]):
            command = dates.adjust(item, 1, "pièce", product_name=name)
            command["command_id"] = identity
            stock.execute(command, error="INVALID_COMMAND")
        # A meal never renames.
        eaten = stock.consume(1, unit="pièce", identity=identity, lot=item)
        eaten["payload"]["items"][0]["product_name"] = "Poivron farci S12"
        stock.execute(eaten, error="INVALID_COMMAND")
        command = dates.adjust(theirs, 1, "kg", product_name="Poireau vinaigrette S12")
        command["command_id"] = identity
        stock.execute(command, error="ITEM_NOT_FOUND")
        equal(product_of(item), "Poivron S12")
        equal(review.state(item), "2 pièce @Frigo")
        equal(product_of(theirs), "Poireau S12")
        equal(run("SELECT count(*) FROM products WHERE name='Poireau vinaigrette S12';"), "0")
        equal(run("SELECT count(*) FROM stock_commands WHERE command_id=" + literal(identity) + ";"), "0")
        # The old product gone since: the rename cannot be undone.
        result = stock.execute(dates.adjust(item, 2, "pièce", product_name="Poivron rouge S12"))
        run("DELETE FROM products WHERE name='Poivron S12';")
        undo(result, error="UNDO_CONFLICT")
        equal(product_of(item), "Poivron rouge S12")
        # The lot changed since the rename: that rename is no longer undone.
        renamed = stock.execute(dates.adjust(item, 2, "pièce", product_name="Poivron jaune S12"))
        stock.execute(dates.adjust(item, 1, "pièce"))
        undo(renamed, error="UNDO_CONFLICT")
        equal(product_of(item), "Poivron jaune S12")
        equal(review.state(item), "1 pièce @Frigo")
    check("a blank, long or non-text name, a meal that renames, or a foreign lot, is refused before any write;"
          " an undo without the old product, or after another change, too",
          rename_refused_before_any_write)

    def direct_inserts_still_dated_today():
        # The dates of a snapshot are taken back only by an undo; a direct insert is dated by the database.
        forged = str(uuid.uuid4())
        run("INSERT INTO inventory(id,user_id,product_id,quantity,unit,location,stored_since) VALUES(" + literal(forged) + "," + literal(A)
            + "," + literal(shop.product("Pois S12", "kg")) + ",1,'kg','Placard'," + literal(PAST) + ");", owner=A)
        equal(dates.dates(forged), "- " + dates.today())
    check("a direct insert is still dated today: only an undo puts a date back", direct_inserts_still_dated_today)

    def nothing_moves_on_existing_lots():
        before = run("SELECT md5(string_agg(id||':'||stock_version||':'||updated_at||':'||coalesce(stored_since::text,'-')||':'||product_id,',' ORDER BY id)) FROM inventory;")
        apply()
        equal(run("SELECT md5(string_agg(id||':'||stock_version||':'||updated_at||':'||coalesce(stored_since::text,'-')||':'||product_id,',' ORDER BY id)) FROM inventory;"), before)
    check("the migration runs twice and writes no lot", nothing_moves_on_existing_lots)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-personalization-schema.sql")
        run(shop.PRODUCTION_MIRROR)
        run(week.MENU_MIRROR)
        review.waste_table()
        for name in packaging.MIGRATIONS:
            run(file=ROOT / "supabase/migrations" / name)
        apply()
        apply()  # idempotent
        replay()
        tests()
        print(f"{stock.checks} groups passed with the removal and renaming of a lot on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
