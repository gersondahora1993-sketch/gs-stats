/** Formatação de datas — módulo isomórfico (server + client) com fuso fixo. */

const TIME_ZONE = "America/Sao_Paulo";

const partsFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const shortLongFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const longFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "2-digit",
  month: "long",
});

const weekdayFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  weekday: "short",
});

const clockFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function parts(iso: string | Date) {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  const map: Record<string, string> = {};
  for (const part of partsFormatter.formatToParts(date)) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return map;
}

export function formatKickoff(iso: string): string {
  const value = parts(iso);
  return `${value.day}/${value.month} ${value.hour}:${value.minute}`;
}

export function formatFullDateTime(iso: string): string {
  const value = parts(iso);
  return `${value.day}/${value.month}/${value.year} · ${value.hour}:${value.minute}`;
}

export function formatTime(iso: string): string {
  const value = parts(iso);
  return `${value.hour}:${value.minute}`;
}

export function formatShortDate(iso: string): string {
  const value = parts(iso);
  return `${value.day}/${value.month}`;
}

export function formatShortLongDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return shortLongFormatter.format(date);
}

export function formatLongDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return longFormatter.format(date);
}

export function formatWeekday(iso: string): string {
  return weekdayFormatter.format(new Date(iso)).replace(".", "");
}

export function formatClock(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return clockFormatter.format(date);
}

export function formatPct(value: number | null): string {
  return value === null ? "–" : `${value}%`;
}

export function formatSigned(value: number, decimals = 1): string {
  const fixed = value.toFixed(decimals).replace(".", ",");
  return value > 0 ? `+${fixed}` : fixed;
}
