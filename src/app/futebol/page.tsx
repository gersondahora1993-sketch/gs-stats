import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Globe2, Layers, Radio, Trophy } from "lucide-react";
import { PageHero } from "@/components/layout/PageHero";
import { RecentResults } from "@/components/results/RecentResults";
import { LeagueExplorer } from "@/components/leagues/LeagueExplorer";
import { LeagueFixturesPanel } from "@/components/fixtures/LeagueFixturesPanel";
import { FixtureRow } from "@/components/fixtures/FixtureRow";
import { StatsBarCard } from "@/components/stats/StatsBarCard";
import { StandingsTable } from "@/components/standings/StandingsTable";
import { Crest } from "@/components/ui/Crest";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { LEAGUES, LEAGUE_MAP } from "@/lib/data/leagues";
import { getFootballCards, getLeagueHighlights } from "@/lib/engine";
import { isDemoMode, sportsApi } from "@/services/sportsApi";
import { formatShortDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Futebol · Ligas de A a Z",
  description: "Todas as competições de futebol do mundo, jogos do dia e análises estatísticas por time.",
};

export default async function FootballPage({
  searchParams,
}: {
  searchParams: Promise<{ liga?: string }>;
}) {
  const params = await searchParams;
  const leagueId = params.liga && LEAGUE_MAP.has(params.liga) ? params.liga : undefined;
  const selected = leagueId ? LEAGUE_MAP.get(leagueId) : undefined;

  const allFixtures = await sportsApi.fixtures({ sport: "football" }).catch(() => []);
  const fixtures = leagueId ? allFixtures.filter((fixture) => fixture.leagueId === leagueId) : allFixtures;
  const counts = allFixtures.reduce<Record<string, number>>((acc, fixture) => {
    acc[fixture.leagueId] = (acc[fixture.leagueId] ?? 0) + 1;
    return acc;
  }, {});

  const rawCards = leagueId ? getLeagueHighlights(leagueId, 6, { fixtures }) : getFootballCards(9, { fixtures });
  const cards = await sportsApi.upgradeCards(rawCards).catch(() => rawCards);
  const { football: realTable } = leagueId ? await sportsApi.realStandings(leagueId).catch(() => ({ football: [], nba: [] })) : { football: [] as never[] };
  const standings = leagueId ? realTable : [];

  const groups = LEAGUES.filter((league) => counts[league.id])
    .sort((a, b) => b.priority - a.priority)
    .map((league) => ({ league, fixtures: fixtures.filter((fixture) => fixture.leagueId === league.id) }))
    .filter((group) => group.fixtures.length > 0);

  const topGroups = groups.filter((group) => group.league.priority >= 72).slice(0, 10);
  const otherGroups = groups.filter((group) => !topGroups.includes(group));

  const liveCount = allFixtures.filter((fixture) => fixture.status === "live").length;
  const { football: recentFootball, real: realResults } = await sportsApi.recentResults("football", 6).catch(() => ({ football: [], nba: [], real: false }));
  const recentResults = recentFootball;
  const demo = isDemoMode();
  // Todos os jogos do dia que já terminaram — aparecem no sistema no mesmo dia.
  const finishedToday = allFixtures
    .filter((fixture) => fixture.status === "finished")
    .sort((a, b) => {
      const priorityA = LEAGUE_MAP.get(a.leagueId)?.priority ?? 0;
      const priorityB = LEAGUE_MAP.get(b.leagueId)?.priority ?? 0;
      return priorityB - priorityA || new Date(b.kickoff).getTime() - new Date(a.kickoff).getTime();
    })
    .slice(0, 12);

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Futebol · global"
        title={<>Campeonatos de <span className="red-text">A a Z</span></>}
        description="Chutes, finalizações, desarmes, cartões, defesas, escanteios, impedimentos, faltas e gols — com H2H e janelas L5 a L20 para cada time."
        stats={[
          { label: "competições", value: LEAGUES.length },
          { label: "jogos hoje", value: allFixtures.length },
          { label: "ao vivo", value: liveCount },
          { label: "confederações", value: 5 },
        ]}
      />

      <RecentResults football={recentResults} real={realResults} />

      {finishedToday.length > 0 && (
        <section>
          <SectionTitle
            eyebrow="Hoje · placares finais"
            title={<>Resultados de hoje <span className="text-faint">({finishedToday.length})</span></>}
            description="Jogos do dia que já terminaram — atualizados automaticamente."
            action={
              <Link href="/ao-vivo" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-muted transition hover:text-white">
                Ao vivo <ArrowRight size={11} />
              </Link>
            }
          />
          <div className="panel divide-y divide-white/[0.04] overflow-hidden">
            {finishedToday.map((fixture) => (
              <FixtureRow key={fixture.id} fixture={fixture} />
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <LeagueExplorer leagues={LEAGUES} counts={counts} activeLeague={leagueId} limitHeight={false} />
        </aside>

        <div className="space-y-5">
          {selected && (
            <section className="panel flex flex-wrap items-center gap-3 px-4 py-3">
              <Crest crest={selected.badge} size={38} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-[20px] font-extrabold leading-none text-white">{selected.name}</h2>
                  {selected.type === "cup" && <Trophy size={13} className="text-gold" />}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-faint">
                  <span>{selected.country}</span>
                  <span>·</span>
                  <span>{selected.phase}</span>
                  <span>·</span>
                  <span>{selected.confederation}</span>
                  <span>·</span>
                  <span>{fixtures.length} jogos hoje</span>
                </div>
              </div>
              <Link href="/futebol" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10.5px] font-semibold text-muted transition hover:text-white">
                <ArrowLeft size={11} /> Todas as ligas
              </Link>
            </section>
          )}

          <section>
            <SectionTitle
              eyebrow={selected ? selected.shortName : "Hoje"}
              title={<>Análises do dia {!selected && <span className="text-faint">· top scores</span>}</>}
              description="Cada card combina projeção ponderada, taxa de acerto, matchup e score de confiança. Ajuste a linha e a janela direto no card."
              action={
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-1.5 text-[10px] text-faint">
                  <CalendarDays size={11} />
                  {formatShortDate(new Date().toISOString())}
                </span>
              }
            />
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {cards.map((card) => (
                <StatsBarCard key={card.id} card={card} />
              ))}
            </div>
          </section>

          <section>
            <SectionTitle
              eyebrow="Agenda"
              title="Jogos do dia por competição"
              description="Abra o confronto para ver os cards de mandante e visitante em todos os mercados."
              action={<span className="inline-flex items-center gap-1.5 text-[10px] text-faint"><Layers size={11} /> {groups.length} competições</span>}
            />
            <div className="grid gap-3 lg:grid-cols-2">
              {topGroups.map((group) => (
                <LeagueFixturesPanel key={group.league.id} league={group.league} fixtures={group.fixtures} />
              ))}
            </div>

            {otherGroups.length > 0 && (
              <details className="mt-3 rounded-xl border border-white/[0.06] bg-card/50">
                <summary className="cursor-pointer px-3 py-2.5 text-[11.5px] font-semibold text-muted transition hover:text-white">
                  Outras competições ({otherGroups.length}) — ligas de menor prioridade
                </summary>
                <div className="grid gap-3 border-t border-white/[0.05] p-3 lg:grid-cols-2">
                  {otherGroups.map((group) => (
                    <LeagueFixturesPanel key={group.league.id} league={group.league} fixtures={group.fixtures} />
                  ))}
                </div>
              </details>
            )}

            {!leagueId && groups.length === 0 && (
              <div className="panel px-4 py-8 text-center text-[12px] text-faint">Nenhum jogo programado para hoje.</div>
            )}
          </section>

          {selected && standings.length > 0 && <StandingsTable rows={standings} title={selected.name} />}

          {!selected && (
            <section className="panel grid gap-3 p-4 sm:grid-cols-3">
              <div className="flex items-start gap-2">
                <Globe2 size={16} className="mt-0.5 text-brand-bright" />
                <div>
                  <h3 className="text-[12px] font-bold text-white">Cobertura global</h3>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-faint">Europa, Américas, Ásia, África e Oceania — 5 confederações e copas continentais.</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Radio size={16} className="mt-0.5 text-over" />
                <div>
                  <h3 className="text-[12px] font-bold text-white">Ao vivo via SSE</h3>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-faint">O progresso da estatística no jogo em andamento é preenchido automaticamente a cada 5s.</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Trophy size={16} className="mt-0.5 text-gold" />
                <div>
                  <h3 className="text-[12px] font-bold text-white">Todos os mercados</h3>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-faint">13 métricas por time — do chute no gol ao cartão provocado, com under/over inteligente.</p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
