"use client";

import { useState, type ReactNode } from "react";
import { TrendingUp, Trophy } from "lucide-react";

/**
 * Abas do dashboard: Futebol e NBA totalmente separados,
 * sem misturar cards/mercados entre os dois esportes.
 */
export function DashboardTabs({ football, nba }: { football: ReactNode; nba: ReactNode }) {
  const [tab, setTab] = useState<"futebol" | "nba">("futebol");

  const tabs = [
    { id: "futebol" as const, label: "Futebol", hint: "Ligas, cards e melhores entradas", icon: <Trophy size={14} /> },
    { id: "nba" as const, label: "NBA", hint: "Player props e franquias", icon: <TrendingUp size={14} /> },
  ];

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Esportes" className="flex flex-wrap gap-1 rounded-xl border border-white/[0.06] bg-card/60 p-1">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`flex min-w-[150px] flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-bold transition ${
                active
                  ? item.id === "nba"
                    ? "bg-over text-white shadow-[0_8px_24px_-12px_rgba(239,68,68,0.9)]"
                    : "bg-brand text-white shadow-[0_8px_24px_-12px_rgba(220,38,38,0.9)]"
                  : "text-muted hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              {item.icon}
              {item.label}
              <span className={`hidden text-[9.5px] font-semibold sm:inline ${active ? "text-white/75" : "text-faint"}`}>{item.hint}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel">{tab === "futebol" ? football : nba}</div>
    </div>
  );
}
