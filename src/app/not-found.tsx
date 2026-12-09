import Link from "next/link";
import { Home, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl border border-brand/30 bg-brand/10 text-brand-bright">
        <SearchX size={28} />
      </span>
      <div>
        <h1 className="font-display text-[34px] font-extrabold leading-none text-white">Análise não encontrada</h1>
        <p className="mt-2 max-w-md text-[12px] text-muted">
          O card que você tentou abrir não existe ou o confronto saiu do calendário do dia. Volte ao dashboard para ver
          as melhores entradas atualizadas.
        </p>
      </div>
      <div className="flex gap-2">
        <Link href="/" className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-[11.5px] font-bold text-white transition hover:bg-brand-bright">
          <Home size={13} /> Dashboard
        </Link>
        <Link href="/futebol" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11.5px] font-semibold text-muted transition hover:text-white">
          Ligas A–Z
        </Link>
      </div>
    </div>
  );
}
