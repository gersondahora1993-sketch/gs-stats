/**
 * Amplia a cobertura de fotos de jogadores de futebol via Wikipedia.
 * Aceita thumbnails de páginas com título exato mesmo sem descrição,
 * mantendo o filtro "footballer" quando a descrição existe.
 * Uso: npx tsx scripts/fetch-football-photos.ts
 */
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "src/lib/data/football-players.json";

function norm(value: string): string {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const data = JSON.parse(readFileSync(FILE, "utf8")) as {
    teams: Record<string, any[]>;
    count: any;
  };

  const names: string[] = [];
  for (const players of Object.values(data.teams)) {
    for (const player of players) {
      if (!player.photoUrl && player.name) names.push(player.name);
    }
  }
  const unique = [...new Set(names)];
  console.log(`Jogadores sem foto: ${unique.length}`);

  const photos = new Map<string, string>();
  for (let index = 0; index < unique.length; index += 50) {
    const batch = unique.slice(index, index + 50);
    const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages|description&piprop=thumbnail&pithumbsize=240&titles=${encodeURIComponent(batch.join("|"))}`;
    try {
      const response = await fetch(url, { headers: { "user-agent": "GSStats/1.0 (demo app; contact local)" } });
      if (!response.ok) continue;
      const payload = (await response.json()) as any;
      const pages = payload?.query?.pages ?? {};
      const redirects: { from: string; to: string }[] = payload?.query?.redirects ?? [];
      const direct = new Map<string, { photo?: string; description?: string; title: string }>();
      for (const page of Object.values<any>(pages)) {
        if (!page || page.missing !== undefined) continue;
        direct.set(norm(page.title), {
          photo: page.thumbnail?.source ? String(page.thumbnail.source).split("?")[0] : undefined,
          description: page.description ?? undefined,
          title: page.title,
        });
      }
      const redirectList: any[] = Array.isArray(payload?.query?.redirects) ? payload.query.redirects : [];
      for (const entry of redirectList) {
        const source = direct.get(norm(entry.to));
        if (source) direct.set(norm(entry.from), source);
      }
      for (const name of batch) {
        const page = direct.get(norm(name));
        if (!page?.photo) continue;
        const description = String(page.description ?? "").toLowerCase();
        const football = /footballer|soccer player|football player|goalkeeper|association football/.test(description);
        const exactTitle = norm(page.title) === norm(name);
        const descriptionMissing = !description;
        if (football || (exactTitle && descriptionMissing)) {
          photos.set(norm(name), page.photo);
        }
      }
    } catch {
      /* ignore */
    }
    if (index % 1000 === 0) console.log(`  ${index + 50}/${unique.length} · fotos ${photos.size}`);
    await sleep(200);
  }

  let added = 0;
  for (const players of Object.values(data.teams)) {
    for (const player of players) {
      if (!player.photoUrl) {
        const photo = photos.get(norm(player.name));
        if (photo) {
          player.photoUrl = photo;
          added++;
        }
      }
    }
  }

  data.count = {
    ...data.count,
    photos: Object.values(data.teams).flat().filter((player) => player.photoUrl).length,
  };
  writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
  console.log(`Fotos adicionadas: ${added} · total ${data.count.photos}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
