import type { ReactNode } from "react";

export function PageHero({
  eyebrow,
  title,
  description,
  stats,
  action,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  stats?: { label: string; value: string | number }[];
  action?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[linear-gradient(115deg,rgba(220,38,38,0.12),rgba(9,9,11,0.5)_45%,rgba(13,17,23,0.85))] px-4 py-5 sm:px-6">
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand/15 blur-[90px]" />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-3 w-[2px] rounded-full bg-brand" />
            <span className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-brand-bright">{eyebrow}</span>
          </div>
          <h1 className="font-display text-[30px] font-extrabold leading-[0.98] tracking-tight text-white sm:text-[38px]">{title}</h1>
          {description && <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-muted">{description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {stats && (
            <div className="flex flex-wrap gap-2">
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-lg border border-white/[0.07] bg-black/30 px-2.5 py-1.5">
                  <div className="font-display text-[18px] font-extrabold leading-none tabular-nums text-white">{stat.value}</div>
                  <div className="mt-0.5 text-[8.5px] font-semibold uppercase tracking-[0.1em] text-faint">{stat.label}</div>
                </div>
              ))}
            </div>
          )}
          {action}
        </div>
      </div>
    </section>
  );
}
