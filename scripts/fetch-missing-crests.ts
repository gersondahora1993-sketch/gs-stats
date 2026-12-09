/**
 * Completa team-logos.json com escudos faltantes via TheSportsDB (key de teste 123).
 * Rodar após scripts/fetch-crests.ts.
 *
 * Uso: npx tsx scripts/fetch-missing-crests.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FOOTBALL_TEAMS } from "../src/lib/data/football-teams";
import { LEAGUE_MAP } from "../src/lib/data/leagues";

const FILE = "src/lib/data/team-logos.json";
const DELAY = 2300;

const COUNTRY_ADJECTIVE: Record<string, string> = {
  Inglaterra: "english",
  Espanha: "spanish",
  Itália: "italian",
  Alemanha: "german",
  França: "french",
  Holanda: "dutch",
  Portugal: "portuguese",
  Bélgica: "belgian",
  Turquia: "turkish",
  Escócia: "scottish",
  Grécia: "greek",
  Áustria: "austrian",
  Suíça: "swiss",
  Dinamarca: "danish",
  Noruega: "norwegian",
  Suécia: "swedish",
  Polônia: "polish",
  Tchéquia: "czech",
  Ucrânia: "ukrainian",
  Rússia: "russian",
  Croácia: "croatian",
  Sérvia: "serbian",
  Romênia: "romanian",
  Hungria: "hungarian",
  Bulgária: "bulgarian",
  Israel: "israeli",
  Chipre: "cypriot",
  Brasil: "brazilian",
  Argentina: "argentinian",
  México: "mexican",
  "Estados Unidos": "american",
  "Arábia Saudita": "saudi",
  Japão: "japanese",
  "Coreia do Sul": "korean",
  China: "chinese",
  "Emirados Árabes": "uae",
  Catar: "qatar",
  Austrália: "australian",
  Índia: "indian",
  Tailândia: "thai",
  Vietnã: "vietnamese",
  Indonésia: "indonesian",
  Malásia: "malaysian",
  Uzbequistão: "uzbek",
  Egito: "egyptian",
  Marrocos: "moroccan",
  "África do Sul": "south african",
  Tunísia: "tunisian",
  Argélia: "algerian",
  Irã: "iranian",
  Uruguai: "uruguayan",
  Chile: "chilean",
  Colômbia: "colombian",
  Peru: "peruvian",
  Equador: "ecuadorian",
  Paraguai: "paraguayan",
  Bolívia: "bolivian",
  Venezuela: "venezuelan",
  "Costa Rica": "costa rican",
  Honduras: "honduran",
  Guatemala: "guatemalan",
  Jamaica: "jamaican",
};

const QUERY_ALIASES: Record<string, string> = {
  "tottenham": "Tottenham Hotspur",
  "west ham": "West Ham United",
  "wolves": "Wolverhampton Wanderers",
  "mainz 05": "Mainz",
  "wolfsburg": "VfL Wolfsburg",
  "hamburger sv": "Hamburg",
  "1 fc koln": "FC Cologne",
  "st pauli": "FC St. Pauli",
  "heidenheim": "1. FC Heidenheim",
  "nantes": "FC Nantes",
  "metz": "FC Metz",
  "bordeaux": "Girondins Bordeaux",
  "amiens": "Amiens SC",
  "bastia": "SC Bastia",
  "caen": "SM Caen",
  "coventry city": "Coventry",
  "deportivo la coruna": "Deportivo La Coruna",
  "racing santander": "Racing Santander",
  "real zaragoza": "Real Zaragoza",
  "spezia": "Spezia Calcio",
  "bari": "SSC Bari",
  "brescia": "Brescia Calcio",
  "reggiana": "AC Reggiana",
  "schalke 04": "Schalke 04",
  "hertha bsc": "Hertha Berlin",
  "fortuna dusseldorf": "Fortuna Dusseldorf",
  "nurnberg": "Nurnberg",
  "paderborn": "SC Paderborn",
  "kasimpasa": "Kasimpasa",
  "salzburg": "Red Bull Salzburg",
  "lask": "LASK Linz",
  "wolfsberg": "Wolfsberger AC",
  "hartberg": "TSV Hartberg",
  "ried": "SV Ried",
  "copenhagen": "FC Copenhagen",
  "bodo glimt": "Bodo/Glimt",
  "lillestrom": "Lillestrom",
  "norrkoping": "Norrkoping",
  "slavia praha": "Slavia Prague",
  "sparta praha": "Sparta Prague",
  "viktoria plzen": "Viktoria Plzen",
  "banik ostrava": "Banik Ostrava",
  "hapoel beer sheva": "Hapoel Be'er Sheva",
  "atletico mineiro": "Atletico Mineiro",
  "fortaleza": "Fortaleza EC",
  "ceara": "Ceara",
  "juventude": "EC Juventude",
  "chapecoense": "Chapecoense AF",
  "paysandu": "Paysandu SC",
  "remo": "Clube do Remo",
  "godoy cruz": "Godoy Cruz Antonio Tomba",
  "pumas": "Pumas UNAM",
  "mazatlan": "Mazatlan FC",
  "new york red bulls": "New York Red Bulls",
  "junior": "Junior Barranquilla",
  "ldu quito": "LDU Quito",
  "xelaju": "Xelaju MC",
  "cavalier": "Cavalier FC",
  "damac": "Damac FC",
  "persija jakarta": "Persija",
  "johor darul": "Johor Darul Ta'zim",
  "sabah": "Sabah FA",
  "kedah": "Kedah FA",
  "red star": "Crvena Zvezda",
  "shakhtar": "Shakhtar Donetsk",
  "dynamo kyiv": "Dynamo Kyiv",
  "dinamo zagreb": "Dinamo Zagreb",
  "partizan": "Partizan Belgrade",
  "vojvodina": "Vojvodina",
  "cukaricki": "Cukaricki",
};

const STOP_WORDS = new Set([
  "fc", "cf", "sc", "ac", "as", "afc", "cd", "ca", "sad", "club", "de", "do", "da", "del", "the",
  "fk", "sk", "nk", "hnk", "if", "ff", "bk", "cp", "sp", "ssc", "us", "uc", "ss", "asd", "calcio",
  "futebol", "futbol", "football", "soccer", "team", "sport", "sports", "05", "04", "1899", "1846", "1",
]);

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((token) => token && !STOP_WORDS.has(token))
    .join(" ")
    .trim();
}

function tokens(value: string): Set<string> {
  return new Set(normalize(value).split(" ").filter(Boolean));
}

function similarity(a: string, b: string): number {
  const A = tokens(a);
  const B = tokens(b);
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const token of A) if (B.has(token)) common++;
  return common / (A.size + B.size - common);
}

function containsAll(haystack: string, needle: string): boolean {
  const H = tokens(haystack);
  const N = tokens(needle);
  if (!N.size) return false;
  for (const token of N) if (!H.has(token)) return false;
  return true;
}

function queryVariants(name: string): string[] {
  const normalized = normalize(name);
  const variants = new Set<string>([name]);
  const alias = QUERY_ALIASES[normalized];
  if (alias) variants.add(alias);
  const stripped = name.replace(/\b(FC|CF|SC|AC|AS|AFC|CD|CA|SAD|FK|SK|NK|HNK|IF|FF|BK|CP)\b/gi, "").replace(/\s+/g, " ").trim();
  if (stripped && stripped !== name) variants.add(stripped);
  const noDigits = name.replace(/\b\d{2,4}\b/g, "").replace(/\s+/g, " ").trim();
  if (noDigits && noDigits !== name) variants.add(noDigits);
  return [...variants].filter((value) => value.length >= 3).slice(0, 3);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function search(query: string): Promise<any[]> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(query)}`, {
      headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0", accept: "application/json" },
    });
    if (response.ok) {
      const payload = (await response.json()) as { teams?: any[] | null };
      return payload.teams ?? [];
    }
    if (response.status === 429 || response.status === 403) {
      await sleep(15000 * (attempt + 1));
      continue;
    }
    return [];
  }
  return [];
}

function pick(
  teamName: string,
  query: string,
  leagueId: string,
  candidates: any[],
): { badge: string; name: string; league: string } | null {
  const league = LEAGUE_MAP.get(leagueId);
  const adjective = league ? COUNTRY_ADJECTIVE[league.country] ?? "" : "";
  const leagueName = league?.name ?? "";
  const reserveSuffix = /\b(women|ladies|reserve|reserves|youth|academy|u\d{2}|ii|iii|b|c)\s*$/i;

  const cleaned = candidates.filter((candidate) => {
    const label = `${candidate.strTeam ?? ""} ${candidate.strLeague ?? ""}`;
    if (!candidate.strBadge) return false;
    if (candidate.strSport && candidate.strSport !== "Soccer") return false;
    if (/women|ladies|reserve|youth|academy|u\d{2}\b/i.test(label)) return false;
    if (reserveSuffix.test(String(candidate.strTeam ?? "").trim()) && !reserveSuffix.test(teamName.trim())) return false;
    return true;
  });

  // Prioriza clubes do país/liga correta (evita "Red Star" francês no lugar da Estrela Vermelha).
  const countryPool = adjective
    ? cleaned.filter((candidate) => normalize(candidate.strLeague ?? "").includes(normalize(adjective)))
    : [];
  const pool = countryPool.length > 0 ? countryPool : cleaned;

  let best: { candidate: any; score: number } | null = null;
  for (const candidate of pool) {
    const names = [
      candidate.strTeam ?? "",
      ...(candidate.strTeamAlternate ? String(candidate.strTeamAlternate).split(",") : []),
      candidate.strTeamShort ?? "",
    ];
    let score = 0;
    for (const candidateName of names) {
      score = Math.max(score, similarity(teamName, candidateName), similarity(query, candidateName));
      if (containsAll(candidateName, teamName) || containsAll(candidateName, query)) score = Math.max(score, 0.9);
    }
    if (leagueName && similarity(leagueName, candidate.strLeague ?? "") > 0.3) score += 0.06;
    if (!best || score > best.score) best = { candidate, score };
  }

  if (best && best.score >= 0.7) {
    return { badge: best.candidate.strBadge, name: best.candidate.strTeam, league: best.candidate.strLeague };
  }
  return null;
}

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8"));
  const missing = FOOTBALL_TEAMS.filter((team) => !data.football[team.id]);
  console.log(`Faltando ${missing.length} clubes. Iniciando TheSportsDB (${DELAY}ms entre buscas)…`);

  let resolved = 0;
  let index = 0;
  for (const team of missing) {
    index++;
    let found: { badge: string; name: string; league: string } | null = null;
    for (const query of queryVariants(team.name)) {
      await sleep(DELAY);
      const candidates = await search(query);
      found = pick(team.name, query, team.leagueId, candidates);
      if (found) break;
    }

    if (found) {
      data.football[team.id] = found.badge;
      resolved++;
      console.log(`✓ ${team.name} → ${found.name} [${found.league}]`);
    } else {
      console.log(`✗ ${team.name} (${team.leagueId})`);
    }

    if (index % 5 === 0) {
      data.count.football = Object.keys(data.football).length;
      writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
    }
  }

  data.count.football = Object.keys(data.football).length;
  data.source = "ESPN CDN + TheSportsDB";
  data.generatedAt = new Date().toISOString();
  writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`\nResolvidos ${resolved}/${missing.length}. Cobertura final: ${data.count.football}/${data.count.footballTotal} clubes · ${data.count.nba}/${data.count.nbaTotal} NBA.`);
  const still = FOOTBALL_TEAMS.filter((team) => !data.football[team.id]).map((team) => `${team.name} (${team.leagueId})`);
  if (still.length) console.log(`Sem logo (${still.length}): ${still.join(", ")}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
