/**
 * Estatísticas reais por jogo (server-only).
 * Busca súmulas ESPN, extrai valores nas chaves do nosso catálogo e
 * preenche (prime) o cache síncrono lido pelos builders do engine.
 */
import { getNbaTeam } from "@/lib/data/nba";
import { TEAM_MAP } from "@/lib/data/football-teams";
import { espnEventSummary, localToEspnId, type EspnSummary } from "./espn";
import { foldAthleteName, primeGameStats } from "@/lib/engine/real-stats";
import type { RealGame } from "@/lib/types";

function num(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function splitMadeAtt(raw: unknown): [number, number] | undefined {
  if (typeof raw !== "string") return undefined;
  const match = raw.match(/(\d+)\s*-\s*(\d+)/);
  if (!match) return undefined;
  return [Number(match[1]), Number(match[2])];
}

function nbaAlias(abbr: string): string {
  const map: Record<string, string> = { NY: "NYK", GS: "GSW", NO: "NOP", SA: "SAS", WSH: "WAS", UTAH: "UTA" };
  return map[abbr.toUpperCase()] ?? abbr.toUpperCase();
}

interface SummaryRow {
  keys: string[];
  stats: (string | number)[];
  name: string;
}

function playerRows(summary: EspnSummary, teamAbbr: string): SummaryRow[] {
  const want = nbaAlias(teamAbbr);
  const rows: SummaryRow[] = [];
  for (const player of summary.players) {
    if (nbaAlias(player.teamAbbr) !== want) continue;
    rows.push({ keys: player.keys, stats: player.stats, name: player.name });
  }
  return rows;
}

function nbaPlayerValues(row: SummaryRow): Record<string, number> {
  const get = (key: string): string | number | undefined => {
    const index = row.keys.indexOf(key);
    return index >= 0 ? row.stats[index] : undefined;
  };
  const out: Record<string, number> = {};
  const setNum = (key: string, raw: unknown) => {
    const value = num(raw);
    if (value !== undefined) out[key] = value;
  };
  setNum("pts", get("points"));
  setNum("reb", get("rebounds"));
  setNum("ast", get("assists"));
  setNum("tov", get("turnovers"));
  const minutes = get("minutes");
  if (typeof minutes === "string") {
    const parsed = Number(minutes.split(":")[0]);
    if (Number.isFinite(parsed)) out.min = parsed;
  } else if (typeof minutes === "number") {
    out.min = minutes;
  }
  const tpm = splitMadeAtt(get("threePointFieldGoalsMade-threePointFieldGoalsAttempted"));
  if (tpm) {
    out.tpm = tpm[0];
    out.tpa = tpm[1];
  }
  const fgm = splitMadeAtt(get("fieldGoalsMade-fieldGoalsAttempted"));
  if (fgm && tpm) out.tpm2 = Math.max(0, fgm[0] - tpm[0]);
  const blk = num(get("blocks"));
  if (blk !== undefined) out.blk = blk;
  const stl = num(get("steals"));
  if (stl !== undefined) out.stl = stl;
  return out;
}

/* ————————————————————— Priming (com limite de concorrência) ————————————————————— */

export function createLimiter(limit: number) {
  let active = 0;
  const queue: (() => void)[] = [];
  const run = async <T>(task: () => Promise<T>): Promise<T> => {
    if (active >= limit) await new Promise<void>((resolve) => queue.push(resolve));
    active++;
    try {
      return await task();
    } finally {
      active--;
      queue.shift()?.();
    }
  };
  return run;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Avisos sem spam: uma vez por chave enquanto o processo vive. */
const warned = new Set<string>();
export function warnOnce(key: string, message: string, error?: unknown): void {
  if (warned.has(key)) return;
  warned.add(key);
  console.error(message, error ?? "");
}

export interface TeamGamesInput {
  teamId: string;
  teamAbbr: string;
  sport: "football" | "basketball";
  espnId?: string;
  games: RealGame[];
}

export function resolveTeamEspn(teamId: string): { sport: "football" | "basketball"; espnId?: string } | null {
  if (teamId.startsWith("nba-")) {
    try {
      getNbaTeam(teamId);
      return { sport: "basketball", espnId: undefined };
    } catch {
      return null;
    }
  }
  const team = TEAM_MAP.get(teamId);
  if (!team) return null;
  return { sport: "football", espnId: localToEspnId(teamId) };
}

function teamAbbrOf(teamId: string): string {
  if (teamId.startsWith("nba-")) {
    try {
      return getNbaTeam(teamId).abbr;
    } catch {
      return "";
    }
  }
  return TEAM_MAP.get(teamId)?.abbr ?? "";
}

function matchSideAbbr(summaryAbbr: string, teamAbbr: string): boolean {
  return nbaAlias(summaryAbbr) === nbaAlias(teamAbbr);
}

/**
 * Preenche o cache de stats reais dos jogos listados.
 * Futebol: chutes, alvo, escanteios, faltas, impedimentos, cartões,
 * defesas, desarmes (+ espelhos do adversário).
 * NBA: rebotes/assistências do time + linha por atleta.
 */
export async function primeTeamGames(input: TeamGamesInput): Promise<number> {
  const limit = createLimiter(8);
  let primed = 0;
  const unique = new Map<string, RealGame>();
  for (const game of input.games) {
    if (game.espnEventId && game.espnSlug) unique.set(game.espnEventId, game);
  }
  await Promise.all(
    [...unique.values()].map((game) =>
      limit(async () => {
        const summary = await espnEventSummary(input.sport, game.espnSlug!, game.espnEventId!);
        if (!summary) return;
        const side = summary.teams.find((t) =>
          input.espnId ? t.espnId === String(input.espnId) : matchSideAbbr(t.abbr, input.teamAbbr),
        );
        const opp = summary.teams.find((t) => t !== side);
        if (!side) return;
        const isHomePerspective = game.home;
        const myScore = isHomePerspective ? game.scoreFor : game.scoreAgainst;
        const values: Record<string, number> = {};
        const players = new Map<string, Record<string, number>>();

        if (input.sport === "football") {
          const get = (name: string): number | undefined => {
            const value = side.stats[name];
            return typeof value === "number" && Number.isFinite(value) ? value : undefined;
          };
          const set = (key: string, value: number | undefined) => {
            if (value !== undefined) values[key] = value;
          };
          set("totalShots", get("totalShots"));
          set("shotsOnTarget", get("shotsOnTarget"));
          set("corners", get("wonCorners"));
          set("foulsCommitted", get("foulsCommitted"));
          set("offsides", get("offsides"));
          set("yellowCards", get("yellowCards"));
          set("goalkeeperSaves", get("saves"));
          set("tackles", get("totalTackles"));
          const oppStat = (name: string): number | undefined => {
            const value = opp?.stats[name];
            return typeof value === "number" && Number.isFinite(value) ? value : undefined;
          };
          set("cornersAgainst", oppStat("wonCorners"));
          set("foulsSuffered", oppStat("foulsCommitted"));
          set("yellowCardsProvoked", oppStat("yellowCards"));
          if (myScore !== undefined) values.goalsFor = myScore;
          const oppScore = isHomePerspective ? game.scoreAgainst : game.scoreFor;
          if (oppScore !== undefined) values.goalsAgainst = oppScore;
        } else {
          if (myScore !== undefined) values.teamPts = myScore;
          let reb = 0;
          let ast = 0;
          let found = false;
          for (const row of playerRows(summary, side.abbr)) {
            const r = Number(row.stats[row.keys.indexOf("rebounds")] ?? NaN);
            const a = Number(row.stats[row.keys.indexOf("assists")] ?? NaN);
            if (Number.isFinite(r)) {
              reb += r;
              found = true;
            }
            if (Number.isFinite(a)) {
              ast += a;
              found = true;
            }
          }
          if (found) {
            values.teamReb = Math.round(reb);
            values.teamAst = Math.round(ast);
          }
          for (const row of playerRows(summary, side.abbr)) {
            players.set(foldAthleteName(row.name), nbaPlayerValues(row));
          }
        }
        primeGameStats(input.teamId, game.date, { values, players });
        primed++;
      }),
    ),
  );
  return primed;
}

/** Prime para vários times (histórico já resolvido). Concorrência limitada p/ não agredir a ESPN. */
export async function primeHistories(teamGames: Map<string, RealGame[]>): Promise<number> {
  const limit = createLimiter(4);
  let total = 0;
  await Promise.all(
    [...teamGames.entries()].map(([teamId, games]) =>
      limit(async () => {
        const resolved = resolveTeamEspn(teamId);
        if (!resolved) return;
        total += await primeTeamGames({
          teamId,
          teamAbbr: teamAbbrOf(teamId),
          sport: resolved.sport,
          espnId: resolved.espnId,
          games,
        });
      }),
    ),
  );
  return total;
}
