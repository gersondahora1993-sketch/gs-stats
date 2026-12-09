import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";

let BASE = "";
for (const port of [3002, 3001, 3000]) {
  try {
    const response = await fetch(`http://localhost:${port}/api/health`);
    const payload = await response.json();
    if (response.ok && payload.app === "GS Stats") {
      BASE = `http://localhost:${port}`;
      break;
    }
  } catch {
    /* next */
  }
}
if (!BASE) throw new Error("dev server não encontrado");

const browser = await chromium.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));

await page.goto(`${BASE}/analise/destaque-besiktas-crystal-palace?line=14.5`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const article = page.locator("article").first();
const input = article.getByLabel("Digitar linha alvo manualmente");
const snapshot = async (label) => {
  const text = (await article.innerText()).replace(/\s+/g, " ");
  const line = await input.inputValue();
  const pct = text.match(/BATEU (\d+|–)%/)?.[1];
  console.log(label, `linha="${line}"`, "BATEU=", pct, "|", text.slice(text.indexOf("PROJEÇÃO"), text.indexOf("MATCHUP")));
};

await snapshot("inicial");

await input.click();
await input.fill("10,5");
await page.waitForTimeout(350);
await snapshot("digitada 10,5");
const colors = await article.locator("svg rect[fill^='url(#bar']").evaluateAll((rects) =>
  rects.map((rect) => (rect.getAttribute("fill") ?? "").includes("Under") ? "red" : "green"),
);
console.log("barras (10,5):", colors.join(","));

await article.getByRole("button", { name: /^L5/ }).click();
await page.waitForTimeout(250);
await snapshot("janela L5");

await article.getByRole("button", { name: /100% na janela L5/ }).click();
await page.waitForTimeout(450);
await snapshot("após botão 100% L5");

const svgTexts = await article.locator("svg text").evaluateAll((nodes) => nodes.map((node) => node.textContent ?? ""));
const times = svgTexts.filter((text) => /^\d{2}:\d{2}$/.test(text));
const dates = svgTexts.filter((text) => /^\d{2}\/\d{2}$/.test(text));
console.log("eixo X → datas:", dates.slice(0, 6).join(" "), "| horas:", times.slice(0, 6).join(" "));

const tableRows = await page.locator("table tbody tr").evaluateAll((rows) => rows.slice(0, 3).map((row) => row.textContent?.replace(/\s+/g, " ").trim()));
console.log("tabela:", JSON.stringify(tableRows));

// NBA
const bets = await (await fetch(`${BASE}/api/best-bets?sport=basketball&limit=1`)).json();
const nbaHref = bets.bets[0].href;
await page.goto(`${BASE}${nbaHref}`, { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
const nbaArticle = page.locator("article").first();
const nbaInput = nbaArticle.getByLabel("Digitar linha alvo manualmente");
console.log("NBA card:", (await nbaArticle.innerText()).split("\n").slice(0, 3).join(" | "));
await nbaInput.fill("40");
await page.waitForTimeout(300);
const nbaText = await nbaArticle.innerText();
console.log("NBA linha 40 →", nbaText.replace(/\s+/g, " ").match(/BATEU \d+%|BATEU –/)?.[0], nbaInput ? `input=${await nbaInput.inputValue()}` : "");
await nbaArticle.getByRole("button", { name: /100% na janela L10/ }).click();
await page.waitForTimeout(400);
console.log("NBA 100% →", (await nbaArticle.innerText()).replace(/\s+/g, " ").match(/BATEU \d+%|BATEU –/)?.[0], `input=${await nbaInput.inputValue()}`);

const cdp = await page.context().newCDPSession(page);
const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
writeFileSync("shots/30-line-editor.png", Buffer.from(data, "base64"));
console.log("erros:", errors.length ? [...new Set(errors)] : "none");
await browser.close();
