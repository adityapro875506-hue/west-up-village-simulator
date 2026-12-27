// The sun and sky through one day, as plain numbers (no rendering imports).

// hour, sun colour, sun strength, zenith, horizon, ground bounce, fill, exposure, night
const KEYS = [
  [0, 0x8ea6d6, 0.45, 0x050a1c, 0x1b243a, 0x16130f, 0.5, 1.15, 1],
  [5, 0x8ea6d6, 0.45, 0x070d22, 0x222a40, 0x16130f, 0.5, 1.15, 1],
  [6.3, 0xff9a58, 0.7, 0x3d5a8e, 0xeca87c, 0x4a3b2c, 0.7, 1.08, 0.4],
  [7.6, 0xffca8c, 2.2, 0x5484bf, 0xe7d0b0, 0x7a6244, 0.95, 1.02, 0],
  [12, 0xfff1dc, 3.1, 0x4a82c4, 0xd3dcdd, 0x8d7250, 1.1, 0.98, 0],
  [15.5, 0xffe0b4, 2.9, 0x5a8cc6, 0xdbdac8, 0x8d7250, 1.05, 1.02, 0],
  [17.2, 0xffa552, 2.7, 0x4d70a8, 0xf0b674, 0x76563a, 0.85, 1.08, 0],
  [18.1, 0xff6c34, 0.55, 0x2c3762, 0xc9725a, 0x3a2c22, 0.65, 1.12, 0.55],
  [19.3, 0x8ea6d6, 0.45, 0x070d22, 0x222a40, 0x16130f, 0.5, 1.15, 1],
  [24, 0x8ea6d6, 0.45, 0x050a1c, 0x1b243a, 0x16130f, 0.5, 1.15, 1],
];

export const TIME_MODES = Object.freeze({ cycle: null, morning: 8, noon: 12.5, evening: 17.3, night: 21 });

export const wrapHour = (hour) => ((hour % 24) + 24) % 24;

function mixHex(a, b, t) {
  const channel = (shift) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift;
  return channel(16) | channel(8) | channel(0);
}

const normalize = ([x, y, z]) => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};

/** Direction towards the sun: rises in the east (+x), passes south (+z), sets west. */
export function sunDirection(hour) {
  const angle = ((wrapHour(hour) - 6) / 12) * Math.PI;
  const up = Math.sin(angle);
  return normalize([Math.cos(angle), up * 0.78, up * 0.5 + 0.18]);
}

const MOON = normalize([-0.35, 0.72, 0.45]);

export function daylightAt(hour) {
  const h = wrapHour(hour);
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i += 1;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = (h - a[0]) / (b[0] - a[0]);
  const number = (index) => a[index] + (b[index] - a[index]) * t;
  const color = (index) => mixHex(a[index], b[index], t);
  const sun = sunDirection(h);
  const byMoon = sun[1] <= 0.03;
  return {
    sun, // may be below the horizon
    light: byMoon ? MOON : sun, // direction that lights the scene
    byMoon,
    sunColor: color(1),
    sunIntensity: number(2),
    zenith: color(3),
    horizon: color(4),
    ground: color(5),
    fill: number(6),
    exposure: number(7),
    night: number(8),
  };
}
