import type { ReactNode } from "react";

export function SectionTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && (
          <div className="mb-1.5 flex items-center gap-2">
            <span className="h-3 w-[2px] rounded-full bg-brand" />
            <span className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-brand-bright">{eyebrow}</span>
          </div>
        )}
        <h2 className="font-display text-[24px] font-extrabold leading-none tracking-tight text-white sm:text-[28px]">{title}</h2>
        {description && <p className="mt-1.5 max-w-2xl text-[11.5px] leading-relaxed text-muted sm:text-[12px]">{description}</p>}
      </div>
      {action}
    </div>
  );
}
