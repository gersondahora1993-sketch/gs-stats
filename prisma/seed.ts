/**
 * GS Stats — seed do banco.
 * Alimenta SQLite com ligas, clubes, franquias/atletas, fixtures do dia,
 * séries históricas (StatSample), game logs (NbaGameLog), linhas de mercado
 * (PropLine) e o snapshot das melhores entradas.
 *
 * Execução: npm run db:push && npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { LEAGUES } from "../src/lib/data/leagues";
import { FOOTBALL_TEAMS } from "../src/lib/data/football-teams";
import { NBA_PLAYERS, NBA_TEAMS, getNbaPlayer, getNbaTeam } from "../src/lib/data/nba";
import { getBestBets, getFeaturedFootballCard, getFixtures, getFootballCards, getNbaPropBoard, getNbaTeamCards } from "../src/lib/engine";
import { nbaGameLogs } from "../src/lib/engine/samples";
import { rngFor } from "../src/lib/engine/rng";

const prisma = new PrismaClient();

const NBA_LEAGUE = {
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
  priority: 100,
  badgeJson: JSON.stringify({ kind: "league", initials: "NBA", primary: "#1D428A", secondary: "#C8102E", pattern: "ring" }),
};

async function main() {
  console.log("Limpando tabelas…");
  await prisma.bestBetSnapshot.deleteMany();
  await prisma.propLine.deleteMany();
  await prisma.statSample.deleteMany();
  await prisma.nbaGameLog.deleteMany();
  await prisma.fixture.deleteMany();
  await prisma.team.deleteMany();
  await prisma.nbaPlayer.deleteMany();
  await prisma.nbaTeam.deleteMany();
  await prisma.metricSnapshot.deleteMany();
  await prisma.league.deleteMany();

  console.log("Ligas…");
  await prisma.league.createMany({
    data: [
      ...LEAGUES.map((league) => ({
        id: league.id,
        name: league.name,
        shortName: league.shortName,
        country: league.country,
        countryCode: league.countryCode,
        confederation: league.confederation,
        tier: league.tier,
        type: league.type,
        sport: league.sport,
        phase: league.phase,
        priority: league.priority,
        badgeJson: JSON.stringify(league.badge),
      })),
      NBA_LEAGUE,
    ],
  });

  console.log("Clubes…");
  for (let i = 0; i < FOOTBALL_TEAMS.length; i += 200) {
    await prisma.team.createMany({
      data: FOOTBALL_TEAMS.slice(i, i + 200).map((team) => ({
        id: team.id,
        leagueId: team.leagueId,
        name: team.name,
        shortName: team.shortName,
        abbr: team.abbr,
        city: team.city,
        country: team.country,
        stadium: team.stadium,
        crestJson: JSON.stringify(team.crest),
        strength: team.strength,
        attack: team.attack,
        defense: team.defense,
      })),
    });
  }

  console.log("NBA (franquias e atletas)…");
  await prisma.nbaTeam.createMany({
    data: NBA_TEAMS.map((team) => ({
      id: team.id,
      name: team.name,
      city: team.city,
      shortName: team.shortName,
      abbr: team.abbr,
      conference: team.conference,
      division: team.division,
      arena: team.arena,
      crestJson: JSON.stringify(team.crest),
      strength: team.strength,
      pace: team.pace,
      offense: team.offense,
      defense: team.defense,
    })),
  });

  await prisma.nbaPlayer.createMany({
    data: NBA_PLAYERS.map((player) => ({
      id: player.id,
      teamId: player.teamId,
      name: player.name,
      firstName: player.firstName,
      lastName: player.lastName,
      position: player.position,
      number: player.number,
      height: player.height,
      age: player.age,
      usage: player.usage,
      crestJson: JSON.stringify(player.crest),
    })),
  });

  console.log("Fixtures do dia…");
  const fixtures = getFixtures({});
  await prisma.fixture.createMany({
    // Grade de demonstração: sempre "scheduled", sem placar congelado.
    // O status ao vivo/encerrado deriva do relógio real em tempo de leitura.
    data: fixtures.map((fixture) => ({
      id: fixture.id,
      sport: fixture.sport,
      leagueId: fixture.leagueId,
      homeId: fixture.homeId,
      awayId: fixture.awayId,
      kickoff: new Date(fixture.kickoff),
      venue: fixture.venue,
      status: "scheduled",
      minute: null,
      scoreHome: null,
      scoreAway: null,
    })),
  });

  console.log("Cards de futebol + séries históricas…");
  const featured = getFeaturedFootballCard();
  const footballCards = [featured, ...getFootballCards(40).filter((card) => card.id !== featured.id)];
  const nbaCards = getNbaPropBoard(24);
  const nbaTeamCards = getNbaTeamCards(12);
  const allCards = [...footballCards, ...nbaCards, ...nbaTeamCards];

  for (const card of footballCards) {
    if (card.samples.length) {
      await prisma.statSample.createMany({
        data: card.samples.map((sample) => ({
          teamId: card.entityId,
          opponentId: sample.opponentId,
          metric: card.metric.key,
          value: sample.value,
          home: sample.home,
          matchDate: new Date(sample.date),
          fixtureId: card.fixtureId,
          result: sample.result ?? null,
        })),
      });
    }
  }

  const seenPlayers = new Set<string>();
  for (const card of nbaCards) {
    if (card.scope !== "player" || seenPlayers.has(card.entityId)) continue;
    seenPlayers.add(card.entityId);
    const player = getNbaPlayer(card.entityId);
    const opponent = getNbaTeam(card.opponentId);
    const logs = nbaGameLogs(player, opponent, rngFor("seed-nba", player.id, opponent.id), { count: 20 });
    await prisma.nbaGameLog.createMany({
      data: logs.map((log) => ({
        playerId: player.id,
        opponentId: opponent.id,
        matchDate: new Date(log.date),
        home: log.home,
        min: log.min,
        pts: log.pts,
        reb: log.reb,
        ast: log.ast,
        tpm: log.tpm,
        tpa: log.tpa,
        tpm2: log.tpm2,
        tov: log.tov,
      })),
    });
  }

  console.log("Linhas de mercado…");
  await prisma.propLine.createMany({
    data: allCards.map((card) => ({
      cardId: card.id,
      sport: card.sport,
      scope: card.scope,
      entityId: card.entityId,
      entityName: card.entityName,
      opponentId: card.opponentId,
      leagueId: card.leagueId,
      metric: card.metric.key,
      label: card.metric.label,
      line: card.line,
      side: card.metric.higherIsBetter ? "over" : "under",
      projection: card.projection,
      chance: card.chance,
      score: card.score,
      hitRate: card.hitRate,
      hits: card.hits,
      total: card.total,
      matchup: card.matchup.grade,
      matchupIndex: card.matchup.index,
      liveCurrent: card.live?.current ?? null,
      payloadJson: JSON.stringify({ windows: card.windows, tags: card.tags, kickoff: card.kickoff }),
    })),
  });

  console.log("Melhores entradas…");
  for (const sport of ["football", "basketball"] as const) {
    const bets = getBestBets(sport, 5);
    await prisma.bestBetSnapshot.createMany({
      data: bets.map((bet) => ({
        sport,
        rank: bet.rank,
        cardId: bet.card.id,
        edge: bet.edge,
        confidence: bet.confidence,
        reasonsJson: JSON.stringify(bet.reasons),
        score: bet.card.score,
        line: bet.card.line,
        projection: bet.card.projection,
      })),
    });
  }

  await prisma.metricSnapshot.create({
    data: {
      kind: "seed",
      key: new Date().toISOString().slice(0, 10),
      payload: JSON.stringify({ fixtures: fixtures.length, cards: allCards.length, nbaPlayers: NBA_PLAYERS.length }),
    },
  });

  const counts = {
    leagues: await prisma.league.count(),
    teams: await prisma.team.count(),
    fixtures: await prisma.fixture.count(),
    statSamples: await prisma.statSample.count(),
    nbaTeams: await prisma.nbaTeam.count(),
    nbaPlayers: await prisma.nbaPlayer.count(),
    nbaLogs: await prisma.nbaGameLog.count(),
    propLines: await prisma.propLine.count(),
    bestBets: await prisma.bestBetSnapshot.count(),
  };
  console.table(counts);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
