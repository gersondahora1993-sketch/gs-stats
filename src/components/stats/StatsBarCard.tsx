"use client";

import Link from "next/link";
import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  Clock3,
  Home,
  Minus,
  Plus,
  Radio,
  Target,
  Trophy,
} from "lucide-react";
import type { AnalysisCard, WindowKey } from "@/lib/types";
import { computeAnalytics, isHit, sideForMetric } from "@/lib/engine/analytics";
import { Crest } from "@/components/ui/Crest";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { StatsBarChart } from "@/components/charts/StatsBarChart";
import { useLiveEvent } from "@/components/live/LiveProvider";
import { cardHref, entityHref, teamHref } from "@/lib/links";
import { formatFullDateTime, formatKickoff } from "@/lib/format";
import { formatLine } from "@/lib/metrics";

const WINDOW_SIZE: Record<string, number | null> = { temp: null, h2h: null, l3: 3, l5: 5, l8: 8, l10: 10, l15: 15, l20: 20 };

const MATCHUP_STYLE: Record<string, string> = {
  A: "border-over/55 text-over",
  B: "border-over/40 text-over",
  C: "border-gold/50 text-gold",
  D: "border-under/50 text-under",
};

interface StatsBarCardProps {
  card: AnalysisCard;
  defaultWindow?: WindowKey;
  linkToAnalysis?: boolean;
  className?: string;
  showSampleTable?: boolean;
}

export function StatsBarCard({ card, defaultWindow = "l10", linkToAnalysis = true, className = "", showSampleTable = false }: StatsBarCardProps) {
  const [line, setLine] = useState(card.line);
  const [draft, setDraft] = useState(formatLine(card.line));
  const [perfectFeedback, setPerfectFeedback] = useState(false);
  const [activeWindow, setActiveWindow] = useState<WindowKey>(defaultWindow);
  const liveEvent = useLiveEvent(card.fixtureId);
  const side = sideForMetric(card.metric);

  const analytics = useMemo(
    () =>
      computeAnalytics({
        samples: card.samples,
        h2hSamples: card.h2hSamples,
        line,
        metric: card.metric,
        matchupIndex: card.matchup.index,
      }),
    [card, line],
  );

  const chartSamples = useMemo(() => {
    if (activeWindow === "h2h") return card.h2hSamples;
    const size = WINDOW_SIZE[activeWindow];
    return size ? card.samples.slice(-size) : card.samples;
  }, [activeWindow, card.samples, card.h2hSamples]);

  const pinnedActive = card.pinned && line === card.line ? card.pinned : null;
  const projection = card.pinned?.projection ?? analytics.projection;
  const chance = pinnedActive?.chance ?? analytics.chance;
  const score = pinnedActive?.score ?? analytics.score;
  const windows = card.pinned && line === card.line ? card.windows : analytics.windows;

  const activeStat = windows.find((w) => w.key === activeWindow);
  const delta = projection - line;
  const favorable = side === "over" ? delta >= 0 : delta <= 0;
  const projectionLabel = projection.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const deltaLabel = `${delta >= 0 ? "+" : "−"}${Math.abs(delta).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  const liveProgress = liveEvent ? liveEvent.progress / 100 : card.live ? card.live.progress / 100 : 0;
  const liveCurrent =
    liveEvent || card.live
      ? Math.max(0, Math.round(projection * Math.max(0, Math.min(1.15, liveProgress))))
      : undefined;
  const livePct = liveCurrent !== undefined && line > 0 ? Math.min(100, Math.round((liveCurrent / line) * 100)) : 0;

  const step = card.metric.lineStep;
  const minLine = step;
  const maxLine = card.metric.key.startsWith("team") ? 200 : card.metric.key === "pts" || card.metric.key === "pra" ? 80 : 40;

  const applyLine = (value: number) => {
    const next = Math.round(value * 10) / 10;
    const clamped = Math.min(maxLine, Math.max(minLine, next));
    setLine(clamped);
    setDraft(formatLine(clamped));
  };

  const adjust = (direction: 1 | -1) => {
    applyLine(line + direction * step);
  };

  const handleDraft = (raw: string) => {
    const cleaned = raw.replace(/[^\d.,-]/g, "");
    setDraft(cleaned);
    const parsed = Number(cleaned.replace(",", "."));
    if (cleaned !== "" && Number.isFinite(parsed) && parsed > 0) {
      setLine(Math.min(maxLine, Math.max(minLine, Math.round(parsed * 10) / 10)));
    }
  };

  const normalizeDraft = () => {
    const parsed = Number(draft.replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) applyLine(parsed);
    else setDraft(formatLine(line));
  };

  const handleDraftKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      adjust(1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      adjust(-1);
    }
  };

  /** Encontra a linha que faz TODOS os jogos da janela ativa baterem (100%). */
  const applyPerfectLine = () => {
    const values = chartSamples.map((sample) => sample.value);
    if (values.length === 0) return;
    const target =
      side === "over"
        ? Math.min(...values) - step
        : Math.max(...values) + step;
    applyLine(target);
    setPerfectFeedback(true);
    window.setTimeout(() => setPerfectFeedback(false), 1600);
  };

  const activeLabel = windows.find((window) => window.key === activeWindow)?.label ?? "L10";

  const badgeLine = formatLine(line);
  const nameSize = card.entityName.length > 18 ? "text-[26px] sm:text-[30px]" : card.entityName.length > 13 ? "text-[30px] sm:text-[34px]" : "text-[34px] sm:text-[38px]";

  return (
    <article
      className={`panel relative w-full min-w-0 overflow-hidden ${className}`}
      aria-label={`Análise estatística de ${card.entityName} — ${card.metric.fullLabel}`}
    >
      <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-brand/20 blur-[90px]" />
      <div className="pointer-events-none absolute -left-20 top-10 h-40 w-40 rounded-full bg-over/5 blur-[70px]" />

      {/* ————— Cabeçalho ————— */}
      <header className="relative px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
        <div className="flex items-start justify-between gap-3">
          <div className="relative flex shrink-0 items-end justify-center pt-1">
            <div className="absolute inset-x-1 bottom-0 h-14 rounded-full bg-black/60 blur-xl" />
            {linkToAnalysis ? (
              <Link href={entityHref(card)} aria-label={`Abrir página de ${card.entityName}`} className="relative">
                <Crest crest={card.entityCrest} size={92} alt={card.entityName} className="drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)]" />
              </Link>
            ) : (
              <Crest crest={card.entityCrest} size={92} alt={card.entityName} className="relative drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)]" />
            )}
          </div>

          <div className="min-w-0 flex-1 text-right">
            <h3 className={`font-display font-extrabold leading-[0.95] tracking-tight text-white ${nameSize}`}>
              {linkToAnalysis ? (
                <Link href={entityHref(card)} className="transition hover:text-white/90">
                  {card.entityName}
                </Link>
              ) : (
                card.entityName
              )}
            </h3>

            <div className="mt-2 flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-[12px] text-muted">
              <Clock3 size={12} className="text-faint" />
              <span className="tabular-nums">{formatKickoff(card.kickoff)}</span>
              <span className="text-faint">·</span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">{card.entityMeta}</span>
            </div>

            <div className="mt-2 flex justify-end">
              <span className="inline-flex items-center gap-2 rounded-lg border border-over/25 bg-over/[0.09] px-3 py-1.5 text-[13px] font-bold text-over shadow-[0_0_18px_-6px_rgba(0,230,118,0.55)]">
                <span className="text-[11px] font-black uppercase opacity-80">{side === "over" ? "O" : "U"}</span>
                <span className="tabular-nums">{badgeLine}</span>
                <span className="font-semibold">{card.metric.label}</span>
              </span>
            </div>

            <div className="mt-2 flex items-center justify-end gap-2 text-[13px]">
              <ArrowLeftRight size={13} className="text-faint" />
              <Link href={teamHref(card.opponentId)} aria-label={`Abrir página de ${card.opponentName}`}>
                <Crest crest={card.opponentCrest} size={18} />
              </Link>
              <Home size={12} className={card.home ? "text-faint" : "text-gold"} aria-label={card.home ? "Mando do time analisado" : "Mando do adversário"} />
              <span className="text-faint">x</span>
              <Link href={teamHref(card.opponentId)} className="truncate font-semibold text-white/90 transition hover:text-white">
                {card.opponentName}
              </Link>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
              <span className="rounded-md border border-white/10 bg-black/40 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-muted">
                {card.phase}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-gold">
                <Trophy size={12} />
                {card.leagueName}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => adjust(-1)}
                aria-label="Diminuir linha"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-white/10 bg-elevated text-muted transition hover:border-white/20 hover:text-white active:scale-95"
              >
                <Minus size={13} />
              </button>
              <input
                value={draft}
                onChange={(event) => handleDraft(event.target.value)}
                onBlur={normalizeDraft}
                onKeyDown={handleDraftKey}
                inputMode="decimal"
                aria-label="Digitar linha alvo manualmente"
                title="Digite a linha desejada (ex.: 10,5). O gráfico recalcula na hora."
                className="h-7 w-[62px] rounded-md border border-white/10 bg-black/50 px-1 text-center text-[14px] font-extrabold tabular-nums text-white outline-none transition focus:border-over/60 focus:ring-2 focus:ring-over/20"
              />
              <button
                type="button"
                onClick={() => adjust(1)}
                aria-label="Aumentar linha"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-white/10 bg-elevated text-muted transition hover:border-white/20 hover:text-white active:scale-95"
              >
                <Plus size={13} />
              </button>
              <button
                type="button"
                onClick={applyPerfectLine}
                disabled={chartSamples.length === 0}
                aria-label={`Ajustar linha para 100% na janela ${activeLabel}`}
                title={`Colocar a linha no ponto em que TODOS os jogos da janela ${activeLabel} batem (100%)`}
                className={`ml-0.5 inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[9px] font-extrabold uppercase tracking-wide transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
                  perfectFeedback
                    ? "border-over bg-over text-[#04140B]"
                    : "border-over/30 bg-over/[0.08] text-over hover:border-over/60 hover:bg-over/15"
                }`}
              >
                <Target size={10} />
                {perfectFeedback ? "100% ✓" : "100%"}
              </button>
            </div>
            <p className="mt-1.5 text-right text-[9px] text-faint">
              digite a linha · <span className="font-semibold text-over">100%</span> acha o melhor ponto da janela {activeLabel}
            </p>
          </div>
        </div>
      </header>

      {/* ————— Painel de KPIs + gráfico ————— */}
      <div className="relative mx-1.5 mb-1.5 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#08090C]">
        <div className="grid grid-cols-4 gap-1 border-b border-white/[0.05] px-2 py-3 sm:px-3">
          <Kpi label="Projeção">
            <span className={`text-[19px] font-extrabold leading-none tabular-nums sm:text-[21px] ${favorable ? "text-over" : "text-under"}`}>
              {projectionLabel}
              {delta >= 0 ? (
                <ArrowUpRight size={14} className="ml-0.5 inline-block align-top" />
              ) : (
                <ArrowDownRight size={14} className="ml-0.5 inline-block align-top" />
              )}
            </span>
            <span className={`mt-1 block text-[10px] font-medium ${favorable ? "text-over/75" : "text-under/85"}`}>
              {deltaLabel} {delta >= 0 ? "acima" : "abaixo"}
            </span>
          </Kpi>

          <Kpi label="Bateu">
            <span className="text-[19px] font-extrabold leading-none tabular-nums text-over sm:text-[21px]">
              {activeStat?.pct === null || activeStat === undefined ? "–" : `${activeStat.pct}%`}
            </span>
            <span className="mt-1 block text-[10px] font-medium text-muted">
              {activeStat && activeStat.total > 0 ? `${activeStat.hits} de ${activeStat.total}` : "sem jogos"} · {activeStat?.label ?? "H2H"}
            </span>
          </Kpi>

          <Kpi label="Score">
            <ScoreRing score={score} size={40} />
            <span className="mt-1 block text-[10px] font-medium text-muted">chance {chance}%</span>
          </Kpi>

          <Kpi label="Matchup">
            <span
              className={`grid h-10 w-10 place-items-center rounded-full border-2 bg-black/40 font-display text-[18px] font-extrabold ${MATCHUP_STYLE[analytics.matchup.grade]}`}
            >
              {analytics.matchup.grade}
            </span>
            <span className="mt-1 block text-[10px] font-medium text-muted">{analytics.matchup.label}</span>
          </Kpi>
        </div>

        {liveCurrent !== undefined && (
          <div className="flex items-center gap-2 border-b border-white/[0.05] px-3 py-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-over/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-over">
              <span className="h-1.5 w-1.5 animate-pulse-live rounded-full bg-over" />
              <Radio size={9} /> {card.live?.period ?? "live"}
            </span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
              <div className="h-full rounded-full bg-over transition-all duration-700" style={{ width: `${livePct}%` }} />
            </div>
            <span className="text-[11px] font-bold tabular-nums text-white">
              {liveCurrent} <span className="font-medium text-muted">/ {badgeLine}</span>
            </span>
          </div>
        )}

        <div className="px-1 pt-1">
          <StatsBarChart
            samples={chartSamples}
            line={line}
            side={side}
            metric={card.metric}
            liveCurrent={liveCurrent}
            livePeriod={liveEvent?.period ?? card.live?.period}
            liveOpponentName={card.opponentName}
            liveOpponentCrest={card.opponentCrest}
            emptyLabel={activeWindow === "h2h" ? "Sem confrontos diretos" : "Sem amostras"}
          />
        </div>

        {/* ————— Últimos jogos em sequência ————— */}
        {chartSamples.length > 0 && (
          <div className="border-t border-white/[0.06] bg-[#0A0C0F] px-3 py-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-faint">
                {activeWindow === "h2h" ? "Confrontos diretos · em sequência" : "Últimos jogos · em sequência"}
              </span>
              <span className="text-[8.5px] tabular-nums text-faint">mais recente primeiro</span>
            </div>
            <ol className="divide-y divide-white/[0.04]">
              {[...chartSamples].reverse().slice(0, 5).map((sample, index) => {
                const hit = isHit(sample.value, line, side);
                return (
                  <li key={`${sample.date}-${sample.opponentId}-${index}`} className="flex items-center gap-2 py-1">
                    <span className="w-[74px] shrink-0 text-[9px] tabular-nums text-muted">{formatKickoff(sample.date)}</span>
                    <span className="w-[30px] shrink-0 text-center text-[8px] font-bold uppercase text-faint">{sample.home ? "casa" : "fora"}</span>
                    <Crest crest={sample.opponentCrest} size={15} />
                    <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-white/85">{sample.opponentName}</span>
                    {sample.result && sample.result !== "—" && (
                      <span className="shrink-0 text-[8.5px] tabular-nums text-faint">{sample.result}</span>
                    )}
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${hit ? "bg-over/10 text-over" : "bg-under/10 text-under"}`}>
                      {sample.value}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* ————— Tabs de janelas ————— */}
        <div className="grid grid-cols-4 border-t border-white/[0.06] bg-[#0A0C0F] sm:grid-cols-8">
          {windows.map((window) => {
            const active = window.key === activeWindow;
            return (
              <button
                key={window.key}
                type="button"
                onClick={() => setActiveWindow(window.key)}
                className={`relative flex flex-col items-center gap-0.5 px-0.5 py-2.5 transition ${
                  active ? "bg-white/[0.055]" : "hover:bg-white/[0.03]"
                }`}
                aria-pressed={active}
              >
                {active && <span className="absolute inset-x-2 top-0 h-[2px] rounded-full bg-over" />}
                <span className={`text-[10.5px] font-semibold ${active ? "text-white" : "text-faint"}`}>{window.label}</span>
                <span className={`text-[12.5px] font-extrabold tabular-nums ${window.pct === null ? "text-faint" : active ? "text-over" : "text-over/70"}`}>
                  {window.pct === null ? "–" : `${window.pct}%`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {showSampleTable && (
        <div className="border-t border-white/[0.06] bg-[#06070A]">
          <div className="flex flex-wrap items-center justify-between gap-1 px-3 py-2">
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-faint">
              Série histórica · {card.samples.length} jogos
            </span>
            <span className="text-[9px] text-faint">
              linha <span className="font-bold text-white/80">{formatLine(line)}</span> ·{" "}
              <span className="font-bold text-over">{side === "over" ? "over" : "under"}</span>
            </span>
          </div>
          <div className="max-h-[360px] overflow-auto">
            <table className="w-full text-[10px] sm:min-w-[420px] sm:text-[10.5px]">
              <thead className="sticky top-0 z-10 bg-[#06070A]">
                <tr className="border-y border-white/[0.05] text-[8px] uppercase tracking-[0.1em] text-faint">
                  <th className="px-2 py-1.5 text-left font-semibold">Data · hora</th>
                  <th className="px-2 py-1.5 text-left font-semibold">Adversário</th>
                  <th className="hidden px-1 py-1.5 text-center font-semibold sm:table-cell">Mando</th>
                  <th className="px-1 py-1.5 text-center font-semibold">{card.metric.short}</th>
                  <th className="px-2 py-1.5 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {[...card.samples].reverse().map((sample, index) => {
                  const hit = isHit(sample.value, line, side);
                  return (
                    <tr key={`${sample.date}-${index}`} className="border-b border-white/[0.035] last:border-b-0 hover:bg-white/[0.02]">
                      <td className="whitespace-nowrap px-2 py-1.5 text-[9px] tabular-nums text-muted sm:text-[10.5px]">{formatFullDateTime(sample.date)}</td>
                      <td className="px-2 py-1.5">
                        <span className="flex items-center gap-1">
                          <Crest crest={sample.opponentCrest} size={13} />
                          <span className="max-w-[92px] truncate font-semibold text-white/85 sm:max-w-none">{sample.opponentName}</span>
                        </span>
                      </td>
                      <td className="hidden px-1 py-1.5 text-center text-[8.5px] uppercase text-faint sm:table-cell">{sample.home ? "casa" : "fora"}</td>
                      <td className={`px-1 py-1.5 text-center font-extrabold tabular-nums ${hit ? "text-over" : "text-under"}`}>{sample.value}</td>
                      <td className="px-2 py-1.5 text-right">
                        <span className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded px-1 py-0.5 text-[8px] font-bold uppercase ${hit ? "bg-over/10 text-over" : "bg-under/10 text-under"}`}>
                          {hit ? "bateu" : "não bateu"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {linkToAnalysis && (
        <Link
          href={cardHref({ ...card, line })}
          className="group flex items-center justify-between gap-2 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint transition hover:text-white"
        >
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-1 w-1 rounded-full bg-brand" />
            Abrir análise completa · {card.metric.short}
          </span>
          <ChevronRight size={14} className="transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </article>
  );
}

function Kpi({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-start text-center">
      <span className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8B949E] sm:text-[9.5px]">{label}</span>
      {children}
    </div>
  );
}
