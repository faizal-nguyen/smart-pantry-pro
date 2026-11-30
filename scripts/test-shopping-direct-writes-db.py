#!/usr/bin/env python3
"""V11-05 D15 on real local PostgreSQL (20261130140000_v11_05_d15_shopping_list_direct_writes.sql).

Same disposable database as test-receipt-scans-db.py, whose schema gives authenticated the direct
writes production has (supabase/tests/v10-schema.sql). RLS and the four owner policies of
shopping_list come from 20250803063742, which that schema includes. A client writes the list directly before the
migration; a column grant is added as drift; the migration runs twice. Then no direct write is left
to anon or authenticated, the owner still reads its own rows, supabase/checks/security-ownership.sql
reports the state, and every stock, menu, shopping, link, menu edit and receipt scenario is replayed:
each writes the list through a command only. Last, a grant inherited from another role makes the
migration fail without any change, and the documented rollback is checked, then undone.
"""
import importlib.util
import json
from pathlib import Path
import uuid

spec = importlib.util.spec_from_file_location("receipt_tests", Path(__file__).with_name("test-receipt-scans-db.py"))
receipts = importlib.util.module_from_spec(spec)
spec.loader.exec_module(receipts)
edit, links, week, shop, stock = receipts.edit, receipts.links, receipts.week, receipts.shop, receipts.stock
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, B, ROOT = stock.A, stock.B, stock.ROOT
MIGRATION = "20261130140000_v11_05_d15_shopping_list_direct_writes.sql"
MIGRATIONS = receipts.MIGRATIONS + [MIGRATION]
CHECK = ROOT / "supabase/checks/security-ownership.sql"
INHERITED = "d15_writer_" + uuid.uuid4().hex[:8]
DENIED = "permission denied for table shopping_list"
WRITES = ["authenticated:DELETE", "authenticated:INSERT", "authenticated:UPDATE"]


def apply() -> None:
    run(file=ROOT / "supabase/migrations" / MIGRATION)


def direct_writes() -> list | None:
    return json.loads(run(file=CHECK))["shopping_direct_writes"]


def counted(sql: str, owner: str = A) -> str:
    """Rows touched by one statement run as the signed-in owner."""
    return run("WITH touched AS (" + sql + " RETURNING 1) SELECT count(*) FROM touched;", owner=owner)


def insert(identity: str, product: str, owner: str = A) -> str:
    return ("INSERT INTO shopping_list(id,user_id,product_id,quantity,unit) VALUES("
            + literal(identity) + "," + literal(owner) + "," + literal(product) + ",1,'kg')")


def old_client_writes() -> None:
    def written_directly():
        product, row = shop.product("Farine D15", "kg"), str(uuid.uuid4())
        equal(counted(insert(row, product)), "1")
        equal(counted("UPDATE shopping_list SET quantity=2 WHERE id=" + literal(row)), "1")
        equal(counted("DELETE FROM shopping_list WHERE id=" + literal(row)), "1")
        equal(direct_writes(), WRITES)
        run("DELETE FROM products WHERE id=" + literal(product) + ";")
    check("before D15, a client writes its list directly and the check reports it", written_directly)


def writes_refused() -> None:
    product = shop.product("Sucre D15", "kg")
    mine, theirs = shop.seed("Sucre D15", 1, "kg"), shop.seed("Sucre D15", 1, "kg", owner=B)

    def refused():
        run(insert(str(uuid.uuid4()), product) + ";", owner=A, error=DENIED)
        run("UPDATE shopping_list SET quantity=3 WHERE id=" + literal(mine) + ";", owner=A, error=DENIED)
        run("UPDATE shopping_list SET is_purchased=true WHERE id=" + literal(mine) + ";", owner=A, error=DENIED)
        run("DELETE FROM shopping_list WHERE id=" + literal(mine) + ";", owner=A, error=DENIED)
        run("TRUNCATE shopping_list;", owner=A, error=DENIED)
        run(insert(str(uuid.uuid4()), product) + ";", role="anon", error=DENIED)
        equal(run("SELECT quantity||':'||is_purchased FROM shopping_list WHERE id=" + literal(mine) + ";"), "1:false")
    check("after D15, insert, update (the drifted column too), delete and truncate are refused to users", refused)

    def still_read():
        equal(run("SELECT string_agg(id::text,',') FROM shopping_list WHERE id IN (" + literal(mine) + "," + literal(theirs) + ");", owner=A), mine)
        equal(direct_writes(), None)
        equal(run("SELECT has_table_privilege('authenticated','public.shopping_list','SELECT');"), "t")
        equal(run("WITH touched AS (UPDATE shopping_list SET quantity=quantity WHERE id=" + literal(mine)
                  + " RETURNING 1) SELECT count(*) FROM touched;", role="service_role"), "1")
    check("the owner still reads its own rows only, the service role still writes, the check is clean", still_read)
    run("DELETE FROM shopping_list WHERE id IN (" + literal(mine) + "," + literal(theirs) + "); DELETE FROM products WHERE id=" + literal(product) + ";")


def replay() -> None:
    """Every earlier scenario, in the order of test-receipt-scans-db.py, with D15 in place."""
    stock.tests(cache_table_is_complete=True)
    stock.routine_tests(capability=7)
    week.profile.tests()
    week.pantry.tests()
    week.units.tests()
    week.menu.tests()
    run(shop.UNIQUE_CATALOGUE)
    shop.tests()
    week.tests()
    links.tests()
    edit.tests()
    # The duplicate-plans scenario replays 20261126090000, which puts back its command body.
    run(file=ROOT / "supabase/migrations" / receipts.MIGRATIONS[-1])
    receipts.tests()
    check("the replayed migrations give no direct write back", lambda: equal(direct_writes(), None))


def guard_and_rollback() -> None:
    def inherited_grant_fails():
        run("CREATE ROLE " + INHERITED + " NOLOGIN; GRANT INSERT ON public.shopping_list TO " + INHERITED
            + "; GRANT " + INHERITED + " TO authenticated;")
        run("GRANT UPDATE ON public.shopping_list TO authenticated;")
        output = run(file=ROOT / "supabase/migrations" / MIGRATION, error="D15: authenticated can still write public.shopping_list")
        assert "D15" in output, output
        equal(run("SELECT has_table_privilege('authenticated','public.shopping_list','UPDATE');"), "t")
        run("REVOKE " + INHERITED + " FROM authenticated; REVOKE ALL ON public.shopping_list FROM " + INHERITED + "; DROP ROLE " + INHERITED + ";")
        apply()
        equal(direct_writes(), None)
    check("a write inherited from another role fails the migration, which then changes nothing", inherited_grant_fails)

    def rollback_then_again():
        product, row = shop.product("Sel D15", "kg"), str(uuid.uuid4())
        run("GRANT INSERT, UPDATE, DELETE ON public.shopping_list TO authenticated;")
        equal(counted(insert(row, product)), "1")
        equal(direct_writes(), WRITES)
        apply()
        run("DELETE FROM shopping_list WHERE id=" + literal(row) + ";", owner=A, error=DENIED)
        equal(direct_writes(), None)
    check("the documented rollback gives direct writes back; the migration removes them again", rollback_then_again)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-personalization-schema.sql")
        run(shop.PRODUCTION_MIRROR)
        run(week.MENU_MIRROR)
        for name in receipts.MIGRATIONS:
            run(file=ROOT / "supabase/migrations" / name)
        old_client_writes()
        run("GRANT UPDATE (is_purchased) ON public.shopping_list TO authenticated;")  # drift: a column grant
        apply()
        apply()  # idempotent
        writes_refused()
        replay()
        guard_and_rollback()
        print(f"{stock.checks} groups passed with the shopping list written by commands only on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
        run("DROP ROLE IF EXISTS " + INHERITED + ";", database="postgres")
