import type { Crest, NbaPlayer, NbaTeam } from "../types";
import teamLogos from "./team-logos.json";
import leagueLogos from "./league-logos.json";
import nbaRosters from "./nba-rosters.json";

const NBA_LOGOS = (teamLogos as { nba: Record<string, string> }).nba ?? {};
const NBA_LEAGUE_LOGO = (leagueLogos as { nba?: string }).nba;

export const NBA_LEAGUE_BADGE: Crest = {
  kind: "league",
  initials: "NBA",
  primary: "#1D428A",
  secondary: "#C8102E",
  pattern: "ring",
  logoUrl: NBA_LEAGUE_LOGO,
};

type TeamSeed = [name: string, city: string, abbr: string, conference: "East" | "West", division: string, primary: string, secondary: string, strength: number, pace: number, offense: number, defense: number];

const T = (raw: string): TeamSeed => {
  const [name, city, abbr, conference, division, primary, secondary, strength, pace, offense, defense] = raw.split("|");
  return [name, city, abbr, conference as "East" | "West", division, primary, secondary, Number(strength), Number(pace), Number(offense), Number(defense)];
};

const TEAM_SEEDS: TeamSeed[] = [
  // —— Leste · Atlântico ——
  T("Boston Celtics|Boston|BOS|East|Atlantic|007A33|BA9653|92|98.4|118.2|110.1"),
  T("New York Knicks|New York|NYK|East|Atlantic|006BB6|F58426|88|96.8|115.6|110.8"),
  T("Brooklyn Nets|Brooklyn|BKN|East|Atlantic|111111|FFFFFF|68|99.1|108.9|116.4"),
  T("Philadelphia 76ers|Philadelphia|PHI|East|Atlantic|006BB6|ED174C|79|97.5|112.8|113.2"),
  T("Toronto Raptors|Toronto|TOR|East|Atlantic|CE1141|111111|73|98.9|110.4|115.1"),
  // —— Leste · Central ——
  T("Cleveland Cavaliers|Cleveland|CLE|East|Central|860038|FDBB30|90|97.2|117.4|110.5"),
  T("Milwaukee Bucks|Milwaukee|MIL|East|Central|00471B|EEE1C6|84|98.1|114.8|112.6"),
  T("Detroit Pistons|Detroit|DET|East|Central|C8102E|1D42BA|82|98.6|112.2|112.1"),
  T("Indiana Pacers|Indiana|IND|East|Central|002D62|FDBB30|83|101.2|115.9|115.3"),
  T("Chicago Bulls|Chicago|CHI|East|Central|CE1141|111111|70|99.8|110.1|117.2"),
  // —— Leste · Sudeste ——
  T("Atlanta Hawks|Atlanta|ATL|East|Southeast|E03A3E|C1D32F|80|99.4|113.6|114.4"),
  T("Orlando Magic|Orlando|ORL|East|Southeast|0077C0|C4CED4|85|95.6|109.8|108.2"),
  T("Miami Heat|Miami|MIA|East|Southeast|98002E|F9A01B|81|96.4|111.2|111.9"),
  T("Charlotte Hornets|Charlotte|CHA|East|Southeast|1D1160|00788C|69|100.1|109.4|118.8"),
  T("Washington Wizards|Washington|WAS|East|Southeast|002B5C|E31837|62|100.6|107.1|120.4"),
  // —— Oeste · Noroeste ——
  T("Oklahoma City Thunder|Oklahoma City|OKC|West|Northwest|007AC1|EF3B24|95|99.2|118.6|107.4"),
  T("Denver Nuggets|Denver|DEN|West|Northwest|0E2240|FEC524|88|97.8|117.1|112.8"),
  T("Minnesota Timberwolves|Minneapolis|MIN|West|Northwest|0C2340|236192|86|96.9|112.4|110.2"),
  T("Portland Trail Blazers|Portland|POR|West|Northwest|E03A3E|111111|68|99.9|108.6|118.1"),
  T("Utah Jazz|Salt Lake City|UTA|West|Northwest|002B5C|F9A01B|67|99.5|108.2|119.2"),
  // —— Oeste · Pacífico ——
  T("Los Angeles Lakers|Los Angeles|LAL|West|Pacific|552583|FDB927|86|98.7|115.1|113.6"),
  T("Golden State Warriors|San Francisco|GSW|West|Pacific|1D428A|FFC72C|84|98.2|114.6|112.9"),
  T("Los Angeles Clippers|Los Angeles|LAC|West|Pacific|C8102E|1D428A|82|96.7|112.9|113.4"),
  T("Phoenix Suns|Phoenix|PHX|West|Pacific|1D1160|E56020|79|98.9|113.8|116.1"),
  T("Sacramento Kings|Sacramento|SAC|West|Pacific|5A2D81|63727A|74|99.6|111.4|117.8"),
  // —— Oeste · Sudoeste ——
  T("San Antonio Spurs|San Antonio|SAS|West|Southwest|C4CED4|111111|84|98.6|113.2|111.6"),
  T("Houston Rockets|Houston|HOU|West|Southwest|CE1141|111111|85|96.2|112.8|109.4"),
  T("Dallas Mavericks|Dallas|DAL|West|Southwest|00538C|B8C4CA|78|97.4|111.6|115.8"),
  T("Memphis Grizzlies|Memphis|MEM|West|Southwest|5D76A9|12173F|80|100.4|112.1|114.6"),
  T("New Orleans Pelicans|New Orleans|NOP|West|Southwest|0C2340|85714D|66|99.1|107.8|119.6"),
];

const ARENAS: Record<string, string> = {
  BOS: "TD Garden", NYK: "Madison Square Garden", BKN: "Barclays Center", PHI: "Wells Fargo Center",
  TOR: "Scotiabank Arena", CLE: "Rocket Mortgage FieldHouse", MIL: "Fiserv Forum", DET: "Little Caesars Arena",
  IND: "Gainbridge Fieldhouse", CHI: "United Center", ATL: "State Farm Arena", ORL: "Kia Center",
  MIA: "Kaseya Center", CHA: "Spectrum Center", WAS: "Capital One Arena", OKC: "Paycom Center",
  DEN: "Ball Arena", MIN: "Target Center", POR: "Moda Center", UTA: "Delta Center", LAL: "Crypto.com Arena",
  GSW: "Chase Center", LAC: "Intuit Dome", PHX: "Footprint Center", SAC: "Golden 1 Center",
  SAS: "Frost Bank Center", HOU: "Toyota Center", DAL: "American Airlines Center", MEM: "FedExForum",
  NOP: "Smoothie King Center",
};

function teamCrest(abbr: string, primary: string, secondary: string): Crest {
  return {
    kind: "nba",
    initials: abbr,
    primary: primary.startsWith("#") ? primary : `#${primary}`,
    secondary: secondary.startsWith("#") ? secondary : `#${secondary}`,
    pattern: "ring",
  };
}

export const NBA_TEAMS: NbaTeam[] = TEAM_SEEDS.map(([name, city, abbr, conference, division, primary, secondary, strength, pace, offense, defense]) => {
  const id = `nba-${abbr.toLowerCase()}`;
  return {
    id,
    name,
    city,
    shortName: name.replace(`${city} `, ""),
    abbr,
    conference,
    division,
    arena: ARENAS[abbr] ?? `${city} Arena`,
    crest: { ...teamCrest(abbr, primary, secondary), logoUrl: NBA_LOGOS[id] },
    strength,
    pace,
    offense,
    defense,
  };
});

export const NBA_TEAM_MAP = new Map(NBA_TEAMS.map((t) => [t.id, t]));
export const NBA_TEAM_BY_ABBR = new Map(NBA_TEAMS.map((t) => [t.abbr, t]));

export function getNbaTeam(id: string): NbaTeam {
  const team = NBA_TEAM_MAP.get(id);
  if (!team) throw new Error(`Time NBA desconhecido: ${id}`);
  return team;
}

type PlayerSeed = [teamAbbr: string, name: string, pos: string, number: string, height: string, age: number, usage: number];

const P = (teamAbbr: string, name: string, pos: string, number: string, height: string, age: number, usage: number): PlayerSeed => [teamAbbr, name, pos, number, height, age, usage];

const PLAYER_SEEDS: PlayerSeed[] = [
  // Atlantic
  P("BOS", "Jayson Tatum", "F", "0", "2.03", 28, 32.4),
  P("BOS", "Jaylen Brown", "G-F", "7", "1.98", 30, 29.1),
  P("BOS", "Derrick White", "G", "9", "1.93", 32, 22.6),
  P("BOS", "Payton Pritchard", "G", "11", "1.85", 28, 19.4),
  P("NYK", "Jalen Brunson", "G", "11", "1.88", 29, 31.8),
  P("NYK", "Karl-Anthony Towns", "C", "32", "2.13", 30, 28.6),
  P("NYK", "Mikal Bridges", "F", "25", "1.98", 30, 24.2),
  P("NYK", "OG Anunoby", "F", "8", "2.01", 29, 21.8),
  P("BKN", "Cam Thomas", "G", "24", "1.91", 24, 28.9),
  P("BKN", "Nic Claxton", "C", "33", "2.11", 27, 19.8),
  P("BKN", "Michael Porter Jr.", "F", "17", "2.08", 28, 26.4),
  P("PHI", "Joel Embiid", "C", "21", "2.13", 32, 32.9),
  P("PHI", "Tyrese Maxey", "G", "0", "1.88", 26, 31.2),
  P("PHI", "Paul George", "F", "8", "2.03", 36, 26.8),
  P("TOR", "Scottie Barnes", "F", "4", "2.03", 25, 30.1),
  P("TOR", "RJ Barrett", "G-F", "9", "1.98", 26, 27.4),
  P("TOR", "Immanuel Quickley", "G", "5", "1.88", 27, 23.6),
  // Central
  P("CLE", "Donovan Mitchell", "G", "45", "1.85", 30, 32.1),
  P("CLE", "Evan Mobley", "C-F", "4", "2.11", 25, 27.8),
  P("CLE", "Darius Garland", "G", "10", "1.85", 27, 26.9),
  P("CLE", "Jarrett Allen", "C", "31", "2.11", 28, 20.4),
  P("MIL", "Giannis Antetokounmpo", "F", "34", "2.11", 32, 34.6),
  P("MIL", "Kyle Kuzma", "F", "18", "2.06", 31, 26.2),
  P("MIL", "Bobby Portis", "F-C", "9", "2.08", 31, 22.1),
  P("DET", "Cade Cunningham", "G", "2", "1.98", 25, 33.2),
  P("DET", "Jalen Duren", "C", "0", "2.08", 23, 22.8),
  P("DET", "Jaden Ivey", "G", "23", "1.93", 25, 25.4),
  P("IND", "Tyrese Haliburton", "G", "0", "1.96", 26, 30.8),
  P("IND", "Pascal Siakam", "F", "43", "2.03", 32, 28.4),
  P("IND", "Bennedict Mathurin", "G-F", "00", "1.98", 24, 24.9),
  P("CHI", "Josh Giddey", "G", "3", "2.03", 24, 27.6),
  P("CHI", "Coby White", "G", "0", "1.93", 26, 28.2),
  P("CHI", "Matas Buzelis", "F", "14", "2.08", 22, 21.4),
  // Southeast
  P("ATL", "Trae Young", "G", "11", "1.85", 28, 31.6),
  P("ATL", "Jalen Johnson", "F", "1", "2.03", 25, 28.8),
  P("ATL", "Zaccharie Risacher", "F", "10", "2.03", 21, 20.6),
  P("ORL", "Paolo Banchero", "F", "5", "2.08", 24, 32.2),
  P("ORL", "Franz Wagner", "F", "22", "2.08", 25, 29.6),
  P("ORL", "Jalen Suggs", "G", "4", "1.96", 25, 23.8),
  P("MIA", "Tyler Herro", "G", "14", "1.96", 27, 31.4),
  P("MIA", "Bam Adebayo", "C", "13", "2.06", 29, 26.9),
  P("MIA", "Andrew Wiggins", "F", "22", "2.01", 31, 24.2),
  P("CHA", "LaMelo Ball", "G", "1", "2.01", 25, 32.4),
  P("CHA", "Brandon Miller", "F", "24", "2.06", 24, 28.6),
  P("CHA", "Miles Bridges", "F", "0", "2.01", 28, 24.8),
  P("WAS", "Alex Sarr", "C", "20", "2.13", 21, 24.6),
  P("WAS", "Jordan Poole", "G", "13", "1.93", 27, 28.4),
  P("WAS", "Bilal Coulibaly", "F", "0", "2.03", 22, 20.8),
  // Northwest
  P("OKC", "Shai Gilgeous-Alexander", "G", "2", "1.98", 28, 34.8),
  P("OKC", "Jalen Williams", "F", "8", "1.96", 25, 28.9),
  P("OKC", "Chet Holmgren", "C", "7", "2.16", 24, 24.2),
  P("OKC", "Isaiah Hartenstein", "C", "55", "2.13", 28, 18.6),
  P("DEN", "Nikola Jokic", "C", "15", "2.11", 31, 34.1),
  P("DEN", "Jamal Murray", "G", "27", "1.93", 29, 29.8),
  P("DEN", "Aaron Gordon", "F", "50", "2.03", 31, 22.4),
  P("MIN", "Anthony Edwards", "G", "5", "1.93", 25, 33.6),
  P("MIN", "Julius Randle", "F", "30", "2.03", 32, 28.2),
  P("MIN", "Rudy Gobert", "C", "27", "2.16", 34, 17.8),
  P("POR", "Damian Lillard", "G", "0", "1.88", 36, 30.6),
  P("POR", "Shaedon Sharpe", "G", "17", "1.96", 23, 27.4),
  P("POR", "Deni Avdija", "F", "8", "2.06", 25, 26.8),
  P("UTA", "Lauri Markkanen", "F", "23", "2.11", 29, 29.4),
  P("UTA", "Keyonte George", "G", "3", "1.93", 23, 27.2),
  P("UTA", "Walker Kessler", "C", "24", "2.13", 25, 18.2),
  // Pacific
  P("LAL", "Luka Doncic", "G", "77", "2.01", 27, 35.2),
  P("LAL", "LeBron James", "F", "23", "2.06", 41, 30.4),
  P("LAL", "Austin Reaves", "G", "15", "1.96", 28, 26.9),
  P("GSW", "Stephen Curry", "G", "30", "1.88", 38, 31.8),
  P("GSW", "Jimmy Butler", "F", "10", "2.01", 37, 27.2),
  P("GSW", "Draymond Green", "F", "23", "1.98", 36, 17.4),
  P("LAC", "Kawhi Leonard", "F", "2", "2.01", 35, 30.8),
  P("LAC", "James Harden", "G", "1", "1.96", 37, 28.9),
  P("LAC", "Ivica Zubac", "C", "40", "2.13", 29, 22.6),
  P("PHX", "Devin Booker", "G", "1", "1.96", 30, 32.6),
  P("PHX", "Jalen Green", "G", "4", "1.93", 24, 28.4),
  P("PHX", "Dillon Brooks", "F", "3", "1.98", 30, 23.2),
  P("SAC", "Domantas Sabonis", "C", "11", "2.11", 30, 29.8),
  P("SAC", "Zach LaVine", "G", "8", "1.96", 31, 29.2),
  P("SAC", "DeMar DeRozan", "F", "10", "1.98", 37, 27.6),
  // Southwest
  P("SAS", "Victor Wembanyama", "C", "1", "2.24", 22, 33.8),
  P("SAS", "De'Aaron Fox", "G", "4", "1.91", 29, 30.2),
  P("SAS", "Stephon Castle", "G", "5", "1.98", 22, 26.4),
  P("HOU", "Kevin Durant", "F", "7", "2.11", 38, 31.9),
  P("HOU", "Alperen Sengun", "C", "28", "2.11", 24, 29.4),
  P("HOU", "Amen Thompson", "F", "1", "2.01", 23, 24.6),
  P("DAL", "Anthony Davis", "F-C", "3", "2.08", 33, 31.4),
  P("DAL", "Cooper Flagg", "F", "32", "2.06", 19, 28.2),
  P("DAL", "Kyrie Irving", "G", "11", "1.88", 34, 27.8),
  P("MEM", "Ja Morant", "G", "12", "1.88", 27, 31.2),
  P("MEM", "Jaren Jackson Jr.", "F-C", "13", "2.11", 27, 27.4),
  P("MEM", "Zach Edey", "C", "14", "2.24", 24, 18.8),
  P("NOP", "Zion Williamson", "F", "1", "1.98", 26, 31.6),
  P("NOP", "Trey Murphy III", "F", "25", "2.03", 26, 25.8),
  P("NOP", "Dejounte Murray", "G", "5", "1.96", 30, 27.2),
];

function playerCrest(team: NbaTeam, number: string, name: string): Crest {
  return {
    kind: "player",
    initials: name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    primary: team.crest.primary,
    secondary: team.crest.secondary,
    pattern: "ring",
    number,
  };
}

export const NBA_PLAYERS: NbaPlayer[] = PLAYER_SEEDS.map(([abbr, name, pos, number, height, age, usage]) => {
  const team = NBA_TEAM_BY_ABBR.get(abbr);
  if (!team) throw new Error(`Time NBA não encontrado para ${abbr}`);
  const [firstName, ...rest] = name.split(" ");
  const nbaId = `nba-${name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "-").replace(/(^-|-$)/g, "")}`;
  return {
    id: nbaId,
    teamId: team.id,
    name,
    firstName,
    lastName: rest.join(" "),
    position: pos,
    number,
    height,
    age,
    usage,
    crest: playerCrest(team, number, name),
  };
});

export const NBA_PLAYER_MAP = new Map(NBA_PLAYERS.map((p) => [p.id, p]));

// Fotos reais (ESPN headshots) nos cards curados.
const ROSTER_TEAMS = (nbaRosters as { teams?: Record<string, { name: string; photoUrl?: string | null }[]> }).teams ?? {};
const PHOTO_INDEX = new Map<string, string>();
function photoKey(teamId: string, name: string): string {
  return `${teamId}|${name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.'’\-]/g, " ").replace(/\s+/g, " ").trim()}`;
}
for (const [teamId, players] of Object.entries(ROSTER_TEAMS)) {
  for (const player of players) {
    if (player.photoUrl) PHOTO_INDEX.set(photoKey(teamId, player.name), player.photoUrl);
  }
}
for (const player of NBA_PLAYERS) {
  const photo = PHOTO_INDEX.get(photoKey(player.teamId, player.name));
  if (photo) player.crest.logoUrl = photo;
}

export function getNbaPlayer(id: string): NbaPlayer {
  const player = NBA_PLAYER_MAP.get(id);
  if (!player) throw new Error(`Jogador NBA desconhecido: ${id}`);
  return player;
}

export function playersByTeam(teamId: string): NbaPlayer[] {
  return NBA_PLAYERS.filter((p) => p.teamId === teamId);
}

/** Médias-base derivadas de uso + posição + ritmo do time (motor determinístico). */
export interface PlayerBase {
  pts: number;
  reb: number;
  ast: number;
  tpm: number;
  tpa: number;
  tpm2: number;
  tov: number;
  min: number;
}

export function playerBase(player: NbaPlayer): PlayerBase {
  const team = getNbaTeam(player.teamId);
  const pos = player.position.includes("C") ? "C" : player.position.includes("F") ? "F" : "G";
  const rebFactor = pos === "C" ? 0.42 : pos === "F" ? 0.3 : 0.16;
  const astFactor = pos === "C" ? 0.18 : pos === "F" ? 0.24 : 0.38;
  const tpaFactor = pos === "C" ? 0.1 : pos === "F" ? 0.28 : 0.4;
  const pace = team.pace / 99;
  const off = team.offense / 113;

  const pts = round1(player.usage * 0.93 * pace * off);
  const reb = round1((player.usage * rebFactor + (pos === "C" ? 3.4 : pos === "F" ? 1.6 : 0.2)) * pace);
  const ast = round1((player.usage * astFactor + (pos === "G" ? 2.2 : 0.6)) * pace);
  const tpa = round1(player.usage * tpaFactor * 0.78);
  const tpm = round1(tpa * (pos === "C" ? 0.18 : 0.37));
  const tpm2 = round1(Math.max(0, (pts - tpm * 3) / 2));
  const tov = round1(player.usage * 0.108);

  return { pts, reb, ast, tpm, tpa, tpm2, tov, min: round1(26 + (player.usage - 18) * 0.34) };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
