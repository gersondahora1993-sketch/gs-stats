/**
 * GS Stats — Camada de integração de dados esportivos.
 *
 * A UI NUNCA fala com provedores externos diretamente: consome `sportsApi`.
 * Fonte primária: ESPN (sem chave — jogos, placares, classificação e
 * histórico real, atualizados sozinhos via TTL). Sem rede ou fora da
 * cobertura ESPN, o mock engine determinístico assume (fallback honesto).
 * Com chaves (`API_FOOTBALL_KEY`, `BALLDONTLIE_API_KEY`), ativa camadas
 * premium: stats reais por jogador.
 */
import type {
  AnalysisCard,
  BestBet,
  Fixture,
  FixtureStatus,
  League,
  LeagueStanding,
  LiveEvent,
  LiveSnapshot,
  NbaStanding,
  RealGame,
  RecentResult,
  Sport,
  SportsProviderInfo,
} from "@/lib/types";
import { LEAGUES, LEAGUE_MAP } from "@/lib/data/leagues";
import { NBA_LEAGUE_BADGE, NBA_TEAMS, getNbaTeam } from "@/lib/data/nba";
import { TEAM_MAP } from "@/lib/data/football-teams";
import { getRosterPlayer } from "@/lib/data/players";
import {
  buildFootballCard,
  buildNbaPlayerCard,
  buildNbaTeamCard,
  getBestBets,
  getCardById,
  getFixtures,
  getFootballCards,
  getLiveSnapshot,
  getNbaPlayerCards,
  getNbaStandings,
  getRecentResults,
  getStandings,
} from "@/lib/engine";
import { buildFootballPlayerCard } from "@/lib/engine/players";
import { spAddDays, spDateKey, spDateLabel, spTodayKey } from "@/lib/time";
import {
  ESPN_LEAGUES,
  espnLeagueOf,
  espnScoreboard,
  espnStandings,
  espnTeamSchedule,
  localIdForEspnTeam,
  localToEspnId,
  type EspnGame,
} from "./espn";
import { sampleOpponentCrest, extCrest } from "@/lib/fixture-teams";
import type { NbaGameLine } from "@/lib/engine/samples";

export type ProviderId = "mock" | "api-football" | "sportmonks" | "balldontlie" | "nba-stats";

export interface SportsProvider {
  readonly info: SportsProviderInfo;
  listLeagues(sport: Sport): Promise<League[]>;
  listFixtures(params: { sport: Sport; date?: string; leagueId?: string }): Promise<Fixture[]>;
  liveSnapshot(): Promise<LiveSnapshot>;
  bestBets(sport: Sport, limit: number): Promise<BestBet[]>;
  card(id: string, line?: number): Promise<AnalysisCard | null>;
}

/* ————————————————————— Mock (padrão) ————————————————————— */

class MockProvider implements SportsProvider {
  readonly info: SportsProviderInfo = {
    id: "mock",
    name: "GS Mock Engine",
    docs: "Motor determinístico interno — sem chave de API",
    sports: ["football", "basketball"],
    requiresKey: false,
    envKey: "—",
    active: true,
  };

  async listLeagues(sport: Sport): Promise<League[]> {
    if (sport === "football") return LEAGUES;
    return [
      {
        id: "nba",
        name: "NBA",
        shortName: "NBA",
        country: "Estados Unidos",
        countryCode: "USA",
        confederation: "NBA",
        tier: 1,
        type: "league",
        sport: "basketball",
        phase: "Temporada Regular",
        badge: NBA_LEAGUE_BADGE,
        priority: 100,
      },
    ];
  }

  async listFixtures(params: { sport: Sport; date?: string; leagueId?: string }): Promise<Fixture[]> {
    return getFixtures({ sport: params.sport, leagueId: params.leagueId });
  }

  async liveSnapshot(): Promise<LiveSnapshot> {
    return getLiveSnapshot();
  }

  async bestBets(sport: Sport, limit: number): Promise<BestBet[]> {
    return getBestBets(sport, limit);
  }

  async card(id: string, line?: number): Promise<AnalysisCard | null> {
    return getCardById(id, line);
  }
}

/* ————————————————————— API-Football ————————————————————— */

interface ApiFootballFixture {
  fixture: { id: number; date: string; status: { short: string; elapsed: number | null }; venue: { name: string | null } };
  league: { id: number; name: string; country: string; round: string; logo: string };
  teams: { home: { id: number; name: string; logo: string }; away: { id: number; name: string; logo: string } };
  goals: { home: number | null; away: number | null };
}

class ApiFootballProvider implements SportsProvider {
  private readonly baseUrl = process.env.API_FOOTBALL_BASE_URL ?? "https://v3.football.api-sports.io";
  readonly info: SportsProviderInfo = {
    id: "api-football",
    name: "API-Football",
    docs: "https://www.api-football.com/documentation-v3",
    sports: ["football"],
    requiresKey: true,
    envKey: "API_FOOTBALL_KEY",
    active: true,
  };

  constructor(private readonly key: string) {}

  private async request<T>(path: string, params: Record<string, string>): Promise<T> {
    const query = new URLSearchParams(params).toString();
    const response = await fetch(`${this.baseUrl}${path}?${query}`, {
      headers: { "x-apisports-key": this.key },
      next: { revalidate: 30 },
    });
    if (!response.ok) throw new Error(`API-Football ${response.status}`);
    return (await response.json()) as T;
  }

  async listLeagues(sport: Sport): Promise<League[]> {
    if (sport !== "football") return [];
    const payload = await this.request<{ response: { league: { id: number; name: string; type: string; logo: string }; country: { name: string; code: string | null } }[] }>(
      "/leagues",
      { current: "true" },
    );
    return payload.response.map((row, index) => ({
      id: `af-${row.league.id}`,
      name: row.league.name,
      shortName: row.league.name,
      country: row.country.name,
      countryCode: row.country.code ?? "—",
      confederation: "—",
      tier: 1,
      type: row.league.type === "Cup" ? "cup" : "league",
      sport: "football",
      phase: "Temporada",
      badge: { kind: "league", initials: row.league.name.slice(0, 3).toUpperCase(), primary: "#1F2937", secondary: "#F59E0B", pattern: "ring" },
      priority: 100 - index,
    }));
  }

  async listFixtures(params: { sport: Sport; date?: string; leagueId?: string }): Promise<Fixture[]> {
    if (params.sport !== "football") return [];
    const date = params.date ?? spTodayKey();
    const payload = await this.request<{ response: ApiFootballFixture[] }>("/fixtures", { date });
    return payload.response.map((row) => ({
      id: `af-${row.fixture.id}`,
      sport: "football",
      leagueId: `af-${row.league.id}`,
      homeId: `af-${row.teams.home.id}`,
      awayId: `af-${row.teams.away.id}`,
      kickoff: row.fixture.date,
      venue: row.fixture.venue.name ?? "—",
      status:
        ["1H", "2H", "HT", "ET", "P", "LIVE"].includes(row.fixture.status.short)
          ? "live"
          : ["FT", "AET", "PEN"].includes(row.fixture.status.short)
            ? "finished"
            : "scheduled",
      minute: row.fixture.status.elapsed ?? undefined,
      scoreHome: row.goals.home ?? undefined,
      scoreAway: row.goals.away ?? undefined,
    }));
  }

  async liveSnapshot(): Promise<LiveSnapshot> {
    const payload = await this.request<{ response: ApiFootballFixture[] }>("/fixtures", { live: "all" });
    const now = new Date();
    return {
      generatedAt: now.toISOString(),
      tick: Math.floor(now.getTime() / 1000),
      events: payload.response.map((row) => ({
        fixtureId: `af-${row.fixture.id}`,
        sport: "football",
        label: row.league.name,
        home: row.teams.home.name,
        away: row.teams.away.name,
        homeScore: row.goals.home ?? 0,
        awayScore: row.goals.away ?? 0,
        minute: row.fixture.status.elapsed ?? 0,
        period: `${row.fixture.status.elapsed ?? 0}'`,
        status: "live" as const,
        progress: Math.min(100, Math.round(((row.fixture.status.elapsed ?? 0) / 90) * 100)),
        stats: [],
      })),
    };
  }

  async bestBets(): Promise<BestBet[]> {
    // O ranking é calculado pelo engine GS, não pelo fornecedor.
    return getBestBets("football", 8);
  }

  async card(id: string, line?: number): Promise<AnalysisCard | null> {
    // Cards continuam vindo do engine analítico; o provider alimenta a matéria-prima.
    return getCardById(id, line);
  }
}

/* ————————————————————— BallDontLie (NBA) ————————————————————— */

interface BdlPlayer {
  id: number;
  first_name: string;
  last_name: string;
  position: string | null;
  team: { id: number; abbreviation: string; city: string; name: string } | null;
}

class BallDontLieProvider implements SportsProvider {
  private readonly baseUrl = process.env.BALLDONTLIE_BASE_URL ?? "https://api.balldontlie.io/v1";
  readonly info: SportsProviderInfo = {
    id: "balldontlie",
    name: "BallDontLie",
    docs: "https://docs.balldontlie.io",
    sports: ["basketball"],
    requiresKey: true,
    envKey: "BALLDONTLIE_API_KEY",
    active: true,
  };

  constructor(private readonly key: string) {}

  async request<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    const query = new URLSearchParams(params).toString();
    const response = await fetch(`${this.baseUrl}${path}${query ? `?${query}` : ""}`, {
      headers: { Authorization: this.key },
      next: { revalidate: 30 },
    });
    if (!response.ok) throw new Error(`BallDontLie ${response.status}`);
    return (await response.json()) as T;
  }

  async listLeagues(): Promise<League[]> {
    return [
      {
        id: "nba",
        name: "NBA",
        shortName: "NBA",
        country: "Estados Unidos",
        countryCode: "USA",
        confederation: "NBA",
        tier: 1,
        type: "league",
        sport: "basketball",
        phase: "Temporada Regular",
        badge: NBA_LEAGUE_BADGE,
        priority: 100,
      },
    ];
  }

  async listFixtures(): Promise<Fixture[]> {
    // BallDontLie expõe /games, mas os ids externos não mapeiam para o
    // elenco/cards locais — retorna vazio (fallback honesto) em vez de mock.
    return [];
  }

  async liveSnapshot(): Promise<LiveSnapshot> {
    return getLiveSnapshot();
  }

  async bestBets(sport: Sport, limit: number): Promise<BestBet[]> {
    return getBestBets(sport, limit);
  }

  async card(id: string, line?: number): Promise<AnalysisCard | null> {
    return getCardById(id, line);
  }

  /** Exemplo de normalização de elenco — usado por scripts de ingestão. */
  async players(): Promise<BdlPlayer[]> {
    const payload = await this.request<{ data: BdlPlayer[] }>("/players", { per_page: "100" });
    return payload.data;
  }
}

/* ————————————————————— Sportmonks ————————————————————— */

class SportmonksProvider implements SportsProvider {
  readonly info: SportsProviderInfo = {
    id: "sportmonks",
    name: "Sportmonks",
    docs: "https://docs.sportmonks.com/football",
    sports: ["football"],
    requiresKey: true,
    envKey: "SPORTMONKS_API_KEY",
    active: true,
  };

  constructor(private readonly key: string) {}

  private async request<T>(path: string): Promise<T> {
    const base = process.env.SPORTMONKS_BASE_URL ?? "https://api.sportmonks.com/v3/football";
    const response = await fetch(`${base}${path}${path.includes("?") ? "&" : "?"}api_token=${this.key}`, {
      next: { revalidate: 30 },
    });
    if (!response.ok) throw new Error(`Sportmonks ${response.status}`);
    return (await response.json()) as T;
  }

  async listLeagues(): Promise<League[]> {
    const payload = await this.request<{ data: { id: number; name: string; country: { name: string }; image_path: string }[] }>(
      "/leagues?include=country",
    );
    return payload.data.map((row, index) => ({
      id: `sm-${row.id}`,
      name: row.name,
      shortName: row.name,
      country: row.country?.name ?? "—",
      countryCode: "—",
      confederation: "—",
      tier: 1,
      type: "league",
      sport: "football",
      phase: "Temporada",
      badge: { kind: "league", initials: row.name.slice(0, 3).toUpperCase(), primary: "#111827", secondary: "#F59E0B", pattern: "ring" },
      priority: 100 - index,
    })) as League[];
  }

  async listFixtures(): Promise<Fixture[]> {
    // Sportmonks tem outro modelo de ids — sem mapeamento local, retorna
    // vazio (fallback honesto) em vez de mock disfarçado de real.
    return [];
  }

  async liveSnapshot(): Promise<LiveSnapshot> {
    return getLiveSnapshot();
  }

  async bestBets(sport: Sport, limit: number): Promise<BestBet[]> {
    return getBestBets(sport, limit);
  }

  async card(id: string, line?: number): Promise<AnalysisCard | null> {
    return getCardById(id, line);
  }
}

/* ————————————————————— Camada real (ESPN, sem chave) ————————————————————— */

/** Registro de fixtures reais servidas nesta instância (para abrir /jogo/espn-*). */
const fixtureStore = new Map<string, Fixture>();

function espnStateToStatus(state: EspnGame["state"]): FixtureStatus {
  return state === "in" ? "live" : state === "post" ? "finished" : "scheduled";
}

function toFixture(game: EspnGame, localLeagueId: string, sport: Sport): Fixture {
  const homeLocal = localIdForEspnTeam(game.home.espnId);
  const awayLocal = localIdForEspnTeam(game.away.espnId);
  const homeId = sport === "basketball" ? nbaLocalId(game.home.abbr) ?? `ext-${game.home.espnId}` : (homeLocal ?? `ext-${game.home.espnId}`);
  const awayId = sport === "basketball" ? nbaLocalId(game.away.abbr) ?? `ext-${game.away.espnId}` : (awayLocal ?? `ext-${game.away.espnId}`);
  const status = espnStateToStatus(game.state);
  return {
    id: `espn-${game.eventId}`,
    sport,
    leagueId: localLeagueId,
    homeId,
    awayId,
    kickoff: game.date,
    venue: game.venue ?? "—",
    status,
    minute: game.minute,
    scoreHome: game.home.score,
    scoreAway: game.away.score,
    homeName: game.home.name,
    awayName: game.away.name,
    homeAbbr: game.home.abbr,
    awayAbbr: game.away.abbr,
    homeLogo: game.home.logo || undefined,
    awayLogo: game.away.logo || undefined,
  };
}

/** Siglas ESPN → sigla local (a ESPN usa abreviações próprias em alguns times). */
const NBA_ABBR_ALIASES: Record<string, string> = {
  NY: "NYK",
  GS: "GSW",
  NO: "NOP",
  SA: "SAS",
  WSH: "WAS",
  UTAH: "UTA",
};

function nbaLocalId(abbr: string): string | undefined {
  const normalized = (NBA_ABBR_ALIASES[abbr.toUpperCase()] ?? abbr).toUpperCase();
  const team = NBA_TEAMS.find((t) => t.abbr.toUpperCase() === normalized);
  return team?.id;
}

function espnLocalLeagues(sport?: Sport, leagueId?: string): { localId: string; sport: Sport; slug: string }[] {
  return Object.entries(ESPN_LEAGUES)
    .filter(([localId, ref]) => (!sport || ref.sport === sport) && (!leagueId || localId === leagueId))
    .map(([localId, ref]) => ({ localId, sport: ref.sport, slug: ref.slug }));
}

/** Fixtures reais (ESPN) + mock só nas ligas sem cobertura ESPN. Atualiza sozinho via TTL. */
const boardLimit = createLimiter(6);

async function realFixtures(params: { sport?: Sport; date?: string; leagueId?: string; now?: Date }): Promise<{ fixtures: Fixture[]; real: boolean }> {
  const now = params.now ?? new Date();
  const dateKey = params.date ?? spDateKey(now);
  const entries = espnLocalLeagues(params.sport, params.leagueId);
  const covered = new Set<string>();
  const real: Fixture[] = [];

  await Promise.all(
    entries.map(({ localId, sport, slug }) =>
      boardLimit(async () => {
        try {
          const games = await espnScoreboard(sport, slug, dateKey);
          // Liga coberta pela ESPN com resposta válida: vale o dado real,
          // MESMO quando vazio (dia sem jogos = grade em branco, honesto).
          // O mock só entra se a ESPN falhar (catch abaixo).
          covered.add(localId);
          for (const game of games) {
            const fixture = toFixture(game, localId, sport);
            real.push(fixture);
            fixtureStore.set(fixture.id, fixture);
          }
        } catch (error) {
          warnOnce(`sb:${slug}:${dateKey}`, `[sportsApi] ESPN falhou (${slug}/${dateKey}), mock assume`, error);
        }
      }),
    ),
  );

  // Mock somente onde a ESPN não cobriu (ou falhou).
  const mock = getFixtures({ sport: params.sport, leagueId: params.leagueId, now: params.date ? refNoon(params.date) : now }).filter(
    (fixture) => !covered.has(fixture.leagueId),
  );
  for (const fixture of mock) fixtureStore.set(fixture.id, fixture);

  const fixtures = [...real, ...mock].sort((a, b) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime());
  return { fixtures, real: real.length > 0 };
}

function refNoon(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

/** Histórico real do time (jogos encerrados, mais antigo → mais recente). */
export async function realTeamHistory(localTeamId: string, count = 20): Promise<RealGame[] | null> {
  try {
    if (localTeamId.startsWith("nba-")) {
      const team = getNbaTeam(localTeamId);
      const espnId = await nbaEspnId(team.abbr);
      if (!espnId) return null;
      const games = await espnTeamSchedule("basketball", "nba", espnId);
      return toRealGames(games, String(espnId), count, "basketball").filter((game) => game.scoreFor !== undefined);
    }
    const team = TEAM_MAP.get(localTeamId);
    const ref = team ? espnLeagueOf(team.leagueId) : undefined;
    if (!team || !ref) return null;
    const espnId = localToEspnId(localTeamId);
    if (!espnId) return null;
    // Um clube joga várias competições em paralelo (ex.: Premier League no fim
    // de semana + Champions no meio da semana). Busca o calendário em TODAS
    // as competições ESPN da confederação do clube e mescla por data — sem
    // isso, jogos europeus nunca entravam no histórico (ex.: Man Utd 1x1
    // RB Leipzig pela Champions ficava de fora das estatísticas do clube).
    const slugs = new Set<string>([ref.slug]);
    const confed = LEAGUE_MAP.get(team.leagueId)?.confederation;
    if (confed) {
      for (const league of LEAGUES) {
        if (league.type === "cup" && league.confederation === confed) {
          const cup = espnLeagueOf(league.id);
          if (cup && cup.sport === ref.sport) slugs.add(cup.slug);
        }
      }
    }
    const all: EspnGame[] = [];
    const schedLimit = createLimiter(3);
    await Promise.all(
      [...slugs].map((slug) =>
        schedLimit(async () => {
          try {
            all.push(...(await espnTeamSchedule(ref.sport, slug, espnId)));
          } catch (error) {
            warnOnce(`sched:${slug}`, `[sportsApi] schedule ESPN falhou (${slug}/${espnId})`, error);
          }
        }),
      ),
    );
    // Dedupe por evento (o mesmo jogo não se repete entre calendários).
    const seen = new Set<string>();
    const merged = all.filter((game) => (seen.has(game.eventId) ? false : (seen.add(game.eventId), true)));
    return toRealGames(merged, espnId, count, "football").filter((game) => game.scoreFor !== undefined);
  } catch (error) {
    warnOnce(`hist:${localTeamId}`, `[sportsApi] histórico real falhou (${localTeamId})`, error);
    return null;
  }
}

function toRealGames(games: EspnGame[], espnTeamId: string, count: number, sport: "football" | "basketball"): RealGame[] {
  const past = games
    .filter((game) => game.state === "post")
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(-count);
  return past.map((game) => {
    const isHome = game.home.espnId === String(espnTeamId);
    const opp = isHome ? game.away : game.home;
    const scoreFor = isHome ? game.home.score : game.away.score;
    const scoreAgainst = isHome ? game.away.score : game.home.score;
    return {
      date: game.date,
      // IDs ESPN de futebol e NBA podem colidir numericamente. Nunca use o
      // mapa de futebol para adversário NBA (isso causava o 500 de jogadores).
      opponentId: sport === "basketball" ? nbaLocalId(opp.abbr) : localIdForEspnTeam(opp.espnId),
      opponentName: opp.name,
      opponentAbbr: opp.abbr,
      opponentLogo: opp.logo || undefined,
      home: isHome,
      scoreFor,
      scoreAgainst,
      espnEventId: game.eventId,
      espnSlug: game.leagueSlug,
    };
  });
}

const nbaEspnIdCache = new Map<string, string>();

async function nbaEspnId(abbr: string): Promise<string | undefined> {
  // O cache usa siglas ESPN; converte a sigla local antes de consultar.
  const reverse: Record<string, string> = {};
  for (const [espn, local] of Object.entries(NBA_ABBR_ALIASES)) reverse[local] = espn;
  const espnAbbr = (reverse[abbr.toUpperCase()] ?? abbr).toUpperCase();
  const cached = nbaEspnIdCache.get(espnAbbr);
  if (cached) return cached;
  try {
    const rows = await espnStandings("basketball", "nba");
    for (const row of rows) nbaEspnIdCache.set(row.abbr.toUpperCase(), row.espnId);
    return nbaEspnIdCache.get(espnAbbr);
  } catch {
    return undefined;
  }
}

/* ————————————————————— BDL: stats reais por jogador (com chave) ————————————————————— */

interface BdlStatRow {
  pts?: number;
  reb?: number;
  ast?: number;
  stl?: number;
  blk?: number;
  turnover?: number;
  fg3m?: number;
  fg3a?: number;
  min?: string;
  player?: { id?: number };
  team?: { id?: number; abbreviation?: string };
  game?: { id?: number; date?: string; home_team_id?: number; visitor_team_id?: number };
}

const bdlPlayerIdCache = new Map<string, number>();
const bdlLogsCache = new Map<string, { at: number; logs: NbaGameLine[] }>();
let bdlTeamsCache: { at: number; byId: Map<number, string> } | null = null;

async function bdlRequest<T>(path: string): Promise<T> {
  const key = process.env.BALLDONTLIE_API_KEY;
  if (!key) throw new Error("BALLDONTLIE_API_KEY ausente");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(`https://api.balldontlie.io/v1${path}`, {
      headers: { Authorization: key },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`BallDontLie ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Mapa id → sigla dos 30 times (BallDontLie). */
async function bdlTeamAbbr(teamId: number): Promise<string | undefined> {
  if (!bdlTeamsCache || Date.now() - bdlTeamsCache.at > 24 * 60 * 60_000) {
    const payload = await bdlRequest<{ data: { id: number; abbreviation: string }[] }>("/teams?per_page=30");
    const byId = new Map<number, string>();
    for (const team of payload.data ?? []) byId.set(team.id, team.abbreviation);
    bdlTeamsCache = { at: Date.now(), byId };
  }
  return bdlTeamsCache.byId.get(teamId);
}

async function bdlPlayerId(name: string): Promise<number | undefined> {
  const cached = bdlPlayerIdCache.get(name);
  if (cached) return cached;
  const payload = await bdlRequest<{ data: { id: number; first_name: string; last_name: string }[] }>(
    `/players?search=${encodeURIComponent(name)}&per_page=5`,
  );
  const found = payload.data?.[0]?.id;
  if (found) bdlPlayerIdCache.set(name, found);
  return found;
}

/** Game logs reais do atleta (BallDontLie). Null sem chave ou sem match. */
export async function bdlPlayerLogs(localPlayerId: string, playerName: string): Promise<NbaGameLine[] | null> {
  if (!process.env.BALLDONTLIE_API_KEY) return null;
  const cached = bdlLogsCache.get(localPlayerId);
  if (cached && Date.now() - cached.at < 6 * 60 * 60_000) return cached.logs;
  try {
    const bdlId = await bdlPlayerId(playerName);
    if (!bdlId) return null;
    const payload = await bdlRequest<{ data: BdlStatRow[] }>(`/stats?player_ids[]=${bdlId}&per_page=60&postseason=false`);
    const rows = (payload.data ?? []).filter((row) => row.game?.date);
    if (!rows.length) return null;
    const logs: NbaGameLine[] = [];
    for (const row of rows
      .sort((a, b) => new Date(a.game!.date!).getTime() - new Date(b.game!.date!).getTime())
      .slice(-20)) {
      const teamId = row.team?.id;
      const home = teamId !== undefined && teamId === row.game?.home_team_id;
      const oppId = home ? row.game?.visitor_team_id : row.game?.home_team_id;
      const oppAbbr = oppId !== undefined ? ((await bdlTeamAbbr(oppId)) ?? "") : "";
      const minutes = Number(String(row.min ?? "0").split(":")[0]) || 0;
      const pts = row.pts ?? 0;
      const reb = row.reb ?? 0;
      const ast = row.ast ?? 0;
      logs.push({
        date: new Date(row.game!.date!).toISOString(),
        opponentId: nbaLocalId(oppAbbr) ?? `ext-bdl-${oppAbbr || "opp"}`,
        opponentName: oppAbbr || "Adversário",
        opponentAbbr: oppAbbr || "—",
        opponentCrest: sampleOpponentCrest(nbaLocalId(oppAbbr), undefined, oppAbbr || "NBA"),
        home,
        pts,
        reb,
        ast,
        tpm: row.fg3m ?? 0,
        tpa: row.fg3a ?? 0,
        tpm2: Math.max(0, Math.round((pts - (row.fg3m ?? 0) * 3) / 2)),
        tov: row.turnover ?? 0,
        min: minutes,
      });
    }
    bdlLogsCache.set(localPlayerId, { at: Date.now(), logs });
    return logs;
  } catch (error) {
    console.error(`[sportsApi] BDL falhou (${playerName}):`, error);
    return null;
  }
}

/* ————————————————————— Resolução + fallback ————————————————————— */

const mock = new MockProvider();

/**
 * Modo dos dados: "demo" quando nenhuma chave premium está configurada.
 * Jogos, placares, classificação e histórico vêm da ESPN (tempo real) de
 * todo jeito; as chaves liberam stats granulares por jogador.
 */
export function isDemoMode(): boolean {
  return !process.env.API_FOOTBALL_KEY && !process.env.BALLDONTLIE_API_KEY && !process.env.SPORTMONKS_API_KEY;
}

function resolveProvider(sport: Sport): SportsProvider {
  const footballKey = process.env.API_FOOTBALL_KEY;
  const nbaKey = process.env.BALLDONTLIE_API_KEY;
  if (sport === "football" && footballKey) return new ApiFootballProvider(footballKey);
  if (sport === "basketball" && nbaKey) return new BallDontLieProvider(nbaKey);
  return mock;
}

export function providersStatus(): SportsProviderInfo[] {
  return [
    {
      id: "espn",
      name: "ESPN",
      docs: "https://www.espn.com/apis/devcenter/docs/",
      sports: ["football", "basketball"],
      requiresKey: false,
      envKey: "—",
      active: true,
    },
    { ...mock.info, active: true },
    { ...new ApiFootballProvider("x").info, active: Boolean(process.env.API_FOOTBALL_KEY) },
    { ...new BallDontLieProvider("x").info, active: Boolean(process.env.BALLDONTLIE_API_KEY) },
    { ...new SportmonksProvider("x").info, active: Boolean(process.env.SPORTMONKS_API_KEY) },
    {
      id: "nba-stats",
      name: "NBA Stats API",
      docs: "https://stats.nba.com",
      sports: ["basketball"],
      requiresKey: false,
      envKey: "NBA_STATS_ENABLED",
      active: process.env.NBA_STATS_ENABLED === "true",
    },
  ];
}

async function withFallback<T>(sport: Sport, run: (provider: SportsProvider) => Promise<T>, fallback: () => T): Promise<T> {
  const provider = resolveProvider(sport);
  try {
    return await run(provider);
  } catch (error) {
    console.error(`[sportsApi] provider ${provider.info.id} falhou, usando mock:`, error);
    return fallback();
  }
}

/** Prefetch de históricos reais para um conjunto de times (paralelo limitado, com cache). */
export async function realHistories(teamIds: Iterable<string>, count = 20): Promise<Map<string, RealGame[]>> {
  const map = new Map<string, RealGame[]>();
  const limit = createLimiter(4);
  await Promise.all(
    [...new Set(teamIds)].map((teamId) =>
      limit(async () => {
        const history = await realTeamHistory(teamId, count);
        if (history && history.length > 0) map.set(teamId, history);
      }),
    ),
  );
  return map;
}

import { createLimiter, primeHistories, sleep, warnOnce } from "./game-stats";

/** Reconstrói os cards exibidos com histórico real (jogos, placares e datas verdadeiros). */
export async function upgradeCards(cards: AnalysisCard[]): Promise<AnalysisCard[]> {
  const teamOf = (card: AnalysisCard): string | undefined => {
    if (card.scope === "team") return card.entityId;
    return getRosterPlayer(card.entityId)?.teamId;
  };
  const teams = [...new Set(cards.map(teamOf).filter((id): id is string => Boolean(id)))];
  if (!teams.length) return cards;
  const histories = await realHistories(teams);
  const wantBdl = Boolean(process.env.BALLDONTLIE_API_KEY) && cards.some((card) => card.sport === "basketball" && card.scope === "player");
  if (!histories.size && !wantBdl) return cards;
  // Preenche o cache de stats reais (súmulas) antes de reconstruir —
  // os builders trocam os valores modelados pelos oficiais.
  await primeHistories(histories).catch((error) => console.error("[sportsApi] prime falhou:", error));

  return Promise.all(
    cards.map(async (card) => {
      try {
        const teamId = teamOf(card);
        const games = teamId ? histories.get(teamId) : undefined;
        // Stats reais por jogador (BallDontLie, com chave).
        if (card.sport === "basketball" && card.scope === "player" && wantBdl) {
          const logs = await bdlPlayerLogs(card.entityId, card.entityName);
          if (logs && logs.length) {
            return buildNbaPlayerCard(card.entityId, card.metric.key, {
              line: card.line,
              fixtureId: card.fixtureId,
              logs,
            });
          }
        }
        if (card.sport === "football" && card.scope === "player") {
          const roster = getRosterPlayer(card.entityId);
          if (roster && games) {
            return buildFootballPlayerCard(card.entityId, card.metric.key, { line: card.line, games }) ?? card;
          }
          return card;
        }
        if (card.sport === "football" && card.scope === "team" && games) {
          const fixture = await fixtureById(card.fixtureId);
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
        if (card.sport === "basketball" && games) {
          if (card.scope === "team" && teamId) {
            return buildNbaTeamCard(teamId, card.metric.key, { line: card.line, games });
          }
          return buildNbaPlayerCard(card.entityId, card.metric.key, {
            line: card.line,
            fixtureId: card.fixtureId,
            games,
          });
        }
      } catch (error) {
        console.error(`[sportsApi] upgrade falhou (${card.id}):`, error);
      }
      return card;
    }),
  );
}

/** Fixture por id (registro real + mock). */
export async function fixtureById(id: string): Promise<Fixture | null> {
  const decoded = decodeURIComponent(id);
  return fixtureStore.get(decoded) ?? getFixtures({}).find((f) => f.id === decoded) ?? null;
}

/** Últimos resultados reais (placares verdadeiros de ontem). */
export async function recentResults(sport: Sport, limit = 6): Promise<{ football: RecentResult[]; nba: RecentResult[]; real: boolean }> {
  const now = new Date();
  const empty = { football: [] as RecentResult[], nba: [] as RecentResult[], real: true };
  try {
    const yesterday = spDateKey(spAddDays(now, -1));
    const entries = espnLocalLeagues(sport === "basketball" ? "basketball" : "football");
    const games: { game: EspnGame; localLeagueId: string }[] = [];
    await Promise.all(
      entries.map(async ({ localId, sport: entrySport, slug }) => {
        try {
          const day = await espnScoreboard(entrySport, slug, yesterday);
          for (const game of day) if (game.state === "post") games.push({ game, localLeagueId: localId });
        } catch {
          /* liga cai no fallback abaixo */
        }
      }),
    );
    if (!games.length) throw new Error("sem jogos reais ontem");
    const leagueOf = (localId: string) => LEAGUE_MAP.get(localId);
    games.sort((a, b) => {
      const priorityA = leagueOf(a.localLeagueId)?.priority ?? 0;
      const priorityB = leagueOf(b.localLeagueId)?.priority ?? 0;
      return priorityB - priorityA || new Date(b.game.date).getTime() - new Date(a.game.date).getTime();
    });
    const seen = new Set<string>();
    const picked: typeof games = [];
    for (const entry of games) {
      if (seen.has(entry.localLeagueId)) continue;
      seen.add(entry.localLeagueId);
      picked.push(entry);
      if (picked.length >= limit * 2) break;
    }
    for (const entry of games) {
      if (picked.length >= limit * 2) break;
      if (!picked.includes(entry)) picked.push(entry);
    }
    const toResult = (entry: { game: EspnGame; localLeagueId: string }): RecentResult => {      const fixture = toFixture(entry.game, entry.localLeagueId, sport);
      fixtureStore.set(fixture.id, fixture);
      const league = leagueOf(entry.localLeagueId);
      const homeSide = entry.game.home;
      const awaySide = entry.game.away;
      return {
        fixture,
        leagueName: league?.name ?? (sport === "basketball" ? "NBA" : entry.localLeagueId),
        leagueShort: league?.shortName ?? "NBA",
        leagueBadge: league?.badge ?? {
          kind: "league",
          initials: "NBA",
          primary: "#1D428A",
          secondary: "#C8102E",
          pattern: "ring",
        },
        home: {
          id: fixture.homeId,
          name: homeSide.name,
          abbr: homeSide.abbr,
          crest: sampleOpponentCrest(fixture.homeId.startsWith("ext-") ? undefined : fixture.homeId, homeSide.logo, homeSide.abbr),
        },
        away: {
          id: fixture.awayId,
          name: awaySide.name,
          abbr: awaySide.abbr,
          crest: sampleOpponentCrest(fixture.awayId.startsWith("ext-") ? undefined : fixture.awayId, awaySide.logo, awaySide.abbr),
        },
        homeScore: entry.game.home.score ?? 0,
        awayScore: entry.game.away.score ?? 0,
      };
    };
    const results = picked.slice(0, limit * 2).map(toResult);
    if (sport === "basketball") return { football: [], nba: results.slice(0, limit), real: true };
    return { football: results.slice(0, limit), nba: [], real: true };
  } catch (error) {
    console.error("[sportsApi] resultados reais falharam, mock assume:", error);
    const fallback = getRecentResults(sport, limit, now);
    if (sport === "basketball") return { football: [], nba: fallback, real: false };
    return { football: fallback, nba: [], real: false };
  }
}

/** Classificação real da liga (ESPN) com fallback mock. */
export async function realStandings(leagueId: string): Promise<{ football: LeagueStanding[]; nba: NbaStanding[] }> {
  const ref = espnLeagueOf(leagueId);
  if (!ref) {
    return {
      football: leagueId === "nba" ? [] : getStandings(leagueId),
      nba: leagueId === "nba" ? getNbaStandings() : [],
    };
  }
  try {
    const rows = await espnStandings(ref.sport, ref.slug);
    if (!rows.length) throw new Error("tabela vazia");
    if (ref.sport === "basketball") {
      const standings: NbaStanding[] = rows.map((row, index) => {
        const localId = nbaLocalId(row.abbr);
        const local = localId ? getNbaTeam(localId) : undefined;
        return {
          position: index + 1,
          teamId: localId ?? `ext-${row.abbr}`,
          teamName: local?.name ?? row.name,
          abbr: row.abbr,
          crest: local?.crest ?? extCrest(row.abbr, row.logo, true),
          wins: row.won,
          losses: row.lost,
          pct: row.pct ?? (row.won + row.lost > 0 ? Math.round((row.won / (row.won + row.lost)) * 1000) / 1000 : 0),
          ppg: row.ppg ?? 0,
          rpg: 0,
          apg: 0,
          streak: "",
        };
      });
      return { football: [], nba: standings };
    }
    const standings: LeagueStanding[] = rows.map((row) => {
      const localId = localIdForEspnTeam(row.espnId);
      const local = localId ? TEAM_MAP.get(localId) : undefined;
      return {
        position: row.position,
        teamId: localId ?? `ext-${row.espnId}`,
        teamName: local?.name ?? row.name,
        abbr: local?.abbr ?? row.abbr,
        crest: local?.crest ?? extCrest(row.abbr, row.logo),
        played: row.played,
        won: row.won,
        drawn: row.drawn,
        lost: row.lost,
        goalsFor: row.goalsFor,
        goalsAgainst: row.goalsAgainst,
        points: row.points,
        form: [],
      };
    });
    return { football: standings, nba: [] };
  } catch (error) {
    console.error(`[sportsApi] tabela real falhou (${leagueId}):`, error);
    return {
      football: leagueId === "nba" ? [] : getStandings(leagueId),
      nba: leagueId === "nba" ? getNbaStandings() : [],
    };
  }
}

/** Snapshot ao vivo real (jogos "in" na ESPN) com fallback mock. Cache curto (45s). */
let liveCache: { at: number; data: LiveSnapshot } | null = null;

export async function realLive(): Promise<LiveSnapshot> {
  if (liveCache && Date.now() - liveCache.at < 45_000) return liveCache.data;
  try {
    const today = spTodayKey();
    const entries = espnLocalLeagues();
    const games: { game: EspnGame; localLeagueId: string }[] = [];
    await Promise.all(
      entries.map(async ({ localId, sport, slug }) => {
        try {
          const day = await espnScoreboard(sport, slug, today);
          for (const game of day) if (game.state === "in") games.push({ game, localLeagueId: localId });
        } catch {
          /* ignora liga com falha */
        }
      }),
    );
    if (!games.length) {
      const mock = getLiveSnapshot();
      const empty = { ...mock, events: mock.events.slice(0, 0) };
      liveCache = { at: Date.now(), data: empty };
      return empty;
    }
    const events: LiveEvent[] = games.map(({ game, localLeagueId }) => {
      const isFootball = localLeagueId !== "nba";
      const homeLocal = isFootball ? TEAM_MAP.get(localIdForEspnTeam(game.home.espnId) ?? "") : undefined;
      const awayLocal = isFootball ? TEAM_MAP.get(localIdForEspnTeam(game.away.espnId) ?? "") : undefined;
      return {
        fixtureId: `espn-${game.eventId}`,
        sport: isFootball ? "football" : "basketball",
        label: LEAGUE_MAP.get(localLeagueId)?.shortName ?? localLeagueId,
        home: homeLocal?.name ?? game.home.name,
        away: awayLocal?.name ?? game.away.name,
        homeScore: game.home.score ?? 0,
        awayScore: game.away.score ?? 0,
        minute: game.minute ?? 0,
        period: isFootball ? `${game.minute ?? 0}'` : game.detail || "ao vivo",
        status: "live",
        progress: isFootball ? Math.min(100, Math.round(((game.minute ?? 0) / 90) * 100)) : 50,
        stats: [],
      };
    });
    const snapshot = { generatedAt: new Date().toISOString(), tick: Math.floor(Date.now() / 1000), events };
    liveCache = { at: Date.now(), data: snapshot };
    return snapshot;
  } catch (error) {
    console.error("[sportsApi] ao vivo real falhou, mock assume:", error);
    return getLiveSnapshot();
  }
}

export interface DayFixtures {
  fixtures: Fixture[];
  /** "hoje" = grade do dia; "ontem" = fallback (jogos da noite anterior). */
  day: "hoje" | "ontem";
  dateKey: string;
  /** dd/mm da data exibida. */
  dateLabel: string;
}

/**
 * Grade do dia; se vazia, volta para os jogos da noite anterior.
 * Regra do layout "jogos do dia": dia sem jogo nunca fica em branco
 * quando houve jogos na véspera — mostra os placares da noite anterior.
 */
export async function dayFixtures(params: { sport?: Sport; leagueId?: string; now?: Date } = {}): Promise<DayFixtures> {
  const now = params.now ?? new Date();
  const today = await sportsApi.fixtures({ sport: params.sport, leagueId: params.leagueId, now });
  if (today.length > 0) {
    return { fixtures: today, day: "hoje", dateKey: spDateKey(now), dateLabel: spDateLabel(now) };
  }
  const yesterday = spAddDays(now, -1);
  const last = await sportsApi.fixtures({ sport: params.sport, leagueId: params.leagueId, now: yesterday });
  return {
    fixtures: last,
    day: "ontem",
    dateKey: spDateKey(yesterday),
    dateLabel: spDateLabel(yesterday),
  };
}

export const sportsApi = {
  providers: providersStatus,

  leagues(sport: Sport): Promise<League[]> {
    return withFallback(sport, (p) => p.listLeagues(sport), () =>
      sport === "football" ? LEAGUES : [],
    );
  },

  /** Grade real (ESPN) + mock nas ligas sem cobertura. Atualiza sozinho via TTL. */
  async fixtures(params: { sport?: Sport; date?: string; leagueId?: string; now?: Date } = {}): Promise<Fixture[]> {
    const { fixtures } = await realFixtures(params);
    let list = fixtures;
    if (params.leagueId) list = list.filter((fixture) => fixture.leagueId === params.leagueId);
    if (params.sport) list = list.filter((fixture) => fixture.sport === params.sport);
    return list;
  },

  fixtureById,

  /** Ao vivo real (ESPN). */
  live(): Promise<LiveSnapshot> {
    return realLive();
  },

  /** Melhores entradas do dia com histórico + súmulas reais (ESPN). */
  async bestBets(sport: Sport, limit = 5): Promise<BestBet[]> {
    const pool = sport === "football" ? getFootballCards(80) : getNbaPlayerCards(60);
    const teamIds = new Set<string>();
    for (const card of pool) {
      if (card.scope === "team") teamIds.add(card.entityId);
      else {
        const roster = getRosterPlayer(card.entityId);
        if (roster) teamIds.add(roster.teamId);
      }
    }
    const histories = await realHistories(teamIds).catch(() => new Map());
    await primeHistories(histories).catch((error) => console.error("[sportsApi] prime bestBets falhou:", error));
    return getBestBets(sport, limit, { histories });
  },

  async card(id: string, line?: number): Promise<AnalysisCard | null> {
    const decoded = decodeURIComponent(id);
    const card = getCardById(decoded, line);
    if (!card) return null;
    const [upgraded] = await upgradeCards([card]);
    return upgraded ?? card;
  },

  async relatedCards(card: AnalysisCard, limit = 6): Promise<AnalysisCard[]> {
    const { getRelatedCards } = await import("@/lib/engine");
    const teams = new Set<string>();
    if (card.scope === "team") teams.add(card.entityId);
    else {
      const roster = getRosterPlayer(card.entityId);
      if (roster) teams.add(roster.teamId);
    }
    const histories = await realHistories(teams);
    await primeHistories(histories).catch(() => undefined);
    return getRelatedCards(card, limit, { histories });
  },

  recentResults,
  realStandings,
  realHistories,
  realTeamHistory,
  dayFixtures,
  upgradeCards,

  /** Metadados exibidos no rodapé do dashboard. */
  async meta() {
    const football = resolveProvider("football");
    const basketball = resolveProvider("basketball");
    return {
      football: football.info,
      basketball: basketball.info,
      mock: !process.env.API_FOOTBALL_KEY && !process.env.BALLDONTLIE_API_KEY,
      nbaTeams: NBA_TEAMS.length,
    };
  },
};

export type { SportsProviderInfo };
