import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const BASE = "http://localhost:3002";
const b = await chromium.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: true });
for (const [path, name, w, h] of [
  ["/futebol", "70-futebol-ligas", 1440, 1100],
  ["/futebol?liga=champions-league", "71-champions", 1440, 1000],
  ["/", "72-dashboard-ligas", 1440, 1000],
  ["/nba", "73-nba-ligas", 1440, 1000],
]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  await p.waitForTimeout(3000);
  const info = await p.evaluate(() => {
    const imgs = [...document.querySelectorAll("img")];
    const external = imgs.filter(i => /^https?:/.test(i.src));
    const league = external.filter(i => /leaguelogos|media\/league/i.test(i.src));
    return {
      external: external.length,
      leagueLogos: league.length,
      broken: external.filter(i => i.complete && i.naturalWidth === 0).length,
      docWidth: document.documentElement.scrollWidth,
      viewport: innerWidth,
    };
  });
  console.log(name, JSON.stringify(info));
  const cdp = await p.context().newCDPSession(p);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`shots/${name}.png`, Buffer.from(data, "base64"));
  if (errors.length) console.log("errors", [...new Set(errors)]);
  await p.close();
}
await b.close();
