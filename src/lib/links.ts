/** Geração de links do app — módulo isomórfico (evita puxar o engine para o client). */

export function cardHref(card: { id: string; line: number; scope?: string; entityId?: string }): string {
  if (card.scope === "player" && card.entityId) return playerHref(card.entityId);
  return `/analise/${encodeURIComponent(card.id)}?line=${card.line}`;
}

export function fixtureHref(fixtureId: string): string {
  return `/jogo/${encodeURIComponent(fixtureId)}`;
}

export function teamHref(teamId: string): string {
  return `/time/${encodeURIComponent(teamId)}`;
}

export function playerHref(playerId: string): string {
  return `/jogador/${encodeURIComponent(playerId)}`;
}

export function entityHref(card: { scope: string; entityId: string }): string {
  return card.scope === "player" ? playerHref(card.entityId) : teamHref(card.entityId);
}
