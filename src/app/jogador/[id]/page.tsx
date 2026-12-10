import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ChevronRight, Flag, Ruler, ShieldCheck, UserRound } from "lucide-react";
import { getPlayerProfile } from "@/lib/engine/players";
import { getRosterPlayer } from "@/lib/data/players";
import { sportsApi } from "@/services/sportsApi";
import { primeHistories } from "@/services/game-stats";
import { playerCrest } from "@/lib/engine/player-samples";
import { getSquad } from "@/lib/data/players";
import { StatsBarCard } from "@/components/stats/StatsBarCard";
import { Crest } from "@/components/ui/Crest";
import { playerHref, teamHref } from "@/lib/links";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  let profile: ReturnType<typeof getPlayerProfile> = null;
  try {
    profile = getPlayerProfile(decodeURIComponent(id), 1);
  } catch (error) {
    console.error(`[jogador] metadata falhou para ${id}:`, error);
  }
  if (!profile) return { title: "Jogador não encontrado" };
  return {
    title: `${profile.name} — análises`,
    description: `Análises estatísticas de ${profile.name} (${profile.teamName}): projeções, hit rate e mercados.`,
  };
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pid = decodeURIComponent(id);
  // Histórico real do time do atleta (quando houver cobertura ESPN).
  const roster = getRosterPlayer(pid);
  const [teamFixtures, games] = await Promise.all([
    sportsApi.fixtures({}).catch(() => undefined),
    roster ? sportsApi.realTeamHistory(roster.teamId).catch(() => null) : Promise.resolve(null),
  ]);
  // Súmulas reais dos últimos jogos do time.
  if (roster && games?.length) await primeHistories(new Map([[roster.teamId, games]])).catch(() => undefined);
  let profile: ReturnType<typeof getPlayerProfile> = null;
  try {
    profile = getPlayerProfile(pid, 6, { fixtures: teamFixtures, games: games ?? undefined });
  } catch (error) {
    console.error(`[jogador] perfil falhou para ${pid}:`, error);
  }
  if (!profile) notFound();

  const baseCards = profile.cards;
  const cards = await sportsApi.upgradeCards(baseCards).catch(() => baseCards);

  const football = profile.sport === "football";
  const crest = playerCrest(
    {
      id: profile.id,
      teamId: profile.teamId,
      sport: profile.sport,
      name: profile.name,
      position: profile.position,
      number: profile.number ?? null,
      photoUrl: profile.photoUrl ?? null,
    },
    profile.teamCrest,
  );
  const teammates = getSquad(profile.teamId).filter((player) => (player.curatedId ?? player.id) !== profile.id).slice(0, 10);

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-faint">
        <Link href="/" className="transition hover:text-white">Início</Link>
        <ChevronRight size={10} />
        <Link href={football ? "/futebol" : "/nba"} className="transition hover:text-white">{football ? "Futebol" : "NBA"}</Link>
        <ChevronRight size={10} />
        <Link href={teamHref(profile.teamId)} className="transition hover:text-white">{profile.teamName}</Link>
        <ChevronRight size={10} />
        <span className="text-white/80">{profile.name}</span>
      </nav>

      <section className="panel relative overflow-hidden p-4 sm:p-5">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand/15 blur-[90px]" />
        <div className="relative flex flex-wrap items-center gap-4">
          <Crest crest={crest} size={116} alt={profile.name} className="drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)]" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-faint">
              <Link href={teamHref(profile.teamId)} className="inline-flex items-center gap-1.5 font-semibold text-white/80 transition hover:text-white">
                <Crest crest={profile.teamCrest} size={16} /> {profile.teamName}
              </Link>
              <span>·</span>
              <span>{profile.leagueName}</span>
            </div>
            <h1 className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-tight text-white sm:text-[42px]">{profile.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10.5px] text-muted">
              <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-black/30 px-1.5 py-0.5 font-semibold text-white/85">
                <UserRound size={10} /> {profile.position}{profile.number ? ` · #${profile.number}` : ""}
              </span>
              {profile.age ? <span className="inline-flex items-center gap-1"><ShieldCheck size={10} /> {profile.age} anos</span> : null}
              {profile.height ? <span className="inline-flex items-center gap-1"><Ruler size={10} /> {profile.height}</span> : null}
              {profile.nationality ? <span className="inline-flex items-center gap-1"><Flag size={10} /> {profile.nationality}</span> : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={teamHref(profile.teamId)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10.5px] font-semibold text-muted transition hover:text-white">
                <ArrowLeft size={11} /> Página do time
              </Link>
              <Link href={football ? "/futebol" : "/nba"} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10.5px] font-semibold text-muted transition hover:text-white">
                {football ? "Outros jogadores" : "Board NBA"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand-bright">Análises do jogador</p>
            <h2 className="font-display text-[23px] font-extrabold leading-none text-white">Mercados de {profile.name.split(" ").slice(-1)[0]}</h2>
            <p className="mt-1 text-[10.5px] text-faint">Mesmo card do time, com linha ajustável, 100% e janelas L5–L20.</p>
          </div>
        </div>
        {cards.length === 0 ? (
          <div className="panel px-4 py-8 text-center text-[12px] text-faint">Análises individuais ainda não disponíveis para este jogador.</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => <StatsBarCard key={card.id} card={card} linkToAnalysis={false} />)}
          </div>
        )}
      </section>

      {teammates.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-[19px] font-extrabold text-white">Outros jogadores do {profile.teamAbbr}</h2>
            <Link href={teamHref(profile.teamId)} className="text-[10px] font-semibold text-muted transition hover:text-white">Ver elenco completo →</Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {teammates.map((player) => (
              <Link key={player.id} href={playerHref(player.curatedId ?? player.id)} className="group flex items-center gap-2 rounded-lg border border-white/[0.06] bg-black/25 px-2 py-1.5 transition hover:border-white/15">
                <Crest crest={playerCrest(player, profile.teamCrest)} size={30} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[10.5px] font-semibold text-white/85">{player.name}</div>
                  <div className="text-[8.5px] text-faint">{player.position}{player.number ? ` · #${player.number}` : ""}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
