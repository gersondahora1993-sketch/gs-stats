/**
 * Correções pontuais de escudos (matches errados + clubes sem logo).
 * Uso: npx tsx scripts/fix-crests.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FOOTBALL_TEAMS } from "../src/lib/data/football-teams";
import { LEAGUE_MAP } from "../src/lib/data/leagues";

const FILE = "src/lib/data/team-logos.json";
const DELAY = 2300;

const COUNTRY_EN: Record<string, string> = {
  Inglaterra: "England", Espanha: "Spain", Itália: "Italy", Alemanha: "Germany", França: "France",
  Holanda: "Netherlands", Portugal: "Portugal", Bélgica: "Belgium", Turquia: "Turkey", Escócia: "Scotland",
  Grécia: "Greece", Áustria: "Austria", Suíça: "Switzerland", Dinamarca: "Denmark", Noruega: "Norway",
  Suécia: "Sweden", Polônia: "Poland", Tchéquia: "Czech Republic", Ucrânia: "Ukraine", Rússia: "Russia",
  Croácia: "Croatia", Sérvia: "Serbia", Romênia: "Romania", Hungria: "Hungary", Bulgária: "Bulgaria",
  Israel: "Israel", Chipre: "Cyprus", Brasil: "Brazil", Argentina: "Argentina", México: "Mexico",
  "Estados Unidos": "United States", "Arábia Saudita": "Saudi Arabia", Japão: "Japan", "Coreia do Sul": "South Korea",
  China: "China", "Emirados Árabes": "United Arab Emirates", Catar: "Qatar", Austrália: "Australia",
  Índia: "India", Tailândia: "Thailand", Vietnã: "Vietnam", Indonésia: "Indonesia", Malásia: "Malaysia",
  Uzbequistão: "Uzbekistan", Egito: "Egypt", Marrocos: "Morocco", "África do Sul": "South Africa",
  Tunísia: "Tunisia", Argélia: "Algeria", Irã: "Iran", Uruguai: "Uruguay", Chile: "Chile", Colômbia: "Colombia",
  Peru: "Peru", Equador: "Ecuador", Paraguai: "Paraguay", Bolívia: "Bolivia", Venezuela: "Venezuela",
  "Costa Rica": "Costa Rica", Honduras: "Honduras", Guatemala: "Guatemala", Jamaica: "Jamaica",
};

const FIXES: { name: string; queries: string[] }[] = [
  { name: "Red Star", queries: ["Crvena Zvezda", "Red Star Belgrade"] },
  { name: "Deportivo La Coruña", queries: ["Deportivo de La Coruna", "Deportivo La Coruna"] },
  { name: "Bodø/Glimt", queries: ["Bodo/Glimt", "Bodo Glimt"] },
  { name: "Sparta Praha", queries: ["Sparta Prague"] },
  { name: "New York Red Bulls", queries: ["New York Red Bulls"] },
  { name: "Hajduk Split", queries: ["Hajduk Split"] },
  { name: "Burnley", queries: ["Burnley"] },
  { name: "Dnipro-1", queries: ["Dnipro-1", "SK Dnipro-1"] },
  { name: "Kayserispor", queries: ["Kayserispor"] },
  { name: "Hapoel Beer Sheva", queries: ["Hapoel Be'er Sheva", "Hapoel Beersheba"] },
  { name: "Wydad", queries: ["Wydad Casablanca", "Wydad AC"] },
  { name: "Real Oviedo", queries: ["Real Oviedo"] },
  { name: "Verona", queries: ["Hellas Verona"] },
  { name: "Junior", queries: ["Junior Barranquilla", "Atletico Junior"] },
  { name: "Al Jazira", queries: ["Al Jazira Abu Dhabi", "Al Jazira"] },
  { name: "AS FAR", queries: ["AS FAR Rabat", "FAR Rabat"] },
  { name: "Győr", queries: ["Gyor", "ETO Gyor"] },
  { name: "Botev Plovdiv", queries: ["Botev Plovdiv"] },
  { name: "HAGL", queries: ["Hoang Anh Gia Lai", "HAGL"] },
  { name: "Mount Pleasant", queries: ["Mount Pleasant FA", "Mount Pleasant"] },
];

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
  for (const fix of FIXES) {
    const team = FOOTBALL_TEAMS.find((entry) => entry.name === fix.name);
    if (!team) {
      console.log(`? ${fix.name} não encontrado no seed`);
      continue;
    }
    const league = LEAGUE_MAP.get(team.leagueId);
    const expectedCountry = league ? COUNTRY_EN[league.country] : undefined;
    let applied: { url: string; name: string; league: string; country: string } | null = null;

    for (const query of fix.queries) {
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
        if (/\b(b|c|ii|iii)\s*$/i.test(String(candidate.strTeam).trim()) && !/\b(b|c|ii|iii)\s*$/i.test(fix.name)) return false;
        return true;
      });
      const inCountry = expectedCountry
        ? candidates.filter((candidate) => !candidate.strCountry || norm(candidate.strCountry) === norm(expectedCountry))
        : candidates;
      const pool = inCountry.length ? inCountry : [];
      let best: { candidate: any; value: number } | null = null;
      for (const candidate of pool) {
        const value = Math.max(
          score(fix.name, candidate.strTeam),
          score(query, candidate.strTeam),
          ...(candidate.strTeamAlternate ? String(candidate.strTeamAlternate).split(",").map((alt: string) => score(alt, fix.name)) : []),
        );
        if (!best || value > best.value) best = { candidate, value };
      }
      if (best && best.value >= 0.7) {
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
      console.log(`✓ ${fix.name} → ${applied.name} [${applied.league} · ${applied.country}]`);
    } else {
      console.log(`✗ ${fix.name} (sem correspondência confiável)`);
    }
  }

  data.count.football = Object.keys(data.football).length;
  data.generatedAt = new Date().toISOString();
  writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`\nCobertura: ${data.count.football}/${data.count.footballTotal} · NBA ${data.count.nba}/${data.count.nbaTotal}`);
  const missing = FOOTBALL_TEAMS.filter((team) => !data.football[team.id]).map((team) => team.name);
  console.log(missing.length ? `Sem logo (${missing.length}): ${missing.join(", ")}` : "Todos os clubes com logo.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
