import type { Fixture, FootballTeam, LeagueStanding, NbaStanding, RecentResult, Sport } from "../types";
import { LEAGUES, LEAGUE_MAP } from "../data/leagues";
import { cupPool, FOOTBALL_TEAMS, TEAM_MAP, teamsByLeague } from "../data/football-teams";
import { NBA_LEAGUE_BADGE, NBA_TEAMS, NBA_TEAM_MAP, getNbaTeam, playersByTeam } from "../data/nba";
import { rngFor, clamp, round } from "./rng";
import { spAtHour, spAddDays, spDateKey, spDateTimeLabel, spDateLabel, spHour, spParts } from "../time";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const MIN = 60_000;

const CUP_IDS = new Set([
  "champions-league",
  "europa-league",
  "conference-league",
  "copa-libertadores",
  "copa-sudamericana",
  "afc-champions-league",
  "caf-champions-league",
  "concacaf-champions-cup",
]);

function atHour(base: Date, hours: number): Date {
  return spAtHour(base, hours);
}

const dateKey = spDateKey;

function shuffle<T>(items: T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function fixtureStatus(fixture: Fixture, now: Date): Fixture {
  const kickoff = new Date(fixture.kickoff).getTime();
  const elapsed = (now.getTime() - kickoff) / MIN;
  const fullTime = fixture.sport === "football" ? 105 : 150;
  if (elapsed < 0) {
    return { ...fixture, status: "scheduled", minute: undefined, scoreHome: undefined, scoreAway: undefined };
  }
  const progress = Math.min(1, elapsed / fullTime);
  const score = scoreAt(fixture, progress);
  if (elapsed >= fullTime) {
    return { ...fixture, status: "finished", minute: fullTime, ...score };
  }
  if (fixture.sport === "football") {
    const minute = Math.max(1, Math.min(90, Math.round((elapsed / 100) * 90)));
    return { ...fixture, status: "live", minute, ...score };
  }
  const minute = Math.max(1, Math.min(48, Math.round((elapsed / fullTime) * 48)));
  return { ...fixture, status: "live", minute, ...score };
}

/** Placar determinístico: final projetado + progresso do relógio (ao vivo). */
function scoreAt(fixture: Fixture, progress: number): { scoreHome: number; scoreAway: number } {
  const random = rngFor("fixture-score", fixture.id);
  if (fixture.sport === "football") {
    const home = TEAM_MAP.get(fixture.homeId);
    const away = TEAM_MAP.get(fixture.awayId);
    const homeGoals = Math.max(0, Math.round(0.45 + ((home?.attack ?? 72) / 100) * 1.65 + random() * 1.1 - ((away?.defense ?? 72) / 100) * 0.65));
    const awayGoals = Math.max(0, Math.round(0.35 + ((away?.attack ?? 72) / 100) * 1.45 + random() * 1.05 - ((home?.defense ?? 72) / 100) * 0.7));
    return {
      scoreHome: Math.round(homeGoals * progress),
      scoreAway: Math.round(awayGoals * progress),
    };
  }
  const homePoints = 98 + Math.round(random() * 26);
  const awayPoints = 96 + Math.round(random() * 26);
  return {
    scoreHome: Math.round(homePoints * progress),
    scoreAway: Math.round(awayPoints * progress),
  };
}

export interface FixtureBundle {
  fixtures: Fixture[];
  generatedAt: number;
}

function buildFootballFixtures(now: Date): Fixture[] {
  const fixtures: Fixture[] = [];
  const date = new Date(now);
  const todayKey = dateKey(now);
  const slots = [13.5, 16, 18.5, 21];

  for (const league of LEAGUES) {
    const rand = rngFor("fixtures", todayKey, league.id);
    const isCup = CUP_IDS.has(league.id);
    const pool = isCup ? cupPool(league.id) : teamsByLeague(league.id);
    if (pool.length < 2) continue;

    const count = isCup ? 8 : league.priority >= 94 ? 4 : league.priority >= 78 ? 3 : 2;
    let chosen = shuffle([...pool], rand).slice(0, count * 2);
    if (chosen.length < 2) continue;

    // Vitrine fixa: Besiktas x Crystal Palace (Europa League).
    if (league.id === "europa-league") {
      const besiktas = FOOTBALL_TEAMS.find((t) => t.name === "Beşiktaş");
      const palace = FOOTBALL_TEAMS.find((t) => t.name === "Crystal Palace");
      if (besiktas && palace) {
        const kickoff = atHour(now, 16);
        fixtures.push({
          id: `fx-europa-league-${todayKey}-showcase`,
          sport: "football",
          leagueId: league.id,
          homeId: besiktas.id,
          awayId: palace.id,
          kickoff: kickoff.toISOString(),
          venue: besiktas.stadium,
          status: "scheduled",
        });
        chosen = chosen.filter((t) => t.id !== besiktas.id && t.id !== palace.id);
      }
    }

    const pairs = Math.min(count, Math.floor(chosen.length / 2));
    for (let i = 0; i < pairs; i++) {
      const home = chosen[i * 2];
      const away = chosen[i * 2 + 1];
      if (!home || !away) break;
      const hour = slots[(i + league.priority) % slots.length];
      fixtures.push({
        id: `fx-${league.id}-${todayKey}-${i}`,
        sport: "football",
        leagueId: league.id,
        homeId: home.id,
        awayId: away.id,
        kickoff: atHour(now, hour).toISOString(),
        venue: home.stadium,
        status: "scheduled",
      });
    }
  }

  return fixtures;
}

function buildNbaFixtures(now: Date): Fixture[] {
  const rand = rngFor("fixtures", dateKey(now), "nba");
  const teams = shuffle(NBA_TEAMS, rand);
  const fixtures: Fixture[] = [];
  const todayKey = dateKey(now);

  for (let i = 0; i < 10; i++) {
    const home = teams[i * 2];
    const away = teams[i * 2 + 1];
    if (!home || !away) break;
    const hour = [19.5, 20, 20.5, 21, 21.5, 22][i % 6];
    fixtures.push({
      id: `nbafx-${todayKey}-${i}`,
      sport: "basketball",
      leagueId: "nba",
      homeId: home.id,
      awayId: away.id,
      kickoff: atHour(now, hour).toISOString(),
      venue: home.arena,
      status: "scheduled",
    });
  }

  return fixtures;
}

const bundleCache = new Map<string, { at: number; bundle: FixtureBundle }>();

export function getFixtureBundle(now = new Date()): FixtureBundle {
  const key = dateKey(now);
  const cached = bundleCache.get(key);
  if (cached && now.getTime() - cached.at < 30_000) {
    return cached.bundle;
  }
  // Calendário determinístico do dia (sempre "scheduled" na origem):
  // o status ao vivo/encerrado deriva do relógio real em `fixtureStatus`.
  const fixtures = [...buildFootballFixtures(now), ...buildNbaFixtures(now)].sort(
    (a, b) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime(),
  );
  const bundle: FixtureBundle = { fixtures, generatedAt: now.getTime() };
  bundleCache.set(key, { at: now.getTime(), bundle });
  return bundle;
}

export function getFixtures(options: { sport?: Sport; leagueId?: string; now?: Date } = {}): Fixture[] {
  const now = options.now ?? new Date();
  const { fixtures } = getFixtureBundle(now);
  return fixtures
    .filter((f) => (!options.sport || f.sport === options.sport) && (!options.leagueId || f.leagueId === options.leagueId))
    .map((f) => fixtureStatus(f, now));
}

export function getFixtureById(id: string): Fixture | undefined {
  const now = new Date();
  for (const offset of [0, -1, -2]) {
    const day = spAddDays(now, offset);
    const { fixtures } = getFixtureBundle(day);
    const fixture = fixtures.find((f) => f.id === id);
    if (fixture) return fixtureStatus(fixture, now);
  }
  return undefined;
}

export function getLeagueFixtures(leagueId: string): Fixture[] {
  return getFixtures({ leagueId });
}

/** Resultados concluídos do dia anterior (painel "últimos jogos"). */
export function getRecentResults(sport: Sport, limit = 6, now = new Date()): RecentResult[] {
  const yesterday = spAddDays(now, -1);
  const { fixtures: dayFixtures } = getFixtureBundle(yesterday);

  // Avalia os jogos de ontem com um horário de referência que garante encerramento.
  const statusNow = spAtHour(now, Math.max(6, spHour(now)));

  const finished = dayFixtures
    .filter((fixture) => fixture.sport === sport)
    .map((fixture) => fixtureStatus(fixture, statusNow))
    .filter((fixture) => fixture.status === "finished")
    .sort((a, b) => {
      const priorityA = LEAGUE_MAP.get(a.leagueId)?.priority ?? 0;
      const priorityB = LEAGUE_MAP.get(b.leagueId)?.priority ?? 0;
      return priorityB - priorityA || new Date(b.kickoff).getTime() - new Date(a.kickoff).getTime();
    });

  const seen = new Set<string>();
  const picked: Fixture[] = [];
  for (const fixture of finished) {
    if (seen.has(fixture.leagueId)) continue;
    seen.add(fixture.leagueId);
    picked.push(fixture);
    if (picked.length >= limit) break;
  }
  for (const fixture of finished) {
    if (picked.length >= limit) break;
    if (!picked.includes(fixture)) picked.push(fixture);
  }

  return picked.map((fixture) => {
    const league = LEAGUE_MAP.get(fixture.leagueId);
    const isFootball = fixture.sport === "football";
    const home = isFootball ? TEAM_MAP.get(fixture.homeId) : NBA_TEAM_MAP.get(fixture.homeId);
    const away = isFootball ? TEAM_MAP.get(fixture.awayId) : NBA_TEAM_MAP.get(fixture.awayId);
    const fallbackCrest = league?.badge ?? NBA_LEAGUE_BADGE;
    return {
      fixture,
      leagueName: league?.name ?? "NBA",
      leagueShort: league?.shortName ?? "NBA",
      leagueBadge: league?.badge ?? NBA_LEAGUE_BADGE,
      home: { id: fixture.homeId, name: home?.name ?? fixture.homeId, abbr: home?.abbr ?? "—", crest: home?.crest ?? fallbackCrest },
      away: { id: fixture.awayId, name: away?.name ?? fixture.awayId, abbr: away?.abbr ?? "—", crest: away?.crest ?? fallbackCrest },
      homeScore: fixture.scoreHome ?? 0,
      awayScore: fixture.scoreAway ?? 0,
    };
  });
}

/* ——————————————————————— Classificações ——————————————————————— */

function seededForm(strength: number, rand: () => number): ("W" | "D" | "L")[] {
  return Array.from({ length: 5 }, () => {
    const roll = rand() * 100;
    const winChance = 22 + (strength - 60) * 0.9;
    if (roll < winChance) return "W";
    if (roll < winChance + 24) return "D";
    return "L";
  });
}

export function getStandings(leagueId: string): LeagueStanding[] {
  const teams = teamsByLeague(leagueId);
  if (teams.length === 0) return [];
  const rand = rngFor("standings", leagueId);
  const rows = teams.map((team) => {
    const strength = team.strength;
    const played = 12 + Math.floor(rand() * 6);
    const won = Math.max(0, Math.min(played, Math.round((strength - 42) / 2.6 + rand() * 2 - 1)));
    const drawn = Math.max(0, Math.min(played - won, Math.round(played * 0.22 + rand() * 2 - 1)));
    const lost = played - won - drawn;
    const goalsFor = Math.round(played * (0.8 + strength / 100) + rand() * 3);
    const goalsAgainst = Math.round(played * (1.9 - strength / 100) + rand() * 3);
    return {
      position: 0,
      teamId: team.id,
      teamName: team.name,
      abbr: team.abbr,
      crest: team.crest,
      played,
      won,
      drawn,
      lost,
      goalsFor,
      goalsAgainst,
      points: won * 3 + drawn,
      form: seededForm(strength, rand),
    };
  });
  rows.sort((a, b) => b.points - a.points || b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst));
  return rows.map((row, index) => ({ ...row, position: index + 1 }));
}

export function getNbaStandings(): NbaStanding[] {
  const rand = rngFor("standings", "nba");
  const rows = NBA_TEAMS.map((team) => {
    const wins = Math.max(4, Math.round(8 + (team.strength - 60) * 0.95 + rand() * 4));
    const losses = Math.max(2, Math.round(20 - (team.strength - 60) * 0.7 + rand() * 4));
    return {
      position: 0,
      teamId: team.id,
      teamName: team.name,
      abbr: team.abbr,
      crest: team.crest,
      wins,
      losses,
      pct: Math.round((wins / (wins + losses)) * 1000) / 1000,
      ppg: Math.round((team.offense + rand() * 2) * 10) / 10,
      rpg: Math.round((42 + (team.offense - 112) * 0.4 + rand() * 2) * 10) / 10,
      apg: Math.round((24 + (team.offense - 112) * 0.45 + rand() * 2) * 10) / 10,
      streak: `${rand() > 0.5 ? "V" : "D"}${1 + Math.floor(rand() * 5)}`,
    };
  });
  rows.sort((a, b) => b.pct - a.pct);
  return rows.map((row, index) => ({ ...row, position: index + 1 }));
}

export function leagueTeamCount(leagueId: string): number {
  return teamsByLeague(leagueId).length;
}

export function teamName(id: string): string {
  return FOOTBALL_TEAMS.find((t) => t.id === id)?.name ?? id;
}

export function nbaTeamName(id: string): string {
  return getNbaTeam(id).name;
}

/* ——————————————————————— Utilidades ——————————————————————— */

export function kickoffLabel(iso: string): string {
  return spDateTimeLabel(new Date(iso));
}

export function sampleDateLabel(iso: string): string {
  return spDateLabel(new Date(iso));
}

export function timeUntil(iso: string, now = new Date()): string {
  const diff = new Date(iso).getTime() - now.getTime();
  if (diff <= 0) return "em andamento";
  const minutes = Math.round(diff / MIN);
  if (minutes < 60) return `em ${minutes}min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `em ${hours}h`;
  return `em ${Math.round(hours / 24)}d`;
}

export { DAY, HOUR, MIN };
