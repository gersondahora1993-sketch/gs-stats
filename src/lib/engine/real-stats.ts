/**
 * Cache síncrono de estatísticas reais por jogo (lido pelos builders do engine).
 * Preenchido (primed) pelas camadas async antes de montar os cards —
 * sem isso os builders usam os valores modelados de fallback.
 * Chave: `${teamId}|${dateISO}`.
 */
import type { RealGame } from "../types";

export interface PrimedGame {
  /** Valores por chave de métrica do nosso catálogo (ex.: totalShots). */
  values: Record<string, number>;
  /** Jogadores: nome normalizado → valores (ex.: pts, reb, ast). */
  players: Map<string, Record<string, number>>;
}

const TTL = 24 * 60 * 60_000;
const store = new Map<string, { at: number; data: PrimedGame }>();

export function primeGameStats(teamId: string, dateISO: string, data: PrimedGame): void {
  store.set(`${teamId}|${dateISO}`, { at: Date.now(), data });
}

export function lookupGameStats(teamId: string, dateISO: string): PrimedGame | undefined {
  const entry = store.get(`${teamId}|${dateISO}`);
  if (!entry) return undefined;
  if (Date.now() - entry.at > TTL) {
    store.delete(`${teamId}|${dateISO}`);
    return undefined;
  }
  return entry.data;
}

export function lookupGameValue(teamId: string, dateISO: string, metricKey: string): number | undefined {
  const game = lookupGameStats(teamId, dateISO);
  const value = game?.values[metricKey];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function lookupGamePlayer(teamId: string, dateISO: string, normName: string): Record<string, number> | undefined {
  return lookupGameStats(teamId, dateISO)?.players.get(normName);
}

const COMBINING = /[\u0300-\u036f]/g;

/** Normalização de nomes para casar elenco local × súmula ESPN. */
export function foldAthleteName(name: string): string {
  return String(name)
    .normalize("NFD")
    .replace(COMBINING, "")
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type { RealGame };
