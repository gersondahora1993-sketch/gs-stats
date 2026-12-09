/**
 * Completa elencos de futebol que ficaram de fora via ESPN Search.
 * Uso: npx tsx scripts/fill-football-rosters.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FOOTBALL_TEAMS } from "../src/lib/data/football-teams";

const FILE = "src/lib/data/football-players.json";
const HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0",
  accept: "application/json",
  referer: "https://www.espn.com/",
};

const ALIASES: Record<string, string> = {
  "Bayern München": "Bayern Munich",
  Wolves: "Wolverhampton Wanderers",
  "West Ham": "West Ham United",
  "Borussia M'gladbach": "Borussia Monchengladbach",
  "1. FC Köln": "FC Cologne",
  "Hamburger SV": "Hamburg",
  "St. Pauli": "FC St. Pauli",
  Heidenheim: "1. FC Heidenheim",
  "Red Star": "Crvena Zvezda",
  "Vitória SC": "Vitoria de Guimaraes",
};

const STOP = new Set(["fc", "cf", "sc", "ac", "as", "afc", "cd", "ca", "club", "de", "do", "da", "the", "fk", "sk", "nk", "if", "ff", "cp", "sp", "1"]);

function normalize(value: string): string {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((token) => token && !STOP.has(token))
    .join(" ")
    .trim();
}

function similarity(a: string, b: string): number {
  const A = new Set(normalize(a).split(" ").filter(Boolean));
  const B = new Set(normalize(b).split(" ").filter(Boolean));
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const token of A) if (B.has(token)) common++;
  return common / (A.size + B.size - common);
}

function positionGroup(position: string): "GK" | "DEF" | "MID" | "FWD" {
  const value = String(position || "").toUpperCase();
  if (/^(G|GK|GOALKEEPER)$/.test(value)) return "GK";
  if (/^(D|DEF|DEFENDER|CB|LB|RB|LWB|RWB)$/.test(value)) return "DEF";
  if (/^(M|MID|MIDFIELDER|CM|DM|AM|LM|RM)$/.test(value)) return "MID";
  return "FWD";
}

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8")) as { teams: Record<string, any[]>; count: any };
  const missing = FOOTBALL_TEAMS.filter((team) => !data.teams[team.id]?.length);
  console.log(`Times sem elenco: ${missing.length}`);

  let resolved = 0;
  for (const team of missing) {
    const queries = [ALIASES[team.name] ?? team.name, team.name].filter((value, index, list) => value && list.indexOf(value) === index);
    let found: { espn: any; score: number } | null = null;

    for (const query of queries) {
      const response = await fetch(`https://site.web.api.espn.com/apis/search/v2?query=${encodeURIComponent(query)}&limit=10`, { headers: HEADERS });
      if (!response.ok) continue;
      const payload = (await response.json()) as any;
      const teams = (payload.results ?? []).find((result: any) => result.type === "team")?.contents ?? [];
      for (const entry of teams) {
        const label = `${entry.displayName} ${entry.defaultLeagueSlug ?? ""}`;
        if (!entry.uid || /women|w\.|\bw\b/i.test(label)) continue;
        const score = Math.max(similarity(team.name, entry.displayName ?? ""), similarity(query, entry.displayName ?? ""));
        if (!found || score > found.score) found = { espn: entry, score };
      }
      if (found && found.score >= 0.72) break;
    }

    if (!found || found.score < 0.65) {
      console.log(`✗ ${team.name}`);
      continue;
    }

    const teamId = String(found.espn.uid).split("t:").pop();
    const leagueSlug = found.espn.defaultLeagueSlug;
    await new Promise((resolve) => setTimeout(resolve, 350));
    const rosterResponse = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${leagueSlug}/teams/${teamId}/roster`, { headers: HEADERS });
    if (!rosterResponse.ok) {
      console.log(`✗ ${team.name} (roster ${rosterResponse.status})`);
      continue;
    }
    const roster = (await rosterResponse.json()) as any;
    const athletes = Array.isArray(roster.athletes) ? roster.athletes : [];
    const players = athletes
      .map((athlete: any) => ({
        id: `fp-${athlete.id}`,
        espnId: athlete.id,
        name: athlete.displayName ?? athlete.fullName,
        position: athlete.position?.abbreviation ?? athlete.position?.name ?? "—",
        positionGroup: positionGroup(athlete.position?.abbreviation ?? athlete.position?.name ?? ""),
        number: athlete.jersey ?? null,
        age: athlete.age ?? null,
        height: athlete.displayHeight ?? null,
        nationality: athlete.citizenship ?? athlete.birthPlace?.country ?? null,
        photoUrl: null,
      }))
      .filter((player: any) => player.name);

    if (players.length) {
      data.teams[team.id] = players;
      resolved++;
      console.log(`✓ ${team.name} → ${found.espn.displayName} [${leagueSlug}] ${players.length} jogadores`);
    } else {
      console.log(`✗ ${team.name} (sem jogadores)`);
    }

    if (resolved % 10 === 0) {
      data.count = {
        teams: Object.keys(data.teams).length,
        players: Object.values(data.teams).reduce((sum, list) => sum + list.length, 0),
        photos: Object.values(data.teams).flat().filter((player: any) => player.photoUrl).length,
      };
      writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  data.count = {
    teams: Object.keys(data.teams).length,
    players: Object.values(data.teams).reduce((sum, list) => sum + list.length, 0),
    photos: Object.values(data.teams).flat().filter((player: any) => player.photoUrl).length,
  };
  writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
  console.log(`\nTimes: ${data.count.teams} · jogadores: ${data.count.players} · fotos: ${data.count.photos}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
