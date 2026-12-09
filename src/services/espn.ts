/**
 * GS Stats — cliente ESPN (sem chave, dados reais).
 * Placar, agenda, classificação e histórico de confrontos vêm daqui quando a
 * liga está mapeada; fora disso o mock engine assume (fallback honesto).
 *
 * server-only: usa fetch direto + cache em memória com TTL.
 */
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

const cache = new Map<string, CacheEntry>();

async function espnFetch<T>(path: string, ttlMs: number): Promise<T> {
  const url = `https://site.api.espn.com${path}`;
  const cached = cache.get(url);
  if (cached && Date.now() - cached.at < ttlMs) return cached.data as T;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: ESPN_HEADERS,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`ESPN ${response.status} em ${path}`);
    const data = (await response.json()) as T;
    cache.set(url, { at: Date.now(), data });
    // Limite simples: evita crescimento infinito.
    if (cache.size > 400) {
      const first = cache.keys().next().value;
      if (first) cache.delete(first);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function espnWebFetch<T>(path: string, ttlMs: number): Promise<T> {
  const url = `https://site.web.api.espn.com${path}`;
  const cached = cache.get(url);
  if (cached && Date.now() - cached.at < ttlMs) return cached.data as T;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: ESPN_HEADERS,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`ESPN ${response.status} em ${path}`);
    const data = (await response.json()) as T;
    cache.set(url, { at: Date.now(), data });
    if (cache.size > 400) {
      const first = cache.keys().next().value;
      if (first) cache.delete(first);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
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
