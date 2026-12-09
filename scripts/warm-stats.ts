/**
 * Pré-carrega súmulas reais (ESPN) no cache persistente (SQLite).
 * Uso: npm run data:warm  (rode após o deploy e 1x ao dia via cron)
 *
 * Sem warmup, a primeira visita após restart busca as súmulas ao vivo
 * (lento uma vez); com o banco preenchido, tudo é instantâneo.
 */
import { NBA_TEAMS } from "../src/lib/data/nba";
import { teamsByLeague } from "../src/lib/data/football-teams";
import { realHistories } from "../src/services/sportsApi";
import { primeHistories } from "../src/services/game-stats";

const HIGHLIGHT_LEAGUES = [
  "premier-league",
  "la-liga",
  "serie-a",
  "bundesliga",
  "ligue-1",
  "brasileirao",
  "champions-league",
  "europa-league",
  "argentina-primera",
  "saudi-pro-league",
  "mls",
  "liga-mx",
];

async function main() {
  const started = Date.now();
  const teamIds = new Set<string>();
  for (const team of NBA_TEAMS) teamIds.add(team.id);
  for (const leagueId of HIGHLIGHT_LEAGUES) {
    for (const team of teamsByLeague(leagueId)) teamIds.add(team.id);
  }
  console.log(`[warm] ${teamIds.size} times — buscando históricos...`);
  const histories = await realHistories(teamIds);
  let games = 0;
  for (const list of histories.values()) games += list.length;
  if (histories.size === 0 || games === 0) {
    throw new Error("Nenhum histórico real foi carregado; warmup abortado para não mascarar falha da fonte ESPN.");
  }
  console.log(`[warm] históricos ok (${games} jogos). Baixando súmulas...`);
  const primed = await primeHistories(histories);
  if (primed === 0) {
    throw new Error("Nenhuma súmula real foi carregada; warmup abortado para não deixar métricas projetadas como se fossem oficiais.");
  }
  const secs = Math.round((Date.now() - started) / 1000);
  console.log(`[warm] concluído: ${primed} súmulas em cache em ${secs}s.`);
}

main()
  .catch((error) => {
    console.error("[warm] falhou:", error);
    process.exit(1);
  })
  .finally(() => {
    // Encerra conexões do Prisma eventualmente abertas.
    setTimeout(() => process.exit(0), 500).unref?.();
  });
