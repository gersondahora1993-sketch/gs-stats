import { realTeamHistory } from "./src/services/sportsApi";
import { primeTeamGames } from "./src/services/game-stats";
import { buildFootballCard } from "./src/lib/engine";
import { TEAM_MAP } from "./src/lib/data/football-teams";
import { getFixtures } from "./src/lib/engine/fixtures";

async function main() {
  const teamId = "la-liga__real-madrid";
  const team = TEAM_MAP.get(teamId)!;
  const games = await realTeamHistory(teamId, 20);
  console.log("jogos reais:", games?.length ?? "NULL");
  if (!games?.length) return;
  const n = await primeTeamGames({ teamId, teamAbbr: team.abbr, sport: "football", espnId: undefined, games });
  console.log("primed:", n);
  const fixture =
    getFixtures({ sport: "football", now: new Date() }).find((f) => f.homeId === teamId || f.awayId === teamId) ??
    ({
      id: "ctx", sport: "football", leagueId: team.leagueId, homeId: teamId,
      awayId: games[0] ? (games[0].home ? games[0].opponentId ?? teamId : teamId) : teamId,
      kickoff: new Date().toISOString(), venue: "", status: "scheduled",
    } as any);
  const card = buildFootballCard({ fixture, metric: "totalShots" as any, side: "home", games });
  const s = (card.samples as any[]).filter((x: any) => String(x.date).startsWith("2026-12-06"));
  console.log("amostras 06/12:", JSON.stringify(s.map((x: any) => ({ data: x.date, adv: x.opponentName, valor: x.value, res: x.result }))));
  const last = (card.samples as any[]).slice(-3).map((x: any) => `${String(x.date).slice(0, 10)} vs ${x.opponentName} = ${x.value}`);
  console.log("ultimos 3:", last.join(" | "));
}
main().catch((e) => { console.error("FATAL", e.message); process.exit(1); });
