import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Search, Trophy, UserRound } from "lucide-react";
import { searchEntities, type SearchItem, type SearchKind } from "@/lib/search";
import { TEAM_MAP } from "@/lib/data/football-teams";
import { NBA_TEAM_MAP } from "@/lib/data/nba";
import { getRosterPlayer } from "@/lib/data/players";
import { Crest } from "@/components/ui/Crest";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Busca",
  description: "Busque qualquer time, liga ou jogador do futebol e da NBA — resultados instantâneos.",
};

function crestOf(item: SearchItem) {
  if (item.kind === "time") return TEAM_MAP.get(item.id)?.crest ?? NBA_TEAM_MAP.get(item.id)?.crest;
  if (item.kind === "jogador") {
    const roster = getRosterPlayer(item.id);
    if (roster?.photoUrl) return { kind: "player" as const, initials: "", primary: "#111827", secondary: "#6B7280", pattern: "ring" as const, logoUrl: roster.photoUrl };
    const team = TEAM_MAP.get(roster?.teamId ?? "") ?? NBA_TEAM_MAP.get(roster?.teamId ?? "");
    if (team) return team.crest;
  }
  return undefined;
}

const GROUPS: { kind: SearchKind; label: string; icon: ReactNode }[] = [
  { kind: "time", label: "Times", icon: <Trophy size={13} /> },
  { kind: "liga", label: "Ligas", icon: <Trophy size={13} /> },
  { kind: "jogador", label: "Jogadores", icon: <UserRound size={13} /> },
];

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const items = searchEntities(q, 80);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-white/[0.06] bg-[linear-gradient(110deg,rgba(220,38,38,0.12),rgba(9,9,11,0.4)_45%,rgba(13,17,23,0.8))] px-4 py-5 sm:px-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-brand-bright">
          <Search size={10} /> Busca global
        </span>
        <h1 className="mt-2 font-display text-[28px] font-extrabold leading-[0.95] tracking-tight text-white sm:text-[36px]">
          {q ? <>Resultados para <span className="red-text">“{q}”</span></> : <>Times, ligas e <span className="red-text">jogadores</span></>}
        </h1>
        <p className="mt-1.5 text-[12px] text-muted sm:text-[13px]">
          {q
            ? `${items.length} resultado${items.length === 1 ? "" : "s"} · digite no campo do topo para novas sugestões instantâneas`
            : "Digite ao menos uma letra no campo de busca do topo — as sugestões aparecem automaticamente."}
        </p>
      </section>

      {q && items.length === 0 && (
        <div className="panel flex flex-col items-center gap-2 px-4 py-12 text-center">
          <Search size={22} className="text-faint" />
          <p className="text-[13px] font-semibold text-muted">Nada encontrado para “{q}”</p>
          <p className="text-[11px] text-faint">Tente o nome completo, sem acentos, ou a sigla do time.</p>
          <Link href="/" className="mt-1 text-[11.5px] font-semibold text-brand-bright transition hover:text-white">
            Voltar ao dashboard →
          </Link>
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-4">
          {GROUPS.map((group) => {
            const groupItems = items.filter((item) => item.kind === group.kind);
            if (!groupItems.length) return null;
            return (
              <section key={group.kind} className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5 sm:px-4">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-md border border-brand/30 bg-brand/10 text-brand-bright">{group.icon}</span>
                    <h2 className="font-display text-[15px] font-bold leading-none text-white">{group.label}</h2>
                  </div>
                  <span className="text-[9.5px] font-bold uppercase tracking-wide text-faint">{groupItems.length}</span>
                </div>
                <div className="grid gap-0 divide-y divide-white/[0.04] sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-3">
                  {groupItems.map((item) => (
                    <Link key={`${item.kind}-${item.id}`} href={item.href} className="group flex items-center gap-2.5 px-3 py-2.5 transition hover:bg-white/[0.03]">
                      {(() => {
                        const crest = crestOf(item);
                        return crest ? <Crest crest={crest} size={26} /> : (
                          <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-md border border-white/10 bg-white/[0.04] text-faint">
                            {item.kind === "jogador" ? <UserRound size={13} /> : <Trophy size={13} />}
                          </span>
                        );
                      })()}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-semibold text-white/90 transition group-hover:text-white">{item.name}</span>
                        <span className="block truncate text-[9.5px] text-faint">{item.meta || (item.kind === "jogador" ? "Jogador" : "")}</span>
                      </span>
                      <span className="text-transparent transition group-hover:text-muted">→</span>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
