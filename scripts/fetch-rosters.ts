/**
 * Coleta elencos completos (ESPN) + fotos reais.
 * - NBA: headshots oficiais do ESPN.
 * - Futebol: fotos via Wikipedia (descrição "footballer" para evitar homônimos).
 *
 * Uso: npx tsx scripts/fetch-rosters.ts
 */
import { writeFileSync } from "node:fs";
import { LEAGUES } from "../src/lib/data/leagues";
import { FOOTBALL_TEAMS } from "../src/lib/data/football-teams";
import { NBA_TEAMS } from "../src/lib/data/nba";

const SLUGS: Record<string, string> = {
  "premier-league": "eng.1", championship: "eng.2", "la-liga": "esp.1", "laliga-2": "esp.2",
  "serie-a": "ita.1", "serie-b": "ita.2", bundesliga: "ger.1", "bundesliga-2": "ger.2",
  "ligue-1": "fra.1", "ligue-2": "fra.2", eredivisie: "ned.1", "liga-portugal": "por.1",
  "belgian-pro-league": "bel.1", "super-lig": "tur.1", "scottish-premiership": "sco.1",
  "greek-super-league": "gre.1", "austrian-bundesliga": "aut.1", "swiss-super-league": "sui.1",
  "danish-superliga": "den.1", eliteserien: "nor.1", allsvenskan: "swe.1", ekstraklasa: "pol.1",
  "czech-first-league": "cze.1", "ukrainian-premier-league": "ukr.1", "russian-premier-league": "rus.1",
  "croatian-hnl": "cro.1", "serbian-superliga": "srb.1", "romanian-liga-1": "rou.1",
  "hungarian-nb1": "hun.1", "bulgarian-first-league": "bul.1", "israeli-premier-league": "isr.1",
  "cyprus-first-division": "cyp.1", brasileirao: "bra.1", "brasileirao-b": "bra.2",
  "argentina-primera": "arg.1", mls: "usa.1", "liga-mx": "mex.1", "saudi-pro-league": "ksa.1",
  "j-league": "jpn.1", "j1-league": "jpn.1", "k-league-1": "kor.1", "chinese-super-league": "chn.1",
  "uae-pro-league": "uae.1", "qatar-stars-league": "qat.1", "a-league": "aus.1",
  "indian-super-league": "ind.1", "thai-league": "tha.1", "v-league": "vnm.1",
  "liga-1-indonesia": "idn.1", "malaysia-super-league": "mys.1", "uzbek-super-league": "uzb.1",
  "egyptian-premier-league": "egy.1", "botola-pro": "mar.1", "south-africa-psl": "rsa.1",
  "tunisia-ligue-1": "tun.1", "algeria-ligue-1": "alg.1", "iran-pro-league": "irn.1",
  "uruguay-primera": "uru.1", "chile-primera": "chi.1", "colombia-primera-a": "col.1",
  "peru-liga-1": "per.1", "ecuador-ligapro": "ecu.1", "paraguay-primera": "par.1",
  "bolivia-primera": "bol.1", "venezuela-primera": "ven.1", "costa-rica-primera": "crc.1",
  "honduras-liga": "hon.1", "guatemala-liga": "gua.1", "jamaica-premier": "jam.1",
};

const HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  accept: "application/json, text/plain, */*",
  "accept-language": "en-US,en;q=0.9",
  referer: "https://www.espn.com/",
  origin: "https://www.espn.com",
};

const STOP = new Set(["fc", "cf", "sc", "ac", "as", "afc", "cd", "ca", "club", "de", "do", "da", "the", "fk", "sk", "nk", "if", "ff", "cp", "sp", "1"]);

function normalize(value: string): string {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((token) => token && !STOP.has(token))
    .join(" ")
    .trim();
}

function similarity(a: string, b: string): number {
  const A = new Set(normalize(a).split(" ").filter(Boolean));
  const B = new Set(normalize(b).split(" ").filter(Boolean));
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const token of A) if (B.has(token)) common++;
  return common / (A.size + B.size - common);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJson(url: string, attempts = 4): Promise<any | null> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const response = await fetch(url, { headers: HEADERS });
    if (response.ok) return response.json();
    if (response.status === 403 || response.status === 429) {
      await sleep(4000 * (attempt + 1));
      continue;
    }
    return null;
  }
  return null;
}

function positionGroup(position: string): "GK" | "DEF" | "MID" | "FWD" {
  const value = String(position || "").toUpperCase();
  if (/^(G|GK|GOALKEEPER)$/.test(value)) return "GK";
  if (/^(D|DEF|DEFENDER|CB|LB|RB|LWB|RWB)$/.test(value)) return "DEF";
  if (/^(M|MID|MIDFIELDER|CM|DM|AM|LM|RM)$/.test(value)) return "MID";
  return "FWD";
}

function wikipediaPhotos(names: string[]): Promise<Map<string, string>> {
  return new Promise(async (resolve) => {
    const photos = new Map<string, string>();
    const unique = [...new Set(names.filter(Boolean))];
    for (let index = 0; index < unique.length; index += 50) {
      const batch = unique.slice(index, index + 50);
      const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages|description&piprop=thumbnail&pithumbsize=220&titles=${encodeURIComponent(batch.join("|"))}`;
      try {
        const response = await fetch(url, { headers: { "user-agent": "GSStats/1.0 (demo app; contact local)" } });
        if (!response.ok) continue;
        const payload = (await response.json()) as any;
        const pages = payload?.query?.pages ?? {};
        const redirects: { from: string; to: string }[] = payload?.query?.redirects ?? [];
        const redirectMap = new Map(redirects.map((entry) => [normalize(entry.from), normalize(entry.to)]));
        for (const page of Object.values<any>(pages)) {
          if (!page?.thumbnail?.source) continue;
          if (page.missing !== undefined) continue;
          const description = String(page.description ?? "").toLowerCase();
          if (!/footballer|soccer player|football player|goalkeeper|association football/.test(description)) continue;
          const source = String(page.thumbnail.source).split("?")[0];
          const title = normalize(page.title);
          photos.set(title, source);
        }
        for (const [from, to] of redirectMap) {
          const photo = photos.get(to);
          if (photo) photos.set(from, photo);
        }
      } catch {
        /* ignore batch */
      }
      if (index % 500 === 0) console.log(`  wikipedia ${Math.min(index + 50, unique.length)}/${unique.length} · fotos ${photos.size}`);
      await sleep(180);
    }
    resolve(photos);
  });
}

async function main() {
  const football: Record<string, any[]> = {};
  const nba: Record<string, any[]> = {};
  const allNames: string[] = [];

  console.log("NBA: mapeando times…");
  const nbaTeamsPayload = await fetchJson("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams");
  const nbaEspn = (nbaTeamsPayload?.sports?.[0]?.leagues?.[0]?.teams ?? []).map((entry: any) => ({
    id: entry.team.id,
    abbr: entry.team.abbreviation,
  }));

  for (const team of NBA_TEAMS) {
    const espn = nbaEspn.find((entry: any) => entry.abbr === team.abbr);
    if (!espn) continue;
    await sleep(320);
    const payload = await fetchJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${espn.id}/roster`);
    const athletes = payload?.athletes ?? [];
    const players = (Array.isArray(athletes) ? athletes : []).map((athlete: any) => ({
      id: `np-${athlete.id}`,
      espnId: athlete.id,
      name: athlete.displayName ?? athlete.fullName,
      position: athlete.position?.abbreviation ?? athlete.position?.name ?? "—",
      number: athlete.jersey ?? null,
      age: athlete.age ?? null,
      height: athlete.displayHeight ?? null,
      nationality: athlete.citizenship ?? athlete.birthPlace?.country ?? null,
      photoUrl: athlete.headshot?.href ?? null,
    }));
    nba[team.id] = players;
    console.log(`NBA ${team.abbr}: ${players.length} jogadores`);
  }

  console.log("Futebol: mapeando times e elencos…");
  let teamCount = 0;
  for (const league of LEAGUES) {
    if (league.type === "cup") continue;
    const slug = SLUGS[league.id];
    if (!slug) continue;
    const teamsPayload = await fetchJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/teams`);
    if (!teamsPayload) continue;
    const espnTeams = (teamsPayload?.sports?.[0]?.leagues?.[0]?.teams ?? []).map((entry: any) => ({
      id: entry.team.id,
      name: entry.team.displayName,
      short: entry.team.shortDisplayName,
      abbr: entry.team.abbreviation,
    }));
    const ourTeams = FOOTBALL_TEAMS.filter((team) => team.leagueId === league.id);

    for (const team of ourTeams) {
      let best: { espn: any; score: number } | null = null;
      for (const espn of espnTeams) {
        const score = Math.max(
          similarity(team.name, espn.name),
          similarity(team.name, espn.short),
          espn.abbr?.toUpperCase() === team.abbr ? 0.95 : 0,
        );
        if (!best || score > best.score) best = { espn, score };
      }
      if (!best || best.score < 0.7) continue;

      await sleep(300);
      const payload = await fetchJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/teams/${best.espn.id}/roster`);
      const athletes = payload?.athletes ?? [];
      const players = (Array.isArray(athletes) ? athletes : []).map((athlete: any) => {
        const name = athlete.displayName ?? athlete.fullName;
        if (name) allNames.push(name);
        return {
          id: `fp-${athlete.id}`,
          espnId: athlete.id,
          name,
          position: athlete.position?.abbreviation ?? athlete.position?.name ?? "—",
          positionGroup: positionGroup(athlete.position?.abbreviation ?? athlete.position?.name ?? ""),
          number: athlete.jersey ?? null,
          age: athlete.age ?? null,
          height: athlete.displayHeight ?? null,
          nationality: athlete.citizenship ?? athlete.birthPlace?.country ?? null,
          photoUrl: null,
        };
      }).filter((player: any) => player.name);
      if (players.length) {
        football[team.id] = players;
        teamCount++;
      }
      if (teamCount % 10 === 0) {
        console.log(`  futebol: ${teamCount} times · ${allNames.length} jogadores`);
        writeFileSync("src/lib/data/football-players.json", JSON.stringify({ generatedAt: new Date().toISOString(), teams: football, photos: 0 }, null, 2));
      }
    }
  }

  console.log(`Futebol: ${teamCount} times · ${allNames.length} jogadores. Buscando fotos na Wikipedia…`);
  const photos = await wikipediaPhotos(allNames);
  let withPhoto = 0;
  for (const players of Object.values(football)) {
    for (const player of players) {
      const photo = photos.get(normalize(player.name));
      if (photo) {
        player.photoUrl = photo;
        withPhoto++;
      }
    }
  }
  console.log(`Fotos de futebol: ${withPhoto}/${allNames.length} (${Math.round((withPhoto / Math.max(1, allNames.length)) * 100)}%)`);

  writeFileSync("src/lib/data/football-players.json", JSON.stringify({
    generatedAt: new Date().toISOString(),
    teams: football,
    count: { teams: Object.keys(football).length, players: allNames.length, photos: withPhoto },
  }, null, 2));

  writeFileSync("src/lib/data/nba-rosters.json", JSON.stringify({
    generatedAt: new Date().toISOString(),
    teams: nba,
    count: { teams: Object.keys(nba).length, players: Object.values(nba).reduce((sum, list) => sum + list.length, 0) },
  }, null, 2));

  console.log(`\nFinal: futebol ${Object.keys(football).length} times / ${allNames.length} jogadores · NBA ${Object.keys(nba).length} times.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
