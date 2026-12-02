#!/usr/bin/env python3
"""V11-05 E4 on real local PostgreSQL (20261201150000_v11_05_e4_lot_dates.sql).

Same disposable database as test-stock-review-db.py, every migration of its chain applied. The stock
commands are replaced again: every earlier scenario is replayed on them, with capability 10. Then the
dates of a lot: the day it entered its kind of location (written by the database, on every path that
creates a lot, and when its kind of location changes), the day it was opened (never in the future,
refused even in a direct write), both put back by undo; and the account's own duration after opening,
or its marker hidden, as a product setting.
"""
import importlib.util
from pathlib import Path
import uuid

spec = importlib.util.spec_from_file_location("review_tests", Path(__file__).with_name("test-stock-review-db.py"))
review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(review)
prices, bulk = review.prices, review.bulk
receipts, edit, links, week, shop, stock = review.receipts, review.edit, review.links, review.week, review.shop, review.stock
settings = bulk.settings
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, B, ROOT = stock.A, stock.B, stock.ROOT
MIGRATION = "20261201150000_v11_05_e4_lot_dates.sql"
MIGRATIONS = review.MIGRATIONS + [MIGRATION]
PAST, OLDER = "2026-11-01", "2026-10-15"


def apply() -> None:
    run(file=ROOT / "supabase/migrations" / MIGRATION)


def replay() -> None:
    """Every earlier scenario, in the order of test-stock-review-db.py, on the replaced commands."""
    stock.tests(cache_table_is_complete=True)
    stock.routine_tests(capability=10)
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
    apply()
    receipts.tests()
    prices.tests()
    bulk.tests()
    review.tests()


def today() -> str:
    return run("SELECT ((now() AT TIME ZONE 'Europe/Paris')::date)::text;")


def dates(item: str) -> str:
    return run("SELECT coalesce(opened_at::text,'-')||' '||coalesce(stored_since::text,'-') FROM inventory WHERE id=" + literal(item) + ";")


def stored(item: str, day: str | None) -> None:
    """A lot stored on another day: what an undo may write, nothing else."""
    run("BEGIN; SELECT set_config('smart.restore_lot_dates','on',true); UPDATE inventory SET stored_since="
        + ("NULL" if day is None else literal(day)) + " WHERE id=" + literal(item) + "; COMMIT;")


def adjust(item: str, quantity: float, unit: str, **fields) -> dict:
    return stock.command("adjust_inventory", {"items": [{"id": item, "quantity": quantity, "unit": unit,
                                                          "expected_version": stock.version(item), **fields}]})


def undo(original: dict) -> None:
    stock.execute(stock.command("undo_stock", {"original_command_id": original["command_id"]}))


def tests(capability: int = 10) -> None:
    """The dates of a lot; replayed by later steps with their own capability."""
    def every_lot_enters_on_its_day():
        direct = review.lot("Riz E4", 1, "kg", "Placard")
        equal(dates(direct), "- " + today())
        # A date sent with a direct insert is not taken: the database writes it.
        forged = str(uuid.uuid4())
        run("INSERT INTO inventory(id,user_id,product_id,quantity,unit,location,stored_since) VALUES(" + literal(forged) + "," + literal(A)
            + "," + literal(shop.product("Pâtes E4", "kg")) + ",1,'kg','Placard'," + literal(OLDER) + ");", owner=A)
        equal(dates(forged), "- " + today())
        line = str(uuid.uuid4())
        run("INSERT INTO shopping_list(id,user_id,product_id,quantity,unit,is_purchased) VALUES(" + literal(line) + "," + literal(A) + ","
            + literal(shop.product("Lait E4", "l")) + ",1,'l',true);")
        result = stock.execute(stock.command("transfer_shopping", {"items": [{"id": line, "expected_version": int(run(
            "SELECT stock_version FROM shopping_list WHERE id=" + literal(line) + ";")), "location": "Frigo"}]}))
        equal(dates(result["inventory_ids"][0]), "- " + today())
        # A lot topped up keeps the day it entered.
        stored(direct, PAST)
        stock.execute(adjust(direct, 2, "kg"))
        equal(dates(direct), "- " + PAST)
    check("every new lot enters on the day of Paris, written by the database; a lot topped up keeps its day", every_lot_enters_on_its_day)

    def only_a_change_of_kind_dates_a_lot():
        item = review.lot("Beurre E4", 1, "pièce", "Frigo", product_unit="pièce")
        stored(item, PAST)
        stock.execute(adjust(item, 1, "pièce", location="Réfrigérateur"))
        equal(dates(item), "- " + PAST)
        stock.execute(adjust(item, 0.5, "pièce"))
        review.review([review.at(item, "keep")])
        equal(dates(item), "- " + PAST)
        stock.execute(adjust(item, 0.5, "pièce", location="Placard"))
        equal(dates(item), "- " + today())
        stored(item, PAST)
        stock.execute(adjust(item, 0.5, "pièce", location="Cave E4"))
        equal(dates(item), "- " + today())
        # A lot « À ranger » given its location by the inventory review enters it then.
        loose = review.lot("Thé E4", 1, "kg", None)
        stored(loose, PAST)
        review.review([review.at(loose, "keep", location="Placard")])
        equal(dates(loose), "- " + today())
        # A date written directly is not taken either.
        run("UPDATE inventory SET stored_since=" + literal(OLDER) + " WHERE id=" + literal(item) + ";", owner=A)
        equal(dates(item), "- " + today())
    check("only a change of kind of location dates a lot again; a rename, a step or « J'en ai encore » do not", only_a_change_of_kind_dates_a_lot)

    def opened_never_in_the_future():
        equal(run("SELECT stock_routine_capabilities();", owner=A), str(capability))
        item = review.lot("Yaourt E4", 4, "pièce", "Frigo", product_unit="pièce")
        stock.execute(adjust(item, 4, "pièce", opened_at="2026-11-28"))
        equal(dates(item), "2026-11-28 " + today())
        stock.execute(adjust(item, 4, "pièce", opened_at=today()))
        equal(dates(item).split(" ")[0], today())
        tomorrow = run("SELECT (((now() AT TIME ZONE 'Europe/Paris')::date)+1)::text;")
        for value in (tomorrow, "demain", "2026-02-31", 5, "28/11/2026"):
            stock.execute(adjust(item, 4, "pièce", opened_at=value), error="INVALID_DATE")
        stock.execute(adjust(item, 4, "pièce", opened_at=None))
        equal(dates(item), "- " + today())
        run("UPDATE inventory SET opened_at=" + literal(tomorrow) + " WHERE id=" + literal(item) + ";", owner=A, error="INVALID_DATE")
        run("INSERT INTO inventory(user_id,product_id,quantity,unit,opened_at) VALUES(" + literal(A) + "," + literal(shop.product("Crème E4", "l"))
            + ",1,'l'," + literal(tomorrow) + ");", owner=A, error="INVALID_DATE")
        # An opening older than the lot is taken: the lot may have been opened before it was entered.
        run("UPDATE inventory SET opened_at=" + literal(OLDER) + " WHERE id=" + literal(item) + ";", owner=A)
        equal(dates(item), OLDER + " " + today())
        # A lot opened in the past stays valid when its other columns change.
        stored(item, PAST)
        run("UPDATE inventory SET opened_at='2000-01-01', quantity=3 WHERE id=" + literal(item) + ";")
        stock.execute(adjust(item, 2, "pièce"))
        equal(dates(item), "2000-01-01 " + PAST)
    check("a lot is opened on a day, never in the future (Paris), cleared with null; refused in direct writes too", opened_never_in_the_future)

    def undo_puts_the_dates_back():
        item = review.lot("Jambon E4", 4, "tranche", "Frigo", product_unit="tranche")
        stored(item, PAST)
        moved = adjust(item, 3, "tranche", location="Placard", opened_at="2026-11-30")
        stock.execute(moved)
        equal(dates(item), "2026-11-30 " + today())
        undo(moved)
        equal(dates(item), "- " + PAST)
        equal(review.state(item), "4 tranche @Frigo")
        # A lot from before E4: no day stored, none after the undo of its review either.
        loose = review.lot("Lentilles E4", 1, "kg", None)
        stored(loose, None)
        placed = review.review([review.at(loose, "keep", location="Placard")])
        equal(dates(loose), "- " + today())
        stock.execute(stock.command("undo_stock", {"original_command_id": placed["command_id"]}))
        equal(dates(loose), "- -")
        equal(review.state(loose), "1 kg @-")
        # Outside an undo, the flag is gone: a later move dates the lot again.
        stock.execute(adjust(loose, 1, "kg", location="Frigo"))
        equal(dates(loose), "- " + today())
    check("undo puts back the day a lot was opened and the day it entered its location", undo_puts_the_dates_back)

    # Review 2026-12-01: an undo of a command written before E4, the freezer to the fridge, a past opening written directly.
    def review_cases():
        item = review.lot("Petits pois E4", 600, "g", "Congélateur", product_unit="g")
        stored(item, PAST)
        stock.execute(adjust(item, 600, "g", location="Frigo"))
        equal(dates(item), "- " + today())
        old = review.lot("Moutarde E4", 1, "pot", "Placard", product_unit="pot")
        run("UPDATE inventory SET opened_at='2026-11-02' WHERE id=" + literal(old) + ";", owner=A)
        stored(old, OLDER)
        command = adjust(old, 0.5, "pot")
        stock.execute(command)
        # The movement as a command of before E4 wrote it: its snapshot without the two dates.
        run("UPDATE stock_movements SET snapshot=snapshot-'opened_at'-'stored_since' WHERE command_id=" + literal(command["command_id"]) + ";")
        undo(command)
        equal(dates(old), "2026-11-02 " + OLDER)
        direct = str(uuid.uuid4())
        run("INSERT INTO inventory(id,user_id,product_id,quantity,unit,opened_at) VALUES(" + literal(direct) + "," + literal(A) + ","
            + literal(shop.product("Miel E4", "pot")) + ",1,'pot','2026-11-15');", owner=A)
        equal(dates(direct), "2026-11-15 " + today())
    check("an undo from before E4 keeps the lot's dates; the freezer to the fridge dates it; a past opening is taken in a direct insert", review_cases)

    def own_duration_or_hidden():
        milk, cream, eggs = shop.product("Lait E4 réglage", "l"), shop.product("Crème E4 réglage", "l"), shop.product("Œufs E4 réglage", "pièce")
        run("INSERT INTO pantry_product_settings(user_id,product_id,opened_shelf_life_days) VALUES(" + literal(A) + "," + literal(milk) + ",4);", owner=A)
        run("INSERT INTO pantry_product_settings(user_id,product_id,conservation_hidden) VALUES(" + literal(A) + "," + literal(cream) + ",true);", owner=A)
        run("INSERT INTO pantry_product_settings(user_id,product_id) VALUES(" + literal(A) + "," + literal(eggs) + ");", owner=A,
            error="pantry_product_settings_useful")
        for days in ("0", "366", "-1"):
            run("INSERT INTO pantry_product_settings(user_id,product_id,opened_shelf_life_days) VALUES(" + literal(A) + "," + literal(eggs) + "," + days + ");",
                owner=A, error="pantry_product_settings_opened_days")
        run("UPDATE pantry_product_settings SET opened_shelf_life_days=5,conservation_hidden=true WHERE product_id=" + literal(milk) + ";", owner=A)
        equal(run("SELECT opened_shelf_life_days||':'||conservation_hidden||':'||settings_version FROM pantry_product_settings WHERE product_id="
                  + literal(milk) + ";", owner=A), "5:true:1")
        equal(run("WITH u AS (UPDATE pantry_product_settings SET opened_shelf_life_days=9 WHERE user_id=" + literal(A)
                  + " RETURNING 1) SELECT count(*) FROM u;", owner=B), "0")
        run("SELECT opened_shelf_life_days FROM pantry_product_settings;", role="anon", error="permission denied")
        # A setting left with nothing in it is refused: the client deletes the row instead.
        run("UPDATE pantry_product_settings SET conservation_hidden=false WHERE product_id=" + literal(cream) + ";", owner=A,
            error="pantry_product_settings_useful")
    check("the account's own duration after opening, or its marker hidden, is a product setting, bounded and private", own_duration_or_hidden)

    def nothing_moves_on_existing_lots():
        # Applied again: no lot written, no version or date moved.
        before = run("SELECT md5(string_agg(id||':'||stock_version||':'||updated_at||':'||coalesce(stored_since::text,'-'),',' ORDER BY id)) FROM inventory;")
        apply()
        equal(run("SELECT md5(string_agg(id||':'||stock_version||':'||updated_at||':'||coalesce(stored_since::text,'-'),',' ORDER BY id)) FROM inventory;"), before)
    check("the migration runs twice and writes no lot", nothing_moves_on_existing_lots)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-personalization-schema.sql")
        run(shop.PRODUCTION_MIRROR)
        run(week.MENU_MIRROR)
        review.waste_table()
        for name in review.MIGRATIONS:
            run(file=ROOT / "supabase/migrations" / name)
        # Lots from before E4: their dates stay empty, their versions and dates unchanged.
        old = review.lot("Lot ancien E4", 1, "kg", "Frigo")
        before = run("SELECT stock_version||':'||updated_at FROM inventory WHERE id=" + literal(old) + ";")
        apply()
        equal(run("SELECT stock_version||':'||updated_at||':'||coalesce(stored_since::text,'-') FROM inventory WHERE id=" + literal(old) + ";"),
              before + ":-")
        apply()  # idempotent
        replay()
        tests()
        print(f"{stock.checks} groups passed with the dates of a lot on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
