/**
 * GS Stats — cliente ESPN (sem chave, dados reais).
 * Placar, agenda, classificação e histórico de confrontos vêm daqui quando a
 * liga está mapeada; fora disso o mock engine assume (fallback honesto).
 *
 * server-only: usa fetch direto + cache em memória com TTL.
 */
import { execFile } from "node:child_process";
import teamLogos from "../lib/data/team-logos.json";

/* ————————————————————— Ligas mapeadas ————————————————————— */

export interface EspnLeagueRef {
  sport: "football" | "basketball";
  slug: string;
}

/** Liga local → ESPN. Só ligas com cobertura ESPN retornam dados reais. */
export const ESPN_LEAGUES: Record<string, EspnLeagueRef> = {
  "premier-league": { sport: "football", slug: "eng.1" },
  "championship": { sport: "football", slug: "eng.2" },
  "la-liga": { sport: "football", slug: "esp.1" },
  "serie-a": { sport: "football", slug: "ita.1" },
  "bundesliga": { sport: "football", slug: "ger.1" },
  "ligue-1": { sport: "football", slug: "fra.1" },
  "brasileirao": { sport: "football", slug: "bra.1" },
  "eredivisie": { sport: "football", slug: "ned.1" },
  "liga-portugal": { sport: "football", slug: "por.1" },
  "mls": { sport: "football", slug: "usa.1" },
  "liga-mx": { sport: "football", slug: "mex.1" },
  "argentina-primera": { sport: "football", slug: "arg.1" },
  "saudi-pro-league": { sport: "football", slug: "ksa.1" },
  "scottish-premiership": { sport: "football", slug: "sco.1" },
  "belgian-pro-league": { sport: "football", slug: "bel.1" },
  "turkish-super-lig": { sport: "football", slug: "tur.1" },
  "champions-league": { sport: "football", slug: "uefa.champions" },
  "europa-league": { sport: "football", slug: "uefa.europa" },
  // Sem slug ESPN confirmado (mock cobre): "conference-league".
  "copa-libertadores": { sport: "football", slug: "conmebol.libertadores" },
  "copa-sudamericana": { sport: "football", slug: "conmebol.sudamericana" },
  "afc-champions-league": { sport: "football", slug: "afc.champions" },
  "concacaf-champions-cup": { sport: "football", slug: "concacaf.champions" },
  nba: { sport: "basketball", slug: "nba" },
};

export function espnLeagueOf(localLeagueId: string): EspnLeagueRef | undefined {
  return ESPN_LEAGUES[localLeagueId];
}

/* ————————————————————— Mapa de times ————————————————————— */

function buildEspnTeamMap(): Map<string, string> {
  const map = new Map<string, string>();
  const football = (teamLogos as { football?: Record<string, string> }).football ?? {};
  for (const [localId, url] of Object.entries(football)) {
    const match = String(url).match(/teamlogos\/soccer\/500\/(\d+)\.png/);
    if (match) map.set(match[1], localId);
  }
  return map;
}

const ESPN_ID_TO_LOCAL = buildEspnTeamMap();

export function localIdForEspnTeam(espnId: string | number): string | undefined {
  return ESPN_ID_TO_LOCAL.get(String(espnId));
}

/** ESPN id do clube local (para buscar o histórico real). */
export function localToEspnId(localId: string): string | undefined {
  for (const [espnId, local] of ESPN_ID_TO_LOCAL) {
    if (local === localId) return espnId;
  }
  return undefined;
}

/* ————————————————————— HTTP + cache ————————————————————— */

interface CacheEntry {
  at: number;
  data: unknown;
}

const ESPN_HEADERS = {
  // A ESPN bloqueia UAs genéricos (403) — usa fingerprint de navegador.
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "application/json",
  "Accept-Language": "en-US,en;q=0.9,pt-BR;q=0.8",
  Referer: "https://www.espn.com/",
};


/**
 * GET JSON via binario 'curl' do sistema.
 * Necessario so no endpoint de sumula: o WAF da ESPN bloqueia o fingerprint
 * TLS do Node (403), mas aceita o do curl/Schannel. URLs sao sempre
 * construidas internamente (sem input do usuario) e passadas como argv,
 * sem shell, sem risco de injecao.
 */
function curlJson<T>(url: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    execFile(
      "curl",
      [
        "-sS",
        "--compressed",
        "--max-time",
        "25",
        "-A",
        ESPN_HEADERS["User-Agent"],
        "-H",
        "Accept: application/json",
        "-H",
        "Referer: https://www.espn.com/",
        url,
      ],
      { timeout: 30000, maxBuffer: 8 * 1024 * 1024, windowsHide: true },
      (error: Error | null, stdout: string) => {
        if (error) {
          reject(new Error("curl falhou: " + error.message));
          return;
        }
        try {
          resolve(JSON.parse(stdout));
        } catch {
          reject(new Error("curl retornou JSON invalido (" + stdout.length + " bytes)"));
        }
      },
    );
  });
}

const cache = new Map<string, CacheEntry>();

function sleepSync(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function espnFetch<T>(path: string, ttlMs: number, retries = 1): Promise<T> {
  const url = `https://site.api.espn.com${path}`;
  const cached = cache.get(url);
  if (cached && Date.now() - cached.at < ttlMs) return cached.data as T;

  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleepSync(1500 * attempt);
    try {
      // curl: o WAF da ESPN bloqueia o fingerprint TLS do Node (403),
      // mas aceita o do curl/sistema.
      const data = await curlJson<T>(url);
      cache.set(url, { at: Date.now(), data });
      // Limite simples: evita crescimento infinito.
      if (cache.size > 400) {
        const first = cache.keys().next().value;
        if (first) cache.delete(first);
      }
      return data;
    } catch (error) {
      lastError = error;
      if (attempt >= retries) throw error;
    }
  }
  throw lastError;
}

async function espnWebFetch<T>(path: string, ttlMs: number, retries = 1): Promise<T> {
  const url = `https://site.web.api.espn.com${path}`;
  const cached = cache.get(url);
  if (cached && Date.now() - cached.at < ttlMs) return cached.data as T;
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleepSync(1500 * attempt);
    try {
      // curl: o WAF da ESPN bloqueia o fingerprint TLS do Node (403),
      // mas aceita o do curl/sistema.
      const data = await curlJson<T>(url);
      cache.set(url, { at: Date.now(), data });
      if (cache.size > 400) {
        const first = cache.keys().next().value;
        if (first) cache.delete(first);
      }
      return data;
    } catch (error) {
      lastError = error;
      if (attempt >= retries) throw error;
    }
  }
  throw lastError;
}

/* ————————————————————— Tipos normalizados ————————————————————— */

export interface EspnSide {
  espnId: string;
  abbr: string;
  name: string;
  shortName: string;
  logo: string;
  score?: number;
}

export interface EspnGame {
  eventId: string;
  leagueSlug: string;
  date: string;
  /** pre = agendado · in = ao vivo · post = encerrado */
  state: "pre" | "in" | "post";
  detail: string;
  minute?: number;
  home: EspnSide;
  away: EspnSide;
  venue?: string;
}

function numScore(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  if (typeof value === "object") {
    const record = value as { value?: unknown; displayValue?: unknown };
    const inner = record.value ?? record.displayValue;
    const parsed = Number(inner);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseMinute(sport: "football" | "basketball", detail: string): number | undefined {
  const text = detail.trim();
  if (sport === "football") {
    const match = text.match(/^(\d+)'/);
    if (match) return Math.min(90, Number(match[1]));
    if (/^(HT|Half)/i.test(text)) return 45;
    return undefined;
  }
  const match = text.match(/(\d+):(\d+)\s*-\s*(\d+)/);
  if (match) {
    const quarter = Math.min(4, Math.max(1, Number(match[3])));
    const remaining = Number(match[1]) + Number(match[2]) / 60;
    return Math.max(1, Math.min(48, Math.round((quarter - 1) * 12 + (12 - remaining))));
  }
  const endQuarter = text.match(/End of (\d)/i);
  if (endQuarter) return Math.min(48, Number(endQuarter[1]) * 12);
  if (/^Half/i.test(text)) return 24;
  return undefined;
}

function normalizeCompetitor(raw: {
  id?: string | number;
  team?: { id?: string | number; abbreviation?: string; displayName?: string; shortDisplayName?: string; logo?: string };
  score?: unknown;
  homeAway?: string;
}): EspnSide | null {
  const team = raw.team;
  if (!team?.id) return null;
  return {
    espnId: String(team.id),
    abbr: team.abbreviation ?? String(team.id),
    name: team.displayName ?? team.abbreviation ?? String(team.id),
    shortName: team.shortDisplayName ?? team.abbreviation ?? String(team.id),
    logo: team.logo ?? "",
    score: numScore(raw.score),
  };
}

interface EspnScoreboardEvent {
  id: string;
  date: string;
  name?: string;
  status?: { type?: { state?: string; detail?: string; shortDetail?: string } };
  competitions?: {
    venue?: { fullName?: string };
    status?: { type?: { state?: string; detail?: string; shortDetail?: string } };
    competitors?: Parameters<typeof normalizeCompetitor>[0][];
  }[];
}

function normalizeEvent(sport: "football" | "basketball", leagueSlug: string, event: EspnScoreboardEvent): EspnGame | null {
  const competition = event.competitions?.[0];
  const competitors = competition?.competitors ?? [];
  const homeRaw = competitors.find((c) => c.homeAway === "home");
  const awayRaw = competitors.find((c) => c.homeAway === "away");
  const home = homeRaw ? normalizeCompetitor(homeRaw) : null;
  const away = awayRaw ? normalizeCompetitor(awayRaw) : null;
  if (!home || !away || !event.date) return null;
  // O scoreboard expõe o status no topo do evento; o schedule, em competitions[0].
  const statusType = competition?.status?.type ?? event.status?.type;
  const rawState = statusType?.state ?? "pre";
  const state: EspnGame["state"] = rawState === "in" ? "in" : rawState === "post" ? "post" : "pre";
  const detail = statusType?.detail ?? statusType?.shortDetail ?? "";
  return {
    eventId: String(event.id),
    leagueSlug,
    date: event.date,
    state,
    detail,
    minute: state === "in" ? parseMinute(sport, detail) : undefined,
    home,
    away,
    venue: competition?.venue?.fullName,
  };
}

/* ————————————————————— API pública ————————————————————— */

function numStat(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && value !== "--") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

/** Placar da liga no dia (AAAAMMDD). TTL 5 min → atualiza sozinho. */
export async function espnScoreboard(sport: "football" | "basketball", leagueSlug: string, dateKey: string): Promise<EspnGame[]> {
  const compact = dateKey.replace(/-/g, "");
  const path =
    sport === "football"
      ? `/apis/site/v2/sports/soccer/${leagueSlug}/scoreboard?dates=${compact}`
      : `/apis/site/v2/sports/basketball/${leagueSlug}/scoreboard?dates=${compact}`;
  const payload = await espnFetch<{ events?: EspnScoreboardEvent[] }>(path, 5 * 60_000);
  return (payload.events ?? [])
    .map((event) => normalizeEvent(sport, leagueSlug, event))
    .filter((game): game is EspnGame => Boolean(game));
}

/** Histórico real do time (mais recentes primeiro). TTL 6 h. */
export async function espnTeamSchedule(
  sport: "football" | "basketball",
  leagueSlug: string,
  espnTeamId: string | number,
  options: { season?: string } = {},
): Promise<EspnGame[]> {
  const season = options.season ? `?season=${options.season}` : "";
  const path =
    sport === "football"
      ? `/apis/site/v2/sports/soccer/${leagueSlug}/teams/${espnTeamId}/schedule${season}`
      : `/apis/site/v2/sports/basketball/${leagueSlug}/teams/${espnTeamId}/schedule${season}`;
  const payload = await espnFetch<{ events?: EspnScoreboardEvent[] }>(path, 6 * 60 * 60_000);
  const games = (payload.events ?? [])
    .map((event) => normalizeEvent(sport, leagueSlug, event))
    .filter((game): game is EspnGame => Boolean(game))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return games;
}

export interface EspnStandingRow {
  espnId: string;
  abbr: string;
  name: string;
  logo: string;
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  // NBA
  pct?: number;
  ppg?: number;
  streak?: number;
}

/** Classificação real da liga. TTL 1 h. */
export async function espnStandings(sport: "football" | "basketball", leagueSlug: string): Promise<EspnStandingRow[]> {
  const path =
    sport === "football"
      ? `/apis/v2/sports/soccer/${leagueSlug}/standings`
      : `/apis/v2/sports/basketball/${leagueSlug}/standings`;
  const payload = await espnWebFetch<{ children?: { standings?: { entries?: unknown[] } }[]; standings?: { entries?: unknown[] } }>(path, 60 * 60_000);
  const groups = payload.children ?? (payload.standings ? [payload] : []);
  const entries = groups.flatMap((group) => group.standings?.entries ?? []);
  const rows: EspnStandingRow[] = [];
  for (const entry of entries as {
    team?: { id?: string | number; abbreviation?: string; displayName?: string; logos?: { href?: string }[] };
    stats?: { name?: string; value?: number; displayValue?: string }[];
  }[]) {
    if (!entry.team?.id) continue;
    const stat = (name: string): number => {
      const found = entry.stats?.find((s) => s.name === name);
      return typeof found?.value === "number" ? found.value : 0;
    };
    rows.push({
      espnId: String(entry.team.id),
      abbr: entry.team.abbreviation ?? "?",
      name: entry.team.displayName ?? "?",
      logo: entry.team.logos?.[0]?.href ?? "",
      position: stat("rank") || rows.length + 1,
      played: stat("gamesPlayed"),
      won: stat("wins"),
      drawn: stat("ties"),
      lost: stat("losses"),
      goalsFor: stat("pointsFor") || stat("goalsFor") || 0,
      goalsAgainst: stat("pointsAgainst") || stat("goalsAgainst") || 0,
      points: stat("points"),
      pct: stat("winPercent") || undefined,
      ppg: stat("avgPointsFor") || undefined,
      streak: stat("streak") || undefined,
    });
  }
  rows.sort((a, b) => a.position - b.position);
  return rows;
}

/* ————————————————————— Súmula do jogo (estatísticas reais) ————————————————————— */

export interface EspnSummaryTeam {
  espnId: string;
  abbr: string;
  /** Estatísticas brutas da ESPN ( nomes originais, ex.: totalShots, wonCorners ). */
  stats: Record<string, number>;
}

export interface EspnSummaryPlayer {
  name: string;
  teamAbbr: string;
  /** Valores brutos na ordem das chaves (NBA: minutes, points, FG "10-17", 3PT, FT, rebounds, assists, ...). */
  keys: string[];
  stats: (string | number)[];
}

export interface EspnSummary {
  eventId: string;
  teams: EspnSummaryTeam[];
  players: EspnSummaryPlayer[];
}

interface EspnSummaryPayload {
  boxscore?: {
    teams?: {
      team?: { id?: string | number; abbreviation?: string };
      statistics?: { name?: string; value?: number; displayValue?: string | number }[];
    }[];
    players?: {
      team?: { abbreviation?: string };
      statistics?: { name?: string; keys?: string[]; athletes?: { athlete?: { displayName?: string }; stats?: (string | number)[] }[] }[];
    }[];
  };
}

function normalizeSummary(sport: "football" | "basketball", eventId: string, payload: EspnSummaryPayload): EspnSummary {
  const boxscore = payload.boxscore;
  const teams: EspnSummaryTeam[] = (boxscore?.teams ?? []).map((row) => {
    const stats: Record<string, number> = {};
    for (const stat of row.statistics ?? []) {
      if (!stat.name) continue;
      const value = numStat(stat.value ?? stat.displayValue);
      if (value !== undefined) stats[stat.name] = value;
    }
    return { espnId: String(row.team?.id ?? ""), abbr: row.team?.abbreviation ?? "?", stats };
  });
  const players: EspnSummaryPlayer[] = [];
  for (const section of boxscore?.players ?? []) {
    const teamAbbr = section.team?.abbreviation ?? "?";
    for (const group of section.statistics ?? []) {
      const keys = group.keys ?? [];
      if (!keys.length) continue;
      for (const athlete of group.athletes ?? []) {
        const name = athlete.athlete?.displayName;
        if (!name || !athlete.stats?.length) continue;
        players.push({ name, teamAbbr, keys, stats: athlete.stats });
      }
    }
  }
  return { eventId: String(eventId), teams, players };
}

const summaryMemory = new Map<string, { at: number; data: EspnSummary }>();
const SUMMARY_TTL = 24 * 60 * 60_000;
const SUMMARY_DB_TTL = 30 * 24 * 60 * 60_000;
const summaryInflight = new Map<string, Promise<EspnSummary | null>>();

async function readSummaryCache(key: string): Promise<EspnSummary | null> {
  try {
    const { prisma } = await import("@/lib/db");
    const row = await prisma.metricSnapshot.findFirst({
      where: { kind: "espn-summary", key },
      orderBy: { createdAt: "desc" },
    });
    if (!row) return null;
    if (Date.now() - new Date(row.createdAt).getTime() > SUMMARY_DB_TTL) return null;
    return JSON.parse(row.payload) as EspnSummary;
  } catch {
    return null;
  }
}

async function writeSummaryCache(key: string, data: EspnSummary): Promise<void> {
  try {
    const { prisma } = await import("@/lib/db");
    await prisma.metricSnapshot.create({ data: { kind: "espn-summary", key, payload: JSON.stringify(data) } });
  } catch {
    /* cache é opcional — o fetch ao vivo continua valendo */
  }
}

/**
 * Súmula real do confronto (placar detalhado por time e por atleta).
 * Cache em memória (24 h) + SQLite (30 d): após o warmup, leitura é instantânea.
 */
export function espnEventSummary(sport: "football" | "basketball", leagueSlug: string, eventId: string | number): Promise<EspnSummary | null> {  const key = `${sport}:${leagueSlug}:${eventId}`;
  const cached = summaryMemory.get(key);
  if (cached && Date.now() - cached.at < SUMMARY_TTL) return Promise.resolve(cached.data);
  const inflight = summaryInflight.get(key);
  if (inflight) return inflight;
  const task = (async (): Promise<EspnSummary | null> => {
    try {
      const stored = await readSummaryCache(key);
      if (stored) {
        summaryMemory.set(key, { at: Date.now(), data: stored });
        return stored;
      }
      const path =
        sport === "football"
          ? `/apis/site/v2/sports/soccer/${leagueSlug}/summary?event=${eventId}`
          : `/apis/site/v2/sports/basketball/${leagueSlug}/summary?event=${eventId}`;
      // Uma nova tentativa com intervalo: 403s esporádicos costumam ser rate-limit transitório.
      let payload: EspnSummaryPayload | null = null;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 2500));
        try {
          payload = await curlJson<EspnSummaryPayload>(`https://site.api.espn.com${path}`);
          break;
        } catch (error) {
          lastError = error;
        }
      }
      if (!payload) throw lastError ?? new Error("sem resposta da súmula");
      const data = normalizeSummary(sport, String(eventId), payload);
      summaryMemory.set(key, { at: Date.now(), data });
      void writeSummaryCache(key, data);
      return data;
    } catch (error) {
      console.error(`[sportsApi] súmula ESPN falhou (${key}):`, error);
      return null;
    } finally {
      summaryInflight.delete(key);
    }
  })();
  summaryInflight.set(key, task);
  return task;
}
