// Deterministic tower layout. The system, in one paragraph:
// a wide plinth ring, then FLOORS storeys. Each storey's outer radius is a
// gentle taper times low-frequency 1D noise (so the profile swells and pinches
// smoothly rather than jittering), and each storey is rotated by a steady
// twist plus a noise term. A storey is a floor slab tiled in concentric bands
// around a hollow core, a ring of core columns, a facade of vertical fins with
// a rhythmic gap pattern, and on noise-selected storeys a cantilever that
// breaks the silhouette. Same seed, same tower, every reload.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { UNITS } from './unitGeometry';

export interface UnitBatch {
  count: number;
  matrices: Float32Array; // 16 per instance: the assembled (final) transform
  order: Float32Array; // 0..1 arrival start, see structure.ts uAssembly
  seed: Float32Array; // 0..1 stable random
  lift: Float32Array; // 0 = extrude from base, 1 = drop in from above
}

/** The CORTEX interior: nodes inside the storeys, each joined to its nearest neighbours. */
export interface LatticeData {
  nodeCount: number;
  nodes: Float32Array; // xyz per node
  nodeSeed: Float32Array;
  edgeCount: number;
  edgeStart: Float32Array; // xyz per edge
  edgeEnd: Float32Array; // xyz per edge
  edgeSeed: Float32Array; // 0..1: reveal stagger + packet phase
}

export interface Layout {
  plates: UnitBatch;
  columns: UnitBatch;
  lattice: LatticeData;
  /** World y of the top of the last floor. */
  top: number;
  /** Outer radius of the last floor. */
  topRadius: number;
}

export interface LayoutOptions {
  seed: number;
  /** 1 = full detail; mobile uses ~0.6 for ~40% of the instance count. */
  density: number;
}

export const FLOORS = 14;
const STOREY = 1.5; // floor-to-floor height
const PLINTH = 0.6; // plinth thickness
const CORE = 1.5; // hollow core radius
const BASE_RADIUS = 5.4;

// mulberry32: tiny, fast, good-enough PRNG with a 32-bit state.
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1D value noise over a seeded lattice, smoothstep-interpolated. Range 0..1.
function noise1D(random: () => number): (x: number) => number {
  const table = Array.from({ length: 64 }, random);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    const a = table[((i % 64) + 64) % 64]!;
    const b = table[(((i + 1) % 64) + 64) % 64]!;
    return a + (b - a) * u;
  };
}

function createBatch() {
  const matrices: number[] = [];
  const order: number[] = [];
  const seed: number[] = [];
  const lift: number[] = [];
  return {
    push(matrix: Matrix4, o: number, s: number, l: number) {
      matrices.push(...matrix.elements);
      order.push(o);
      seed.push(s);
      lift.push(l);
    },
    build(): UnitBatch {
      return {
        count: order.length,
        matrices: new Float32Array(matrices),
        order: new Float32Array(order),
        seed: new Float32Array(seed),
        lift: new Float32Array(lift),
      };
    },
  };
}

const Y_AXIS = new Vector3(0, 1, 0);
const X_AXIS = new Vector3(1, 0, 0);

export function generateLayout({ seed, density }: LayoutOptions): Layout {
  const random = rng(seed);
  const noise = noise1D(random);
  const plates = createBatch();
  const columns = createBatch();

  const plate = UNITS.plate.size;
  const m = new Matrix4();
  const q = new Quaternion();
  const qTilt = new Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2); // plate -> vertical fin
  const pos = new Vector3();
  const scl = new Vector3();

  // A plate whose local z points radially outward at angle theta. Rotating
  // about y by (pi/2 - theta) sends local +z to (cos theta, 0, sin theta).
  const radialQuat = (theta: number, out: Quaternion) => out.setFromAxisAngle(Y_AXIS, Math.PI / 2 - theta);

  // Tiles an annulus [inner, outer] with flat plates, `bands` rings deep.
  // Segment count per band follows its circumference so plates keep roughly
  // their native length (consistent bevels) at every radius.
  const slab = (
    y: number,
    inner: number,
    outer: number,
    bands: number,
    twist: number,
    thickness: number,
    orderOf: (radius: number, angleFrac: number) => number,
    liftValue: number,
  ) => {
    for (let b = 0; b < bands; b++) {
      const ri = inner + ((outer - inner) * b) / bands;
      const ro = inner + ((outer - inner) * (b + 1)) / bands;
      const rm = (ri + ro) / 2;
      const segments = Math.max(6, Math.round((2 * Math.PI * rm) / (plate[0] / density)));
      for (let s = 0; s < segments; s++) {
        const theta = twist + ((s + 0.5) / segments) * Math.PI * 2;
        const along = ((2 * Math.PI * rm) / segments) * 0.94; // 6% gap: the seams read
        pos.set(Math.cos(theta) * rm, y, Math.sin(theta) * rm);
        scl.set(along / plate[0], thickness / plate[1], ((ro - ri) * 0.92) / plate[2]);
        m.compose(pos, radialQuat(theta, q), scl);
        plates.push(m, orderOf(rm, s / segments), random(), liftValue);
      }
    }
  };

  // PLINTH: extrudes up from the ground, rippling outward from the centre.
  const plinthRadius = BASE_RADIUS * 1.3;
  slab(PLINTH / 2, CORE * 0.6, plinthRadius, 3, 0, PLINTH, (r) => 0.1 * (r / plinthRadius) + random() * 0.03, 0);

  let top = PLINTH;
  let topRadius = BASE_RADIUS;
  const nodes: Vector3[] = [];
  // Separate stream so lattice draws never shift the tower's random sequence.
  const latticeRandom = rng(seed ^ 0x9e3779b9);
  for (let f = 1; f <= FLOORS; f++) {
    const k = (f - 1) / (FLOORS - 1); // 0 at the first storey, 1 at the last
    const y = PLINTH + (f - 1) * STOREY;
    const radius = BASE_RADIUS * (1 - 0.22 * k) * (1 + 0.36 * (noise(f * 0.33) - 0.5));
    const twist = f * 0.09 + (noise(f * 0.5 + 17) - 0.5) * 0.3;
    // Storeys arrive in sequence across 0.2..0.86 of uAssembly; within a
    // storey: columns, then slab sweeping around, then the facade.
    const base = 0.2 + k * 0.66;

    // Core columns, extruding upward: the core rises ahead of each floor.
    const columnCount = Math.max(3, Math.round(6 * density));
    for (let c = 0; c < columnCount; c++) {
      const theta = twist + (c / columnCount) * Math.PI * 2;
      pos.set(Math.cos(theta) * (CORE - 0.25), y + 0.2 + UNITS.column.size[1] / 2, Math.sin(theta) * (CORE - 0.25));
      m.compose(pos, radialQuat(theta, q), scl.set(1, 1, 1));
      columns.push(m, base + random() * 0.01, random(), 0);
    }

    // Floor slab, dropping in. Mobile gets one band: the bulk of the ~60% cut.
    slab(y + 0.1, CORE, radius, density >= 1 ? 3 : 1, twist, plate[1], (_, angle) => base + 0.012 + angle * 0.015 + random() * 0.01, 1);

    // Facade fins: vertical plates at the rim. Every third bay is left open
    // (offset per storey, so openings spiral up) to show the interior.
    const bays = Math.max(6, Math.round((2 * Math.PI * radius) / (2.2 / density)));
    for (let s = 0; s < bays; s++) {
      if ((s + f) % 3 === 0) continue;
      const theta = twist + ((s + 0.5) / bays) * Math.PI * 2;
      const along = ((2 * Math.PI * radius) / bays) * 0.9;
      pos.set(Math.cos(theta) * (radius + 0.12), y + 0.2 + 0.65, Math.sin(theta) * (radius + 0.12));
      radialQuat(theta, q).multiply(qTilt);
      // After the tilt: local x = tangential, local y = radial thickness, local z = vertical.
      scl.set(along / plate[0], 1, 1.3 / plate[2]);
      m.compose(pos, q, scl);
      plates.push(m, base + 0.03 + random() * 0.02, random(), 1);
    }

    // Cantilever on storeys where a separate noise channel peaks.
    if (f > 2 && noise(f * 0.7 + 40) > 0.6) {
      const start = random() * Math.PI * 2;
      const reach = 1.4 + random() * 1.2;
      const span = 3;
      for (let s = 0; s < span; s++) {
        const theta = start + (s / span) * 0.9;
        const rm = radius + reach / 2;
        pos.set(Math.cos(theta) * rm, y + 0.1, Math.sin(theta) * rm);
        scl.set(((0.9 / span) * rm * 0.94) / plate[0], 1, (reach * 0.95) / plate[2]);
        m.compose(pos, radialQuat(theta, q), scl);
        plates.push(m, base + 0.025 + random() * 0.01, random(), 1);
      }
    }

    // Lattice nodes float in the storey's volume, inside the slab radius, so
    // they sit exactly where the shell was before it blew out.
    const nodeCount = Math.round(10 * density);
    for (let i = 0; i < nodeCount; i++) {
      const theta = latticeRandom() * Math.PI * 2;
      const r = CORE * 0.3 + latticeRandom() * (radius * 0.78 - CORE * 0.3);
      nodes.push(new Vector3(Math.cos(theta) * r, y + 0.4 + latticeRandom() * 0.9, Math.sin(theta) * r));
    }

    top = y + STOREY;
    topRadius = radius;
  }

  return { plates: plates.build(), columns: columns.build(), lattice: connect(nodes, latticeRandom), top, topRadius };
}

const NEIGHBOURS = 2;
const MAX_REACH = 3.4; // world units; longer links would read as random scribbles

/**
 * Joins every node to its NEIGHBOURS nearest nodes within MAX_REACH,
 * deduplicating pairs. O(n^2) over ~140 nodes, once, at load.
 */
function connect(nodes: Vector3[], random: () => number): LatticeData {
  const seen = new Set<string>();
  const start: number[] = [];
  const end: number[] = [];
  const edgeSeed: number[] = [];
  nodes.forEach((a, i) => {
    const nearest = nodes
      .map((b, j) => ({ j, d: a.distanceTo(b) }))
      .filter(({ j, d }) => j !== i && d < MAX_REACH)
      .sort((x, y) => x.d - y.d)
      .slice(0, NEIGHBOURS);
    for (const { j } of nearest) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const b = nodes[j]!;
      start.push(a.x, a.y, a.z);
      end.push(b.x, b.y, b.z);
      edgeSeed.push(random());
    }
  });
  return {
    nodeCount: nodes.length,
    nodes: new Float32Array(nodes.flatMap((n) => [n.x, n.y, n.z])),
    nodeSeed: new Float32Array(nodes.map(() => random())),
    edgeCount: edgeSeed.length,
    edgeStart: new Float32Array(start),
    edgeEnd: new Float32Array(end),
    edgeSeed: new Float32Array(edgeSeed),
  };
}
