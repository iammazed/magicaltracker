#!/usr/bin/env node
/**
 * Proves the USER tables survive an upgrade, and that every statement the app
 * writes them with still matches the schema it will find on the device.
 * Run with `npm run check:schema`.
 *
 * `check:catalog` does this for the five `catalog_` tables, which are a
 * disposable replica rebuilt from a DDL fingerprint. These are the other half
 * and the half that actually hurts: `visits`, `stays`, `trips`, `trip_plans`,
 * `trip_days`, `step_days` and `challenge_marks` hold data nobody can get
 * back, and they are governed by the numbered ladder in `migrate()` instead.
 *
 * Two failures this is built to catch, both of which have really happened in
 * this project:
 *
 *   1. **A column added to the ladder but not to the statements that write
 *      it.** `pull()` names its columns explicitly and `insertPulled` lists
 *      them again positionally, so a missed one is "table visits has no
 *      column named X" — on every sync, for every user, including the ones
 *      who never touched the feature. That is how `destination_id` took down
 *      `onInit` on every existing install.
 *   2. **A column list that grew without its placeholder.** `INSERT INTO
 *      visits (a, b, c) VALUES (?, ?)` is valid TypeScript, passes
 *      `tsc --noEmit`, and throws at runtime on the one path nobody reruns by
 *      hand.
 *
 * Everything is read out of the shipped source rather than transcribed. A
 * test that holds its own copy of the SQL is a test that agrees with itself
 * and nothing else — see the note in AGENTS.md about the step-window test
 * that was deliberately not committed for exactly that reason.
 */

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(join(ROOT, ...p), 'utf8').replace(/\r\n/g, '\n');

const localDb = read('src', 'lib', 'local-db.ts');

let failed = 0;
const check = (label, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}${detail ? '  ' + detail : ''}`);
};

/* ── Pulling template literals back out of TypeScript ─────────────────── */

/**
 * Scans from an opening backtick to its unescaped partner.
 *
 * The migration comments contain escaped backticks — \`area_id\` and friends
 * — so `indexOf('`')` stops in the middle of a comment and truncates the SQL.
 * `check:catalog` can get away with that because `CATALOG_DDL` has none.
 */
function templateAt(src, open) {
  let i = open + 1;
  let out = '';
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') {
      out += src[i + 1] ?? '';
      i += 2;
      continue;
    }
    if (c === '`') return { text: out, end: i };
    out += c;
    i += 1;
  }
  throw new Error('unterminated template literal');
}

/** Every template literal in a file, un-escaped. */
function templates(src) {
  const out = [];
  for (let i = 0; i < src.length; i += 1) {
    if (src[i] !== '`') continue;
    const { text, end } = templateAt(src, i);
    out.push(text);
    i = end;
  }
  return out;
}

/* ── The ladder, step by step ─────────────────────────────────────────── */

/**
 * `{ 1: '<sql>', 2: '<sql>', … }` — each numbered step's own statements, in
 * the order `migrate()` runs them.
 *
 * Read by locating each `if (version < N)` and taking the template literal
 * that follows it, so a step added without being wired into the ladder is
 * simply not here and the version count below fails.
 */
function ladder() {
  const steps = [];
  const re = /if \(version < (\d+)\) \{/g;
  let m;
  while ((m = re.exec(localDb))) {
    const version = Number(m[1]);
    const nextIf = localDb.indexOf('if (version <', m.index + m[0].length);
    const blockEnd = nextIf === -1 ? localDb.length : nextIf;

    /**
     * Anchored to the CALL, not to the next backtick.
     *
     * Looking for a bare backtick finds the ones inside the prose: step 4's
     * comment says the catalog tables are owned by `syncCatalogSchema`, in a
     * `//` comment where the backticks are raw rather than escaped — so the
     * scanner read "syncCatalogSchema" as a step's worth of SQL and handed it
     * to SQLite. The call is unambiguous.
     */
    const CALL = 'execAsync(`';
    const call = localDb.indexOf(CALL, m.index);
    // Step 4 is deliberately empty: it is the one that used to create the
    // catalog tables, and the comment explaining why is all that is left.
    if (call === -1 || call > blockEnd) {
      steps.push({ version, sql: '' });
      continue;
    }
    steps.push({ version, sql: templateAt(localDb, call + CALL.length - 1).text });
  }
  return steps.sort((a, b) => a.version - b.version);
}

const steps = ladder();
const declared = Number(/const SCHEMA_VERSION = (\d+)/.exec(localDb)?.[1]);

check('SCHEMA_VERSION found', Number.isFinite(declared), `= ${declared}`);
check(
  'every version from 1 to SCHEMA_VERSION has a ladder step',
  steps.length === declared && steps.every((s, i) => s.version === i + 1),
  `found ${steps.map((s) => s.version).join(',')}`,
);

/** Runs the ladder up to and including `to`. */
function buildTo(to) {
  const db = new DatabaseSync(':memory:');
  for (const step of steps) {
    if (step.version > to) break;
    if (step.sql.trim()) db.exec(step.sql);
  }
  db.exec(`PRAGMA user_version = ${to}`);
  return db;
}

const columns = (db, table) =>
  db.prepare(`SELECT name FROM pragma_table_info(?)`).all(table).map((r) => r.name);

/* ── 1. A fresh install ───────────────────────────────────────────────── */

const fresh = buildTo(declared);
const freshVisitCols = columns(fresh, 'visits');

check(
  'a fresh install has every user table',
  ['visits', 'stays', 'trips', 'trip_plans', 'trip_days', 'step_days', 'challenge_marks', 'app_settings']
    .every((t) => columns(fresh, t).length > 0),
);
check('a fresh install has visits.spend_cents', freshVisitCols.includes('spend_cents'));

/* ── 2. The upgrade path, which is the one users actually run ─────────── */

/**
 * The important case, and the one a fresh in-memory database cannot show you.
 * Every step is replayed up to the previous version, a row is written as a
 * real user's would be, and only then is the newest step applied — so an
 * `ALTER` that cannot run against the older shape fails here rather than on a
 * phone.
 */
for (let from = 1; from < declared; from += 1) {
  const db = buildTo(from);
  let ok = true;
  let detail = '';
  try {
    for (const step of steps) {
      if (step.version <= from) continue;
      if (step.sql.trim()) db.exec(step.sql);
    }
  } catch (e) {
    ok = false;
    detail = String(e.message ?? e);
  }
  check(`a device at version ${from} upgrades to ${declared}`, ok, detail);
  if (ok) {
    check(
      `  and ends with the same visits columns as a fresh install`,
      columns(db, 'visits').join(',') === freshVisitCols.join(','),
    );
  }
  db.close();
}

/* ── 3. The upgrade keeps the user's rows ─────────────────────────────── */

{
  const db = buildTo(declared - 1);
  const before = columns(db, 'visits').filter((c) => c !== 'spend_cents');
  db.prepare(
    `INSERT INTO visits (${before.join(', ')})
     VALUES (${before.map(() => '?').join(', ')})`,
  ).run(
    ...before.map((c) => {
      if (c === 'id') return 'keep-me';
      if (c === 'venue_id') return 'be-our-guest';
      if (c === 'visited_on') return '2024-12-06';
      if (c === 'date_exact') return 1;
      if (c === 'created_at' || c === 'updated_at') return '2024-12-06T00:00:00.000Z';
      return null;
    }),
  );
  for (const step of steps) if (step.version === declared && step.sql.trim()) db.exec(step.sql);

  const row = db.prepare('SELECT * FROM visits WHERE id = ?').get('keep-me');
  check('the upgrade keeps rows that were already there', row?.venue_id === 'be-our-guest');
  check('and the new column reads null rather than zero', row?.spend_cents === null);
  db.close();
}

/* ── 4. Every statement the app writes these tables with ──────────────── */

/**
 * Prepared against the migrated schema, which is what catches a column the
 * ladder knows about and a statement does not, in either direction.
 *
 * `prepare` resolves column names, so "no such column" fails here. It does
 * NOT count placeholders, which is the other half of the failure — so the
 * column list and the `VALUES` list are compared as text below.
 */
const sources = [
  ['use-visits.tsx', read('src', 'hooks', 'use-visits.tsx')],
  ['use-trips.tsx', read('src', 'hooks', 'use-trips.tsx')],
  ['use-steps.ts', read('src', 'hooks', 'use-steps.ts')],
  ['use-challenge-marks.tsx', read('src', 'hooks', 'use-challenge-marks.tsx')],
  ['sync.ts', read('src', 'lib', 'sync.ts')],
];

const USER_TABLES =
  /\b(?:INTO|UPDATE|FROM)\s+(visits|stays|trips|trip_plans|trip_days|step_days|challenge_marks|app_settings)\b/;

let prepared = 0;
for (const [name, src] of sources) {
  for (const sql of templates(src)) {
    const trimmed = sql.trim();
    if (!/^(INSERT|UPDATE|DELETE|SELECT)\b/i.test(trimmed)) continue;
    if (!USER_TABLES.test(trimmed)) continue;
    // Statements assembled with `${table}` or a generated `IN (?,?,?)` list
    // are not statements until runtime, so there is nothing to prepare.
    if (trimmed.includes('${')) continue;
    try {
      fresh.prepare(trimmed);
      prepared += 1;
    } catch (e) {
      check(`${name}: ${trimmed.slice(0, 54).replace(/\s+/g, ' ')}…`, false, String(e.message ?? e));
    }
  }
}
check('every literal user-table statement prepares', true, `${prepared} statements`);

/**
 * `INSERT INTO t (a, b, c) VALUES (?, ?, ?)` — the two lists have to be the
 * same length. SQLite will not tell you otherwise until the row is written,
 * and `tsc` has no opinion about the inside of a string.
 */
for (const [name, src] of sources) {
  for (const sql of templates(src)) {
    const m = /INSERT(?: OR \w+)? INTO\s+(\w+)\s*\(([^)]*)\)\s*VALUES\s*\(([^)]*)\)/i.exec(sql);
    if (!m) continue;
    const [, table, cols, values] = m;
    if (!USER_TABLES.test(`INTO ${table}`)) continue;
    const nCols = cols.split(',').filter((c) => c.trim()).length;
    const nVals = values.split(',').filter((v) => v.trim()).length;
    check(
      `${name}: INSERT INTO ${table} lists ${nCols} columns and ${nVals} values`,
      nCols === nVals,
    );
  }
}

/**
 * `pull()` asks Postgres for an explicit column list per table, and every one
 * of those names has to exist locally or `insertPulled` cannot land the row.
 * This is the half of the sync contract that lives in a plain string.
 */
{
  const sync = read('src', 'lib', 'sync.ts');
  // The closing bracket has to be searched for FROM the opening one.
  // `USER_TABLES` near the top of the file also ends `] as const;`, so a
  // search from zero finds that one, and the slice between them runs
  // backwards and yields an empty string — which reads as "no tables in
  // pull()" rather than as a broken scanner.
  const start = sync.indexOf('const tables = [');
  const block = sync.slice(start, sync.indexOf('] as const;', start));
  const re = /name:\s*'(\w+)',\s*\n?\s*columns:\s*\n?\s*'([^']+)'/g;
  let m;
  let seen = 0;
  while ((m = re.exec(block))) {
    const [, table, cols] = m;
    const local = new Set(columns(fresh, table));
    const missing = cols
      .split(',')
      .map((c) => c.trim())
      .filter((c) => c && !local.has(c));
    check(`pull() column list for ${table} exists locally`, missing.length === 0, missing.join(','));
    seen += 1;
  }
  check('every synced table appears in pull()', seen === 6, `found ${seen}`);
}

fresh.close();

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
