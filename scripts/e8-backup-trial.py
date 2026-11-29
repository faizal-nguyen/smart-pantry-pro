#!/usr/bin/env python3
"""Restore trial of the V11-06 E8 backup (supabase/checks/e8-orphan-tables-backup.sql).

    python3 scripts/e8-backup-trial.py <backup.json>                     # restore trial, report
    python3 scripts/e8-backup-trial.py <backup.json> --sql [G1 ...]      # restore SQL (of these groups)
    python3 scripts/e8-backup-trial.py <backup.json> --apply <file.sql>... # trial, then these migrations

The trial rebuilds the relations and functions of the backup in a disposable local database,
from the backup alone, reloads the rows, runs the backup query again on the result and compares:
rows, md5 of the rows, columns, constraints, indexes, triggers, policies, grants, sequences,
definitions. With --apply, it then runs each migration twice on that copy of production and
reports what remains. Exit code 0 only when everything matches (and nothing remains).

The restore SQL needs what the G objects reference outside G1-G6 (auth.users, public.recipes,
the shared trigger functions, auth.uid(), the roles, uuid-ossp in schema extensions). The trial
creates stand-ins for them; on a real database they exist. Objects belong to whoever runs the
restore (postgres in the Supabase SQL editor). Uses the local test server of
docs/implementations/V10-01.md (Unix socket only, never an existing database).
"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from typing import NamedTuple
import uuid

ROOT = Path(__file__).resolve().parents[1]
PSQL = os.environ.get("V10_TEST_PSQL", "/opt/homebrew/opt/postgresql@16/bin/psql")
SOCKET = "/private/tmp/smart-grocery-v10-pg"
PORT = "55438"
BACKUP_QUERY = ROOT / "supabase/checks/e8-orphan-tables-backup.sql"
MARKER = "V11-06 E8 G1-G6"
PRIVILEGES = {"r": "SELECT", "a": "INSERT", "w": "UPDATE", "d": "DELETE", "D": "TRUNCATE", "x": "REFERENCES",
              "t": "TRIGGER", "m": "MAINTAIN", "X": "EXECUTE", "U": "USAGE"}
# Roles that Supabase grants by default on every new object: revoked before the backup's grants.
DEFAULT_GRANTEES = "PUBLIC, anon, authenticated, service_role"
FOREIGN_KEY = re.compile(r"FOREIGN KEY \(([^)]+)\) REFERENCES ([\w.\"]+)\(([^)]+)\)")
TRIGGER_FUNCTION = re.compile(r"EXECUTE (?:FUNCTION|PROCEDURE) ([\w.\"]+)\(")
# Columns of kept tables that G policies read (production backup of 2026-11-29: the two
# policies of recipe_price_estimates read recipes.user_id and recipes.is_public).
STAND_IN_COLUMNS = {"public.recipes": ("user_id uuid", "is_public boolean DEFAULT false")}
COMPARED = ("kind", "rows", "md5", "row_level_security", "force_row_level_security", "comment", "populated",
            "definition", "columns", "sequences", "constraints", "indexes", "triggers", "policies")


def load(path):
    """The backup as the SQL editor copies it ([{"e8_backup": {...}}]), or the bare value."""
    value = json.loads(Path(path).read_text())
    if isinstance(value, list):
        value = value[0]
    if isinstance(value, dict) and "e8_backup" in value:
        value = value["e8_backup"]
    if isinstance(value, str):
        value = json.loads(value)
    if not isinstance(value, dict) or value.get("backup") != MARKER:
        raise ValueError("not a V11-06 E8 backup")
    if value.get("search_path") != '""':
        raise ValueError("backup taken with a search_path: its definitions may not be schema-qualified")
    return value


def ident(name):
    return '"' + name.replace('"', '""') + '"'


def literal(text):
    return "'" + text.replace("'", "''") + "'"


def dollar(text):
    tag = "e8"
    while f"${tag}$" in text:
        tag += "x"
    return f"${tag}${text}${tag}$"


def acl_items(acl, owner, ignored=frozenset()):
    """(grantee, privileges, with grant option) of an acl, without the owner's own entry and
    without the ignored privilege letters."""
    items = []
    for item in acl or []:
        grantee, rest = item.split("=", 1)
        letters = rest.split("/", 1)[0]
        grantee = grantee.strip('"')
        if grantee == owner:
            continue
        kept = [(c, letters[i + 1:i + 2] == "*") for i, c in enumerate(letters) if c != "*" and c not in ignored]
        plain = [PRIVILEGES[c] for c, option in kept if not option]
        granted = [PRIVILEGES[c] for c, option in kept if option]
        if plain or granted:
            items.append((grantee or "PUBLIC", tuple(sorted(plain)), tuple(sorted(granted))))
    return sorted(items)


def grant_statements(acl, owner, target, ignored=frozenset()):
    if acl is None:
        return []
    statements = [f"REVOKE ALL ON {target} FROM {DEFAULT_GRANTEES};"]
    for grantee, plain, granted in acl_items(acl, owner, ignored):
        role = "PUBLIC" if grantee == "PUBLIC" else ident(grantee)
        if plain:
            statements.append(f"GRANT {', '.join(plain)} ON {target} TO {role};")
        if granted:
            statements.append(f"GRANT {', '.join(granted)} ON {target} TO {role} WITH GRANT OPTION;")
    return statements


def sequence_options(seq):
    return (f"INCREMENT BY {seq['increment']} MINVALUE {seq['min']} MAXVALUE {seq['max']} START WITH {seq['start']} "
            f"CACHE {seq['cache']} {'CYCLE' if seq['cycle'] else 'NO CYCLE'}")


def column_sql(column, sequences):
    sql = f"{ident(column['name'])} {column['type']}"
    if column["generated"]:
        sql += f" GENERATED ALWAYS AS ({column['default']}) STORED"
    elif column["identity"]:
        seq = next(s for s in sequences if s["identity"] and s["column"] == column["name"])
        sql += (f" GENERATED {'ALWAYS' if column['identity'] == 'a' else 'BY DEFAULT'} AS IDENTITY "
                f"(SEQUENCE NAME {seq['name']} {sequence_options(seq)})")
    elif column["default"] is not None:
        sql += f" DEFAULT {column['default']}"
    return sql + (" NOT NULL" if column["not_null"] else "")


def restore_sql(backup, ignored=frozenset(), groups=None):
    """Plain SQL rebuilding the backup's relations, rows and functions, in one transaction.
    ignored: privilege letters the target server does not know (MAINTAIN before PostgreSQL 17).
    groups: only these groups (the groups are independent: no key, policy or view joins two)."""
    relations = [r for r in backup["relations"] if not groups or r["group"] in groups]
    functions = [f for f in backup["functions"] or [] if not groups or f["group"] in groups]
    tables = [r for r in relations if r["kind"] == "table"]
    views = [r for r in relations if r["kind"] in ("view", "materialized view")]
    out = ["BEGIN;", "SET LOCAL search_path = '';", "SET LOCAL check_function_bodies = off;"]
    for table in tables:
        for seq in table["sequences"] or []:
            if not seq["identity"]:
                out.append(f"CREATE SEQUENCE {seq['name']} AS {seq['data_type']} {sequence_options(seq)};")
    for table in tables:
        name = f"public.{ident(table['name'])}"
        sequences = table["sequences"] or []
        out.append(f"CREATE TABLE {name} ({', '.join(column_sql(c, sequences) for c in table['columns'])});")
        for seq in table["sequences"] or []:
            if not seq["identity"]:
                out.append(f"ALTER SEQUENCE {seq['name']} OWNED BY {name}.{ident(seq['column'])};")
    for table in tables:
        if not table["data"]:
            continue
        name = f"public.{ident(table['name'])}"
        columns = ", ".join(ident(c["name"]) for c in table["columns"] if not c["generated"])
        overriding = " OVERRIDING SYSTEM VALUE" if any(c["identity"] for c in table["columns"]) else ""
        rows = dollar(json.dumps(table["data"], ensure_ascii=False))
        out.append(f"INSERT INTO {name} ({columns}){overriding} SELECT {columns} "
                   f"FROM jsonb_populate_recordset(NULL::{name}, {rows}::jsonb);")
        for seq in table["sequences"] or []:
            if seq["last_value"] is not None:
                out.append(f"SELECT setval(pg_get_serial_sequence({literal(name)}, {literal(seq['column'])}), "
                           f"{seq['last_value']}, true);")
    for foreign in (False, True):
        for table in tables:
            for constraint in table["constraints"] or []:
                if (constraint["type"] == "f") == foreign:
                    out.append(f"ALTER TABLE public.{ident(table['name'])} ADD CONSTRAINT {ident(constraint['name'])} "
                               f"{constraint['definition']};")
    for view in views:
        definition = view["definition"].rstrip().rstrip(";")
        if view["kind"] == "view":
            out.append(f"CREATE VIEW public.{ident(view['name'])} AS {definition};")
        else:
            out.append(f"CREATE MATERIALIZED VIEW public.{ident(view['name'])} AS {definition} "
                       f"WITH {'DATA' if view['populated'] else 'NO DATA'};")
    for relation in relations:
        out.extend(f"{index};" for index in relation["indexes"] or [])
    for function in functions:
        out.append(function["definition"].rstrip() + ";")
    for relation in relations:
        name = f"public.{ident(relation['name'])}"
        out.extend(f"{trigger};" for trigger in relation["triggers"] or [])
        if relation["row_level_security"]:
            out.append(f"ALTER TABLE {name} ENABLE ROW LEVEL SECURITY;")
        if relation["force_row_level_security"]:
            out.append(f"ALTER TABLE {name} FORCE ROW LEVEL SECURITY;")
        for policy in relation["policies"] or []:
            roles = ", ".join("PUBLIC" if role == "public" else ident(role) for role in policy["roles"])
            sql = f"CREATE POLICY {ident(policy['name'])} ON {name} AS {policy['permissive']} FOR {policy['command']} TO {roles}"
            if policy["using"] is not None:
                sql += f" USING ({policy['using']})"
            if policy["with_check"] is not None:
                sql += f" WITH CHECK ({policy['with_check']})"
            out.append(sql + ";")
        if relation["comment"] is not None:
            kind = {"table": "TABLE", "view": "VIEW", "materialized view": "MATERIALIZED VIEW"}[relation["kind"]]
            out.append(f"COMMENT ON {kind} {name} IS {literal(relation['comment'])};")
        out.extend(grant_statements(relation["acl"], relation["owner"], f"TABLE {name}", ignored))
    for function in functions:
        out.extend(grant_statements(function["acl"], function["owner"], f"FUNCTION {function['signature']}", ignored))
    out.append("COMMIT;")
    return "\n".join(out) + "\n"


def stand_ins(backup):
    """What the G objects reference outside G1-G6, for the disposable database only."""
    roles = set()
    for entry in backup["relations"] + (backup["functions"] or []):
        roles.update(grantee for grantee, _, _ in acl_items(entry["acl"], entry["owner"]) if grantee != "PUBLIC")
    for relation in backup["relations"]:
        for policy in relation["policies"] or []:
            roles.update(role for role in policy["roles"] if role != "public")
    out = [f"DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = {literal(role)}) THEN "
           f"CREATE ROLE {ident(role)} NOLOGIN; END IF; END $$;" for role in sorted(roles | {"anon", "authenticated", "service_role"})]
    out += [
        "CREATE SCHEMA IF NOT EXISTS extensions;",
        'CREATE EXTENSION IF NOT EXISTS "uuid-ossp" SCHEMA extensions;',
        "CREATE EXTENSION IF NOT EXISTS pgcrypto SCHEMA extensions;",
        "CREATE SCHEMA IF NOT EXISTS auth;",
        "CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY);",
        "CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;",
        "CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT NULL::text $$;",
        "CREATE OR REPLACE FUNCTION auth.email() RETURNS text LANGUAGE sql STABLE AS $$ SELECT NULL::text $$;",
        "CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb $$;",
    ]
    names = {f"public.{r['name']}" for r in backup["relations"]}
    for relation in backup["relations"]:
        types = {c["name"]: c["type"] for c in relation["columns"] or []}
        for constraint in relation["constraints"] or []:
            match = FOREIGN_KEY.search(constraint["definition"]) if constraint["type"] == "f" else None
            if not match or match.group(2) in names:
                continue
            local = [c.strip() for c in match.group(1).split(",")]
            remote = [c.strip() for c in match.group(3).split(",")]
            columns = ", ".join(f"{r} {types[l]}" for l, r in zip(local, remote))
            out.append(f"CREATE TABLE IF NOT EXISTS {match.group(2)} ({columns}, PRIMARY KEY ({', '.join(remote)}));")
            out.extend(f"ALTER TABLE {match.group(2)} ADD COLUMN IF NOT EXISTS {column};"
                       for column in STAND_IN_COLUMNS.get(match.group(2), ()))
            values = sorted({tuple(row[l] for l in local) for row in relation["data"] or []
                             if all(row[l] is not None for l in local)})
            for value in values:
                out.append(f"INSERT INTO {match.group(2)} ({', '.join(remote)}) VALUES "
                           f"({', '.join(literal(str(v)) for v in value)}) ON CONFLICT DO NOTHING;")
        for trigger in relation["triggers"] or []:
            function = TRIGGER_FUNCTION.search(trigger).group(1)
            if not any(f["signature"] == f"{function}()" for f in backup["functions"] or []):
                out.append(f"CREATE OR REPLACE FUNCTION {function}() RETURNS trigger LANGUAGE plpgsql "
                           f"AS $$ BEGIN RETURN NEW; END $$;")
    return "\n".join(out) + "\n"


def psql(database, *, sql=None, args=()):
    command = [PSQL, "-X", "-q", "-A", "-t", "-h", SOCKET, "-p", PORT, "-d", database, "-v", "ON_ERROR_STOP=1", *args]
    result = subprocess.run(command, input=sql, text=True, capture_output=True)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip())
    return result.stdout


def take_backup(database):
    return json.loads(psql(database, args=["-c", BACKUP_QUERY.read_text()]))


ARRAY_CAST = re.compile(r"\(ARRAY\[((?:'(?:[^']|'')*'::[a-z ]+(?:, )?)+)\]\)::([a-z ]+)\[\]")
ARRAY_ITEM = re.compile(r"'(?:[^']|'')*'::[a-z ]+")


def element_casts(text):
    """`col IN ('a', 'b')` on a varchar column is stored as ANY ((ARRAY['a'::character varying,
    ...])::text[]); PostgreSQL parsing that text again casts each element instead:
    ANY (ARRAY[('a'::character varying)::text, ...]). Same values, same constraint (pg_dump does it
    too). Rewrites the first form into the second, and nothing else."""
    def rewrite(match):
        items = ARRAY_ITEM.findall(match.group(1))
        return "ARRAY[" + ", ".join(f"({item})::{match.group(2)}" for item in items) + "]"
    return ARRAY_CAST.sub(rewrite, text)


def rewritten(value):
    if isinstance(value, str):
        return element_casts(value)
    if isinstance(value, list):
        return [rewritten(item) for item in value]
    if isinstance(value, dict):
        return {key: rewritten(item) for key, item in value.items()}
    return value


def normalized(entry, ignored):
    compared = {key: rewritten(entry[key]) if key not in ("md5", "rows") else entry[key]
                for key in COMPARED if key in entry}
    compared["grants"] = acl_items(entry["acl"], entry["owner"], ignored)
    return compared


def array_cast_rewrites(backup):
    """Names of the constraints and policies whose text the reparse rewrites (see element_casts)."""
    names = []
    for relation in backup["relations"]:
        for constraint in relation["constraints"] or []:
            if element_casts(constraint["definition"]) != constraint["definition"]:
                names.append(constraint["name"])
        for policy in relation["policies"] or []:
            if any(element_casts(text) != text for text in (policy["using"] or "", policy["with_check"] or "")):
                names.append(policy["name"])
    return names


def compare(backup, restored, ignored=frozenset()):
    """Differences between the backup and the backup of its restore, by object."""
    differences = {}
    pairs = [("relation", backup["relations"], restored["relations"], "name"),
             ("function", backup["functions"] or [], restored["functions"] or [], "signature")]
    for label, before, after, key in pairs:
        after_by_key = {entry[key]: entry for entry in after}
        for entry in before:
            other = after_by_key.pop(entry[key], None)
            if other is None:
                differences[f"{label} {entry[key]}"] = "missing after restore"
                continue
            left, right = normalized(entry, ignored), normalized(other, ignored)
            changed = sorted(k for k in left if left[k] != right.get(k))
            if label == "function" and entry["definition"] != other["definition"]:
                changed.append("definition")
            if changed:
                differences[f"{label} {entry[key]}"] = changed
        for extra in after_by_key:
            differences[f"{label} {extra}"] = "not in the backup"
    if backup["total_rows"] != restored["total_rows"]:
        differences["total_rows"] = [backup["total_rows"], restored["total_rows"]]
    return differences


def unknown_privileges(database="postgres"):
    """Privilege letters the local server does not know: MAINTAIN ('m') before PostgreSQL 17."""
    version = int(psql(database, sql="SHOW server_version_num;").strip())
    return frozenset("m") if version < 170000 else frozenset()


class Trial(NamedTuple):
    restored: dict           # the backup query run again on the restored database
    differences: dict        # by object: what differs from the backup
    ignored: frozenset       # privilege letters the local server does not know
    after_migrations: dict   # with migrations: G objects left, rows of the recipes stand-in


def after_migrations(database, backup, migrations):
    """Runs each migration twice on the restored copy; what is left of the backup's objects."""
    recipes = "SELECT CASE WHEN to_regclass('public.recipes') IS NULL THEN NULL ELSE (SELECT count(*) FROM public.recipes) END;"
    before = psql(database, sql=recipes).strip()
    for path in migrations:
        for _ in range(2):
            psql(database, args=["-f", str(path)])
    relations = ", ".join(literal(f"public.{ident(r['name'])}") for r in backup["relations"])
    functions = ", ".join(literal(f["signature"]) for f in backup["functions"] or []) or "NULL"
    left = json.loads(psql(database, sql=(
        f"SELECT json_build_object("
        f"'relations', (SELECT json_agg(n ORDER BY n) FROM unnest(ARRAY[{relations}]::text[]) n WHERE to_regclass(n) IS NOT NULL), "
        f"'functions', (SELECT json_agg(n ORDER BY n) FROM unnest(ARRAY[{functions}]::text[]) n "
        f"WHERE n IS NOT NULL AND to_regprocedure(n) IS NOT NULL));")))
    return {"relations": left["relations"] or [], "functions": left["functions"] or [],
            "recipes": (before, psql(database, sql=recipes).strip())}


def trial(backup, migrations=()):
    """Restores the backup into a disposable database, compares, then runs the migrations."""
    database = "e8_trial_" + uuid.uuid4().hex[:12]
    ignored = unknown_privileges()
    psql("postgres", sql=f"CREATE DATABASE {database};")
    try:
        psql(database, sql=stand_ins(backup))
        psql(database, sql=restore_sql(backup, ignored))
        restored = take_backup(database)
        left = after_migrations(database, backup, migrations) if migrations else None
        return Trial(restored, compare(backup, restored, ignored), ignored, left)
    finally:
        psql("postgres", sql=f"DROP DATABASE IF EXISTS {database} WITH (FORCE);")


def arguments(argv):
    parser = argparse.ArgumentParser(description="Restore trial of the V11-06 E8 backup.")
    parser.add_argument("backup", help="the JSON value of supabase/checks/e8-orphan-tables-backup.sql")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--sql", nargs="*", metavar="GROUP", help="print the restore SQL (of these groups only)")
    mode.add_argument("--apply", nargs="+", metavar="MIGRATION", type=Path,
                      help="after the trial, run these migrations twice each and report what is left")
    return parser.parse_args(argv[1:])


def main(argv):
    args = arguments(argv)
    backup = load(args.backup)
    if args.sql is not None:
        unknown = sorted(set(args.sql) - {r["group"] for r in backup["relations"]})
        if unknown:
            print(f"unknown groups: {', '.join(unknown)}", file=sys.stderr)
            return 2
        sys.stdout.write(restore_sql(backup, groups=set(args.sql)))
        return 0
    restored, differences, ignored, left = trial(backup, args.apply or ())
    tables = [r for r in backup["relations"] if r["kind"] == "table"]
    print(f"backup taken at {backup['taken_at']} (PostgreSQL {backup['server_version']}), read-only: {backup['read_only']}")
    if ignored:
        print("MAINTAIN grants (PostgreSQL 17) left out of this trial: the local server does not know them; "
              "the --sql restore keeps them")
    rewrites = array_cast_rewrites(backup)
    if rewrites:
        print(f"{len(rewrites)} definitions compared in the form PostgreSQL gives them back (array cast moved "
              f"into each element, same values): {', '.join(sorted(rewrites))}")
    print(f"{len(backup['relations'])} relations, {len(backup['functions'] or [])} functions, "
          f"{backup['total_rows']} rows in {sum(1 for t in tables if t['rows'])} tables")
    for table in tables:
        if table["rows"]:
            after = next(r for r in restored["relations"] if r["name"] == table["name"])
            same = "same md5" if after["md5"] == table["md5"] else "MD5 DIFFERS"
            print(f"  {table['group']} {table['name']}: {table['rows']} -> {after['rows']} rows, {same}")
    if differences:
        print("restore differs from the backup:")
        for name, detail in sorted(differences.items()):
            print(f"  {name}: {detail}")
        return 1
    print("restore identical to the backup")
    if left is None:
        return 0
    print(f"after {len(args.apply)} migrations, each run twice: {len(left['relations'])} of "
          f"{len(backup['relations'])} relations and {len(left['functions'])} of {len(backup['functions'] or [])} "
          f"functions left; recipes stand-in rows {left['recipes'][0]} -> {left['recipes'][1]}")
    for name in left["relations"] + left["functions"]:
        print(f"  still there: {name}")
    return 1 if left["relations"] or left["functions"] or left["recipes"][0] != left["recipes"][1] else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
