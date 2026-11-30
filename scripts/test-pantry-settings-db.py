#!/usr/bin/env python3
"""V11-05 E3 product settings on real local PostgreSQL (20261130150100_v11_05_e3_pantry_product_settings.sql).

Same disposable database as test-storage-locations-db.py, with every migration of its chain applied
(its scenarios are replayed there, not here: this table touches no earlier one). Checks that a
setting is private to its account and written by it directly (D17): a staple, a minimum with its
unit or both (D4), bounded, its unit trimmed, its version bumped by each change, its account,
product and version out of the client's reach, and erased with its product.
"""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("locations_tests", Path(__file__).with_name("test-storage-locations-db.py"))
locations = importlib.util.module_from_spec(spec)
spec.loader.exec_module(locations)
shop, week, stock = locations.shop, locations.week, locations.stock
run, literal, check, equal = stock.run, stock.literal, stock.check, stock.assert_equal
A, B, ROOT = stock.A, stock.B, stock.ROOT
MIGRATION = "20261130150100_v11_05_e3_pantry_product_settings.sql"
MIGRATIONS = locations.MIGRATIONS + [MIGRATION]


def setting(product: str, staple: bool = True, minimum: str = "NULL", unit: str | None = None,
            owner: str = A, error: str | None = None) -> str:
    sql = ("INSERT INTO pantry_product_settings(user_id,product_id,is_staple,min_quantity,min_unit) VALUES("
           + literal(owner) + "," + literal(product) + "," + str(staple).lower() + "," + minimum + ","
           + ("NULL" if unit is None else literal(unit)) + ") RETURNING settings_version;")
    return run(sql, owner=owner, error=error)


def row(product: str, owner: str = A) -> str:
    return run("SELECT is_staple||':'||coalesce(min_quantity::text,'-')||':'||coalesce(min_unit,'-')||':'||settings_version"
               " FROM pantry_product_settings WHERE user_id=" + literal(owner) + " AND product_id=" + literal(product) + ";")


def tests() -> None:
    rice, oil, salt = shop.product("Riz E3 réglage", "kg"), shop.product("Huile E3 réglage", "l"), shop.product("Sel E3 réglage", "g")

    def private_and_direct():
        equal(setting(rice, minimum="2", unit="  paquet "), "0")
        equal(row(rice), "true:2:paquet:0")
        equal(run("SELECT count(*) FROM pantry_product_settings;", owner=B), "0")
        setting(oil, owner=B, error=None)
        run("INSERT INTO pantry_product_settings(user_id,product_id,is_staple) VALUES(" + literal(A) + "," + literal(salt) + ",true);",
            owner=B, error="row-level security")
        equal(run("WITH u AS (UPDATE pantry_product_settings SET is_staple=false,min_quantity=1,min_unit='kg' WHERE user_id="
                  + literal(A) + " RETURNING 1) SELECT count(*) FROM u;", owner=B), "0")
        equal(run("WITH d AS (DELETE FROM pantry_product_settings WHERE user_id=" + literal(A) + " RETURNING 1) SELECT count(*) FROM d;", owner=B), "0")
        equal(row(rice), "true:2:paquet:0")
        run("SELECT count(*) FROM pantry_product_settings;", role="anon", error="permission denied")
    check("a setting is private to its account, which writes it directly; another account and anon cannot", private_and_direct)

    def bounded():
        for minimum, unit, error in (("2", None, "pantry_product_settings_minimum"), ("NULL", "kg", "pantry_product_settings_minimum"),
                                     ("0", "kg", "pantry_product_settings_quantity"), ("-1", "kg", "pantry_product_settings_quantity"),
                                     ("'NaN'", "kg", "pantry_product_settings_quantity"), ("'Infinity'", "kg", "pantry_product_settings_quantity"),
                                     ("100001", "kg", "pantry_product_settings_quantity"), ("1", "   ", "pantry_product_settings_unit"),
                                     ("1", "u" * 41, "pantry_product_settings_unit")):
            setting(salt, minimum=minimum, unit=unit, error=error)
        setting(salt, staple=False, error="pantry_product_settings_useful")
        equal(setting(salt, staple=False, minimum="250", unit="g"), "0")
        setting(salt, error="pantry_product_settings_pkey")
    check("a minimum has its unit, both bounded; an empty setting is refused; one setting per product", bounded)

    def versioned_and_out_of_reach():
        run("UPDATE pantry_product_settings SET min_quantity=3 WHERE product_id=" + literal(rice) + " AND settings_version=0;", owner=A)
        equal(row(rice), "true:3:paquet:1")
        equal(run("WITH u AS (UPDATE pantry_product_settings SET min_quantity=4 WHERE product_id=" + literal(rice)
                  + " AND settings_version=0 RETURNING 1) SELECT count(*) FROM u;", owner=A), "0")
        run("UPDATE pantry_product_settings SET min_unit=' sachet ' WHERE product_id=" + literal(rice) + ";", owner=A)
        equal(row(rice), "true:3:sachet:2")
        for column, value in (("user_id", literal(B)), ("product_id", literal(oil)), ("settings_version", "0"), ("updated_at", "now()")):
            run("UPDATE pantry_product_settings SET " + column + "=" + value + " WHERE product_id=" + literal(rice) + ";",
                owner=A, error="permission denied")
        run("INSERT INTO pantry_product_settings(user_id,product_id,is_staple,settings_version) VALUES(" + literal(A) + "," + literal(oil)
            + ",true,9);", owner=A, error="permission denied")
        equal(run("WITH d AS (DELETE FROM pantry_product_settings WHERE product_id=" + literal(salt) + " RETURNING 1) SELECT count(*) FROM d;", owner=A), "1")
    check("each change bumps the version, a stale one changes nothing; account, product and version are out of reach", versioned_and_out_of_reach)

    def erased_with_product():
        run("DELETE FROM products WHERE id=" + literal(rice) + ";")
        equal(run("SELECT count(*) FROM pantry_product_settings WHERE product_id=" + literal(rice) + ";"), "0")
    check("a setting goes with its product", erased_with_product)


if __name__ == "__main__":
    run("CREATE DATABASE " + stock.DATABASE + ";", database="postgres")
    try:
        run(file=ROOT / "supabase/tests/v10-personalization-schema.sql")
        run(shop.PRODUCTION_MIRROR)
        run(week.MENU_MIRROR)
        for name in MIGRATIONS:
            run(file=ROOT / "supabase/migrations" / name)
        run(file=ROOT / "supabase/migrations" / MIGRATION)  # idempotent
        tests()
        print(f"{stock.checks} groups passed with product settings on real local PostgreSQL.")
    finally:
        run("DROP DATABASE " + stock.DATABASE + " WITH (FORCE);", database="postgres")
