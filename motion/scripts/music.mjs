// Partitura original de Cuadrevo. 120 bpm, 48 kHz estéreo, sin muestras externas.
import { writeFileSync } from 'node:fs';
const sr = 48000,
  tau = Math.PI * 2,
  sin = Math.sin;
let seed = 735;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 1073741824 - 1;
}
const chords = [
  [50, 57, 61, 64, 69],
  [45, 52, 59, 61, 64],
  [47, 54, 57, 62, 66],
  [43, 50, 57, 59, 62],
];
for (const [len, cuts] of [
  [70, [0, 5, 12, 15, 18, 21, 24, 27, 31, 34, 37, 40, 42, 46, 50, 53, 55, 60, 65, 68]],
  [30, [0, 2, 5, 7, 9, 11, 13, 15, 17, 19, 22, 24, 27, 29]],
  [15, [0, 1.5, 3, 4.5, 6, 8, 9.5, 11, 12.5, 14]],
  [5, [0, 1, 2.5]],
]) {
  const frames = sr * len,
    L = new Float32Array(frames),
    R = new Float32Array(frames);
  function add(t, d, g, fn, pan = 0) {
    const start = Math.round(t * sr),
      a = g * Math.sqrt(1 - pan),
      b = g * Math.sqrt(1 + pan);
    for (let i = 0; i < d * sr && i + start < frames; i++) {
      const x = fn(i / sr, i) * Math.min(1, (d - i / sr) * 160);
      if (i + start >= 0) {
        L[start + i] += x * a;
        R[start + i] += x * b;
      }
    }
  }
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  function bell(t, n, g, p) {
    const w = hz(n) * tau;
    add(
      t,
      1.4,
      g,
      (x) =>
        Math.min(1, x * 450) *
        Math.exp(-4 * x) *
        (sin(w * x + 0.6 * sin(w * 2 * x) * Math.exp(-14 * x)) +
          0.21 * sin(w * 2.005 * x) +
          0.06 * sin(w * 4.012 * x)),
      p,
    );
    add(t + 0.375, 0.88, g * 0.22, (x) => (1 - Math.exp(-60 * x)) * Math.exp(-6 * x) * sin(w * x), -p);
  }
  for (let bar = 0; bar < len / 2; bar++) {
    const t = bar * 2,
      c = chords[bar % 4];
    const energy = t > 1 && t < len - 3 && len > 5,
      brk = len === 70 && t >= 54 && t < 58;
    c.forEach((n, k) => {
      const w = tau * hz(n);
      add(
        t,
        2.92,
        0.038,
        (x) =>
          Math.min(1, x * 5.4) *
          Math.min(1, (2.92 - x) * 0.8) *
          (sin(w * 0.998 * x) + sin(w * 1.002 * x)) *
          (0.86 - 0.15 * Math.cos(4 * Math.PI * x)),
        (k - 2) * 0.29,
      );
    });
    if (t < len - 2) {
      for (const [i, k] of energy
        ? [
            [0, 2],
            [0.375, 4],
            [0.75, 3],
            [1.25, 1],
            [1.625, 2],
          ]
        : [
            [0, 1],
            [0.75, 3],
            [1.25, 4],
          ])
        bell(t + i, c[k] + (bar % 2 ? 12 : 0), 0.074 - (k % 2) * 0.012, (k - 2) * 0.31);
    }
    if (!energy || brk) continue;
    for (const s of [0, 0.75, 1, 1.5]) {
      const w = tau * hz(c[0] - 12 + (s === 0.75 ? 12 : 0));
      add(
        t + s + 0.06,
        s === 0.75 ? 0.16 : 0.41,
        0.205,
        (x) =>
          Math.min(1, x * 27) *
          Math.exp(-4 * x) *
          (sin(w * x) + 0.24 * sin(2 * w * x) + 0.09 * sin(3 * w * x)),
      );
    }
    for (let i = 0; i < 4; i++) {
      if (i !== 3 || bar % 4 !== 3)
        add(
          t + i * 0.5,
          0.5,
          0.47,
          (x) => sin(tau * (48 * x + 2.08 * (1 - Math.exp(-43 * x)))) * Math.exp(-10 * x),
        );
      if (i % 2) {
        let z = 0;
        add(t + i * 0.5, 0.2, 0.12, (x) => {
          z = z * 0.4 + rand() * 0.6;
          return Math.exp(-19 * x) * (z + 0.29 * sin(1140 * x));
        });
      }
      let prev = 0;
      add(
        t + i * 0.5 + 0.25,
        0.14,
        0.044,
        (x) => {
          const b = rand(),
            h = b - prev;
          prev = b;
          return h * Math.exp(-39 * x);
        },
        i % 2 ? 0.31 : -0.32,
      );
    }
  }
  for (const [index, t] of cuts.entries()) {
    let a = 0,
      b = 0;
    if (t)
      add(
        t - 0.46,
        0.7,
        0.132,
        (x) => {
          a = 0.96 * a + 0.04 * rand();
          b = 0.84 * b + 0.16 * a;
          return (a - b) * Math.exp(-((x - 0.43) ** 2) / 0.028);
        },
        index % 2 ? -0.38 : 0.38,
      );
    add(t, 0.43, 0.17, (x) => sin(tau * (66 * x + 1.3 * (1 - Math.exp(-24 * x)))) * Math.exp(-7 * x));
    add(t + 0.024, 0.063, 0.094, (x) => sin(6500 * x) * Math.exp(-90 * x));
  }
  for (const [k, n] of [62, 69, 76, 73].entries())
    bell((len === 5 ? 0.2 : len - 2.2) + k * 0.18, n, 0.13, k * 0.23 - 0.35);
  const bytes = Buffer.alloc(44 + 4 * frames);
  bytes.write('RIFF');
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(sr, 24);
  bytes.writeUInt32LE(sr * 4, 28);
  bytes.writeUInt16LE(4, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) {
    const fade = Math.min(1, i / 650, ((frames - i) / sr) * 1.3);
    bytes.writeInt16LE(Math.round(30300 * fade * Math.tanh(L[i] * 1.64)), 44 + i * 4);
    bytes.writeInt16LE(Math.round(30300 * fade * Math.tanh(R[i] * 1.64)), 46 + i * 4);
  }
  writeFileSync('public/score-' + len + '.wav', bytes);
}
