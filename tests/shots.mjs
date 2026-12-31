import { chromium } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite-plus";
const server = process.env.GAME_URL
  ? null
  : await preview({ preview: { host: "127.0.0.1", port: 0 } });
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 1080, height: 680 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto(process.env.GAME_URL || server.resolvedUrls.local[0]);
  await p.waitForFunction(() => document.querySelectorAll("canvas").length === 3);
  await p.waitForFunction(() => document.querySelectorAll("canvas")[2].width > 300);
  assert.equal(await p.evaluate(() => typeof window.gameTest), "undefined");
  await p.waitForTimeout(450);
  const frame = () => p.evaluate(() => document.querySelectorAll("canvas")[2].toDataURL().length);
  const title = await frame();
  await p.mouse.click(430, 240);
  await p.waitForTimeout(320);
  assert(title > (await frame()));
  await p.keyboard.press("Space");
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(500);
  assert.deepEqual(errors, []);
  console.log("Production game OK");
} finally {
  await b.close();
  await server?.close();
}
