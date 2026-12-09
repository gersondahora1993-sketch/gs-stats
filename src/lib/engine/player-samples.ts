import type { Crest, FootballPlayerMetricKey, FootballTeam, RealGame, RosterPlayer, StatSample } from "../types";
import { footballHistory } from "./samples";
import { sampleOpponentCrest } from "../fixture-teams";
import { TEAM_MAP } from "../data/football-teams";
import { clamp, gaussian, poisson, round } from "./rng";
import { spAtHour } from "../time";

type PositionGroup = "GK" | "DEF" | "MID" | "FWD";

const BASE: Record<PositionGroup, Record<FootballPlayerMetricKey, number>> = {
  GK: { pShots: 0.02, pShotsOnTarget: 0.01, pGoals: 0.01, pAssists: 0.02, pGa: 0.03, pPasses: 24, pTackles: 0.1, pFouls: 0.2, pCards: 0.08, pSaves: 3.2 },
  DEF: { pShots: 0.5, pShotsOnTarget: 0.12, pGoals: 0.06, pAssists: 0.08, pGa: 0.14, pPasses: 45, pTackles: 2.3, pFouls: 1.0, pCards: 0.22, pSaves: 0 },
  MID: { pShots: 1.2, pShotsOnTarget: 0.4, pGoals: 0.16, pAssists: 0.22, pGa: 0.38, pPasses: 48, pTackles: 1.7, pFouls: 1.2, pCards: 0.18, pSaves: 0 },
  FWD: { pShots: 2.7, pShotsOnTarget: 1.1, pGoals: 0.5, pAssists: 0.28, pGa: 0.78, pPasses: 24, pTackles: 0.7, pFouls: 1.3, pCards: 0.2, pSaves: 0 },
};

function groupOf(player: RosterPlayer): PositionGroup {
  if (player.positionGroup) return player.positionGroup;
  const value = player.position.toUpperCase();
  if (/^(G|GK)/.test(value)) return "GK";
  if (/^(D|DEF|CB|LB|RB)/.test(value)) return "DEF";
  if (/^(M|MID|CM|DM|AM)/.test(value)) return "MID";
  return "FWD";
}

function playerVariance(playerId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < playerId.length; i++) {
    hash ^= playerId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 0.82 + ((hash >>> 0) % 1000) / 1000 * 0.36;
}

export function footballPlayerMean(player: RosterPlayer, team: FootballTeam, opponent: FootballTeam, metric: FootballPlayerMetricKey): number {
  const group = groupOf(player);
  let value = BASE[group][metric] * playerVariance(player.id);
  if (metric === "pPasses") value *= 0.88 + (team.attack / 100) * 0.26;
  if (["pShots", "pShotsOnTarget", "pGoals", "pAssists", "pGa"].includes(metric)) value *= 0.84 + (team.attack / 100) * 0.32;
  if (metric === "pTackles") value *= 0.9 + (team.defense / 100) * 0.24;
  if (metric === "pSaves") value *= 0.85 + ((100 - team.defense) / 100) * 0.4;
  if (metric === "pCards") value *= 0.9 + ((100 - team.defense) / 100) * 0.2;

  const attacking = ["pShots", "pShotsOnTarget", "pGoals", "pAssists", "pGa"].includes(metric);
  if (attacking) value *= 1.12 - (opponent.defense / 100) * 0.24;
  if (metric === "pSaves") value *= 0.82 + (opponent.attack / 100) * 0.36;
  if (metric === "pPasses") value *= 0.96 + (team.attack - opponent.attack) / 400;
  return Math.max(0, value);
}

function simulate(mean: number, rand: () => number): number {
  if (mean <= 0.05) return 0;
  if (mean < 6) return poisson(mean, rand);
  return Math.max(0, Math.round(mean + gaussian(rand) * mean * 0.22));
}

export function footballPlayerSamples(
  player: RosterPlayer,
  team: FootballTeam,
  opponents: FootballTeam[],
  metric: FootballPlayerMetricKey,
  rand: () => number,
  now = new Date(),
  count = 20,
  games?: RealGame[],
): StatSample[] {
  const pool = opponents.filter((candidate) => candidate.id !== team.id);
  // Mesma sequência de jogos do time (consistência time ↔ jogador).
  // Com histórico real, usa adversário/data/mando verdadeiros — sem repetição.
  const realGames = (games ?? []).slice(0, count);
  const useReal = realGames.length > 0;
  const history = useReal ? [] : footballHistory(team, pool.length ? pool : [team], now, count);
  const samples: StatSample[] = [];
  for (let i = 0; i < (useReal ? realGames.length : count); i++) {
    const real = useReal ? realGames[i] : undefined;
    const game = !useReal ? history[i] : undefined;
    const opponent = real
      ? (real.opponentId ? TEAM_MAP.get(real.opponentId) : undefined) ?? team
      : (game?.opponent ?? team);
    const home = real ? real.home : (game?.home ?? rand() > 0.45);
    const mean = footballPlayerMean(player, team, opponent, metric) * (home ? 1.05 : 0.96);
    samples.push({
      date: real?.date ?? game?.date ?? new Date(now.getTime() - (i + 1) * 86_400_000).toISOString(),
      opponentId: real ? (real.opponentId ?? `ext-${real.opponentAbbr}`) : opponent.id,
      opponentName: real ? real.opponentName : opponent.shortName,
      opponentAbbr: real ? real.opponentAbbr : opponent.abbr,
      opponentCrest: real
        ? sampleOpponentCrest(real.opponentId, real.opponentLogo, real.opponentAbbr)
        : opponent.crest,
      home,
      value: simulate(mean, rand),
      result: real?.scoreFor !== undefined && real?.scoreAgainst !== undefined ? `${real.scoreFor}-${real.scoreAgainst}` : "—",
    });
  }
  return samples;
}

export function footballPlayerH2H(
  player: RosterPlayer,
  team: FootballTeam,
  opponent: FootballTeam,
  metric: FootballPlayerMetricKey,
  rand: () => number,
  now = new Date(),
): StatSample[] {
  const count = 4;
  let cursor = now.getTime() - 160 * 86_400_000;
  const slots: [number, number][] = [[16, 0], [18, 45], [21, 0]];
  const samples: StatSample[] = [];
  for (let i = 0; i < count; i++) {
    const slot = slots[i % slots.length];
    const date = spAtHour(new Date(cursor), slot[0] + slot[1] / 60);
    const mean = footballPlayerMean(player, team, opponent, metric);
    samples.push({
      date: date.toISOString(),
      opponentId: opponent.id,
      opponentName: opponent.shortName,
      opponentAbbr: opponent.abbr,
      opponentCrest: opponent.crest,
      home: i % 2 === 0,
      value: simulate(mean, rand),
      result: "—",
    });
    cursor -= (150 + Math.round(rand() * 90)) * 86_400_000;
  }
  return samples.reverse();
}

export function initialsFromName(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function playerCrest(player: RosterPlayer, teamCrest: Crest): Crest {
  return {
    kind: "player",
    initials: initialsFromName(player.name),
    primary: teamCrest.primary,
    secondary: teamCrest.secondary,
    pattern: "ring",
    number: player.number ?? undefined,
    logoUrl: player.photoUrl ?? undefined,
  };
}

export function playerGroupLabel(player: RosterPlayer): string {
  return groupOf(player);
}

export { clamp, round };
