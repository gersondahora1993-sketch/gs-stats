"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Loader2, Search, Trophy, UserRound, X } from "lucide-react";
import type { SearchItem } from "@/lib/search";

const KIND_LABEL: Record<SearchItem["kind"], string> = {
  time: "Time",
  jogador: "Jogador",
  liga: "Liga",
};

/**
 * Busca global com autocomplete: ao digitar as primeiras letras,
 * times, ligas e jogadores aparecem instantaneamente.
 */
export function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<SearchItem[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setItems([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    const seq = ++seqRef.current;
    setLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}&limit=12`)
        .then((res) => res.json())
        .then((data: { items?: SearchItem[] }) => {
          if (seq !== seqRef.current) return;
          setItems(data.items ?? []);
          setOpen(true);
          setActive(0);
        })
        .catch(() => {
          if (seq === seqRef.current) {
            setItems([]);
            setOpen(true);
          }
        })
        .finally(() => {
          if (seq === seqRef.current) setLoading(false);
        });
    }, 90);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const go = (item: SearchItem) => {
    setOpen(false);
    setQuery("");
    router.push(item.href);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((current) => (items.length ? (current + 1) % items.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => (items.length ? (current - 1 + items.length) % items.length : 0));
    } else if (event.key === "Enter") {
      if (open && items[active]) {
        event.preventDefault();
        go(items[active]);
      } else if (query.trim()) {
        event.preventDefault();
        const term = query.trim();
        setOpen(false);
        router.push(`/busca?q=${encodeURIComponent(term)}`);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const term = query.trim();

  return (
    <div ref={boxRef} className="relative w-full min-w-0 sm:w-[210px] lg:w-[250px]">
      <div className="relative">
        <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => {
            if (term) setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder="Buscar times e jogadores…"
          aria-label="Buscar times e jogadores"
          autoComplete="off"
          className="h-9 w-full rounded-lg border border-white/10 bg-white/[0.04] pl-8 pr-7 text-[12px] text-white placeholder:text-faint focus:border-brand/50 focus:bg-white/[0.06] focus:outline-none"
        />
        {loading && (
          <Loader2 size={12} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-faint" />
        )}
        {!loading && query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Limpar busca"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-faint transition hover:text-white"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[70vh] overflow-y-auto rounded-xl border border-white/10 bg-void/95 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          {items.length === 0 ? (
            <div className="px-3 py-4 text-center text-[11px] text-faint">
              {loading ? "Buscando…" : `Nada encontrado para “${term}”`}
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {items.map((item, index) => (
                <li key={`${item.kind}-${item.id}`}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(item)}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition ${
                      index === active ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border ${
                        item.kind === "jogador"
                          ? "border-over/25 bg-over/10 text-over"
                          : item.kind === "liga"
                            ? "border-gold/25 bg-gold/10 text-gold"
                            : "border-brand/30 bg-brand/10 text-brand-bright"
                      }`}
                    >
                      {item.kind === "jogador" ? <UserRound size={12} /> : <Trophy size={12} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-white/90">{item.name}</span>
                      <span className="block truncate text-[9.5px] text-faint">
                        {KIND_LABEL[item.kind]}
                        {item.meta ? ` · ${item.meta}` : ""}
                      </span>
                    </span>
                    <CornerDownLeft size={11} className={`shrink-0 ${index === active ? "text-muted" : "text-transparent"}`} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link
            href={`/busca?q=${encodeURIComponent(term)}`}
            onClick={() => setOpen(false)}
            className="flex items-center justify-between border-t border-white/[0.06] px-3 py-2 text-[10.5px] font-semibold text-muted transition hover:bg-white/[0.03] hover:text-white"
          >
            Ver todos os resultados para “{term}” <span aria-hidden>→</span>
          </Link>
        </div>
      )}
    </div>
  );
}
