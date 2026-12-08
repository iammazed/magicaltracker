/**
 * Does `addTrip` write a trip row the server will accept?
 *
 * Run with `npx tsx ./scripts/check-add-trip.ts`.
 *
 * **Deliberately NOT an npm script, and that is not a style choice.**
 * `packageJson:scripts` is a source of the expo-updates runtime fingerprint,
 * so adding a key to `scripts` changes the runtime version — which strands
 * every installed binary from the next over-the-air update.
 * `check-user-schema.mjs` carries the same header for the same reason.
 *
 * Two things are checked that nothing else can see:
 *
 *  - **The statement.** `tsc` cannot tell that a column list has outgrown its
 *    placeholders, and `check-user-schema.mjs` guards `pull()` and the local
 *    ladder rather than this INSERT. Here the real statement is prepared and
 *    run against a real SQLite table built from the real ladder.
 *  - **The rule.** `trips_one_place_to_sleep` refuses a row naming both a
 *    resort and a typed stay, and a rejected push is invisible — the trip
 *    looks saved and silently never leaves the device.
 *
 * Nothing here is transcribed. `onePlaceToSleep` is IMPORTED, so changing the
 * rule changes what is tested; the DDL and the statement are lifted out of
 * the source by pattern. A copied test gives false confidence the moment the
 * original changes, which is the lesson recorded against the step-window
 * tests in AGENTS.md — and this guard replaced a first draft that copied the
 * branch and would have passed through any edit to it.
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

import { STAY_OTHER_MAX, onePlaceToSleep } from '@/lib/booking';

let ok = 0;
const fails: string[] = [];
const is = (label: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) === JSON.stringify(want)) ok++;
  else fails.push(`${label}\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`);
};

// ── the table, built the way a device builds it ────────────────────────
// Base DDL plus every ALTER the ladder applies to `trips`, so a column added
// in a later step is present here exactly as it would be on a real phone.
const ladder = readFileSync('src/lib/local-db.ts', 'utf8');
const db = new DatabaseSync(':memory:');
db.exec(ladder.match(/CREATE TABLE IF NOT EXISTS trips[\s\S]*?\);/)![0]);
for (const m of ladder.matchAll(/ALTER TABLE trips ADD COLUMN ([a-z_0-9]+) ([A-Z]+)/g)) {
  db.exec(`ALTER TABLE trips ADD COLUMN ${m[1]} ${m[2]}`);
}
const columns = (db.prepare('PRAGMA table_info(trips)').all() as { name: string }[])
  .map((c) => c.name);
is('the ladder gives trips a stay_other column', columns.includes('stay_other'), true);
is('and the split-stay columns too', columns.includes('resort_id_2'), true);

// ── the statement under test, lifted from the hook ─────────────────────
const hook = readFileSync('src/hooks/use-trips.tsx', 'utf8');
const sql = hook.match(/INSERT INTO trips \(id, name[\s\S]*?VALUES \([^)]*\)/)![0];
const stmt = db.prepare(sql);

const write = (input: { resortId?: string | null; stayOther?: string | null }) => {
  const { resortId, stayOther } = onePlaceToSleep(input);
  const now = '2026-12-08T00:00:00.000Z';
  const id = `trip-${Math.random().toString(36).slice(2)}`;
  stmt.run(id, 'A trip', '2027-04-03', '2027-04-10', resortId, stayOther, now, now);
  return db.prepare('SELECT resort_id, stay_other FROM trips WHERE id = ?').get(id);
};

is('a catalog resort stores the id and no typed stay',
  write({ resortId: 'disneys-polynesian-village-resort' }),
  { resort_id: 'disneys-polynesian-village-resort', stay_other: null });

is('nothing chosen leaves both null — undecided is a third state',
  write({}), { resort_id: null, stay_other: null });

is('a typed stay stores the trimmed text',
  write({ stayOther: '  Hilton Bonnet Creek  ' }),
  { resort_id: null, stay_other: 'Hilton Bonnet Creek' });

is('BOTH set: the catalog row wins and the typed stay is dropped',
  write({ resortId: 'disneys-contemporary-resort', stayOther: 'Airbnb' }),
  { resort_id: 'disneys-contemporary-resort', stay_other: null });

is('a blank typed stay stores NULL, never an empty string',
  write({ stayOther: '   ' }), { resort_id: null, stay_other: null });

is('an over-long name is capped rather than refused on every push',
  (write({ stayOther: 'A'.repeat(200) }) as { stay_other: string }).stay_other.length,
  STAY_OTHER_MAX);

// ── the CHECK the rule exists to satisfy ───────────────────────────────
is('no row written here could be refused by trips_one_place_to_sleep',
  (db.prepare(
    'SELECT COUNT(*) AS n FROM trips WHERE resort_id IS NOT NULL AND stay_other IS NOT NULL',
  ).get() as { n: number }).n,
  0);

for (const f of fails) console.log(`FAIL ${f}`);
console.log(`\naddTrip: ${ok} ok, ${fails.length} failed`);
if (fails.length) process.exit(1);
console.log('all checks passed');
