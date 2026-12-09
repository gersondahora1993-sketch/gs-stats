/**
 * Completa os últimos clubes via busca de times do ESPN (sem rate limit agressivo).
 * Uso: npx tsx scripts/fill-espn-search.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FOOTBALL_TEAMS } from "../src/lib/data/football-teams";

const FILE = "src/lib/data/team-logos.json";

const QUERIES: Record<string, string[]> = {
  "Sparta Praha": ["Sparta Prague", "AC Sparta Prague"],
  "New York Red Bulls": ["New York Red Bulls"],
  "Dnipro-1": ["Dnipro-1", "SK Dnipro-1"],
  "Hapoel Beer Sheva": ["Hapoel Be'er Sheva", "Hapoel Beersheba"],
  "Al Jazira": ["Al Jazira", "Al Jazira Abu Dhabi"],
  "AS FAR": ["FAR Rabat", "AS FAR", "ASFAR"],
  "Győr": ["ETO FC Gyor", "Gyori ETO", "Gyor"],
  "Deportivo La Coruña": ["RC Deportivo", "Deportivo La Coruna", "Deportivo"],
  "Botev Plovdiv": ["PFC Botev Plovdiv", "Botev Plovdiv", "Botev"],
  HAGL: ["HAGL FC", "Hoang Anh Gia Lai FC", "Hoang Anh Gia Lai"],
  "Mount Pleasant": ["Mount Pleasant Academy", "Mount Pleasant FC", "Mount Pleasant"],
};

const FORCE = new Set(["New York Red Bulls"]);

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

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8"));
  const missing = FOOTBALL_TEAMS.filter((team) => !data.football[team.id] || FORCE.has(team.name));

  for (const team of missing) {
    const queries = QUERIES[team.name] ?? [team.name];
    let applied: { url: string; name: string; league: string } | null = null;

    for (const query of queries) {
      const response = await fetch(`https://site.web.api.espn.com/apis/search/v2?query=${encodeURIComponent(query)}&limit=10`, {
        headers: {
          "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0",
          accept: "application/json",
          referer: "https://www.espn.com/",
          origin: "https://www.espn.com",
        },
      });
      if (!response.ok) continue;
      const payload = (await response.json()) as any;
      const contents = (payload.results ?? []).find((result: any) => result.type === "team")?.contents ?? [];
      const candidates = contents.filter((entry: any) => {
        if (!(entry.image?.default || entry.image?.defaultDark)) return false;
        const name = String(entry.displayName ?? "");
        if (/\b(women|ladies|reserve|youth|academy|u\d{2})\b/i.test(name)) return false;
        if (/\b(ii|iii|b|c)\s*$/i.test(name.trim()) && !/\b(ii|iii|b|c)\s*$/i.test(team.name.trim())) return false;
        return true;
      });
      let best: { entry: any; value: number } | null = null;
      for (const entry of candidates) {
        const value = Math.max(score(team.name, entry.displayName ?? ""), score(query, entry.displayName ?? ""));
        if (!best || value > best.value) best = { entry, value };
      }
      if (best && best.value >= 0.8) {
        applied = {
          url: best.entry.image.default ?? best.entry.image.defaultDark,
          name: best.entry.displayName,
          league: best.entry.subtitle ?? best.entry.defaultLeagueSlug ?? "",
        };
        break;
      }
    }

    if (applied) {
      data.football[team.id] = applied.url;
      console.log(`✓ ${team.name} → ${applied.name} [${applied.league}]`);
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
