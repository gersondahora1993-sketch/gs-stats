/**
 * GS Stats — Modelo de domínio
 * Tipos compartilhados entre server (API/SSE), engine de dados e UI.
 */

export type Sport = "football" | "basketball";
export type Scope = "team" | "player";

export type FootballMetricKey =
  | "shotsOnTarget"
  | "totalShots"
  | "tackles"
  | "yellowCards"
  | "yellowCardsProvoked"
  | "goalkeeperSaves"
  | "corners"
  | "cornersAgainst"
  | "offsides"
  | "foulsCommitted"
  | "foulsSuffered"
  | "goalsFor"
  | "goalsAgainst";

export type NbaPlayerMetricKey =
  | "pts"
  | "reb"
  | "ast"
  | "tpm"
  | "tpa"
  | "tpm2"
  | "pra"
  | "pr"
  | "ar"
  | "pa"
  | "tov";

export type NbaTeamMetricKey = "teamPts" | "teamReb" | "teamAst";

export type FootballPlayerMetricKey =
  | "pShots"
  | "pShotsOnTarget"
  | "pGoals"
  | "pAssists"
  | "pPasses"
  | "pTackles"
  | "pFouls"
  | "pCards"
  | "pSaves"
  | "pGa";

export type MetricKey =
  | FootballMetricKey
  | FootballPlayerMetricKey
  | NbaPlayerMetricKey
  | NbaTeamMetricKey;

export interface MetricDefinition {
  key: MetricKey;
  sport: Sport;
  scope: Scope;
  /** Rótulo curto usado no badge da linha (ex.: "Chutes"). */
  label: string;
  /** Rótulo completo para seletores e tabelas. */
  fullLabel: string;
  /** Abreviação de 3 letras para chips. */
  short: string;
  /** Unidade textual ("chutes", "pontos"). */
  unit: string;
  group: string;
  lineStep: number;
  defaultLine: number;
  decimals: 0 | 1;
  /** true = mais é melhor (over), false = menos é melhor (under). */
  higherIsBetter: boolean;
  description: string;
}

export type CrestPattern = "solid" | "stripes" | "hoops" | "sash" | "halves" | "chevron" | "ring";

export interface Crest {
  kind: "club" | "player" | "league" | "nba";
  initials: string;
  primary: string;
  secondary: string;
  accent?: string;
  pattern?: CrestPattern;
  /** Número da camisa (NBA). */
  number?: string;
  /** Escudo/logo real (CDN). Quando presente, tem prioridade sobre o SVG gerado. */
  logoUrl?: string;
}

export interface League {
  id: string;
  name: string;
  shortName: string;
  country: string;
  countryCode: string;
  confederation: string;
  tier: number;
  type: "league" | "cup";
  sport: Sport;
  phase: string;
  badge: Crest;
  /** 1 = prioridade máxima na listagem e no ranking. */
  priority: number;
}

export interface FootballTeam {
  id: string;
  leagueId: string;
  name: string;
  shortName: string;
  abbr: string;
  city: string;
  country: string;
  stadium: string;
  crest: Crest;
  /** 0–100 */
  strength: number;
  attack: number;
  defense: number;
}

export interface NbaTeam {
  id: string;
  name: string;
  city: string;
  shortName: string;
  abbr: string;
  conference: "East" | "West";
  division: string;
  arena: string;
  crest: Crest;
  strength: number;
  pace: number;
  offense: number;
  defense: number;
}

export interface NbaPlayer {
  id: string;
  teamId: string;
  name: string;
  firstName: string;
  lastName: string;
  position: string;
  number: string;
  height: string;
  age: number;
  usage: number;
  crest: Crest;
}

export type PositionGroup = "GK" | "DEF" | "MID" | "FWD";

/** Jogador de elenco (futebol ou NBA) com foto real quando disponível. */
export interface RosterPlayer {
  id: string;
  teamId: string;
  sport: Sport;
  name: string;
  position: string;
  positionGroup?: PositionGroup;
  number?: string | null;
  age?: number | null;
  height?: string | null;
  nationality?: string | null;
  photoUrl?: string | null;
  /** ID do card curado (NBA), quando o jogador já existe no board principal. */
  curatedId?: string;
}

export type FixtureStatus = "scheduled" | "live" | "finished";

export interface Fixture {
  id: string;
  sport: Sport;
  leagueId: string;
  homeId: string;
  awayId: string;
  kickoff: string;
  venue: string;
  status: FixtureStatus;
  minute?: number;
  scoreHome?: number;
  scoreAway?: number;
  /**
   * Exibição embutida (jogos reais de times fora da base local).
   * Quando o id existe na base, os mapas locais têm prioridade.
   */
  homeName?: string;
  awayName?: string;
  homeAbbr?: string;
  awayAbbr?: string;
  homeLogo?: string;
  awayLogo?: string;
}

/**
 * Jogo real do histórico (placar, adversário e data verdadeiros).
 * `opponentId` é o id local quando o adversário existe na base;
 * caso contrário, exibição via `opponentName`/`opponentLogo`.
 */
export interface RealGame {
  date: string;
  opponentId?: string;
  opponentName: string;
  opponentAbbr: string;
  opponentLogo?: string;
  home: boolean;
  scoreFor?: number;
  scoreAgainst?: number;
  /** Identificação ESPN do confronto (para buscar o detalhamento real). */
  espnEventId?: string;
  espnSlug?: string;
}

export interface StatSample {
  date: string;
  opponentId: string;
  opponentName: string;
  opponentAbbr: string;
  opponentCrest: Crest;
  home: boolean;
  value: number;
  /** Ex.: "2-1" — usado na tabela de amostras. */
  result?: string;
}

export type WindowKey = "temp" | "h2h" | "l3" | "l5" | "l8" | "l10" | "l15" | "l20";

export interface WindowStat {
  key: WindowKey;
  label: string;
  hits: number;
  total: number;
  /** null quando não há amostra (ex.: H2H sem confrontos). */
  pct: number | null;
}

export type MatchupGrade = "A" | "B" | "C" | "D";

export interface MatchupAssessment {
  grade: MatchupGrade;
  label: "favorável" | "neutro" | "difícil" | "muito difícil";
  /** 0–100 */
  index: number;
  note: string;
}

export interface LiveProgress {
  current: number;
  minute: number;
  period: string;
  progress: number;
  statusText: string;
}

export interface AnalysisCard {
  id: string;
  sport: Sport;
  scope: Scope;
  entityId: string;
  entityName: string;
  entityShort: string;
  entityCrest: Crest;
  entityMeta: string;
  opponentId: string;
  opponentName: string;
  opponentShort: string;
  opponentCrest: Crest;
  home: boolean;
  fixtureId: string;
  kickoff: string;
  leagueId: string;
  leagueName: string;
  leagueShort: string;
  leagueBadge: Crest;
  phase: string;
  metric: MetricDefinition;
  line: number;
  samples: StatSample[];
  h2hSamples: StatSample[];
  windows: WindowStat[];
  projection: number;
  chance: number;
  score: number;
  matchup: MatchupAssessment;
  hitRate: number;
  hits: number;
  total: number;
  trend: number;
  live?: LiveProgress;
  tags: string[];
  updatedAt: string;
  /** Valores curados (vitrine) usados quando a linha original está selecionada. */
  pinned?: {
    projection: number;
    chance: number;
    score: number;
  };
}

export interface BestBet {
  rank: number;
  card: AnalysisCard;
  edge: number;
  confidence: number;
  reasons: string[];
}

export interface LeagueStanding {
  position: number;
  teamId: string;
  teamName: string;
  abbr: string;
  crest: Crest;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  form: ("W" | "D" | "L")[];
}

export interface NbaStanding {
  position: number;
  teamId: string;
  teamName: string;
  abbr: string;
  crest: Crest;
  wins: number;
  losses: number;
  pct: number;
  ppg: number;
  rpg: number;
  apg: number;
  streak: string;
}

export interface SampleQuery {
  sport: Sport;
  entityId: string;
  metric: MetricKey;
  opponentId?: string;
  limit?: number;
}

export interface LiveSnapshot {
  generatedAt: string;
  tick: number;
  events: LiveEvent[];
}

export interface RecentResult {
  fixture: Fixture;
  leagueName: string;
  leagueShort: string;
  leagueBadge: Crest;
  home: { id: string; name: string; abbr: string; crest: Crest };
  away: { id: string; name: string; abbr: string; crest: Crest };
  homeScore: number;
  awayScore: number;
}

export interface TeamProfile {
  id: string;
  sport: Sport;
  name: string;
  shortName: string;
  abbr: string;
  city: string;
  country: string;
  venue: string;
  crest: Crest;
  leagueId: string;
  leagueName: string;
  leagueCountry: string;
  strength: number;
  attack?: number;
  defense?: number;
  pace?: number;
  offense?: number;
  standing: {
    position: number;
    played?: number;
    points?: number;
    wins?: number;
    losses?: number;
    form?: ("W" | "D" | "L")[];
  } | null;
  fixtures: Fixture[];
  squad: RosterPlayer[];
  cards: AnalysisCard[];
}

export interface LiveEvent {
  fixtureId: string;
  sport: Sport;
  label: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  minute: number;
  period: string;
  status: FixtureStatus;
  progress: number;
  /** Estatísticas ao vivo por card id. */
  stats: { cardId: string; metric: MetricKey; current: number; line: number }[];
}

export interface SportsProviderInfo {
  id: string;
  name: string;
  docs: string;
  sports: Sport[];
  requiresKey: boolean;
  envKey: string;
  active: boolean;
}
