import { chromium } from "playwright";
import { preview } from "vite-plus";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  for (const [width, height, deviceScaleFactor] of [
    [1080, 680, 2],
    [390, 844, 2],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor });
    p.on("pageerror", console.error);
    await p.addInitScript(() => {
      window.totals = [0, 0];
      for (const name of [
        "drawElements",
        "drawElementsInstanced",
        "drawArrays",
        "drawArraysInstanced",
      ]) {
        const old = WebGL2RenderingContext.prototype[name];
        WebGL2RenderingContext.prototype[name] = function (...args) {
          totals[0]++;
          totals[1] +=
            (args[name.startsWith("drawElements") ? 1 : 2] *
              (name.endsWith("Instanced") ? args.at(-1) : 1)) /
            3;
          return old.apply(this, args);
        };
      }
    });
    await p.goto(server.resolvedUrls.local[0]);
    await p.waitForFunction(() => window.totals[0] > 0);
    await p.waitForTimeout(700);
    const sample = () =>
      p.evaluate(async () => {
        const gl = document.querySelectorAll("canvas")[1].getContext("webgl2");
        const gpu = gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        );
        const frames = [];
        let last;
        const start = performance.now();
        window.totals = [0, 0];
        await new Promise((done) =>
          requestAnimationFrame(function frame(t) {
            if (last) frames.push(t - last);
            last = t;
            if (t - start < 2400) requestAnimationFrame(frame);
            else done();
          }),
        );
        return {
          gpu,
          size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          fps: Math.round((frames.length * 1000) / frames.reduce((a, b) => a + b)),
          p90: frames.sort((a, b) => a - b)[Math.floor(frames.length * 0.9)].toFixed(1),
          draws: totals.map((n) => Math.round(n / (frames.length + 1))),
        };
      });
    console.log(width, await sample());
    await p.close();
  }
} finally {
  await b.close();
  await server.close();
}
