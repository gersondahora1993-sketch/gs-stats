/**
 * Valida a cobertura e integridade do team-logos.json.
 * Uso: npx tsx scripts/validate-logos.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FOOTBALL_TEAMS } from "../src/lib/data/football-teams";
import { NBA_TEAMS } from "../src/lib/data/nba";

const FILE = "src/lib/data/team-logos.json";

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8")) as {
  football: Record<string, string>;
  nba: Record<string, string>;
  external?: Record<string, string>;
  count: { football: number; footballTotal: number; nba: number; nbaTotal: number };
};

let upgraded = 0;
for (const map of [data.football, data.nba, data.external ?? {}]) {
  for (const [key, url] of Object.entries(map)) {
    if (url.startsWith("http://")) {
      map[key] = url.replace("http://", "https://");
      upgraded++;
    }
  }
}
if (upgraded) {
  writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`URLs atualizadas para HTTPS: ${upgraded}`);
}

const footballMissing = FOOTBALL_TEAMS.filter((team) => !data.football[team.id]);
const nbaMissing = NBA_TEAMS.filter((team) => !data.nba[team.id]);

console.log(`Futebol: ${FOOTBALL_TEAMS.length - footballMissing.length}/${FOOTBALL_TEAMS.length}`);
console.log(`NBA: ${NBA_TEAMS.length - nbaMissing.length}/${NBA_TEAMS.length}`);

const byLeague = new Map<string, { total: number; ok: number }>();
for (const team of FOOTBALL_TEAMS) {
  const entry = byLeague.get(team.leagueId) ?? { total: 0, ok: 0 };
  entry.total++;
  if (data.football[team.id]) entry.ok++;
  byLeague.set(team.leagueId, entry);
}
const incomplete = [...byLeague.entries()].filter(([, value]) => value.ok < value.total);
console.log(`Ligas completas: ${byLeague.size - incomplete.length}/${byLeague.size}`);
for (const [league, value] of incomplete) console.log(`  ${league}: ${value.ok}/${value.total}`);

// URLs repetidas entre clubes diferentes costumam indicar match incorreto.
const urlTeams = new Map<string, string[]>();
for (const team of FOOTBALL_TEAMS) {
  const url = data.football[team.id];
  if (!url) continue;
  const list = urlTeams.get(url) ?? [];
  list.push(team.name);
  urlTeams.set(url, list);
}
const duplicates = [...urlTeams.entries()].filter(([, teams]) => teams.length > 1);
console.log(`URLs duplicadas: ${duplicates.length}`);
for (const [url, teams] of duplicates.slice(0, 10)) console.log(`  ${teams.join(" / ")} → ${url}`);

if (footballMissing.length) console.log(`\nSem logo (${footballMissing.length}):`, footballMissing.map((team) => team.name).join(", "));
if (nbaMissing.length) console.log(`\nNBA sem logo (${nbaMissing.length}):`, nbaMissing.map((team) => team.name).join(", "));

// Amostra de disponibilidade
const sample = [...Object.values(data.football), ...Object.values(data.nba)].slice(0, 12);
let reachable = 0;
for (const url of sample) {
  try {
    const response = await fetch(url, { method: "HEAD" });
    if (response.ok) reachable++;
  } catch {
    /* ignore */
  }
}
console.log(`\nAmostra CDN: ${reachable}/${sample.length} acessíveis`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
