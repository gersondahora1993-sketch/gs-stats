import Link from "next/link";
import { ArrowRight, CircleDot, Clock3, Layers, Users } from "lucide-react";
import { PageHero } from "@/components/layout/PageHero";
import { RecentResults } from "@/components/results/RecentResults";
import { NbaBoard } from "@/components/nba/NbaBoard";
import { NbaStandings } from "@/components/standings/NbaStandings";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Crest } from "@/components/ui/Crest";
import { NBA_TEAMS } from "@/lib/data/nba";
import { ALL_NBA_PLAYERS, getNbaSquad } from "@/lib/data/players";
import { getNbaPlayerCards, getNbaPropBoard, getNbaTeamCards } from "@/lib/engine";
import { isDemoMode, sportsApi } from "@/services/sportsApi";
import { getMetrics } from "@/lib/metrics";
import { playerHref, teamHref } from "@/lib/links";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "NBA · Player Props e Times",
  description: "PTS, REB, AST, 3PM, 3PA, 2PM, combos PRA/PR/AR/PA e turnovers com análise estatística por jogador e time da NBA.",
};

export default async function NbaPage() {
  // Grade, tabela e resultados reais (ESPN) — atualizam sozinhos.
  // Sem jogo hoje, a grade mostra os da noite anterior.
  const day = await sportsApi.dayFixtures({ sport: "basketball" }).catch(() => null);
  const fixtures = day?.fixtures ?? [];
  const dayLabel = day?.day === "ontem" ? `Jogos de ontem à noite · ${day.dateLabel}` : "Jogos de hoje";
  const { nba: standings } = await sportsApi.realStandings("nba").catch(() => ({ football: [], nba: [] }));
  const { nba: recentNba, real: realResults } = await sportsApi.recentResults("basketball", 5).catch(() => ({ football: [], nba: [], real: false }));
  const demo = isDemoMode();
  const rawPlayers = getNbaPropBoard(24, 8, { fixtures });
  const players = await sportsApi.upgradeCards(rawPlayers).catch(() => rawPlayers);
  const rawTeams = getNbaTeamCards(30, { fixtures });
  const teams = await sportsApi.upgradeCards(rawTeams).catch(() => rawTeams);
  const rawHighlights = getNbaPlayerCards(6, { fixtures });
  const highlights = await sportsApi.upgradeCards(rawHighlights).catch(() => rawHighlights);
  const metrics = getMetrics("basketball", "player");
  const live = fixtures.filter((fixture) => fixture.status === "live");
  const recentResults = recentNba;

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow="Basquete · NBA"
        title={<>Player props com <span className="text-over">precisão</span> de mercado</>}
        description="Pontos, rebotes, assistências, cestas de 3, tentativas, cestas de 2, combos (PRA, PR, AR, PA) e turnovers — com seletor de linha e janelas móveis."
        stats={[
          { label: "franquias", value: NBA_TEAMS.length },
          { label: "atletas", value: ALL_NBA_PLAYERS.length },
          { label: "mercados", value: metrics.length },
          { label: "ao vivo", value: live.length },
        ]}
      />

      <RecentResults nba={recentResults} real={realResults} />

      <div className="grid gap-4 lg:grid-cols-3">
        {highlights.slice(0, 3).map((card, index) => (
          <div key={card.id} className="panel flex items-center gap-3 px-3 py-3">
            <span className={`font-display text-[26px] font-extrabold tabular-nums ${index === 0 ? "text-gold" : "text-faint"}`}>0{index + 1}</span>
            <Crest crest={card.entityCrest} size={38} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-bold text-white">{card.entityName}</div>
              <div className="text-[10px] text-muted">
                {card.metric.label} · <span className="font-bold text-over">O {card.line}</span> · {card.hitRate}% L10
              </div>
            </div>
            <Link href={`/analise/${encodeURIComponent(card.id)}?line=${card.line}`} className="grid h-7 w-7 place-items-center rounded-md border border-white/10 text-faint transition hover:border-over/40 hover:text-white">
              <ArrowRight size={13} />
            </Link>
          </div>
        ))}
      </div>

      <div className="panel flex flex-wrap items-center gap-2 px-3 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-faint">
          <Clock3 size={11} /> {dayLabel}
        </span>
        {fixtures.length === 0 ? (
          <span className="flex-1 py-1 text-center text-[11px] text-faint">Nenhum jogo da NBA hoje e ontem — a grade volta sozinha no próximo dia com jogos.</span>
        ) : (
          <div className="flex flex-1 flex-wrap items-center gap-1.5">
            {fixtures.slice(0, 8).map((fixture) => {
            const home = NBA_TEAMS.find((team) => team.id === fixture.homeId);
            const away = NBA_TEAMS.find((team) => team.id === fixture.awayId);
            if (!home || !away) return null;
            return (
              <Link
                key={fixture.id}
                href={`/jogo/${encodeURIComponent(fixture.id)}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-black/30 px-2 py-1 text-[10px] transition hover:border-over/30"
              >
                <Crest crest={home.crest} size={13} />
                <span className="font-semibold text-white/80">{home.abbr}</span>
                <span className="text-faint">x</span>
                <span className="font-semibold text-white/80">{away.abbr}</span>
                {fixture.status === "live" && <span className="h-1 w-1 animate-pulse-live rounded-full bg-over" />}
              </Link>
            );
          })}
          </div>
        )}
        <span className="inline-flex items-center gap-1 text-[9.5px] text-faint">
          <Layers size={10} /> {fixtures.length} {fixtures.length === 1 ? "partida" : "partidas"}
        </span>
      </div>

      <SectionTitle
        eyebrow="Player props"
        title="Board completo da NBA"
        description="Filtre por mercado (PTS, REB, AST, 3PM, 3PA, 2PM, PRA, PR, AR, PA, TO) e por atleta. Os cards recalculam hit rate, projeção e score ao vivo."
        action={
          <Link href="/#melhores" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10.5px] font-semibold text-muted transition hover:text-white">
            Melhores entradas NBA <ArrowRight size={11} />
          </Link>
        }
      />
      <NbaBoard playerCards={players} teamCards={teams} />

      <SectionTitle
        eyebrow="Classificação"
        title="Temporada regular"
        description="Campanha por conferência, eficiência ofensiva e sequências atuais."
      />
      <NbaStandings rows={standings} />

      <section className="panel p-4">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-over/25 bg-over/10 text-over">
            <CircleDot size={16} />
          </span>
          <div>
            <h3 className="font-display text-[16px] font-bold leading-none text-white">Métricas suportadas</h3>
            <p className="mt-0.5 text-[10px] text-faint">Todas as linhas usam passo de 0,5 e recalculo instantâneo</p>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {metrics.map((metric) => (
            <div key={metric.key} className="flex items-start gap-2 rounded-lg border border-white/[0.06] bg-black/25 px-2.5 py-2">
              <span className="rounded bg-over/10 px-1.5 py-0.5 text-[9px] font-extrabold text-over">{metric.short}</span>
              <div>
                <div className="text-[11px] font-semibold text-white/85">{metric.fullLabel}</div>
                <div className="text-[9.5px] leading-relaxed text-faint">{metric.description}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-[16px] font-bold text-white">Elencos monitorados</h3>
          <span className="inline-flex items-center gap-1 text-[9.5px] text-faint">
            <Users size={11} /> {ALL_NBA_PLAYERS.length} atletas
          </span>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {NBA_TEAMS.slice(0, 12).map((team) => {
            const roster = getNbaSquad(team.id).slice(0, 4);
            return (
              <div key={team.id} className="rounded-lg border border-white/[0.06] bg-black/25 px-2.5 py-2">
                <Link href={teamHref(team.id)} className="flex items-center gap-1.5 transition hover:text-white">
                  <Crest crest={team.crest} size={17} />
                  <span className="text-[11px] font-bold text-white/90">{team.abbr}</span>
                  <span className="ml-auto text-[8.5px] uppercase text-faint">{team.conference}</span>
                </Link>
                <div className="mt-1 space-y-0.5">
                  {roster.map((player) => (
                    <Link key={player.id} href={playerHref(player.curatedId ?? player.id)} className="flex items-center justify-between gap-1 text-[9.5px] transition hover:text-white">
                      <span className="truncate text-muted">{player.name}</span>
                      <span className="ml-1 shrink-0 text-faint">{player.position}{player.number ? ` · #${player.number}` : ""}</span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
