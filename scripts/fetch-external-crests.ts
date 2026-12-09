/**
 * Escudos para adversários "externos" da vitrine (não pertencem às ligas do seed).
 * Uso: npx tsx scripts/fetch-external-crests.ts
 */
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "src/lib/data/team-logos.json";
const DELAY = 2300;

const EXTERNAL: { key: string; query: string }[] = [
  { key: "ext-fatih-karagumruk", query: "Fatih Karagumruk" },
  { key: "ext-hradec-kralove", query: "Hradec Kralove" },
  { key: "ext-kauno-zalgiris", query: "Kauno Zalgiris" },
  { key: "ext-coruna", query: "Deportivo La Coruna" },
  { key: "ext-erzurumspor", query: "Erzurumspor" },
  { key: "ext-kocaelispor", query: "Kocaelispor" },
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8"));
  data.external = data.external ?? {};

  for (const item of EXTERNAL) {
    await sleep(DELAY);
    const response = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(item.query)}`, {
      headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0", accept: "application/json" },
    });
    if (!response.ok) {
      console.log(`✗ ${item.query} (${response.status})`);
      continue;
    }
    const payload = (await response.json()) as { teams?: any[] | null };
    const teams = (payload.teams ?? []).filter(
      (team) => team.strSport === "Soccer" && team.strBadge && !/women|reserve|youth|academy|u\d{2}/i.test(`${team.strTeam} ${team.strLeague}`),
    );
    if (teams.length === 0) {
      console.log(`✗ ${item.query} (sem resultado)`);
      continue;
    }
    const badge = String(teams[0].strBadge).replace(/^http:/, "https:");
    data.external[item.key] = badge;
    console.log(`✓ ${item.query} → ${teams[0].strTeam} [${teams[0].strLeague}]`);
  }

  writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
