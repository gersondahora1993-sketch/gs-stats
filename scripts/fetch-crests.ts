/**
 * Gera src/lib/data/team-logos.json com os escudos reais dos clubes e franquias.
 * Fonte pública: ESPN CDN (a.espncdn.com) via endpoints de times por liga.
 *
 * Uso: npx tsx scripts/fetch-crests.ts
 */
import { writeFileSync } from "node:fs";
import { LEAGUES } from "../src/lib/data/leagues";
import { FOOTBALL_TEAMS } from "../src/lib/data/football-teams";
import { NBA_TEAMS } from "../src/lib/data/nba";

const ESPN_LEAGUES: Record<string, string> = {
  "premier-league": "eng.1",
  championship: "eng.2",
  "la-liga": "esp.1",
  "laliga-2": "esp.2",
  "serie-a": "ita.1",
  "serie-b": "ita.2",
  bundesliga: "ger.1",
  "bundesliga-2": "ger.2",
  "ligue-1": "fra.1",
  "ligue-2": "fra.2",
  eredivisie: "ned.1",
  "liga-portugal": "por.1",
  "belgian-pro-league": "bel.1",
  "super-lig": "tur.1",
  "scottish-premiership": "sco.1",
  "greek-super-league": "gre.1",
  "austrian-bundesliga": "aut.1",
  "swiss-super-league": "sui.1",
  "danish-superliga": "den.1",
  eliteserien: "nor.1",
  allsvenskan: "swe.1",
  ekstraklasa: "pol.1",
  "czech-first-league": "cze.1",
  "ukrainian-premier-league": "ukr.1",
  "russian-premier-league": "rus.1",
  "croatian-hnl": "cro.1",
  "serbian-superliga": "srb.1",
  "romanian-liga-1": "rou.1",
  "hungarian-nb1": "hun.1",
  "bulgarian-first-league": "bul.1",
  "israeli-premier-league": "isr.1",
  "cyprus-first-division": "cyp.1",
  brasileirao: "bra.1",
  "brasileirao-b": "bra.2",
  "argentina-primera": "arg.1",
  mls: "usa.1",
  "liga-mx": "mex.1",
  "saudi-pro-league": "ksa.1",
  "j1-league": "jpn.1",
  "k-league-1": "kor.1",
  "chinese-super-league": "chn.1",
  "uae-pro-league": "uae.1",
  "qatar-stars-league": "qat.1",
  "a-league": "aus.1",
  "indian-super-league": "ind.1",
  "thai-league": "tha.1",
  "v-league": "vnm.1",
  "liga-1-indonesia": "idn.1",
  "malaysia-super-league": "mys.1",
  "uzbek-super-league": "uzb.1",
  "egyptian-premier-league": "egy.1",
  "botola-pro": "mar.1",
  "south-africa-psl": "rsa.1",
  "tunisia-ligue-1": "tun.1",
  "algeria-ligue-1": "alg.1",
  "iran-pro-league": "irn.1",
  "uruguay-primera": "uru.1",
  "chile-primera": "chi.1",
  "colombia-primera-a": "col.1",
  "peru-liga-1": "per.1",
  "ecuador-ligapro": "ecu.1",
  "paraguay-primera": "par.1",
  "bolivia-primera": "bol.1",
  "venezuela-primera": "ven.1",
  "costa-rica-primera": "crc.1",
  "honduras-liga": "hon.1",
  "guatemala-liga": "gua.1",
  "jamaica-premier": "jam.1",
};

type EspnTeam = { name: string; short: string; abbr: string; logo: string };

const STOP_WORDS = new Set([
  "fc", "cf", "sc", "ac", "as", "afc", "cd", "ca", "sad", "club", "de", "do", "da", "del", "the",
  "fk", "sk", "nk", "hnk", "if", "ff", "bk", "cp", "sp", "ssc", "us", "uc", "ss", "asd", "calcio",
  "futebol", "futbol", "football", "soccer", "team", "sport", "sports",
]);

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((token) => token && !STOP_WORDS.has(token))
    .join(" ")
    .trim();
}

const ALIASES: Record<string, string> = {
  "bayern munchen": "bayern munich",
  "borussia m gladbach": "borussia monchengladbach",
  "1 koln": "fc cologne",
  "koln": "fc cologne",
  "hamburger": "hamburg",
  "inter": "internazionale",
  "milan": "ac milan",
  "roma": "as roma",
  "lazio": "ss lazio",
  "sporting": "sporting cp",
  "vitoria": "vitoria de guimaraes",
  "athletic club": "athletic bilbao",
  "atletico madrid": "atletico de madrid",
  "real betis": "real betis",
  "real sociedad": "real sociedad",
  "celta vigo": "celta de vigo",
  "rayo vallecano": "rayo vallecano",
  "sao paulo": "sao paulo",
  "gremio": "gremio",
  "atletico mineiro": "atletico mineiro",
  "athletico pr": "athletico paranaense",
  "bragantino": "rb bragantino",
  "vasco da gama": "vasco da gama",
  "internacional": "internacional",
  "coritiba": "coritiba",
  "goias": "goias",
  "avai": "avai",
  "criciuma": "criciuma",
  "chapecoense": "chapecoense",
  "novorizontino": "novorizontino",
  "paysandu": "paysandu",
  "remo": "remo",
  "inter miami": "inter miami cf",
  "lafc": "los angeles fc",
  "la galaxy": "la galaxy",
  "new york city": "new york city fc",
  "new york red bulls": "new york red bulls",
  "washington wizards": "washington wizards",
  "al hilal": "al hilal",
  "al nassr": "al nassr",
  "al ittihad": "al ittihad",
  "al ahli": "al ahli",
  "al shabab": "al shabab",
  "al ettifaq": "al ettifaq",
  "al taawoun": "al taawoun",
  "al fateh": "al fateh",
  "al khaleej": "al khaleej",
  "damac": "damac",
  "besiktas": "besiktas",
  "fenerbahce": "fenerbahce",
  "galatasaray": "galatasaray",
  "trabzonspor": "trabzonspor",
  "basaksehir": "istanbul basaksehir",
  "goztepe": "goztepe",
  "kasimpasa": "kasimpasa",
  "kayserispor": "kayserispor",
  "rizespor": "caykur rizespor",
  "gaziantep": "gaziantep fk",
  "antalyaspor": "antalyaspor",
  "konyaspor": "konyaspor",
  "alanyaspor": "alanyaspor",
  "samsunspor": "samsunspor",
  "olympiacos": "olympiacos",
  "aek athens": "aek athens",
  "panathinaikos": "panathinaikos",
  "paok": "paok",
  "aris": "aris",
  "ofi": "ofi",
  "levadiakos": "levadiakos",
  "volos": "volos",
  "salzburg": "red bull salzburg",
  "sturm graz": "sturm graz",
  "rapid wien": "rapid vienna",
  "austria wien": "austria vienna",
  "lask": "lask",
  "wolfsberg": "wolfsberger ac",
  "hartberg": "hartberg",
  "ried": "ried",
  "young boys": "young boys",
  "zurich": "zurich",
  "servette": "servette",
  "lugano": "lugano",
  "st gallen": "st gallen",
  "luzern": "luzern",
  "sion": "sion",
  "copenhagen": "fc copenhagen",
  "midtjylland": "midtjylland",
  "brondby": "brondby",
  "nordsjaelland": "nordsjaelland",
  "agf": "agf",
  "randers": "randers",
  "bodo glimt": "bodo glimt",
  "molde": "molde",
  "brann": "brann",
  "rosenborg": "rosenborg",
  "viking": "viking",
  "lillestrom": "lillestrom",
  "malmo": "malmo ff",
  "aik": "aik",
  "djurgarden": "djurgarden",
  "hammarby": "hammarby",
  "ifk goteborg": "ifk goteborg",
  "norrkoping": "norrkoping",
  "legia warsaw": "legia warsaw",
  "lech poznan": "lech poznan",
  "rakow": "rakow czestochowa",
  "jagiellonia": "jagiellonia",
  "gornik zabrze": "gornik zabrze",
  "wisla krakow": "wisla krakow",
  "slavia praha": "slavia prague",
  "sparta praha": "sparta prague",
  "viktoria plzen": "viktoria plzen",
  "banik ostrava": "banik ostrava",
  "slovan liberec": "slovan liberec",
  "sigma olomouc": "sigma olomouc",
  "shakhtar": "shakhtar donetsk",
  "dynamo kyiv": "dynamo kyiv",
  "dnipro 1": "dnipro 1",
  "zorya": "zorya luhansk",
  "polissya": "polissya",
  "oleksandriya": "oleksandriya",
  "zenit": "zenit st petersburg",
  "cska moscow": "cska moscow",
  "spartak moscow": "spartak moscow",
  "lokomotiv": "lokomotiv moscow",
  "krasnodar": "krasnodar",
  "rostov": "rostov",
  "dinamo zagreb": "dinamo zagreb",
  "hajduk split": "hajduk split",
  "rijeka": "rijeka",
  "osijek": "osijek",
  "red star": "crvena zvezda",
  "partizan": "partizan",
  "vojvodina": "vojvodina",
  "cukaricki": "cukaricki",
  "fcsb": "fcsb",
  "cfr cluj": "cfr cluj",
  "rapid bucuresti": "rapid bucuresti",
  "universitatea craiova": "universitatea craiova",
  "ferencvaros": "ferencvaros",
  "puskas akademia": "puskas akademia",
  "debrecen": "debrecen",
  "gyor": "gyor",
  "ludogorets": "ludogorets",
  "levski sofia": "levski sofia",
  "cska sofia": "cska sofia",
  "botev plovdiv": "botev plovdiv",
  "maccabi tel aviv": "maccabi tel aviv",
  "maccabi haifa": "maccabi haifa",
  "hapoel beer sheva": "hapoel beer sheva",
  "beitar jerusalem": "beitar jerusalem",
  "apoel": "apoel",
  "omonia": "omonia",
  "aek larnaca": "aek larnaca",
  "pafos": "pafos",
  "kawasaki frontale": "kawasaki frontale",
  "yokohama f marinos": "yokohama f marinos",
  "urawa reds": "urawa red diamonds",
  "kashima antlers": "kashima antlers",
  "vissel kobe": "vissel kobe",
  "gamba osaka": "gamba osaka",
  "ulsan hd": "ulsan hd",
  "jeonbuk motors": "jeonbuk motors",
  "fc seoul": "fc seoul",
  "pohang steelers": "pohang steelers",
  "shanghai port": "shanghai port",
  "shanghai shenhua": "shanghai shenhua",
  "beijing guoan": "beijing guoan",
  "shandong taishan": "shandong taishan",
  "al ain": "al ain",
  "shabab al ahli": "shabab al ahli",
  "al wasl": "al wasl",
  "al jazira": "al jazira",
  "al sadd": "al sadd",
  "al duhail": "al duhail",
  "al rayyan": "al rayyan",
  "al gharafa": "al gharafa",
  "melbourne city": "melbourne city",
  "melbourne victory": "melbourne victory",
  "sydney fc": "sydney fc",
  "western sydney": "western sydney wanderers",
  "adelaide united": "adelaide united",
  "mohun bagan": "mohun bagan",
  "mumbai city": "mumbai city",
  "bengaluru": "bengaluru",
  "kerala blasters": "kerala blasters",
  "buriram united": "buriram united",
  "bg pathum": "bg pathum united",
  "muangthong": "muangthong united",
  "bangkok united": "bangkok united",
  "hanoi": "hanoi fc",
  "viettel": "viettel",
  "hagl": "hagl",
  "thanh hoa": "thanh hoa",
  "persib bandung": "persib bandung",
  "persija jakarta": "persija jakarta",
  "bali united": "bali united",
  "arema": "arema",
  "johor darul": "johor darul takzim",
  "selangor": "selangor",
  "sabah": "sabah",
  "kedah": "kedah",
  "pakhtakor": "pakhtakor",
  "nasaf": "nasaf",
  "bunyodkor": "bunyodkor",
  "agmk": "agmk",
  "al ahly": "al ahly",
  "zamalek": "zamalek",
  "pyramids": "pyramids",
  "ismaily": "ismaily",
  "raja casablanca": "raja casablanca",
  "wydad": "wydad casablanca",
  "as far": "as far",
  "berkane": "rs berkane",
  "mamelodi sundowns": "mamelodi sundowns",
  "orlando pirates": "orlando pirates",
  "kaizer chiefs": "kaizer chiefs",
  "stellenbosch": "stellenbosch",
  "esperance": "esperance",
  "etoile du sahel": "etoile du sahel",
  "club africain": "club africain",
  "sfaxien": "cs sfaxien",
  "cr belouizdad": "cr belouizdad",
  "mc alger": "mc alger",
  "usm alger": "usm alger",
  "js kabylie": "js kabylie",
  "penarol": "penarol",
  "nacional": "nacional",
  "defensor sporting": "defensor sporting",
  "liverpool fc": "liverpool fc",
  "colo colo": "colo colo",
  "universidad de chile": "universidad de chile",
  "universidad catolica": "universidad catolica",
  "palestino": "palestino",
  "atletico nacional": "atletico nacional",
  "millonarios": "millonarios",
  "america de cali": "america de cali",
  "junior": "junior",
  "universitario": "universitario",
  "alianza lima": "alianza lima",
  "sporting cristal": "sporting cristal",
  "melgar": "melgar",
  "independiente del valle": "independiente del valle",
  "ldu quito": "ldu quito",
  "barcelona sc": "barcelona sc",
  "emelec": "emelec",
  "olimpia": "olimpia",
  "cerro porteno": "cerro porteno",
  "libertad": "libertad",
  "guarani": "guarani",
  "bolivar": "bolivar",
  "the strongest": "the strongest",
  "always ready": "always ready",
  "blooming": "blooming",
  "caracas": "caracas",
  "deportivo tachira": "deportivo tachira",
  "carabobo": "carabobo",
  "metropolitanos": "metropolitanos",
  "saprissa": "saprissa",
  "alajuelense": "alajuelense",
  "herediano": "herediano",
  "cartagines": "cartagines",
  "olimpia honduras": "olimpia",
  "motagua": "motagua",
  "real espana": "real espana",
  "marathon": "marathon",
  "comunicaciones": "comunicaciones",
  "municipal": "municipal",
  "antigua": "antigua",
  "xelaju": "xelaju",
  "cavalier": "cavalier",
  "arnett gardens": "arnett gardens",
  "mount pleasant": "mount pleasant",
  "harbour view": "harbour view",
};

function tokens(value: string): Set<string> {
  return new Set(normalize(value).split(" ").filter(Boolean));
}

function similarity(a: string, b: string): number {
  const A = tokens(a);
  const B = tokens(b);
  if (!A.size || !B.size) return 0;
  let intersection = 0;
  for (const token of A) if (B.has(token)) intersection++;
  return intersection / (A.size + B.size - intersection);
}

async function fetchEspn(sport: "soccer" | "basketball", slug: string): Promise<EspnTeam[]> {
  const url = `https://site.api.espn.com/apis/site/v2/sports/${sport}/${slug}/teams`;
  const headers = {
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    accept: "application/json, text/plain, */*",
    "accept-language": "en-US,en;q=0.9",
    referer: "https://www.espn.com/",
    origin: "https://www.espn.com",
  };

  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, { headers });
    if (response.ok) {
      const payload = (await response.json()) as any;
      const teams = payload?.sports?.[0]?.leagues?.[0]?.teams ?? [];
      return teams
        .map((entry: any) => ({
          name: entry.team?.displayName ?? "",
          short: entry.team?.shortDisplayName ?? "",
          abbr: entry.team?.abbreviation ?? "",
          logo: entry.team?.logos?.[0]?.href ?? "",
        }))
        .filter((team: EspnTeam) => team.logo);
    }
    if (response.status === 403 || response.status === 429) {
      await new Promise((resolve) => setTimeout(resolve, 4000 * (attempt + 1)));
      continue;
    }
    throw new Error(`${response.status} ${url}`);
  }
  throw new Error(`403 persistente ${url}`);
}

function findEspnTeam(teamName: string, list: EspnTeam[]): EspnTeam | null {
  const normalized = normalize(teamName);
  const alias = ALIASES[normalized];

  for (const team of list) {
    const names = [team.name, team.short, team.abbr].map(normalize);
    if (names.includes(normalized)) return team;
    if (alias && names.includes(alias)) return team;
  }
  // match alias against raw normalized display names (which include stop words)
  if (alias) {
    for (const team of list) {
      if (normalize(team.name) === alias) return team;
    }
  }

  let best: { team: EspnTeam; score: number } | null = null;
  let tie = false;
  for (const team of list) {
    const score = Math.max(similarity(teamName, team.name), similarity(teamName, team.short));
    if (!best || score > best.score) {
      best = { team, score };
      tie = false;
    } else if (Math.abs(score - best.score) < 0.001) {
      tie = true;
    }
  }
  if (best && best.score >= 0.74 && !tie) return best.team;
  return null;
}

async function main() {
  const football: Record<string, string> = {};
const footballUnmatched: Record<string, string[]> = {};
let matched = 0;
let failedLeagues = 0;

for (const league of LEAGUES) {
  if (league.type === "cup") continue;
  const slug = ESPN_LEAGUES[league.id];
  if (!slug) continue;
  try {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const list = await fetchEspn("soccer", slug);
    const teams = FOOTBALL_TEAMS.filter((team) => team.leagueId === league.id);
    const missing: string[] = [];
    for (const team of teams) {
      const found = findEspnTeam(team.name, list);
      if (found) {
        football[team.id] = found.logo;
        matched++;
      } else {
        missing.push(team.name);
      }
    }
    if (missing.length) footballUnmatched[league.id] = missing;
    console.log(`${league.id} (${slug}) → ${teams.length - missing.length}/${teams.length}`);
  } catch (error) {
    failedLeagues++;
    console.log(`${league.id} (${slug}) → FALHOU: ${String(error)}`);
  }
}

// NBA por abreviação
const nba: Record<string, string> = {};
const nbaList = await fetchEspn("basketball", "nba");
const nbaMissing: string[] = [];
for (const team of NBA_TEAMS) {
  const byAbbr = nbaList.find((entry) => entry.abbr.toUpperCase() === team.abbr.toUpperCase());
  const found = byAbbr ?? findEspnTeam(team.name, nbaList);
  if (found) nba[team.id] = found.logo;
  else nbaMissing.push(team.name);
}
console.log(`NBA → ${NBA_TEAMS.length - nbaMissing.length}/${NBA_TEAMS.length}`);

const totalFootball = FOOTBALL_TEAMS.length;
const payload = {
  generatedAt: new Date().toISOString(),
  source: "ESPN CDN (site.api.espn.com)",
  count: { football: Object.keys(football).length, footballTotal: totalFootball, nba: Object.keys(nba).length, nbaTotal: NBA_TEAMS.length },
  football,
  nba,
  unmatched: { football: footballUnmatched, nba: nbaMissing, failedLeagues },
};

writeFileSync("src/lib/data/team-logos.json", `${JSON.stringify(payload, null, 2)}\n`);
console.log(`\nGlobal: futebol ${Object.keys(football).length}/${totalFootball} · NBA ${Object.keys(nba).length}/${NBA_TEAMS.length} · ligas falhas ${failedLeagues}`);
  if (Object.keys(footballUnmatched).length) {
    console.log("\nSem escudo (por liga):");
    for (const [league, names] of Object.entries(footballUnmatched)) console.log(`- ${league}: ${names.join(", ")}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
