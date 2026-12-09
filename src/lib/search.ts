/**
 * Busca global — times, ligas e jogadores (server-only).
 * Normalização sem acentos/caixa alta para o prefixo digitado funcionar
 * desde a primeira letra (ex.: "atlet" → "Atlético", "jesus" → "Gabriel Jesús").
 * Além do nome, cada entrada carrega apelidos/siglas (abbr, shortName) e o
 * contexto (time do jogador, liga, país), para "fla" achar Flamengo,
 * "lal" achar Los Angeles Lakers e "real" achar Real Madrid e seus atletas.
 */
import { FOOTBALL_TEAMS, TEAM_MAP } from "./data/football-teams";
import { NBA_TEAMS, NBA_TEAM_MAP } from "./data/nba";
import { LEAGUES, LEAGUE_MAP } from "./data/leagues";
import { ALL_FOOTBALL_PLAYERS, ALL_NBA_PLAYERS } from "./data/players";
import { playerHref, teamHref } from "./links";

export function normalizeSearch(value: string): string {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type SearchKind = "time" | "jogador" | "liga";

export interface SearchItem {
  kind: SearchKind;
  id: string;
  name: string;
  meta: string;
  href: string;
}

interface IndexKey {
  key: string;
  words: string[];
  /** 1 = nome principal; < 1 = apelido/contexto (pontua menos). */
  weight: number;
}

interface IndexEntry {
  item: SearchItem;
  keys: IndexKey[];
}

let cachedEntries: IndexEntry[] | null = null;

function buildIndex(): IndexEntry[] {
  const entries: IndexEntry[] = [];
  const push = (item: SearchItem, aliases: (string | undefined | null)[]) => {
    const keys: IndexKey[] = [];
    const seen = new Set<string>();
    const add = (raw: string | undefined | null, weight: number) => {
      const key = normalizeSearch(raw ?? "");
      if (!key || seen.has(`${weight}:${key}`)) return;
      seen.add(`${weight}:${key}`);
      keys.push({ key, words: key.split(" "), weight });
    };
    add(item.name, 1);
    for (const alias of aliases) add(alias, 0.8);
    entries.push({ item, keys });
  };

  for (const team of FOOTBALL_TEAMS) {
    const league = LEAGUE_MAP.get(team.leagueId);
    push(
      {
        kind: "time",
        id: team.id,
        name: team.name,
        meta: `${league?.name ?? team.leagueId} · ${team.abbr}`,
        href: teamHref(team.id),
      },
      [team.abbr, team.shortName, team.city, league?.name, league?.shortName, league?.country],
    );
  }

  for (const team of NBA_TEAMS) {
    push(
      {
        kind: "time",
        id: team.id,
        name: team.name,
        meta: `NBA · ${team.conference === "East" ? "Leste" : "Oeste"} · ${team.abbr}`,
        href: teamHref(team.id),
      },
      [team.abbr, team.shortName, team.city, "NBA", "National Basketball Association"],
    );
  }

  for (const league of LEAGUES) {
    push(
      {
        kind: "liga",
        id: league.id,
        name: league.name,
        meta: league.country,
        href: `/futebol?liga=${encodeURIComponent(league.id)}`,
      },
      [league.shortName, league.country, league.countryCode, league.confederation],
    );
  }

  for (const player of ALL_FOOTBALL_PLAYERS) {
    const team = TEAM_MAP.get(player.teamId);
    const league = team ? LEAGUE_MAP.get(team.leagueId) : undefined;
    push(
      {
        kind: "jogador",
        id: player.id,
        name: player.name,
        meta: `${team?.name ?? ""}${player.position ? ` · ${player.position}` : ""}`,
        href: playerHref(player.id),
      },
      [team?.name, team?.abbr, team?.shortName, league?.name, league?.shortName, player.position],
    );
  }

  for (const player of ALL_NBA_PLAYERS) {
    const team = NBA_TEAM_MAP.get(player.teamId);
    push(
      {
        kind: "jogador",
        id: player.id,
        name: player.name,
        meta: `${team?.name ?? "NBA"}${player.position ? ` · ${player.position}` : ""}`,
        href: playerHref(player.id),
      },
      [team?.name, team?.abbr, team?.shortName, team?.city, "NBA", player.position],
    );
  }

  return entries;
}

function getIndex(): IndexEntry[] {
  if (!cachedEntries) cachedEntries = buildIndex();
  return cachedEntries;
}

const KIND_RANK: Record<SearchKind, number> = { time: 0, liga: 1, jogador: 2 };

function scoreKey(key: string, words: string[], q: string): number {
  if (key === q) return 120;
  if (key.startsWith(q)) return 100 - Math.min(30, key.length - q.length) * 0.5;
  const at = key.indexOf(q);
  if (at > 0) return (key[at - 1] === " " ? 70 : 40) - Math.min(25, at) * 0.5;
  for (const word of words) {
    if (word.startsWith(q)) return 55;
  }
  return -1;
}

/** Busca por prefixo/subcadeia com scoring — exige ao menos 1 caractere. */
export function searchEntities(query: string, limit = 12): SearchItem[] {
  const q = normalizeSearch(query);
  if (!q) return [];

  const scored: { item: SearchItem; score: number }[] = [];
  for (const entry of getIndex()) {
    let best = -1;
    for (const { key, words, weight } of entry.keys) {
      const base = scoreKey(key, words, q);
      if (base > 0) best = Math.max(best, base * weight);
    }
    if (best > 0) scored.push({ item: entry.item, score: best });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      KIND_RANK[a.item.kind] - KIND_RANK[b.item.kind] ||
      a.item.name.length - b.item.name.length,
  );
  return scored.slice(0, limit).map((entry) => entry.item);
}

export function searchIndexSize(): number {
  return getIndex().length;
}
