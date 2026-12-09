import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight, CalendarDays, ChevronRight, MapPin, ShieldCheck, Trophy, Users } from "lucide-react";
import { getTeamProfile } from "@/lib/engine";
import { getPlayerProfile } from "@/lib/engine/players";
import { playerCrest } from "@/lib/engine/player-samples";
import { StatsBarCard } from "@/components/stats/StatsBarCard";
import { Crest } from "@/components/ui/Crest";
import { FixtureRow } from "@/components/fixtures/FixtureRow";
import { playerHref } from "@/lib/links";
import { sportsApi } from "@/services/sportsApi";
import { primeHistories } from "@/services/game-stats";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const profile = getTeamProfile(decodeURIComponent(id));
  if (!profile) return { title: "Time não encontrado" };
  return {
    title: `${profile.name} — elenco e análises`,
    description: `Informações, elenco completo e análises estatísticas de ${profile.name} (${profile.leagueName}).`,
  };
}

function formChip(result: "W" | "D" | "L") {
  const style = result === "W" ? "bg-over/15 text-over" : result === "D" ? "bg-white/10 text-muted" : "bg-under/15 text-under";
  return <span className={`grid h-4 w-4 place-items-center rounded text-[8px] font-bold ${style}`}>{result}</span>;
}

const POSITION_ORDER: Record<string, number> = { GK: 0, G: 0, DEF: 1, D: 1, MID: 2, M: 2, FWD: 3, F: 3, C: 4 };

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const localId = decodeURIComponent(id);
  // Fixtures reais + histórico real do time (quando houver cobertura ESPN).
  const [teamFixtures, games] = await Promise.all([
    sportsApi.fixtures({}).catch(() => undefined),
    sportsApi.realTeamHistory(localId).catch(() => null),
  ]);
  // Súmulas reais dos últimos jogos (chutes, alvo, escanteios, cartões, defesas...).
  if (games?.length) await primeHistories(new Map([[localId, games]])).catch(() => undefined);
  const profile = getTeamProfile(localId, { fixtures: teamFixtures, games: games ?? undefined });
  if (!profile) notFound();

  // Classificação real (quando a liga tem cobertura ESPN).
  if (profile.leagueId !== "nba") {
    const { football: table } = await sportsApi.realStandings(profile.leagueId).catch(() => ({ football: [], nba: [] }));
    const row = table.find((entry) => entry.teamId === profile.id);
    if (row) {
      profile.standing = {
        position: row.position,
        played: row.played,
        points: row.points,
        form: row.form,
      };
    }
  }

  const upgradedCards = await sportsApi.upgradeCards(profile.cards).catch(() => profile.cards);
  const cards = upgradedCards;

  const football = profile.sport === "football";
  const squad = [...profile.squad].sort((a, b) => {
    const groupA = POSITION_ORDER[a.positionGroup ?? a.position] ?? 9;
    const groupB = POSITION_ORDER[b.positionGroup ?? b.position] ?? 9;
    if (groupA !== groupB) return groupA - groupB;
    return Number(a.number ?? 99) - Number(b.number ?? 99);
  });
  const highlightOrder = [...squad].sort((a, b) => {
    const curatedA = a.curatedId ? 0 : 1;
    const curatedB = b.curatedId ? 0 : 1;
    if (curatedA !== curatedB) return curatedA - curatedB;
    const attackRank: Record<string, number> = { FWD: 0, F: 0, MID: 1, G: 1, DEF: 2, C: 2, GK: 3 };
    const rankA = attackRank[a.positionGroup ?? a.position] ?? 4;
    const rankB = attackRank[b.positionGroup ?? b.position] ?? 4;
    if (rankA !== rankB) return rankA - rankB;
    const photoA = a.photoUrl ? 0 : 1;
    const photoB = b.photoUrl ? 0 : 1;
    return photoA - photoB;
  });
  const highlights = highlightOrder
    .slice(0, 3)
    .map(
      (player) =>
        getPlayerProfile(player.curatedId ?? player.id, 1, {
          fixtures: teamFixtures,
          games: games ?? undefined,
        })?.cards[0],
    )
    .filter(Boolean);

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-faint">
        <Link href="/" className="transition hover:text-white">Início</Link>
        <ChevronRight size={10} />
        <Link href={football ? "/futebol" : "/nba"} className="transition hover:text-white">{football ? "Futebol" : "NBA"}</Link>
        <ChevronRight size={10} />
        <Link href={football ? `/futebol?liga=${profile.leagueId}` : "/nba"} className="transition hover:text-white">{profile.leagueName}</Link>
        <ChevronRight size={10} />
        <span className="text-white/80">{profile.name}</span>
      </nav>

      <section className="panel relative overflow-hidden p-4 sm:p-5">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand/15 blur-[90px]" />
        <div className="relative flex flex-wrap items-start gap-4">
          <Crest crest={profile.crest} size={96} alt={profile.name} className="drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)]" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-faint">
              <Link href={football ? `/futebol?liga=${profile.leagueId}` : "/nba"} className="inline-flex items-center gap-1.5 font-semibold text-gold transition hover:text-gold/80">
                <Trophy size={11} /> {profile.leagueName}
              </Link>
              <span>·</span>
              <span>{profile.country}</span>
            </div>
            <h1 className="mt-1 font-display text-[32px] font-extrabold leading-none tracking-tight text-white sm:text-[40px]">{profile.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1"><MapPin size={11} /> {profile.venue}</span>
              <span className="inline-flex items-center gap-1"><Users size={11} /> {squad.length} jogadores</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {profile.standing && (
                <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.07] bg-black/30 px-2 py-1 text-[10px] font-semibold text-white/80">
                  <ShieldCheck size={11} className="text-over" />
                  {football ? `${profile.standing.position}º lugar` : `${profile.standing.wins ?? 0}V · ${profile.standing.losses ?? 0}D`}
                </span>
              )}
              {football ? (
                <>
                  <Stat label="Força" value={profile.strength} />
                  <Stat label="Ataque" value={profile.attack ?? 0} />
                  <Stat label="Defesa" value={profile.defense ?? 0} />
                </>
              ) : (
                <>
                  <Stat label="Ritmo" value={profile.pace ?? 0} />
                  <Stat label="Ofensiva" value={profile.offense ?? 0} />
                  <Stat label="Defensiva" value={profile.defense ?? 0} />
                </>
              )}
              {profile.standing?.form && profile.standing.form.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.07] bg-black/30 px-2 py-1">
                  <span className="mr-0.5 text-[8px] uppercase tracking-wide text-faint">Forma</span>
                  {profile.standing.form.map((result, index) => <span key={index}>{formChip(result)}</span>)}
                </span>
              )}
            </div>
          </div>
          <Link href={football ? "/futebol" : "/nba"} className="ml-auto inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10px] font-semibold text-muted transition hover:text-white">
            Voltar
          </Link>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand-bright">Análises do time</p>
            <h2 className="font-display text-[23px] font-extrabold leading-none text-white">Mercados do {profile.abbr}</h2>
          </div>
          <Link href={football ? "/futebol" : "/nba"} className="text-[10.5px] font-semibold text-muted transition hover:text-white">Ver liga →</Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => <StatsBarCard key={card.id} card={card} />)}
        </div>
      </section>

      {highlights.length > 0 && (
        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand-bright">Destaques do plantel</p>
              <h2 className="font-display text-[23px] font-extrabold leading-none text-white">Análises de jogadores</h2>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {highlights.map((card) => card && <StatsBarCard key={card.id} card={card} />)}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand-bright">Plantel</p>
            <h2 className="font-display text-[23px] font-extrabold leading-none text-white">Todos os jogadores</h2>
            <p className="mt-1 text-[10.5px] text-faint">Clique em um jogador para abrir as análises individuais.</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.07] bg-white/[0.02] px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-faint">
            <Users size={10} /> {squad.length} atletas
          </span>
        </div>

        {squad.length === 0 ? (
          <div className="panel px-4 py-8 text-center text-[12px] text-faint">
            Elenco ainda não disponível para esta equipe na fonte de dados. As análises do time continuam completas acima.
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {squad.map((player) => {
              const href = playerHref(player.curatedId ?? player.id);
              return (
                <Link key={player.id} href={href} className="group flex items-center gap-2 rounded-xl border border-white/[0.06] bg-black/25 p-2 transition hover:border-white/15 hover:bg-white/[0.03]">
                  <Crest crest={playerCrest(player, profile.crest)} size={40} alt={player.name} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11.5px] font-semibold text-white/90">{player.name}</div>
                    <div className="text-[9px] text-faint">
                      {player.position}
                      {player.number ? ` · #${player.number}` : ""}
                      {player.age ? ` · ${player.age} anos` : ""}
                      {player.nationality ? ` · ${player.nationality}` : ""}
                    </div>
                  </div>
                  <ChevronRight size={12} className="shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-white" />
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {profile.fixtures.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand-bright">Agenda</p>
              <h2 className="font-display text-[23px] font-extrabold leading-none text-white">Jogos do time</h2>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] text-faint"><CalendarDays size={11} /> hoje e ontem</span>
          </div>
          <div className="panel overflow-hidden">
            {profile.fixtures.map((fixture) => <FixtureRow key={fixture.id} fixture={fixture} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-black/30 px-2 py-1">
      <span className="text-[8px] uppercase tracking-wide text-faint">{label}</span>
      <span className="font-display text-[13px] font-extrabold tabular-nums text-white">{Math.round(value)}</span>
    </span>
  );
}
