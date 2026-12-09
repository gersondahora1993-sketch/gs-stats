import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, CalendarDays, MapPin, Radio, Timer } from "lucide-react";
import { Crest } from "@/components/ui/Crest";
import { StatsBarCard } from "@/components/stats/StatsBarCard";
import { formatKickoff } from "@/lib/format";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { LEAGUE_MAP } from "@/lib/data/leagues";
import { TEAM_MAP, cupPool } from "@/lib/data/football-teams";
import { NBA_TEAM_MAP, playersByTeam } from "@/lib/data/nba";
import { buildNbaPlayerCard, buildNbaTeamCard, getFixtureCards } from "@/lib/engine";
import { fixtureTeam } from "@/lib/fixture-teams";
import { sportsApi } from "@/services/sportsApi";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const fixture = await sportsApi.fixtureById(decodeURIComponent(id)).catch(() => null);
  if (!fixture) return { title: "Confronto não encontrado" };
  const home = fixtureTeam(fixture, "home");
  const away = fixtureTeam(fixture, "away");
  return {
    title: `${home.name} × ${away.name} — análise`,
    description: `Cards estatísticos de ${home.name} e ${away.name}: chutes, cartões, escanteios, gols e props.`,
  };
}

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fixture = await sportsApi.fixtureById(decodeURIComponent(id)).catch(() => null);
  if (!fixture) notFound();

  const league = LEAGUE_MAP.get(fixture.leagueId);
  const isFootball = fixture.sport === "football";
  const home = fixtureTeam(fixture, "home");
  const away = fixtureTeam(fixture, "away");
  const mappedHome = isFootball ? TEAM_MAP.get(fixture.homeId) : NBA_TEAM_MAP.get(fixture.homeId);
  const mappedAway = isFootball ? TEAM_MAP.get(fixture.awayId) : NBA_TEAM_MAP.get(fixture.awayId);

  const live = fixture.status === "live";

  // Histórico real dos dois lados (quando houver cobertura ESPN).
  const histories = await sportsApi.realHistories([fixture.homeId, fixture.awayId]).catch(() => new Map());
  const footballCards = isFootball
    ? getFixtureCards(fixture.id, { fixtures: [fixture], histories })
    : null;
  const upgradedHome = footballCards ? (await sportsApi.upgradeCards(footballCards.home).catch(() => footballCards.home)) : [];
  const upgradedAway = footballCards ? (await sportsApi.upgradeCards(footballCards.away).catch(() => footballCards.away)) : [];
  const withReal = footballCards ? { fixture: footballCards.fixture, home: upgradedHome, away: upgradedAway } : null;

  const nbaHome = !isFootball && mappedHome ? playersByTeam(fixture.homeId).slice(0, 3) : [];
  const nbaAway = !isFootball && mappedAway ? playersByTeam(fixture.awayId).slice(0, 3) : [];
  const nbaHomeBase = nbaHome.map((player) => buildNbaPlayerCard(player.id, player.usage > 27 ? "pts" : "pra", { fixtureId: fixture.id }));
  const nbaAwayBase = nbaAway.map((player) => buildNbaPlayerCard(player.id, player.usage > 27 ? "pts" : "pra", { fixtureId: fixture.id }));
  const nbaTeamBase = !isFootball && mappedHome && mappedAway ? [buildNbaTeamCard(fixture.homeId, "teamPts"), buildNbaTeamCard(fixture.awayId, "teamPts")] : [];
  const [nbaHomeCards, nbaAwayCards, nbaTeamCards] = await Promise.all([
    sportsApi.upgradeCards(nbaHomeBase).catch(() => nbaHomeBase),
    sportsApi.upgradeCards(nbaAwayBase).catch(() => nbaAwayBase),
    sportsApi.upgradeCards(nbaTeamBase).catch(() => nbaTeamBase),
  ]);

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-faint">
        <Link href={isFootball ? "/futebol" : "/nba"} className="transition hover:text-white">
          {isFootball ? "Futebol" : "NBA"}
        </Link>
        <span>/</span>
        <span className="text-muted">{league?.name ?? "NBA"}</span>
        <span>/</span>
        <span className="text-white/80">{home.name} x {away.name}</span>
      </nav>

      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[linear-gradient(115deg,rgba(13,17,23,0.9),rgba(9,9,11,0.6))] px-4 py-5 sm:px-6">
        <div className="pointer-events-none absolute inset-x-1/3 -top-24 h-56 w-56 rounded-full bg-brand/10 blur-[80px]" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-1 items-center justify-center gap-4 sm:justify-start sm:gap-6">
            <div className="flex flex-col items-center gap-1.5">
              {home.crest && <Crest crest={home.crest} size={62} />}
              <span className="max-w-[120px] truncate text-center text-[12px] font-bold text-white">{home.name}</span>
            </div>
            <div className="text-center">
              {live || fixture.status === "finished" ? (
                <div className="font-display text-[34px] font-extrabold leading-none tabular-nums text-white">
                  {fixture.scoreHome ?? 0}
                  <span className="mx-1.5 text-faint">-</span>
                  {fixture.scoreAway ?? 0}
                </div>
              ) : (
                <div className="font-display text-[28px] font-extrabold leading-none text-faint">VS</div>
              )}
              {live ? (
                <span className="mt-1 inline-flex items-center gap-1 rounded bg-brand/15 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-brand-bright">
                  <span className="h-1 w-1 animate-pulse-live rounded-full bg-brand-bright" />
                  ao vivo · {fixture.minute}&apos;
                </span>
              ) : (
                <span className="mt-1 block text-[10px] text-faint">{formatKickoff(fixture.kickoff)}</span>
              )}
            </div>
            <div className="flex flex-col items-center gap-1.5">
              {away.crest && <Crest crest={away.crest} size={62} />}
              <span className="max-w-[120px] truncate text-center text-[12px] font-bold text-white">{away.name}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[10px] text-faint">
            {league && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/30 px-2 py-1.5">
                <Crest crest={league.badge} size={16} /> {league.name} · {league.phase}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/30 px-2 py-1.5">
              <MapPin size={11} /> {fixture.venue}
            </span>
            {live && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-over/25 bg-over/[0.07] px-2 py-1.5 text-over">
                <Radio size={11} /> SSE ativo · {fixture.minute}&apos;
              </span>
            )}
          </div>
        </div>
      </section>

      {isFootball && withReal ? (
        <div className="space-y-6">
          <section>
            <SectionTitle
              eyebrow="Mandante"
              title={<span className="flex items-center gap-2">{home.crest && <Crest crest={home.crest} size={26} />} {home.name}</span>}
              description="Selecione a linha e a janela no card para recalcular projeção, hit rate e score."
            />
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {withReal.home.map((card) => (
                <StatsBarCard key={card.id} card={card} />
              ))}
            </div>
          </section>

          <section>
            <SectionTitle
              eyebrow="Visitante"
              title={<span className="flex items-center gap-2">{away.crest && <Crest crest={away.crest} size={26} />} {away.name}</span>}
              description="Mesmos mercados sob a ótica do visitante — útil para comparar lados do confronto."
            />
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {withReal.away.map((card) => (
                <StatsBarCard key={card.id} card={card} />
              ))}
            </div>
          </section>
          {(!mappedHome || !mappedAway) && (
            <p className="panel px-4 py-3 text-center text-[11px] text-faint">
              Confronto real com clube fora da base local — placar e agenda acima são oficiais; análises detalhadas exigem o time cadastrado.
            </p>
          )}
        </div>
      ) : isFootball ? (
        <div className="panel px-4 py-8 text-center text-[12px] text-faint">Análises indisponíveis para este confronto.</div>
      ) : (
        <div className="space-y-6">
          <section>
            <SectionTitle
              eyebrow="Times"
              title="Produção ofensiva das equipes"
              description="Pontos por jogo com ajuste de ritmo e defesa adversária."
            />
            <div className="grid gap-4 md:grid-cols-2">
              {nbaTeamCards.map((card) => (
                <StatsBarCard key={card.id} card={card} />
              ))}
            </div>
          </section>

          <section>
            <SectionTitle eyebrow="Player props" title={`${home.abbr} · destaques`} description="Top atletas por uso e matchup." />
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {nbaHomeCards.map((card) => (
                <StatsBarCard key={card.id} card={card} />
              ))}
            </div>
          </section>

          <section>
            <SectionTitle eyebrow="Player props" title={`${away.abbr} · destaques`} description="Top atletas por uso e matchup." />
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {nbaAwayCards.map((card) => (
                <StatsBarCard key={card.id} card={card} />
              ))}
            </div>
          </section>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 text-[10px] text-faint">
        <span className="inline-flex items-center gap-1"><CalendarDays size={11} /> {formatKickoff(fixture.kickoff)}</span>
        <span className="inline-flex items-center gap-1"><Timer size={11} /> {fixture.status === "scheduled" ? "não iniciado" : fixture.status === "live" ? "em andamento" : "encerrado"}</span>
        <Link href={isFootball ? "/futebol" : "/nba"} className="ml-auto inline-flex items-center gap-1 font-semibold text-muted transition hover:text-white">
          <ArrowLeft size={11} /> Voltar
        </Link>
      </div>
    </div>
  );
}
