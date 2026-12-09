import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, ChevronRight, Clock3, Info, MapPin, Sparkles, TrendingUp, Trophy } from "lucide-react";
import { StatsBarCard } from "@/components/stats/StatsBarCard";
import { formatKickoff } from "@/lib/format";
import { Crest } from "@/components/ui/Crest";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { getCardById } from "@/lib/engine";
import { sportsApi } from "@/services/sportsApi";
import { sideForMetric } from "@/lib/engine/analytics";
import { formatLine, formatMetricValue } from "@/lib/metrics";
import { LEAGUE_MAP } from "@/lib/data/leagues";
import { playerHref, teamHref } from "@/lib/links";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const card = getCardById(decodeURIComponent(id));
  if (!card) return { title: "Análise não encontrada" };
  return {
    title: `${card.entityName} × ${card.opponentName} — ${card.metric.label}`,
    description: `Análise de ${card.metric.fullLabel} para ${card.entityName}: projeção, hit rate L5–L20, H2H e score de confiança.`,
  };
}

export default async function AnalysisPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ line?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const parsedLine = query.line !== undefined && !Number.isNaN(Number(query.line)) ? Number(query.line) : undefined;
  const base = getCardById(decodeURIComponent(id), parsedLine);
  if (!base) notFound();
  // Histórico real do time (quando houver cobertura ESPN).
  const [card] = await sportsApi.upgradeCards([base]).catch(() => [base]);

  const relatedBase = (await sportsApi.relatedCards(card, card.sport === "basketball" ? 11 : 8).catch(() => []));
  const related = await sportsApi.upgradeCards(relatedBase).catch(() => relatedBase);
  const fixture = await sportsApi.fixtureById(card.fixtureId).catch(() => null);
  const league = LEAGUE_MAP.get(card.leagueId);

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-faint">
        <Link href="/" className="transition hover:text-white">Início</Link>
        <ChevronRight size={10} />
        <Link href={card.sport === "football" ? "/futebol" : "/nba"} className="transition hover:text-white">
          {card.sport === "football" ? "Futebol" : "NBA"}
        </Link>
        <ChevronRight size={10} />
        <span className="text-muted">{card.leagueName}</span>
        <ChevronRight size={10} />
        <span className="text-white/80">{card.entityName}</span>
      </nav>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,560px)_minmax(0,1fr)]">
        <div className="mx-auto w-full min-w-0 max-w-[560px] xl:mx-0">
          <StatsBarCard card={card} linkToAnalysis={false} showSampleTable />
        </div>

        <div className="space-y-4">
          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5">
              <div>
                <h2 className="font-display text-[17px] font-bold leading-none text-white">Outros mercados</h2>
                <p className="mt-0.5 text-[9.5px] text-faint">Mesmo confronto, métricas diferentes</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-bold uppercase text-faint">
                <Sparkles size={9} /> {related.length}
              </span>
            </div>
            <div className="grid max-h-[420px] gap-0 overflow-y-auto sm:grid-cols-2 xl:grid-cols-1">
              {related.map((item, index) => (
                <Link
                  key={item.id}
                  href={`/analise/${encodeURIComponent(item.id)}?line=${item.line}`}
                  className="group flex items-center gap-2 border-b border-white/[0.04] px-3 py-2 transition last:border-b-0 hover:bg-white/[0.025]"
                >
                  <span className="w-4 text-[9px] font-bold tabular-nums text-faint">{`${index + 1}`.padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] font-semibold text-white/90">{item.metric.label}</span>
                      <span className="rounded bg-over/10 px-1 py-px text-[8.5px] font-bold text-over">
                        {sideForMetric(item.metric) === "over" ? "O" : "U"} {formatLine(item.line)}
                      </span>
                    </div>
                    <div className="text-[9.5px] text-faint">
                      proj. {formatMetricValue(item.projection, item.metric)} · L10 {item.windows.find((w) => w.key === "l10")?.pct ?? "–"}%
                    </div>
                  </div>
                  <ScoreRing score={item.score} size={27} strokeWidth={2.5} />
                  <ArrowRight size={11} className="text-faint transition group-hover:translate-x-0.5 group-hover:text-white" />
                </Link>
              ))}
            </div>
          </section>

          <section className="panel p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[16px] font-bold text-white">Contexto do confronto</h3>
              <Link href={card.scope === "player" ? playerHref(card.entityId) : teamHref(card.entityId)} className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-muted transition hover:text-white">
                {card.scope === "player" ? "Jogador" : "Time"} <ArrowRight size={10} />
              </Link>
            </div>
            <div className="mt-2.5 flex items-center gap-2.5 rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-2">
              <Crest crest={card.entityCrest} size={30} />
              <div className="min-w-0 flex-1 text-[11px]">
                <div className="truncate font-semibold text-white/90">{card.entityName}</div>
                <div className="text-[9.5px] text-faint">{card.home ? "Mandante" : "Visitante"}</div>
              </div>
              <span className="text-[10px] font-bold text-faint">x</span>
              <div className="min-w-0 flex-1 text-right text-[11px]">
                <div className="truncate font-semibold text-white/90">{card.opponentName}</div>
                <div className="text-[9.5px] text-faint">{card.home ? "Visitante" : "Mandante"}</div>
              </div>
              <Crest crest={card.opponentCrest} size={30} />
            </div>

            <dl className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10px]">
              <div className="rounded-md border border-white/[0.06] bg-black/20 px-2 py-1.5">
                <dt className="flex items-center gap-1 text-[8.5px] uppercase tracking-wide text-faint"><Trophy size={9} /> Competição</dt>
                <dd className="mt-0.5 truncate font-semibold text-white/85">{card.leagueName}</dd>
              </div>
              <div className="rounded-md border border-white/[0.06] bg-black/20 px-2 py-1.5">
                <dt className="flex items-center gap-1 text-[8.5px] uppercase tracking-wide text-faint"><Clock3 size={9} /> Início</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-white/85">{formatKickoff(card.kickoff)}</dd>
              </div>
              <div className="rounded-md border border-white/[0.06] bg-black/20 px-2 py-1.5">
                <dt className="flex items-center gap-1 text-[8.5px] uppercase tracking-wide text-faint"><MapPin size={9} /> Local</dt>
                <dd className="mt-0.5 truncate font-semibold text-white/85">{fixture?.venue ?? league?.country ?? "—"}</dd>
              </div>
              <div className="rounded-md border border-white/[0.06] bg-black/20 px-2 py-1.5">
                <dt className="flex items-center gap-1 text-[8.5px] uppercase tracking-wide text-faint"><TrendingUp size={9} /> Mercado</dt>
                <dd className="mt-0.5 truncate font-semibold text-white/85">{card.metric.fullLabel}</dd>
              </div>
            </dl>

            {card.live && (
              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-over/20 bg-over/[0.06] px-2.5 py-2">
                <span className="h-1.5 w-1.5 animate-pulse-live rounded-full bg-over" />
                <span className="text-[10px] font-bold uppercase tracking-wide text-over">Ao vivo {card.live.period}</span>
                <span className="ml-auto text-[11px] font-extrabold tabular-nums text-white">
                  {card.live.current} <span className="font-medium text-muted">/ {formatLine(card.line)}</span>
                </span>
              </div>
            )}
          </section>

          <section className="panel p-3.5">
            <h3 className="font-display text-[16px] font-bold text-white">Como o GS calcula</h3>
            <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted">
              <li className="flex gap-1.5">
                <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-brand-bright" />
                <span><strong className="text-white/80">Projeção:</strong> média ponderada por recência (peso maior para os últimos jogos) + ajuste de mando e matchup.</span>
              </li>
              <li className="flex gap-1.5">
                <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-over" />
                <span><strong className="text-white/80">Chance:</strong> probabilidade normal com correção de continuidade e desvio-padrão da amostra.</span>
              </li>
              <li className="flex gap-1.5">
                <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-gold" />
                <span><strong className="text-white/80">Score:</strong> 36% chance + 26% hit L10 + 16% matchup + 10% consistência + 12% margem sobre a linha.</span>
              </li>
              <li className="flex gap-1.5">
                <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-brand" />
                <span><strong className="text-white/80">Bateu:</strong> proporção de jogos em que o valor superou (over) ou ficou abaixo (under) da linha selecionada.</span>
              </li>
              <li className="flex gap-1.5">
                <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-over" />
                <span><strong className="text-white/80">Linha manual:</strong> digite o valor direto no card (aceita vírgula ou ponto) e o gráfico recalcula na hora. O botão <strong className="text-over">100%</strong> posiciona a linha no ponto em que todos os jogos da janela ativa batem — útil quando o atleta oscila.</span>
              </li>
            </ul>
          </section>
        </div>
      </div>

      {/* ————— Amostras: a tabela vive dentro do card para acompanhar a linha digitada ————— */}

      {/* ————— Relacionados ————— */}
      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="font-display text-[20px] font-extrabold leading-none text-white">Continue analisando</h2>
            <p className="mt-1 text-[10.5px] text-faint">Outros confrontos com score alto no dia</p>
          </div>
          <Link href={card.sport === "football" ? "/futebol" : "/nba"} className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-muted transition hover:text-white">
            Ver todos <ArrowRight size={11} />
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {related.slice(0, 3).map((item) => (
            <div key={item.id} className="relative">
              <StatsBarCard card={item} />
            </div>
          ))}
        </div>
        {related.length === 0 && (
          <div className="panel flex items-center gap-2 px-4 py-6 text-[11px] text-faint">
            <Info size={13} /> Nenhum mercado relacionado disponível.
          </div>
        )}
      </section>

      <Link href={card.sport === "football" ? "/futebol" : "/nba"} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted transition hover:text-white">
        <ArrowLeft size={12} /> Voltar para {card.sport === "football" ? "futebol" : "NBA"}
      </Link>
    </div>
  );
}
