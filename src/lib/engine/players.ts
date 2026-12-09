import type { AnalysisCard, Fixture, FootballTeam, NbaPlayer, RealGame, RosterPlayer, StatSample } from "../types";
import { getFootballSquad, getNbaSquad, getRosterPlayer } from "../data/players";
import { NBA_PLAYER_MAP, getNbaTeam, playerBase } from "../data/nba";
import { LEAGUE_MAP } from "../data/leagues";
import { TEAM_MAP, cupPool, teamsByLeague } from "../data/football-teams";
import { getMetric, getMetrics, formatLine } from "../metrics";
import { computeAnalytics, matchupFromIndex, sideForMetric } from "./analytics";
import { getFixtures } from "./fixtures";
import { footballPlayerH2H, footballPlayerSamples, playerCrest, playerGroupLabel } from "./player-samples";
import { nbaGameLogs, nbaSamplesFromLogs } from "./samples";
import { rngFor } from "./rng";
import { buildNbaPlayerCard } from "./index";
import { spAddDays, spAtHour, spDateKey } from "../time";

const DAY = 86_400_000;
const MIN = 60_000;

const playerCardCache = new Map<string, AnalysisCard>();

function dayKey(now: Date): string {
  return spDateKey(now);
}

function makeId(...parts: string[]): string {
  return parts.join("~");
}

function initials(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

function syntheticFixture(team: FootballTeam, opponent: FootballTeam, now: Date) {
  const kickoff = spAtHour(now, 16);
  return {
    id: `player-ctx-${team.id}-${opponent.id}`,
    sport: "football" as const,
    leagueId: team.leagueId,
    homeId: team.id,
    awayId: opponent.id,
    kickoff: kickoff.toISOString(),
    venue: team.stadium,
    status: "scheduled" as const,
  };
}

function fixtureForTeam(team: FootballTeam, now: Date, fixtures?: Fixture[]) {
  const today = fixtures ?? getFixtures({ sport: "football", now });
  const found = today.find((fixture) => fixture.homeId === team.id || fixture.awayId === team.id);
  if (found) return found;

  const yesterday = spAddDays(now, -1);
  const pastSource = fixtures ?? getFixtures({ sport: "football", now: yesterday });
  const past = pastSource.find(
    (fixture) => (fixture.homeId === team.id || fixture.awayId === team.id) && fixture.status === "finished",
  );
  if (past) return past;

  const league = LEAGUE_MAP.get(team.leagueId);
  const pool = league?.type === "cup" ? cupPool(team.leagueId) : teamsByLeague(team.leagueId);
  const opponent = pool.find((candidate) => candidate.id !== team.id) ?? pool[0];
  return syntheticFixture(team, opponent, now);
}

function matchupIndexForPlayer(team: FootballTeam, opponent: FootballTeam, metricKey: string, group: string): number {
  if (metricKey === "pSaves") {
    return Math.round(52 + ((opponent.attack - 75) * 0.5) + ((team.defense - 75) * 0.3));
  }
  if (metricKey === "pTackles" || metricKey === "pCards") {
    return Math.round(54 + ((opponent.attack - 75) * 0.4) + ((team.defense - 75) * 0.25));
  }
  const attackBias = group === "GK" ? -8 : group === "DEF" ? -4 : group === "MID" ? 0 : 6;
  return Math.round(58 + ((100 - opponent.defense) - 30) * 0.9 + (team.attack - 75) * 0.25 + attackBias);
}

export function buildFootballPlayerCard(
  playerId: string,
  metricKey: string,
  options: { line?: number; now?: Date; fixtures?: Fixture[]; games?: RealGame[] } = {},
): AnalysisCard | null {
  const now = options.now ?? new Date();
  const cacheKey = `${playerId}|${metricKey}|${options.line ?? ""}|${dayKey(now)}|${options.games ? "real" : "mock"}`;
  const cached = playerCardCache.get(cacheKey);
  if (cached) return cached;

  const player = getRosterPlayer(playerId);
  if (!player || player.sport !== "football") return null;
  const team = TEAM_MAP.get(player.teamId);
  if (!team) return null;
  const league = LEAGUE_MAP.get(team.leagueId);
  if (!league) return null;
  const metric = getMetric(metricKey as never);
  if (metric.scope !== "player" || metric.sport !== "football") return null;

  const fixture = fixtureForTeam(team, now, options.fixtures);
  const opponent = TEAM_MAP.get(fixture.homeId === team.id ? fixture.awayId : fixture.homeId) ?? team;
  const leaguePool = league.type === "cup" ? cupPool(league.id) : teamsByLeague(league.id);
  const pool = leaguePool.length > 1 ? leaguePool : teamsByLeague(team.leagueId);

  const rand = rngFor("fbp-samples", player.id, opponent.id, metricKey, dayKey(now));
  const samples = footballPlayerSamples(player, team, pool, metric.key as never, rand, now, 20, options.games);
  const h2h = footballPlayerH2H(player, team, opponent, metric.key as never, rngFor("fbp-h2h", player.id, opponent.id, metricKey), now);

  const avg = samples.reduce((sum, sample) => sum + sample.value, 0) / Math.max(1, samples.length);
  const line = options.line ?? Math.max(0.5, Math.floor(avg) + 0.5);
  const group = playerGroupLabel(player);
  const analytics = computeAnalytics({
    samples,
    h2hSamples: h2h,
    line,
    metric,
    matchupIndex: matchupIndexForPlayer(team, opponent, metricKey, group),
  });

  const card: AnalysisCard = {
    id: makeId("fbp", player.id, metric.key, fixture.id),
    sport: "football",
    scope: "player",
    entityId: player.id,
    entityName: player.name,
    entityShort: player.name.split(" ").slice(-1)[0] ?? player.name,
    entityCrest: playerCrest(player, team.crest),
    entityMeta: `${team.abbr} · ${player.position} · ${player.number ? `#${player.number}` : "sem nº"}`,
    opponentId: opponent.id,
    opponentName: opponent.name,
    opponentShort: opponent.shortName,
    opponentCrest: opponent.crest,
    home: fixture.homeId === team.id,
    fixtureId: fixture.id,
    kickoff: fixture.kickoff,
    leagueId: league.id,
    leagueName: league.name,
    leagueShort: league.shortName,
    leagueBadge: league.badge,
    phase: league.phase,
    metric,
    line,
    samples,
    h2hSamples: h2h,
    ...analytics,
    tags: [team.abbr, player.position, `${analytics.windows[3]?.hits ?? 0}/${analytics.windows[3]?.total ?? 0} L10`],
    updatedAt: new Date().toISOString(),
  };

  playerCardCache.set(cacheKey, card);
  return card;
}

function nbaRosterPlayerEntity(player: RosterPlayer): NbaPlayer {
  const team = getNbaTeam(player.teamId);
  const position = player.position || "G";
  const usage = position.includes("C") ? 19.5 : position.includes("F") ? 22 : 24.5;
  return {
    id: player.id,
    teamId: player.teamId,
    name: player.name,
    firstName: player.name.split(" ")[0],
    lastName: player.name.split(" ").slice(1).join(" ") || player.name,
    position,
    number: player.number ?? "—",
    height: player.height ?? "—",
    age: player.age ?? 0,
    usage,
    crest: {
      kind: "player",
      initials: initials(player.name),
      primary: team.crest.primary,
      secondary: team.crest.secondary,
      pattern: "ring",
      number: player.number ?? undefined,
      logoUrl: player.photoUrl ?? undefined,
    },
  };
}

export function buildNbaRosterCard(playerId: string, metricKey: string, options: { line?: number; now?: Date; fixtures?: Fixture[]; games?: RealGame[] } = {}): AnalysisCard | null {
  const now = options.now ?? new Date();
  const roster = getRosterPlayer(playerId);
  if (!roster || roster.sport !== "basketball") return null;
  if (roster.curatedId && NBA_PLAYER_MAP.has(roster.curatedId)) {
    return buildNbaPlayerCard(roster.curatedId, metricKey as never, { line: options.line, now, games: options.games });
  }
  const cacheKey = `${playerId}|${metricKey}|${options.line ?? ""}|${dayKey(now)}|${options.games ? "real" : "mock"}`;
  const cached = playerCardCache.get(cacheKey);
  if (cached) return cached;

  const team = getNbaTeam(roster.teamId);
  const metric = getMetric(metricKey as never);
  if (metric.scope !== "player" || metric.sport !== "basketball") return null;
  const fixtures = options.fixtures ?? getFixtures({ sport: "basketball", now });
  const fixture = fixtures.find((entry) => entry.homeId === team.id || entry.awayId === team.id);
  const opponent = fixture ? getNbaTeam(fixture.homeId === team.id ? fixture.awayId : fixture.homeId) : getNbaTeam("nba-bos");
  const synthetic = nbaRosterPlayerEntity(roster);
  const logs = nbaGameLogs(synthetic, opponent, rngFor("nbp-logs", roster.id, opponent.id, dayKey(now)), { count: 20, now, games: options.games });
  const samples = nbaSamplesFromLogs(logs, metric.key as never);
  const h2hLogs = nbaGameLogs(synthetic, opponent, rngFor("nbp-h2h", roster.id, opponent.id), { count: 4, now });
  const h2h = nbaSamplesFromLogs(h2hLogs, metric.key as never).map((sample, index) => ({
    ...sample,
    date: new Date(now.getTime() - (170 + index * 90) * DAY).toISOString(),
  }));

  const avg = samples.reduce((sum, sample) => sum + sample.value, 0) / Math.max(1, samples.length);
  const line = options.line ?? Math.max(0.5, Math.floor(avg) + 0.5);
  const defenseRank = [...Array(30).keys()].length;
  const analytics = computeAnalytics({
    samples,
    h2hSamples: h2h,
    line,
    metric,
    matchupIndex: 62 + Math.round((opponent.defense - 112) * 1.8),
  });

  const base = playerBase(synthetic);
  const card: AnalysisCard = {
    id: makeId("nbr", roster.id, metric.key, fixture?.id ?? `nba-match-${opponent.abbr.toLowerCase()}`),
    sport: "basketball",
    scope: "player",
    entityId: roster.id,
    entityName: roster.name,
    entityShort: roster.name.split(" ").slice(-1)[0] ?? roster.name,
    entityCrest: synthetic.crest,
    entityMeta: `${team.abbr} · ${roster.position} · ${roster.number ? `#${roster.number}` : ""}`,
    opponentId: opponent.id,
    opponentName: opponent.name,
    opponentShort: opponent.shortName,
    opponentCrest: opponent.crest,
    home: fixture ? fixture.homeId === team.id : true,
    fixtureId: fixture?.id ?? `nba-match-${opponent.abbr.toLowerCase()}`,
    kickoff: fixture?.kickoff ?? new Date(now.getTime() + 3 * 3_600_000).toISOString(),
    leagueId: "nba",
    leagueName: "NBA",
    leagueShort: "NBA",
    leagueBadge: { kind: "league", initials: "NBA", primary: "#1D428A", secondary: "#C8102E", pattern: "ring" },
    phase: "Temporada Regular",
    metric,
    line,
    samples,
    h2hSamples: h2h,
    ...analytics,
    tags: [`${base.pts} PTS méd`, team.abbr, `${analytics.windows[3]?.hits ?? 0}/${analytics.windows[3]?.total ?? 0} L10`],
    updatedAt: new Date().toISOString(),
  };
  void defenseRank;
  playerCardCache.set(cacheKey, card);
  return card;
}

const FOOTBALL_METRICS_BY_GROUP: Record<string, string[]> = {
  GK: ["pSaves", "pPasses", "pCards", "pFouls", "pAssists"],
  DEF: ["pTackles", "pPasses", "pFouls", "pCards", "pShots", "pAssists"],
  MID: ["pPasses", "pShots", "pAssists", "pGoals", "pTackles", "pCards"],
  FWD: ["pShots", "pShotsOnTarget", "pGoals", "pAssists", "pGa", "pFouls"],
};

export interface PlayerProfile {
  id: string;
  sport: "football" | "basketball";
  name: string;
  photoUrl?: string;
  position: string;
  number?: string | null;
  age?: number | null;
  height?: string | null;
  nationality?: string | null;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  teamCrest: import("../types").Crest;
  leagueId: string;
  leagueName: string;
  cards: AnalysisCard[];
}

export interface PlayerProfileOptions {
  fixtures?: Fixture[];
  games?: RealGame[];
}

export function getPlayerProfile(playerId: string, limit = 6, options: PlayerProfileOptions = {}): PlayerProfile | null {
  const roster = getRosterPlayer(playerId);
  if (roster) {
    if (roster.sport === "football") {
      const team = TEAM_MAP.get(roster.teamId);
      const league = team ? LEAGUE_MAP.get(team.leagueId) : undefined;
      if (!team || !league) return null;
      const group = playerGroupLabel(roster);
      const keys = FOOTBALL_METRICS_BY_GROUP[group] ?? FOOTBALL_METRICS_BY_GROUP.MID;
      const cards = keys
        .slice(0, limit)
        .map((key) => buildFootballPlayerCard(roster.id, key, { fixtures: options.fixtures, games: options.games }))
        .filter((card): card is AnalysisCard => Boolean(card));
      return {
        id: roster.id,
        sport: "football",
        name: roster.name,
        photoUrl: roster.photoUrl ?? undefined,
        position: roster.position,
        number: roster.number,
        age: roster.age,
        height: roster.height,
        nationality: roster.nationality,
        teamId: team.id,
        teamName: team.name,
        teamAbbr: team.abbr,
        teamCrest: team.crest,
        leagueId: league.id,
        leagueName: league.name,
        cards,
      };
    }

    const team = getNbaTeam(roster.teamId);
    const metrics = ["pts", "pra", "reb", "ast", "tpm", "pa"];
    const cards = metrics
      .slice(0, limit)
      .map((key) => buildNbaRosterCard(roster.id, key, { fixtures: options.fixtures, games: options.games }))
      .filter((card): card is AnalysisCard => Boolean(card));
    return {
      id: roster.id,
      sport: "basketball",
      name: roster.name,
      photoUrl: roster.photoUrl ?? undefined,
      position: roster.position,
      number: roster.number,
      age: roster.age,
      height: roster.height,
      nationality: roster.nationality,
      teamId: team.id,
      teamName: team.name,
      teamAbbr: team.abbr,
      teamCrest: team.crest,
      leagueId: "nba",
      leagueName: "NBA",
      cards,
    };
  }

  const curated = NBA_PLAYER_MAP.get(playerId);
  if (!curated) return null;
  const team = getNbaTeam(curated.teamId);
  const metrics = ["pts", "pra", "reb", "ast", "tpm", "pa"];
  const cards = metrics
    .slice(0, limit)
    .map((key) => buildNbaPlayerCard(curated.id, key as never))
    .filter((card): card is AnalysisCard => Boolean(card));
  return {
    id: curated.id,
    sport: "basketball",
    name: curated.name,
    photoUrl: curated.crest.logoUrl,
    position: curated.position,
    number: curated.number,
    age: curated.age,
    height: curated.height,
    nationality: undefined,
    teamId: team.id,
    teamName: team.name,
    teamAbbr: team.abbr,
    teamCrest: team.crest,
    leagueId: "nba",
    leagueName: "NBA",
    cards,
  };
}

export function playersByTeam(teamId: string): RosterPlayer[] {
  if (teamId.startsWith("nba-")) return getNbaSquad(teamId);
  return getFootballSquad(teamId);
}
