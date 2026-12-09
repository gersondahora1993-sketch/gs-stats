/**
 * Completa emblemas de ligas por país (TheSportsDB), incluindo as que vieram como placeholder do ESPN.
 * Uso: npx tsx scripts/fill-league-logos2.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { LEAGUES, LEAGUE_MAP } from "../src/lib/data/leagues";

const FILE = "src/lib/data/league-logos.json";
const DELAY = 3600;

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

const KEYWORDS: Record<string, string[]> = {
  "danish-superliga": ["danish", "superliga"],
  eliteserien: ["norwegian", "eliteserien"],
  ekstraklasa: ["polish", "ekstraklasa"],
  "czech-first-league": ["czech", "first"],
  "ukrainian-premier-league": ["ukrainian", "premier"],
  "croatian-hnl": ["croatian", "first"],
  "serbian-superliga": ["serbian", "super"],
  "romanian-liga-1": ["romanian", "liga i"],
  "hungarian-nb1": ["hungarian", "nb"],
  "bulgarian-first-league": ["bulgarian", "first"],
  "israeli-premier-league": ["israeli", "premier"],
  "cyprus-first-division": ["first"],
  "k-league-1": ["south korean", "k league"],
  "uae-pro-league": ["uae", "pro league"],
  "qatar-stars-league": ["qatar", "stars"],
  "iran-pro-league": ["iranian", "persian gulf"],
  "v-league": ["vietnamese", "v league"],
  "uzbek-super-league": ["uzbekistan", "super"],
  "egyptian-premier-league": ["egyptian", "premier"],
  "botola-pro": ["moroccan", "championship"],
  "south-africa-psl": ["south african", "premier"],
  "tunisia-ligue-1": ["tunisian", "ligue"],
  "algeria-ligue-1": ["algerian", "ligue"],
};

function norm(value: string): string {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8")) as {
    football: Record<string, string>;
    nba: string | null;
    count: { football: number; total: number; nba: number };
    [key: string]: unknown;
  };

  const missing = LEAGUES.filter((league) => !data.football[league.id]);
  console.log(`Faltando ${missing.length} competições.`);

  const cache = new Map<string, any[]>();

  for (const league of missing) {
    const country = COUNTRY_EN[league.country];
    if (!country) {
      console.log(`✗ ${league.id} (país sem mapa)`);
      continue;
    }
    if (!cache.has(country)) {
      await sleep(DELAY);
      const response = await fetch(`https://www.thesportsdb.com/api/v1/json/123/search_all_leagues.php?c=${encodeURIComponent(country)}`, {
        headers: { "user-agent": "Mozilla/5.0 Chrome/131", accept: "application/json" },
      });
      if (!response.ok) {
        console.log(`✗ ${league.id} (HTTP ${response.status})`);
        cache.set(country, []);
        continue;
      }
      const payload = (await response.json()) as { countries?: any[] | null };
      cache.set(country, (payload.countries ?? []).filter((entry) => entry.strSport === "Soccer"));
    }

    const list = (cache.get(country) ?? []).filter((entry) => entry.strBadge || entry.strLogo);
    const keywords = KEYWORDS[league.id] ?? [];
    const candidates = list
      .map((entry) => {
        const name = norm(entry.strLeague);
        if (/\b(ii|2)\b/.test(name) && !/\b(ii|2)\b/.test(norm(league.name))) return { entry, score: -1 };
        const matched = keywords.filter((keyword) => name.includes(norm(keyword))).length;
        const nameBoost = name.includes(norm(league.name)) ? 2 : 0;
        return { entry, score: matched + nameBoost };
      })
      .filter((candidate) => candidate.score > 0)
      .sort((a, b) => b.score - a.score);

    const pick = candidates[0]?.entry;
    const badge = pick?.strBadge ?? pick?.strLogo;
    if (badge) {
      data.football[league.id] = String(badge).replace(/^http:/, "https:");
      console.log(`✓ ${league.id} → ${pick.strLeague} [${pick.strCountry}]`);
    } else {
      console.log(`✗ ${league.id} (sem badge em ${country})`);
    }
  }

  data.count.football = Object.keys(data.football).length;
  writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`\nCobertura: ${data.count.football}/${data.count.total} · NBA ${data.nba ? "ok" : "fallback"}`);
  const still = LEAGUES.filter((league) => !data.football[league.id]).map((league) => league.id);
  if (still.length) console.log(`Sem emblema: ${still.join(", ")}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
