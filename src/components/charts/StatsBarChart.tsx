"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MetricDefinition, StatSample } from "@/lib/types";
import { formatShortDate, formatTime } from "@/lib/format";
import { crestDataUri } from "@/lib/crest";
import type { Side } from "@/lib/engine/analytics";
import { formatLine } from "@/lib/metrics";

interface StatsBarChartProps {
  samples: StatSample[];
  line: number;
  side: Side;
  metric: MetricDefinition;
  emptyLabel?: string;
  liveCurrent?: number;
  livePeriod?: string;
  liveOpponentName?: string;
  liveOpponentCrest?: StatSample["opponentCrest"];
}

const PAD_LEFT = 38;
const PAD_TOP = 16;
const PLOT_H = 166;
const X_AREA = 70;
const PAD_RIGHT = 8;
const MIN_SLOT = 27;
const MAX_SLOT = 52;

function niceCeil(value: number): number {
  if (value <= 5) return Math.ceil(value);
  if (value <= 12) return Math.ceil(value / 2) * 2;
  if (value <= 30) return Math.ceil(value / 4) * 4;
  if (value <= 80) return Math.ceil(value / 5) * 5;
  return Math.ceil(value / 10) * 10;
}

function truncate(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

export function StatsBarChart({
  samples,
  line,
  side,
  metric,
  emptyLabel = "Sem amostras nesta janela",
  liveCurrent,
  livePeriod,
  liveOpponentName,
  liveOpponentCrest,
}: StatsBarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (width > 0) setContainerWidth(Math.floor(width));
    });
    observer.observe(element);
    setContainerWidth(Math.floor(element.getBoundingClientRect().width));
    return () => observer.disconnect();
  }, []);

  const geometry = useMemo(() => {
    const liveValue = typeof liveCurrent === "number" && liveCurrent > 0 ? liveCurrent : null;
    const liveCount = liveValue !== null ? 1 : 0;
    const count = Math.max(1, samples.length + liveCount);
    const available = Math.max(280, containerWidth || 360);
    const fitSlot = (available - PAD_LEFT - PAD_RIGHT) / count;
    const slot = count > 12 ? MIN_SLOT : Math.min(MAX_SLOT, Math.max(MIN_SLOT, fitSlot));
    const width = Math.max(available, PAD_LEFT + count * slot + PAD_RIGHT);
    const height = PAD_TOP + PLOT_H + X_AREA;
    const values = samples.map((sample) => sample.value);
    const maxRaw = Math.max(line, ...(values.length ? values : [line]), liveValue ?? 0);
    const maxValue = niceCeil(maxRaw);
    const baseline = PAD_TOP + PLOT_H;
    const y = (value: number) => baseline - (value / maxValue) * PLOT_H;
    const barWidth = Math.min(30, Math.max(14, slot * 0.6));
    const bars = samples.map((sample, index) => {
      const x = PAD_LEFT + index * slot + (slot - barWidth) / 2;
      const top = y(sample.value);
      const barHeight = Math.max(2, baseline - top);
      const hit = side === "over" ? sample.value > line : sample.value < line;
      return { sample, index, x, top, barWidth, barHeight, hit };
    });
    const liveBar =
      liveValue !== null
        ? {
            value: liveValue,
            x: PAD_LEFT + samples.length * slot + (slot - barWidth) / 2,
            top: y(liveValue),
            height: Math.max(2, baseline - y(liveValue)),
            hit: side === "over" ? liveValue > line : liveValue < line,
          }
        : null;
    return { width, height, slot, maxValue, baseline, bars, liveBar, lineY: y(line) };
  }, [samples, line, side, liveCurrent, containerWidth]);

  if (samples.length === 0 && !liveCurrent) {
    return (
      <div className="flex h-[246px] flex-col items-center justify-center gap-2 text-center">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">{emptyLabel}</span>
        <span className="text-xs text-muted">Nenhum confronto direto registrado no período</span>
      </div>
    );
  }

  const { width, height, slot, maxValue, baseline, bars, liveBar, lineY } = geometry;
  const labelChars = slot >= 48 ? 7 : slot >= 40 ? 6 : 5;

  return (
    <div ref={containerRef} className="w-full overflow-x-auto overflow-y-hidden no-scrollbar">
      <svg
        key={`${samples.length}-${line}-${containerWidth > 0}`}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="mx-auto block"
        style={{ width, minWidth: width }}
        role="img"
        aria-label={`Histórico de ${metric.fullLabel} com linha em ${formatLine(line)}`}
      >
        <defs>
          <linearGradient id="barOver" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00FF88" stopOpacity="1" />
            <stop offset="100%" stopColor="#00C853" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="barUnder" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF5A5A" stopOpacity="1" />
            <stop offset="100%" stopColor="#DC2626" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="barLive" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBBF24" stopOpacity="1" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.85" />
          </linearGradient>
          <filter id="barGlow" x="-30%" y="-15%" width="160%" height="130%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* eixo Y */}
        <text x={PAD_LEFT - 8} y={PAD_TOP - 4} textAnchor="end" className="fill-[#6B7280] text-[10.5px] font-semibold">
          {maxValue}
        </text>
        <line
          x1={PAD_LEFT - 6}
          x2={width - PAD_RIGHT}
          y1={PAD_TOP}
          y2={PAD_TOP}
          stroke="rgba(255,255,255,0.06)"
          strokeDasharray="2 5"
        />
        <text x={PAD_LEFT - 8} y={baseline + 4} textAnchor="end" className="fill-[#6B7280] text-[10.5px] font-semibold">
          0
        </text>
        <line x1={PAD_LEFT - 6} x2={width - PAD_RIGHT} y1={baseline} y2={baseline} stroke="rgba(255,255,255,0.09)" />

        {/* barras */}
        {bars.map(({ sample, index, x, top, barWidth, barHeight, hit }) => {
          const insideY = baseline - 7;
          const showOutside = barHeight < 24;
          return (
            <g
              key={`${sample.date}-${index}`}
              style={{
                animation: `rise 0.55s cubic-bezier(0.16,1,0.3,1) ${index * 22}ms both`,
                transformBox: "fill-box",
                transformOrigin: "bottom",
              }}
            >
              <title>{`${formatShortDate(sample.date)} ${formatTime(sample.date)} · ${sample.home ? "vs" : "@"} ${sample.opponentName}: ${sample.value} ${metric.unit}`}</title>
              <rect x={x} y={top} width={barWidth} height={barHeight} rx={2.5} fill={hit ? "url(#barOver)" : "url(#barUnder)"} filter="url(#barGlow)" />
              <rect x={x} y={top} width={barWidth} height={Math.min(3, barHeight)} rx={2} fill="#FFFFFF" opacity={hit ? 0.45 : 0.3} />
              <text
                x={x + barWidth / 2}
                y={showOutside ? top - 6 : insideY}
                textAnchor="middle"
                className="text-[11.5px] font-extrabold"
                fill="#FFFFFF"
                style={{ paintOrder: "stroke", stroke: hit ? "rgba(0,40,20,0.35)" : "rgba(40,0,0,0.35)", strokeWidth: 1.6 }}
              >
                {Math.round(sample.value)}
              </text>
            </g>
          );
        })}

        {/* barra do jogo ao vivo — atualiza a cada 5s via SSE */}
        {liveBar && (
          <g>
            <title>{`AO VIVO ${livePeriod ?? ""} · ${liveCurrent} ${metric.unit} vs linha ${formatLine(line)}`}</title>
            <rect
              x={liveBar.x}
              y={liveBar.top}
              width={geometry.bars[0]?.barWidth ?? 18}
              height={liveBar.height}
              rx={2.5}
              fill="url(#barLive)"
              stroke="#FBBF24"
              strokeWidth="1.4"
              strokeDasharray="3 2"
              filter="url(#barGlow)"
            />
            <rect
              x={liveBar.x}
              y={liveBar.top}
              width={geometry.bars[0]?.barWidth ?? 18}
              height={Math.min(3, liveBar.height)}
              rx={2}
              fill="#FFFFFF"
              opacity={0.5}
            />
            <text
              x={liveBar.x + (geometry.bars[0]?.barWidth ?? 18) / 2}
              y={liveBar.height < 24 ? liveBar.top - 6 : baseline - 7}
              textAnchor="middle"
              className="text-[11.5px] font-extrabold"
              fill="#FFFFFF"
              style={{ paintOrder: "stroke", stroke: "rgba(60,40,0,0.45)", strokeWidth: 1.6 }}
            >
              {liveBar.value}
            </text>
          </g>
        )}

        {/* linha alvo (por cima das barras, como referência visual) */}
        <line
          x1={PAD_LEFT - 6}
          x2={width - PAD_RIGHT}
          y1={lineY}
          y2={lineY}
          stroke="#FFFFFF"
          strokeOpacity="0.28"
          strokeWidth="4"
        />
        <line x1={PAD_LEFT - 6} x2={width - PAD_RIGHT} y1={lineY} y2={lineY} stroke="#FFFFFF" strokeWidth="1.5" />
        <g>
          <rect x={0} y={lineY - 10.5} width={37} height={21} rx={4} fill="#070809" stroke="rgba(255,255,255,0.18)" />
          <text x={18.5} y={lineY + 4.5} textAnchor="middle" className="fill-white text-[12.5px] font-extrabold">
            {formatLine(line)}
          </text>
        </g>

        {/* eixo X rico: data, hora, adversário, escudo */}
        {bars.map(({ sample, index, x, barWidth }) => {
          const center = x + barWidth / 2;
          const yDate = baseline + 14;
          const dateSize = slot >= 46 ? 9.5 : slot >= 36 ? 8.6 : 7.6;
          const nameSize = slot >= 46 ? 9.2 : slot >= 36 ? 8.4 : 7.8;
          return (
            <g key={`x-${sample.date}-${index}`}>
              <text x={center} y={yDate} textAnchor="middle" className="fill-[#A8B3BF] font-semibold" style={{ fontSize: dateSize }}>
                {formatShortDate(sample.date)}
              </text>
              <text x={center} y={yDate + 9} textAnchor="middle" className="fill-[#6B7280] font-medium" style={{ fontSize: 7.2 }}>
                {formatTime(sample.date)}
              </text>
              <text x={center} y={yDate + 20} textAnchor="middle" className="fill-[#8B949E] font-medium" style={{ fontSize: nameSize }}>
                {truncate(sample.opponentName, labelChars)}
              </text>
              <image
                href={sample.opponentCrest.logoUrl ?? crestDataUri(sample.opponentCrest, 22, true)}
                x={center - 10}
                y={yDate + 22}
                width={20}
                height={20}
                preserveAspectRatio="xMidYMid meet"
                opacity="0.98"
                style={sample.opponentCrest.logoUrl ? { filter: "drop-shadow(0 0 2px rgba(255,255,255,0.35))" } : undefined}
              />
            </g>
          );
        })}

        {/* eixo X da barra ao vivo */}
        {liveBar && (
          <g>
            <text
              x={liveBar.x + (geometry.bars[0]?.barWidth ?? 18) / 2}
              y={baseline + 14}
              textAnchor="middle"
              className="fill-gold font-extrabold"
              style={{ fontSize: 7.6, letterSpacing: "0.04em" }}
            >
              HOJE
            </text>
            <text
              x={liveBar.x + (geometry.bars[0]?.barWidth ?? 18) / 2}
              y={baseline + 23}
              textAnchor="middle"
              className="fill-gold/90 font-semibold"
              style={{ fontSize: 7.2 }}
            >
              {livePeriod ?? "live"}
            </text>
            <text
              x={liveBar.x + (geometry.bars[0]?.barWidth ?? 18) / 2}
              y={baseline + 34}
              textAnchor="middle"
              className="fill-[#8B949E] font-medium"
              style={{ fontSize: 7.8 }}
            >
              {truncate(liveOpponentName ?? "adversário", labelChars)}
            </text>
            {liveOpponentCrest && (
              <image
                href={liveOpponentCrest.logoUrl ?? crestDataUri(liveOpponentCrest, 22, true)}
                x={liveBar.x + (geometry.bars[0]?.barWidth ?? 18) / 2 - 10}
                y={baseline + 36}
                width={20}
                height={20}
                preserveAspectRatio="xMidYMid meet"
                opacity="0.98"
                style={liveOpponentCrest.logoUrl ? { filter: "drop-shadow(0 0 2px rgba(255,255,255,0.35))" } : undefined}
              />
            )}
          </g>
        )}
      </svg>
    </div>
  );
}
