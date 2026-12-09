"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Radio, Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { GlobalSearch } from "@/components/search/GlobalSearch";
import { useLive } from "@/components/live/LiveProvider";
import { formatClock, formatShortLongDate } from "@/lib/format";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/ao-vivo", label: "Ao vivo" },
  { href: "/futebol", label: "Futebol" },
  { href: "/nba", label: "NBA" },
  { href: "/#melhores", label: "Melhores Entradas" },
  { href: "/futebol#ligas", label: "Ligas A–Z" },
];

export function Header({ initialLiveCount = 0 }: { initialLiveCount?: number }) {
  const pathname = usePathname();
  const { connected, snapshot } = useLive();
  const liveCount = snapshot?.events.length ?? initialLiveCount;

  const today = formatShortLongDate(new Date());

  const isActive = (href: string) => {
    if (href.startsWith("/#")) return false;
    const base = href.split("#")[0];
    if (base === "/") return pathname === "/";
    return pathname === base || pathname.startsWith(`${base}/`);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-void/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-3 px-4 lg:px-6">
        <Logo compact />

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-lg px-2.5 py-2 text-[12.5px] font-semibold transition lg:px-3 ${
                  active ? "bg-white/[0.06] text-white" : "text-muted hover:bg-white/[0.035] hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-3">
          <GlobalSearch />

          <span className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-1.5 text-[11px] text-muted xl:flex">
            <CalendarDays size={13} />
            {today}
          </span>

          <Link
            href="/ao-vivo"
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] transition ${
              liveCount > 0
                ? "border-over/30 bg-over/[0.08] text-over hover:bg-over/[0.14]"
                : "border-white/10 bg-white/[0.02] text-faint hover:text-white"
            }`}
            title={connected ? "Stream SSE conectado — ver jogos ao vivo" : "Reconectando stream…"}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${liveCount > 0 ? "animate-pulse-live bg-over" : "bg-faint"}`} />
            <Radio size={11} />
            {liveCount > 0 ? `${liveCount} ao vivo` : "Ao vivo"}
            {snapshot && (
              <span className="ml-0.5 hidden border-l border-current/20 pl-1.5 text-[9px] font-semibold tabular-nums text-muted xl:inline">
                {formatClock(snapshot.generatedAt)}
              </span>
            )}
          </Link>
        </div>
      </div>

      <div className="mx-auto flex max-w-[1400px] items-center gap-1 overflow-x-auto px-3 pb-2 no-scrollbar lg:hidden">
        {NAV.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition ${
                active ? "bg-white/[0.07] text-white" : "text-muted"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
        <span className="ml-auto hidden shrink-0 items-center gap-1 text-[10px] text-gold sm:flex">
          <Sparkles size={11} /> GS Analytics
        </span>
      </div>
    </header>
  );
}
