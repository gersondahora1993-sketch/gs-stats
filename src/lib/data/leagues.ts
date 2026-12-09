import type { League, Crest } from "../types";
import leagueLogos from "./league-logos.json";

const LEAGUE_LOGOS = (leagueLogos as { football: Record<string, string> }).football ?? {};

type Seed = [
  id: string,
  name: string,
  shortName: string,
  country: string,
  countryCode: string,
  confederation: string,
  tier: number,
  type: "league" | "cup",
  phase: string,
  colors: [string, string],
  priority: number,
];

const SEEDS: Seed[] = [
  // —— Europa · Primeira divisão ——
  ["premier-league", "Premier League", "Premier League", "Inglaterra", "ENG", "UEFA", 1, "league", "Rodada 15", ["#3D195B", "#00FF85"], 100],
  ["la-liga", "LaLiga", "LaLiga", "Espanha", "ESP", "UEFA", 1, "league", "Rodada 16", ["#FF4B44", "#111111"], 99],
  ["serie-a", "Serie A", "Serie A", "Itália", "ITA", "UEFA", 1, "league", "Rodada 15", ["#0A2A66", "#FFFFFF"], 97],
  ["bundesliga", "Bundesliga", "Bundesliga", "Alemanha", "DEU", "UEFA", 1, "league", "Rodada 13", ["#D20515", "#FFFFFF"], 96],
  ["ligue-1", "Ligue 1", "Ligue 1", "França", "FRA", "UEFA", 1, "league", "Rodada 14", ["#091C3E", "#DAE025"], 93],
  ["ligue-2", "Ligue 2", "Ligue 2", "França", "FRA", "UEFA", 2, "league", "Rodada 14", ["#1B2A4A", "#8BB8E8"], 66],
  ["eredivisie", "Eredivisie", "Eredivisie", "Holanda", "NLD", "UEFA", 1, "league", "Rodada 15", ["#FF7A00", "#FFFFFF"], 87],
  ["liga-portugal", "Liga Portugal", "Liga Portugal", "Portugal", "PRT", "UEFA", 1, "league", "Rodada 13", ["#0B7A3B", "#FFFFFF"], 85],
  ["championship", "EFL Championship", "Championship", "Inglaterra", "ENG", "UEFA", 2, "league", "Rodada 19", ["#1E3A8A", "#FFFFFF"], 80],
  ["laliga-2", "LaLiga Hypermotion", "LaLiga 2", "Espanha", "ESP", "UEFA", 2, "league", "Rodada 17", ["#E30613", "#FFD700"], 72],
  ["serie-b", "Serie B", "Serie B", "Itália", "ITA", "UEFA", 2, "league", "Rodada 16", ["#0A2A66", "#00A3E0"], 70],
  ["bundesliga-2", "2. Bundesliga", "2. Bundesliga", "Alemanha", "DEU", "UEFA", 2, "league", "Rodada 15", ["#D20515", "#1A1A1A"], 69],
  ["belgian-pro-league", "Belgian Pro League", "Pro League", "Bélgica", "BEL", "UEFA", 1, "league", "Rodada 17", ["#111111", "#FFD700"], 73],
  ["super-lig", "Süper Lig", "Süper Lig", "Turquia", "TUR", "UEFA", 1, "league", "Rodada 15", ["#E30A17", "#FFFFFF"], 77],
  ["scottish-premiership", "Scottish Premiership", "Premiership", "Escócia", "SCO", "UEFA", 1, "league", "Rodada 16", ["#1B3A6B", "#FFFFFF"], 68],
  ["greek-super-league", "Super League", "Super League", "Grécia", "GRC", "UEFA", 1, "league", "Rodada 13", ["#0D5EAF", "#FFFFFF"], 65],
  ["austrian-bundesliga", "Austrian Bundesliga", "Ö. Bundesliga", "Áustria", "AUT", "UEFA", 1, "league", "Rodada 16", ["#C8102E", "#FFFFFF"], 64],
  ["swiss-super-league", "Swiss Super League", "Super League", "Suíça", "CHE", "UEFA", 1, "league", "Rodada 16", ["#D8232A", "#FFFFFF"], 63],
  ["danish-superliga", "Danish Superliga", "Superliga", "Dinamarca", "DNK", "UEFA", 1, "league", "Rodada 17", ["#C60C30", "#FFFFFF"], 61],
  ["eliteserien", "Eliteserien", "Eliteserien", "Noruega", "NOR", "UEFA", 1, "league", "Rodada 29", ["#00205B", "#BA0C2F"], 60],
  ["allsvenskan", "Allsvenskan", "Allsvenskan", "Suécia", "SWE", "UEFA", 1, "league", "Rodada 29", ["#006AA7", "#FECC02"], 60],
  ["ekstraklasa", "PKO BP Ekstraklasa", "Ekstraklasa", "Polônia", "POL", "UEFA", 1, "league", "Rodada 17", ["#DC143C", "#FFFFFF"], 59],
  ["czech-first-league", "Chance Liga", "Chance Liga", "Tchéquia", "CZE", "UEFA", 1, "league", "Rodada 17", ["#11457E", "#D7141A"], 58],
  ["ukrainian-premier-league", "Ukrainian Premier League", "UPL", "Ucrânia", "UKR", "UEFA", 1, "league", "Rodada 15", ["#0057B7", "#FFD700"], 58],
  ["russian-premier-league", "Russian Premier League", "RPL", "Rússia", "RUS", "UEFA", 1, "league", "Rodada 17", ["#0039A6", "#D52B1E"], 57],
  ["croatian-hnl", "SuperSport HNL", "HNL", "Croácia", "HRV", "UEFA", 1, "league", "Rodada 16", ["#171796", "#FFFFFF"], 56],
  ["serbian-superliga", "Mozzart Bet SuperLiga", "SuperLiga", "Sérvia", "SRB", "UEFA", 1, "league", "Rodada 17", ["#C6363C", "#0C4076"], 55],
  ["romanian-liga-1", "SuperLiga României", "Liga I", "Romênia", "ROU", "UEFA", 1, "league", "Rodada 18", ["#002B7F", "#FCD116"], 55],
  ["hungarian-nb1", "NB I", "NB I", "Hungria", "HUN", "UEFA", 1, "league", "Rodada 16", ["#436F4D", "#FFFFFF"], 53],
  ["bulgarian-first-league", "efbet Liga", "efbet Liga", "Bulgária", "BGR", "UEFA", 1, "league", "Rodada 17", ["#00966E", "#D62612"], 51],
  ["israeli-premier-league", "Ligat ha'Al", "Ligat ha'Al", "Israel", "ISR", "UEFA", 1, "league", "Rodada 14", ["#0038B8", "#FFFFFF"], 53],
  ["cyprus-first-division", "Cyta Championship", "Cyprus League", "Chipre", "CYP", "UEFA", 1, "league", "Rodada 14", ["#D57800", "#FFFFFF"], 49],

  // —— Américas ——
  ["brasileirao", "Brasileirão Série A", "Brasileirão", "Brasil", "BRA", "CONMEBOL", 1, "league", "Rodada 37", ["#009C3B", "#FFDF00"], 95],
  ["brasileirao-b", "Brasileirão Série B", "Série B", "Brasil", "BRA", "CONMEBOL", 2, "league", "Rodada 37", ["#FFDF00", "#009C3B"], 75],
  ["argentina-primera", "Liga Profesional", "LPF", "Argentina", "ARG", "CONMEBOL", 1, "league", "Fecha 16", ["#75AADB", "#FFFFFF"], 86],
  ["liga-mx", "Liga MX", "Liga MX", "México", "MEX", "CONCACAF", 1, "league", "Jornada 17", ["#0B1F3A", "#E30613"], 86],
  ["mls", "Major League Soccer", "MLS", "Estados Unidos", "USA", "CONCACAF", 1, "league", "Conference Finals", ["#1B2A4A", "#C8102E"], 88],
  ["uruguay-primera", "Primera División", "Primera", "Uruguai", "URY", "CONMEBOL", 1, "league", "Fecha 15", ["#7BAFD4", "#FFFFFF"], 69],
  ["chile-primera", "Liga de Primera", "Primera", "Chile", "CHL", "CONMEBOL", 1, "league", "Fecha 29", ["#D52B1E", "#0039A6"], 67],
  ["colombia-primera-a", "Liga BetPlay", "Primera A", "Colômbia", "COL", "CONMEBOL", 1, "league", "Cuadrangulares", ["#FCD116", "#003893"], 67],
  ["peru-liga-1", "Liga 1", "Liga 1", "Peru", "PER", "CONMEBOL", 1, "league", "Fecha 17", ["#D91023", "#FFFFFF"], 63],
  ["ecuador-ligapro", "LigaPro", "LigaPro", "Equador", "ECU", "CONMEBOL", 1, "league", "Fecha 15", ["#FFD100", "#034EA2"], 63],
  ["paraguay-primera", "Primera División", "Primera", "Paraguai", "PRY", "CONMEBOL", 1, "league", "Fecha 21", ["#D52B1E", "#0038A8"], 61],
  ["bolivia-primera", "División Profesional", "Primera", "Bolívia", "BOL", "CONMEBOL", 1, "league", "Fecha 27", ["#007934", "#F4E400"], 57],
  ["venezuela-primera", "Liga FUTVE", "FUTVE", "Venezuela", "VEN", "CONMEBOL", 1, "league", "Fecha 15", ["#FFCC00", "#CF142B"], 57],
  ["costa-rica-primera", "Liga Promerica", "Primera", "Costa Rica", "CRI", "CONCACAF", 1, "league", "Apertura", ["#002B7F", "#CE1126"], 53],
  ["honduras-liga", "Liga Nacional", "Liga Nacional", "Honduras", "HND", "CONCACAF", 1, "league", "Apertura", ["#0073CF", "#FFFFFF"], 50],
  ["guatemala-liga", "Liga Nacional", "Liga Nacional", "Guatemala", "GTM", "CONCACAF", 1, "league", "Apertura", ["#4997D0", "#FFFFFF"], 48],
  ["jamaica-premier", "Jamaica Premier League", "JPL", "Jamaica", "JAM", "CONCACAF", 1, "league", "Rodada 18", ["#009B3A", "#FED100"], 46],

  // —— Ásia / Oceania ——
  ["saudi-pro-league", "Saudi Pro League", "Saudi Pro League", "Arábia Saudita", "SAU", "AFC", 1, "league", "Rodada 14", ["#006C35", "#FFFFFF"], 84],
  ["j1-league", "J1 League", "J1 League", "Japão", "JPN", "AFC", 1, "league", "Rodada 36", ["#BC002D", "#FFFFFF"], 76],
  ["k-league-1", "K League 1", "K League 1", "Coreia do Sul", "KOR", "AFC", 1, "league", "Final A", ["#0047A0", "#CD2E3A"], 70],
  ["uae-pro-league", "UAE Pro League", "UAE Pro", "Emirados Árabes", "ARE", "AFC", 1, "league", "Rodada 12", ["#00732F", "#FF0000"], 68],
  ["qatar-stars-league", "Qatar Stars League", "QSL", "Catar", "QAT", "AFC", 1, "league", "Rodada 11", ["#8A1538", "#FFFFFF"], 66],
  ["chinese-super-league", "Chinese Super League", "CSL", "China", "CHN", "AFC", 1, "league", "Rodada 30", ["#DE2910", "#FFDE00"], 65],
  ["a-league", "Isuzu UTE A-League", "A-League", "Austrália", "AUS", "AFC", 1, "league", "Rodada 9", ["#00843D", "#FFD100"], 64],
  ["indian-super-league", "Indian Super League", "ISL", "Índia", "IND", "AFC", 1, "league", "Rodada 10", ["#FF9933", "#138808"], 60],
  ["iran-pro-league", "Persian Gulf Pro League", "PGPL", "Irã", "IRN", "AFC", 1, "league", "Rodada 15", ["#239F40", "#DA0000"], 59],
  ["thai-league", "Thai League 1", "Thai League", "Tailândia", "THA", "AFC", 1, "league", "Rodada 14", ["#A51931", "#F4F5F8"], 55],
  ["v-league", "V.League 1", "V.League", "Vietnã", "VNM", "AFC", 1, "league", "Rodada 14", ["#DA251D", "#FFFF00"], 53],
  ["liga-1-indonesia", "BRI Liga 1", "Liga 1", "Indonésia", "IDN", "AFC", 1, "league", "Rodada 14", ["#CE1126", "#FFFFFF"], 51],
  ["malaysia-super-league", "Malaysia Super League", "MSL", "Malásia", "MYS", "AFC", 1, "league", "Rodada 14", ["#CC0001", "#FFCC00"], 49],
  ["uzbek-super-league", "Uzbekistan Super League", "Super League", "Uzbequistão", "UZB", "AFC", 1, "league", "Rodada 28", ["#0099B5", "#1EB53A"], 49],

  // —— África ——
  ["egyptian-premier-league", "Egyptian Premier League", "EPL", "Egito", "EGY", "CAF", 1, "league", "Rodada 12", ["#C8102E", "#FFFFFF"], 62],
  ["botola-pro", "Botola Pro", "Botola", "Marrocos", "MAR", "CAF", 1, "league", "Rodada 13", ["#C1272D", "#006233"], 60],
  ["south-africa-psl", "Betway Premiership", "PSL", "África do Sul", "ZAF", "CAF", 1, "league", "Rodada 11", ["#007A4D", "#FFB81C"], 58],
  ["tunisia-ligue-1", "Ligue 1 Tunisienne", "Ligue 1", "Tunísia", "TUN", "CAF", 1, "league", "Rodada 11", ["#E70013", "#FFFFFF"], 52],
  ["algeria-ligue-1", "Ligue 1 Mobilis", "Ligue 1", "Argélia", "DZA", "CAF", 1, "league", "Rodada 12", ["#006233", "#D21034"], 50],

  // —— Copas e competições continentais ——
  ["champions-league", "UEFA Champions League", "Champions League", "Europa", "UEFA", "UEFA", 1, "cup", "Fase de Liga", ["#0B1D51", "#00A3E0"], 100],
  ["europa-league", "UEFA Europa League", "Europa League", "Europa", "UEFA", "UEFA", 1, "cup", "Fase de Liga", ["#111111", "#F59E0B"], 98],
  ["conference-league", "UEFA Conference League", "Conference League", "Europa", "UEFA", "UEFA", 1, "cup", "Fase de Liga", ["#0F5132", "#8FE388"], 86],
  ["copa-libertadores", "Copa Libertadores", "Libertadores", "América do Sul", "CONMEBOL", "CONMEBOL", 1, "cup", "Fase de Grupos", ["#0B5D1E", "#F2C200"], 90],
  ["copa-sudamericana", "Copa Sudamericana", "Sudamericana", "América do Sul", "CONMEBOL", "CONMEBOL", 1, "cup", "Oitavas", ["#0B3C8C", "#F2C200"], 78],
  ["afc-champions-league", "AFC Champions League Elite", "AFC CL", "Ásia", "AFC", "AFC", 1, "cup", "Fase de Liga", ["#0B3C8C", "#C8102E"], 66],
  ["caf-champions-league", "CAF Champions League", "CAF CL", "África", "CAF", "CAF", 1, "cup", "Fase de Grupos", ["#0B5D1E", "#F2C200"], 62],
  ["concacaf-champions-cup", "Concacaf Champions Cup", "Concacaf", "América do Norte", "CONCACAF", "CONCACAF", 1, "cup", "Oitavas", ["#0B3C8C", "#C8102E"], 60],
];

function leagueCrest(shortName: string, colors: [string, string]): Crest {
  return {
    kind: "league",
    initials: shortName.replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 3).toUpperCase(),
    primary: colors[0],
    secondary: colors[1],
    pattern: "ring",
  };
}

export const LEAGUES: League[] = SEEDS.map(
  ([id, name, shortName, country, countryCode, confederation, tier, type, phase, colors, priority]) => ({
    id,
    name,
    shortName,
    country,
    countryCode,
    confederation,
    tier,
    type,
    sport: "football",
    phase,
    badge: { ...leagueCrest(shortName, colors), logoUrl: LEAGUE_LOGOS[id] },
    priority,
  }),
);

export const LEAGUE_MAP = new Map(LEAGUES.map((l) => [l.id, l]));

export function getLeague(id: string): League {
  const league = LEAGUE_MAP.get(id);
  if (!league) throw new Error(`Liga desconhecida: ${id}`);
  return league;
}

/** Lista A→Z (país + nome) usada na navegação lateral. */
export function leaguesAtoZ(): League[] {
  return [...LEAGUES].sort((a, b) => {
    if (a.country === b.country) return a.name.localeCompare(b.name, "pt-BR");
    return a.country.localeCompare(b.country, "pt-BR");
  });
}

export function leaguesByLetter(): { letter: string; leagues: League[] }[] {
  const groups = new Map<string, League[]>();
  for (const league of leaguesAtoZ()) {
    const letter = league.country.charAt(0).toUpperCase();
    const list = groups.get(letter) ?? [];
    list.push(league);
    groups.set(letter, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
    .map(([letter, leagues]) => ({ letter, leagues }));
}

export const COUNTRIES = [...new Set(LEAGUES.map((l) => l.country))].sort((a, b) =>
  a.localeCompare(b, "pt-BR"),
);
