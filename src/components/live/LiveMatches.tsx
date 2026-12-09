"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronRight, Radio } from "lucide-react";
import type { Fixture } from "@/lib/types";
import { useLive } from "@/components/live/LiveProvider";
import { LEAGUE_MAP } from "@/lib/data/leagues";
import { fixtureTeam } from "@/lib/fixture-teams";
import { Crest } from "@/components/ui/Crest";
import { formatKickoff } from "@/lib/format";
import { fixtureHref } from "@/lib/links";

function teamOf(fixture: Fixture, side: "home" | "away") {
  return fixtureTeam(fixture, side);
}

function leagueOf(fixture: Fixture) {
  return LEAGUE_MAP.get(fixture.leagueId);
}

function statusLabel(fixture: Fixture): string {
  if (fixture.status === "live") {
    return fixture.minute != null ? `${fixture.minute}'` : "AO VIVO";
  }
  if (fixture.status === "finished") return "ENCERRADO";
  return formatKickoff(fixture.kickoff).split(" ")[1] ?? formatKickoff(fixture.kickoff);
}

/**
 * Jogos ao vivo: atualiza a cada pulso do SSE (5s) + fallback 30s.
 */
export function LiveMatches({
  initialLive = [],
  initialToday = [],
  initialTomorrow = [],
  tomorrowKey,
  tomorrowLabel,
  demo = false,
}: {
  initialLive?: Fixture[];
  initialToday?: Fixture[];
  initialTomorrow?: Fixture[];
  tomorrowKey?: string;
  tomorrowLabel?: string;
  demo?: boolean;
}) {
  const { lastUpdate, connected } = useLive();
  const [live, setLive] = useState<Fixture[]>(initialLive);
  const [today, setToday] = useState<Fixture[]>(initialToday);
  const [tomorrow, setTomorrow] = useState<Fixture[]>(initialTomorrow);
  const [updatedAt, setUpdatedAt] = useState<number>(() => Date.now());

  const refresh = useCallback(async () => {
    try {
      const urls = ["/api/fixtures?status=live", "/api/fixtures"];
      if (tomorrowKey) urls.push(`/api/fixtures?date=${tomorrowKey}`);
      const responses = await Promise.all(urls.map((url) => fetch(url, { cache: "no-store" })));
      if (responses.some((response) => !response.ok)) return;
      const [liveData, dayData, tomorrowData] = await Promise.all(responses.map((response) => response.json()));
      if (Array.isArray(liveData.fixtures)) setLive(liveData.fixtures);
      if (Array.isArray(dayData.fixtures)) setToday(dayData.fixtures);
      if (tomorrowData && Array.isArray(tomorrowData.fixtures)) setTomorrow(tomorrowData.fixtures);
      setUpdatedAt(Date.now());
    } catch {
      // Stream pode estar reconectando; tentaremos no próximo pulso.
    }
  }, [tomorrowKey]);

  useEffect(() => {
    refresh();
  }, [refresh, lastUpdate]);

  useEffect(() => {
    const timer = setInterval(refresh, 30_000);
    return () => clearInterval(timer);
  }, [refresh]);

  const byKickoff = (a: Fixture, b: Fixture) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime();
  const liveSorted = [...live].sort(byKickoff);
  const upcoming = today.filter((fixture) => fixture.status === "scheduled").sort(byKickoff);
  const finished = today.filter((fixture) => fixture.status === "finished").sort(byKickoff).reverse();
  const tomorrowSorted = [...tomorrow]
    .filter((fixture) => fixture.status === "scheduled")
    .sort(byKickoff)
    .slice(0, 30);

  return (
    <div className="space-y-5">
      {/* ————— Ao vivo agora ————— */}
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className={`absolute inline-flex h-full w-full rounded-full ${liveSorted.length ? "animate-ping bg-over" : "bg-faint"} opacity-60`} />
              <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${liveSorted.length ? "bg-over" : "bg-faint"}`} />
            </span>
            <h2 className="font-display text-[17px] font-extrabold leading-none text-white">Jogos ao vivo</h2>
            <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] ${connected ? "border-over/30 bg-over/[0.08] text-over" : "border-white/10 text-faint"}`}>
              <Radio size={9} /> {connected ? "tempo real" : "reconectando"}
            </span>
          </div>
          <span className="text-[9.5px] tabular-nums text-faint">
            {liveSorted.length} em andamento · atualizado {new Date(updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </span>
        </div>

        {liveSorted.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
            <Radio size={20} className="text-faint" />
            <p className="text-[12.5px] font-semibold text-muted">Nenhum jogo em andamento agora</p>
            <p className="text-[10.5px] text-faint">
              {demo
                ? "Jogos, placares e tabelas em tempo real via ESPN. Chaves premium (API-Football, BallDontLie) liberam stats granulares por jogador."
                : "A lista é atualizada automaticamente conforme os jogos entram em campo."}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 p-3 md:grid-cols-2 xl:grid-cols-3">
            {liveSorted.map((fixture) => {
              const home = teamOf(fixture, "home");
              const away = teamOf(fixture, "away");
              const league = leagueOf(fixture);
              return (
                <Link
                  key={fixture.id}
                  href={fixtureHref(fixture.id)}
                  className="group rounded-xl border border-over/25 bg-over/[0.05] p-3 transition hover:border-over/50 hover:bg-over/[0.09]"
                >
                  <div className="flex items-center justify-between gap-2 text-[9px] uppercase tracking-[0.12em] text-faint">
                    <span className="truncate">{league?.shortName ?? (fixture.sport === "basketball" ? "NBA" : fixture.leagueId)}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-over">
                      <span className="h-1 w-1 animate-pulse rounded-full bg-over" />
                      {statusLabel(fixture)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      {home?.crest && <Crest crest={home.crest} size={20} />}
                      <span className="truncate text-[12.5px] font-semibold text-white/90">{home?.name ?? fixture.homeId}</span>
                    </div>
                    <span className="shrink-0 rounded bg-black/40 px-2 py-1 text-[13px] font-extrabold tabular-nums text-white">
                      {fixture.scoreHome ?? 0}
                      <span className="mx-1 text-faint">-</span>
                      {fixture.scoreAway ?? 0}
                    </span>
                    <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                      <span className="truncate text-right text-[12.5px] font-semibold text-white/90">{away?.name ?? fixture.awayId}</span>
                      {away?.crest && <Crest crest={away.crest} size={20} />}
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[9.5px] text-faint">
                    <span className="truncate">{fixture.venue}</span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-muted transition group-hover:text-white">
                      Abrir <ChevronRight size={10} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ————— Agenda de hoje ————— */}
      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md border border-brand/30 bg-brand/10 text-brand-bright">
              <CalendarClock size={14} />
            </span>
            <div>
              <h3 className="font-display text-[15px] font-bold leading-none text-white">Jogos de hoje</h3>
              <p className="mt-0.5 text-[9px] text-faint">
                {demo ? "Demonstração · horários de São Paulo" : "Futebol e NBA · horários de São Paulo"}
              </p>
            </div>
          </div>
          <span className="text-[9.5px] tabular-nums text-faint">{upcoming.length} a começar</span>
        </div>

        {upcoming.length === 0 ? (
          <div className="px-4 py-8 text-center text-[11.5px] text-faint">Nenhum jogo agendado para agora.</div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {upcoming.map((fixture) => {
              const home = teamOf(fixture, "home");
              const away = teamOf(fixture, "away");
              const league = leagueOf(fixture);
              return (
                <Link key={fixture.id} href={fixtureHref(fixture.id)} className="group flex items-center gap-3 px-3 py-2 transition hover:bg-white/[0.025] sm:px-4">
                  <span className="w-[52px] shrink-0 text-[11.5px] font-bold tabular-nums text-muted">{statusLabel(fixture)}</span>
                  <span className="w-6 shrink-0 text-center text-[8.5px] font-bold uppercase text-faint">{fixture.sport === "football" ? "FTB" : "NBA"}</span>
                  <span className="flex min-w-0 flex-1 items-center gap-1.5">
                    {home?.crest && <Crest crest={home.crest} size={16} />}
                    <span className="truncate text-[12px] font-semibold text-white/90">{home?.name ?? fixture.homeId}</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-bold text-faint">x</span>
                  <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                    <span className="truncate text-right text-[12px] font-semibold text-white/90">{away?.name ?? fixture.awayId}</span>
                    {away?.crest && <Crest crest={away.crest} size={16} />}
                  </span>
                  <span className="hidden w-24 shrink-0 truncate text-right text-[9.5px] text-faint sm:block">{league?.shortName ?? (fixture.sport === "basketball" ? "NBA" : "")}</span>
                  <ChevronRight size={12} className="shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-white" />
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ————— Encerrados hoje ————— */}
      {finished.length > 0 && (
        <section className="panel overflow-hidden">
          <div className="border-b border-white/[0.06] px-3 py-2.5 sm:px-4">
            <h3 className="font-display text-[15px] font-bold leading-none text-white">Encerrados hoje</h3>
            <p className="mt-0.5 text-[9px] text-faint">Placares finais atualizados automaticamente</p>
          </div>
          <div className="divide-y divide-white/[0.04]">
            {finished.map((fixture) => {
              const home = teamOf(fixture, "home");
              const away = teamOf(fixture, "away");
              return (
                <Link key={fixture.id} href={fixtureHref(fixture.id)} className="group flex items-center gap-3 px-3 py-2 transition hover:bg-white/[0.025] sm:px-4">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5">
                    {home?.crest && <Crest crest={home.crest} size={16} />}
                    <span className="truncate text-[12px] font-semibold text-white/85">{home?.name ?? fixture.homeId}</span>
                  </span>
                  <span className="shrink-0 rounded bg-white/[0.06] px-2 py-0.5 text-[11.5px] font-extrabold tabular-nums text-white">
                    {fixture.scoreHome ?? 0}
                    <span className="mx-1 text-faint">-</span>
                    {fixture.scoreAway ?? 0}
                  </span>
                  <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                    <span className="truncate text-right text-[12px] font-semibold text-white/85">{away?.name ?? fixture.awayId}</span>
                    {away?.crest && <Crest crest={away.crest} size={16} />}
                  </span>
                  <ChevronRight size={12} className="shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-white" />
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {/* ————— Amanhã ————— */}
      {tomorrowKey && tomorrowSorted.length > 0 && (
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5 sm:px-4">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-md border border-gold/30 bg-gold/10 text-gold">
                <CalendarClock size={14} />
              </span>
              <div>
                <h3 className="font-display text-[15px] font-bold leading-none text-white">Amanhã{tomorrowLabel ? ` · ${tomorrowLabel}` : ""}</h3>
                <p className="mt-0.5 text-[9px] text-faint">Próxima rodada · horários de São Paulo</p>
              </div>
            </div>
            <span className="text-[9.5px] tabular-nums text-faint">{tomorrowSorted.length} agendados</span>
          </div>
          <div className="divide-y divide-white/[0.04]">
            {tomorrowSorted.map((fixture) => {
              const home = teamOf(fixture, "home");
              const away = teamOf(fixture, "away");
              const league = leagueOf(fixture);
              return (
                <Link key={fixture.id} href={fixtureHref(fixture.id)} className="group flex items-center gap-3 px-3 py-2 transition hover:bg-white/[0.025] sm:px-4">
                  <span className="w-[52px] shrink-0 text-[11.5px] font-bold tabular-nums text-muted">{statusLabel(fixture)}</span>
                  <span className="w-6 shrink-0 text-center text-[8.5px] font-bold uppercase text-faint">{fixture.sport === "football" ? "FTB" : "NBA"}</span>
                  <span className="flex min-w-0 flex-1 items-center gap-1.5">
                    {home?.crest && <Crest crest={home.crest} size={16} />}
                    <span className="truncate text-[12px] font-semibold text-white/90">{home?.name ?? fixture.homeId}</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-bold text-faint">x</span>
                  <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                    <span className="truncate text-right text-[12px] font-semibold text-white/90">{away?.name ?? fixture.awayId}</span>
                    {away?.crest && <Crest crest={away.crest} size={16} />}
                  </span>
                  <span className="hidden w-24 shrink-0 truncate text-right text-[9.5px] text-faint sm:block">{league?.shortName ?? (fixture.sport === "basketball" ? "NBA" : "")}</span>
                  <ChevronRight size={12} className="shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-white" />
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
