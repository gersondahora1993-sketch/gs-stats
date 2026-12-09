/** Resolução de nomes/escudos para fixtures (base local ou dados reais embutidos). */
import type { Crest, Fixture } from "@/lib/types";
import { TEAM_MAP } from "@/lib/data/football-teams";
import { NBA_TEAM_MAP } from "@/lib/data/nba";

export interface FixtureTeam {
  id: string;
  name: string;
  abbr: string;
  crest: Crest | null;
}

export function extCrest(abbr: string, logo?: string, basketball = false): Crest {
  return {
    kind: basketball ? "nba" : "club",
    initials: abbr.slice(0, 3).toUpperCase(),
    primary: "#1F2937",
    secondary: "#6B7280",
    pattern: "ring",
    logoUrl: logo || undefined,
  };
}

/** Time de um fixture, com fallback para os dados reais embutidos. */
export function fixtureTeam(fixture: Fixture, side: "home" | "away"): FixtureTeam {
  const id = side === "home" ? fixture.homeId : fixture.awayId;
  const embeddedName = side === "home" ? fixture.homeName : fixture.awayName;
  const embeddedAbbr = side === "home" ? fixture.homeAbbr : fixture.awayAbbr;
  const embeddedLogo = side === "home" ? fixture.homeLogo : fixture.awayLogo;

  if (fixture.sport === "football") {
    const team = TEAM_MAP.get(id);
    if (team) return { id, name: team.name, abbr: team.abbr, crest: team.crest };
  } else {
    const team = NBA_TEAM_MAP.get(id);
    if (team) return { id, name: team.name, abbr: team.abbr, crest: team.crest };
  }
  const name = embeddedName ?? id;
  const abbr = embeddedAbbr ?? id.slice(0, 3).toUpperCase();
  return { id, name, abbr, crest: extCrest(abbr, embeddedLogo, fixture.sport === "basketball") };
}

/** Escudo do adversário de uma amostra (base local ou logo real). */
export function sampleOpponentCrest(opponentId: string | undefined, opponentLogo: string | undefined, fallbackAbbr: string, basketball = false): Crest {
  if (opponentId) {
    const local = TEAM_MAP.get(opponentId) ?? NBA_TEAM_MAP.get(opponentId);
    if (local) return local.crest;
  }
  return extCrest(fallbackAbbr, opponentLogo, basketball);
}
