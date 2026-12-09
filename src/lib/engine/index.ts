import type {
  AnalysisCard,
  BestBet,
  Fixture,
  FootballMetricKey,
  FootballTeam,
  MatchupAssessment,
  MetricKey,
  NbaPlayer,
  NbaTeam,
  RealGame,
  RosterPlayer,
  Sport,
  StatSample,
  TeamProfile,
  WindowStat,
} from "../types";
import { LEAGUE_MAP, LEAGUES } from "../data/leagues";
import { buildCrest } from "../data/football-teams";
import { FOOTBALL_TEAMS, TEAM_MAP, cupPool, teamsByLeague } from "../data/football-teams";
import { NBA_LEAGUE_BADGE, NBA_PLAYERS, NBA_TEAM_MAP, NBA_TEAMS, getNbaPlayer, getNbaTeam, playerBase } from "../data/nba";
import { getSquad, getRosterPlayer } from "../data/players";
import teamLogos from "../data/team-logos.json";
import { getMetric, getMetrics } from "../metrics";
import { clamp, round, rngFor, slug } from "./rng";
import {
  computeAnalytics,
  matchupFromIndex,
  probability,
  sideForMetric,
  type Side,
} from "./analytics";
import {
  footballH2H,
  footballSamples,
  nbaGameLogs,
  nbaSamplesFromLogs,
  nbaTeamSamples,
  type NbaGameLine,
} from "./samples";
import { getFixtureById, getFixtures, getNbaStandings, getStandings, kickoffLabel } from "./fixtures";
import { spAddDays, spAtHour, spDateKey, spHour } from "../time";

const MIN = 60_000;

const EXTERNAL_LOGOS = (teamLogos as { external?: Record<string, string> }).external ?? {};

/* —————————————————————— Caches —————————————————————— */

const footballSampleCache = new Map<string, StatSample[]>();
const footballH2HCache = new Map<string, StatSample[]>();
const nbaLogCache = new Map<string, NbaGameLine[]>();
const cardCache = new Map<string, AnalysisCard>();

function dayKey(now: Date): string {
  return spDateKey(now);
}

export function makeCardId(kind: "fb" | "nbp" | "nbt", ...parts: string[]): string {
  return [kind, ...parts].join("~");
}

export { cardHref } from "../links";
/* —————————————————————— Matchup —————————————————————— */

export function footballMatchupIndex(team: FootballTeam, opponent: FootballTeam, metric: MetricKey): number {
  const metricDef = getMetric(metric);
  if (metricDef.higherIsBetter) {
    const oppWeakness = 100 - opponent.defense;
    return clamp(Math.round(60 + (oppWeakness - 30) * 1.1 + (team.attack - 78) * 0.5), 8, 97);
  }
  const discipline = Math.max(35, 100 - (100 - opponent.defense) * 0.6);
  return clamp(Math.round(52 + (discipline - 55) * 0.7 + (opponent.attack - 72) * 0.45), 8, 95);
}

export function nbaMatchupIndex(player: NbaPlayer, opponent: NbaTeam): number {
  const defenseRank = NBA_TEAMS.slice()
    .sort((a, b) => b.defense - a.defense)
    .findIndex((t) => t.id === opponent.id);
  return clamp(Math.round(68 + (opponent.defense - 112) * 1.9 + (player.usage - 26) * 1.35 - defenseRank * 0.25), 10, 96);
}

export function defenseRankOf(teamId: string): number {
  const sorted = NBA_TEAMS.slice().sort((a, b) => a.defense - b.defense);
  return sorted.findIndex((t) => t.id === teamId) + 1;
}

/* —————————————————————— Linha padrão —————————————————————— */

export function defaultLineFor(_metric: MetricKey, projection: number): number {
  return round(Math.max(0.5, Math.floor(projection) + 0.5), 1);
}

/* —————————————————————— Futebol: construção de card —————————————————————— */

export interface FootballCardOptions {
  fixture: Fixture;
  metric: MetricKey;
  side?: "home" | "away";
  line?: number;
  now?: Date;
  withLive?: boolean;
  /** Jogos reais do histórico do time (quando disponíveis). */
  games?: RealGame[];
}

/** Times vindos de uma súmula/scoreboard ESPN que ainda não existem no
 * catálogo local (ex.: clubes menores da Champions). Mantém o jogo visível e
 * permite usar a estatística real primed; não inventa o valor da métrica. */
function footballTeamForFixture(fixture: Fixture, teamId: string): FootballTeam | undefined {
  const local = TEAM_MAP.get(teamId);
  if (local) return local;
  const isHome = fixture.homeId === teamId;
  const name = isHome ? fixture.homeName : fixture.awayName;
  const abbr = isHome ? fixture.homeAbbr : fixture.awayAbbr;
  const logo = isHome ? fixture.homeLogo : fixture.awayLogo;
  if (!name) return undefined;
  return {
    id: teamId,
    leagueId: fixture.leagueId,
    name,
    shortName: name,
    abbr: abbr ?? name.slice(0, 3).toUpperCase(),
    city: "",
    country: "",
    stadium: fixture.venue,
    crest: { ...buildCrest(abbr ?? name.slice(0, 3), "#1F2937", "#6B7280", teamId), logoUrl: logo },
    strength: 70,
    attack: 70,
    defense: 70,
  };
}

export function buildFootballCard(options: FootballCardOptions): AnalysisCard {
  const now = options.now ?? new Date();
  const fixture = options.fixture;
  const team = footballTeamForFixture(fixture, options.side === "away" ? fixture.awayId : fixture.homeId);
  const opponent = footballTeamForFixture(fixture, options.side === "away" ? fixture.homeId : fixture.awayId);
  if (!team || !opponent) throw new Error(`Times inválidos no fixture ${fixture.id}`);
  const league = LEAGUE_MAP.get(fixture.leagueId);
  if (!league) throw new Error(`Liga inválida ${fixture.leagueId}`);
  const metric = getMetric(options.metric);
  const metricKey = metric.key as FootballMetricKey;

  const sampleKey = `${dayKey(now)}|${team.id}|${opponent.id}|${metricKey}|${options.games?.length ? "real" : "mock"}`;
  let samples = footballSampleCache.get(sampleKey);
  if (!samples) {
    const rand = rngFor("fb-samples", team.id, opponent.id, metricKey, dayKey(now));
    const pool = league.type === "cup" ? cupPool(league.id) : teamsByLeague(league.id);
    samples = footballSamples(team, opponent, metricKey, rand, { count: 20, now, pool, games: options.games });
    footballSampleCache.set(sampleKey, samples);
  }

  const h2hKey = `${team.id}|${opponent.id}|${metricKey}`;
  let h2h = footballH2HCache.get(h2hKey);
  if (!h2h) {
    const rand = rngFor("fb-h2h", team.id, opponent.id, metricKey);
    h2h = footballH2H(team, opponent, metricKey, rand, now);
    footballH2HCache.set(h2hKey, h2h);
  }

  const avg = samples.reduce((a, s) => a + s.value, 0) / Math.max(1, samples.length);
  const line = options.line ?? defaultLineFor(metricKey, avg);
  const final = computeAnalytics({
    samples,
    h2hSamples: h2h,
    line,
    metric,
    matchupIndex: footballMatchupIndex(team, opponent, metricKey),
  });

  const card: AnalysisCard = {
    id: makeCardId("fb", fixture.id, options.side === "away" ? "away" : "home", metricKey),
    sport: "football",
    scope: "team",
    entityId: team.id,
    entityName: team.name,
    entityShort: team.shortName,
    entityCrest: team.crest,
    entityMeta: "TIME",
    opponentId: opponent.id,
    opponentName: opponent.name,
    opponentShort: opponent.shortName,
    opponentCrest: opponent.crest,
    home: options.side !== "away",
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
    ...final,
    tags: [
      league.shortName,
      metric.label,
      `${final.windows.find((w) => w.key === "l10")?.hits ?? 0}/${final.windows.find((w) => w.key === "l10")?.total ?? 0} L10`,
    ],
    updatedAt: new Date().toISOString(),
  };

  return options.withLive === false ? card : attachFootballLive(card, fixture, now);
}

function attachFootballLive(card: AnalysisCard, fixture: Fixture, now: Date): AnalysisCard {
  const status = getFixtureById(fixture.id);
  if (!status || status.status !== "live") return card;
  const elapsed = (now.getTime() - new Date(fixture.kickoff).getTime()) / MIN;
  const minute = Math.max(1, Math.min(90, Math.round((elapsed / 100) * 90)));
  const progress = clamp(elapsed / 100, 0, 1);
  const jitter = Math.sin(now.getTime() / 45_000 + card.id.length) * card.projection * 0.06;
  const current = Math.max(0, round(card.projection * progress + jitter, 0));
  return {
    ...card,
    live: {
      current,
      minute,
      period: `${minute}'`,
      progress: round(progress * 100, 0),
      statusText: `${minute}' · ao vivo`,
    },
  };
}

/* —————————————————————— Card em destaque (vitrine) —————————————————————— */

export const FEATURED_FOOTBALL_ID = "destaque-besiktas-crystal-palace";

const FEATURED_ROWS: { name: string; offset: number; value: number; home: boolean }[] = [
  { name: "Fenerbahçe", offset: 178, value: 13, home: true },
  { name: "Galatasaray", offset: 170, value: 12, home: false },
  { name: "Samsunspor", offset: 160, value: 18, home: true },
  { name: "Antalyaspor", offset: 152, value: 16, home: false },
  { name: "Konyaspor", offset: 144, value: 17, home: true },
  { name: "Rizespor", offset: 132, value: 17, home: false },
  { name: "Başakşehir", offset: 124, value: 16, home: true },
  { name: "Göztepe", offset: 116, value: 14, home: false },
  { name: "Alanyaspor", offset: 108, value: 18, home: true },
  { name: "Kasımpaşa", offset: 100, value: 19, home: false },
  { name: "Fatih Karagümrük", offset: 91, value: 20, home: true },
  { name: "Trabzonspor", offset: 78, value: 21, home: false },
  { name: "Midtjylland", offset: 70, value: 28, home: true },
  { name: "Hradec Králové", offset: 64, value: 24, home: false },
  { name: "Eyüpspor", offset: 58, value: 19, home: true },
  { name: "Kauno Žalgiris", offset: 52, value: 21, home: false },
  { name: "Coruña", offset: 15, value: 18, home: true },
  { name: "Erzurumspor", offset: 9, value: 21, home: false },
  { name: "Olympiacos", offset: 4, value: 18, home: true },
  { name: "Kocaelispor", offset: 1, value: 16, home: false },
];

function opponentFromName(name: string) {
  const team = FOOTBALL_TEAMS.find((t) => t.name.toLowerCase().includes(name.toLowerCase().slice(0, 6)));
  if (team) return team;
  return null;
}

export function getFeaturedFootballCard(lineOverride?: number): AnalysisCard {
  const now = new Date();
  const besiktas = FOOTBALL_TEAMS.find((t) => t.name === "Beşiktaş")!;
  const palace = FOOTBALL_TEAMS.find((t) => t.name === "Crystal Palace")!;
  const league = LEAGUE_MAP.get("europa-league")!;
  const metric = getMetric("totalShots");

  let kickoffBase = spAtHour(now, 16);
  if (spHour(now) >= 15) kickoffBase = spAddDays(kickoffBase, 1);

  const showcase = getFixtures({ sport: "football", now }).find(
    (fixture) => fixture.leagueId === "europa-league" && fixture.homeId === besiktas.id && fixture.awayId === palace.id,
  );
  const kickoff = showcase ? new Date(showcase.kickoff) : kickoffBase;

  const samples: StatSample[] = FEATURED_ROWS.map((row, index) => {
    const real = opponentFromName(row.name);
    const date = new Date(kickoff.getTime() - row.offset * 86_400_000);
    const slot = [
      [16, 0],
      [18, 45],
      [21, 0],
    ][index % 3];
    const scheduled = spAtHour(date, slot[0] + slot[1] / 60);
    return {
      date: scheduled.toISOString(),
      opponentId: real?.id ?? `ext-${slug(row.name)}`,
      opponentName: row.name,
      opponentAbbr: row.name.slice(0, 3).toUpperCase(),
      opponentCrest:
        real?.crest ?? {
          ...buildCrest(row.name.slice(0, 2).toUpperCase(), "#1F6FEB", "#0B0E12", row.name),
          logoUrl: EXTERNAL_LOGOS[`ext-${slug(row.name)}`],
        },
      home: row.home,
      value: row.value,
      result: "—",
    };
  });

  const line = lineOverride ?? 14.5;
  const base = computeAnalytics({
    samples,
    h2hSamples: [],
    line,
    metric,
    matchupIndex: 68,
  });

  const windows: WindowStat[] = base.windows.map((w) =>
    w.key === "temp" ? { ...w, hits: 24, total: 24, pct: 100 } : w.key === "h2h" ? { ...w, pct: null, hits: 0, total: 0 } : w,
  );

  return {
    id: FEATURED_FOOTBALL_ID,
    sport: "football",
    scope: "team",
    entityId: besiktas.id,
    entityName: "Besiktas",
    entityShort: "Besiktas",
    entityCrest: besiktas.crest,
    entityMeta: "TIME",
    opponentId: palace.id,
    opponentName: "Crystal Palace",
    opponentShort: "Crystal Palace",
    opponentCrest: palace.crest,
    home: true,
    fixtureId: showcase?.id ?? `fx-europa-league-${dayKey(now)}-showcase`,
    kickoff: kickoff.toISOString(),
    leagueId: league.id,
    leagueName: league.name,
    leagueShort: league.shortName,
    leagueBadge: league.badge,
    phase: league.phase,
    metric,
    line,
    samples,
    h2hSamples: [],
    windows,
    projection: 16.8,
    chance: 68,
    score: 86,
    hitRate: 100,
    hits: 10,
    total: 10,
    trend: 0.05,
    matchup: { ...matchupFromIndex(68), grade: "B", label: "favorável", index: 68 } as MatchupAssessment,
    tags: ["Europa League", "Chutes", "L10 10/10"],
    updatedAt: new Date().toISOString(),
    pinned: { projection: 16.8, chance: 68, score: 86 },
  };
}

/* —————————————————————— NBA —————————————————————— */

function nbaOpponentFor(teamId: string, fixtures: Fixture[], seed: string): { opponent: NbaTeam; fixture?: Fixture; home: boolean } {
  const fixture = fixtures.find((f) => f.homeId === teamId || f.awayId === teamId);
  if (fixture) {
    const isHome = fixture.homeId === teamId;
    const opponent = getNbaTeam(isHome ? fixture.awayId : fixture.homeId);
    return { opponent, fixture, home: isHome };
  }
  const rand = rngFor("nba-opp", teamId, seed);
  const candidates = NBA_TEAMS.filter((t) => t.id !== teamId);
  const opponent = candidates[Math.floor(rand() * candidates.length)];
  return { opponent, home: rand() > 0.5 };
}

export function buildNbaPlayerCard(playerId: string, metricKey: MetricKey, options: { line?: number; now?: Date; fixtureId?: string; games?: RealGame[]; logs?: NbaGameLine[] } = {}): AnalysisCard {
  const now = options.now ?? new Date();
  const player = getNbaPlayer(playerId);
  const team = getNbaTeam(player.teamId);
  const fixtures = getFixtures({ sport: "basketball", now });
  let fixture = options.fixtureId ? fixtures.find((f) => f.id === options.fixtureId) : fixtures.find((f) => f.homeId === team.id || f.awayId === team.id);
  const opponent = fixture
    ? getNbaTeam(fixture.homeId === team.id ? fixture.awayId : fixture.homeId)
    : nbaOpponentFor(team.id, fixtures, dayKey(now)).opponent;
  const home = fixture ? fixture.homeId === team.id : true;

  const logKey = `${dayKey(now)}|${player.id}|${opponent.id}|${options.games?.length ? "real" : "mock"}|${options.logs ? "bdl" : "gen"}`;
  let logs = options.logs ?? nbaLogCache.get(logKey);
  if (!logs) {
    logs = nbaGameLogs(player, opponent, rngFor("nba-logs", player.id, opponent.id, dayKey(now)), { count: 20, now, games: options.games });
    nbaLogCache.set(logKey, logs);
  }
  const samples = nbaSamplesFromLogs(logs, metricKey);
  const h2hLogs = nbaGameLogs(player, opponent, rngFor("nba-h2h", player.id, opponent.id), { count: 4, now });
  const h2hSamples: StatSample[] = nbaSamplesFromLogs(h2hLogs, metricKey).map((sample, index) => {
    const slot = [
      [19, 30],
      [20, 30],
      [21, 0],
    ][index % 3];
    const date = spAtHour(new Date(now.getTime() - (180 + index * 95) * 86_400_000), slot[0] + slot[1] / 60);
    return { ...sample, date: date.toISOString() };
  });

  const metric = getMetric(metricKey);
  const avg = samples.reduce((a, s) => a + s.value, 0) / samples.length;
  const line = options.line ?? defaultLineFor(metricKey, avg);
  const analytics = computeAnalytics({
    samples,
    h2hSamples,
    line,
    metric,
    matchupIndex: nbaMatchupIndex(player, opponent),
  });

  const base = playerBase(player);
  const card: AnalysisCard = {
    id: makeCardId("nbp", player.id, metricKey, fixture?.id ?? `nba-match-${opponent.abbr.toLowerCase()}`),
    sport: "basketball",
    scope: "player",
    entityId: player.id,
    entityName: player.name,
    entityShort: player.lastName,
    entityCrest: player.crest,
    entityMeta: `${team.abbr} · ${player.position} · #${player.number}`,
    opponentId: opponent.id,
    opponentName: opponent.name,
    opponentShort: opponent.shortName,
    opponentCrest: opponent.crest,
    home,
    fixtureId: fixture?.id ?? `nba-match-${opponent.abbr.toLowerCase()}`,
    kickoff: fixture?.kickoff ?? new Date(now.getTime() + 3 * 3_600_000).toISOString(),
    leagueId: "nba",
    leagueName: "NBA",
    leagueShort: "NBA",
    leagueBadge: NBA_LEAGUE_BADGE,
    phase: "Temporada Regular",
    metric,
    line,
    samples,
    h2hSamples,
    ...analytics,
    tags: [`${base.pts} PTS méd`, `${team.abbr}`, `${analytics.windows[3].hits}/${analytics.windows[3].total} L10`],
    updatedAt: new Date().toISOString(),
  };

  return attachNbaLive(card, fixture, now);
}

function attachNbaLive(card: AnalysisCard, fixture: Fixture | undefined, now: Date): AnalysisCard {
  if (!fixture) return card;
  const status = getFixtureById(fixture.id);
  if (!status || status.status !== "live") return card;
  const elapsed = (now.getTime() - new Date(fixture.kickoff).getTime()) / MIN;
  const progress = clamp(elapsed / 150, 0, 1);
  const minute = Math.round(progress * 48);
  const current = Math.max(0, round(card.projection * progress + Math.sin(now.getTime() / 40_000) * card.projection * 0.05, 0));
  const quarter = Math.min(4, Math.floor(minute / 12) + 1);  return {
    ...card,
    live: {
      current,
      minute,
      period: `${quarter}ºQ`,
      progress: round(progress * 100, 0),
      statusText: `${quarter}ºQ · ao vivo`,
    },
  };
}

export function buildNbaTeamCard(teamId: string, metricKey: MetricKey, options: { line?: number; now?: Date; games?: RealGame[] } = {}): AnalysisCard {
  const now = options.now ?? new Date();
  const team = getNbaTeam(teamId);
  const fixtures = getFixtures({ sport: "basketball", now });
  const fixture = fixtures.find((f) => f.homeId === team.id || f.awayId === team.id);
  const opponent = fixture
    ? getNbaTeam(fixture.homeId === team.id ? fixture.awayId : fixture.homeId)
    : nbaOpponentFor(team.id, fixtures, "team").opponent;
  const home = fixture ? fixture.homeId === team.id : true;
  const samples = nbaTeamSamples(team, opponent, metricKey, rngFor("nba-team", team.id, opponent.id, metricKey, dayKey(now)), { count: 20, now, games: options.games });
  const metric = getMetric(metricKey);
  const avg = samples.reduce((a, s) => a + s.value, 0) / samples.length;
  const line = options.line ?? defaultLineFor(metricKey, avg);
  const analytics = computeAnalytics({
    samples,
    h2hSamples: [],
    line,
    metric,
    matchupIndex: clamp(Math.round(55 + (opponent.defense - 112) * 1.4), 20, 92),
  });

  return {
    ...analytics,
    id: makeCardId("nbt", team.id, metricKey, fixture?.id ?? "nba-team"),
    sport: "basketball",
    scope: "team",
    entityId: team.id,
    entityName: team.name,
    entityShort: team.shortName,
    entityCrest: team.crest,
    entityMeta: `${team.conference} · ${team.division}`,
    opponentId: opponent.id,
    opponentName: opponent.name,
    opponentShort: opponent.shortName,
    opponentCrest: opponent.crest,
    home,
    fixtureId: fixture?.id ?? "nba-team",
    kickoff: fixture?.kickoff ?? new Date(now.getTime() + 4 * 3_600_000).toISOString(),
    leagueId: "nba",
    leagueName: "NBA",
    leagueShort: "NBA",
    leagueBadge: NBA_LEAGUE_BADGE,
    phase: "Temporada Regular",
    metric,
    line,
    samples,
    h2hSamples: [],
    tags: [`${team.abbr}`, metric.label, "Time"],
    updatedAt: new Date().toISOString(),
  } as AnalysisCard;
}

/* —————————————————————— Listas —————————————————————— */

const HIGHLIGHT_LEAGUES = new Set(["premier-league", "la-liga", "serie-a", "bundesliga", "ligue-1", "brasileirao", "champions-league", "europa-league", "argentina-primera", "saudi-pro-league", "mls", "liga-mx"]);

const HEADLINE_FOOTBALL_METRICS: FootballMetricKey[] = [
  "totalShots",
  "shotsOnTarget",
  "corners",
  "yellowCards",
  "goalsFor",
  "tackles",
  "goalkeeperSaves",
  "foulsCommitted",
];

let footballCardsCache: { at: number; cards: AnalysisCard[] } | null = null;

export interface BoardOptions {
  includeLive?: boolean;
  leagueId?: string;
  /** Fixtures reais (ESPN) para contexto dos cards. */
  fixtures?: Fixture[];
  /** Histórico real por time/entidade. */
  histories?: Map<string, RealGame[]>;
}

export function getFootballCards(limit = 12, options: BoardOptions = {}): AnalysisCard[] {
  const now = new Date();
  const useReal = Boolean(options.fixtures || options.histories);
  if (!useReal && footballCardsCache && now.getTime() - footballCardsCache.at < 20_000) {
    return footballCardsCache.cards.slice(0, limit);
  }
  const source = options.fixtures ?? getFixtures({ sport: "football", now });
  const fixtures = source.filter(
    (f) => options.leagueId ? f.leagueId === options.leagueId : HIGHLIGHT_LEAGUES.has(f.leagueId) || f.id.includes("live"),
  );
  const cards: AnalysisCard[] = [];
  for (const fixture of fixtures) {
    for (const metricKey of HEADLINE_FOOTBALL_METRICS) {
      cards.push(buildFootballCard({ fixture, metric: metricKey, now }));
    }
  }
  const upgraded = useReal ? applyHistories(cards, options.histories) : cards;
  upgraded.sort((a, b) => b.score - a.score);
  const varied = diversifyByMetric(upgraded, 40, 3);
  if (!useReal) footballCardsCache = { at: now.getTime(), cards: varied };
  return varied.slice(0, limit);
}

/**
 * Reconstrói cards com o histórico real do time (jogos, placares e datas
 * verdadeiros). Sem histórico, o card original é mantido.
 */
export function applyHistories(cards: AnalysisCard[], histories?: Map<string, RealGame[]>): AnalysisCard[] {
  if (!histories || histories.size === 0) return cards;
  return cards.map((card) => {
    try {
      if (card.sport === "football" && card.scope === "team") {
        const games = histories.get(card.entityId);
        if (!games || games.length === 0) return card;
        const fixture = getFixtureById(card.fixtureId);
        if (!fixture) return card;
        return buildFootballCard({
          fixture,
          metric: card.metric.key,
          side: card.home ? "home" : "away",
          line: card.line,
          now: new Date(),
          withLive: false,
          games,
        });
      }
      if (card.sport === "basketball") {
        let teamId: string | undefined;
        if (card.scope === "team") {
          teamId = card.entityId;
        } else {
          try {
            teamId = getNbaPlayer(card.entityId).teamId;
          } catch {
            teamId = getRosterPlayer(card.entityId)?.teamId;
          }
        }
        const games = teamId ? histories.get(teamId) : undefined;
        if (!teamId || !games || games.length === 0) return card;
        if (card.scope === "team") {
          return buildNbaTeamCard(teamId, card.metric.key, { line: card.line, games });
        }
        return buildNbaPlayerCard(card.entityId, card.metric.key, {
          line: card.line,
          fixtureId: card.fixtureId,
          games,
        });
      }
    } catch {
      return card;
    }
    return card;
  });
}

let nbaPlayerCardsCache: { at: number; cards: AnalysisCard[] } | null = null;

let nbaPropBoardCache: { at: number; cards: AnalysisCard[] } | null = null;

/** Board de player props: top atletas × métricas, limitado por mercado. */
export function getNbaPropBoard(limitPlayers = 24, perMetric = 8, options: BoardOptions = {}): AnalysisCard[] {
  const now = new Date();
  const useReal = Boolean(options.fixtures || options.histories);
  if (!useReal && nbaPropBoardCache && now.getTime() - nbaPropBoardCache.at < 30_000) {
    return nbaPropBoardCache.cards;
  }
  const fixtures = options.fixtures ?? getFixtures({ sport: "basketball", now });
  const roster = [...NBA_PLAYERS].sort((a, b) => b.usage - a.usage).slice(0, limitPlayers);
  const cards: AnalysisCard[] = [];
  for (const player of roster) {
    const fixture = fixtures.find((f) => f.homeId === player.teamId || f.awayId === player.teamId);
    for (const metric of getMetrics("basketball", "player")) {
      cards.push(buildNbaPlayerCard(player.id, metric.key, { now, fixtureId: fixture?.id, games: options.histories?.get(player.teamId) }));
    }
  }
  const byMetric = new Map<string, AnalysisCard[]>();
  for (const card of cards) {
    const bucket = byMetric.get(card.metric.key) ?? [];
    bucket.push(card);
    byMetric.set(card.metric.key, bucket);
  }
  const selected: AnalysisCard[] = [];
  for (const bucket of byMetric.values()) {
    bucket.sort((a, b) => b.score - a.score);
    selected.push(...bucket.slice(0, perMetric));
  }
  selected.sort((a, b) => b.score - a.score);
  const upgraded = useReal ? applyHistories(selected, options.histories) : selected;
  if (!useReal) nbaPropBoardCache = { at: now.getTime(), cards: upgraded };
  return upgraded;
}


export function getNbaPlayerCards(limit = 24, options: BoardOptions = {}): AnalysisCard[] {
  const now = new Date();
  const useReal = Boolean(options.fixtures || options.histories);
  if (!useReal && nbaPlayerCardsCache && now.getTime() - nbaPlayerCardsCache.at < 20_000) {
    return nbaPlayerCardsCache.cards.slice(0, limit);
  }
  const fixtures = options.fixtures ?? getFixtures({ sport: "basketball", now });
  const cards: AnalysisCard[] = [];
  for (const player of NBA_PLAYERS) {
    const metrics: MetricKey[] = player.usage > 26 ? ["pts", "pra", "ast", "tpm"] : ["reb", "pra", "pts", "ast"];
    let best: AnalysisCard | null = null;
    for (const metricKey of metrics) {
      const fixture = fixtures.find((f) => f.homeId === player.teamId || f.awayId === player.teamId);
      const card = buildNbaPlayerCard(player.id, metricKey, { now, fixtureId: fixture?.id, games: options.histories?.get(player.teamId) });
      if (!best || card.score > best.score) best = card;
    }
    if (best) cards.push(best);
  }
  cards.sort((a, b) => b.score - a.score);
  const varied = diversifyByMetric(applyHistories(cards, options.histories), 60, 6);
  if (!useReal) nbaPlayerCardsCache = { at: now.getTime(), cards: varied };
  return varied.slice(0, limit);
}

let nbaTeamCardsCache: { at: number; cards: AnalysisCard[] } | null = null;

export function getNbaTeamCards(limit = 12, options: BoardOptions = {}): AnalysisCard[] {
  const now = new Date();
  const useReal = Boolean(options.fixtures || options.histories);
  if (!useReal && nbaTeamCardsCache && now.getTime() - nbaTeamCardsCache.at < 20_000) {
    return nbaTeamCardsCache.cards.slice(0, limit);
  }
  const cards: AnalysisCard[] = [];
  for (const team of NBA_TEAMS) {
    for (const metricKey of ["teamPts", "teamReb", "teamAst"] as MetricKey[]) {
      cards.push(buildNbaTeamCard(team.id, metricKey, { now, games: options.histories?.get(team.id) }));
    }
  }
  cards.sort((a, b) => b.score - a.score);
  const upgraded = useReal ? applyHistories(cards, options.histories) : cards;
  if (!useReal) nbaTeamCardsCache = { at: now.getTime(), cards: upgraded };
  return upgraded.slice(0, limit);
}

/* —————————————————————— Melhores entradas —————————————————————— */

export function rankCard(card: AnalysisCard): number {
  const side = sideForMetric(card.metric);
  const l5 = card.windows.find((w) => w.key === "l5")?.pct ?? 0;
  const l15 = card.windows.find((w) => w.key === "l15")?.pct ?? 0;
  const edge = card.line > 0 ? (side === "over" ? card.projection - card.line : card.line - card.projection) / card.line : 0;
  const liveBoost = card.live
    ? side === "over"
      ? clamp((card.live.current / card.line) * 4 - 2, -4, 6)
      : clamp((1 - card.live.current / card.line) * 6, -4, 6)
    : 0;
  return (
    card.score * 0.4 +
    card.chance * 0.26 +
    l5 * 0.12 +
    l15 * 0.1 +
    clamp(edge * 100, -10, 20) * 0.12 +
    liveBoost
  );
}

function reasonsFor(card: AnalysisCard): string[] {
  const reasons: string[] = [];
  const delta = card.projection - card.line;
  if (Math.abs(delta) > 0.05) {
    reasons.push(`Projeção ${delta > 0 ? "+" : "−"}${Math.abs(delta).toFixed(1)} ${delta > 0 ? "acima" : "abaixo"} da linha`);
  }
  const l10 = card.windows.find((w) => w.key === "l10");
  if (l10 && l10.pct !== null) reasons.push(`${l10.hits}/${l10.total} nos últimos 10`);
  if (card.matchup.grade === "A" || card.matchup.grade === "B") reasons.push(`Matchup ${card.matchup.grade} · ${card.matchup.label}`);
  if (card.live) reasons.push(`Ao vivo: ${card.live.current} ${card.metric.label.toLowerCase()} (${card.live.period})`);
  return reasons.slice(0, 4);
}

export function getBestBets(sport: Sport, limit = 5, options: BoardOptions = {}): BestBet[] {
  const pool = sport === "football" ? getFootballCards(80, options) : getNbaPlayerCards(60, options);
  const ranked = [...pool].sort((a, b) => rankCard(b) - rankCard(a));
  const seen = new Set<string>();
  const picks: AnalysisCard[] = [];
  const metricCount = new Map<string, number>();
  for (const card of ranked) {
    const key = `${card.entityId}:${card.metric.key}`;
    if (seen.has(key)) continue;
    const used = metricCount.get(card.metric.key) ?? 0;
    if (used >= 2) continue;
    seen.add(key);
    metricCount.set(card.metric.key, used + 1);
    picks.push(card);
    if (picks.length >= limit) break;
  }
  return picks.map((card, index) => {
    const side = sideForMetric(card.metric);
    const edge = card.line > 0 ? ((side === "over" ? card.projection - card.line : card.line - card.projection) / card.line) * 100 : 0;
    return {
      rank: index + 1,
      card,
      edge: round(edge, 1),
      confidence: clamp(Math.round(card.score * 0.55 + card.chance * 0.45), 1, 99),
      reasons: reasonsFor(card),
    };
  });
}

/** Limita repetições do mesmo mercado para o painel ficar diversificado. */
export function diversifyByMetric(cards: AnalysisCard[], limit: number, perMetric = 2): AnalysisCard[] {
  const counts = new Map<string, number>();
  const output: AnalysisCard[] = [];
  for (const card of cards) {
    const used = counts.get(card.metric.key) ?? 0;
    if (used >= perMetric) continue;
    counts.set(card.metric.key, used + 1);
    output.push(card);
    if (output.length >= limit) break;
  }
  return output;
}

/* —————————————————————— Resolver por id —————————————————————— */

export interface CardResolveOptions {
  fixtures?: Fixture[];
  histories?: Map<string, RealGame[]>;
}

export function getCardById(id: string, lineOverride?: number, options: CardResolveOptions = {}): AnalysisCard | null {
  if (id === FEATURED_FOOTBALL_ID) return getFeaturedFootballCard(lineOverride);
  const useReal = Boolean(options.fixtures || options.histories);
  const cached = useReal ? undefined : cardCache.get(`${id}|${lineOverride ?? ""}`);
  if (cached) return cached;
  const parts = id.split("~");
  const kind = parts[0];
  let card: AnalysisCard | null = null;

  const lookupFixture = (fixtureId: string): Fixture | undefined =>
    options.fixtures?.find((f) => f.id === fixtureId) ?? getFixtureById(fixtureId);

  if (kind === "fb") {
    const fixtureId = parts[1];
    const side = (parts[2] as "home" | "away") ?? "home";
    const metric = parts[3] as MetricKey;
    const fixture = lookupFixture(fixtureId);
    if (!fixture) return null;
    const teamId = side === "away" ? fixture.awayId : fixture.homeId;
    card = buildFootballCard({ fixture, metric, side, line: lineOverride, games: options.histories?.get(teamId) });
  } else if (kind === "nbp") {
    const playerId = parts[1];
    const metric = parts[2] as MetricKey;
    const fixtureId = parts[3];
    let teamId: string | undefined;
    try {
      teamId = getNbaPlayer(playerId).teamId;
    } catch {
      teamId = getRosterPlayer(playerId)?.teamId;
    }
    card = buildNbaPlayerCard(playerId, metric, {
      line: lineOverride,
      fixtureId,
      games: teamId ? options.histories?.get(teamId) : undefined,
    });
  } else if (kind === "nbt") {
    const teamId = parts[1];
    const metric = parts[2] as MetricKey;
    card = buildNbaTeamCard(teamId, metric, { line: lineOverride, games: options.histories?.get(teamId) });
  }

  if (card && !useReal) cardCache.set(`${id}|${lineOverride ?? ""}`, card);
  return card;
}

export function getRelatedCards(card: AnalysisCard, limit = 8, options: CardResolveOptions = {}): AnalysisCard[] {
  if (card.sport === "football" && card.scope === "player") return [];
  const metrics = getMetrics(card.sport, card.scope).filter((m) => m.key !== card.metric.key);
  const related: AnalysisCard[] = [];
  for (const metric of metrics.slice(0, limit)) {
    let next: AnalysisCard | null = null;
    if (card.sport === "football") {
      const fixture = options.fixtures?.find((f) => f.id === card.fixtureId) ?? getFixtureById(card.fixtureId);
      if (fixture) {
        const teamId = card.home ? fixture.homeId : fixture.awayId;
        next = buildFootballCard({
          fixture,
          metric: metric.key,
          side: card.home ? "home" : "away",
          games: options.histories?.get(teamId),
        });
      }
    } else if (card.scope === "player") {
      let teamId: string | undefined;
      try {
        teamId = getNbaPlayer(card.entityId).teamId;
      } catch {
        teamId = getRosterPlayer(card.entityId)?.teamId;
      }
      next = buildNbaPlayerCard(card.entityId, metric.key, {
        fixtureId: card.fixtureId,
        games: teamId ? options.histories?.get(teamId) : undefined,
      });
    } else {
      next = buildNbaTeamCard(card.entityId, metric.key, { games: options.histories?.get(card.entityId) });
    }
    if (next) related.push(next);
  }
  return related;
}

/** Cards de um fixture (home + away) para a página do confronto. */
export function getFixtureCards(fixtureId: string, options: CardResolveOptions = {}): { fixture: Fixture; home: AnalysisCard[]; away: AnalysisCard[] } | null {
  const fixture = options.fixtures?.find((f) => f.id === fixtureId) ?? getFixtureById(fixtureId);
  if (!fixture) return null;
  if (fixture.sport === "football") {
    const metrics: FootballMetricKey[] = ["totalShots", "shotsOnTarget", "corners", "yellowCards", "tackles", "foulsCommitted"];
    const build = (side: "home" | "away") => {
      try {
        return metrics.map((m) =>
          buildFootballCard({
            fixture,
            metric: m,
            side,
            games: side === "home" ? options.histories?.get(fixture.homeId) : options.histories?.get(fixture.awayId),
          }),
        );
      } catch {
        return [];
      }
    };
    return { fixture, home: build("home"), away: build("away") };
  }
  return { fixture, home: [], away: [] };
}

/* —————————————————————— Página de time —————————————————————— */

function syntheticTeamFixture(team: FootballTeam, now: Date): Fixture {
  const league = LEAGUE_MAP.get(team.leagueId);
  const pool = league?.type === "cup" ? cupPool(team.leagueId) : teamsByLeague(team.leagueId);
  const opponent = pool.find((candidate) => candidate.id !== team.id) ?? team;
  const kickoff = spAtHour(now, 16);
  return {
    id: `team-ctx-${team.id}`,
    sport: "football",
    leagueId: team.leagueId,
    homeId: team.id,
    awayId: opponent.id,
    kickoff: kickoff.toISOString(),
    venue: team.stadium,
    status: "scheduled",
  };
}

export interface TeamProfileOptions {
  fixtures?: Fixture[];
  games?: RealGame[];
}

export function getTeamProfile(teamId: string, options: TeamProfileOptions = {}): TeamProfile | null {
  const now = new Date();
  const yesterday = spAddDays(now, -1);

  if (teamId.startsWith("nba-")) {
    const team = NBA_TEAM_MAP.get(teamId);
    if (!team) return null;
    const standing = getNbaStandings().find((row) => row.teamId === teamId);
    const source = options.fixtures ?? getFixtures({ sport: "basketball", now });
    const pastSource = options.fixtures ?? getFixtures({ sport: "basketball", now: yesterday });
    const fixtures = [
      ...source.filter((fixture) => fixture.homeId === teamId || fixture.awayId === teamId),
      ...pastSource.filter((fixture) => fixture.homeId === teamId || fixture.awayId === teamId),
    ].slice(0, 6);
    const cards = (["teamPts", "teamReb", "teamAst"] as MetricKey[]).map((metric) => buildNbaTeamCard(teamId, metric, { now, games: options.games }));
    return {
      id: team.id,
      sport: "basketball",
      name: team.name,
      shortName: team.shortName,
      abbr: team.abbr,
      city: team.city,
      country: "Estados Unidos",
      venue: team.arena,
      crest: team.crest,
      leagueId: "nba",
      leagueName: "NBA",
      leagueCountry: "Estados Unidos",
      strength: team.strength,
      pace: team.pace,
      offense: team.offense,
      defense: team.defense,
      standing: standing ? { position: standing.position, wins: standing.wins, losses: standing.losses } : null,
      fixtures,
      squad: getSquad(teamId),
      cards,
    };
  }

  const team = TEAM_MAP.get(teamId);
  if (!team) return null;
  const league = LEAGUE_MAP.get(team.leagueId);
  if (!league) return null;
  const standing = getStandings(team.leagueId).find((row) => row.teamId === teamId);
  const source = options.fixtures ?? getFixtures({ sport: "football", now });
  const pastSource = options.fixtures ?? getFixtures({ sport: "football", now: yesterday });
  const today = source.filter((fixture) => fixture.homeId === teamId || fixture.awayId === teamId);
  const past = pastSource.filter(
    (fixture) => (fixture.homeId === teamId || fixture.awayId === teamId) && fixture.status === "finished",
  );
  const context = today[0] ?? past[0] ?? syntheticTeamFixture(team, now);
  const metrics: FootballMetricKey[] = ["totalShots", "shotsOnTarget", "corners", "yellowCards"];
  // Ignora contextos com times fora da base (sem dados para analisar).
  const usable =
    context.homeId.startsWith("ext-") || context.awayId.startsWith("ext-") ? syntheticTeamFixture(team, now) : context;
  const cards = metrics.map((metric) =>
    buildFootballCard({ fixture: usable, metric, side: usable.homeId === teamId ? "home" : "away", now, games: options.games }),
  );

  return {
    id: team.id,
    sport: "football",
    name: team.name,
    shortName: team.shortName,
    abbr: team.abbr,
    city: team.city,
    country: team.country,
    venue: team.stadium,
    crest: team.crest,
    leagueId: league.id,
    leagueName: league.name,
    leagueCountry: league.country,
    strength: team.strength,
    attack: team.attack,
    defense: team.defense,
    standing: standing
      ? { position: standing.position, played: standing.played, points: standing.points, form: standing.form }
      : null,
    fixtures: [...today, ...past].slice(0, 6),
    squad: getSquad(teamId),
    cards,
  };
}

/* —————————————————————— Snapshot ao vivo —————————————————————— */

export function getLiveSnapshot(now = new Date()) {
  const fixtures = getFixtures({ now }).filter((f) => f.status === "live");
  const events = fixtures.map((fixture) => {
    const isFootball = fixture.sport === "football";
    const home = isFootball ? TEAM_MAP.get(fixture.homeId) : NBA_TEAM_MAP.get(fixture.homeId);
    const away = isFootball ? TEAM_MAP.get(fixture.awayId) : NBA_TEAM_MAP.get(fixture.awayId);
    const elapsed = Math.max(1, (now.getTime() - new Date(fixture.kickoff).getTime()) / MIN);
    const progress = isFootball ? clamp(elapsed / 100, 0, 1) : clamp(elapsed / 150, 0, 1);
    const minute = isFootball ? Math.min(90, Math.round(progress * 90)) : Math.min(48, Math.round(progress * 48));
    const homeScore = fixture.scoreHome ?? (isFootball ? Math.round(progress * 2.4) : Math.round(progress * 118));
    const awayScore = fixture.scoreAway ?? (isFootball ? Math.round(progress * 1.7) : Math.round(progress * 112));

    const stats: { cardId: string; metric: MetricKey; current: number; line: number }[] = [];
    if (isFootball) {
      const card = buildFootballCard({ fixture, metric: "totalShots" });
      const current = Math.round(card.projection * progress);
      stats.push({ cardId: card.id, metric: "totalShots", current, line: card.line });
    } else {
      const player = NBA_PLAYERS.find((p) => p.teamId === fixture.homeId && p.usage > 26) ?? NBA_PLAYERS[0];
      const card = buildNbaPlayerCard(player.id, "pts", { fixtureId: fixture.id });
      stats.push({ cardId: card.id, metric: "pts", current: Math.round(card.projection * progress), line: card.line });
    }

    return {
      fixtureId: fixture.id,
      sport: fixture.sport,
      label: isFootball ? fixture.leagueId.replace(/-/g, " ") : "NBA",
      home: home?.name ?? "—",
      away: away?.name ?? "—",
      homeScore,
      awayScore,
      minute,
      period: isFootball ? `${minute}'` : `${Math.min(4, Math.floor(minute / 12) + 1)}ºQ`,
      status: fixture.status,
      progress: Math.round(progress * 100),
      stats,
    };
  });

  return {
    generatedAt: now.toISOString(),
    tick: Math.floor(now.getTime() / 1000),
    events,
  };
}

/* —————————————————————— Export utilitário —————————————————————— */

export function getLeagueHighlights(leagueId: string, limit = 6, options: BoardOptions = {}): AnalysisCard[] {
  const fixtures = (options.fixtures ?? getFixtures({ leagueId }))
    .filter((f) => f.leagueId === leagueId);
  const cards: AnalysisCard[] = [];
  for (const fixture of fixtures) {
    for (const metric of HEADLINE_FOOTBALL_METRICS.slice(0, 3)) {
      cards.push(buildFootballCard({ fixture, metric }));
    }
  }
  const upgraded = options.histories ? applyHistories(cards, options.histories) : cards;
  return upgraded.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function searchTeams(query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  return FOOTBALL_TEAMS.filter((t) => t.name.toLowerCase().includes(term) || t.abbr.toLowerCase() === term).slice(0, 12);
}

export function searchPlayers(query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  return NBA_PLAYERS.filter((p) => p.name.toLowerCase().includes(term)).slice(0, 12);
}

export { kickoffLabel, sideForMetric, probability };
export type { Side };
export {
  getFixtures,
  getFixtureById,
  getLeagueFixtures,
  getRecentResults,
  getStandings,
  getNbaStandings,
  sampleDateLabel,
  timeUntil,
  fixtureStatus,
} from "./fixtures";
