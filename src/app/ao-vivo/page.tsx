import type { Metadata } from "next";
import { Radio } from "lucide-react";
import { LiveMatches } from "@/components/live/LiveMatches";
import { LiveTicker } from "@/components/live/LiveTicker";
import { isDemoMode, sportsApi } from "@/services/sportsApi";
import { spAddDays, spDateKey, spDateLabel, spParts, zonedToUtc } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Jogos ao vivo",
  description: "Partidas de futebol e NBA em tempo real, com placar, minuto e agenda do dia atualizada automaticamente.",
};

export default async function AoVivoPage() {
  const now = new Date();
  const demo = isDemoMode();
  // Grade real (ESPN) + mock nas ligas sem cobertura — atualiza sozinha.
  const fixtures = await sportsApi.fixtures({ now }).catch(() => []);
  const live = fixtures.filter((fixture) => fixture.status === "live");
  const snapshot = await sportsApi.live().catch(() => null);
  // Grade de amanhã (mesma regra do calendário do dia, data real de SP).
  // Referência à 00:01 do dia seguinte: todos os jogos aparecem como agendados.
  const tomorrow = spAddDays(now, 1);
  const tomorrowKey = spDateKey(tomorrow);
  const tp = spParts(tomorrow);
  const tomorrowRef = zonedToUtc({ year: tp.year, month: tp.month, day: tp.day, hour: 0, minute: 1 });
  const tomorrowFixtures = await sportsApi.fixtures({ now: tomorrowRef }).catch(() => []);

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[linear-gradient(110deg,rgba(239,68,68,0.16),rgba(9,9,11,0.4)_40%,rgba(13,17,23,0.8))] px-4 py-5 sm:px-6">
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-over/15 blur-[90px]" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-over/30 bg-over/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-over">
              <span className={`h-1.5 w-1.5 rounded-full ${live.length ? "animate-pulse-live bg-over" : "bg-faint"}`} />
              {demo ? "Demonstração · sem fonte ao vivo" : "Tempo real · SSE 5s"}
            </span>
            <h1 className="mt-2 font-display text-[30px] font-extrabold leading-[0.95] tracking-tight text-white sm:text-[38px]">
              Jogos <span className="red-text">ao vivo</span>
            </h1>
            <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-muted sm:text-[13px]">
              Futebol e NBA no mesmo painel: placar, minuto e agenda de {spDateLabel(now)} atualizados sozinhos — sem
              recarregar a página.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-white/[0.07] bg-black/30 px-3.5 py-2.5 text-center">
              <div className="font-display text-[26px] font-extrabold leading-none tabular-nums text-over">{live.length}</div>
              <div className="mt-1 text-[8.5px] font-semibold uppercase tracking-[0.1em] text-faint">em campo</div>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-black/30 px-3.5 py-2.5 text-center">
              <div className="font-display text-[26px] font-extrabold leading-none tabular-nums text-white">{fixtures.length}</div>
              <div className="mt-1 text-[8.5px] font-semibold uppercase tracking-[0.1em] text-faint">no dia</div>
            </div>
            <span className="hidden h-10 w-10 place-items-center rounded-xl border border-over/30 bg-over/10 text-over sm:grid">
              <Radio size={18} />
            </span>
          </div>
        </div>
      </section>

      <LiveTicker initialEvents={snapshot?.events.slice(0, 8) ?? []} demo={demo} />

      <LiveMatches
        initialLive={live}
        initialToday={fixtures}
        initialTomorrow={tomorrowFixtures}
        tomorrowKey={tomorrowKey}
        tomorrowLabel={spDateLabel(tomorrow)}
        demo={demo}
      />
    </div>
  );
}
