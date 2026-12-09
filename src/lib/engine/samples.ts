import type {
  FootballMetricKey,
  FootballTeam,
  MetricKey,
  NbaPlayer,
  NbaTeam,
  RealGame,
  StatSample,
} from "../types";
import { NBA_TEAM_MAP, NBA_TEAMS, getNbaTeam, playerBase } from "../data/nba";
import { TEAM_MAP } from "../data/football-teams";
import { sampleOpponentCrest } from "../fixture-teams";
import { lookupGamePlayer, lookupGameValue, foldAthleteName } from "./real-stats";
import { gaussian, poisson, round } from "./rng";
import { spAtHour } from "../time";

const DAY = 86_400_000;

const FOOTBALL_SLOTS: [number, number][] = [
  [12, 30],
  [15, 0],
  [16, 30],
  [18, 45],
  [21, 0],
];

const NBA_SLOTS: [number, number][] = [
  [19, 30],
  [20, 0],
  [20, 30],
  [21, 0],
  [21, 30],
];

export interface SampleGamesOptions {
  count?: number;
  now?: Date;
  spacing?: number;
  pool?: FootballTeam[];
  /**
   * Jogos reais do histórico (placar/adversário/data verdadeiros).
   * Quando fornecido, a sequência da amostra segue esses jogos.
   */
  games?: RealGame[];
}

const METRIC_MEAN: Record<FootballMetricKey, (team: FootballTeam) => number> = {
  totalShots: (t) => 8.5 + (t.attack / 100) * 7.6,
  shotsOnTarget: (t) => 2.2 + (t.attack / 100) * 3.4,
  goalsFor: (t) => 0.4 + (t.attack / 100) ** 1.6 * 2,
  corners: (t) => 3.1 + (t.attack / 100) * 3.3,
  offsides: (t) => 1.2 + (t.attack / 100) * 1.7,
  tackles: (t) => 13.2 + (1 - t.attack / 100) * 7.4,
  goalkeeperSaves: (t) => 1.8 + (1 - t.defense / 100) * 4.1,
  goalsAgainst: (t) => 0.45 + (1 - t.defense / 100) * 1.7,
  cornersAgainst: (t) => 3 + (1 - t.defense / 100) * 4.1,
  yellowCards: (t) => 1.2 + (1 - t.defense / 100) * 2.1,
  yellowCardsProvoked: (t) => 1.1 + (t.attack / 100) * 2.2,
  foulsCommitted: (t) => 8.4 + (1 - t.defense / 100) * 6.2,
  foulsSuffered: (t) => 8.8 + (t.attack / 100) * 4.4,
};

type FootballMetric = FootballMetricKey;

export function footballMean(
  team: FootballTeam,
  opponent: FootballTeam,
  metric: FootballMetric,
  home: boolean,
): number {
  const base = METRIC_MEAN[metric](team);
  const attacking = !["goalsAgainst", "cornersAgainst", "yellowCards", "foulsCommitted", "goalkeeperSaves", "tackles"].includes(metric);
  const defensivePressure = (opponent.defense - 70) / 100;
  const opponentFactor = attacking ? 1 - defensivePressure * 0.34 : 1 + (70 - opponent.attack) / 100 * 0.3;
  const venue = attacking ? (home ? 1.055 : 0.955) : home ? 0.97 : 1.03;
  return Math.max(0.2, base * opponentFactor * venue);
}

export function datesBack(
  count: number,
  seed: () => number,
  now: Date,
  spacing = 6,
  slots: [number, number][] = FOOTBALL_SLOTS,
): string[] {
  const dates: string[] = [];
  // O jogo mais recente é sempre ONTEM; os anteriores recuam no calendário.
  let cursor = now.getTime() - 1 * DAY;
  for (let i = 0; i < count; i++) {
    const slot = slots[Math.floor(seed() * slots.length) % slots.length];
    const value = spAtHour(new Date(cursor), slot[0] + slot[1] / 60);
    dates.push(value.toISOString());
    cursor -= Math.round((spacing - 2 + seed() * 4) * DAY);
  }
  return dates.reverse();
}

/** Hash estável por id — a sequência de adversários não muda a cada dia. */
function hashStr(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export interface HistoryGame<T> {
  date: string;
  opponent: T;
  home: boolean;
}

/**
 * Últimos jogos do time em sequência (ordem cronológica: mais antigo → ontem).
 * Os adversários seguem uma rotação determinística pela competição — como uma
 * tabela real de jogos — em vez de sorteio aleatório a cada card.
 */
export function footballHistory(
  team: FootballTeam,
  pool: FootballTeam[],
  now: Date,
  count: number,
): HistoryGame<FootballTeam>[] {
  const rivals = pool
    .filter((candidate) => candidate.id !== team.id)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!rivals.length) return [];
  const seed = hashStr(team.id);
  const step = rivals.length > 2 ? (seed % (rivals.length - 1)) + 1 : 1;
  const start = seed % rivals.length;
  const games: HistoryGame<FootballTeam>[] = [];
  let cursor = now.getTime() - 1 * DAY;
  for (let i = 0; i < count; i++) {
    const opponent = rivals[(start + i * step) % rivals.length];
    const slot = FOOTBALL_SLOTS[(seed + i) % FOOTBALL_SLOTS.length];
    const date = spAtHour(new Date(cursor), slot[0] + slot[1] / 60);
    games.push({ date: date.toISOString(), opponent, home: (seed + i) % 2 === 0 });
    cursor -= (3 + ((seed + i * 7) % 4)) * DAY; // 3–6 dias entre jogos
  }
  return games.reverse();
}

/** Mesma ideia para a NBA: rotação pelas 29 demais franquias, 2–4 dias entre jogos. */
export function nbaHistory(teamId: string, now: Date, count: number): HistoryGame<NbaTeam>[] {
  const rivals = NBA_TEAMS.filter((t) => t.id !== teamId).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!rivals.length) return [];
  const seed = hashStr(teamId);
  const step = (seed % (rivals.length - 1)) + 1;
  const start = seed % rivals.length;
  const games: HistoryGame<NbaTeam>[] = [];
  let cursor = now.getTime() - 1 * DAY;
  for (let i = 0; i < count; i++) {
    const opponent = rivals[(start + i * step) % rivals.length];
    const slot = NBA_SLOTS[(seed + i) % NBA_SLOTS.length];
    const date = spAtHour(new Date(cursor), slot[0] + slot[1] / 60);
    games.push({ date: date.toISOString(), opponent, home: (seed + i) % 2 === 0 });
    cursor -= (2 + ((seed + i * 5) % 3)) * DAY; // 2–4 dias entre jogos
  }
  return games.reverse();
}

function simulate(mean: number, rand: () => number, dispersion = 0.33): number {
  if (mean < 6) {
    return Math.max(0, poisson(mean, rand));
  }
  const value = mean + gaussian(rand) * mean * dispersion;
  return Math.max(0, Math.round(value));
}

function resultLabel(home: boolean, goalsFor: number, goalsAgainst: number): string {
  const score = home ? `${goalsFor}-${goalsAgainst}` : `${goalsAgainst}-${goalsFor}`;
  return score;
}

export function footballSamples(
  team: FootballTeam,
  opponent: FootballTeam,
  metric: FootballMetric,
  rand: () => number,
  options: { count?: number; now?: Date; spacing?: number; pool?: FootballTeam[]; games?: RealGame[] } = {},
): StatSample[] {
  const count = options.count ?? 20;
  const now = options.now ?? new Date();
  const realGames = (options.games ?? []).slice(0, count);
  // Com histórico real, usa exatamente os jogos verdadeiros (sem completar com repetição).
  const useReal = realGames.length > 0;
  const effective = useReal ? realGames.length : count;
  const pool = (options.pool ?? []).filter((candidate) => candidate.id !== team.id);
  const history = useReal ? [] : footballHistory(team, pool.length ? pool : [opponent], now, count);
  const samples: StatSample[] = [];

  for (let i = 0; i < effective; i++) {
    const real = useReal ? realGames[i] : undefined;
    const game = !useReal ? history[i] : undefined;
    const rival = real
      ? (real.opponentId ? TEAM_MAP.get(real.opponentId) : undefined)
      : (game?.opponent ?? opponent);
    const opponentId = real ? (real.opponentId ?? `ext-${real.opponentName}`) : (rival?.id ?? opponent.id);
    const opponentName = real ? real.opponentName : (rival?.shortName ?? opponent.shortName);
    const opponentAbbr = real ? real.opponentAbbr : (rival?.abbr ?? opponent.abbr);
    const opponentCrest = real
      ? sampleOpponentCrest(real.opponentId, real.opponentLogo, real.opponentAbbr)
      : (rival?.crest ?? opponent.crest);
    const home = real ? real.home : (game?.home ?? rand() > 0.42);
    const mean = footballMean(team, rival ?? opponent, metric, home);
    const date = real?.date ?? game?.date ?? new Date(now.getTime() - (i + 1) * DAY).toISOString();
    // Gols reais quando o histórico traz placar verdadeiro.
    const realGoals = real?.scoreFor !== undefined && real?.scoreAgainst !== undefined;
    let value =
      realGoals && metric === "goalsFor"
        ? real.scoreFor!
        : realGoals && metric === "goalsAgainst"
          ? real.scoreAgainst!
          : simulate(mean, rand, ["goalsFor", "goalsAgainst", "yellowCards", "yellowCardsProvoked"].includes(metric) ? 0.62 : 0.34);
    // Estatística real da súmula (chutes, alvo, escanteios, faltas, cartões, defesas, desarmes).
    if (metric !== "goalsFor" && metric !== "goalsAgainst") {
      const primed = lookupGameValue(team.id, date, metric);
      if (primed !== undefined) value = primed;
    }
    const goalsFor = metric === "goalsFor" ? value : realGoals ? real.scoreFor! : Math.max(0, Math.round(1 + gaussian(rand) * 0.9));
    const goalsAgainst = metric === "goalsAgainst" ? value : realGoals ? real.scoreAgainst! : Math.max(0, Math.round(0.9 + gaussian(rand) * 0.8));
    samples.push({
      date,
      opponentId,
      opponentName,
      opponentAbbr,
      opponentCrest,
      home,
      value,
      result: resultLabel(home, goalsFor, goalsAgainst),
    });
  }
  return samples;
}

/** Confrontos diretos: 5 jogos em temporadas anteriores. */
export function footballH2H(
  team: FootballTeam,
  opponent: FootballTeam,
  metric: FootballMetric,
  rand: () => number,
  now = new Date(),
): StatSample[] {
  if (team.leagueId !== opponent.leagueId) {
    const continental = team.country !== opponent.country;
    if (continental && rand() > 0.55) return [];
  }
  const count = 4 + Math.floor(rand() * 2);
  let cursor = now.getTime() - 140 * DAY;
  const h2hSlots: [number, number][] = [
    [16, 0],
    [18, 45],
    [21, 0],
  ];
  const samples: StatSample[] = [];
  for (let i = 0; i < count; i++) {
    const home = i % 2 === 0;
    const mean = footballMean(team, opponent, metric, home);
    const slot = h2hSlots[i % h2hSlots.length];
    const date = spAtHour(new Date(cursor), slot[0] + slot[1] / 60);
    samples.push({
      date: date.toISOString(),
      opponentId: opponent.id,
      opponentName: opponent.shortName,
      opponentAbbr: opponent.abbr,
      opponentCrest: opponent.crest,
      home,
      value: simulate(mean, rand, 0.4),
      result: `${Math.max(0, Math.round(1 + gaussian(rand) * 0.9))}-${Math.max(0, Math.round(0.9 + gaussian(rand) * 0.8))}`,
    });
    cursor -= (110 + Math.round(rand() * 120)) * DAY;
  }
  return samples.reverse();
}

/* ————————————————————————— NBA ————————————————————————— */

export interface NbaGameLine {
  date: string;
  opponentId: string;
  opponentName: string;
  opponentAbbr: string;
  opponentCrest: StatSample["opponentCrest"];
  home: boolean;
  pts: number;
  reb: number;
  ast: number;
  tpm: number;
  tpa: number;
  tpm2: number;
  tov: number;
  min: number;
}

export function nbaGameLogs(
  player: NbaPlayer,
  opponent: NbaTeam,
  rand: () => number,
  options: { count?: number; now?: Date; games?: RealGame[] } = {},
): NbaGameLine[] {
  const count = options.count ?? 20;
  const now = options.now ?? new Date();
  const base = playerBase(player);
  // Jogos reais quando fornecidos (adversário, data e mando verdadeiros) — sem repetição.
  const realGames = (options.games ?? []).slice(0, count);
  const useReal = realGames.length > 0;
  const effective = useReal ? realGames.length : count;
  // Últimos jogos em sequência: cada partida contra um adversário diferente.
  const history = useReal ? [] : nbaHistory(player.teamId, now, count);
  const logs: NbaGameLine[] = [];
  const team = getNbaTeam(player.teamId);

  for (let i = 0; i < effective; i++) {
    const real = useReal ? realGames[i] : undefined;
    const game = !useReal ? history[i] : undefined;
    const gameOpponent = real
      ? (real.opponentId ? getNbaTeam(real.opponentId) : undefined) ?? {
          ...opponent,
          id: real.opponentId ?? `ext-${real.opponentAbbr}`,
          name: real.opponentName,
          shortName: real.opponentName,
          abbr: real.opponentAbbr,
        }
      : (game?.opponent ?? opponent);
    const home = real ? real.home : (game?.home ?? rand() > 0.45);
    const paceFactor = (team.pace + gameOpponent.pace) / 2 / 99;
    const defenseFactor = 1 + (gameOpponent.defense - 112) / 100 * 0.42;
    const date = real?.date ?? game?.date ?? new Date(now.getTime() - (i + 1) * DAY).toISOString();
    let pts = Math.max(0, Math.round(base.pts * defenseFactor * paceFactor * (home ? 1.025 : 0.985) + gaussian(rand) * base.pts * 0.23));
    let reb = Math.max(0, Math.round(base.reb * (home ? 1.03 : 0.98) + gaussian(rand) * Math.max(1.4, base.reb * 0.27)));
    let ast = Math.max(0, Math.round(base.ast * (home ? 1.03 : 0.98) + gaussian(rand) * Math.max(1.2, base.ast * 0.32)));
    let tpa = Math.max(1, Math.round(base.tpa + gaussian(rand) * Math.max(1.2, base.tpa * 0.3)));
    let tpm = Math.min(tpa, Math.max(0, poisson(base.tpm, rand)));
    let tpm2 = Math.max(0, Math.round((pts - tpm * 3) / 2));
    let tov = Math.max(0, Math.round(base.tov + gaussian(rand) * 1.25));
    let min = Math.max(12, Math.round(base.min + gaussian(rand) * 4));
    // Linha real da súmula (pontos, rebotes, assistências, bolas de 3, turnovers, minutos).
    const prow = lookupGamePlayer(team.id, date, foldAthleteName(player.name));
    if (prow) {
      if (prow.pts !== undefined) pts = prow.pts;
      if (prow.reb !== undefined) reb = prow.reb;
      if (prow.ast !== undefined) ast = prow.ast;
      if (prow.tpa !== undefined) tpa = prow.tpa;
      if (prow.tpm !== undefined) tpm = prow.tpm;
      if (prow.tpm2 !== undefined) tpm2 = prow.tpm2;
      else if (prow.tpm !== undefined) tpm2 = Math.max(0, Math.round((pts - tpm * 3) / 2));
      if (prow.tov !== undefined) tov = prow.tov;
      if (prow.min !== undefined) min = prow.min;
    }

    logs.push({
      date,
      opponentId: gameOpponent.id,
      opponentName: real ? real.opponentName : gameOpponent.shortName,
      opponentAbbr: gameOpponent.abbr,
      opponentCrest: real && !real.opponentId
        ? sampleOpponentCrest(undefined, real.opponentLogo, real.opponentAbbr)
        : gameOpponent.crest,
      home,
      pts,
      reb,
      ast,
      tpm,
      tpa,
      tpm2,
      tov,
      min,
    });
  }
  return logs;
}

export function nbaValueFromLog(log: NbaGameLine, metric: MetricKey): number {
  switch (metric) {
    case "pts":
      return log.pts;
    case "reb":
      return log.reb;
    case "ast":
      return log.ast;
    case "tpm":
      return log.tpm;
    case "tpa":
      return log.tpa;
    case "tpm2":
      return log.tpm2;
    case "pra":
      return log.pts + log.reb + log.ast;
    case "pr":
      return log.pts + log.reb;
    case "ar":
      return log.ast + log.reb;
    case "pa":
      return log.pts + log.ast;
    case "tov":
      return log.tov;
    default:
      return 0;
  }
}

export function nbaSamplesFromLogs(logs: NbaGameLine[], metric: MetricKey): StatSample[] {
  return logs.map((log) => ({
    date: log.date,
    opponentId: log.opponentId,
    opponentName: log.opponentName,
    opponentAbbr: log.opponentAbbr,
    opponentCrest: log.opponentCrest,
    home: log.home,
    value: nbaValueFromLog(log, metric),
    result: `${log.pts}-${log.reb}-${log.ast}`,
  }));
}

export function nbaTeamSamples(
  team: NbaTeam,
  opponent: NbaTeam,
  metric: MetricKey,
  rand: () => number,
  options: { count?: number; now?: Date; games?: RealGame[] } = {},
): StatSample[] {
  const count = options.count ?? 20;
  const now = options.now ?? new Date();
  // Jogos reais quando fornecidos; senão rotação determinística pela liga — sem repetição.
  const realGames = (options.games ?? []).slice(0, count);
  const useReal = realGames.length > 0;
  const history = useReal ? [] : nbaHistory(team.id, now, count);
  const base =
    metric === "teamPts" ? team.offense : metric === "teamReb" ? 44 + (team.offense - 112) * 0.35 : 26 + (team.offense - 112) * 0.4;
  const sd = metric === "teamPts" ? 10.5 : metric === "teamReb" ? 5.2 : 4.4;

  return Array.from({ length: useReal ? realGames.length : count }, (_, i) => {
    const real = useReal ? realGames[i] : undefined;
    const game = !useReal ? history[i] : undefined;
    const gameOpponent = real
      ? (real.opponentId ? NBA_TEAM_MAP.get(real.opponentId) : undefined) ?? {
          ...opponent,
          id: real.opponentId ?? `ext-${real.opponentAbbr}`,
          name: real.opponentName,
          shortName: real.opponentName,
          abbr: real.opponentAbbr,
        }
      : (game?.opponent ?? opponent);
    const defense = metric === "teamPts" ? gameOpponent.defense : metric === "teamReb" ? 44.5 : 26.5;
    const delta = metric === "teamPts" ? (defense - 112) * 0.9 : metric === "teamReb" ? (defense - 112) * 0.22 : (defense - 112) * 0.2;
    const home = real ? real.home : (game?.home ?? rand() > 0.45);
    const date = real?.date ?? game?.date ?? new Date(now.getTime() - (i + 1) * DAY).toISOString();
    // Pontos reais do time quando o placar verdadeiro existe.
    let value =
      real?.scoreFor !== undefined && metric === "teamPts"
        ? real.scoreFor
        : Math.max(0, round(base + delta + (home ? 1.4 : -1.1) + gaussian(rand) * sd, 1));
    // Rebotes/assistências reais somados da súmula.
    if (metric === "teamReb" || metric === "teamAst") {
      const primed = lookupGameValue(team.id, date, metric);
      if (primed !== undefined) value = primed;
    }
    return {
      date,
      opponentId: gameOpponent.id,
      opponentName: real ? real.opponentName : gameOpponent.shortName,
      opponentAbbr: gameOpponent.abbr,
      opponentCrest: real && !real.opponentId
        ? sampleOpponentCrest(undefined, real.opponentLogo, real.opponentAbbr)
        : gameOpponent.crest,
      home,
      value,
      result: real?.scoreFor !== undefined && real?.scoreAgainst !== undefined ? `${real.scoreFor}-${real.scoreAgainst}` : "—",
    };
  });
}
