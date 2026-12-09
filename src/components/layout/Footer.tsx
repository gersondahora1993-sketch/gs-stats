import Link from "next/link";
import { Code2, Database, ShieldCheck, Zap } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { providersStatus } from "@/services/sportsApi";

export function Footer() {
  const providers = providersStatus();

  return (
    <footer className="mt-16 border-t border-white/[0.06] bg-[#07080A]/70">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-4 py-10 lg:grid-cols-[1.2fr_1fr_1fr] lg:px-6">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark size={34} />
            <div className="font-display text-[22px] font-black leading-none">
              <span className="metal-text">GS</span>
              <span className="red-text">Stats</span>
            </div>
          </div>
          <p className="mt-3 max-w-sm text-[12px] leading-relaxed text-muted">
            Plataforma de análise estatística para futebol global e NBA. Séries históricas, H2H, janelas móveis
            (L5–L20), projeções e ranking automático de entradas — atualizados em tempo real.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-[10px] text-faint">
            <span className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1">
              <ShieldCheck size={11} className="text-over" /> Conteúdo analítico
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1">
              <Zap size={11} className="text-gold" /> SSE em tempo real
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1">
              <Database size={11} className="text-brand-bright" /> SQLite + Prisma
            </span>
          </div>
        </div>

        <div>
          <h4 className="text-[10px] font-bold uppercase tracking-[0.18em] text-faint">Navegação</h4>
          <ul className="mt-3 space-y-2 text-[12.5px] text-muted">
            <li><Link className="transition hover:text-white" href="/">Dashboard</Link></li>
            <li><Link className="transition hover:text-white" href="/futebol">Futebol · Ligas A–Z</Link></li>
            <li><Link className="transition hover:text-white" href="/nba">NBA · Jogadores e Times</Link></li>
            <li><Link className="transition hover:text-white" href="/futebol#ligas">Competições</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[10px] font-bold uppercase tracking-[0.18em] text-faint">Fontes de dados</h4>
          <ul className="mt-3 space-y-2">
            {providers.map((provider) => (
              <li key={provider.id} className="flex items-center justify-between gap-2 text-[11.5px]">
                <span className="text-muted">{provider.name}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                    provider.active ? "bg-over/10 text-over" : "bg-white/[0.04] text-faint"
                  }`}
                >
                  {provider.active ? "ativo" : "mock"}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[10px] leading-relaxed text-faint">
            Configure as chaves em <code className="text-muted">.env.local</code> para alternar automaticamente para
            API-Football / BallDontLie.
          </p>
        </div>
      </div>

      <div className="border-t border-white/[0.05] px-4 py-4">
        <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-2 text-[10px] text-faint sm:flex-row">
          <span>© {new Date().getFullYear()} GS Stats — Análises Esportivas. Todos os direitos reservados.</span>
          <span className="flex items-center gap-1.5">
            <Code2 size={11} /> Dados de demonstração gerados por motor determinístico · não é recomendação de aposta
          </span>
        </div>
      </div>
    </footer>
  );
}
