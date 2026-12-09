/**
 * Busca emblemas reais das competições (A–Z + copas + NBA) no ESPN CDN.
 * Uso: npx tsx scripts/fetch-league-logos.ts
 */
import { writeFileSync } from "node:fs";
import { LEAGUES } from "../src/lib/data/leagues";

const SLUGS: Record<string, string> = {
  "premier-league": "eng.1",
  championship: "eng.2",
  "la-liga": "esp.1",
  "laliga-2": "esp.2",
  "serie-a": "ita.1",
  "serie-b": "ita.2",
  bundesliga: "ger.1",
  "bundesliga-2": "ger.2",
  "ligue-1": "fra.1",
  "ligue-2": "fra.2",
  eredivisie: "ned.1",
  "liga-portugal": "por.1",
  "belgian-pro-league": "bel.1",
  "super-lig": "tur.1",
  "scottish-premiership": "sco.1",
  "greek-super-league": "gre.1",
  "austrian-bundesliga": "aut.1",
  "swiss-super-league": "sui.1",
  "danish-superliga": "den.1",
  eliteserien: "nor.1",
  allsvenskan: "swe.1",
  ekstraklasa: "pol.1",
  "czech-first-league": "cze.1",
  "ukrainian-premier-league": "ukr.1",
  "russian-premier-league": "rus.1",
  "croatian-hnl": "cro.1",
  "serbian-superliga": "srb.1",
  "romanian-liga-1": "rou.1",
  "hungarian-nb1": "hun.1",
  "bulgarian-first-league": "bul.1",
  "israeli-premier-league": "isr.1",
  "cyprus-first-division": "cyp.1",
  brasileirao: "bra.1",
  "brasileirao-b": "bra.2",
  "argentina-primera": "arg.1",
  mls: "usa.1",
  "liga-mx": "mex.1",
  "saudi-pro-league": "ksa.1",
  "j1-league": "jpn.1",
  "k-league-1": "kor.1",
  "chinese-super-league": "chn.1",
  "uae-pro-league": "uae.1",
  "qatar-stars-league": "qat.1",
  "a-league": "aus.1",
  "indian-super-league": "ind.1",
  "thai-league": "tha.1",
  "v-league": "vnm.1",
  "liga-1-indonesia": "idn.1",
  "malaysia-super-league": "mys.1",
  "uzbek-super-league": "uzb.1",
  "egyptian-premier-league": "egy.1",
  "botola-pro": "mar.1",
  "south-africa-psl": "rsa.1",
  "tunisia-ligue-1": "tun.1",
  "algeria-ligue-1": "alg.1",
  "iran-pro-league": "irn.1",
  "uruguay-primera": "uru.1",
  "chile-primera": "chi.1",
  "colombia-primera-a": "col.1",
  "peru-liga-1": "per.1",
  "ecuador-ligapro": "ecu.1",
  "paraguay-primera": "par.1",
  "bolivia-primera": "bol.1",
  "venezuela-primera": "ven.1",
  "costa-rica-primera": "crc.1",
  "honduras-liga": "hon.1",
  "guatemala-liga": "gua.1",
  "jamaica-premier": "jam.1",
  "champions-league": "uefa.champions",
  "europa-league": "uefa.europa",
  "conference-league": "uefa.europa.conf",
  "copa-libertadores": "conmebol.libertadores",
  "copa-sudamericana": "conmebol.sudamericana",
  "afc-champions-league": "afc.champions",
  "caf-champions-league": "caf.champions",
  "concacaf-champions-cup": "concacaf.champions",
};

const HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  accept: "application/json, text/plain, */*",
  "accept-language": "en-US,en;q=0.9",
  referer: "https://www.espn.com/",
  origin: "https://www.espn.com",
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchLeagueLogo(sport: "soccer" | "basketball", slug: string): Promise<string | null> {
  const url = `https://site.api.espn.com/apis/site/v2/sports/${sport}/${slug}/scoreboard`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, { headers: HEADERS });
    if (response.ok) {
      const payload = (await response.json()) as any;
      const league = payload?.leagues?.[0] ?? payload?.sports?.[0]?.leagues?.[0];
      return league?.logos?.[0]?.href ?? league?.logo ?? null;
    }
    if (response.status === 403 || response.status === 429) {
      await sleep(3500 * (attempt + 1));
      continue;
    }
    return null;
  }
  return null;
}

async function main() {
  const football: Record<string, string> = {};
  const missing: string[] = [];

  for (const league of LEAGUES) {
    const slug = SLUGS[league.id];
    if (!slug) {
      missing.push(`${league.id} (sem slug)`);
      continue;
    }
    await sleep(280);
    const logo = await fetchLeagueLogo("soccer", slug);
    if (logo) {
      football[league.id] = logo;
      console.log(`✓ ${league.id} → ${logo.split("/").pop()}`);
    } else {
      missing.push(league.id);
      console.log(`✗ ${league.id} (${slug})`);
    }
  }

  const nbaLogo = await fetchLeagueLogo("basketball", "nba");
  const payload = {
    generatedAt: new Date().toISOString(),
    source: "ESPN CDN (leaguelogos)",
    count: { football: Object.keys(football).length, total: LEAGUES.length, nba: nbaLogo ? 1 : 0 },
    football,
    nba: nbaLogo,
  };
  writeFileSync("src/lib/data/league-logos.json", `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`\nCobertura: ${Object.keys(football).length}/${LEAGUES.length} competições · NBA ${nbaLogo ? "ok" : "fallback"}`);
  if (missing.length) console.log(`Sem emblema: ${missing.join(", ")}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
