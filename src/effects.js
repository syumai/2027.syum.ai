// Short Web Audio effects are generated locally, after the first gesture.
const button = document.querySelector("#sound");
let enabled = true,
  context,
  output;
try {
  enabled = localStorage.syumai27Sound !== "off";
} catch {}
function reflect() {
  button.setAttribute("aria-pressed", String(enabled));
  button.querySelector("span").textContent = enabled ? "ON" : "OFF";
}
reflect();
export function unlock() {
  if (!enabled) return;
  try {
    if (!context) {
      context = new AudioContext();
      output = context.createGain();
      output.connect(context.destination);
    }
    if (context.state !== "running") context.resume().catch(() => {});
  } catch {}
}
function sweep(from, to, length, volume, delay = 0) {
  if (!output || !enabled) return;
  const start = context.currentTime + delay,
    end = start + length;
  const osc = context.createOscillator(),
    amp = context.createGain();
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, end);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(volume, start + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(amp).connect(output);
  osc.start(start);
  osc.stop(end);
}
export const sounds = {
  jump() {
    sweep(300, 960, 0.23, 0.103);
  },
  pass() {
    sweep(1070, 1460, 0.13, 0.064);
  },
  end() {
    sweep(420, 95, 0.39, 0.14);
  },
  level() {
    sweep(180, 74, 0.2, 0.16);
    sweep(390, 2080, 0.49, 0.14);
    for (let i = 0; i < 8; i++) {
      const f = 1230 + ((i * 733) % 1560);
      sweep(f, f * 1.035, 0.34, 0.038, i * 0.054);
    }
  },
};
button.addEventListener("click", () => {
  enabled = !enabled;
  reflect();
  try {
    localStorage.syumai27Sound = enabled ? "on" : "off";
  } catch {}
  unlock();
  if (output) output.gain.setTargetAtTime(enabled ? 1 : 0, context.currentTime, 0.005);
  if (enabled) sounds.pass();
  button.blur();
});
