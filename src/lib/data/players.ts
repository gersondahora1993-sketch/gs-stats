import type { RosterPlayer } from "../types";
import footballData from "./football-players.json";
import nbaData from "./nba-rosters.json";
import { NBA_PLAYERS } from "./nba";

interface RawFootballPlayer {
  id: string;
  espnId?: string;
  name: string;
  position: string;
  positionGroup?: "GK" | "DEF" | "MID" | "FWD";
  number?: string | null;
  age?: number | null;
  height?: string | null;
  nationality?: string | null;
  photoUrl?: string | null;
}

interface RawNbaPlayer {
  id: string;
  espnId?: string;
  name: string;
  position: string;
  number?: string | null;
  age?: number | null;
  height?: string | null;
  nationality?: string | null;
  photoUrl?: string | null;
}

const FOOTBALL_RAW = (footballData as { teams?: Record<string, RawFootballPlayer[]> }).teams ?? {};
const NBA_RAW = (nbaData as { teams?: Record<string, RawNbaPlayer[]> }).teams ?? {};

export function normalizePlayerName(value: string): string {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const FOOTBALL_SQUADS = new Map<string, RosterPlayer[]>();
for (const [teamId, players] of Object.entries(FOOTBALL_RAW)) {
  FOOTBALL_SQUADS.set(
    teamId,
    players.map((player) => ({
      id: player.id,
      teamId,
      sport: "football",
      name: player.name,
      position: player.position,
      positionGroup: player.positionGroup,
      number: player.number ?? null,
      age: player.age ?? null,
      height: player.height ?? null,
      nationality: player.nationality ?? null,
      photoUrl: player.photoUrl ?? null,
    })),
  );
}

const NBA_SQUADS = new Map<string, RosterPlayer[]>();
const NBA_BY_NAME = new Map<string, RosterPlayer>();
for (const [teamId, players] of Object.entries(NBA_RAW)) {
  const squad = players.map((player) => {
    const curated = NBA_PLAYERS.find(
      (entry) => entry.teamId === teamId && normalizePlayerName(entry.name) === normalizePlayerName(player.name),
    );
    return {
      id: player.id,
      teamId,
      sport: "basketball" as const,
      name: player.name,
      position: player.position,
      number: player.number ?? null,
      age: player.age ?? null,
      height: player.height ?? null,
      nationality: player.nationality ?? null,
      photoUrl: player.photoUrl ?? null,
      curatedId: curated?.id,
    };
  });
  NBA_SQUADS.set(teamId, squad);
  for (const player of squad) NBA_BY_NAME.set(normalizePlayerName(player.name), player);
}

const ROSTER_BY_ID = new Map<string, RosterPlayer>();
for (const squad of [...FOOTBALL_SQUADS.values(), ...NBA_SQUADS.values()]) {
  for (const player of squad) ROSTER_BY_ID.set(player.id, player);
}

export function getFootballSquad(teamId: string): RosterPlayer[] {
  return FOOTBALL_SQUADS.get(teamId) ?? [];
}

export function getNbaSquad(teamId: string): RosterPlayer[] {
  return NBA_SQUADS.get(teamId) ?? [];
}

export function getSquad(teamId: string): RosterPlayer[] {
  if (teamId.startsWith("nba-")) return getNbaSquad(teamId);
  return getFootballSquad(teamId);
}

export function getRosterPlayer(id: string): RosterPlayer | undefined {
  return ROSTER_BY_ID.get(id);
}

/** Todos os jogadores de futebol (achatado por time) — base da busca global. */
export const ALL_FOOTBALL_PLAYERS: RosterPlayer[] = [...FOOTBALL_SQUADS.values()].flat();

/** Todos os jogadores da NBA (achatado por time) — base da busca global. */
export const ALL_NBA_PLAYERS: RosterPlayer[] = [...NBA_SQUADS.values()].flat();

export function findNbaRosterPlayerByName(teamId: string, name: string): RosterPlayer | undefined {
  return getNbaSquad(teamId).find((player) => normalizePlayerName(player.name) === normalizePlayerName(name));
}

export function rosterCoverage() {
  return {
    footballTeams: FOOTBALL_SQUADS.size,
    footballPlayers: [...FOOTBALL_SQUADS.values()].reduce((sum, list) => sum + list.length, 0),
    nbaTeams: NBA_SQUADS.size,
    nbaPlayers: [...NBA_SQUADS.values()].reduce((sum, list) => sum + list.length, 0),
    photos: [...ROSTER_BY_ID.values()].filter((player) => player.photoUrl).length,
  };
}
