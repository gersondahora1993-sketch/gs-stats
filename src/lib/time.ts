/**
 * Fuso fixo do app — América/São Paulo.
 * Módulo isomórfico (server + client): evita que o SSR use o fuso do servidor
 * (comum em VPS em UTC) e o navegador outro, o que trocava datas e horários.
 */

export const TIME_ZONE = "America/Sao_Paulo";

export interface SpParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function spParts(date: Date): SpParts {
  const map: Record<string, string> = {};
  for (const part of partsFmt.formatToParts(date)) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

const pad = (value: number) => `${value}`.padStart(2, "0");

/** Data no fuso de São Paulo no formato `AAAA-MM-DD`. */
export function spDateKey(date: Date): string {
  const p = spParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function spTodayKey(): string {
  return spDateKey(new Date());
}

/**
 * Converte uma "hora de parede" em São Paulo para o instante (Date) correto.
 * Itera para compensar transições de horário de verão.
 */
export function zonedToUtc(parts: {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  second?: number;
}): Date {
  const desired = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour ?? 0, parts.minute ?? 0, parts.second ?? 0);
  let timestamp = desired;
  for (let i = 0; i < 3; i++) {
    const got = spParts(new Date(timestamp));
    const actual = Date.UTC(got.year, got.month - 1, got.day, got.hour, got.minute, got.second);
    const delta = desired - actual;
    if (delta === 0) break;
    timestamp += delta;
  }
  return new Date(timestamp);
}

/** Instante em que o relógio de São Paulo marca `hours` (ex.: 16 = 16h) no dia de `base`. */
export function spAtHour(base: Date, hours: number): Date {
  const p = spParts(base);
  const hour = Math.floor(hours);
  const minute = Math.round((hours - hour) * 60);
  return zonedToUtc({ year: p.year, month: p.month, day: p.day, hour, minute });
}

/** Some/dias subtrai dias no calendário de São Paulo preservando o horário. */
export function spAddDays(base: Date, days: number): Date {
  const p = spParts(base);
  const shifted = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return zonedToUtc({
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: p.hour,
    minute: p.minute,
    second: p.second,
  });
}

export function spHour(date: Date): number {
  return spParts(date).hour;
}

/** Rótulos de data no fuso de São Paulo (mesmos formatos usados na UI). */
export function spDateLabel(date: Date): string {
  const p = spParts(date);
  return `${pad(p.day)}/${pad(p.month)}`;
}

export function spTimeLabel(date: Date): string {
  const p = spParts(date);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function spDateTimeLabel(date: Date): string {
  const p = spParts(date);
  return `${pad(p.day)}/${pad(p.month)} ${pad(p.hour)}:${pad(p.minute)}`;
}
