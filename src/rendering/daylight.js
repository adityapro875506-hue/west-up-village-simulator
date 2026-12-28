// The sun and sky through one day, as plain numbers (no rendering imports).

// hour, sun colour, sun strength, zenith, horizon, ground bounce, fill, exposure, night
const KEYS = [
  [0, 0x8ea6d6, 0.8, 0x071030, 0x25304e, 0x1f1b17, 0.95, 1.4, 1],
  [5, 0x8ea6d6, 0.8, 0x0a1430, 0x2c3654, 0x1f1b17, 0.95, 1.4, 1],
  [6.3, 0xff9a58, 1.3, 0x3d5a8e, 0xeca87c, 0x5c4a37, 1.1, 1.3, 0.4],
  [7.6, 0xffd29a, 2.7, 0x3f7fd0, 0xdcdccf, 0x8a7050, 1.15, 1.18, 0],
  [12, 0xfff0d4, 3.5, 0x1f66cc, 0xb4d8f6, 0x9a7e5a, 1.2, 1.1, 0],
  [15.5, 0xffe3b0, 3.4, 0x2a6cc8, 0xc0dbf0, 0x9a7e5a, 1.2, 1.16, 0],
  [17.2, 0xffa552, 3.1, 0x5e7eb4, 0xf0b674, 0x8f6c48, 1.15, 1.28, 0],
  [18.1, 0xff7c44, 1.5, 0x46558a, 0xd98a68, 0x5a4434, 1.1, 1.36, 0.55],
  [19.3, 0x8ea6d6, 0.8, 0x0a1430, 0x2c3654, 0x1f1b17, 0.95, 1.4, 1],
  [24, 0x8ea6d6, 0.8, 0x071030, 0x25304e, 0x1f1b17, 0.95, 1.4, 1],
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
