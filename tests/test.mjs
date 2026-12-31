import { chromium } from "playwright";
import { createServer } from "vite-plus";
import fs from "node:fs";
import assert from "node:assert/strict";
fs.mkdirSync("artifacts", { recursive: true });
const server = await createServer({ mode: "game-test", server: { host: "127.0.0.1", port: 0 } });
await server.listen();
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  let desktopStages;
  for (const mobile of [false, true]) {
    const p = await b.newPage({
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1080, height: 680 },
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e));
    await p.addInitScript(() => {
      window.effectCount = 0;
      const create = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        window.effectCount++;
        return create.call(this);
      };
    });
    await p.goto(server.resolvedUrls.local[0]);
    await p.waitForFunction(() => window.gameTest?.state().ready);
    const state = () => p.evaluate(() => window.gameTest.state());
    const advance = (s) => p.evaluate((t) => window.gameTest.advance(t), s);
    const act = () => (mobile ? p.touchscreen.tap(180, 390) : p.keyboard.press("Space"));
    await advance(0.35);
    assert.equal((await state()).pack, 10);
    assert((await state()).zoom > 1.25 && (await state()).zoom < 1.55);
    assert.deepEqual((await state()).next, []);
    if (mobile) await p.screenshot({ path: "artifacts/mobile.png" });
    else await p.screenshot({ path: "artifacts/title.png" });
    const sound = p.getByRole("button", { name: "効果音" });
    const toggle = () => (mobile ? sound.tap() : sound.click());
    await toggle();
    assert.equal(await sound.getAttribute("aria-pressed"), "false");
    assert.equal((await state()).phase, "title");
    await p.reload();
    await p.waitForFunction(() => window.gameTest?.state().ready);
    assert.equal(await sound.getAttribute("aria-pressed"), "false");
    await act();
    assert.equal((await state()).phase, "play");
    await toggle();
    assert.equal((await state()).jump, -1);
    assert.equal(await sound.getAttribute("aria-pressed"), "true");
    await advance(0.5);
    const intro = await state();
    await advance(0.2);
    const play = await state();
    assert(intro.zoom > play.zoom);
    assert(intro.playerFraction > play.playerFraction);
    assert(Math.abs(play.lookahead - 635) < 1e-6);
    assert(play.zoom >= (mobile ? 0.94 : 1.28));
    assert.equal(play.next[0][0], "fuji");
    assert(play.playerFraction > 0.2 && play.playerFraction < 0.4);
    if (mobile) {
      for (const [width, height] of [
        [844, 390],
        [768, 1024],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForFunction((w) => gameTest.state().viewportWidth === w, width);
        await advance(0);
        const rotated = await state();
        assert(Math.abs(rotated.lookahead - play.lookahead) < 1e-6);
        assert.deepEqual(rotated.next, play.next);
        if (width === 844) assert(rotated.zoom > play.zoom);
      }
    }
    const gaps = [(await state()).gap];
    for (const [i, kind] of ["fuji", "hawk", "egg", "air"].entries()) {
      let o = (await state()).next[0];
      for (let tries = 0; !o && tries < 6; tries++) {
        await advance(0.2);
        o = (await state()).next[0];
      }
      assert.equal(o[0], kind);
      const lead = i % 2 === 0 ? 0.395 : Math.min(o[1], 0.395);
      assert(o[1] >= lead);
      await advance(o[1] - lead);
      if (i % 2 === 0) await act();
      await advance(lead);
      if (i === 0)
        await p.screenshot({ path: mobile ? "artifacts/mobile-jump.png" : "artifacts/jump.png" });
      if (mobile && i === 3) await p.screenshot({ path: "artifacts/air.png" });
      await advance(0.295);
      const snapshot = await state();
      gaps.push(snapshot.gap);
      assert.equal(snapshot.score, i + 1);
      const passed = snapshot.passed.find((o) => o.kind === kind);
      assert(passed.visible && passed.scale === 1 && passed.x > 0);
      if (i % 2 === 0) {
        const crossing = snapshot.pursuers.filter(([x]) => Math.abs(x - passed.x) < 65);
        assert(crossing.length > 0 && crossing.every(([, y]) => y > 100));
        if (i === 0 && !mobile) await p.screenshot({ path: "artifacts/chase.png" });
      }
      await advance(0.023);
      const moved = (await state()).passed.find((o) => o.kind === kind);
      assert(moved.visible && moved.scale === 1 && moved.x < passed.x);
    }
    if (mobile) {
      assert(Math.min(...gaps) > 105);
      assert(Math.max(...gaps) < 142);
    } else assert(Math.min(...gaps) > 125);
    assert(Math.max(...gaps) - Math.min(...gaps) > (mobile ? 7 : 12));
    assert.deepEqual((await state()).counts, { fuji: 1, hawk: 1, egg: 2 });
    await p.keyboard.press("Escape");
    assert((await state()).paused);
    await act();
    // Sample the first catch before the result animation has finished.
    for (let i = 0; i < 100 && (await state()).phase === "play"; i++) await advance(0.09);
    assert.equal((await state()).phase, "lost");
    for (let i = 0; i < 7; i++) {
      const { cameraLeft, zoom } = await state();
      assert.equal(cameraLeft, play.cameraLeft);
      assert.equal(zoom, play.zoom);
      await advance(0.08);
    }
    assert((await state()).gap < 30);
    assert.equal((await state()).phase, "lost");
    const { counts, score, best } = await state();
    assert.equal(best, score);
    assert.equal(await p.locator("#level").innerText(), String(1 + Math.floor(score / 10)));
    assert.equal(score, counts.fuji + counts.hawk + counts.egg);
    assert(score >= 5);
    await p.screenshot({ path: mobile ? "artifacts/result-mobile.png" : "artifacts/result.png" });
    assert((await state()).grounded);
    const still = await p.screenshot();
    await advance(3);
    assert(still.equals(await p.screenshot()));
    const link = p.getByRole("link", { name: "Xでシェア" });
    const url = new URL(await link.getAttribute("href"));
    assert(!url.searchParams.has("url"));
    assert(url.searchParams.get("text").endsWith("#syumai2027"));
    assert(
      url.searchParams
        .get("text")
        .includes(`🗻 ${counts.fuji}富士　🦅 ${counts.hawk}鷹　🍆 ${counts.egg}なすび`),
    );
    assert(
      url.searchParams
        .get("text")
        .includes(`🏆 合計${score}点　✨ レベル${1 + Math.floor(score / 10)}`),
    );
    await p.context().route("https://x.com/**", (r) => r.fulfill({ body: "mock" }));
    const popup = p.waitForEvent("popup", { timeout: 4000 });
    if (mobile) await link.tap();
    else await link.click();
    const opened = await popup;
    assert.equal(opened.url(), url.href);
    await opened.close();
    assert.equal((await state()).phase, "lost");
    assert(await link.isVisible());
    await p.mouse.click(140, 250);
    assert.equal((await state()).score, 0);
    assert.deepEqual((await state()).counts, { fuji: 0, hawk: 0, egg: 0 });
    assert(await link.isHidden());
    await advance(5);
    assert.deepEqual((await state()).counts, { fuji: 1, hawk: 0, egg: 0 });
    assert.equal((await state()).phase, "lost");
    await act();
    await advance(0.4);
    await advance((await state()).next[0][1] - 0.395);
    await act();
    await advance(0.93);
    if (!(await state()).next.length) await advance(0.8);
    await advance((await state()).next[0][1] - 0.395);
    await act();
    await advance(0.46);
    assert.equal((await state()).phase, "lost");
    assert(await p.evaluate(() => window.effectCount > 5));
    await toggle();
    const before = await p.evaluate(() => window.effectCount);
    const stages = await p.evaluate(() =>
      [0, 9, 10, 19, 20, 29, 30, 99, 100].map((n) => gameTest.runCourse(n)),
    );
    if (mobile) assert.deepEqual(stages, desktopStages);
    else desktopStages = stages;
    assert(stages[2].speed >= stages[0].speed * 1.3);
    assert(stages[2].air < 0.56);
    assert(stages[4].ground <= 0.59);
    for (const [i, run] of stages.entries()) {
      assert.equal(run.level, [1, 1, 2, 2, 3, 3, 4, 10, 11][i]);
      if (!i) continue;
      const last = stages[i - 1];
      if (run.level === last.level) assert.equal(run.speed, last.speed);
      else
        assert(
          run.speed > last.speed &&
            run.flight < last.flight &&
            run.ground < last.ground &&
            run.air < last.air,
        );
    }
    await p.evaluate(() => gameTest.runCourse(10));
    await advance(0.32);
    await p.screenshot({ path: mobile ? "artifacts/level-mobile.png" : "artifacts/level.png" });
    for (const run of await p.evaluate(() =>
      Array.from({ length: 12 }, (_, i) =>
        gameTest.runCourse(200, [0, -1, 1][i % 3], [30, 60, 120][Math.floor(i / 3) % 3]),
      ),
    )) {
      assert.equal(run.phase, "play");
      assert.equal(run.score, 200);
      assert(run.speed >= 600);
    }
    assert.equal(await p.evaluate(() => window.effectCount), before);
    assert.deepEqual(errors, []);
    console.log(mobile ? "Touch OK" : "Desktop OK");
    await p.close();
  }
} finally {
  await b.close();
  await server.close();
}
