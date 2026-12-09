import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3002";
const browser = await chromium.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});

for (const [path, name, width, height] of [
  ["/", "50-logos-dashboard", 1440, 1000],
  ["/analise/destaque-besiktas-crystal-palace?line=14.5", "51-logos-card", 1440, 1180],
  ["/analise/destaque-besiktas-crystal-palace?line=14.5", "52-logos-card-mobile", 390, 1100],
  ["/nba", "53-logos-nba", 1440, 1000],
  ["/futebol", "54-logos-futebol", 1440, 1000],
]) {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(3500);

  const report = await page.evaluate(() => {
    const images = [...document.querySelectorAll("img")];
    const external = images.filter((img) => /^https?:/.test(img.src));
    const broken = external.filter((img) => img.complete && img.naturalWidth === 0);
    const sources = external.reduce((acc, img) => {
      const host = new URL(img.src).host;
      acc[host] = (acc[host] ?? 0) + 1;
      return acc;
    }, {});
    const svgFallbacks = images.filter((img) => img.src.startsWith("data:image/svg")).length;
    return {
      images: images.length,
      external: external.length,
      broken: broken.map((img) => img.src).slice(0, 8),
      svgFallbacks,
      sources,
      docWidth: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    };
  });
  console.log(name, JSON.stringify(report));

  const cdp = await page.context().newCDPSession(page);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`shots/${name}.png`, Buffer.from(data, "base64"));
  if (errors.length) console.log("errors:", [...new Set(errors)]);
  await page.close();
}

await browser.close();
