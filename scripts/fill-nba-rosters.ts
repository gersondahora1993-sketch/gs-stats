/**
 * Completa os elencos NBA que ficaram de fora por divergência de abreviação.
 * Uso: npx tsx scripts/fill-nba-rosters.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { NBA_TEAMS } from "../src/lib/data/nba";

const FILE = "src/lib/data/nba-rosters.json";
const HEADERS = { "user-agent": "Mozilla/5.0 Chrome/131", accept: "application/json", referer: "https://www.espn.com/" };

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8")) as { teams: Record<string, any[]>; count: any };
  const missing = NBA_TEAMS.filter((team) => !data.teams[team.id]?.length);
  if (!missing.length) {
    console.log("Todos os elencos NBA já estão completos.");
    return;
  }
  const teamsPayload = await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams", { headers: HEADERS }).then((r) => r.json());
  const espnTeams = (teamsPayload?.sports?.[0]?.leagues?.[0]?.teams ?? []).map((entry: any) => ({
    id: entry.team.id,
    name: entry.team.displayName,
    abbr: entry.team.abbreviation,
  }));

  for (const team of missing) {
    const espn = espnTeams.find((entry: any) => entry.name === team.name) ?? espnTeams.find((entry: any) => entry.abbr === team.abbr);
    if (!espn) {
      console.log(`✗ ${team.name} (sem time ESPN)`);
      continue;
    }
    const roster = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${espn.id}/roster`, { headers: HEADERS }).then((r) => r.json());
    const athletes = Array.isArray(roster?.athletes) ? roster.athletes : [];
    const players = athletes.map((athlete: any) => ({
      id: `np-${athlete.id}`,
      espnId: athlete.id,
      name: athlete.displayName ?? athlete.fullName,
      position: athlete.position?.abbreviation ?? athlete.position?.name ?? "—",
      number: athlete.jersey ?? null,
      age: athlete.age ?? null,
      height: athlete.displayHeight ?? null,
      nationality: athlete.citizenship ?? athlete.birthPlace?.country ?? null,
      photoUrl: athlete.headshot?.href ?? null,
    }));
    data.teams[team.id] = players;
    console.log(`✓ ${team.name}: ${players.length} jogadores`);
    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  data.count = {
    teams: Object.keys(data.teams).length,
    players: Object.values(data.teams).reduce((sum, list) => sum + list.length, 0),
  };
  writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
  console.log(`NBA: ${data.count.teams} times / ${data.count.players} jogadores`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
