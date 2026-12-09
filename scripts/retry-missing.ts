/**
 * Última tentativa para clubes sem logo (correspondência exata, sem filtro rígido de país).
 * Uso: npx tsx scripts/retry-missing.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FOOTBALL_TEAMS } from "../src/lib/data/football-teams";

const FILE = "src/lib/data/team-logos.json";
const DELAY = 2300;

const QUERIES: Record<string, string[]> = {
  "Sparta Praha": ["AC Sparta Prague", "Sparta Praha", "Sparta Prague"],
  "New York Red Bulls": ["New York Red Bulls", "NY Red Bulls"],
  "Dnipro-1": ["SK Dnipro-1", "Dnipro-1", "SC Dnipro-1"],
  "Hapoel Beer Sheva": ["Hapoel Be'er Sheva", "Hapoel Beersheba", "Hapoel Beer Sheva"],
  "Wydad": ["Wydad Casablanca", "Wydad Athletic Club", "Wydad AC"],
  "Real Oviedo": ["Real Oviedo", "Oviedo"],
  "Verona": ["Hellas Verona", "Hellas Verona FC", "Verona"],
  "Junior": ["Atletico Junior", "Junior Barranquilla", "Junior FC"],
  "Al Jazira": ["Al Jazira Abu Dhabi", "Al Jazira Club", "Al Jazira"],
  "AS FAR": ["AS FAR Rabat", "FAR Rabat", "ASFAR"],
  "Győr": ["ETO Gyor", "Gyori ETO", "Gyor"],
  "Botev Plovdiv": ["Botev Plovdiv", "PFC Botev Plovdiv"],
  "HAGL": ["Hoang Anh Gia Lai", "HAGL"],
  "Mount Pleasant": ["Mount Pleasant FA", "Mount Pleasant Academy", "Mount Pleasant"],
  "Deportivo La Coruña": ["Deportivo de La Coruna", "Deportivo La Coruna", "RC Deportivo"],
};

const STOP = new Set(["fc", "cf", "sc", "ac", "as", "afc", "cd", "ca", "club", "de", "do", "da", "the", "fk", "sk", "nk", "if", "ff", "cp", "sp", "1"]);

function norm(value: string): string {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((token) => token && !STOP.has(token))
    .join(" ")
    .trim();
}

function score(a: string, b: string): number {
  const A = new Set(norm(a).split(" ").filter(Boolean));
  const B = new Set(norm(b).split(" ").filter(Boolean));
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const token of A) if (B.has(token)) common++;
  const sim = common / (A.size + B.size - common);
  const contains = [...A].every((token) => B.has(token)) || [...B].every((token) => A.has(token));
  return Math.max(sim, contains ? 0.9 : 0);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8"));
  const targets = FOOTBALL_TEAMS.filter((team) => !data.football[team.id] || team.name === "Deportivo La Coruña");

  for (const team of targets) {
    const queries = QUERIES[team.name] ?? [team.name];
    let applied: { url: string; name: string; league: string; country: string } | null = null;

    for (const query of queries) {
      await sleep(DELAY);
      const response = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(query)}`, {
        headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0", accept: "application/json" },
      });
      if (!response.ok) continue;
      const payload = (await response.json()) as { teams?: any[] | null };
      const candidates = (payload.teams ?? []).filter((candidate) => {
        if (!candidate.strBadge || (candidate.strSport && candidate.strSport !== "Soccer")) return false;
        const label = `${candidate.strTeam} ${candidate.strLeague}`;
        if (/women|ladies|reserve|youth|academy|u\d{2}\b|fabril/i.test(label)) return false;
        if (/\b(b|c|ii|iii)\s*$/i.test(String(candidate.strTeam).trim()) && !/\b(b|c|ii|iii)\s*$/i.test(team.name)) return false;
        return true;
      });
      let best: { candidate: any; value: number } | null = null;
      for (const candidate of candidates) {
        const value = Math.max(
          score(team.name, candidate.strTeam),
          score(query, candidate.strTeam),
          ...(candidate.strTeamAlternate ? String(candidate.strTeamAlternate).split(",").map((alt: string) => score(alt, team.name)) : []),
        );
        if (!best || value > best.value) best = { candidate, value };
      }
      if (best && best.value >= 0.82) {
        applied = {
          url: String(best.candidate.strBadge).replace(/^http:/, "https:"),
          name: best.candidate.strTeam,
          league: best.candidate.strLeague,
          country: best.candidate.strCountry,
        };
        break;
      }
    }

    if (applied) {
      data.football[team.id] = applied.url;
      console.log(`✓ ${team.name} → ${applied.name} [${applied.league} · ${applied.country}]`);
    } else if (team.name === "Deportivo La Coruña" && data.football[team.id]) {
      delete data.football[team.id];
      console.log(`− ${team.name}: logo incorreto removido (fallback SVG)`);
    } else {
      console.log(`✗ ${team.name}`);
    }
  }

  data.count.football = Object.keys(data.football).length;
  writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`\nCobertura: ${data.count.football}/${data.count.footballTotal}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
