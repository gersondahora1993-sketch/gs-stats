import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3001";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const errors = [];

async function shot(path, name, viewport, fullPage = false, wait = 1600) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`[${name}] ${msg.text().slice(0, 300)}`);
  });
  page.on("pageerror", (error) => errors.push(`[${name}] PAGEERROR ${error.message}`));
  const response = await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  if (response && response.status() >= 400) errors.push(`[${name}] HTTP ${response.status()}`);
  await page.waitForTimeout(wait);
  const cdp = await context.newCDPSession(page);
  const height = fullPage ? Math.min(6000, await page.evaluate(() => document.documentElement.scrollHeight)) : viewport.height;
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: fullPage,
    clip: { x: 0, y: 0, width: viewport.width, height, scale: 1 },
  });
  writeFileSync(`shots/${name}.png`, Buffer.from(data, "base64"));
  console.log(name, response?.status(), `${viewport.width}x${height}`, await page.title());
  await context.close();
}

await shot("/", "01-dashboard-desktop", { width: 1440, height: 1150 });
await shot("/", "02-dashboard-mobile", { width: 390, height: 900 });
await shot("/analise/destaque-besiktas-crystal-palace?line=14.5", "03-card-desktop", { width: 1440, height: 1150 });
await shot("/analise/destaque-besiktas-crystal-palace?line=14.5", "04-card-mobile", { width: 390, height: 1000 });
await shot("/futebol", "05-futebol", { width: 1440, height: 1100 });
await shot("/nba", "06-nba", { width: 1440, height: 1100 });
await shot("/jogo/fx-live-premier-league-0", "07-jogo", { width: 1440, height: 1100 });

console.log("\nERRORS:");
console.log(errors.length ? [...new Set(errors)].join("\n") : "none");
await browser.close();
