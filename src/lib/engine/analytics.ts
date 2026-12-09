import type {
  LiveProgress,
  MatchupAssessment,
  MatchupGrade,
  MetricDefinition,
  StatSample,
  WindowStat,
} from "../types";
import { clamp, round } from "./rng";

export type Side = "over" | "under";

export function sideForMetric(metric: MetricDefinition): Side {
  return metric.higherIsBetter ? "over" : "under";
}

export function isHit(value: number, line: number, side: Side): boolean {
  return side === "over" ? value > line : value < line;
}

export function hitStats(samples: StatSample[], line: number, side: Side) {
  const hits = samples.filter((s) => isHit(s.value, line, side)).length;
  const total = samples.length;
  return { hits, total, pct: total === 0 ? null : Math.round((hits / total) * 100) };
}

const WINDOW_DEFS: { key: WindowStat["key"]; label: string; size: number | null }[] = [
  { key: "temp", label: "Temp.", size: null },
  { key: "h2h", label: "H2H", size: null },
  { key: "l3", label: "L3", size: 3 },
  { key: "l5", label: "L5", size: 5 },
  { key: "l8", label: "L8", size: 8 },
  { key: "l10", label: "L10", size: 10 },
  { key: "l15", label: "L15", size: 15 },
  { key: "l20", label: "L20", size: 20 },
];

export function computeWindows(
  samples: StatSample[],
  h2hSamples: StatSample[],
  line: number,
  side: Side,
): WindowStat[] {
  return WINDOW_DEFS.map(({ key, label, size }) => {
    if (key === "h2h") {
      if (h2hSamples.length === 0) return { key, label, hits: 0, total: 0, pct: null };
      const stats = hitStats(h2hSamples, line, side);
      return { key, label, hits: stats.hits, total: stats.total, pct: stats.pct };
    }
    const slice = size ? samples.slice(-size) : samples;
    const stats = hitStats(slice, line, side);
    return { key, label, hits: stats.hits, total: stats.total, pct: stats.pct };
  });
}

export function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance = values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/** Média ponderada com peso crescente para jogos recentes + amortecimento. */
export function weightedProjection(samples: StatSample[], metric: MetricDefinition): number {
  if (!samples.length) return metric.defaultLine;
  const values = samples.map((s) => s.value);
  const n = values.length;
  let weightedSum = 0;
  let weightTotal = 0;
  values.forEach((value, index) => {
    const recency = index / Math.max(1, n - 1);
    const weight = 0.85 + recency * 1.15;
    weightedSum += value * weight;
    weightTotal += weight;
  });
  const weighted = weightedSum / weightTotal;
  const simple = mean(values);
  return weighted * 0.82 + simple * 0.18;
}

function erf(x: number): number {
  const sign = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-a * a);
  return sign * y;
}

function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

const SD_FLOOR: Record<string, number> = {
  goalsFor: 0.9,
  goalsAgainst: 0.9,
  yellowCards: 1,
  yellowCardsProvoked: 1,
  offsides: 1.1,
  shotsOnTarget: 1.4,
  totalShots: 3,
  corners: 1.8,
  cornersAgainst: 1.8,
  tackles: 3,
  goalkeeperSaves: 1.4,
  foulsCommitted: 2.6,
  foulsSuffered: 2.6,
  pShots: 0.9,
  pShotsOnTarget: 0.5,
  pGoals: 0.5,
  pAssists: 0.45,
  pGa: 0.6,
  pPasses: 6,
  pTackles: 0.9,
  pFouls: 0.9,
  pCards: 0.5,
  pSaves: 1.2,
  pts: 5.5,
  reb: 2.2,
  ast: 2.2,
  tpm: 1.1,
  tpa: 1.8,
  tpm2: 1.6,
  pra: 7,
  pr: 6,
  ar: 4,
  pa: 6,
  tov: 1.4,
  teamPts: 10,
  teamReb: 5,
  teamAst: 4.5,
};

/** Probabilidade (0–100) de bater a linha, via aproximação normal com correção de continuidade. */
export function probability(samples: StatSample[], line: number, metric: MetricDefinition, side: Side): number {
  const values = samples.map((s) => s.value);
  if (values.length === 0) return 50;
  const m = mean(values);
  const floor = SD_FLOOR[metric.key] ?? Math.max(1, m * 0.2);
  const sd = Math.max(stdDev(values), floor);
  const pOver = 1 - normalCdf((line + 0.5 - m) / sd);
  const p = side === "over" ? pOver : 1 - pOver;
  return clamp(Math.round(p * 100), 3, 97);
}

export function consistencyScore(samples: StatSample[]): number {
  const values = samples.map((s) => s.value);
  const m = mean(values);
  if (m <= 0) return 50;
  const cv = stdDev(values) / m;
  return clamp(Math.round((1 - Math.min(cv, 1)) * 100), 0, 100);
}

export function trendOf(samples: StatSample[], windowSize = 6): number {
  const slice = samples.slice(-windowSize);
  if (slice.length < 2) return 0;
  const n = slice.length;
  const xs = slice.map((_, i) => i);
  const ys = slice.map((s) => s.value);
  const meanX = mean(xs);
  const meanY = mean(ys);
  const numerator = xs.reduce((acc, x, i) => acc + (x - meanX) * (ys[i] - meanY), 0);
  const denominator = xs.reduce((acc, x) => acc + (x - meanX) ** 2, 0) || 1;
  const slope = numerator / denominator;
  return meanY === 0 ? 0 : round((slope * (n - 1)) / meanY, 3);
}

export function matchupFromIndex(index: number): MatchupAssessment {
  const clamped = clamp(Math.round(index), 0, 100);
  let grade: MatchupGrade;
  if (clamped >= 76) grade = "A";
  else if (clamped >= 60) grade = "B";
  else if (clamped >= 44) grade = "C";
  else grade = "D";
  const label =
    grade === "A" || grade === "B" ? "favorável" : grade === "C" ? "neutro" : "difícil";
  const note =
    grade === "A"
      ? "Cenário muito favorável para o mercado"
      : grade === "B"
        ? "Cenário favorável para o mercado"
        : grade === "C"
          ? "Cenário equilibrado"
          : "Matchup duro — risco elevado";
  return { grade, label, index: clamped, note };
}

export function scoreFor(input: {
  chance: number;
  hitRate: number;
  matchupIndex: number;
  consistency: number;
  projection: number;
  line: number;
  side: Side;
}): number {
  const edge = input.line === 0 ? 0 : (input.side === "over" ? input.projection - input.line : input.line - input.projection) / Math.abs(input.line);
  const edgeScore = clamp(50 + edge * 260, 0, 100);
  const raw =
    input.chance * 0.36 +
    input.hitRate * 0.26 +
    input.matchupIndex * 0.16 +
    input.consistency * 0.1 +
    edgeScore * 0.12;
  return clamp(Math.round(raw), 1, 99);
}

export interface AnalyticsResult {
  side: Side;
  windows: WindowStat[];
  hitRate: number;
  hits: number;
  total: number;
  projection: number;
  chance: number;
  score: number;
  trend: number;
  matchup: MatchupAssessment;
  consistency: number;
}

export function computeAnalytics(params: {
  samples: StatSample[];
  h2hSamples: StatSample[];
  line: number;
  metric: MetricDefinition;
  matchupIndex: number;
  live?: LiveProgress;
}): AnalyticsResult {
  const { samples, h2hSamples, line, metric, matchupIndex } = params;
  const side = sideForMetric(metric);
  const windows = computeWindows(samples, h2hSamples, line, side);
  const l10 = windows.find((w) => w.key === "l10")!;
  const projection = round(weightedProjection(samples, metric), metric.decimals);
  const hitRate = l10.pct ?? 0;
  const chance = probability(samples, line, metric, side);
  const trend = trendOf(samples);
  const consistency = consistencyScore(samples);
  const matchup = matchupFromIndex(matchupIndex);
  const score = scoreFor({
    chance,
    hitRate,
    matchupIndex: matchup.index,
    consistency,
    projection,
    line,
    side,
  });

  return {
    side,
    windows,
    hitRate,
    hits: l10.hits,
    total: l10.total,
    projection,
    chance,
    score,
    trend,
    matchup,
    consistency,
  };
}

/** Rótulo do badge de linha: "O 14,5 Chutes" / "U 2,5 Cartões". */
export function lineBadge(metric: MetricDefinition, side: Side, line: number): string {
  const formatted = line.toLocaleString("pt-BR", {
    minimumFractionDigits: Number.isInteger(line) ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `${side === "over" ? "O" : "U"} ${formatted} ${metric.label}`;
}
