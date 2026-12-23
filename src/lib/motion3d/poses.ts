import { BOTTOM, DOWN, TOP, UP } from "../motion/rig";

/**
 * Boneco 3D (protótipo): poses por ângulos das articulações, desenho próprio do app.
 *
 * Mundo em metros, y para cima, chão em y = 0; o boneco olha para +z (a esquerda dele é +x).
 * Ombro/quadril: `e` = elevação (0 = pendurado, 90 = horizontal, 180 = para cima), `p` = plano
 * (0 = para o lado, 90 = para a frente, > 90 cruza à frente do corpo, < 0 vai para trás), `t` = giro do osso.
 * Cotovelo/joelho: flexão em graus. Coluna: [flexão (+ à frente), inclinação lateral (+ para a esquerda), giro (+ para a esquerda)].
 */
export type Vec3 = readonly [number, number, number];

export interface Arm3 { e: number; p: number; t?: number; el: number }
export interface Leg3 { e: number; p: number; t?: number; kn: number; ank?: number }

export interface Pose3 {
  root: Vec3;
  /** giro do corpo inteiro (graus, ordem XYZ) */
  rot?: Vec3;
  spine?: Vec3;
  head?: number;
  armL: Arm3;
  armR: Arm3;
  legL: Leg3;
  legR: Leg3;
}

export type Equip3 =
  /** `rx` = inclinação em torno de x (graus); `follow` = anda junto com essa parte do corpo (`pos` vira o deslocamento) */
  | { k: "box"; pos: Vec3; size: Vec3; tone?: "bench" | "metal" | "pad"; rx?: number; rz?: number; touch?: boolean | "toes"; follow?: "feet" | "calves" | "knees" | "hands" | "handN" | "handF" | "footN" }
  | { k: "dumbbell"; hand: "L" | "R" }
  | { k: "plate"; between: "hands" }
  | { k: "cable"; from: Vec3; hand: "L" | "R" | "C" }
  | { k: "kneePad"; side: "L" | "R" };

export interface Motion3 {
  poses: Pose3[];
  equip?: Equip3[];
  tempo?: number;
  /** ponto para onde a câmera olha */
  target?: Vec3;
  /** ângulo inicial da câmera em torno do corpo (graus; 0 = de frente, 90 = do lado esquerdo dele) */
  azimuth?: number;
  /** distância da câmera (m) */
  dist?: number;
  /** altura da câmera (graus acima do horizonte; padrão 18) */
  elev?: number;
}

export const DIM = { sho: 0.46, shoW: 0.19, hipW: 0.09, upper: 0.29, fore: 0.26, thigh: 0.44, shin: 0.43, neck: 0.52 } as const;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const v3 = (a: Vec3 | undefined, b: Vec3 | undefined, t: number): Vec3 | undefined =>
  !a && !b ? undefined : [lerp(a?.[0] ?? 0, b?.[0] ?? 0, t), lerp(a?.[1] ?? 0, b?.[1] ?? 0, t), lerp(a?.[2] ?? 0, b?.[2] ?? 0, t)];
const arm = (a: Arm3, b: Arm3, t: number): Arm3 => ({ e: lerp(a.e, b.e, t), p: lerp(a.p, b.p, t), t: lerp(a.t ?? 0, b.t ?? 0, t), el: lerp(a.el, b.el, t) });
const leg = (a: Leg3, b: Leg3, t: number): Leg3 => ({ e: lerp(a.e, b.e, t), p: lerp(a.p, b.p, t), t: lerp(a.t ?? 0, b.t ?? 0, t), kn: lerp(a.kn, b.kn, t), ank: lerp(a.ank ?? 0, b.ank ?? 0, t) });

export function lerpPose3(a: Pose3, b: Pose3, t: number): Pose3 {
  return {
    root: v3(a.root, b.root, t)!,
    rot: v3(a.rot, b.rot, t),
    spine: v3(a.spine, b.spine, t),
    head: lerp(a.head ?? 0, b.head ?? 0, t),
    armL: arm(a.armL, b.armL, t),
    armR: arm(a.armR, b.armR, t),
    legL: leg(a.legL, b.legL, t),
    legR: leg(a.legR, b.legR, t),
  };
}

const ease = (t: number) => t * t * (3 - 2 * t);

/** Mesmo ritmo do 2D: vai pelas poses (concêntrica), segura, volta mais devagar e segura. */
export function pose3At(poses: readonly Pose3[], sec: number, tempo = 1): Pose3 {
  const n = poses.length;
  if (n === 1) return poses[0];
  const up = (UP * tempo) / (n - 1);
  const down = (DOWN * tempo) / (n - 1);
  const total = up * (n - 1) + TOP * tempo + down * (n - 1) + BOTTOM * tempo;
  let t = ((sec % total) + total) % total;
  const through = (k: number, reverse: boolean) => {
    const g = ease(Math.min(1, Math.max(0, k))) * (n - 1);
    const i = Math.min(n - 2, Math.floor(g));
    const f = g - i;
    return reverse ? lerpPose3(poses[n - 1 - i], poses[n - 2 - i], f) : lerpPose3(poses[i], poses[i + 1], f);
  };
  if (t < up * (n - 1)) return through(t / (up * (n - 1)), false);
  t -= up * (n - 1);
  if (t < TOP * tempo) return poses[n - 1];
  t -= TOP * tempo;
  if (t < down * (n - 1)) return through(t / (down * (n - 1)), true);
  return poses[0];
}

// ---------- bases ----------
const STAND_Y = 0.94;
const straight: Leg3 = { e: 0, p: 90, kn: 0 };
const seatLeg: Leg3 = { e: 90, p: 90, kn: 90 };
const sym = (a: Arm3) => ({ armL: a, armR: a });
const symL = (l: Leg3) => ({ legL: l, legR: l });
const SEAT_Y = 0.52;
const bench = (z = -0.05): Equip3 => ({ k: "box", pos: [0, 0.22, z], size: [0.36, 0.44, 0.42], tone: "bench" });

// ---------- exercícios ----------
const TABLE3: Record<string, () => Motion3> = {
  "Seated Dumbbell Lateral Raise": () => {
    const base = { root: [0, SEAT_Y, 0] as Vec3, ...symL(seatLeg) };
    return {
      poses: [{ ...base, ...sym({ e: 10, p: 18, el: 12 }) }, { ...base, ...sym({ e: 88, p: 22, el: 16 }) }],
      equip: [bench(), { k: "dumbbell", hand: "L" }, { k: "dumbbell", hand: "R" }],
      target: [0, 0.95, 0],
    };
  },
  "Standing Dumbbell Lateral Raises": () => {
    const base = { root: [0, STAND_Y, 0] as Vec3, ...symL(straight) };
    return {
      poses: [{ ...base, ...sym({ e: 10, p: 18, el: 12 }) }, { ...base, ...sym({ e: 88, p: 22, el: 16 }) }],
      equip: [{ k: "dumbbell", hand: "L" }, { k: "dumbbell", hand: "R" }],
    };
  },
  "Crossed Cable Rear Delt Fly": () => {
    const base = { root: [0, STAND_Y - 0.02, 0] as Vec3, ...symL({ e: 4, p: 90, kn: 8 }) };
    return {
      poses: [{ ...base, ...sym({ e: 88, p: 118, el: 10 }) }, { ...base, ...sym({ e: 88, p: -8, el: 8 }) }],
      equip: [
        { k: "box", pos: [1.05, 0.95, 0.35], size: [0.08, 1.9, 0.08], tone: "metal" },
        { k: "box", pos: [-1.05, 0.95, 0.35], size: [0.08, 1.9, 0.08], tone: "metal" },
        // cruzado: a mão esquerda segura o cabo da torre da direita e vice-versa
        { k: "cable", from: [-1.0, 1.42, 0.35], hand: "L" },
        { k: "cable", from: [1.0, 1.42, 0.35], hand: "R" },
      ],
      target: [0, 1.15, 0],
      azimuth: -150,
    };
  },
  "Russian Twists": () => {
    const legs = { legL: { e: 132, p: 86, kn: 104 }, legR: { e: 132, p: 94, kn: 104 } };
    const mk = (tw: number): Pose3 => ({ root: [0, 0.12, 0], spine: [-38, 0, tw], head: 22, ...legs, ...sym({ e: 26, p: 104, el: 88 }) });
    return { poses: [mk(-42), mk(0), mk(42)], equip: [{ k: "plate", between: "hands" }], target: [0, 0.38, 0.12], tempo: 1.1, dist: 2.7, azimuth: 55 };
  },
  "Feet Raised Russian Twist": () => {
    // igual ao Russian Twists, com os pés fora do chão (equilíbrio no glúteo)
    const legs = { legL: { e: 118, p: 86, kn: 48 }, legR: { e: 118, p: 94, kn: 48 } };
    const mk = (tw: number): Pose3 => ({ root: [0, 0.12, 0], spine: [-42, 0, tw], head: 24, ...legs, ...sym({ e: 26, p: 104, el: 88 }) });
    return { poses: [mk(-40), mk(0), mk(40)], equip: [{ k: "plate", between: "hands" }], target: [0, 0.4, 0.12], tempo: 1.1, dist: 2.7, azimuth: 55 };
  },
  "Leg Abduction (Machine)": () => {
    const base = { root: [0, SEAT_Y, 0] as Vec3, spine: [-10, 0, 0] as Vec3, ...sym({ e: 16, p: 40, el: 50 }) };
    const legs = (open: number) => ({ legL: { e: 90, p: 90 - open, kn: 90 }, legR: { e: 90, p: 90 - open, kn: 90 } });
    return {
      poses: [{ ...base, ...legs(0) }, { ...base, ...legs(34) }],
      equip: [bench(-0.04), { k: "box", pos: [0, 0.82, -0.27], size: [0.4, 0.62, 0.08], tone: "bench" }, { k: "kneePad", side: "L" }, { k: "kneePad", side: "R" }],
      target: [0, 0.6, 0.15],
      azimuth: 25,
    };
  },
  "90/90 Hip Switch": () => {
    const sit = { root: [0, 0.12, 0] as Vec3, spine: [4, 0, 0] as Vec3, ...sym({ e: 28, p: -50, el: 0 }) };
    // joelhos à direita: perna direita na frente (giro externo: canela cruzando à frente), esquerda de lado (canela para trás)
    const right: Pose3 = { ...sit, legR: { e: 90, p: 80, t: 90, kn: 90 }, legL: { e: 90, p: 10, kn: 90 } };
    const left: Pose3 = { ...sit, legL: { e: 90, p: 80, t: 90, kn: 90 }, legR: { e: 90, p: 10, kn: 90 } };
    const mid: Pose3 = { ...sit, legL: { e: 138, p: 70, kn: 110 }, legR: { e: 138, p: 70, kn: 110 } };
    return { poses: [right, mid, left], target: [0, 0.3, 0.15], tempo: 2.2, azimuth: 20 };
  },
};

// ---------- deitados (o 2D desses é visto de cima: no 3D o corpo deita de verdade) ----------
const fly = (incline: number): (() => Motion3) => () => {
  // rot x = -90: deitado de costas, cabeça para -z; no corpo, "frente" (plano 90) = para cima
  const lean = -90 + incline;
  const legs = symL({ e: 12 + incline, p: 90, kn: 92 + incline * 0.3 });
  const y = 0.56 + incline * 0.004;
  const base = { root: [0, y, 0.15] as Vec3, rot: [lean, 0, 0] as Vec3, head: -6, ...legs };
  const benchTop: Equip3[] = incline
    ? [
        { k: "box", pos: [0, 0.22, 0.12], size: [0.3, 0.44, 0.4], tone: "bench" },
        { k: "box", pos: [0, 0.58 + incline * 0.004, -0.12 - incline * 0.004], size: [0.3, 0.08, 0.7], tone: "bench" },
      ]
    : [{ k: "box", pos: [0, 0.24, -0.25], size: [0.3, 0.46, 1.2], tone: "bench" }];
  return {
    poses: [{ ...base, ...sym({ e: 98, p: -6, el: 28 }) }, { ...base, ...sym({ e: 90, p: 40, el: 22 }) }, { ...base, ...sym({ e: 90, p: 86, el: 14 }) }],
    equip: [...benchTop, { k: "dumbbell", hand: "L" }, { k: "dumbbell", hand: "R" }],
    target: [0, 0.75, -0.1],
    azimuth: -35,
  };
};
const MAT3: Equip3 = { k: "box", pos: [0, 0.006, -0.1], size: [0.7, 0.012, 1.9], tone: "pad" };
TABLE3["Flat Bench Dumbbell Fly"] = fly(0);
TABLE3["30° Incline Dumbbell Fly"] = fly(30);
TABLE3["45° Incline Dumbbell Fly"] = fly(45);
TABLE3["Butterfly Stretch"] = () => {
  // sentado no chão, solas dos pés juntas à frente, joelhos abertos; os joelhos descem devagar
  const mk = (knee: number): Pose3 => ({
    root: [0, 0.12, 0],
    spine: [8, 0, 0],
    head: 8,
    legR: { e: knee, p: 32, t: 140, kn: 128 },
    legL: { e: knee, p: 32, t: 140, kn: 128 },
    ...sym({ e: 30, p: 96, el: 22 }),
  });
  return { poses: [mk(80), mk(70)], target: [0, 0.32, 0.15], azimuth: 25, elev: 30, tempo: 1.4 };
};
TABLE3["Side Kick"] = () => {
  // deitado sobre o lado direito (rot z = 90), cabeça apoiada na mão de baixo; a perna de cima vai à frente e atrás
  const base = {
    root: [0.25, 0.16, 0] as Vec3,
    rot: [0, 0, 90] as Vec3,
    head: 0,
    armR: { e: 168, p: 0, el: 130 },
    armL: { e: 60, p: 90, el: 70 },
    legR: { e: 12, p: 90, kn: 4 },
  };
  return {
    poses: [{ ...base, legL: { e: 30, p: -90, kn: 2 } }, { ...base, legL: { e: 8, p: 90, kn: 2 } }, { ...base, legL: { e: 62, p: 90, kn: 4 } }],
    equip: [{ k: "box", pos: [0, 0.006, 0], size: [1.9, 0.012, 0.7], tone: "pad" }],
    target: [0, 0.25, 0],
    azimuth: 10,
    tempo: 0.9,
  };
};
TABLE3["Lying Glute Stretch (Figure Four)"] = () => {
  // de costas no chão; tornozelo esquerdo sobre o joelho direito; as mãos puxam a coxa direita para o peito
  const base = { root: [0, 0.12, 0.2] as Vec3, rot: [-90, 0, 0] as Vec3, head: -10 };
  const mk = (support: number, knee: number): Pose3 => ({
    ...base,
    legR: { e: support, p: 90, kn: knee },
    legL: { e: support + 4, p: 40, t: 120, kn: 100 },
    ...sym({ e: 24 + (support - 52) * 0.35, p: 92, el: 6 }),
  });
  return { poses: [mk(52, 104), mk(96, 88)], equip: [MAT3], target: [0, 0.3, 0.1], azimuth: 75, elev: 38, tempo: 1.8 };
};

TABLE3["Floor Slides"] = () => {
  // o Wall Slides deitado de costas no chão: braços em W encostados no chão deslizam até o Y
  const base = { root: [0, 0.12, 0.2] as Vec3, rot: [-90, 0, 0] as Vec3, head: 0, ...symL(straight) };
  const w: Pose3 = { ...base, ...sym({ e: 84, p: 0, t: 90, el: 96 }) };
  const y: Pose3 = { ...base, ...sym({ e: 140, p: 0, t: 90, el: 8 }) };
  return { poses: [w, y], equip: [MAT3], target: [0, 0.15, -0.2], azimuth: 0, elev: 62, dist: 2.6, tempo: 1.4 };
};

// ---------- Pilates (leva 2): giros, deitado de lado e inclinações, que o desenho de lado não mostra ----------
const SUPINE = { root: [0, 0.12, 0.2] as Vec3, rot: [-90, 0, 0] as Vec3 };
const SIDE_LYING = { root: [0.25, 0.2, 0] as Vec3, rot: [0, 0, 90] as Vec3, head: 0, armR: { e: 168, p: 0, el: 130 }, armL: { e: 30, p: 90, el: 40 } };
const MAT_SIDE: Equip3 = { k: "box", pos: [0, 0.006, 0], size: [1.9, 0.012, 0.7], tone: "pad" };
const MAT_SEAT: Equip3 = { k: "box", pos: [0, 0.006, 0.35], size: [0.7, 0.012, 1.6], tone: "pad" };
/** Reformer: estrutura, carrinho, caixa curta e barra dos pés (comprimento em z, barra em +z). */
const REFORMER3: Equip3[] = [
  { k: "box", pos: [0, 0.16, 0.1], size: [0.66, 0.1, 2.3], tone: "metal" },
  { k: "box", pos: [0, 0.27, -0.05], size: [0.56, 0.1, 0.8], tone: "pad" },
  { k: "box", pos: [0, 0.65, 1.1], size: [0.6, 0.04, 0.04], tone: "metal" },
  { k: "box", pos: [0, 0.45, 1.16], size: [0.04, 0.4, 0.04], tone: "metal" },
];
const SHORT_BOX: Equip3 = { k: "box", pos: [0, 0.43, -0.05], size: [0.46, 0.24, 0.36], tone: "bench" };

TABLE3["Spine Twist"] = () => {
  const mk = (tw: number): Pose3 => ({ root: [0, 0.12, 0], spine: [0, 0, tw], head: 0, ...symL({ e: 90, p: 90, kn: 0, ank: -10 }), ...sym({ e: 90, p: 0, el: 0 }) });
  return { poses: [mk(-55), mk(0), mk(55)], equip: [MAT_SEAT], target: [0, 0.4, 0.2], azimuth: 30, elev: 26, tempo: 1.3 };
};
TABLE3["Supine Spine Twist"] = () => {
  const mk = (side: number): Pose3 => ({
    ...SUPINE,
    ...sym({ e: 90, p: 0, el: 0 }),
    legL: { e: 88 - Math.abs(side) * 0.2, p: 90 - side, kn: 90 },
    legR: { e: 88 - Math.abs(side) * 0.2, p: 90 + side, kn: 90 },
  });
  return { poses: [mk(-50), mk(0), mk(50)], equip: [MAT3], target: [0, 0.25, 0], azimuth: 0, elev: 50, tempo: 1.6 };
};
TABLE3["Criss Cross"] = () => {
  const arms = sym({ e: 120, p: 20, el: 125 });
  const mk = (tw: number, bentL: boolean): Pose3 => ({
    ...SUPINE,
    spine: [34, 0, tw],
    head: 14,
    ...arms,
    legL: bentL ? { e: 110, p: 90, kn: 100 } : { e: 34, p: 90, kn: 0 },
    legR: bentL ? { e: 34, p: 90, kn: 0 } : { e: 110, p: 90, kn: 100 },
  });
  return { poses: [mk(32, true), mk(0, true), mk(-32, false)], equip: [MAT3], target: [0, 0.3, 0], azimuth: 60, elev: 34, tempo: 1.1 };
};
TABLE3["Corkscrew"] = () => {
  const mk = (side: number, e: number): Pose3 => ({ ...SUPINE, ...sym({ e: 6, p: 0, el: 0 }), legL: { e, p: 90 - side, kn: 0 }, legR: { e, p: 90 + side, kn: 0 } });
  return { poses: [mk(-28, 74), mk(0, 62), mk(28, 74), mk(0, 92)], equip: [MAT3], target: [0, 0.35, 0], azimuth: 20, elev: 30, tempo: 1.8 };
};
TABLE3["Hip Twist"] = () => {
  const mk = (side: number, e: number): Pose3 => ({ root: [0, 0.12, 0], spine: [-40, 0, 0], head: 20, ...sym({ e: 40, p: -60, el: 0 }), legL: { e, p: 90 - side, kn: 0 }, legR: { e, p: 90 + side, kn: 0 } });
  return { poses: [mk(-30, 110), mk(0, 92), mk(30, 110), mk(0, 124)], equip: [MAT_SEAT], target: [0, 0.4, 0.25], azimuth: 35, elev: 22, tempo: 1.8 };
};
TABLE3["Side Bend"] = () => {
  const sit: Pose3 = { root: [0.1, 0.16, 0], rot: [0, 0, 78], armR: { e: 60, p: 0, el: 30 }, armL: { e: 10, p: 0, el: 0 }, legR: { e: 4, p: 90, kn: 20 }, legL: { e: 10, p: 90, kn: 18 } };
  const up: Pose3 = { root: [0.1, 0.47, 0], rot: [0, 0, 64], armR: { e: 92, p: 0, el: 0 }, armL: { e: 172, p: 0, el: 0 }, legR: { e: 0, p: 90, kn: 0 }, legL: { e: 6, p: 90, kn: 0 } };
  return { poses: [sit, up], equip: [MAT_SIDE], target: [0, 0.35, 0], azimuth: 0, elev: 12, tempo: 1.5 };
};
TABLE3["Side Plank"] = () => {
  const p: Pose3 = { root: [0.1, 0.3, 0], rot: [0, 0, 76], armR: { e: 92, p: 0, t: 0, el: 90 }, armL: { e: 8, p: 0, el: 10 }, legR: { e: 0, p: 90, kn: 0 }, legL: { e: 2, p: 90, kn: 0 } };
  return { poses: [p, { ...p, root: [0.1, 0.31, 0] }], equip: [MAT_SIDE], target: [0, 0.3, 0], azimuth: 0, elev: 12, tempo: 2 };
};
TABLE3["Side Leg Lift"] = () => {
  const base = { ...SIDE_LYING, legR: { e: 0, p: 90, kn: 0 } };
  return { poses: [{ ...base, legL: { e: 2, p: 0, kn: 0 } }, { ...base, legL: { e: 40, p: 0, kn: 0 } }], equip: [MAT_SIDE], target: [0, 0.25, 0], azimuth: 10, elev: 14, tempo: 1.1 };
};
TABLE3["Inner Thigh Lift"] = () => {
  const base = { ...SIDE_LYING, legL: { e: 70, p: 112, kn: 76 } };
  return { poses: [{ ...base, legR: { e: 2, p: 90, kn: 0 } }, { ...base, legR: { e: 22, p: 176, kn: 0 } }], equip: [MAT_SIDE], target: [0, 0.25, 0], azimuth: 10, elev: 14, tempo: 1 };
};
TABLE3["Clamshell"] = () => {
  const base = { ...SIDE_LYING, legR: { e: 48, p: 90, kn: 90 } };
  return { poses: [{ ...base, legL: { e: 48, p: 90, kn: 90 } }, { ...base, legL: { e: 52, p: 50, t: 30, kn: 90 } }], equip: [MAT_SIDE], target: [0, 0.25, 0.1], azimuth: 25, elev: 30, tempo: 1.1 };
};
TABLE3["Kneeling Side Kick"] = () => {
  const base: Pose3 = { root: [0.12, 0.58, 0], rot: [0, 0, 38], armR: { e: 58, p: 0, el: 0 }, armL: { e: 150, p: 0, el: 120 }, legR: { e: 38, p: 180, kn: 92 }, legL: { e: 56, p: 0, kn: 0 } };
  return { poses: [{ ...base, legL: { e: 56, p: -40, kn: 0 } }, base, { ...base, legL: { e: 64, p: 50, kn: 0 } }], equip: [MAT_SIDE], target: [0, 0.5, 0], azimuth: 0, elev: 12, tempo: 1 };
};
TABLE3["Short Box Twist (Reformer)"] = () => {
  const mk = (tw: number, flex = 0): Pose3 => ({ root: [0, 0.65, -0.05], spine: [flex, 0, tw], ...symL({ e: 78, p: 90, kn: 62 }), ...sym({ e: 90, p: 0, el: 0 }) });
  return { poses: [mk(0), mk(50), mk(50, -26)], equip: [...REFORMER3, SHORT_BOX], target: [0, 0.75, 0.2], azimuth: 35, elev: 18, tempo: 1.4 };
};
TABLE3["Short Box Side Over (Reformer)"] = () => {
  // na caixa, de frente para a câmera: só a inclinação lateral (mãos atrás da cabeça)
  const mk = (bend: number): Pose3 => ({ root: [0, 0.65, -0.05], spine: [0, bend, 0], head: 0, ...sym({ e: 120, p: 20, el: 130 }), ...symL({ e: 78, p: 90, kn: 62 }) });
  return { poses: [mk(0), mk(-40)], equip: [...REFORMER3, SHORT_BOX], target: [0, 0.85, 0.2], azimuth: 0, elev: 12, tempo: 1.6 };
};

TABLE3["Side-Lying Leg Springs (Cadillac)"] = () => {
  // deitado de lado na mesa do Cadillac; a perna de cima desce contra a mola (que vem do alto)
  const base = { ...SIDE_LYING, root: [0.25, 0.78, 0] as Vec3, legR: { e: 0, p: 90, kn: 0 } };
  const post = (x: number, z: number): Equip3 => ({ k: "box", pos: [x, 1.05, z], size: [0.04, 2.1, 0.04], tone: "metal" });
  return {
    poses: [{ ...base, legL: { e: 40, p: 0, kn: 0 } }, { ...base, legL: { e: 2, p: 0, kn: 0 } }],
    equip: [{ k: "box", pos: [0, 0.29, 0], size: [2.0, 0.58, 0.7], tone: "bench" }, post(-1, -0.33), post(1, -0.33), post(-1, 0.33), post(1, 0.33)],
    target: [0, 0.85, 0],
    azimuth: 10,
    elev: 14,
    tempo: 1.2,
  };
};

// ---------- plano do Rafael (26/11): máquinas e movimentos que a conversão do 2D entortava ----------
const METAL = (pos: Vec3, size: Vec3, rx?: number): Equip3 => ({ k: "box", pos, size, tone: "metal", rx });
const PAD = (pos: Vec3, size: Vec3, rx?: number): Equip3 => ({ k: "box", pos, size, tone: "pad", rx });
const SEAT3 = (back = 0): Equip3[] => [
  { k: "box", pos: [0, 0.4, -0.05], size: [0.44, 0.08, 0.44], tone: "bench" },
  METAL([0, 0.18, -0.05], [0.12, 0.36, 0.12]),
  { k: "box", pos: [0, 0.78, -0.3 - back * 0.006], size: [0.44, 0.66, 0.07], tone: "bench", rx: -back },
];
const hangArm: Arm3 = { e: 8, p: 20, el: 10 };

TABLE3["Standing Shoulder External Rotation with Cable Row"] = () => {
  // cotovelo colado no corpo, antebraço gira para fora contra o cabo que vem do outro lado
  const mk = (t: number): Pose3 => ({ root: [0, STAND_Y, 0], ...symL({ e: 2, p: 90, kn: 4 }), armL: hangArm, armR: { e: 10, p: 90, t, el: 90 } });
  return {
    poses: [mk(-45), mk(55)],
    equip: [METAL([0.78, 0.95, 0.2], [0.08, 1.9, 0.08]), { k: "cable", from: [0.74, 1.02, 0.2], hand: "R" }],
    target: [0, 1.0, 0.1],
    azimuth: -15,
    elev: 50,
    tempo: 1.1,
  };
};
TABLE3["World's Greatest Stretch"] = () => {
  // afundo longo, as duas mãos no chão por dentro do pé da frente; depois gira o peito e leva o braço ao teto
  const base = { root: [0, 0.46, 0] as Vec3, legR: { e: 80, p: 90, kn: 82 }, legL: { e: 58, p: -90, kn: 6 } };
  const down: Pose3 = { ...base, spine: [75, 0, 0], head: 10, armL: { e: 75, p: 90, el: 0 }, armR: { e: 72, p: 96, el: 16 } };
  const open: Pose3 = { ...base, spine: [48, 0, -85], head: -20, armL: { e: 75, p: 90, el: 0 }, armR: { e: 92, p: 0, el: 0 } };
  return { poses: [down, open], equip: [MAT3], target: [0, 0.4, 0.1], azimuth: 40, elev: 22, tempo: 1.6 };
};
TABLE3["Seated Calf Raises"] = () => {
  // sentado, almofada sobre os joelhos; o calcanhar sobe e leva os joelhos junto
  const mk = (lift: number, ank: number): Pose3 => ({ root: [0, 0.53, 0], ...sym({ e: 22, p: 80, el: 60 }), ...symL({ e: 90 + lift, p: 90, kn: 90 + lift, ank }) });
  return {
    poses: [mk(-2, -22), mk(8, 28)],
    equip: [...SEAT3().slice(0, 2), { k: "box", pos: [0, 0, 0.02], size: [0.5, 0.16, 0.08], tone: "metal", rx: 90, follow: "feet", touch: "toes" }, { k: "box", pos: [0, 0.145, 0.02], size: [0.46, 0.08, 0.16], tone: "pad", follow: "knees" }],
    target: [0, 0.45, 0.2],
    azimuth: 70,
    elev: 14,
  };
};
const legPress3 = (o: { toe?: boolean; recline?: number }): (() => Motion3) => () => {
  const rc = o.recline ?? 25;
  const base = { root: [0, 0.5, -0.12] as Vec3, rot: [-rc, 0, 0] as Vec3, ...sym({ e: 20, p: 60, el: 40 }) };
  const poses: Pose3[] = o.toe
    ? [{ ...base, ...symL({ e: 84, p: 90, kn: 6, ank: -18 }) }, { ...base, ...symL({ e: 84, p: 90, kn: 6, ank: 26 }) }]
    : [{ ...base, ...symL({ e: 128, p: 90, kn: 108 }) }, { ...base, ...symL({ e: 86, p: 90, kn: 8 }) }];
  return {
    poses,
    equip: [
      ...SEAT3(rc),
      { k: "box", pos: [0, 0.01, 0.035], size: [0.5, 0.5, 0.04], tone: "metal", rx: -(rc - 6), follow: "feet", touch: true },
      METAL([0.32, 0.45, 0.75], [0.05, 0.05, 1.3]),
      METAL([-0.32, 0.45, 0.75], [0.05, 0.05, 1.3]),
    ],
    target: [0, 0.6, 0.35],
    azimuth: 70,
    elev: 16,
    tempo: o.toe ? 0.9 : 1.2,
  };
};
TABLE3["Seated Leg Press"] = legPress3({});
TABLE3["Toe Press on the Leg Press"] = legPress3({ toe: true });
TABLE3["Hammer Strength Horizontal Calf Extensions"] = legPress3({ toe: true, recline: 10 });
TABLE3["Seated Leg Curls"] = () => {
  // pernas esticadas à frente, coxa presa pela almofada; o rolo atrás do tornozelo desce até embaixo do banco
  const base = { root: [0, 0.48, -0.05] as Vec3, spine: [-6, 0, 0] as Vec3, ...sym({ e: 24, p: 50, el: 30 }) };
  return {
    poses: [{ ...base, ...symL({ e: 90, p: 90, kn: 2 }) }, { ...base, ...symL({ e: 90, p: 90, kn: 100 }) }],
    equip: [...SEAT3(10), { k: "box", pos: [0, 0.1, -0.17], size: [0.46, 0.07, 0.14], tone: "pad", follow: "knees" }, { k: "box", pos: [0, 0, 0], size: [0.42, 0.08, 0.08], tone: "pad", follow: "calves" }],
    target: [0, 0.5, 0.3],
    azimuth: 70,
    elev: 14,
  };
};
TABLE3["Back Extension"] = () => {
  // banco a 45°: quadril na almofada, pés presos atrás; o tronco desce dobrando no quadril e volta alinhado
  const base = { root: [0, 0.66, 0] as Vec3, rot: [45, 0, 0] as Vec3, ...symL({ e: 0, p: 90, kn: 0 }), ...sym({ e: 30, p: 110, el: 120 }) };
  return {
    poses: [{ ...base, spine: [0, 0, 0] }, { ...base, spine: [80, 0, 0] }],
    equip: [
      { k: "box", pos: [0, 0.47, 0.0], size: [0.46, 0.08, 0.3], tone: "bench", rx: -45 },
      PAD([0, 0.07, -0.66], [0.42, 0.08, 0.08]),
      METAL([0.24, 0.26, -0.33], [0.05, 0.05, 0.9], -45),
      METAL([-0.24, 0.26, -0.33], [0.05, 0.05, 0.9], -45),
      METAL([0.24, 0.2, 0.08], [0.05, 0.4, 0.05]),
      METAL([-0.24, 0.2, 0.08], [0.05, 0.4, 0.05]),
    ],
    target: [0, 0.6, 0],
    azimuth: 90,
    elev: 14,
  };
};
TABLE3["Single Arm Cable Row"] = () => {
  // sentado, pés no apoio; o braço direito puxa a pegada até a cintura, com um leve giro do tronco
  const base = { root: [0, 0.46, 0] as Vec3, ...symL({ e: 80, p: 90, kn: 40 }), armL: { e: 40, p: 80, el: 30 } };
  return {
    poses: [{ ...base, spine: [14, 0, 12], armR: { e: 82, p: 95, el: 4 } }, { ...base, spine: [-2, 0, -14], armR: { e: 32, p: -80, el: 105 } }],
    equip: [
      { k: "box", pos: [0, 0.19, -0.05], size: [0.34, 0.38, 0.5], tone: "bench" },
      METAL([0, 0.22, 0.82], [0.5, 0.36, 0.05], -20),
      METAL([0, 0.95, 1.12], [0.32, 1.9, 0.1]),
      { k: "cable", from: [-0.1, 0.42, 1.06], hand: "R" },
    ],
    target: [0, 0.6, 0.35],
    azimuth: 60,
    elev: 16,
  };
};
TABLE3["Single Leg Dumbbell Deadlift"] = () => {
  // apoio na perna esquerda; o corpo inteiro dobra no quadril enquanto a perna direita sobe atrás
  const mk = (h: number): Pose3 => ({
    root: [0, 0.92, 0],
    rot: [h, 0, 0],
    head: -h * 0.3,
    legL: { e: h, p: 90, kn: 10 },
    legR: { e: 4, p: 90, kn: 6 },
    armL: { e: h, p: 90, el: 4 },
    armR: { e: h, p: 90, el: 4 },
  });
  return { poses: [mk(0), mk(40), mk(80)], equip: [{ k: "dumbbell", hand: "R" }], target: [0, 0.75, 0], azimuth: 80, elev: 12, tempo: 1.3 };
};
TABLE3["Standing Leg Curls"] = () => {
  // em pé de frente para a máquina, apoio no peito; a perna direita dobra contra o rolo atrás do tornozelo
  const base = { root: [0, STAND_Y, 0] as Vec3, spine: [8, 0, 0] as Vec3, legL: { e: 2, p: 90, kn: 4 }, ...sym({ e: 40, p: 60, el: 80 }) };
  return {
    poses: [{ ...base, legR: { e: 4, p: 90, kn: 4 } }, { ...base, legR: { e: 8, p: 90, kn: 105 } }],
    equip: [
      METAL([0, 0.7, 0.4], [0.12, 1.4, 0.1]),
      PAD([0, 1.22, 0.3], [0.28, 0.3, 0.08]),
      PAD([-0.09, 0.5, 0.2], [0.18, 0.12, 0.08]),
      { k: "box", pos: [0, 0.08, -0.1], size: [0.16, 0.08, 0.08], tone: "pad", follow: "footN" },
    ],
    target: [0, 0.8, 0],
    azimuth: 80,
    elev: 12,
  };
};
TABLE3["Machine Rear Delt Seated Fly"] = () => {
  // peito na almofada, braços à frente nos pegadores; abre para trás na altura dos ombros
  const base = { root: [0, 0.48, -0.05] as Vec3, ...symL({ e: 90, p: 90, kn: 90 }) };
  return {
    poses: [{ ...base, ...sym({ e: 88, p: 96, el: 10 }) }, { ...base, ...sym({ e: 88, p: -6, el: 10 }) }],
    equip: [
      ...SEAT3().slice(0, 2),
      PAD([0, 0.8, 0.2], [0.28, 0.3, 0.08]),
      METAL([0, 0.8, 0.42], [0.12, 1.6, 0.12]),
      { k: "box", pos: [0, 0, 0], size: [0.03, 0.18, 0.03], tone: "metal", follow: "handN" },
      { k: "box", pos: [0, 0, 0], size: [0.03, 0.18, 0.03], tone: "metal", follow: "handF" },
    ],
    target: [0, 0.9, 0],
    azimuth: 150,
    elev: 18,
  };
};

TABLE3["Wide Grip Lat Pulldown"] = () => {
  // sentado com as coxas presas, pegada aberta: a barra desce até a parte de cima do peito, cotovelos para baixo e para trás
  const base = { root: [0, 0.52, -0.02] as Vec3, ...symL({ e: 88, p: 90, kn: 92 }) };
  const top: Pose3 = { ...base, spine: [0, 0, 0], head: 0, ...sym({ e: 158, p: 6, el: 8 }) };
  // meio do caminho: a barra passa à frente do rosto (sem ele, a interpolação atravessa a cabeça)
  const mid: Pose3 = { ...base, spine: [-10, 0, 0], head: 0, ...sym({ e: 112, p: 22, t: 45, el: 62 }) };
  const bottom: Pose3 = { ...base, spine: [-16, 0, 0], head: -2, ...sym({ e: 36, p: 36, t: 85, el: 105 }) };
  return {
    poses: [top, mid, bottom],
    equip: [
      { k: "box", pos: [0, 0.42, -0.02], size: [0.42, 0.08, 0.4], tone: "bench" },
      METAL([0, 0.2, -0.02], [0.1, 0.4, 0.1]),
      PAD([0, 0.66, 0.3], [0.44, 0.09, 0.1]),
      METAL([0, 1.15, -0.42], [0.14, 2.3, 0.12]),
      METAL([0, 2.28, -0.12], [0.1, 0.08, 0.7]),
      { k: "box", pos: [0, 0.5, -0.56], size: [0.3, 0.42, 0.14], tone: "metal" },
      { k: "box", pos: [0, 0, 0], size: [1.15, 0.03, 0.03], tone: "metal", follow: "hands" },
      { k: "cable", from: [0, 2.22, 0.18], hand: "C" },
    ],
    target: [0, 1.1, 0],
    azimuth: 30,
    elev: 10,
    dist: 4.1,
    tempo: 1.1,
  };
};

TABLE3["Lever Seated Row Machine"] = () => {
  // sentado, peito na almofada; pegadores à frente na altura do peito, puxa levando os cotovelos para trás rente ao corpo
  const base = { root: [0, 0.5, -0.05] as Vec3, ...symL({ e: 90, p: 90, kn: 90 }) };
  return {
    poses: [{ ...base, spine: [6, 0, 0], ...sym({ e: 80, p: 88, t: 0, el: 6 }) }, { ...base, spine: [-4, 0, 0], ...sym({ e: 34, p: -40, t: 0, el: 112 }) }],
    equip: [
      ...SEAT3().slice(0, 2),
      PAD([0, 0.86, 0.1], [0.26, 0.34, 0.08]),
      METAL([0, 0.43, 0.27], [0.08, 0.86, 0.08]),
      METAL([0, 0.75, 0.95], [0.12, 1.5, 0.1]),
      { k: "box", pos: [0, 0, 0], size: [0.03, 0.15, 0.03], tone: "metal", follow: "handN" },
      { k: "box", pos: [0, 0, 0], size: [0.03, 0.15, 0.03], tone: "metal", follow: "handF" },
    ],
    target: [0, 0.85, 0.2],
    azimuth: 70,
    elev: 14,
    tempo: 1.1,
  };
};
TABLE3["Machine Bicep Curl"] = () => {
  // sentado, braços apoiados na almofada inclinada à frente; só o cotovelo dobra, levando a barra até perto dos ombros
  const base = { root: [0, 0.5, -0.08] as Vec3, spine: [14, 0, 0] as Vec3, ...symL({ e: 90, p: 90, kn: 90 }) };
  return {
    poses: [{ ...base, ...sym({ e: 70, p: 84, t: -70, el: 12 }) }, { ...base, ...sym({ e: 70, p: 84, t: -70, el: 125 }) }],
    equip: [
      ...SEAT3().slice(0, 2),
      PAD([0, 0.845, 0.26], [0.4, 0.05, 0.24], 20),
      METAL([0, 0.4, 0.26], [0.08, 0.8, 0.08]),
      { k: "box", pos: [0, 0, 0], size: [0.42, 0.03, 0.03], tone: "metal", follow: "hands" },
    ],
    target: [0, 0.85, 0.2],
    azimuth: 85,
    elev: 16,
    tempo: 1.1,
  };
};
TABLE3["Single Arm Incline Lateral Raise"] = () => {
  // deitado de lado num banco inclinado: o braço de cima sobe o halter para o lado até a linha do ombro
  const base = { root: [0, 0.82, 0] as Vec3, rot: [0, 0, -40] as Vec3, legL: { e: 6, p: 90, kn: 8 }, legR: { e: 4, p: -90, kn: 6 }, armL: { e: 85, p: 90, el: 100 } };
  return {
    poses: [{ ...base, armR: { e: 12, p: 30, el: 8 } }, { ...base, armR: { e: 92, p: 4, el: 10 } }],
    equip: [
      { k: "box", pos: [0.41, 0.99, -0.02], size: [0.07, 0.8, 0.3], tone: "bench", rz: -40 },
      METAL([0.55, 0.38, -0.02], [0.06, 0.76, 0.06]),
      { k: "dumbbell", hand: "R" },
    ],
    target: [0, 1.0, 0],
    azimuth: 0,
    elev: 12,
    tempo: 1.2,
  };
};

// mesma máquina; a pegada paralela aberta fica igual na figura
TABLE3["Wide Grip Pulldown with Parallel Grip"] = TABLE3["Wide Grip Lat Pulldown"];

export const HAS_3D = new Set(Object.keys(TABLE3));
export const has3D = (name: string) => HAS_3D.has(name);
export function motion3For(name: string): Motion3 | null {
  return TABLE3[name]?.() ?? null;
}
