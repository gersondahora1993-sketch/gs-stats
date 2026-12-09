import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight, BarChart3, CalendarDays, ChevronRight, Flame, Globe2, Radio, Sparkles, Trophy, Users } from "lucide-react";
import { BestBetsPanel } from "@/components/bets/BestBetsPanel";
import { DashboardTabs } from "@/components/dashboard/DashboardTabs";
import { LiveTicker } from "@/components/live/LiveTicker";
import { RecentResults } from "@/components/results/RecentResults";
import { StatsBarCard } from "@/components/stats/StatsBarCard";
import { LeagueExplorer } from "@/components/leagues/LeagueExplorer";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Crest } from "@/components/ui/Crest";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { cardHref, getFeaturedFootballCard, getFootballCards, getNbaPlayerCards } from "@/lib/engine";
import { LEAGUES } from "@/lib/data/leagues";
import { FOOTBALL_TEAMS } from "@/lib/data/football-teams";
import { NBA_TEAM_MAP } from "@/lib/data/nba";
import { ALL_NBA_PLAYERS } from "@/lib/data/players";
import { formatLine } from "@/lib/metrics";
import { isDemoMode, providersStatus, sportsApi } from "@/services/sportsApi";
import { formatLongDate, formatTime } from "@/lib/format";
import { fixtureHref } from "@/lib/links";
import type { AnalysisCard, Fixture } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const now = new Date();
  // Grade real (ESPN) + mock nas ligas sem cobertura — atualiza sozinha.
  const fixtures = await sportsApi.fixtures({ now }).catch(() => []);
  const live = fixtures.filter((fixture) => fixture.status === "live");
  const [footballBets, nbaBets] = await Promise.all([
    sportsApi.bestBets("football", 5).catch(() => []),
    sportsApi.bestBets("basketball", 5).catch(() => []),
  ]);
  const featured = getFeaturedFootballCard();
  const footballCards = await sportsApi
    .upgradeCards(getFootballCards(9).filter((card) => card.id !== featured.id))
    .catch(() => getFootballCards(9).filter((card) => card.id !== featured.id));
  const nbaCards = await sportsApi.upgradeCards(getNbaPlayerCards(8)).catch(() => getNbaPlayerCards(8));
  const providers = providersStatus();

  const counts = fixtures.reduce<Record<string, number>>((acc, fixture) => {
    acc[fixture.leagueId] = (acc[fixture.leagueId] ?? 0) + 1;
    return acc;
  }, {});

  const highlightCards = footballCards.filter((card) => !card.live).slice(0, 3);
  const nbaHighlight = nbaCards.slice(0, 6);
  const radarF = dedupe(footballCards).slice(0, 6);
  const radarN = dedupe(nbaCards).slice(0, 6);
  const snapshot = await sportsApi.live().catch(() => null);
  const liveEvents = (snapshot?.events ?? []).slice(0, 8);
  const [{ football: recentFootball, real: realFootball }, { nba: recentNba, real: realNba }] = await Promise.all([
    sportsApi.recentResults("football", 6).catch(() => ({ football: [], nba: [], real: false })),
    sportsApi.recentResults("basketball", 5).catch(() => ({ football: [], nba: [], real: false })),
  ]);
  const demo = isDemoMode();
  // NBA do dia; sem jogo hoje, mostra os da noite anterior.
  const nbaDay = await sportsApi.dayFixtures({ sport: "basketball" }).catch(() => null);
  const nbaToday = (nbaDay?.fixtures ?? [])
    .sort((a, b) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime());
  const nbaDayLabel = nbaDay?.day === "ontem" ? `Ontem à noite · ${nbaDay.dateLabel}` : undefined;

  return (
    <div className="space-y-5">
      {/* ————— Hero ————— */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[linear-gradient(110deg,rgba(220,38,38,0.13),rgba(9,9,11,0.4)_38%,rgba(13,17,23,0.8))] px-4 py-5 sm:px-6 sm:py-6">
        <div className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full bg-brand/15 blur-[90px]" />
        <div className="pointer-events-none absolute bottom-0 right-1/3 h-40 w-40 rounded-full bg-over/5 blur-[60px]" />

        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-brand-bright">
                <Sparkles size={10} /> Análises Esportivas
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10px] text-muted">
                <CalendarDays size={11} />
                {formatLongDate(now)}
              </span>
            </div>
            <h1 className="font-display text-[34px] font-extrabold leading-[0.95] tracking-tight text-white sm:text-[44px]">
              Inteligência estatística
              <br />
              para <span className="red-text">futebol</span> e <span className="text-over">NBA</span>.
            </h1>
            <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-muted sm:text-[13px]">
              Séries históricas, H2H, janelas móveis e projeções recalibradas em tempo real. Das ligas de A a Z aos
              player props da NBA — no mesmo lugar.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <HeroStat icon={<Globe2 size={13} />} value={LEAGUES.length} label="competições" />
            <HeroStat icon={<Trophy size={13} />} value={FOOTBALL_TEAMS.length} label="clubes" />
            <HeroStat icon={<Users size={13} />} value={ALL_NBA_PLAYERS.length} label="atletas NBA" />
            <HeroStat icon={<Radio size={13} />} value={live.length} label="ao vivo" accent />
          </div>
        </div>
      </section>

      <LiveTicker initialEvents={liveEvents} demo={demo} />

      <RecentResults football={recentFootball} nba={recentNba} real={realFootball && realNba} />

      {/* ————— Abas: Futebol e NBA separados ————— */}
      <DashboardTabs
        football={
          <div className="space-y-5">
            <BestBetsPanel football={footballBets} nba={[]} lockedSport="football" />

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-4">
                <SectionTitle
                  eyebrow="Card de análise"
                  title="Projeção, hit rate e matchup em um só card"
                  description="Ajuste a linha em tempo real com o seletor − / +, troque a janela de análise (Temp., H2H, L5–L20) e veja o recálculo imediato."
                  action={
                    <Link href={`/analise/${encodeURIComponent(featured.id)}?line=${featured.line}`} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-muted transition hover:border-brand/40 hover:text-white">
                      Abrir análise <ArrowUpRight size={12} />
                    </Link>
                  }
                />
                <div className="mx-auto w-full min-w-0 max-w-[560px] xl:mx-0">
                  <StatsBarCard card={featured} />
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-2">
                  {highlightCards.slice(0, 2).map((card) => (
                    <StatsBarCard key={card.id} card={card} defaultWindow="l10" />
                  ))}
                </div>
              </div>

              <aside className="space-y-4">
                <RadarPanel cards={radarF} title="Radar de mercados" eyebrow="Futebol · maiores scores" href="/futebol" />
                <LeagueExplorer leagues={LEAGUES} counts={counts} />
                <DataEnginePanel providers={providers} />
              </aside>
            </div>

            <section>
              <SectionTitle
                eyebrow="Futebol · hoje"
                title={<>Análises em destaque <span className="text-faint">({fixtures.filter((f) => f.sport === "football").length} jogos)</span></>}
                description="Cards gerados a partir dos confrontos do dia, ordenados por score de confiança."
                action={
                  <Link href="/futebol" className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-[11px] font-bold text-white shadow-[0_8px_24px_-10px_rgba(220,38,38,0.9)] transition hover:bg-brand-bright">
                    Ver todos os jogos <ArrowRight size={12} />
                  </Link>
                }
              />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {footballCards.slice(0, 6).map((card) => (
                  <StatsBarCard key={card.id} card={card} />
                ))}
              </div>
            </section>
          </div>
        }
        nba={
          <div className="space-y-5">
            <BestBetsPanel football={[]} nba={nbaBets} lockedSport="basketball" />

            <section>
              <SectionTitle
                eyebrow="NBA · player props"
                title="Pontos, rebotes, assistências e combos"
                description="PTS, REB, AST, 3PM, 3PA, 2PM, PRA, PR, AR, PA e TO — com o mesmo card de precisão."
                action={
                  <Link href="/nba" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-muted transition hover:border-over/40 hover:text-white">
                    Abrir board NBA <ArrowRight size={12} />
                  </Link>
                }
              />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {nbaHighlight.map((card) => (
                  <StatsBarCard key={card.id} card={card} />
                ))}
              </div>
            </section>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
              <NbaTodayPanel fixtures={nbaToday} dayLabel={nbaDayLabel} />
              <aside className="space-y-4">
                <RadarPanel cards={radarN} title="Radar NBA" eyebrow="Maiores scores do dia" href="/nba" accent />
              </aside>
            </div>
          </div>
        }
      />
    </div>
  );
}

function dedupe(cards: AnalysisCard[]): AnalysisCard[] {
  const seen = new Set<string>();
  return cards.filter((card) => {
    if (seen.has(card.entityId)) return false;
    seen.add(card.entityId);
    return true;
  });
}

function RadarPanel({
  cards,
  title,
  eyebrow,
  href,
  accent = false,
}: {
  cards: AnalysisCard[];
  title: string;
  eyebrow: string;
  href: string;
  accent?: boolean;
}) {
  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className={`grid h-7 w-7 place-items-center rounded-md border ${accent ? "border-over/25 bg-over/10 text-over" : "border-over/25 bg-over/10 text-over"}`}>
            <BarChart3 size={14} />
          </span>
          <div>
            <h3 className="font-display text-[15px] font-bold leading-none text-white">{title}</h3>
            <p className="mt-0.5 text-[9px] text-faint">{eyebrow}</p>
          </div>
        </div>
        <span className="text-[9px] font-bold uppercase tracking-wide text-faint">Score</span>
      </div>
      <div className="divide-y divide-white/[0.04]">
        {cards.map((card) => (
          <Link key={card.id} href={cardHref(card)} className="group flex items-center gap-2.5 px-3 py-2 transition hover:bg-white/[0.025]">
            <Crest crest={card.entityCrest} size={26} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11.5px] font-semibold text-white/90">{card.entityName}</div>
              <div className="flex items-center gap-1 text-[9.5px] text-muted">
                <span className="font-bold text-over">O {formatLine(card.line)}</span>
                <span className="text-faint">·</span>
                <span className="truncate">{card.metric.label}</span>
              </div>
            </div>
            <div className="hidden w-12 sm:block">
              <div className="h-1 overflow-hidden rounded-full bg-white/[0.07]">
                <div className="h-full rounded-full bg-over" style={{ width: `${card.score}%` }} />
              </div>
            </div>
            <ScoreRing score={card.score} size={28} strokeWidth={2.5} />
            <ChevronRight size={11} className="text-faint transition group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
      <Link href={href} className="flex items-center justify-between border-t border-white/[0.06] px-3 py-2 text-[10px] font-semibold text-muted transition hover:text-white">
        Explorar todos os mercados <ArrowRight size={11} />
      </Link>
    </div>
  );
}

function NbaTodayPanel({ fixtures, dayLabel }: { fixtures: Fixture[]; dayLabel?: string }) {
  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-md border border-over/25 bg-over/10 text-over">
            <CalendarDays size={14} />
          </span>
          <div>
            <h3 className="font-display text-[15px] font-bold leading-none text-white">{dayLabel ? `NBA ${dayLabel.toLowerCase()}` : "Jogos da NBA hoje"}</h3>
            <p className="mt-0.5 text-[9px] text-faint">Horários de São Paulo · atualização automática</p>
          </div>
        </div>
        <Link href="/ao-vivo" className="text-[10px] font-semibold text-muted transition hover:text-white">
          Ao vivo →
        </Link>
      </div>
      {fixtures.length === 0 ? (
        <div className="px-4 py-8 text-center text-[11.5px] text-faint">Sem jogos da NBA hoje e ontem.</div>
      ) : (
        <div className="divide-y divide-white/[0.04]">
          {fixtures.map((fixture) => {
            const home = NBA_TEAM_MAP.get(fixture.homeId);
            const away = NBA_TEAM_MAP.get(fixture.awayId);
            return (
              <Link key={fixture.id} href={fixtureHref(fixture.id)} className="group flex items-center gap-3 px-3 py-2 transition hover:bg-white/[0.025] sm:px-4">
                <span className={`w-[54px] shrink-0 text-[11.5px] font-bold tabular-nums ${fixture.status === "live" ? "text-over" : "text-muted"}`}>
                  {fixture.status === "live" ? `AO VIVO` : formatTime(fixture.kickoff)}
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  {home?.crest && <Crest crest={home.crest} size={16} />}
                  <span className="truncate text-[12px] font-semibold text-white/90">{home?.name ?? fixture.homeId}</span>
                </span>
                {fixture.status !== "scheduled" ? (
                  <span className="shrink-0 rounded bg-white/[0.06] px-2 py-0.5 text-[11.5px] font-extrabold tabular-nums text-white">
                    {fixture.scoreHome ?? 0}
                    <span className="mx-1 text-faint">-</span>
                    {fixture.scoreAway ?? 0}
                  </span>
                ) : (
                  <span className="shrink-0 text-[10px] font-bold text-faint">x</span>
                )}
                <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                  <span className="truncate text-right text-[12px] font-semibold text-white/90">{away?.name ?? fixture.awayId}</span>
                  {away?.crest && <Crest crest={away.crest} size={16} />}
                </span>
                <ChevronRight size={12} className="shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-white" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DataEnginePanel({ providers }: { providers: ReturnType<typeof providersStatus> }) {
  return (
    <div className="panel p-3">
      <div className="flex items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-md border border-brand/30 bg-brand/10 text-brand-bright">
          <Flame size={14} />
        </span>
        <div>
          <h3 className="font-display text-[15px] font-bold leading-none text-white">Motor de dados</h3>
          <p className="mt-0.5 text-[9px] text-faint">
            {providers.some((p) => p.id !== "mock" && p.active) ? "Provider externo ativo" : "Mock engine ativo"}
          </p>
        </div>
      </div>
      <ul className="mt-2.5 space-y-1.5">
        {providers.map((provider) => (
          <li key={provider.id} className="flex items-center justify-between text-[10.5px]">
            <span className="text-muted">{provider.name}</span>
            <span className={`rounded px-1.5 py-0.5 text-[8.5px] font-bold uppercase ${provider.active ? "bg-over/10 text-over" : "bg-white/[0.04] text-faint"}`}>
              {provider.active ? "ativo" : "standby"}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2.5 border-t border-white/[0.06] pt-2 text-[9px] leading-relaxed text-faint">
        Troque para dados reais adicionando <code className="text-muted">API_FOOTBALL_KEY</code> ou{" "}
        <code className="text-muted">BALLDONTLIE_API_KEY</code> no <code className="text-muted">.env.local</code>.
      </p>
    </div>
  );
}

function HeroStat({ icon, value, label, accent = false }: { icon: ReactNode; value: number; label: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-black/30 px-2.5 py-2 backdrop-blur">
      <div className={`flex items-center gap-1 ${accent ? "text-over" : "text-faint"}`}>
        {icon}
        <span className={`font-display text-[19px] font-extrabold leading-none tabular-nums ${accent ? "text-over" : "text-white"}`}>{value}</span>
      </div>
      <div className="mt-0.5 text-[8.5px] font-semibold uppercase tracking-[0.1em] text-faint">{label}</div>
    </div>
  );
}
