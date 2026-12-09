/**
 * Garante que a amostra mais recente de futebol e NBA é de ONTEM (fuso BRT).
 * Uso: npx tsx scripts/freshness-test.ts
 */
import { getFeaturedFootballCard, getFootballCards, getNbaPlayerCards, getFixtures } from "../src/lib/engine";
import { formatFullDateTime, formatShortDate } from "../src/lib/format";

const now = new Date();
const yesterday = new Date(now.getTime() - 86_400_000);
const expected = formatShortDate(yesterday.toISOString());

function check(label: string, card: { samples: { date: string; value: number }[]; entityName: string }) {
  const last = card.samples[card.samples.length - 1];
  const actual = formatShortDate(last.date);
  const ok = actual === expected;
  console.log(`${ok ? "OK " : "ERRO"} ${label}: ${card.entityName} → último jogo ${formatFullDateTime(last.date)} (esperado ${expected})`);
  return ok;
}

const featured = getFeaturedFootballCard();
const football = getFootballCards(3);
const nba = getNbaPlayerCards(3);
const fixtures = getFixtures();

let allOk = true;
allOk = check("Futebol destaque", featured) && allOk;
for (const card of football) allOk = check("Futebol", card) && allOk;
for (const card of nba) allOk = check("NBA", card) && allOk;

const todayFixtures = fixtures.filter((fixture) => formatShortDate(fixture.kickoff) === formatShortDate(now.toISOString()));
const live = fixtures.filter((fixture) => fixture.status === "live");
console.log(`\nFixtures: ${fixtures.length} no total · ${todayFixtures.length} hoje · ${live.length} ao vivo`);
console.log(`Jogos de hoje: ${todayFixtures.slice(0, 4).map((fixture) => `${formatFullDateTime(fixture.kickoff)} (${fixture.status})`).join(" · ")}`);
console.log(`\nResultado: ${allOk ? "TODOS os últimos jogos são de ontem" : "Há amostras fora de ontem"}`);
process.exit(allOk ? 0 : 1);
