// Each shape fills the same number of points, so the scene can morph between any two.
// Roles pick a colour: 0 neutral, 1 accent (blue), 2 signal (amber).

export type Shape = { pos: Float32Array; role: Float32Array };
type Sampler = (i: number, r: () => number) => [number, number, number, number];

export const SHAPE_NAMES = [
  "clusters", "waveform", "monitoring", "worknest", "forecast", "road", "helix", "sphere",
] as const;
export type ShapeName = (typeof SHAPE_NAMES)[number];

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());

/** A point on the surface of an axis-aligned box. */
function boxSurface(r: () => number, cx: number, cy: number, cz: number, w: number, h: number, d: number) {
  const areas = [w * h, w * h, h * d, h * d, w * d, w * d];
  let pick = r() * areas.reduce((a, b) => a + b), f = 0;
  while (pick > areas[f]) pick -= areas[f++];
  const u = r() - 0.5, v = r() - 0.5;
  const s = f % 2 ? 0.5 : -0.5;
  if (f < 2) return [cx + u * w, cy + v * h, cz + s * d];
  if (f < 4) return [cx + s * w, cy + v * h, cz + u * d];
  return [cx + u * w, cy + s * h, cz + v * d];
}

const samplers: Record<ShapeName, Sampler> = {
  // Raw data: five clusters, one for each area of work.
  clusters: (i, r) => {
    const c = [[-1.5, 0.8, -0.4], [1.3, 1.1, 0.5], [0.2, -0.2, 1.2], [-0.9, -1.2, 0.3], [1.5, -0.9, -0.8]][i % 5];
    const s = 0.42;
    const role = [1, 0, 1, 0, 2][i % 5];
    return [c[0] + gauss(r) * s, c[1] + gauss(r) * s, c[2] + gauss(r) * s, role];
  },
  // Speech as a 3D waveform ribbon; one flagged stretch turns amber.
  waveform: (_i, r) => {
    const x = (r() - 0.5) * 5.6, z = (r() - 0.5) * 0.9;
    const env = Math.exp(-((x + 1.2) ** 2) * 0.5) + 0.8 * Math.exp(-((x - 1.3) ** 2) * 0.9) + 0.15;
    const y = Math.sin(x * 9 + z * 3) * env * 0.9 * (r() * 0.25 + 0.75);
    const flagged = x > 0.6 && x < 2.0;
    return [x, y, z, flagged ? 2 : 1];
  },
  // Time split into productive, neutral and wasted, beside a screen.
  monitoring: (i, r) => {
    if (i % 4 === 0) {
      const [x, y, z] = [(r() - 0.5) * 2.4, (r() - 0.5) * 1.6, 0];
      return [x - 1.3, y + 0.5, z - 0.6, Math.abs(y) > 0.68 ? 1 : 0];
    }
    const bar = i % 3, h = [2.4, 1.3, 0.7][bar];
    const [x, y, z] = boxSurface(r, 0.55 + bar * 0.85, -1.2 + h / 2, 0.3 - bar * 0.25, 0.5, h, 0.5);
    return [x, y, z, [1, 0, 2][bar]];
  },
  // Two co-working locations as floor plans, with door devices and network links.
  worknest: (i, r) => {
    const site = i % 2 ? 1 : -1, cx = site * 1.45, size = 2.2, step = size / 4;
    if (i % 8 === 0) {
      const t = r(), a = Math.floor(r() * 5), b = Math.floor(r() * 5);
      const za = (a - 2) * step, zb = (b - 2) * step;
      return [-1.45 + t * 2.9, -0.5 + Math.sin(t * Math.PI) * (0.9 + a * 0.12), za + (zb - za) * t, 1];
    }
    if (i % 5 === 0) {
      const gx = Math.floor(r() * 5) - 2, gz = Math.floor(r() * 5) - 2;
      return [cx + gx * step + gauss(r) * 0.03, -0.5 + Math.abs(gauss(r)) * 0.08, gz * step + gauss(r) * 0.03, 2];
    }
    const along = (r() - 0.5) * size, line = (Math.floor(r() * 5) - 2) * step;
    const [x, z] = r() < 0.5 ? [cx + along, line] : [cx + line, along];
    return [x, -0.5 + gauss(r) * 0.01, z, 0];
  },
  // Electricity load across hours and days, as a surface.
  forecast: (_i, r) => {
    const hx = r(), dz = r();
    const x = (hx - 0.5) * 4.6, z = (dz - 0.5) * 3;
    const y = 0.75 * Math.sin(hx * Math.PI * 2 - 1.6) + 0.45 * Math.sin(hx * Math.PI * 4) + 0.35 * Math.cos(dz * 5) - 0.3;
    return [x, y, z, dz > 0.86 ? 2 : 1];
  },
  // A road, the counting line, and cars crossing it.
  road: (i, r) => {
    if (i % 3 === 0) {
      const car = Math.floor(r() * 5), lane = car % 2 ? 0.55 : -0.55;
      const [x, y, z] = boxSurface(r, -2 + car * 1.0, -0.45, lane, 0.6, 0.3, 0.38);
      return [x, y, z, car === 2 ? 2 : 1];
    }
    if (i % 11 === 0) return [0.03 * gauss(r), -0.55 + r() * 0.9, (r() - 0.5) * 2.2, 2];
    const x = (r() - 0.5) * 5.8, z = (r() - 0.5) * 2.2;
    const marking = Math.abs(z) < 0.04 && Math.floor((x + 3) * 2.5) % 2 === 0;
    return [x, -0.62, z, marking ? 1 : 0];
  },
  // Career as a timeline that spirals upwards.
  helix: (i, r) => {
    const t = r(), a = t * Math.PI * 6 + (i % 2) * Math.PI;
    const y = (t - 0.5) * 4;
    if (i % 9 === 0) return [Math.cos(a) * r() * 1.1, y, Math.sin(a) * r() * 1.1, 0];
    return [Math.cos(a) * 1.1 + gauss(r) * 0.04, y, Math.sin(a) * 1.1 + gauss(r) * 0.04, i % 2 ? 1 : 0];
  },
  // Calm sphere for the closing sections.
  sphere: (i, r) => {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 1.7;
    return [s * Math.cos(a) * R, u * R, s * Math.sin(a) * R, i % 13 === 0 ? 2 : u > 0.55 ? 1 : 0];
  },
};

export function buildShape(name: ShapeName, count: number): Shape {
  const r = rng(SHAPE_NAMES.indexOf(name) + 11);
  const pos = new Float32Array(count * 3), role = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [x, y, z, k] = samplers[name](i, r);
    pos.set([x, y, z], i * 3);
    role[i] = k;
  }
  return { pos, role };
}
