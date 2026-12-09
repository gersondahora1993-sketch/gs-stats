import { chromium } from "playwright-core";

const BASE = "http://localhost:3002";

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return await response.json();
    } catch {
      /* retry */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("servidor não respondeu");
}

const health = await waitForServer();
console.log("HEALTH", JSON.stringify(health, null, 2));

const paths = [
  "/",
  "/futebol",
  "/futebol?liga=premier-league",
  "/nba",
  "/analise/destaque-besiktas-crystal-palace?line=15.5",
  "/jogo/fx-live-premier-league-0",
  "/api/best-bets?sport=football&limit=3",
  "/api/fixtures?sport=basketball",
  "/api/leagues",
  "/api/cards/destaque-besiktas-crystal-palace?line=14.5&related=1",
  "/api/history?entityId=super-lig__besiktas&metric=totalShots",
];
for (const path of paths) {
  const started = performance.now();
  const response = await fetch(`${BASE}${path}`);
  const body = await response.text();
  console.log(`${response.status} ${Math.round(performance.now() - started)}ms ${path} (${body.length}b)`);
}

// SSE
const controller = new AbortController();
const sse = await fetch(`${BASE}/api/live/stream`, { signal: controller.signal });
const reader = sse.body.getReader();
const chunk = await reader.read();
const text = new TextDecoder().decode(chunk.value);
console.log("SSE", sse.status, text.slice(0, 160).replace(/\n/g, " | "));
controller.abort();

// screenshots de produção
const browser = await chromium.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: true });
for (const [path, name, viewport] of [
  ["/", "10-prod-dashboard", { width: 1440, height: 1000 }],
  ["/nba", "11-prod-nba", { width: 1440, height: 1000 }],
]) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.log("PAGEERROR", error.message));
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  const cdp = await context.newCDPSession(page);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const fs = await import("node:fs");
  fs.writeFileSync(`shots/${name}.png`, Buffer.from(data, "base64"));
  console.log("shot", name, await page.title());
  await context.close();
}
await browser.close();
