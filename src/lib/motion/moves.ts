/**
 * Famílias de movimento (desenho próprio). Cada função monta as poses-chave + cenário + equipamento.
 * Medidas em cm; chão y = 0; banco com 46 cm; de lado o boneco olha para a direita.
 */
import type { Motion, Prop, Shape } from "./draw";
import { add, dir, lerpPose, mix, mul, solve, type Limb, type Pose, type V, type View } from "./rig";

export type Eq = "barbell" | "dumbbell" | "smith" | "machine" | "cable" | "body" | "plate" | "tbar";

const A = (u: number, f: number, fs?: [number, number]): Limb => ({ a: [u, f], fs });
const R = (u: number, f: number): Limb => ({ r: [u, f] });
const T = (p: V, bend?: 1 | -1, fs?: [number, number]): Limb => ({ to: p, bend, fs });
const ANK = 8;
const HANG = A(-90, -90);
const sk = (p: Pose, v: View = "side") => solve(p, v);
const at = (p: Pose, f: (s: ReturnType<typeof solve>) => V, v: View = "side") => f(sk(p, v));

// ---------- cenário ----------
const pad = (a: V, b: V, w = 9): Shape => ({ k: "line", a, b, w, tone: "bench" });
const post = (a: V, b: V, w = 4): Shape => ({ k: "line", a, b, w, tone: "metal" });
const flatBench = (x0: number, x1: number, h = 46): Shape[] => [post([x0 + 10, 0], [x0 + 10, h - 6]), post([x1 - 10, 0], [x1 - 10, h - 6]), pad([x0, h - 4.5], [x1, h - 4.5])];
const tower = (x: number, top = 214): Shape[] => [post([x, 0], [x, top], 6), post([x - 14, 1.5], [x + 14, 1.5], 3)];
const rails = (x: number): Shape[] => [post([x - 6, 0], [x - 6, 222], 3), post([x - 6, 222], [x + 6, 222], 3)];
const seatSide = (hip: V, x0 = -18, x1 = 30): Shape[] => [post([hip[0] + 6, 0], [hip[0] + 6, hip[1] - 16]), pad([hip[0] + x0, hip[1] - 13.5], [hip[0] + x1, hip[1] - 13.5])];
/** encosto ao longo das costas (lado posterior do tronco) */
function backPad(p: Pose, t0 = -6, t1 = 60): Shape[] {
  const s = sk(p);
  const a = add(add(s.pelvis, mul(s.d, t0)), mul(s.n, -14.5));
  const b = add(add(s.pelvis, mul(s.d, t1)), mul(s.n, -14.5));
  const low = a[1] < b[1] ? a : b;
  return [post([low[0], 0], [low[0], low[1]]), pad(a, b)];
}
/** apoio de peito (lado anterior do tronco) */
function chestPad(p: Pose, t0 = -4, t1 = 52): Shape[] {
  const s = sk(p);
  const a = add(add(s.pelvis, mul(s.d, t0)), mul(s.n, 16));
  const b = add(add(s.pelvis, mul(s.d, t1)), mul(s.n, 16));
  return [post([a[0], 0], [a[0], a[1]]), pad(a, b)];
}

// ---------- bases ----------
const stand = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 95], torso: 90, armN: HANG, armF: HANG, legN: T([0, ANK]), legF: T([0, ANK]), ...o });
const seat = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 53], torso: 90, armN: HANG, armF: HANG, legN: T([42, ANK]), legF: T([42, ANK]), ...o });
const lie = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 56], torso: 180, armN: HANG, armF: HANG, legN: T([42, ANK]), legF: T([42, ANK]), ...o });
const fstand = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 94], torso: 90, armN: A(-94, -92), armF: A(-86, -88), legN: T([-12, ANK]), legF: T([12, ANK]), ...o });
const fseat = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 53], torso: 90, armN: A(-94, -92), armF: A(-86, -88), legN: A(-97, -91, [0.12, 1]), legF: A(-83, -89, [0.12, 1]), ...o });
const fseatScene: Shape[] = [pad([-24, 39], [24, 39], 7), post([0, 0], [0, 36], 5)];

/** quadril a partir do ombro (útil quando o ombro/mão é a referência) */
const hipFrom = (shoulder: V, torso: number): V => add(shoulder, mul(dir(torso), -46));

function eqProps(eq: Eq, two = true): Prop[] {
  if (eq === "barbell" || eq === "smith" || eq === "tbar") return [{ k: "barbell", at: "hands" }];
  if (eq === "dumbbell") return two ? [{ k: "dumbbell", at: "handN" }, { k: "dumbbell", at: "handF" }] : [{ k: "dumbbell", at: "handN" }];
  if (eq === "plate") return [{ k: "plate", at: "hands" }];
  return [];
}

// =====================================================================
// PEITO
// =====================================================================

/** Supino deitado/inclinado/declinado. angle: 0 reto, 30/45 inclinado, -15 declinado. */
export function benchPress({ angle = 0, eq = "barbell", single = false }: { angle?: number; eq?: Eq; single?: boolean }): Motion {
  const decline = angle < 0;
  const base = lie({ torso: 180 - angle, hip: decline ? [0, 62] : [0, 56], legN: decline ? T([30, 44]) : T([44, ANK]), legF: decline ? T([30, 44]) : T([44, ANK]) });
  const s = sk(base);
  const S = s.shoulder;
  const top: V = add(S, [angle > 0 ? 3 : 0, 54]);
  // cotovelo abaixo do banco, antebraço vertical: punho sobre o meio do peito
  const low: V = eq === "dumbbell" ? add(add(S, mul(s.n, 2)), mul(s.d, -15)) : add(add(S, mul(s.n, 4)), mul(s.d, angle > 20 ? -14 : -17));
  const restF = A(-100, -60);
  const poses = [low, top].map((w) => ({ ...base, armN: T(w), armF: single ? restF : T(w) }));
  const scene: Shape[] = angle > 0 ? [...backPad(base, -4, 62), pad([-14, 42], [30, 42]), post([24, 0], [24, 38])] : [...flatBench(decline ? -66 : -70, 32, decline ? 50 : 46)];
  if (decline) scene.push(post([30, 50], [30, 36], 3), { k: "circle", c: [36, 50], r: 6, tone: "pad" });
  if (eq === "smith") scene.push(...rails(top[0] - 4));
  return { view: "side", poses, scene, props: eqProps(eq, !single) };
}

/** Supino em máquina sentado. dir: ângulo do empurrão (0 horizontal, 50 inclinado, -15 declinado). lying: deitado. */
export function machinePress({ push = 0, lying = false }: { push?: number; lying?: boolean }): Motion {
  if (lying) {
    const base = lie({ legN: T([44, ANK]), legF: T([44, ANK]) });
    const S = sk(base).shoulder;
    const low = add(S, [17, 4]);
    const top = add(S, [2, 54]);
    return { view: "side", poses: [low, top].map((w) => ({ ...base, armN: T(w), armF: T(w) })), scene: flatBench(-70, 32), props: [{ k: "lever", pivot: [S[0] - 70, 26], at: "hands" }] };
  }
  const base = seat({ torso: 100 });
  const s = sk(base);
  const S = s.shoulder;
  const low = add(add(S, mul(s.n, 6)), mul(s.d, push > 20 ? -4 : -16));
  const top = add(S, mul(dir(push - 2), 53));
  const pivot: V = push > 20 ? [S[0] - 25, S[1] + 70] : push < 0 ? [S[0] - 10, S[1] + 75] : [S[0] - 18, S[1] + 62];
  return {
    view: "side",
    poses: [low, top].map((w) => ({ ...base, armN: T(w), armF: T(w) })),
    scene: [...seatSide(base.hip), ...backPad(base, 0, 62)],
    props: [{ k: "lever", pivot, at: "hands" }],
  };
}

/**
 * Abertura vista de cima (crucifixo deitado, peck deck, crossover). Os braços giram fora do plano da imagem:
 * aberto (comprimento cheio) → à frente (escorço) → fechado no meio.
 */
function swingIn(openN: Limb, forward: Limb, closed: Limb): Limb[] {
  return [openN, forward, closed];
}

export function flyLying({ incline = 0, eq = "dumbbell" }: { incline?: number; eq?: Eq }): Motion {
  const base = fstand({ hip: [0, 95], legN: A(-96, -96, [1, 0.3]), legF: A(-84, -84, [1, 0.3]) });
  const arms = swingIn(A(182, 196), A(180, 190, [0.35, 0.35]), A(-12, 30, [0.42, 0.35]));
  const scene: Shape[] = [{ k: "poly", pts: [[-17, 64], [17, 64], [17, 186], [-17, 186]], tone: "bench" }];
  if (incline) scene.push({ k: "poly", pts: [[-17, 132], [17, 132], [17, 136], [-17, 136]], tone: "dark" });
  return { view: "front", noFloor: true, sym: true, poses: arms.map((a) => ({ ...base, armN: a })), scene, props: eqProps(eq) };
}

export function pecDeck({ single = false }: { single?: boolean }): Motion {
  const base = fseat();
  const arms = swingIn(A(180, 92), A(181, 90, [0.15, 1]), A(0, 92, [0.36, 1]));
  const poses = arms.map((a) => ({ ...base, armN: a, armF: single ? A(-86, -88) : a }));
  return { view: "front", sym: single ? "legs" : true, poses, scene: [...fseatScene, post([0, 36], [0, 132], 5)], props: [{ k: "pad", at: "elbowN", r: 5 }] };
}

/** Crossover / cabo cruzado de pé (vista de frente). from: "high" | "low"; bent: tronco inclinado. */
export function crossover({ from = "high", bent = false }: { from?: "high" | "low"; bent?: boolean }): Motion {
  const base = fstand({ tfs: bent ? 0.82 : 1 });
  const y = from === "high" ? 206 : 18;
  const open = from === "high" ? T([-70, 168]) : T([-66, 98]);
  const shut = from === "high" ? T([-8, bent ? 104 : 108], 1, [0.62, 0.62]) : T([-8, 130], 1, [0.6, 0.6]);
  return {
    view: "front",
    sym: true,
    poses: [open, shut].map((a) => ({ ...base, armN: a })),
    scene: [...tower(-104), ...tower(104)],
    props: [{ k: "cable", from: [-100, y], at: "handN" }, { k: "cable", from: [100, y], at: "handF" }],
  };
}

export function pushUp({ close = false, deep = false }: { close?: boolean; deep?: boolean }): Motion {
  const ankle: V = [0, 17];
  const body = (b: number) => {
    const hip = add(ankle, mul(dir(b), 87));
    return { hip, torso: b, S: add(hip, mul(dir(b), 46)) };
  };
  const top = body(17);
  const bot = body(deep ? 2 : 4);
  const wrist: V = [top.S[0] + (close ? -4 : 0), 7];
  const mk = (b: ReturnType<typeof body>): Pose => ({ hip: b.hip, torso: b.torso, armN: T(wrist), armF: T(wrist), legN: T(ankle), legF: T(ankle), footN: -72, footF: -72 });
  return { view: "side", poses: [mk(top), mk(bot)] };
}

export function dips({ chest = true, machine = false }: { chest?: boolean; machine?: boolean }): Motion {
  if (machine) {
    const base = seat({ torso: 92 });
    const S = sk(base).shoulder;
    const poses = [add(S, [4, -22]), add(S, [2, -52])].map((w) => ({ ...base, armN: T(w), armF: T(w) }));
    return { view: "side", poses, scene: [...seatSide(base.hip), ...backPad(base, 0, 58)], props: [{ k: "lever", pivot: [S[0] - 50, S[1] - 30], at: "hands" }] };
  }
  const wrist: V = [0, 118];
  const mk = (S: V, torso: number): Pose => ({ hip: hipFrom(S, torso), torso, armN: T(wrist), armF: T(wrist), legN: A(-100, -172), legF: A(-96, -166) });
  const poses = chest ? [mk([-3, 170], 74), mk([-6, 141], 60)] : [mk([-2, 171], 86), mk([-5, 142], 80)];
  return { view: "side", poses, scene: [post([-40, 114], [34, 114], 5), post([28, 0], [28, 114], 4)] };
}

/** Pullover deitado (halter ou barra). */
export function pullover({ eq = "dumbbell" }: { eq?: Eq }): Motion {
  const base = lie();
  const poses = [A(88, 92), A(176, 182)].map((a) => ({ ...base, armN: a, armF: a }));
  return { view: "side", poses, scene: flatBench(-70, 32), props: eq === "barbell" ? [{ k: "barbell", at: "hands" }] : [{ k: "dumbbell", at: "hands" }] };
}

/** Elevação frontal deitado no banco inclinado (Front Incline Dumbbell Raise). */
export function inclineFrontRaise(): Motion {
  const base = lie({ torso: 145 });
  const poses = [A(-55, -50), A(84, 88)].map((a) => ({ ...base, armN: a, armF: a }));
  return { view: "side", poses, scene: [...backPad(base, -4, 62), pad([-14, 42], [30, 42]), post([24, 0], [24, 38])], props: eqProps("dumbbell") };
}

// =====================================================================
// COSTAS
// =====================================================================

/** Remada curvada em pé (barra, halter, smith, cabo baixo, T-bar). */
export function bentRow({ eq = "barbell", single = false, hinge = 38 }: { eq?: Eq; single?: boolean; hinge?: number }): Motion {
  const base = stand({ hip: [-12, 86], torso: hinge, legN: T([2, ANK]), legF: T([2, ANK]) });
  const s = sk(base);
  const hang = add(s.shoulder, [2, -53]);
  const pulled = add(add(base.hip, mul(s.d, 20)), mul(s.n, 15));
  const poses = [hang, pulled].map((w) => ({ ...base, armN: T(w), armF: single ? A(-60, -20) : T(w) }));
  const props: Prop[] = eqProps(eq, !single);
  const scene: Shape[] = [];
  if (eq === "cable") props.push({ k: "cable", from: [s.shoulder[0] + 95, 16], at: "hands" }, { k: "handle", at: "hands" }), scene.push(...tower(s.shoulder[0] + 100));
  if (eq === "tbar") props.unshift({ k: "lever", pivot: [-118, 5], at: "hands" });
  if (eq === "smith") scene.push(...rails(hang[0] - 6));
  return { view: "side", poses, props, scene };
}

/** Remada unilateral com halter, joelho e mão no banco. */
export function oneArmRow(): Motion {
  const base: Pose = { hip: [-5, 90], torso: 8, armN: HANG, armF: T([52, 52]), legN: T([10, ANK]), legF: T([-48, 56]), footF: 180 };
  const s = sk(base);
  const hang = add(s.shoulder, [2, -52]);
  const pulled = add(add(base.hip, mul(s.d, 18)), mul(s.n, 12));
  return { view: "side", poses: [hang, pulled].map((w) => ({ ...base, armN: T(w) })), scene: flatBench(-62, 62), props: [{ k: "dumbbell", at: "handN" }] };
}

/** Remada com o peito apoiado no banco inclinado. */
export function proneRow({ eq = "dumbbell", fly = false }: { eq?: Eq; fly?: boolean }): Motion {
  const base = stand({ hip: [0, 84], torso: 42, legN: T([-30, ANK]), legF: T([-30, ANK]) });
  const s = sk(base);
  if (fly) {
    // crucifixo invertido apoiado: vista de costas
    const b2 = fstand({ hip: [0, 92], tfs: 0.68 });
    const poses = [A(-92, -92), A(184, 190)].map((a) => ({ ...b2, armN: a }));
    return { view: "back", sym: true, poses, scene: [{ k: "poly", pts: [[-16, 96], [16, 96], [16, 128], [-16, 128]], tone: "bench" }], props: eqProps("dumbbell") };
  }
  const hang = add(s.shoulder, [1, -52]);
  const pulled = add(add(base.hip, mul(s.d, 24)), mul(s.n, 12));
  const props = eqProps(eq);
  if (eq === "tbar") props.unshift({ k: "lever", pivot: [-60, 10], at: "hands" });
  return { view: "side", poses: [hang, pulled].map((w) => ({ ...base, armN: T(w), armF: T(w) })), scene: chestPad(base, -6, 50), props };
}

/** Remada sentada no cabo (pés no apoio). */
export function seatedCableRow({ single = false, kneel = false }: { single?: boolean; kneel?: boolean }): Motion {
  const legs: Partial<Pose> = kneel ? { hip: [0, 52], legN: T([-40, ANK]), legF: T([-40, ANK]), footN: 180, footF: 180 } : { hip: [0, 31], legN: T(single ? [82, 22] : [70, 25]), legF: T(single ? [82, 22] : [70, 25]), footN: 80, footF: 80 };
  const mk = (torso: number, pulled: boolean): Pose => {
    const b = stand({ ...legs, torso });
    const s = sk(b);
    const w = pulled ? add(add(b.hip, mul(s.d, 22)), mul(s.n, 14)) : add(s.shoulder, mul(dir(-6), 52));
    return { ...b, armN: T(w), armF: single ? A(-80, -40) : T(w) };
  };
  const scene: Shape[] = kneel ? [] : [pad([-30, 17.5], [36, 17.5]), post([0, 0], [0, 13]), post([single ? 90 : 78, 0], [single ? 90 : 78, 40], 5)];
  return { view: "side", poses: [mk(72, false), mk(96, true)], scene: [...scene, ...tower(116)], props: [{ k: "cable", from: [112, kneel ? 60 : 30], at: single ? "handN" : "hands" }, { k: "handle", at: single ? "handN" : "hands" }] };
}

/** Remada na máquina sentado, peito no apoio. */
export function machineRow({ single = false }: { single?: boolean }): Motion {
  const base = seat({ torso: 88, legN: T([40, 18]), legF: T([40, 18]) });
  const s = sk(base);
  const S = s.shoulder;
  const out = add(S, mul(dir(-8), 52));
  const pulled = add(add(base.hip, mul(s.d, 26)), mul(s.n, 15));
  const poses = [out, pulled].map((w) => ({ ...base, armN: T(w), armF: single ? A(-60, -10) : T(w) }));
  return {
    view: "side",
    poses,
    scene: [...seatSide(base.hip, -18, 24), pad(add(S, [17, -38]), add(S, [17, 2])), post(add(S, [21, -38]), [S[0] + 21, 0])],
    props: [{ k: "lever", pivot: [S[0] + 60, 16], at: single ? "handN" : "hands" }],
  };
}

/** Remada em pé no cabo na altura do peito (crossover). */
export function standingCableRow({ single = false }: { single?: boolean }): Motion {
  const base = stand({ torso: 84, hip: [-4, 93], legN: T([6, ANK]), legF: T([-14, ANK]) });
  const s = sk(base);
  const out = add(s.shoulder, mul(dir(-4), 52));
  const pulled = add(add(base.hip, mul(s.d, 30)), mul(s.n, 14));
  const poses = [out, pulled].map((w) => ({ ...base, armN: T(w), armF: single ? A(-90, -80) : T(w) }));
  return { view: "side", poses, scene: tower(s.shoulder[0] + 100), props: [{ k: "cable", from: [s.shoulder[0] + 96, s.shoulder[1] - 22], at: single ? "handN" : "hands" }, { k: "handle", at: single ? "handN" : "hands" }] };
}

/** Puxada na frente sentado. view front = pegada aberta; side = fechada/supinada/triângulo. */
export function pulldown({ view = "front", machine = false, single = false, kneel = false }: { view?: "front" | "side"; machine?: boolean; single?: boolean; kneel?: boolean }): Motion {
  if (view === "front") {
    const base = kneel ? fstand({ hip: [0, 52], legN: A(-96, -90, [0.1, 1]), legF: A(-84, -90, [0.1, 1]) }) : fseat({ tfs: 0.98 });
    const up = T([-44, 150]);
    const down = T([-33, 101]);
    if (single) {
      const b = fstand();
      const poses = [T([-50, 196]), T([-36, 142])].map((a) => ({ ...b, armN: a, armF: A(-60, -80) }));
      return { view: "back", sym: "legs", poses, scene: tower(-88, 236), props: [{ k: "cable", from: [-84, 228], at: "handN" }, { k: "handle", at: "handN" }] };
    }
    const props: Prop[] = machine
      ? [{ k: "lever", pivot: [-56, 176], at: "handN" }, { k: "lever", pivot: [56, 176], at: "handF" }]
      : [{ k: "cable", from: [0, 200], at: "hands" }, { k: "handle", at: "hands" }];
    const scene: Shape[] = kneel ? [] : [...fseatScene, pad([-26, 62], [26, 62], 8)];
    // de costas: mostra as costas (dorsal) trabalhando
    return { view: "back", sym: true, poses: [up, down].map((a) => ({ ...base, armN: a })), scene: [...scene, post([-60, 0], [-60, 204], 5), post([-60, 204], [60, 204], 5), post([60, 0], [60, 204], 5)], props };
  }
  const base = kneel ? stand({ hip: [0, 52], torso: 96, legN: T([-40, ANK]), legF: T([-40, ANK]), footN: 180, footF: 180 }) : seat({ torso: 100 });
  const s = sk(base);
  const S = s.shoulder;
  const up = add(S, mul(dir(82), 53));
  const down = add(add(S, mul(s.n, 9)), mul(s.d, -7));
  return {
    view: "side",
    poses: [up, down].map((w) => ({ ...base, armN: T(w), armF: T(w) })),
    scene: kneel ? tower(S[0] + 40, 226) : [...seatSide(base.hip), { k: "circle", c: [36, 62], r: 6, tone: "pad" }, ...tower(S[0] + 46, 226)],
    props: [{ k: "cable", from: [S[0] + 14, S[1] + 112], at: "hands" }, { k: "handle", at: "hands" }],
  };
}

/** Barra fixa. */
export function pullUp({ view = "front" }: { view?: "front" | "side" }): Motion {
  if (view === "front") {
    const mk = (hipY: number): Pose => ({ hip: [0, hipY], torso: 90, armN: T([-42, 211]), armF: T([42, 211]), legN: A(-93, -100), legF: A(-87, -80) });
    return { view: "front", noFloor: true, poses: [mk(118), mk(150)], scene: [post([-80, 217], [80, 217], 5)] };
  }
  const mk = (hipY: number, torso: number): Pose => ({ hip: [-2, hipY], torso, armN: T([12, 211]), armF: T([12, 211]), legN: A(-100, -125), legF: A(-96, -121) });
  return { view: "side", noFloor: true, poses: [mk(118, 92), mk(150, 80)], scene: [post([-30, 217], [50, 217], 5)] };
}

/** Pulôver em pé no cabo / puxada com braço reto. hinge: inclinação do tronco. */
export function straightArm({ hinge = 74, eq = "cable", start = 56, end = -74 }: { hinge?: number; eq?: Eq; start?: number; end?: number }): Motion {
  const base = stand({ hip: [-6, 93], torso: hinge, legN: T([2, ANK]), legF: T([2, ANK]) });
  const S = sk(base).shoulder;
  const poses = [A(start, start + 3), A(end, end + 3)].map((a) => ({ ...base, armN: a, armF: a }));
  if (eq === "dumbbell") return { view: "side", poses, props: eqProps("dumbbell") };
  return { view: "side", poses, scene: tower(S[0] + 92, 222), props: [{ k: "cable", from: [S[0] + 88, 214], at: "hands" }, { k: "handle", at: "hands" }] };
}

/** Puxada em pé no cabo alto com cotovelos dobrando (Standing Cable Pulldown). */
export function standingPulldown(): Motion {
  const base = stand({ hip: [-6, 93], torso: 80 });
  const s = sk(base);
  const up = add(s.shoulder, mul(dir(70), 52));
  const down = add(add(s.shoulder, mul(s.n, 10)), mul(s.d, -12));
  return { view: "side", poses: [up, down].map((w) => ({ ...base, armN: T(w), armF: T(w) })), scene: tower(s.shoulder[0] + 70, 230), props: [{ k: "cable", from: [s.shoulder[0] + 64, 222], at: "hands" }, { k: "handle", at: "hands" }] };
}

/** Puxada para o rosto / corda no pescoço (cabo na altura do rosto). low: na altura do peito. */
export function facePull({ low = false }: { low?: boolean }): Motion {
  const base = stand({ hip: [-4, 94], torso: 86, legN: T([8, ANK]), legF: T([-12, ANK]) });
  const S = sk(base).shoulder;
  const out = add(S, mul(dir(low ? -6 : 10), 52));
  const pulled = low ? add(S, [12, -4]) : add(S, [6, 19]);
  return { view: "side", poses: [out, pulled].map((w) => ({ ...base, armN: T(w, 1), armF: T(w, 1) })), scene: tower(S[0] + 96), props: [{ k: "cable", from: [S[0] + 92, S[1] + (low ? -8 : 16)], at: "hands" }, { k: "handle", at: "hands" }] };
}

/** Encolhimento (vista de frente; atrás do corpo = vista de costas). */
export function shrug({ eq = "barbell", behind = false }: { eq?: Eq; behind?: boolean }): Motion {
  const base = fstand({ armN: A(-93, -91), armF: A(-87, -89) });
  const props: Prop[] = eq === "dumbbell" ? [{ k: "dumbbell", at: "handN", o: "v" }, { k: "dumbbell", at: "handF", o: "v" }] : [{ k: "barbell", at: "hands" }];
  if (eq === "cable") props.push({ k: "cable", from: [0, 10], at: "hands" });
  return { view: behind ? "back" : "front", sym: true, poses: [{ ...base, shrug: 0 }, { ...base, shrug: 7 }], props: eq === "cable" ? [{ k: "handle", at: "hands" }, ...props.slice(1)] : props };
}

/** Hiperextensão no banco 45° (lombar/glúteo). */
export function backExtension({ eq = "body" }: { eq?: Eq }): Motion {
  const hip: V = [0, 92];
  const legs = { legN: A(-135, -135), legF: A(-135, -135), footN: -45, footF: -45 };
  const arms = eq === "barbell" ? R(-140, 120) : R(-160, 150);
  const mk = (torso: number): Pose => ({ hip, torso, armN: arms, armF: arms, ...legs });
  const thighPad = add(add(hip, mul(dir(-135), 14)), mul(dir(-45), 13));
  const ankle = add(hip, mul(dir(-135), 87));
  const props: Prop[] = eq === "barbell" ? [{ k: "plate", at: "chest", r: 13 }] : [];
  return {
    view: "side",
    poses: [mk(-62), mk(44)],
    scene: [post(thighPad, [thighPad[0] - 30, 0], 5), { k: "circle", c: thighPad, r: 8, tone: "pad" }, post(add(ankle, [4, -4]), [ankle[0] + 6, 0], 4), { k: "circle", c: add(ankle, [2, 9]), r: 5, tone: "pad" }],
    props,
  };
}

/** Extensão lombar na máquina sentado. */
export function seatedBackExtension(): Motion {
  const base = seat({ armN: R(-160, 150), armF: R(-160, 150) });
  return { view: "side", poses: [{ ...base, torso: 52 }, { ...base, torso: 100 }], scene: seatSide(base.hip), props: [{ k: "lever", pivot: [-8, 50], at: "back" }, { k: "pad", at: "back", r: 6 }] };
}

/** Bom-dia com barra nas costas. */
export function goodMorning(): Motion {
  const mk = (hipX: number, torso: number): Pose => {
    const b = stand({ hip: [hipX, 93], torso });
    const bar = at(b, (s) => add(add(s.neck, mul(s.n, -7)), mul(s.d, -3)));
    return { ...b, armN: T(bar, 1), armF: T(bar, 1) };
  };
  return { view: "side", poses: [mk(0, 88), mk(-16, 18)], props: [{ k: "barbell", at: "traps" }] };
}

// =====================================================================
// OMBROS
// =====================================================================

/** Desenvolvimento. view front para halteres/Arnold; side para barra, smith e máquina. */
export function overheadPress({ eq = "dumbbell", arnold = false, standing = false }: { eq?: Eq; arnold?: boolean; standing?: boolean }): Motion {
  if (eq === "dumbbell") {
    const base = standing ? fstand() : fseat();
    const dy = base.hip[1] - 53;
    if (arnold) {
      const arms = [A(290, 94, [0.32, 1]), A(200, 94), A(108, 92)];
      return { view: "front", sym: true, poses: arms.map((a) => ({ ...base, armN: a })), scene: standing ? [] : fseatScene, props: eqProps("dumbbell") };
    }
    const poses = [T([-34, 104 + dy]), T([-14, 152 + dy])].map((a) => ({ ...base, armN: a }));
    return { view: "front", sym: true, poses, scene: standing ? [] : [...fseatScene, post([0, 36], [0, 110], 5)], props: eqProps("dumbbell") };
  }
  const base = standing ? stand() : seat({ torso: 94 });
  const S = sk(base).shoulder;
  const low = add(S, [9, 7]);
  const top = add(S, [2, 55]);
  const poses = [low, top].map((w) => ({ ...base, armN: T(w), armF: T(w) }));
  const scene: Shape[] = standing ? [] : [...seatSide(base.hip), ...backPad(base, 0, 56)];
  const props: Prop[] = eq === "machine" ? [{ k: "lever", pivot: [S[0] - 45, S[1] + 6], at: "hands" }] : eqProps(eq);
  if (eq === "smith") scene.push(...rails(low[0] - 8));
  return { view: "side", poses, scene, props };
}

/** Elevação lateral (vista de frente). */
export function lateralRaise({ seated = false, eq = "dumbbell", single = false, incline = false }: { seated?: boolean; eq?: Eq; single?: boolean; incline?: boolean }): Motion {
  if (incline) {
    const base = fstand({ torso: 62, hip: [6, 94] });
    const poses = [A(276, 276), A(150, 158)].map((a) => ({ ...base, armN: a, armF: A(-60, -60) }));
    const s = sk(base, "front");
    const lat = mul(dir(62 - 90), 16);
    return { view: "front", sym: "legs", poses, scene: [pad(add(add(s.pelvis, lat), mul(s.d, -10)), add(add(s.pelvis, lat), mul(s.d, 60))), post(add(add(s.pelvis, lat), mul(s.d, -10)), [s.pelvis[0] + 18, 0])], props: [{ k: "dumbbell", at: "handN" }] };
  }
  const base = seated ? fseat() : fstand();
  const up = A(182, 190);
  const down = A(266, 268);
  if (single || eq === "cable") {
    const rest = eq === "cable" ? A(-30, 10) : A(-60, -100);
    const poses = [down, up].map((a) => ({ ...base, armN: a, armF: rest }));
    const props: Prop[] = eq === "cable" ? [{ k: "cable", from: [52, 14], at: "handN" }, { k: "handle", at: "handN" }] : [{ k: "dumbbell", at: "handN" }];
    return { view: "front", sym: "legs", poses, scene: eq === "cable" ? tower(56) : seated ? fseatScene : [], props };
  }
  return { view: "front", sym: true, poses: [down, up].map((a) => ({ ...base, armN: a })), scene: seated ? fseatScene : [], props: eqProps("dumbbell") };
}

/** Elevação lateral + frontal combinadas (vista de frente). */
export function frontAndLateral({ lateralFirst = false }: { lateralFirst?: boolean }): Motion {
  const base = fstand();
  const down = A(266, 268);
  const front = A(266, 266, [0.18, 0.18]);
  const side = A(182, 190);
  const seq = lateralFirst ? [side, down, front] : [front, down, side];
  return { view: "front", sym: true, poses: seq.map((a) => ({ ...base, armN: a })), props: eqProps("dumbbell") };
}

/** Crucifixo invertido / posterior (vista de costas). kind: bent (curvado), machine (sentado), cable (cabos cruzados). */
export function rearDelt({ kind = "bent" }: { kind?: "bent" | "machine" | "cable" }): Motion {
  if (kind === "machine") {
    // visto de cima: peito na almofada, braços à frente nos pegadores; abre para os lados na altura dos ombros.
    // As alavancas giram em torno do eixo da máquina, à frente da almofada.
    const base: Pose = { hip: [0, 60], torso: 90, tfs: 0.3, armN: HANG, armF: HANG, legN: A(90, 90, [0.05, 0.05]), legF: A(90, 90, [0.05, 0.05]) };
    const sh = at(base, (q) => q.shoulder, "back");
    const pivot: V = [0, sh[1] + 34];
    const poses = [A(80, 86, [1, 1]), A(176, 180)].map((a) => ({ ...base, armN: a }));
    const padTop = sh[1] + 16;
    const scene: Shape[] = [
      { k: "poly", pts: [[-17, sh[1] + 5], [17, sh[1] + 5], [15, padTop], [-15, padTop]], tone: "pad" },
      post([0, padTop], pivot, 7),
    ];
    return {
      view: "back",
      top: true,
      noFloor: true,
      sym: true,
      poses,
      scene,
      props: [{ k: "lever", pivot, at: "handN" }, { k: "lever", pivot, at: "handF" }],
    };
  }
  if (kind === "cable") {
    const base = fstand();
    const poses = [A(0, 2, [0.55, 0.55]), A(0, 2, [0.12, 0.12]), A(180, 182, [0.12, 0.12]), A(180, 182)].map((a) => ({ ...base, armN: a }));
    return { view: "back", sym: true, poses, scene: [...tower(-104), ...tower(104)], props: [{ k: "cable", from: [100, 150], at: "handN" }, { k: "cable", from: [-100, 150], at: "handF" }] };
  }
  const base = fstand({ hip: [0, 90], tfs: 0.45, legN: T([-12, ANK]), legF: T([12, ANK]) });
  const poses = [A(-92, -92), A(182, 190)].map((a) => ({ ...base, armN: a }));
  return { view: "back", sym: true, poses, props: eqProps("dumbbell") };
}

/** Elevação frontal (de lado). */
export function frontRaise({ eq = "dumbbell", alt = false, seated = false, single = false }: { eq?: Eq; alt?: boolean; seated?: boolean; single?: boolean }): Motion {
  const base = seated ? seat() : stand();
  const poses = [A(-84, -82), A(4, 8)].map((a) => ({ ...base, armN: a, armF: single ? HANG : a }));
  const props: Prop[] = eq === "cable" ? [{ k: "cable", from: [-14, 12], at: single ? "handN" : "hands" }, { k: "handle", at: single ? "handN" : "hands" }] : eqProps(eq, !single);
  return { view: "side", alt, poses, props, scene: seated ? seatSide(base.hip) : eq === "cable" ? tower(-20, 40) : [] };
}

/** Elevação frontal deitado de bruços no banco inclinado. */
export function proneFrontRaise(): Motion {
  const base = stand({ hip: [0, 84], torso: 42, legN: T([-30, ANK]), legF: T([-30, ANK]) });
  return { view: "side", poses: [A(-90, -88), A(40, 44)].map((a) => ({ ...base, armN: a, armF: a })), scene: chestPad(base, -6, 50), props: eqProps("dumbbell") };
}

/** Remada alta (vista de frente). */
export function uprightRow({ eq = "barbell", pull = false }: { eq?: Eq; pull?: boolean }): Motion {
  const base = fstand();
  const poses: Pose[] = [
    { ...base, torso: pull ? 84 : 90, armN: A(265, -85) },
    { ...base, armN: A(158, -16, [0.95, 0.95]) },
  ];
  const props: Prop[] = eq === "dumbbell" ? eqProps("dumbbell") : [{ k: "barbell", at: "hands", r: eq === "cable" ? 0 : 21 }];
  if (eq === "cable") return { view: "front", sym: "arms", poses, props: [{ k: "handle", at: "hands" }, { k: "cable", from: [0, 10], at: "hands" }] };
  return { view: "front", sym: "arms", poses, props };
}

/** Rotação externa/interna do ombro no cabo (vista de frente). */
export function shoulderRotation({ external = true }: { external?: boolean }): Motion {
  const base = fstand();
  const inn = A(268, 2, [1, 0.9]);
  const fwdIn = A(268, 2, [1, 0.12]);
  const fwdOut = A(268, 178, [1, 0.12]);
  const out = A(268, 178, [1, 0.9]);
  const seq = external ? [inn, fwdIn, fwdOut, out] : [out, fwdOut, fwdIn, inn];
  return { view: "front", sym: "legs", poses: seq.map((a) => ({ ...base, armN: a, armF: A(-86, -88) })), scene: tower(external ? 70 : -110), props: [{ k: "cable", from: external ? [66, 108] : [-106, 108], at: "handN" }, { k: "handle", at: "handN" }] };
}

// =====================================================================
// BRAÇOS
// =====================================================================

export type CurlKind = "standing" | "seated" | "incline" | "preacher" | "concentration" | "prone" | "squat" | "machine";

export function curl({ kind = "standing", eq = "dumbbell", alt = false, single = false }: { kind?: CurlKind; eq?: Eq; alt?: boolean; single?: boolean }): Motion {
  let base: Pose;
  let arm0: Limb;
  let arm1: Limb;
  const scene: Shape[] = [];
  const props: Prop[] = [];
  switch (kind) {
    case "incline":
      base = lie({ torso: 118, legN: T([46, ANK]), legF: T([46, ANK]) });
      arm0 = A(-96, -95);
      arm1 = A(-94, 78);
      scene.push(...backPad(base, -4, 64), pad([-14, 42], [30, 42]), post([24, 0], [24, 38]));
      break;
    case "preacher":
    case "machine": {
      base = seat({ torso: 86 });
      arm0 = A(-42, -34);
      arm1 = A(-40, 92);
      const s = sk({ ...base, armN: arm0 });
      const u = dir(-42);
      const back = mul(dir(-132), 11);
      const p0 = add(add(s.armN.root, mul(u, 13)), back);
      const p1 = add(add(s.armN.mid, mul(u, 5)), back);
      scene.push(...seatSide(base.hip), post(p1, [p1[0] - 4, 0]), pad(p0, p1, 9));
      if (kind === "machine") props.push({ k: "lever", pivot: s.armN.mid, at: "hands" });
      break;
    }
    case "concentration":
      base = seat({ torso: 56, legN: T([46, ANK]), legF: T([40, ANK]) });
      arm0 = A(-82, -80);
      arm1 = A(-80, 96);
      scene.push(...seatSide(base.hip));
      single = true;
      break;
    case "prone":
      base = stand({ hip: [0, 84], torso: 42, legN: T([-30, ANK]), legF: T([-30, ANK]) });
      arm0 = A(-92, -92);
      arm1 = A(-92, 58);
      scene.push(...chestPad(base, -6, 50));
      break;
    case "squat":
      base = stand({ hip: [-24, 40], torso: 62, legN: T([0, ANK]), legF: T([0, ANK]) });
      arm0 = A(-70, -50);
      arm1 = A(-70, 100);
      break;
    case "seated":
      base = seat();
      arm0 = A(-88, -84);
      arm1 = A(-76, 100);
      scene.push(...seatSide(base.hip));
      break;
    default:
      base = stand();
      arm0 = A(-88, -84);
      arm1 = A(-74, 102);
  }
  const rest = kind === "concentration" ? A(-60, -30) : HANG;
  const poses = [arm0, arm1].map((a) => ({ ...base, armN: a, armF: single ? rest : a }));
  if (eq === "cable") {
    const S = sk(base).shoulder;
    const from: V = kind === "squat" ? [S[0] + 70, 10] : [S[0] + 50, 12];
    props.push({ k: "cable", from, at: single ? "handN" : "hands" }, { k: "handle", at: single ? "handN" : "hands" });
    scene.push(...tower(from[0] + 4, 40));
  } else if (kind !== "machine") props.push(...(eq === "barbell" ? [{ k: "barbell", at: "hands", r: 15 } as Prop] : eqProps(eq, !single)));
  return { view: "side", alt, poses, scene, props };
}

/** Rosca no cabo alto, braços abertos (vista de frente). */
export function highPulleyCurl(): Motion {
  const base = fstand();
  return { view: "front", sym: true, poses: [A(180, 182), A(178, 78)].map((a) => ({ ...base, armN: a })), scene: [...tower(-118), ...tower(118)], props: [{ k: "cable", from: [-114, 146], at: "handN" }, { k: "cable", from: [114, 146], at: "handF" }] };
}

/** Rosca + desenvolvimento sentado (3 fases). */
export function curlPress(): Motion {
  const base = seat();
  const arms = [A(-88, -84), A(-74, 100), A(90, 94)];
  return { view: "side", poses: arms.map((a) => ({ ...base, armN: a, armF: a })), scene: [...seatSide(base.hip), ...backPad(base, 0, 56)], props: eqProps("dumbbell") };
}

/** Tríceps no pulley (de pé, cabo alto). */
export function pushdown({ single = false, rope = false }: { single?: boolean; rope?: boolean }): Motion {
  const base = stand({ hip: [-3, 95], torso: 84 });
  const S = sk(base).shoulder;
  const poses = [A(-93, 64), A(-92, -88)].map((a) => ({ ...base, armN: a, armF: single ? HANG : a }));
  void rope;
  return { view: "side", poses, scene: tower(S[0] + 34, 222), props: [{ k: "cable", from: [S[0] + 30, 214], at: single ? "handN" : "hands" }, { k: "handle", at: single ? "handN" : "hands" }] };
}

/** Tríceps acima da cabeça. kind: cable (de costas para a polia), seated (halter sentado), bent (inclinado, corda), kickback. */
export function overheadExt({ kind = "cable", single = false }: { kind?: "cable" | "seated" | "bent" | "kickback"; single?: boolean }): Motion {
  if (kind === "seated") {
    const base = seat({ torso: 92 });
    const poses = [A(96, 262), A(95, 96)].map((a) => ({ ...base, armN: a, armF: single ? A(-60, -20) : a }));
    return { view: "side", poses, scene: [...seatSide(base.hip), ...backPad(base, 0, 52)], props: single ? eqProps("dumbbell", false) : [{ k: "dumbbell", at: "hands" }] };
  }
  if (kind === "kickback") {
    const base = stand({ hip: [-10, 88], torso: 28, legN: T([4, ANK]), legF: T([-6, ANK]) });
    const S = sk(base).shoulder;
    const poses = [A(208, 272), A(206, 208)].map((a) => ({ ...base, armN: a, armF: single ? A(-60, -20) : a }));
    return { view: "side", poses, scene: tower(S[0] + 70, 40), props: [{ k: "cable", from: [S[0] + 66, 14], at: single ? "handN" : "hands" }, { k: "handle", at: single ? "handN" : "hands" }] };
  }
  const bent = kind === "bent";
  const base = stand({ hip: [-6, 92], torso: bent ? 30 : 62, legN: T([24, ANK]), legF: T([-30, ANK]) });
  const S = sk(base).shoulder;
  const u = bent ? 32 : 52;
  const poses = [A(u, u + 158), A(u, u + 2)].map((a) => ({ ...base, armN: a, armF: a }));
  const from: V = bent ? [S[0] - 70, 172] : [S[0] - 74, 36];
  return { view: "side", poses, scene: tower(from[0] - 4, bent ? 180 : 60), props: [{ k: "cable", from, at: "hands" }, { k: "handle", at: "hands" }] };
}

/** Tríceps deitado (halter, cabo ou barra inclinada). */
export function lyingExt({ eq = "dumbbell", single = false, incline = 0 }: { eq?: Eq; single?: boolean; incline?: number }): Motion {
  const base = lie({ torso: 180 - incline });
  const S = sk(base).shoulder;
  const u = 104 - incline * 0.3;
  const poses = [A(u, u + 92), A(u, u + 2)].map((a) => ({ ...base, armN: a, armF: single ? A(-100, -60) : a }));
  const scene: Shape[] = incline ? [...backPad(base, -4, 62), pad([-14, 42], [30, 42]), post([24, 0], [24, 38])] : flatBench(-70, 32);
  if (eq === "cable") return { view: "side", poses, scene: [...scene, ...tower(S[0] - 100, 40)], props: [{ k: "cable", from: [S[0] - 96, 30], at: "hands" }, { k: "handle", at: "hands" }] };
  return { view: "side", poses, scene, props: eqProps(eq, !single) };
}

/** Rosca de punho. kind: seated (antebraço na coxa/banco), behind (barra atrás), cable (cotovelo 90°). */
export function wristCurl({ kind = "seated", reverse = false, eq = "barbell", single = false }: { kind?: "seated" | "behind" | "cable"; reverse?: boolean; eq?: Eq; single?: boolean }): Motion {
  if (kind === "behind") {
    const base = stand({ armN: A(-96, -98), armF: A(-96, -98) });
    return { view: "side", poses: [{ ...base, wristN: 0, wristF: 0 }, { ...base, wristN: -55, wristF: -55 }], props: [{ k: "barbell", at: "hands", r: 13 }] };
  }
  if (kind === "cable") {
    const base = stand();
    const arms = A(-92, -2);
    const w0 = reverse ? 50 : -50;
    const w1 = reverse ? -40 : 55;
    const S = sk(base).shoulder;
    const pose = (w: number): Pose => ({ ...base, armN: arms, armF: single ? HANG : arms, wristN: w, wristF: w });
    return { view: "side", poses: [pose(w0), pose(w1)], scene: tower(S[0] + 60, reverse ? 40 : 200), props: [{ k: "cable", from: [S[0] + 56, reverse ? 14 : 190], at: single ? "handN" : "hands" }, { k: "handle", at: single ? "handN" : "hands" }] };
  }
  const base = seat({ torso: 60, legN: T([46, ANK]), legF: T([46, ANK]) });
  const fore = A(-62, -4);
  const w0 = reverse ? 45 : -55;
  const w1 = reverse ? -35 : 45;
  const pose = (w: number): Pose => ({ ...base, armN: fore, armF: single ? A(-70, -10) : fore, wristN: w, wristF: w });
  return { view: "side", poses: [pose(w0), pose(w1)], scene: seatSide(base.hip), props: eq === "barbell" ? [{ k: "barbell", at: "hands", r: 13 }] : eqProps(eq, !single) };
}

// =====================================================================
// PERNAS
// =====================================================================

/** Agachamento de lado. bar: back (costas), front (frontal), goblet, dumbbell, smith. */
export function squat({ bar = "back" }: { bar?: "back" | "front" | "goblet" | "dumbbell" | "smith" }): Motion {
  const [bx, by, bt] = bar === "front" || bar === "goblet" ? [-14, 49, 70] : bar === "dumbbell" ? [-20, 50, 60] : [-22, 51, 52];
  const mk = (hip: V, torso: number): Pose => {
    const b = stand({ hip, torso, legN: T([0, ANK]), legF: T([0, ANK]) });
    const s = sk(b);
    if (bar === "dumbbell") return b;
    if (bar === "goblet") {
      const w = add(add(s.shoulder, mul(s.n, 15)), mul(s.d, -14));
      return { ...b, armN: T(w, -1), armF: T(w, -1) };
    }
    if (bar === "front") {
      const w = add(add(s.shoulder, mul(s.n, 11)), mul(s.d, 3));
      return { ...b, armN: T(w, 1), armF: T(w, 1) };
    }
    const w = add(add(s.neck, mul(s.n, -7)), mul(s.d, -3));
    return { ...b, armN: T(w, 1), armF: T(w, 1) };
  };
  const poses = [mk([0, 95], 88), mk([bx, by], bt)];
  const props: Prop[] = bar === "dumbbell" ? eqProps("dumbbell") : bar === "goblet" ? [{ k: "dumbbell", at: "hands" }] : bar === "front" ? [{ k: "barbell", at: "hands" }] : [{ k: "barbell", at: "traps" }];
  return { view: "side", poses, props, scene: bar === "smith" ? rails(-14) : [] };
}

/** Agachamento de frente com base aberta (sumô, plié, base larga). load: back (barra nas costas), dumbbell (halter entre as pernas), smith. */
export function wideSquat({ load = "back" }: { load?: "back" | "dumbbell" | "smith" }): Motion {
  const mk = (hipY: number, fs: number, tfs: number): Pose => {
    const b = fstand({ hip: [0, hipY], tfs, legN: T([-31, ANK], -1, [fs, 1]), legF: T([31, ANK], 1, [fs, 1]), footN: 0 });
    const s = sk(b, "front");
    if (load === "dumbbell") return { ...b, armN: T([-3, s.shoulder[1] - 50]) };
    return { ...b, armN: T([-44, s.shoulder[1] + 1]) };
  };
  const poses = [mk(91, 1, 1), mk(54, 0.8, 0.94)];
  const props: Prop[] = load === "dumbbell" ? [{ k: "dumbbell", at: "hands", o: "v" }] : [{ k: "barbell", at: "traps" }];
  return { view: "front", sym: true, poses, props, scene: load === "smith" ? [...rails(-70), ...rails(82)] : [] };
}

/** Levantamento terra. kind: conv (barra), dumbbell, sumo (vista de frente), sumoDb, stiff. */
export function deadlift({ kind = "conv" }: { kind?: "conv" | "dumbbell" | "sumo" | "sumoDb" }): Motion {
  if (kind === "sumo" || kind === "sumoDb") {
    const mk = (hipY: number, tfs: number, fs: number, handY: number): Pose => ({ ...fstand({ hip: [0, hipY], tfs, legN: T([-31, ANK], -1, [fs, 1]), legF: T([31, ANK], 1, [fs, 1]) }), armN: T([kind === "sumo" ? -13 : -3, handY]) });
    const poses = kind === "sumo" ? [mk(60, 0.72, 0.84, 27), mk(91, 1, 1, 87)] : [mk(58, 0.75, 0.82, 22), mk(91, 1, 1, 82)];
    return { view: "front", sym: true, poses, props: kind === "sumo" ? [{ k: "barbell", at: "hands" }] : [{ k: "dumbbell", at: "hands", o: "v" }] };
  }
  const db = kind === "dumbbell";
  const handY = db ? 16 : 27;
  const mk = (hip: V, torso: number, wrist: V): Pose => ({ ...stand({ hip, torso, legN: T([0, ANK]), legF: T([0, ANK]) }), armN: T(wrist), armF: T(wrist) });
  const poses = [mk([-24, 62], 22, [8, handY]), mk([-18, 76], 48, [7, 56]), mk([-4, 93], 88, [0, 86])];
  return { view: "side", poses, props: db ? eqProps("dumbbell") : [{ k: "barbell", at: "hands" }] };
}

/** Terra unilateral (stiff em uma perna). */
export function singleLegDeadlift(): Motion {
  const up = stand({ legF: A(270, 270) });
  const down: Pose = { ...stand({ hip: [-6, 92], torso: 6, legN: T([0, ANK]) }), legF: A(194, 196), footF: 100 };
  return { view: "side", poses: [up, down], props: eqProps("dumbbell", false) };
}

/** Avanço / afundo. kind: forward (passada), static (smith), bulgarian (pé de trás no banco), lateral (vista de frente). */
export function lunge({ kind = "forward" }: { kind?: "forward" | "static" | "bulgarian" | "lateral" }): Motion {
  if (kind === "lateral") {
    const top = fstand({ hip: [0, 90], legN: T([-34, ANK]), legF: T([34, ANK]) });
    const bot = fstand({ hip: [-22, 58], legN: T([-34, ANK], -1, [0.78, 1]), legF: T([34, ANK]) });
    return { view: "front", poses: [top, bot].map((p) => ({ ...p, armN: A(-92, -92), armF: A(-88, -88) })), props: eqProps("dumbbell") };
  }
  if (kind === "bulgarian") {
    const mk = (hip: V, torso: number): Pose => stand({ hip, torso, legN: T([30, ANK]), legF: T([-58, 52]), footF: 170 });
    return { view: "side", poses: [mk([-8, 88], 86), mk([-14, 52], 74)], scene: flatBench(-88, -40), props: eqProps("dumbbell") };
  }
  if (kind === "static") {
    const mk = (hip: V): Pose => {
      const b = stand({ hip, torso: 88, legN: T([34, ANK]), legF: T([-40, 12]), footF: -38 });
      const w = at(b, (s) => add(add(s.neck, mul(s.n, -7)), mul(s.d, -3)));
      return { ...b, armN: T(w, 1), armF: T(w, 1) };
    };
    return { view: "side", poses: [mk([-3, 88]), mk([-4, 50])], props: [{ k: "barbell", at: "traps" }], scene: rails(-16) };
  }
  const stand0 = stand();
  const mid = stand({ hip: [8, 90], torso: 88, legN: T([32, 22]), legF: T([0, ANK]) });
  const bot = stand({ hip: [14, 50], torso: 86, legN: T([56, ANK]), legF: T([-34, 12]), footF: -38 });
  return { view: "side", poses: [stand0, mid, bot], props: eqProps("dumbbell") };
}

/** Leg press 45°. single: uma perna; toe: panturrilha no leg press. */
export function legPress({ single = false, toe = false, horizontal = false }: { single?: boolean; toe?: boolean; horizontal?: boolean }): Motion {
  const rail = horizontal ? 4 : 42;
  const hip: V = [0, horizontal ? 50 : 40];
  const torso = horizontal ? 104 : 132;
  const foot = rail + 90;
  const mk = (reach: number, footAng = foot): Pose => {
    const ankle = add(hip, mul(dir(rail + (reach < 60 ? 6 : 0)), reach));
    return { hip, torso, armN: A(-60, -20), armF: A(-60, -20), legN: T(ankle), legF: single ? A(55, -40) : T(ankle), footN: footAng, footF: footAng };
  };
  const poses = toe ? [mk(84, foot), mk(84, foot - 32)] : [mk(48), mk(83)];
  const base = poses[0];
  const s = sk(base);
  const seatA = add(s.pelvis, mul(s.n, -14.5));
  const scene: Shape[] = [
    pad(add(seatA, mul(s.d, -8)), add(seatA, mul(s.d, 62))),
    pad([hip[0] - 18, hip[1] - 13], [hip[0] + 22, hip[1] - 13]),
    post([hip[0], 0], [hip[0], hip[1] - 16], 5),
    post(add(hip, mul(dir(rail), 30)), add(hip, mul(dir(rail), 150)), 4),
  ];
  return { view: "side", poses, scene, props: [{ k: "platform", at: single ? "footN" : "feet", ang: rail }] };
}

export function legExtension({ single = false }: { single?: boolean }): Motion {
  const base = seat({ torso: 100, hip: [0, 56] });
  const poses = [A(2, -84), A(4, -4)].map((l) => ({ ...base, legN: l, legF: single ? A(2, -84) : l }));
  const knee = sk(poses[0]).legN.mid;
  return { view: "side", poses, scene: [...seatSide(base.hip, -20, 34), ...backPad(base, 0, 50)], props: [{ k: "lever", pivot: knee, at: "shinFront" }, { k: "pad", at: "shinFront", r: 5.5 }] };
}

/** Flexora. kind: seated, lying, standing. */
export function legCurl({ kind = "seated", single = false }: { kind?: "seated" | "lying" | "standing"; single?: boolean }): Motion {
  if (kind === "lying") {
    const base: Pose = { hip: [0, 62], torso: 4, armN: A(-92, 0), armF: A(-92, 0), legN: A(180, 180), legF: A(180, 180), footN: 270, footF: 270 };
    const poses = [A(180, 180), A(178, 74)].map((l) => ({ ...base, legN: l, legF: single ? A(180, 180) : l }));
    const knee = sk(poses[0]).legN.mid;
    return { view: "side", poses, scene: flatBench(-60, 72, 52), props: [{ k: "lever", pivot: knee, at: "shinBack" }, { k: "pad", at: "shinBack", r: 5.5 }] };
  }
  if (kind === "standing") {
    const base = stand({ torso: 84, hip: [-2, 95], armN: A(-40, 10), armF: A(-40, 10) });
    const poses = [A(-92, -90), A(-80, 172)].map((l) => ({ ...base, legN: l }));
    const knee = sk(poses[0]).legN.mid;
    return { view: "side", poses, scene: [pad([20, 120], [20, 150]), post([24, 0], [24, 150])], props: [{ k: "lever", pivot: knee, at: "shinBack" }, { k: "pad", at: "shinBack", r: 5.5 }] };
  }
  const base = seat({ torso: 100, hip: [0, 56] });
  const poses = [A(2, -6), A(2, -96)].map((l) => ({ ...base, legN: l, legF: single ? A(2, -6) : l }));
  const knee = sk(poses[0]).legN.mid;
  return { view: "side", poses, scene: [...seatSide(base.hip, -20, 34), ...backPad(base, 0, 50)], props: [{ k: "pad", at: "thighTop", r: 6 }, { k: "lever", pivot: knee, at: "shinBack" }, { k: "pad", at: "shinBack", r: 5.5 }] };
}

/** Panturrilha. kind: standing (barra/smith), seated. */
export function calfRaise({ kind = "standing", eq = "smith" }: { kind?: "standing" | "seated"; eq?: Eq }): Motion {
  if (kind === "seated") {
    const mk = (up: number): Pose => ({ ...seat({ legN: T([40, ANK + up]), legF: T([40, ANK + up]) }), armN: A(-60, -30), armF: A(-60, -30), footN: up ? -32 : 0, footF: up ? -32 : 0 });
    return { view: "side", poses: [mk(0), mk(9)], scene: seatSide([0, 53]), props: [{ k: "pad", at: "kneeN", r: 7 }] };
  }
  const mk = (up: number): Pose => {
    const b = stand({ hip: [up * 0.6, 95 + up], legN: T([up * 0.6, ANK + up]), legF: T([up * 0.6, ANK + up]), footN: up ? -30 : 0, footF: up ? -30 : 0 });
    if (eq === "machine") return b;
    const w = at(b, (s) => add(add(s.neck, mul(s.n, -7)), mul(s.d, -3)));
    return { ...b, armN: T(w, 1), armF: T(w, 1) };
  };
  return { view: "side", poses: [mk(0), mk(9)], props: eq === "machine" ? [] : [{ k: "barbell", at: "traps" }], scene: eq === "smith" ? rails(-14) : [] };
}

/** Elevação de quadril com barra (ombros no banco) ou na máquina. */
export function hipThrust({ machine = false }: { machine?: boolean }): Motion {
  const S0: V = [-44, 52];
  const mk = (th: number): Pose => {
    const hip = add(S0, mul(dir(th), 46));
    const b: Pose = { hip, torso: th + 180, armN: HANG, armF: HANG, legN: T([42, ANK]), legF: T([42, ANK]) };
    const bar = at(b, (s) => add(s.pelvis, mul(s.n, 12)));
    return { ...b, armN: T(add(bar, [-4, -2])), armF: T(add(bar, [-4, -2])) };
  };
  return { view: "side", poses: [mk(-36), mk(-2)], scene: flatBench(-96, -38), props: machine ? [{ k: "lever", pivot: [-12, 12], at: "hip" }, { k: "pad", at: "hip", r: 7 }] : [{ k: "barbell", at: "hip" }] };
}

/** Cadeira abdutora/adutora (vista de frente). */
export function abduction({ adduct = false, lean = false }: { adduct?: boolean; lean?: boolean }): Motion {
  const base = fseat({ tfs: lean ? 0.75 : 1 });
  const shut = A(-97, -91, [0.12, 1]);
  const open: Limb = { to: [-30, ANK], bend: -1, fs: [0.4, 1] };
  const openA = A(204, -98, [0.42, 1]);
  void open;
  const seq = adduct ? [openA, shut] : [shut, openA];
  // encosto atrás do tronco: deixa claro que é sentado na máquina
  const back: Shape = { k: "poly", pts: [[-21, 40], [21, 40], [19, 112], [-19, 112]], tone: "bench" };
  return { view: "front", sym: "legs", poses: seq.map((l) => ({ ...base, legN: l })), scene: [back, ...fseatScene], props: [{ k: "pad", at: "kneeN", r: 6 }] };
}

// =====================================================================
// CORE
// =====================================================================

const HANDS_HEAD = R(-28, 128);
const CROSSED = R(-160, 150);

/** Abdominal. kind: floor, half, toes (mãos aos pés), decline, machine. */
export function crunch({ kind = "floor" }: { kind?: "floor" | "half" | "toes" | "decline" | "machine" | "situp" | "situpDecline" | "legsUp" }): Motion {
  if (kind === "machine") {
    const base = seat({ armN: R(150, 40), armF: R(150, 40) });
    return { view: "side", poses: [{ ...base, torso: 96 }, { ...base, torso: 58, arch: 36, head: -14 }], scene: seatSide(base.hip), props: [{ k: "lever", pivot: [-10, 128], at: "elbowN" }] };
  }
  if (kind === "decline" || kind === "situpDecline") {
    const hip: V = [0, 70];
    const base: Pose = { hip, torso: 200, armN: HANDS_HEAD, armF: HANDS_HEAD, legN: T([40, 46]), legF: T([40, 46]) };
    const end = kind === "decline" ? 158 : 108;
    return {
      view: "side",
      poses: [base, { ...base, torso: end, arch: kind === "decline" ? 40 : 22, head: -16 }],
      scene: [pad(add(hip, mul(dir(200), 62)), add(hip, [40, 14])), post([-30, 0], [-30, 56]), post([42, 0], [42, 82]), { k: "circle", c: [46, 50], r: 6, tone: "pad" }],
    };
  }
  const hip: V = [0, 15];
  const legsUp = kind === "toes" || kind === "legsUp";
  const legs: Pick<Pose, "legN" | "legF"> & Partial<Pose> = legsUp ? { legN: A(86, 86), legF: A(86, 86), footN: 0, footF: 0 } : { legN: T([42, ANK]), legF: T([42, ANK]) };
  const arms = kind === "toes" ? A(70, 72) : kind === "half" ? A(2, 2) : HANDS_HEAD;
  const base: Pose = { hip, torso: 180, armN: arms, armF: arms, ...legs };
  const end = kind === "situp" || kind === "legsUp" ? 112 : kind === "half" ? 160 : 146;
  const topArms = kind === "toes" ? A(76, 78) : kind === "half" ? A(-12, -12) : arms;
  // abdominal enrola a coluna (lombar no chão, escápulas sobem); sit-up sobe o tronco inteiro
  const curl = kind === "situp" || kind === "legsUp" ? 24 : 40;
  const top: Pose = { ...base, torso: end, arch: curl, head: -18, armN: topArms, armF: topArms };
  return { view: "side", poses: [base, top] };
}

/** Elevação de pernas. kind: hanging, full (até a barra), lying, incline (banco inclinado), tuck (sentado no banco). */
export function legRaise({ kind = "hanging", knees = false }: { kind?: "hanging" | "full" | "lying" | "incline" | "tuck"; knees?: boolean }): Motion {
  if (kind === "hanging" || kind === "full") {
    const base: Pose = { hip: [0, 118], torso: 90, armN: T([2, 211]), armF: T([2, 211]), legN: A(-92, -92), legF: A(-90, -90) };
    const top = kind === "full" ? { ...base, torso: 112, legN: A(78, 80), legF: A(80, 82) } : knees ? { ...base, legN: A(20, -70), legF: A(22, -68) } : { ...base, torso: 96, legN: A(6, 6), legF: A(8, 8) };
    return { view: "side", noFloor: true, poses: [base, top], scene: [post([-30, 217], [40, 217], 5)] };
  }
  if (kind === "tuck") {
    const base = seat({ torso: 120, armN: A(-120, -100), armF: A(-120, -100) });
    return { view: "side", poses: [{ ...base, legN: A(-6, -14), legF: A(-6, -14) }, { ...base, torso: 104, legN: A(50, -80), legF: A(50, -80) }], scene: seatSide(base.hip) };
  }
  if (kind === "incline") {
    const hip: V = [0, 60];
    const base: Pose = { hip, torso: 160, armN: A(150, 168), armF: A(150, 168), legN: A(-10, -60), legF: A(-10, -60) };
    return { view: "side", poses: [base, { ...base, hip: [-4, 66], legN: A(120, -10), legF: A(120, -10) }], scene: [pad(add(hip, [-74, 30]), add(hip, [30, -11])), post([-60, 0], [-60, 84]), post([24, 0], [24, 44])] };
  }
  const base: Pose = { hip: [0, 12], torso: 180, armN: A(-170, -175), armF: A(-170, -175), legN: A(2, 2), legF: A(2, 2), footN: 80, footF: 80 };
  return { view: "side", poses: [base, { ...base, legN: knees ? A(70, -10) : A(86, 86), legF: knees ? A(70, -10) : A(86, 86) }] };
}

export function plank({ elbow = false }: { elbow?: boolean }): Motion {
  const ankle: V = [0, 17];
  const b = elbow ? 6 : 16;
  const hip = add(ankle, mul(dir(b), 87));
  const S = add(hip, mul(dir(b), 46));
  const arms = elbow ? T([S[0] + 2, 6], -1) : T([S[0], 7]);
  const pose: Pose = { hip, torso: b, armN: arms, armF: arms, legN: T(ankle), legF: T(ankle), footN: -72, footF: -72 };
  return { view: "side", hold: true, poses: [pose] };
}

export function abWheel(): Motion {
  // joelhos fixos no chão; a coxa gira em torno do joelho
  const knee: V = [0, 6];
  const mk = (thigh: number, torso: number, wheelX: number): Pose => {
    const hip = add(knee, mul(dir(thigh + 180), 44));
    return { hip, torso, armN: T([wheelX, 18]), armF: T([wheelX, 18]), legN: A(thigh, 180), legF: A(thigh, 180), footN: 180, footF: 180 };
  };
  return { view: "side", poses: [mk(-92, 64, 30), mk(-140, 12, 116)], props: [{ k: "wheel", at: "hands" }] };
}

export function russianTwist({ feetUp = false }: { feetUp?: boolean }): Motion {
  const legs = feetUp
    ? { legN: A(112, -96, [0.6, 0.3]), legF: A(68, -84, [0.6, 0.3]) }
    : { legN: A(112, -98, [0.6, 0.62]), legF: A(68, -82, [0.6, 0.62]) };
  const base = fseat({ hip: [0, 14], tfs: 0.84, ...legs });
  // o tronco gira levando a anilha de um lado do quadril ao outro (de frente: ombros inclinam junto)
  const mk = (x: number): Pose => ({ ...base, torso: 90 - x * 0.22, armN: T([x, 30]), armF: T([x * 1.04, 30]) });
  return { view: "front", legsFront: true, tempo: 1.1, poses: [mk(-40), mk(0), mk(40)], props: [{ k: "plate", at: "hands", r: 10 }] };
}

// =====================================================================
// CARDIO (ciclo contínuo)
// =====================================================================

/** Braços balançando ao caminhar/correr: `k` = 1 (braço à frente) … -1 (atrás). */
const swing = (k: number, run: boolean): Limb => (run ? A(-90 + 34 * k, 2 + 40 * k) : A(-90 + 22 * k, -78 + 30 * k));

/** Esteira (ou correr parado, `belt: false`). incline: graus da esteira. */
export function walk({ run = false, incline = 0, belt = true }: { run?: boolean; incline?: number; belt?: boolean }): Motion {
  const slope = Math.tan((incline * Math.PI) / 180);
  // esteira inclinada: o fundo da esteira fica acima do chão
  const h = belt ? 12 + 62 * slope : 0;
  const ground = (x: number) => h + x * slope;
  const hipY = run ? 90 : 94;
  const stride = run ? 30 : 24;
  const lift = run ? 34 : 12;
  const torso = run ? 82 : 88 - incline * 0.4;
  const foot = (x: number, up = 0): Limb => T([x, ground(x) + ANK + up]);
  // contato (N à frente) → passagem (F no ar) → contato (F à frente) → passagem (N no ar)
  const poses: Pose[] = [
    stand({ hip: [0, hipY], torso, legN: foot(stride), legF: foot(-stride, 4), footF: -30, armN: swing(-1, run), armF: swing(1, run) }),
    stand({ hip: [0, hipY + 2], torso, legN: foot(2), legF: foot(-4, lift), footF: -20, armN: swing(0, run), armF: swing(0, run) }),
    stand({ hip: [0, hipY], torso, legN: foot(-stride, 4), legF: foot(stride), footN: -30, armN: swing(1, run), armF: swing(-1, run) }),
    stand({ hip: [0, hipY + 2], torso, legN: foot(-4, lift), legF: foot(2), footN: -20, armN: swing(0, run), armF: swing(0, run) }),
  ];
  const scene: Shape[] = belt
    ? [
        { k: "line", a: [-62, ground(-62) - 6], b: [62, ground(62) - 6], w: 12, tone: "bench" },
        post([56, ground(56)], [66, 112], 5),
        post([66, 112], [40, 110], 4),
      ]
    : [];
  return { view: "side", loop: run ? 0.75 : 1.1, poses, scene };
}

/** Bicicleta ergométrica: pedal girando (pé do lado de lá meia volta defasado). */
export function bike(): Motion {
  const crank: V = [24, 30];
  const r = 17;
  const pedal = (deg: number): V => add(crank, mul(dir(deg), r));
  const bar: V = [52, 104];
  const mk = (deg: number): Pose => ({
    hip: [0, 92],
    torso: 66,
    head: 14,
    armN: T(bar, -1),
    armF: T(bar, -1),
    legN: T(add(pedal(deg), [0, 4]), 1),
    legF: T(add(pedal(deg + 180), [0, 4]), 1),
    footN: -10,
    footF: -10,
  });
  const scene: Shape[] = [
    post([-24, 2], [70, 2], 5),
    post([4, 80], [crank[0], crank[1]], 5),
    pad([-10, 84], [14, 84], 7),
    post([crank[0], crank[1]], [54, 4], 5),
    post([46, 30], [56, 98], 5),
    post([56, 98], [bar[0], bar[1]], 4),
    { k: "circle", c: crank, r: r + 2, tone: "metal" },
  ];
  return { view: "side", loop: 1, poses: [0, 90, 180, 270].map((d) => mk(-d)), scene };
}

/** Escada (ClimbMill / StairMaster): um degrau por passada. */
export function stairs(): Motion {
  const rise = 20;
  const step = (i: number): V => [i * 36 - 8, i * rise];
  const foot = (i: number, up = 0): Limb => T(add(step(i), [6, ANK + up]));
  const poses: Pose[] = [
    stand({ hip: [16, 98 + rise], torso: 80, legN: foot(1), legF: foot(0), armN: A(-40, -10), armF: A(-40, -10) }),
    stand({ hip: [22, 104 + rise], torso: 80, legN: foot(1), legF: foot(1, 22), armN: A(-40, -10), armF: A(-40, -10) }),
    stand({ hip: [16, 98 + rise], torso: 80, legN: foot(0), legF: foot(1), armN: A(-40, -10), armF: A(-40, -10) }),
    stand({ hip: [22, 104 + rise], torso: 80, legN: foot(1, 22), legF: foot(1), armN: A(-40, -10), armF: A(-40, -10) }),
  ];
  // degrau i: topo na altura i·rise, 36 de fundo, tornozelo 12 depois da borda (o pé inteiro cabe)
  const stairsPoly: Shape = { k: "poly", pts: [[22, 0], [22, rise], [58, rise], [58, 2 * rise], [94, 2 * rise], [94, 0]], tone: "bench" };
  return { view: "side", loop: 1.3, poses, scene: [stairsPoly, post([100, 0], [100, 132], 5), post([100, 132], [62, 130], 4)] };
}

// =====================================================================
// MOBILIDADE / ALONGAMENTO (devagar ou parado, respirando)
// =====================================================================

const quad = (o: Partial<Pose> = {}): Pose => {
  // quatro apoios: joelhos sob o quadril, mãos sob os ombros
  const hip: V = [0, 50];
  const p: Pose = { hip, torso: 0, armN: HANG, armF: HANG, legN: A(-90, 180), legF: A(-90, 180), footN: 180, footF: 180, ...o };
  const S = at(p, (s) => s.shoulder);
  return { ...p, armN: T([S[0], 6]), armF: T([S[0], 6]), ...o };
};

export function catCow(): Motion {
  // gato: costas arredondadas para cima, cabeça para baixo; vaca: barriga desce, peito e olhar para a frente
  return { view: "side", tempo: 1.6, poses: [quad({ torso: 12, arch: 84, head: -44 }), quad({ torso: 12, arch: -62, head: 36 })] };
}

export function threadNeedle(): Motion {
  const base = quad({ torso: 4 });
  // braço passa por baixo do corpo (aponta para trás, baixo) e abre para cima
  return { view: "side", tempo: 1.5, poses: [{ ...base, armN: A(190, 192), head: -20 }, { ...base, armN: A(100, 96), head: 30 }] };
}

export function childPose(): Motion {
  const hip: V = [0, 24];
  const S = add(hip, mul(dir(12), 46));
  const pose: Pose = { hip, torso: 12, head: -12, armN: T([S[0] + 48, 7]), armF: T([S[0] + 48, 7]), legN: T([-4, ANK], 1), legF: T([-4, ANK], 1), footN: 180, footF: 180 };
  return { view: "side", hold: true, poses: [pose] };
}

export function cobra(): Motion {
  const hip: V = [0, 11];
  const mk = (t: number): Pose => {
    const S = add(hip, mul(dir(t), 46));
    return { hip, torso: t, arch: t > 20 ? -30 : 0, head: t > 20 ? 14 : 0, armN: T([S[0] - 2, 6]), armF: T([S[0] - 2, 6]), legN: A(180, 180), legF: A(180, 180), footN: 180, footF: 180 };
  };
  return { view: "side", tempo: 1.6, poses: [mk(8), mk(36)] };
}

/** Afundo ajoelhado (flexor do quadril): `reach` = braços para cima; `forward` = joelho da frente avança (tornozelo). */
export function kneelingLunge({ reach = false, forward = false }: { reach?: boolean; forward?: boolean }): Motion {
  const mk = (dx: number): Pose => ({
    hip: [dx, 50],
    torso: 92,
    armN: reach ? A(98, 96) : A(-80, -20),
    armF: reach ? A(98, 96) : A(-80, -20),
    legN: T([40, ANK], 1),
    legF: A(-120 + dx * 0.8, 180),
    footF: 180,
  });
  if (forward) {
    // tornozelo (como o Rafael faz, sem parede): mãos no joelho da frente, o joelho passa da ponta do pé com o calcanhar no chão
    const ank = (dx: number): Pose => {
      const p: Pose = { ...mk(dx), torso: 84, legN: T([34, ANK], 1) };
      const knee = at(p, (q) => q.legN.mid);
      return { ...p, armN: T(add(knee, [-2, 5]), -1), armF: T(add(knee, [-4, 4]), -1) };
    };
    return { view: "side", tempo: 1.6, poses: [ank(-2), ank(18)] };
  }
  return { view: "side", tempo: 1.6, poses: [mk(0), mk(8)] };
}

/**
 * Posterior ajoelhado: joelho de trás no chão, perna da frente esticada com o calcanhar no chão e a ponta do pé para cima;
 * o tronco desce sobre a perna (coluna longa) e a mão do mesmo lado vai à ponta do pé.
 */
export function halfKneelingHamstring(): Motion {
  const mk = (hipX: number, torso: number, reach: boolean): Pose => {
    const p: Pose = { hip: [hipX, 50], torso, head: reach ? -8 : 0, armN: A(-80, -60), armF: A(-80, -60), legN: T([hipX + 76, ANK + 2], 1), legF: A(-90, 180), footN: 72, footF: 180 };
    if (!reach) {
      const thigh = at(p, (q) => mix(q.legN.root, q.legN.mid, 0.7));
      return { ...p, armN: T(add(thigh, [0, 6]), -1), armF: T(add(thigh, [-2, 6]), -1) };
    }
    const toe = at(p, (q) => q.legN.tip);
    const shin = at(p, (q) => mix(q.legN.mid, q.legN.end, 0.5));
    return { ...p, armN: T(add(toe, [-1, 1]), -1), armF: T(add(shin, [0, 5]), -1) };
  };
  return { view: "side", tempo: 2, poses: [mk(-6, 86, false), mk(-4, 26, true)] };
}

/**
 * Sapo, visto de cima: sobre os antebraços (cruzados à frente da cabeça), joelhos bem abertos para os lados
 * (coxas a 90° do tronco, canelas para trás); o quadril vai para trás e abre a parte de dentro das coxas.
 */
export function frogStretch(): Motion {
  const mk = (hipY: number, thigh: number): Pose => ({
    hip: [0, hipY],
    torso: 90,
    tfs: 0.92,
    head: 0,
    armN: A(150, 30, [0.55, 0.9]),
    armF: A(30, 150, [0.55, 0.9]),
    legN: A(180 - thigh, -90, [1, 0.6]),
    legF: A(thigh, -90, [1, 0.6]),
  });
  const mat: Shape = { k: "poly", pts: [[-82, 8], [-82, 168], [82, 168], [82, 8]], tone: "pad" };
  return { view: "back", noFloor: true, armsBehind: true, tempo: 2, scene: [mat], poses: [mk(84, 16), mk(72, 2)] };
}

/** Rolinho de liberação: deitado de barriga para cima, o rolo parado no chão; o corpo rola devagar sobre ele. */
export function foamRoller({ spot }: { spot: "glute" | "lowBack" | "thoracic" }): Motion {
  const R = 8;
  const roller: Shape = { k: "circle", c: [0, R], r: R, tone: "metal" };
  if (spot === "glute") {
    // glúteo apoiado no rolo, ombros no chão, pés no chão: solta o peso e rola um pouco
    const mk = (dx: number): Pose => ({ hip: [dx, 2 * R + 8], torso: 164, head: 6, armN: A(-10, -4), armF: A(-10, -4), legN: T([dx + 44, ANK], 1), legF: T([dx + 44, ANK], 1), footN: 0, footF: 0 });
    return { view: "side", tempo: 1.6, scene: [MAT[0], roller], poses: [mk(-3), mk(4)] };
  }
  if (spot === "lowBack") {
    // rolo na lombar: o quadril fica perto do chão, o rolo sob a parte baixa das costas
    const mk = (dx: number): Pose => ({ hip: [dx + 12, 2 * R + 2], torso: 170, arch: -14, head: 8, armN: A(-6, -2), armF: A(-6, -2), legN: T([dx + 56, ANK], 1), legF: T([dx + 56, ANK], 1), footN: 0, footF: 0 });
    return { view: "side", tempo: 1.6, scene: [MAT[0], roller], poses: [mk(-3), mk(4)] };
  }
  // torácica: braços esticados acima da cabeça com a bola, o rolo passa do alto das costas até a lombar
  const mk = (hipX: number, torso: number): Pose => {
    const p: Pose = { hip: [hipX, 2 * R + 4], torso, arch: -22, head: 10, armN: A(-178, -178), armF: A(-178, -178), legN: T([hipX + 44, ANK], 1), legF: T([hipX + 44, ANK], 1), footN: 0, footF: 0 };
    const sh = at(p, (q) => q.shoulder);
    // as mãos descem atrás da cabeça, em direção ao chão
    return { ...p, armN: T([sh[0] - 56, Math.max(10, sh[1] - 18)], -1), armF: T([sh[0] - 56, Math.max(10, sh[1] - 18)], -1) };
  };
  return { view: "side", tempo: 2.2, scene: [MAT[0], roller], props: [{ k: "ball", at: "hands", r: 10 }], poses: [mk(34, 168), mk(14, 172)] };
}

export function worldsGreatest(): Motion {
  const base: Pose = { hip: [0, 46], torso: 38, armN: T([48, 7]), armF: T([48, 7]), legN: T([46, ANK], 1), legF: A(-150, 180), footF: 180 };
  return { view: "side", tempo: 1.6, poses: [base, { ...base, torso: 44, armN: A(100, 100), head: 30 }] };
}

export function deepSquatHold(): Motion {
  const p = stand({ hip: [-14, 40], torso: 74, legN: T([8, ANK]), legF: T([8, ANK]) });
  const w = at(p, (s) => add(add(s.shoulder, mul(s.n, 16)), mul(s.d, -14)));
  return { view: "side", hold: true, poses: [{ ...p, armN: T(w, -1), armF: T(w, -1) }] };
}

export function hamstringStretch({ seated = false }: { seated?: boolean }): Motion {
  if (seated) {
    const pose: Pose = { hip: [0, 12], torso: 34, head: -10, armN: T([78, 14]), armF: T([78, 14]), legN: A(0, 0), legF: A(0, 0), footN: 90, footF: 90 };
    return { view: "side", hold: true, poses: [pose] };
  }
  const pose: Pose = { ...stand({ hip: [-10, 94], torso: 28, head: -10 }), armN: T([6, 38]), armF: T([6, 38]) };
  return { view: "side", hold: true, poses: [pose] };
}

export function quadStretch(): Motion {
  // perna de perto dobrada para trás, calcanhar no glúteo, a mão do mesmo lado segura o tornozelo; joelhos juntos
  const p = stand({ legN: A(-112, 82), footN: 100, armF: A(-60, -10) });
  const ankle = at(p, (s) => s.legN.end);
  return { view: "side", tempo: 2, poses: [{ ...p, armN: T(add(ankle, [-2, 1]), -1) }, { ...p, legN: A(-120, 76), armN: T(add(at({ ...p, legN: A(-120, 76) }, (s) => s.legN.end), [-2, 1]), -1) }] };
}

export function calfStretch(): Motion {
  const pose: Pose = { hip: [0, 88], torso: 72, armN: T([62, 128]), armF: T([62, 128]), legN: T([28, ANK], 1), legF: T([-48, ANK]), footF: 0 };
  return { view: "side", hold: true, poses: [pose], scene: [post([70, 0], [70, 190], 8)] };
}

export function chestStretch(): Motion {
  const pose = stand({ torso: 84, armN: A(176, 98), armF: A(-90, -90) });
  return { view: "side", hold: true, poses: [pose], scene: [post([-37, 0], [-37, 200], 8)] };
}

export function crossBodyStretch(): Motion {
  const base = fstand();
  const s = sk(base, "front");
  const y = s.shoulder[1] - 12;
  return { view: "front", hold: true, poses: [{ ...base, armN: T([30, y]), armF: T([4, y - 2], -1) }] };
}

export function tricepsStretch(): Motion {
  const base = fstand();
  const p: Pose = { ...base, armN: A(100, -82) };
  const elbow = at(p, (s) => s.armN.mid, "front");
  return { view: "front", hold: true, poses: [{ ...p, head: -8, armF: T(add(elbow, [4, 2]), -1) }] };
}

/** Braços de baixo para cima (bastão/elástico, ou deslizando na parede). */
export function armsOverhead({ kind = "dislocate" }: { kind?: "dislocate" | "wall" | "circles" | "floor" | "dumbbells" }): Motion {
  const base = fstand();
  if (kind === "floor") {
    // Floor Slides: o Wall Slides deitado de barriga para cima, visto de cima (cabeça no alto), sobre o colchonete
    const mat: Shape = { k: "poly", pts: [[-60, -6], [-60, 196], [60, 196], [60, -6]], tone: "pad" };
    return { view: "front", sym: "arms", noFloor: true, tempo: 1.4, scene: [mat], poses: [{ ...base, armN: A(196, 100) }, { ...base, armN: A(118, 108) }] };
  }
  if (kind === "dumbbells") {
    // aquecimento de ombros com halteres leves: dos lados do corpo até acima da cabeça e de volta
    const down = A(266, 268);
    const side = A(182, 190);
    const up = A(116, 112);
    return { view: "front", sym: true, tempo: 1.2, poses: [down, side, up, side].map((a) => ({ ...base, armN: a })), props: eqProps("dumbbell") };
  }
  if (kind === "circles") {
    // braços abertos na altura dos ombros desenhando círculos pequenos (de frente: sobe, vem para perto, desce, vai para trás)
    const c = (a: number, fs: number): Pose => ({ ...base, armN: A(a, a, [fs, fs]) });
    return { view: "front", sym: "arms", loop: 1.2, poses: [c(166, 1), c(180, 0.9), c(194, 1), c(180, 1)] };
  }
  if (kind === "wall") return { view: "front", sym: "arms", tempo: 1.4, poses: [{ ...base, armN: A(196, 100) }, { ...base, armN: A(118, 108) }] };
  return { view: "front", sym: "arms", tempo: 1.4, poses: [{ ...base, armN: A(-112, -112) }, { ...base, armN: A(124, 124) }] };
}

export function jumpingJacks(): Motion {
  const closed = fstand();
  const open: Pose = { ...fstand({ hip: [0, 96], legN: T([-30, ANK]) }), armN: A(124, 112) };
  return { view: "front", sym: true, tempo: 0.45, poses: [closed, open] };
}

export function deadHang(): Motion {
  const pose: Pose = { hip: [0, 118], torso: 90, armN: T([2, 211]), armF: T([2, 211]), legN: A(-92, -92), legF: A(-90, -90) };
  return { view: "side", noFloor: true, hold: true, poses: [pose], scene: [post([-30, 217], [40, 217], 5)] };
}

/** Sentado no chão, de frente: borboleta (solas juntas) ou 90/90 (joelhos tombando de um lado para o outro). */
export function floorHips({ kind = "butterfly" }: { kind?: "butterfly" | "ninety" }): Motion {
  const base = fseat({ hip: [0, 16] });
  if (kind === "butterfly") {
    const mk = (k: number): Pose => ({ ...base, legN: A(184 + k, 4 - k / 2), armN: T([-7, 18], -1), armF: T([7, 18], 1) });
    return { view: "front", sym: "legs", tempo: 1.2, poses: [mk(0), mk(8)] };
  }
  // 90/90: perna da frente com a canela deitada à frente do corpo, perna de trás aberta com a canela para trás;
  // os joelhos sobem juntos (pelo meio) e tombam para o outro lado, como limpador de para-brisa
  const b = { ...base, hip: [0, 22] as V, armN: A(-120, -100), armF: A(-60, -80) };
  const left: Pose = { ...b, legN: A(210, 0, [0.6, 0.9]), legF: A(-18, -30, [0.9, 0.4]) };
  const right: Pose = { ...b, legF: A(-30, -180, [0.6, 0.9]), legN: A(198, -150, [0.9, 0.4]) };
  const mid: Pose = { ...b, legN: A(118, -80, [0.6, 0.6]), legF: A(62, -100, [0.6, 0.6]) };
  return { view: "front", legsFront: true, tempo: 2.2, poses: [left, mid, right] };
}

/**
 * Deitado de costas, visto de cima (cabeça no alto da tela): o tornozelo de uma perna apoia no joelho da outra
 * (forma de "4"); as mãos puxam a perna de apoio em direção ao peito.
 */
export function figureFour(): Motion {
  const mk = (support: Limb, crossed: Limb): Pose => {
    const p: Pose = { hip: [0, 80], torso: 90, armN: HANG, armF: HANG, legN: crossed, legF: support };
    const knee = at(p, (s) => s.legF.mid, "front");
    return { ...p, armN: T(add(knee, [-4, 4]), 1), armF: T(add(knee, [4, 4]), -1) };
  };
  const mat: Shape = { k: "poly", pts: [[-46, -10], [-46, 160], [46, 160], [46, -10]], tone: "pad" };
  return {
    view: "front",
    noFloor: true,
    tempo: 1.8,
    scene: [mat],
    poses: [mk(A(-88, -92, [0.55, 0.5]), A(-150, 4, [0.85, 1])), mk(A(-90, -90, [0.14, 1]), A(-158, -8, [0.8, 1]))],
  };
}

// =====================================================================
// REDESENHOS (03/12, pedidos do Rafael depois da v1.22.0)
// =====================================================================

/** Cuban press (aquecimento de ombro com halteres leves): remada alta, gira o antebraço para cima e empurra acima da cabeça. */
export function cubanPress(): Motion {
  const base = fstand();
  // ângulos contínuos (sem dar a volta): o braço abre por baixo até a altura do ombro e sobe por fora
  const hang = A(-92, -90);
  const row = A(-178, -88);
  // girando: o antebraço passa pela frente (em escorço), não pelo lado
  const turn = A(-178, 0, [1, 0.12]);
  const goal = A(-180, 90);
  const press = A(-252, 98);
  return { view: "front", sym: true, tempo: 2.4, poses: [hang, row, turn, goal, press].map((a) => ({ ...base, armN: a })), props: eqProps("dumbbell") };
}

/** Crossover de baixo para cima, de lado: as mãos saem de baixo (ao lado do quadril) e sobem à frente até a altura do peito alto. */
export function lowCrossoverSide(): Motion {
  const base = stand({ hip: [0, 94], torso: 84, legN: T([16, ANK]), legF: T([-20, ANK]) });
  const S = at(base, (q) => q.shoulder);
  const low = add(S, [4, -56]);
  const midW = add(S, [36, -34]);
  const top = add(S, [50, -4]);
  const poses = [low, midW, top].map((w) => ({ ...base, armN: T(w, -1), armF: T(add(w, [-2, 0]), -1) }));
  return { view: "side", tempo: 1.3, poses, scene: [post([-54, 0], [-54, 30], 6)], props: [{ k: "cable", from: [-54, 16], at: "hands" }, { k: "handle", at: "hands" }] };
}

/**
 * Passar a agulha, de lado: de quatro; o braço de perto passa por baixo do peito em direção ao outro lado (em escorço),
 * o ombro desce até perto do chão e a cabeça acompanha; depois volta e abre o braço para o teto, girando o peito.
 */
export function threadNeedleSide(): Motion {
  const base = quad({ torso: 2 });
  const S = at(base, (q) => q.shoulder);
  const under: Pose = { ...base, torso: -8, hip: [0, 52], head: -30, armN: T([S[0] - 4, 8], -1, [0.55, 0.55]) };
  const up: Pose = { ...base, torso: 6, head: 40, armN: A(92, 90) };
  return { view: "side", tempo: 2.4, poses: [base, under, base, up] };
}

/** World's Greatest Stretch: afundo longo (joelho de trás fora do chão), mãos por dentro do pé; cotovelo ao pé; abre o braço para o teto. */
export function worldsGreatestLunge(): Motion {
  const base: Pose = { hip: [0, 42], torso: 30, head: 10, armN: A(-90, -90), armF: A(-90, -90), legN: T([46, ANK], 1), legF: T([-74, 9], 1), footF: -40 };
  const hands = T([36, 6], -1);
  const elbow = T([40, 22], -1);
  const p1: Pose = { ...base, armN: hands, armF: hands };
  const p2: Pose = { ...base, torso: 18, head: 6, armN: elbow, armF: hands };
  const p3: Pose = { ...base, torso: 36, head: 50, armN: A(92, 90), armF: hands };
  return { view: "side", tempo: 2.4, poses: [p1, p2, p3] };
}

/** Pendurado na barra, de frente: pegada na largura dos ombros, corpo solto, pés fora do chão. */
export function deadHangFront(): Motion {
  const bar = 214;
  const pose: Pose = { hip: [0, 114], torso: 90, head: 0, shrug: 3, armN: T([-24, bar - 2], 1), armF: T([24, bar - 2], -1), legN: A(-92, -91), legF: A(-88, -89) };
  return { view: "front", hold: true, poses: [pose], scene: [post([-70, bar + 1], [70, bar + 1], 5), post([-70, 0], [-70, bar + 1], 5), post([70, 0], [70, bar + 1], 5)] };
}

const MAT_TOP = (w = 70, y0 = 8, y1 = 150): Shape => ({ k: "poly", pts: [[-w, y0], [-w, y1], [w, y1], [w, y0]], tone: "pad" });

/**
 * 90/90 visto de cima: sentado, perna da frente com a canela atravessada à frente do corpo, perna de trás aberta com a
 * canela para trás; os joelhos sobem e tombam para o outro lado (limpador de para-brisa).
 */
export function ninetyNinetyTop(): Motion {
  const b: Pose = { hip: [0, 60], torso: 90, tfs: 0.3, armN: A(-112, -100, [0.4, 0.5]), armF: A(-68, -80, [0.4, 0.5]), legN: HANG, legF: HANG };
  const left: Pose = { ...b, legN: A(118, 22), legF: A(-8, -96) };
  const mid: Pose = { ...b, legN: A(100, 70, [0.45, 0.9]), legF: A(80, 110, [0.45, 0.9]) };
  const right: Pose = { ...b, legF: A(62, 158), legN: A(188, -84) };
  return { view: "back", top: true, noFloor: true, tempo: 2.6, scene: [MAT_TOP(80, 4, 140)], poses: [left, mid, right] };
}

/** Abdutora vista de cima: sentado, almofadas por fora dos joelhos; as coxas abrem em V. */
export function abductionTop({ adduct = false }: { adduct?: boolean } = {}): Motion {
  const mk = (a: number): Pose => ({ hip: [0, 60], torso: 90, tfs: 0.3, armN: A(-100, -92, [0.15, 0.1]), armF: A(-80, -88, [0.15, 0.1]), legN: A(96 + a, 96 + a, [1, 0.1]), legF: A(84 - a, 84 - a, [1, 0.1]) });
  const scene: Shape[] = [
    { k: "poly", pts: [[-24, 44], [24, 44], [24, 56], [-24, 56]], tone: "bench" },
    { k: "poly", pts: [[-22, 58], [22, 58], [22, 100], [-22, 100]], tone: "bench" },
  ];
  const seq = adduct ? [34, 4] : [4, 34];
  return { view: "back", top: true, noFloor: true, poses: seq.map(mk), scene, props: [{ k: "pad", at: "kneeN", r: 7 }, { k: "pad", at: "kneeF", r: 7 }] };
}

/**
 * Alongamento do glúteo em "4", de lado: deitado de costas, o tornozelo de perto apoiado no joelho de lá (a coxa de perto
 * aponta para fora, em escorço); as mãos puxam a coxa de lá em direção ao peito.
 */
export function figureFourSide(): Motion {
  const mk = (support: Limb, footF: number, grab: boolean): Pose => {
    const p: Pose = { hip: [0, 11], torso: 180, head: 6, armN: A(-4, -4), armF: A(-4, -4), legN: HANG, legF: support, footN: 70, footF };
    const kF = at(p, (q) => q.legF.mid);
    // perna cruzada: a coxa aponta para cima e para fora (escorço), a canela atravessa e o tornozelo apoia no joelho de lá
    const crossed: Pose = { ...p, legN: T(add(kF, [-2, 4]), 1, [0.8, 0.4]) };
    if (!grab) return crossed;
    const back = at(p, (q) => mix(q.legF.root, q.legF.mid, 0.8));
    return { ...crossed, armN: T(add(back, [-2, -2]), -1), armF: T(add(back, [-4, -2]), -1) };
  };
  return { view: "side", tempo: 2.2, scene: [MAT[0]], poses: [mk(T([42, ANK], 1), 0, false), mk(A(104, 14), 14, true)] };
}

/** Flexora em pé: peito e coxa na almofada, mãos nos pegadores; o calcanhar sobe até perto do glúteo, a outra perna firme. */
export function standingLegCurlMachine(): Motion {
  const base = stand({ torso: 82, hip: [-2, 95] });
  const S = at(base, (q) => q.shoulder);
  const grip: V = [S[0] + 26, S[1] - 18];
  const mk = (l: Limb): Pose => ({ ...base, legN: l, armN: T(grip, -1), armF: T(grip, -1) });
  const poses = [mk(A(-92, -90)), mk(A(-86, 168))];
  const knee = sk(poses[0]).legN.mid;
  const scene: Shape[] = [
    post([34, 0], [34, S[1] - 10], 6),
    post([20, 0], [50, 0], 4),
    pad([14, knee[1] + 10], [14, knee[1] + 36], 9),
    post([16, knee[1] + 22], [34, knee[1] + 22], 4),
    post([34, grip[1]], [grip[0] - 2, grip[1]], 4),
  ];
  return { view: "side", poses, scene, props: [{ k: "lever", pivot: knee, at: "shinBack" }, { k: "pad", at: "shinBack", r: 5.5 }] };
}

/**
 * Sapo, visto de trás com a câmera baixa: sobre os antebraços, joelhos bem abertos no chão, canelas vindo para a câmera;
 * o quadril desce e vai para trás, abrindo a parte de dentro das coxas.
 */
export function frogStretchBack(): Motion {
  const mk = (hipY: number, out: number): Pose => ({
    hip: [0, hipY],
    torso: 90,
    tfs: 0.4,
    head: 0,
    armN: A(-96, -90, [0.6, 0.3]),
    armF: A(-84, -90, [0.6, 0.3]),
    legN: { to: [-out, 8], bend: -1, fs: [1, 0.28] },
    legF: { to: [out, 8], bend: 1, fs: [1, 0.28] },
  });
  return { view: "back", armsBehind: true, tempo: 2.2, poses: [mk(30, 46), mk(20, 52)] };
}

/** Agachamento profundo parado: quadril bem baixo, calcanhares no chão, mãos juntas à frente do peito (cotovelos por dentro dos joelhos). */
export function deepSquatDeep(): Motion {
  const mk = (hipY: number): Pose => {
    const p = stand({ hip: [-6, hipY], torso: 70, head: 6, legN: T([10, ANK], 1), legF: T([10, ANK], 1) });
    const w = at(p, (q) => add(add(q.shoulder, mul(q.n, 22)), mul(q.d, -12)));
    return { ...p, armN: T(w, -1), armF: T(w, -1) };
  };
  return { view: "side", tempo: 2.4, poses: [mk(30), mk(25)] };
}

/** Quadríceps em pé, de lado: joelhos juntos, calcanhar no glúteo, a mão do mesmo lado segura o tornozelo; a outra na parede. */
export function quadStretchSide(): Motion {
  const mk = (thigh: number): Pose => {
    const p = stand({ torso: 90, head: 0, legN: A(thigh, thigh + 180 - 6), footN: thigh + 180 + 20 });
    const ankle = at(p, (q) => q.legN.end);
    return { ...p, armN: T(add(ankle, [-3, 2]), -1), armF: T([54, 140], -1) };
  };
  return { view: "side", tempo: 2.4, poses: [mk(-90), mk(-100)], scene: [post([60, 0], [60, 200], 8)] };
}

/** Borboleta de frente: sentado, solas juntas à frente do quadril, mãos nos pés; os joelhos descem devagar. */
export function butterflyFront(): Motion {
  const base = fseat({ hip: [0, 14] });
  const mk = (thigh: number): Pose => {
    const p: Pose = { ...base, legN: A(180 + thigh, -10 - thigh * 0.5), legF: A(-thigh, 190 + thigh * 0.5) };
    const feet = at(p, (q) => mix(q.legN.end, q.legF.end, 0.5), "front");
    return { ...p, armN: T(add(feet, [-5, 1]), -1), armF: T(add(feet, [5, 1]), 1) };
  };
  return { view: "front", legsFront: true, tempo: 2, poses: [mk(-6), mk(6)] };
}

/** Ombro cruzado, de frente: o braço esticado cruza à frente do peito; a outra mão puxa pelo cotovelo. */
export function crossBodyFront(): Motion {
  const base = fstand();
  const sh = sk(base, "front").shoulder;
  const mk = (x: number): Pose => {
    const p: Pose = { ...base, armN: T([x, sh[1] - 16], 1) };
    const el = at(p, (q) => mix(q.armN.mid, q.armN.end, 0.25), "front");
    return { ...p, armF: T(add(el, [0, -2]), -1) };
  };
  return { view: "front", tempo: 2.4, poses: [mk(36), mk(44)] };
}

/** Tríceps acima da cabeça, de costas: cotovelo para cima, a mão desce atrás da cabeça; a outra mão empurra o cotovelo. */
export function tricepsStretchBack(): Motion {
  const base = fstand();
  const mk = (u: number): Pose => {
    const p: Pose = { ...base, armN: A(u, -84) };
    const el = at(p, (q) => q.armN.mid, "back");
    return { ...p, armF: T(add(el, [3, 3]), -1) };
  };
  return { view: "back", tempo: 2.4, poses: [mk(92), mk(100)] };
}

// =====================================================================
// PILATES — SOLO (colchonete). Deitado de costas: cabeça à esquerda (tronco 180).
// =====================================================================

const MAT: Shape[] = [{ k: "line", a: [-100, 1.5], b: [110, 1.5], w: 3, tone: "pad" }];
const sup = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 12], torso: 180, armN: A(-178, -178), armF: A(-178, -178), legN: A(0, 0), legF: A(0, 0), footN: 80, footF: 80, ...o });
const prone = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 11], torso: 4, armN: A(2, 2), armF: A(2, 2), legN: A(180, 180), legF: A(180, 180), footN: 180, footF: 180, ...o });

export function hundred(): Motion {
  const base = sup({ torso: 158, arch: 30, head: -22, legN: A(40, 40), legF: A(40, 40), footN: 40, footF: 40 });
  return { view: "side", tempo: 0.35, scene: MAT, poses: [{ ...base, armN: A(-4, -4), armF: A(-4, -4) }, { ...base, armN: A(8, 8), armF: A(8, 8) }] };
}

export function rollUp(): Motion {
  return {
    view: "side",
    tempo: 1.8,
    scene: MAT,
    // sobe vértebra por vértebra (coluna enrolada) e alcança os pés
    poses: [sup({ armN: A(178, 178), armF: A(178, 178) }), sup({ torso: 136, arch: 46, head: -26, armN: A(70, 64), armF: A(70, 64) }), sup({ torso: 56, arch: 58, head: -20, armN: A(4, 4), armF: A(4, 4) })],
  };
}

export function legCircles(): Motion {
  const base = sup({ armN: A(-176, -176), armF: A(-176, -176) });
  return { view: "side", loop: 2.4, scene: MAT, poses: [80, 60, 80, 104].map((a) => ({ ...base, legN: A(a, a), footN: a })) };
}

export function rollingBall(): Motion {
  // bola: coluna enrolada, mãos nas canelas; rola para trás até as escápulas e volta a equilibrar sentado
  const tuck = (hip: V, torso: number): Pose => ({ hip, torso, arch: 50, head: -24, legN: A(torso - 62, torso - 214), legF: A(torso - 62, torso - 214), armN: A(torso - 104, torso - 50), armF: A(torso - 104, torso - 50), footN: torso - 120, footF: torso - 120 });
  return { view: "side", tempo: 0.9, scene: MAT, poses: [tuck([0, 16], 112), tuck([-6, 26], 150), tuck([-14, 42], 186)] };
}

export function singleLegStretch(): Motion {
  const base = sup({ torso: 158, arch: 30, head: -22, armN: A(30, 10), armF: A(30, 10) });
  const a: Pose = { ...base, legN: A(108, -10), legF: A(24, 24), footN: 0, footF: 24 };
  const b: Pose = { ...base, legN: A(24, 24), legF: A(108, -10), footN: 24, footF: 0 };
  return { view: "side", loop: 1.4, scene: MAT, poses: [a, b] };
}

export function doubleLegStretch(): Motion {
  const tuckP = sup({ torso: 156, arch: 32, head: -22, legN: A(108, -10), legF: A(108, -10), armN: A(30, 10), armF: A(30, 10), footN: 0, footF: 0 });
  const open = sup({ torso: 160, arch: 24, head: -20, legN: A(32, 32), legF: A(32, 32), armN: A(168, 168), armF: A(168, 168), footN: 32, footF: 32 });
  return { view: "side", tempo: 1.2, scene: MAT, poses: [tuckP, open] };
}

export function teaser(): Motion {
  // V: tronco inclinado para trás, pernas para a frente e para cima, braços paralelos às pernas
  const v: Pose = { hip: [0, 12], torso: 122, head: -6, legN: A(50, 50), legF: A(50, 50), armN: A(48, 48), armF: A(48, 48), footN: 50, footF: 50 };
  return { view: "side", tempo: 1.6, scene: MAT, poses: [sup({ armN: A(178, 178), armF: A(178, 178) }), v] };
}

export function shoulderBridge(): Motion {
  const bridge: Pose = { hip: [0, 40], torso: 212, armN: A(-170, -176), armF: A(-170, -176), legN: T([40, ANK], 1), legF: T([40, ANK], 1) };
  return { view: "side", tempo: 1.3, scene: MAT, poses: [bridge, { ...bridge, legF: A(78, 78), footF: 78 }] };
}

export function swan(): Motion {
  const mk = (t: number): Pose => {
    const S = add([0, 11], mul(dir(t), 46));
    return prone({ torso: t, arch: t > 20 ? -30 : 0, head: t > 20 ? 16 : 0, armN: T([S[0] + 6, 6], 1), armF: T([S[0] + 6, 6], 1) });
  };
  return { view: "side", tempo: 1.4, scene: MAT, poses: [mk(6), mk(46)] };
}

export function singleLegKick(): Motion {
  const base = prone({ hip: [0, 12], torso: 22, head: 6, armN: A(-80, 4), armF: A(-80, 4) });
  return { view: "side", loop: 1.6, scene: MAT, poses: [{ ...base, legN: A(180, 62), footN: 62 }, base, { ...base, legF: A(180, 62), footF: 62 }, base] };
}

export function swimming(): Motion {
  // de bruços, peito e pernas fora do chão: braço e perna opostos sobem e descem rápido
  const base = prone({ hip: [0, 13], torso: 8, arch: -14, head: 14, armN: A(10, 10), armF: A(10, 10), legN: A(174, 174), legF: A(174, 174) });
  return { view: "side", loop: 0.9, scene: MAT, poses: [{ ...base, armN: A(28, 28), armF: A(0, 0), legF: A(162, 162), legN: A(182, 182) }, { ...base, armF: A(28, 28), armN: A(0, 0), legN: A(162, 162), legF: A(182, 182) }] };
}

/** Deitado de lado, visto de cima: a perna de cima vai à frente e atrás. */
export function sideKick(): Motion {
  // visto de cima: corpo deitado de lado sobre o colchonete, cabeça apoiada na mão; a perna de cima chuta à frente e vai atrás
  const base: Pose = { hip: [0, 40], torso: 182, head: 0, armN: A(120, 10), armF: A(150, 60), legN: A(-4, -4), legF: A(-6, -6), footN: 80, footF: 80 };
  const mat: Shape = { k: "poly", pts: [[-90, 12], [-90, 68], [110, 68], [110, 12]], tone: "pad" };
  return { view: "side", noFloor: true, tempo: 0.9, scene: [mat], poses: [{ ...base, legN: A(-26, -26), footN: 60 }, { ...base, legN: A(44, 44), footN: 120 }] };
}

export function legPullFront(): Motion {
  const p = plank({}).poses[0];
  return { view: "side", tempo: 1.1, scene: MAT, poses: [p, { ...p, legF: A(178, 178), footF: 178 }] };
}

export function spineStretch({ saw = false }: { saw?: boolean }): Motion {
  const sit: Pose = { hip: [0, 12], torso: 88, armN: A(4, 4), armF: A(4, 4), legN: A(0, 0), legF: A(0, 0), footN: 90, footF: 90 };
  const fold: Pose = saw ? { ...sit, torso: 50, arch: 40, head: -14, armN: A(-6, -8), armF: A(150, 150) } : { ...sit, torso: 50, arch: 52, head: -18, armN: A(-6, -8), armF: A(-6, -8) };
  return { view: "side", tempo: 1.6, scene: MAT, poses: [sit, fold] };
}

/** Sereia: sentado de lado, inclinação lateral com o braço por cima (vista de frente). */
export function mermaid(): Motion {
  // sentado de lado (pernas dobradas para a esquerda da tela): o braço do lado das pernas sobe e passa por cima da cabeça,
  // o tronco inclina para o outro lado; a outra mão desliza no chão
  const base = fseat({ hip: [0, 16], legN: A(196, -10, [0.8, 0.8]), legF: A(200, -6, [0.6, 0.6]) });
  const up: Pose = { ...base, armN: A(94, 92), armF: A(-76, -84) };
  const over: Pose = { ...base, torso: 62, hip: [2, 16], head: -10, armN: A(36, 22), armF: T([46, 8], -1) };
  return { view: "front", legsFront: true, tempo: 1.8, poses: [{ ...base, armN: A(-110, -100), armF: A(-76, -84) }, up, over] };
}

// =====================================================================
// PILATES — APARELHOS (desenho próprio: Reformer, Cadillac, Chair)
// =====================================================================

const RAIL = 26;
const BAR: V = [96, 62];
/** Reformer: trilhos, molas, barra dos pés e as polias das alças (lado da cabeça). */
const reformer: Shape[] = [
  post([-100, RAIL - 6], [116, RAIL - 6], 6),
  post([-100, 0], [-100, RAIL], 5),
  post([116, 0], [116, RAIL], 5),
  post([108, RAIL], [BAR[0], BAR[1]], 4),
  { k: "circle", c: BAR, r: 3.5, tone: "metal" },
  post([-104, RAIL], [-104, 74], 4),
  { k: "circle", c: [-104, 74], r: 4, tone: "dark" },
];
const PULLEY: V = [-104, 74];
/** carrinho sob o tronco (deitado de costas, cabeça à esquerda) */
const ON_CARRIAGE: Prop = { k: "carriage", at: "hip", y: RAIL + 4, w: 64, dx: -22 };

export function reformerFootwork(): Motion {
  const mk = (x: number): Pose => ({ hip: [x, RAIL + 12], torso: 180, armN: A(-6, -6), armF: A(-6, -6), legN: T([BAR[0] - 6, BAR[1] + 2], 1), legF: T([BAR[0] - 6, BAR[1] + 2], 1), footN: 70, footF: 70 });
  return { view: "side", tempo: 1.2, poses: [mk(40), mk(12)], scene: reformer, props: [ON_CARRIAGE] };
}

export function reformerHundred(): Motion {
  const base: Pose = { hip: [10, RAIL + 12], torso: 158, head: -22, legN: A(40, 40), legF: A(40, 40), footN: 40, footF: 40, armN: A(-4, -4), armF: A(-4, -4) };
  return { view: "side", tempo: 0.35, poses: [base, { ...base, armN: A(8, 8), armF: A(8, 8) }], scene: reformer, props: [ON_CARRIAGE, { k: "cable", from: PULLEY, at: "hands" }] };
}

export function feetInStraps(): Motion {
  const base: Pose = { hip: [10, RAIL + 12], torso: 180, armN: A(-6, -6), armF: A(-6, -6), legN: A(60, 60), legF: A(60, 60), footN: 60, footF: 60 };
  const frog: Pose = { ...base, legN: A(96, -20), legF: A(96, -20), footN: -20, footF: -20 };
  return { view: "side", tempo: 1.3, poses: [frog, { ...base, legN: A(38, 38), legF: A(38, 38), footN: 38, footF: 38 }], scene: reformer, props: [ON_CARRIAGE, { k: "cable", from: [116, 110], at: "feet" }] };
}

/** Prancha com as mãos na barra; o carrinho (pés) vai para trás e volta. */
export function longStretch(): Motion {
  const mk = (ax: number, b: number): Pose => {
    const ankle: V = [ax, RAIL + 12];
    const hip = add(ankle, mul(dir(b), 87));
    return { hip, torso: b, armN: T(BAR), armF: T(BAR), legN: T(ankle), legF: T(ankle), footN: -60, footF: -60 };
  };
  return { view: "side", tempo: 1.4, poses: [mk(-42, 13), mk(-62, 10)], scene: reformer, props: [{ k: "carriage", at: "feet", y: RAIL + 4, w: 64, dx: 10 }] };
}

export function elephant(): Motion {
  const mk = (fx: number, hip: V): Pose => ({ hip, torso: -46, head: -30, armN: T(BAR), armF: T(BAR), legN: T([fx, RAIL + 12]), legF: T([fx, RAIL + 12]) });
  return { view: "side", tempo: 1.4, poses: [mk(12, [40, 118]), mk(-10, [30, 112])], scene: reformer, props: [{ k: "carriage", at: "feet", y: RAIL + 4, w: 64, dx: 0 }] };
}

export function kneeStretch(): Motion {
  const mk = (hx: number, thigh: number): Pose => ({ hip: [hx, 66], torso: 12, head: -20, armN: T(BAR), armF: T(BAR), legN: A(thigh, 180), legF: A(thigh, 180), footN: 150, footF: 150 });
  return { view: "side", tempo: 1, poses: [mk(32, -96), mk(22, -122)], scene: reformer, props: [{ k: "carriage", at: "kneeN", y: RAIL + 4, w: 64, dx: -14 }] };
}

const TABLE_Y = 58;
/** Cadillac: mesa alta com estrutura de barras em cima. */
const cadillac: Shape[] = [
  { k: "line", a: [-100, TABLE_Y - 4], b: [112, TABLE_Y - 4], w: 8, tone: "bench" },
  post([-100, 0], [-100, 212], 4),
  post([112, 0], [112, 212], 4),
  post([-100, 212], [112, 212], 4),
];

export function rollDownBar(): Motion {
  const sit: Pose = { hip: [0, TABLE_Y + 10], torso: 88, armN: A(4, 4), armF: A(4, 4), legN: A(0, 0), legF: A(0, 0), footN: 90, footF: 90 };
  return {
    view: "side",
    tempo: 1.6,
    poses: [sit, { ...sit, torso: 138, head: -22, armN: A(16, 16), armF: A(16, 16) }],
    scene: cadillac,
    props: [{ k: "cable", from: [112, 150], at: "hands" }, { k: "handle", at: "hands" }],
  };
}

export function pushThrough(): Motion {
  const sit: Pose = { hip: [0, TABLE_Y + 10], torso: 92, armN: A(86, 86), armF: A(86, 86), legN: A(0, 0), legF: A(0, 0), footN: 90, footF: 90 };
  return {
    view: "side",
    tempo: 1.6,
    poses: [sit, { ...sit, torso: 42, head: -16, armN: A(30, 30), armF: A(30, 30) }],
    scene: cadillac,
    props: [{ k: "lever", pivot: [112, 212], at: "hands" }],
  };
}

export function legSprings(): Motion {
  const base: Pose = { hip: [0, TABLE_Y + 8], torso: 180, armN: A(-176, -176), armF: A(-176, -176), legN: A(84, 84), legF: A(84, 84), footN: 84, footF: 84 };
  return { view: "side", tempo: 1.3, poses: [base, { ...base, legN: A(14, 14), legF: A(14, 14), footN: 14, footF: 14 }], scene: cadillac, props: [{ k: "cable", from: [112, 200], at: "feet" }] };
}

const CHAIR_Y = 62;
const PEDAL_PIVOT: V = [26, 16];
/** Chair (Wunda): caixa com pedal na frente. */
const chair: Shape[] = [{ k: "poly", pts: [[-26, 0], [-26, CHAIR_Y], [26, CHAIR_Y], [26, 0]], tone: "bench" }];

export function chairFootwork(): Motion {
  const mk = (foot: V): Pose => ({ hip: [-4, CHAIR_Y + 10], torso: 92, armN: A(-100, -80), armF: A(-100, -80), legN: T(foot, 1), legF: T(foot, 1), footN: -20, footF: -20 });
  return { view: "side", tempo: 1.1, poses: [mk([52, 46]), mk([58, 22])], scene: chair, props: [{ k: "lever", pivot: PEDAL_PIVOT, at: "feet" }] };
}

/** Em pé de frente para a chair (pedal do lado de cá), um pé no pedal. */
export function chairStandingPump(): Motion {
  const pivot: V = [62, 16];
  const scene: Shape[] = [{ k: "poly", pts: [[62, 0], [62, CHAIR_Y], [114, CHAIR_Y], [114, 0]], tone: "bench" }];
  const mk = (foot: V): Pose => stand({ hip: [0, 95], torso: 84, legF: T([0, ANK]), legN: T(foot, 1), footN: -10, armN: A(-60, -10), armF: A(-60, -10) });
  return { view: "side", tempo: 1.1, poses: [mk([34, 46]), mk([30, 24])], scene, props: [{ k: "lever", pivot, at: "footN" }] };
}

/** Subida no banco/chair: um pé em cima, sobe até ficar em pé e desce. */
export function stepUp({ h = CHAIR_Y, scene = chair }: { h?: number; scene?: Shape[] } = {}): Motion {
  const low = stand({ hip: [-14, 92], torso: 80, legN: T([6, h + ANK], 1), legF: T([-30, ANK]), armN: A(-60, -30), armF: A(-110, -90) });
  const high = stand({ hip: [2, h + 92], torso: 88, legN: T([6, h + ANK]), legF: A(-80, -100), footF: -40, armN: A(-110, -90), armF: A(-60, -30) });
  return { view: "side", tempo: 1.2, poses: [low, high], scene };
}

// =====================================================================
// PILATES — LEVA 2 (solo + Reformer, pedido do Rafael em 26/11)
// =====================================================================

const ARMS_DOWN = A(-4, -4);
/** pernas em mesa (deitado de costas): coxa para cima, canela paralela ao chão */
const TABLE_LEG = A(90, 0);
/** mãos atrás da cabeça, deitado (o HANDS_HEAD do crunch encosta o cotovelo no chão) */
const SUP_HEAD = R(-34, 140);
const curlUp = (o: Partial<Pose> = {}): Pose => sup({ torso: 156, arch: 30, head: -22, armN: ARMS_DOWN, armF: ARMS_DOWN, ...o });
/** de costas apoiado nos ombros, quadril no alto (Rollover, Jackknife, Scissors) */
const overHead = (torso: number, hipY: number, o: Partial<Pose> = {}): Pose => {
  const hip = add([-26, 12], mul(dir(torso), -46));
  return { hip: [hip[0], Math.max(hip[1], hipY)], torso, arch: 24, head: 180 - torso + 8, armN: A(-2, -2), armF: A(-2, -2), legN: A(90, 90), legF: A(90, 90), footN: 90, footF: 90, ...o };
};
const legs = (a: number, b = a): Pick<Pose, "legN" | "legF" | "footN" | "footF"> => ({ legN: A(a, a), legF: A(b, b), footN: a, footF: b });

export function singleStraightLeg(): Motion {
  const base = curlUp({ armN: A(40, 50), armF: A(40, 50) });
  return { view: "side", loop: 1.3, scene: MAT, poses: [{ ...base, ...legs(100, 14) }, { ...base, ...legs(14, 100) }] };
}

export function crissCross(): Motion {
  const base = curlUp({ torso: 150, arch: 34, armN: SUP_HEAD, armF: SUP_HEAD });
  return { view: "side", loop: 1.6, scene: MAT, poses: [{ ...base, legN: A(112, -10), legF: A(20, 20), footN: 0, footF: 20 }, { ...base, legN: A(20, 20), legF: A(112, -10), footN: 20, footF: 0 }] };
}

export function openLegRocker(): Motion {
  const v = (hip: V, torso: number, lg: number): Pose => {
    const p: Pose = { hip, torso, arch: 26, head: -16, ...legs(lg), armN: A(0, 0), armF: A(0, 0) };
    const ank = at(p, (s) => s.legN.end);
    return { ...p, armN: T(ank, -1), armF: T(ank, -1) };
  };
  return { view: "side", tempo: 0.9, scene: MAT, poses: [v([0, 12], 118, 56), v([-6, 24], 160, 100), v([-14, 40], 198, 140)] };
}

export function corkscrew(): Motion {
  const base = sup({ armN: ARMS_DOWN, armF: ARMS_DOWN });
  return { view: "side", loop: 2.6, scene: MAT, poses: [90, 104, 76, 58, 76].map((a) => ({ ...base, ...legs(a), hip: [0, a < 80 ? 12 : 14] as V })) };
}

export function rollover(): Motion {
  const flat = sup({ armN: ARMS_DOWN, armF: ARMS_DOWN, ...legs(90) });
  return { view: "side", tempo: 1.6, scene: MAT, poses: [flat, overHead(226, 0, legs(150)), overHead(250, 0, legs(192))] };
}

export function jackknife(): Motion {
  return { view: "side", tempo: 1.4, scene: MAT, poses: [overHead(250, 0, legs(192)), overHead(262, 0, { ...legs(86), arch: 6 })] };
}

export function neckPull(): Motion {
  const base = sup({ armN: SUP_HEAD, armF: SUP_HEAD });
  return { view: "side", tempo: 1.8, scene: MAT, poses: [base, { ...base, torso: 128, arch: 44, head: -24 }, { ...base, torso: 56, arch: 50, head: -18 }, { ...base, torso: 90, arch: 0, head: 0 }] };
}

function inverted(): Pose {
  const p = overHead(246, 0);
  const hands = add(p.hip, [-6, -16]);
  return { ...p, armN: T(hands, 1), armF: T(hands, 1), arch: 10 };
}

export function scissors(): Motion {
  const p = inverted();
  return { view: "side", loop: 1.4, scene: MAT, poses: [{ ...p, ...legs(140, 46) }, { ...p, ...legs(46, 140) }] };
}

export function bicycle(): Motion {
  const p = inverted();
  const a: Pose = { ...p, legN: A(150, 40), legF: A(48, 48), footN: 40, footF: 48 };
  const b: Pose = { ...p, legN: A(48, 48), legF: A(150, 40), footN: 48, footF: 40 };
  return { view: "side", loop: 1.6, scene: MAT, poses: [a, { ...p, legN: A(110, 110), legF: A(70, 0) }, b, { ...p, legN: A(70, 0), legF: A(110, 110) }] };
}

/** Sentado de frente, pernas esticadas para a câmera, braços abertos: o giro aparece no escorço dos braços (3D feito à mão). */
export function spineTwist(): Motion {
  const sit = fseat({ hip: [0, 16], legN: A(-96, -96, [0.12, 0.12]), legF: A(-84, -84, [0.12, 0.12]), armN: A(180, 180), armF: A(0, 0) });
  const turn: Pose = { ...sit, tfs: 1, armN: A(176, 176, [0.45, 0.45]), armF: A(4, 4, [0.45, 0.45]), head: 10 };
  return { view: "front", legsFront: true, tempo: 1.2, poses: [sit, turn] };
}

export function doubleLegKick(): Motion {
  const back = (p: Pose) => T(add(at(p, (s) => s.pelvis), [8, 10]), -1);
  const bent = prone({ hip: [0, 12], torso: 6, legN: A(180, 64), legF: A(180, 64), footN: 64, footF: 64 });
  const lift = prone({ hip: [0, 12], torso: 26, arch: -24, head: 12, armN: A(186, 186), armF: A(186, 186), legN: A(176, 176), legF: A(176, 176) });
  return { view: "side", tempo: 1.1, scene: MAT, poses: [{ ...bent, armN: back(bent), armF: back(bent) }, lift] };
}

export function swanDive(): Motion {
  const fwd = prone({ hip: [0, 16], torso: 2, arch: -34, head: 16, armN: A(24, 24), armF: A(24, 24), legN: A(158, 158), legF: A(158, 158), footN: 158, footF: 158 });
  const backP = prone({ hip: [0, 14], torso: 34, arch: -34, head: 16, armN: A(30, 30), armF: A(30, 30), legN: A(182, 182), legF: A(182, 182) });
  return { view: "side", tempo: 0.7, scene: MAT, poses: [backP, fwd] };
}

export function hipTwist(): Motion {
  const base: Pose = { hip: [0, 12], torso: 122, head: -10, armN: T([-34, 6]), armF: T([-34, 6]), ...legs(52) };
  return { view: "side", loop: 2.4, scene: MAT, poses: [52, 70, 52, 32].map((a) => ({ ...base, ...legs(a) })) };
}

export function legPullBack(): Motion {
  const ank: V = [40, 9];
  const b = 166;
  const hip = add(ank, mul(dir(b), 87));
  const S = add(hip, mul(dir(b), 46));
  const p: Pose = { hip, torso: b, head: 14, armN: T([S[0] + 2, 6]), armF: T([S[0] + 2, 6]), legN: T(ank), legF: T(ank), footN: 30, footF: 30 };
  return { view: "side", tempo: 1.1, scene: MAT, poses: [p, { ...p, legF: A(68, 68), footF: 68 }] };
}

/** Vista de frente, deitado de lado (cabeça à esquerda da tela). */
const SIDE_FEET: V = [86, 8];
export function sideBend(): Motion {
  const t = 157;
  const hip = add(SIDE_FEET, mul(dir(t), 87));
  const S = add(hip, mul(dir(t), 46));
  const hand: V = [S[0], 6];
  const sit: Pose = { hip: [0, 13], torso: 128, legN: T(SIDE_FEET, 1), legF: T(SIDE_FEET, 1), footN: 0, footF: 0, armN: T(hand, 1), armF: A(-50, -40) };
  const up: Pose = { ...sit, hip, torso: t, armF: A(150, 150) };
  return { view: "front", tempo: 1.5, poses: [sit, up] };
}

export function boomerang(): Motion {
  const sit: Pose = { hip: [0, 12], torso: 88, armN: T([-6, 6]), armF: T([-6, 6]), ...legs(0), footN: 90, footF: 90 };
  const v: Pose = { hip: [0, 12], torso: 122, head: -6, ...legs(50), armN: A(200, 200), armF: A(200, 200) };
  return { view: "side", tempo: 2, scene: MAT, poses: [sit, overHead(250, 0, legs(192)), v, { ...v, ...legs(4), torso: 44, arch: 40, armN: A(-30, -30), armF: A(-30, -30) }] };
}

export function seal(): Motion {
  const tuck = (hip: V, torso: number): Pose => ({ hip, torso, arch: 50, head: -24, legN: A(torso - 62, torso - 128), legF: A(torso - 62, torso - 128), armN: A(torso - 96, torso - 120), armF: A(torso - 96, torso - 120), footN: torso - 128, footF: torso - 128 });
  return { view: "side", tempo: 0.8, scene: MAT, poses: [tuck([0, 16], 108), tuck([-6, 26], 150), tuck([-14, 42], 186)] };
}

export function crab(): Motion {
  const tuck = (hip: V, torso: number): Pose => ({ hip, torso, arch: 50, head: -24, legN: A(torso - 62, torso - 214), legF: A(torso - 62, torso - 214), armN: A(torso - 104, torso - 50), armF: A(torso - 104, torso - 50), footN: torso - 120, footF: torso - 120 });
  // na frente: ajoelhado, o topo da cabeça toca o colchonete
  const k: Pose = { hip: [0, 50], torso: -30, arch: 56, head: -34, legN: A(-70, 180), legF: A(-70, 180), footN: 180, footF: 180, armN: HANG, armF: HANG };
  const foot = at(k, (s) => s.legN.end);
  const head: Pose = { ...k, armN: T(foot, 1), armF: T(foot, 1) };
  return { view: "side", tempo: 1, scene: MAT, poses: [tuck([-14, 42], 186), tuck([0, 16], 112), head] };
}

export function rocking(): Motion {
  const bow = (hip: V, torso: number, thigh: number): Pose => {
    const p = prone({ hip, torso, arch: -36, head: 18, legN: A(thigh, 30), legF: A(thigh, 30), footN: 30, footF: 30 });
    const ank = at(p, (s) => s.legN.end);
    return { ...p, armN: T(ank, -1), armF: T(ank, -1) };
  };
  return { view: "side", tempo: 0.7, scene: MAT, poses: [bow([0, 12], 44, 150), bow([0, 14], 22, 168)] };
}

export function controlBalance(): Motion {
  const p = overHead(256, 0);
  const a: Pose = { ...p, legN: A(206, 206), legF: A(92, 92), footN: 206, footF: 92 };
  const ank = at(a, (s) => s.legN.end);
  const b: Pose = { ...p, legF: A(206, 206), legN: A(92, 92), footF: 206, footN: 92 };
  const ankB = at(b, (s) => s.legF.end);
  return { view: "side", loop: 2, scene: MAT, poses: [{ ...a, armN: T(ank, 1), armF: T(ank, 1) }, { ...b, armN: T(ankB, 1), armF: T(ankB, 1) }] };
}

export function pilatesPushUp(): Motion {
  const st = stand({});
  const fold = stand({ hip: [-8, 92], torso: -66, arch: 56, head: -30, armN: T([14, 6]), armF: T([14, 6]) });
  const top = pushUp({}).poses[0];
  const bot = pushUp({ close: true }).poses[1] ?? top;
  return { view: "side", tempo: 1.6, poses: [st, fold, top, bot] };
}

const KNEES_UP = (o: Partial<Pose> = {}): Pose => sup({ armN: ARMS_DOWN, armF: ARMS_DOWN, legN: T([40, ANK], 1), legF: T([40, ANK], 1), footN: 0, footF: 0, ...o });

export function pelvicCurl(): Motion {
  const flat = KNEES_UP();
  const top: Pose = { hip: [0, 40], torso: 212, armN: A(-8, -8), armF: A(-8, -8), legN: T([40, ANK], 1), legF: T([40, ANK], 1) };
  return { view: "side", tempo: 1.8, scene: MAT, poses: [flat, { ...flat, hip: [0, 22], torso: 196, arch: 24 }, top] };
}

export function chestLift(): Motion {
  const flat = KNEES_UP({ armN: SUP_HEAD, armF: SUP_HEAD });
  return { view: "side", tempo: 1.2, scene: MAT, poses: [flat, { ...flat, torso: 152, arch: 26, head: -16 }] };
}

export function toeTaps(): Motion {
  const base = sup({ armN: ARMS_DOWN, armF: ARMS_DOWN, legN: TABLE_LEG, legF: TABLE_LEG, footN: 0, footF: 0 });
  const tap: Partial<Pose> = { legF: A(34, -48), footF: -10 };
  return { view: "side", loop: 1.8, scene: MAT, poses: [base, { ...base, ...tap }, base, { ...base, legN: A(34, -48), footN: -10 }] };
}

export function deadBug(): Motion {
  const base = sup({ armN: A(90, 90), armF: A(90, 90), legN: TABLE_LEG, legF: TABLE_LEG, footN: 0, footF: 0 });
  return { view: "side", loop: 2.2, scene: MAT, poses: [base, { ...base, armN: A(172, 172), legF: A(8, 8), footF: 8 }, base, { ...base, armF: A(172, 172), legN: A(8, 8), footN: 8 }] };
}

export function halfRollBack(): Motion {
  const sit: Pose = { hip: [0, 12], torso: 90, armN: A(4, 4), armF: A(4, 4), legN: T([40, ANK], 1), legF: T([40, ANK], 1), footN: 0, footF: 0 };
  return { view: "side", tempo: 1.6, scene: MAT, poses: [sit, { ...sit, hip: [-4, 12], torso: 132, arch: 46, head: -22 }] };
}

export function standingRollDown(): Motion {
  const st = stand({});
  return { view: "side", tempo: 2, poses: [st, stand({ torso: 30, arch: 40, head: -40 }), stand({ hip: [-6, 94], torso: -54, arch: 50, head: -30 })] };
}

/** De lado no colchonete, visto de frente: cabeça à esquerda, apoiada no braço de baixo. */
const lyingSide = (o: Partial<Pose> = {}): Pose => ({ hip: [0, 22], torso: 180, head: 0, armN: A(178, 90), armF: A(-20, -10), legN: A(-2, -2), legF: A(-1, -1), footN: 0, footF: 0, ...o });

export function sideLegLift(): Motion {
  const base = lyingSide();
  return { view: "front", tempo: 1.1, poses: [base, { ...base, legF: A(30, 30), footF: 30 }] };
}

export function innerThighLift(): Motion {
  const base = lyingSide({ legF: T([34, 8], 1), footF: 0 });
  return { view: "front", tempo: 1, poses: [base, { ...base, legN: A(16, 16), footN: 16 }] };
}

export function clamshell(): Motion {
  // de frente para a barriga: coxas vêm para a câmera (encurtadas); abrir o joelho de cima é subir no plano da tela
  const bent = lyingSide({ legN: A(-8, 2, [0.5, 0.85]), legF: A(-8, 2, [0.5, 0.85]), footN: 2, footF: 2 });
  const foot = at(bent, (s) => s.legN.end, "front");
  return { view: "front", tempo: 1.1, poses: [bent, { ...bent, legF: { to: foot, bend: 1, fs: [0.5, 0.85] } }] };
}

export function kneelingSideKick(): Motion {
  const hip: V = [0, 58];
  const base: Pose = { hip, torso: 136, head: 10, armN: T([-44, 6]), armF: A(150, -50), legN: A(-90, -90, [1, 0.15]), legF: A(-4, -4), footN: 0, footF: 0 };
  return { view: "front", tempo: 1, poses: [base, { ...base, legF: A(-4, -4, [0.55, 0.55]) }, { ...base, legF: A(8, 8) }] };
}

export function birdDog(): Motion {
  const base = quad({ torso: 4 });
  return { view: "side", loop: 2.4, poses: [base, { ...base, armN: A(4, 4), legF: A(180, 180), footF: 180 }, base, { ...base, armF: A(4, 4), legN: A(180, 180), footN: 180 }] };
}

export function sidePlank(): Motion {
  // de frente o ombro de baixo fica 18 cm abaixo do eixo: inclinação suficiente para o braço caber
  const t = 161;
  const hip = add(SIDE_FEET, mul(dir(t), 87));
  const S = add(hip, mul(dir(t), 46));
  const p: Pose = { hip, torso: t, armN: A(-92, 0), armF: A(-12, -12), legN: T(SIDE_FEET), legF: T(SIDE_FEET), footN: 0, footF: 0 };
  void S;
  return { view: "front", hold: true, poses: [p] };
}

export function doubleLegLift(): Motion {
  const base = sup({ armN: SUP_HEAD, armF: SUP_HEAD });
  return { view: "side", tempo: 1.5, scene: MAT, poses: [{ ...base, ...legs(90) }, { ...base, ...legs(36) }] };
}

export function supineSpineTwist(): Motion {
  const base = sup({ armN: A(-176, -176), armF: A(-176, -176), legN: TABLE_LEG, legF: TABLE_LEG, footN: 0, footF: 0 });
  return { view: "side", loop: 2.6, scene: MAT, poses: [base, { ...base, legN: A(70, 0, [0.55, 1]), legF: A(70, 0, [0.55, 1]) }, base, { ...base, legN: A(70, 0, [0.55, 1]), legF: A(70, 0, [0.55, 1]), hip: [0, 13] }] };
}

// ---------- Reformer ----------
const ON_BOARD = (x: number): Pose => ({ hip: [x, RAIL + 12], torso: 180, armN: A(-6, -6), armF: A(-6, -6), legN: T([BAR[0] - 6, BAR[1] + 2], 1), legF: T([BAR[0] - 6, BAR[1] + 2], 1), footN: 70, footF: 70 });

export function reformerRunning(): Motion {
  const base = ON_BOARD(9);
  const a: Pose = { ...base, legN: T([BAR[0] - 4, BAR[1] - 2], 1), footN: 112, legF: T([BAR[0] - 10, BAR[1] + 6], 1), footF: 40 };
  const b: Pose = { ...base, legF: T([BAR[0] - 4, BAR[1] - 2], 1), footF: 112, legN: T([BAR[0] - 10, BAR[1] + 6], 1), footN: 40 };
  return { view: "side", loop: 0.9, poses: [a, b], scene: reformer, props: [ON_CARRIAGE] };
}

export function reformerBridging(): Motion {
  const mk = (x: number): Pose => ({ ...ON_BOARD(x), hip: [x, 56], torso: 202, arch: 14 });
  return { view: "side", tempo: 1.4, poses: [ON_BOARD(34), mk(34), mk(14)], scene: reformer, props: [{ k: "carriage", at: "back", y: RAIL + 4, w: 64, dx: -4 }] };
}

const tableReformer = (o: Partial<Pose> = {}): Pose => ({ hip: [10, RAIL + 12], torso: 180, legN: TABLE_LEG, legF: TABLE_LEG, footN: 0, footF: 0, armN: A(90, 90), armF: A(90, 90), ...o });
const STRAPS: Prop = { k: "cable", from: PULLEY, at: "hands" };

export function armsSupine(): Motion {
  const up = tableReformer();
  return { view: "side", tempo: 1.2, poses: [up, { ...up, armN: A(-4, -4), armF: A(-4, -4) }], scene: reformer, props: [ON_CARRIAGE, STRAPS] };
}

export function coordination(): Motion {
  const tuck = tableReformer({ legN: A(120, -10), legF: A(120, -10), armN: A(60, -10), armF: A(60, -10) });
  const out: Pose = { ...tuck, torso: 158, arch: 26, head: -22, armN: A(-6, -6), armF: A(-6, -6), ...legs(36) };
  return { view: "side", tempo: 1.3, poses: [tuck, out], scene: reformer, props: [ON_CARRIAGE, STRAPS] };
}

export function shortSpine(): Motion {
  const start: Pose = { hip: [10, RAIL + 12], torso: 180, armN: A(-6, -6), armF: A(-6, -6), ...legs(45) };
  const S: V = [-36, RAIL + 12];
  const over = (t: number, o: Partial<Pose>): Pose => ({ ...start, hip: add(S, mul(dir(t), -46)), torso: t, arch: 20, head: -28, ...o });
  return { view: "side", tempo: 1.8, poses: [start, over(228, legs(176)), over(228, { legN: A(150, -40), legF: A(150, -40), footN: -40, footF: -40 })], scene: reformer, props: [{ k: "carriage", at: "back", y: RAIL + 4, w: 64, dx: 0 }, { k: "cable", from: [116, 110], at: "feet" }] };
}

export function backstroke(): Motion {
  const curlP = tableReformer({ torso: 158, arch: 26, head: -22, legN: A(120, -10), legF: A(120, -10), armN: A(70, 160), armF: A(70, 160) });
  const up: Pose = { ...curlP, armN: A(92, 92), armF: A(92, 92), ...legs(86) };
  const open: Pose = { ...curlP, armN: A(-6, -6), armF: A(-6, -6), ...legs(40) };
  return { view: "side", tempo: 1.4, poses: [curlP, up, open], scene: reformer, props: [ON_CARRIAGE, STRAPS] };
}

export function reformerTeaser(): Motion {
  const v: Pose = { hip: [16, RAIL + 12], torso: 122, head: -6, ...legs(48), armN: A(48, 48), armF: A(48, 48) };
  return { view: "side", tempo: 1.6, poses: [v, { ...v, torso: 158, arch: 40, head: -24, armN: A(40, 40), armF: A(40, 40) }], scene: reformer, props: [ON_CARRIAGE, STRAPS] };
}

export function semiCircle(): Motion {
  const up: Pose = { hip: [44, 72], torso: 212, arch: -20, head: -10, armN: T([0, RAIL + 18]), armF: T([0, RAIL + 18]), legN: T([BAR[0] - 4, BAR[1] + 4], 1), legF: T([BAR[0] - 4, BAR[1] + 4], 1), footN: 70, footF: 70 };
  const low: Pose = { ...up, hip: [30, 50], torso: 200, arch: 34 };
  return { view: "side", tempo: 1.8, poses: [up, low], scene: reformer, props: [{ k: "carriage", at: "hip", y: RAIL + 4, w: 64, dx: -30 }] };
}

export function stomachMassage(): Motion {
  const mk = (x: number, foot: number): Pose => ({ hip: [x, RAIL + 14], torso: 104, arch: 44, head: -22, armN: T([x - 16, RAIL + 10]), armF: T([x - 16, RAIL + 10]), legN: T([BAR[0] - 4, BAR[1] + 4], 1), legF: T([BAR[0] - 4, BAR[1] + 4], 1), footN: foot, footF: foot });
  return { view: "side", tempo: 1.1, poses: [mk(40, 60), mk(14, 30)], scene: reformer, props: [{ k: "carriage", at: "hip", y: RAIL + 4, w: 64, dx: 8 }] };
}

/** Caixa curta sobre o carrinho; os pés presos na alça perto da barra. */
const BOX_Y = RAIL + 26;
const shortBox: Shape[] = [...reformer, { k: "poly", pts: [[-10, RAIL + 4], [-10, BOX_Y], [46, BOX_Y], [46, RAIL + 4]], tone: "pad" }];
const onBox = (o: Partial<Pose> = {}): Pose => ({ hip: [12, BOX_Y + 10], torso: 90, legN: T([84, BAR[1] - 8], 1), legF: T([84, BAR[1] - 8], 1), footN: 10, footF: 10, armN: A(-10, 150), armF: A(-10, 150), ...o });

export function shortBoxRound(): Motion {
  const up = onBox();
  return { view: "side", tempo: 1.5, poses: [up, { ...up, torso: 140, arch: 54, head: -26 }], scene: shortBox };
}

export function shortBoxFlat(): Motion {
  const up = onBox({ armN: A(92, 92), armF: A(92, 92) });
  return { view: "side", tempo: 1.4, poses: [up, { ...up, torso: 134, armN: A(136, 136), armF: A(136, 136) }], scene: shortBox };
}

export function shortBoxTwist(): Motion {
  const up = onBox({ armN: A(0, 0, [0.35, 0.35]), armF: A(180, 180, [0.35, 0.35]) });
  const turn: Pose = { ...up, armN: A(0, 0), armF: A(180, 180) };
  return { view: "side", tempo: 1.4, poses: [up, turn, { ...turn, torso: 124, armN: A(34, 34), armF: A(214, 214) }], scene: shortBox };
}

export function shortBoxSideOver(): Motion {
  // de frente: sentado de lado na caixa, inclina para o lado de fora e volta
  const hands = A(140, -60);
  const up = fseat({ hip: [0, BOX_Y + 10], armN: hands, armF: A(40, 240) });
  const scene: Shape[] = [{ k: "poly", pts: [[-22, 0], [-22, BOX_Y], [22, BOX_Y], [22, 0]], tone: "pad" }];
  return { view: "front", tempo: 1.6, poses: [up, { ...up, torso: 140, head: -10 }], scene };
}

/** Caixa comprida (de bruços, cabeça para as alças). */
const LONG_Y = RAIL + 22;
const longBox: Shape[] = [...reformer, { k: "poly", pts: [[-50, RAIL + 4], [-50, LONG_Y], [40, LONG_Y], [40, RAIL + 4]], tone: "pad" }];
const proneBox = (o: Partial<Pose> = {}): Pose => ({ hip: [24, LONG_Y + 11], torso: 176, head: 0, legN: A(2, 2), legF: A(2, 2), footN: 0, footF: 0, armN: A(200, 200), armF: A(200, 200), ...o });

export function pullingStraps(): Motion {
  const a = proneBox();
  return { view: "side", tempo: 1.3, poses: [a, { ...a, torso: 166, arch: 20, head: -14, armN: A(354, 354), armF: A(354, 354) }], scene: longBox, props: [STRAPS] };
}

export function tPull(): Motion {
  const a = proneBox({ armN: A(268, 268, [0.35, 0.35]), armF: A(268, 268, [0.35, 0.35]) });
  return { view: "side", tempo: 1.3, poses: [a, { ...a, torso: 164, arch: 22, head: -14, armN: A(350, 350, [0.6, 0.6]), armF: A(350, 350, [0.6, 0.6]) }], scene: longBox, props: [STRAPS] };
}

/** Ajoelhado no carrinho; alças vindo da frente (Chest Expansion) ou de trás (Kneeling Arms). */
const kneelOn = (o: Partial<Pose> = {}): Pose => ({ hip: [0, RAIL + 12 + 44], torso: 90, legN: A(-90, 180), legF: A(-90, 180), footN: 180, footF: 180, armN: HANG, armF: HANG, ...o });

export function chestExpansion(): Motion {
  const a = kneelOn({ armN: A(-40, -40), armF: A(-40, -40) });
  return { view: "side", tempo: 1.4, poses: [a, { ...a, armN: A(-112, -112), armF: A(-112, -112), head: 0 }], scene: reformer, props: [{ k: "carriage", at: "kneeN", y: RAIL + 4, w: 64, dx: 0 }, { k: "cable", from: [116, 74], at: "hands" }] };
}

export function kneelingArms(): Motion {
  const a = kneelOn({ armN: A(-104, -104), armF: A(-104, -104) });
  return { view: "side", tempo: 1.3, poses: [a, { ...a, armN: A(0, 0), armF: A(0, 0) }], scene: reformer, props: [{ k: "carriage", at: "kneeN", y: RAIL + 4, w: 64, dx: 0 }, STRAPS] };
}

export function reformerMermaid(): Motion {
  // de frente: sentado de lado no carrinho, mão na barra (à direita da tela); empurra e inclina por cima
  const Y = RAIL + 8;
  const scene: Shape[] = [post([-60, Y - 2], [60, Y - 2], 6), post([90, 0], [90, 62], 4), { k: "circle", c: [90, 64], r: 3.5, tone: "metal" }];
  const base = fseat({ hip: [-6, Y + 8], legN: A(196, -10, [0.8, 0.8]), legF: A(200, -6, [0.6, 0.6]), armN: A(170, 120), armF: T([58, 64]) });
  const over: Pose = { ...base, hip: [6, Y + 8], torso: 52, head: -10, armN: A(30, 14), armF: T([84, 64]) };
  return { view: "front", legsFront: true, tempo: 1.8, poses: [base, over], scene };
}

export function upStretch(): Motion {
  return { view: "side", tempo: 1.5, poses: [elephant().poses[0], longStretch().poses[1]], scene: reformer, props: [{ k: "carriage", at: "feet", y: RAIL + 4, w: 64, dx: 6 }] };
}

export function downStretch(): Motion {
  const mk = (hx: number, thigh: number): Pose => ({ hip: [hx, 66], torso: 34, arch: -40, head: 20, armN: T(BAR), armF: T(BAR), legN: A(thigh, 180), legF: A(thigh, 180), footN: 160, footF: 160 });
  return { view: "side", tempo: 1.3, poses: [mk(40, -84), mk(26, -116)], scene: reformer, props: [{ k: "carriage", at: "kneeN", y: RAIL + 4, w: 64, dx: -14 }] };
}

export function sideSplits(): Motion {
  // de frente: um pé na plataforma (esquerda) e o outro no carrinho (direita), que desliza para fora
  const Y = RAIL + 4;
  const scene: Shape[] = [post([-110, Y - 3], [110, Y - 3], 6), post([-110, 0], [-110, Y], 5), post([110, 0], [110, Y], 5)];
  const mk = (x: number, h: number): Pose => fstand({ hip: [x / 2 - 20, h + Y], legN: T([-40, Y + ANK]), legF: T([x, Y + ANK]), armN: A(-150, -150), armF: A(-30, -30) });
  return { view: "front", tempo: 1.4, poses: [mk(4, 92), mk(44, 82)], scene, props: [{ k: "carriage", at: "footF", y: Y, w: 40, dx: 0 }] };
}

const PLATFORM: Shape[] = [...reformer, { k: "poly", pts: [[100, RAIL], [100, RAIL + 6], [128, RAIL + 6], [128, RAIL]], tone: "pad" }];
export function frontSplits(): Motion {
  const foot: V = [112, RAIL + 6 + ANK];
  const mk = (hip: V, thigh: number): Pose => ({ hip, torso: 96, armN: T(BAR, -1), armF: T(BAR, -1), legN: T(foot, 1), legF: A(thigh, 180), footN: 0, footF: 180 });
  return { view: "side", tempo: 1.5, poses: [mk([66, RAIL + 82], -102), mk([50, RAIL + 60], -132)], scene: PLATFORM, props: [{ k: "carriage", at: "kneeN", y: RAIL + 4, w: 64, dx: -20 }] };
}

export function reformerLunge(): Motion {
  const foot: V = [112, RAIL + 6 + ANK];
  const mk = (hip: V, back: number): Pose => ({ hip, torso: 84, armN: A(-60, -10), armF: A(-60, -10), legN: T(foot, 1), legF: T([back, RAIL + 12]), footN: 0, footF: -40 });
  return { view: "side", tempo: 1.4, poses: [mk([74, RAIL + 92], 40), mk([64, RAIL + 66], 4)], scene: PLATFORM, props: [{ k: "carriage", at: "footF", y: RAIL + 4, w: 64, dx: -10 }] };
}

const jumpScene: Shape[] = [post([-100, RAIL - 6], [116, RAIL - 6], 6), post([-100, 0], [-100, RAIL], 5), post([116, 0], [116, RAIL], 5), post([104, RAIL], [104, RAIL + 60], 7), post([-104, RAIL], [-104, 74], 4)];
export function jumpboard(): Motion {
  const bent: Pose = { ...ON_BOARD(40), legN: T([98, RAIL + 22], 1), legF: T([98, RAIL + 22], 1), footN: 90, footF: 90 };
  const air: Pose = { ...ON_BOARD(4), ...legs(10), footN: 70, footF: 70 };
  return { view: "side", tempo: 0.7, poses: [bent, air], scene: jumpScene, props: [ON_CARRIAGE] };
}

// =====================================================================
// PILATES — LEVA 3 (Cadillac, Chair e Barrel, 26/11)
// =====================================================================

const TOP = 212;
const ON_TABLE = TABLE_Y + 8;
/** barra de empurrar do Cadillac, presa embaixo no poste do lado da cabeça */
const PT_PIVOT: V = [112, TABLE_Y];

export function cadTower(): Motion {
  // deitado de costas com a cabeça para a barra (à direita), pés nela
  const bar = (a: number): V => add(PT_PIVOT, mul(dir(a), 80));
  const flat: Pose = { hip: [30, ON_TABLE], torso: 0, armN: A(176, 176), armF: A(176, 176), legN: T(bar(122), -1), legF: T(bar(122), -1), footN: 30, footF: 30 };
  const up: Pose = { ...flat, hip: [22, 92], torso: -24, arch: 30, head: 20, armN: A(-170, -170), armF: A(-170, -170), legN: T(bar(104), -1), legF: T(bar(104), -1), footN: 100, footF: 100 };
  return { view: "side", tempo: 1.8, poses: [flat, up], scene: cadillac, props: [{ k: "lever", pivot: PT_PIVOT, at: "feet" }] };
}

export function cadMonkey(): Motion {
  const P: V = [92, 150];
  const mk = (hip: V, torso: number, arch: number): Pose => ({ hip, torso, arch, head: -20, armN: T(P), armF: T(P), legN: T([P[0] - 6, P[1] - 2], -1), legF: T([P[0] - 6, P[1] - 2], -1), footN: 60, footF: 60 });
  return { view: "side", tempo: 1.6, poses: [mk([20, ON_TABLE + 4], 4, 30), mk([8, ON_TABLE + 24], 10, 50)], scene: [...cadillac, post([60, 150], [112, 150], 4)] };
}

export function cadBreathing(): Motion {
  const flat: Pose = { hip: [0, ON_TABLE], torso: 180, armN: A(-4, -4), armF: A(-4, -4), ...legs(62) };
  return { view: "side", tempo: 1.8, poses: [flat, { ...flat, hip: [0, ON_TABLE + 26], torso: 200, ...legs(52) }], scene: cadillac, props: [{ k: "cable", from: [112, TOP - 10], at: "feet" }] };
}

export function cadArmSprings(): Motion {
  const up: Pose = { hip: [0, ON_TABLE], torso: 180, armN: A(90, 90), armF: A(90, 90), ...legs(0), footN: 80, footF: 80 };
  return { view: "side", tempo: 1.2, poses: [up, { ...up, armN: A(-4, -4), armF: A(-4, -4) }], scene: cadillac, props: [{ k: "cable", from: [-100, 150], at: "hands" }] };
}

export function cadStandingArms(): Motion {
  const scene: Shape[] = [post([-50, 0], [-50, TOP], 4), post([-64, 1.5], [-36, 1.5], 3)];
  const bent = stand({ armN: A(-130, -8), armF: A(-130, -8) });
  return { view: "side", tempo: 1.2, poses: [bent, { ...bent, armN: A(4, 4), armF: A(4, 4) }], scene, props: [{ k: "cable", from: [-50, 140], at: "hands" }] };
}

export function cadSideLegSprings(): Motion {
  // de frente, deitado de lado na mesa: a perna de cima desce contra a mola
  const Y = TABLE_Y;
  const scene: Shape[] = [{ k: "line", a: [-100, Y - 4], b: [112, Y - 4], w: 8, tone: "bench" }, post([-100, 0], [-100, TOP], 4), post([112, 0], [112, TOP], 4), post([-100, TOP], [112, TOP], 4)];
  const up = lyingSide({ hip: [0, Y + 22], legF: A(40, 40), footF: 40 });
  return { view: "front", tempo: 1.2, poses: [up, { ...up, legF: A(0, 0), footF: 0 }], scene, props: [{ k: "cable", from: [80, TOP], at: "footF" }] };
}

export function cadCatStretch(): Motion {
  const mk = (torso: number, arch: number, head: number, hand: V): Pose => ({ hip: [0, ON_TABLE + 44], torso, arch, head, armN: T(hand), armF: T(hand), legN: A(-90, 180), legF: A(-90, 180), footN: 180, footF: 180 });
  return { view: "side", tempo: 1.6, poses: [mk(20, 60, -40, [62, 112]), mk(8, 0, 0, [78, 106])], scene: cadillac, props: [{ k: "lever", pivot: PT_PIVOT, at: "hands" }] };
}

export function cadTeaser(): Motion {
  const v: Pose = { hip: [0, ON_TABLE], torso: 122, head: -6, ...legs(50), armN: T([46, 150]), armF: T([46, 150]) };
  return { view: "side", tempo: 1.6, poses: [v, { ...v, torso: 154, arch: 40, head: -24, armN: T([22, 140]), armF: T([22, 140]) }], scene: cadillac, props: [{ k: "lever", pivot: [112, TOP], at: "hands" }] };
}

export function cadThighStretch(): Motion {
  const knee: V = [10, TABLE_Y + 6];
  const mk = (lean: number): Pose => {
    const hip = add(knee, mul(dir(90 + lean), 44));
    return { hip, torso: 90 + lean, armN: A(lean - 4, lean - 4), armF: A(lean - 4, lean - 4), legN: A(-90 + lean, 180), legF: A(-90 + lean, 180), footN: 180, footF: 180 };
  };
  return { view: "side", tempo: 1.5, poses: [mk(0), mk(24)], scene: cadillac, props: [{ k: "cable", from: [112, 140], at: "hands" }] };
}

// ---------- Chair: pedal do lado de lá (esquerda) para quem trabalha de frente para ele ----------
const PEDAL_L: V = [-26, 16];
const pedalL = (at: "hands" | "feet" | "footN" | "handF"): Prop => ({ k: "lever", pivot: PEDAL_L, at });

export function chairPike(): Motion {
  // em pé à esquerda da chair, mãos no pedal (do lado de cá), quadril sobe em V
  const scene: Shape[] = [{ k: "poly", pts: [[40, 0], [40, CHAIR_Y], [92, CHAIR_Y], [92, 0]], tone: "bench" }];
  const piv: V = [40, 16];
  const mk = (hip: V, torso: number, hand: V): Pose => stand({ hip, torso, arch: 20, head: -20, legN: T([-40, ANK]), legF: T([-40, ANK]), armN: T(hand), armF: T(hand) });
  return { view: "side", tempo: 1.4, poses: [mk([-36, 92], -30, [10, 46]), mk([-40, 98], -56, [12, 24])], scene, props: [{ k: "lever", pivot: piv, at: "hands" }] };
}

export function chairSwan(): Motion {
  const mk = (torso: number, arch: number, hand: V): Pose => ({ hip: [-6, CHAIR_Y + 11], torso, arch, head: arch < 0 ? 16 : -10, armN: T(hand), armF: T(hand), legN: A(180, 180), legF: A(180, 180), footN: 180, footF: 180 });
  return { view: "side", tempo: 1.5, poses: [mk(-34, 20, [50, 30]), mk(16, -30, [56, 48])], scene: chair, props: [{ k: "lever", pivot: PEDAL_PIVOT, at: "hands" }] };
}

export function chairTeaser(): Motion {
  const sit: Pose = { hip: [-4, CHAIR_Y + 10], torso: 90, armN: A(0, 0), armF: A(0, 0), legN: T([54, 44], 1), legF: T([54, 44], 1), footN: -20, footF: -20 };
  return { view: "side", tempo: 1.5, poses: [sit, { ...sit, torso: 124, arch: 20, armN: A(40, 40), armF: A(40, 40) }], scene: chair, props: [{ k: "lever", pivot: PEDAL_PIVOT, at: "feet" }] };
}

export function chairDips(): Motion {
  const mk = (hand: V): Pose => ({ hip: [-4, CHAIR_Y + 10], torso: 90, armN: T(hand, -1), armF: T(hand, -1), legN: T([40, ANK]), legF: T([40, ANK]), footN: 0, footF: 0 });
  return { view: "side", tempo: 1.1, poses: [mk([-44, 30]), mk([-40, 52])], scene: chair, props: [pedalL("hands")] };
}

const floorSit = (o: Partial<Pose> = {}): Pose => ({ hip: [-84, 12], torso: 90, armN: HANG, armF: HANG, legN: T([-34, ANK], 1), legF: T([-34, ANK], 1), footN: 0, footF: 0, ...o });

export function chairSeatedArms(): Motion {
  const mk = (hand: V): Pose => floorSit({ armN: T(hand), armF: T(hand) });
  return { view: "side", tempo: 1.2, poses: [mk([-52, 44]), mk([-50, 24])], scene: chair, props: [pedalL("hands")] };
}

export function chairSpineStretch(): Motion {
  return { view: "side", tempo: 1.6, poses: [floorSit({ armN: T([-52, 44]), armF: T([-52, 44]) }), floorSit({ torso: 52, arch: 50, head: -18, armN: T([-46, 22]), armF: T([-46, 22]) })], scene: chair, props: [pedalL("hands")] };
}

export function chairHamstringCurl(): Motion {
  // de bruços no assento, cabeça para a direita; joelhos para fora da beira, calcanhares sob o pedal
  const base: Pose = { hip: [-2, CHAIR_Y + 11], torso: 0, head: -10, armN: T([24, CHAIR_Y + 2]), armF: T([24, CHAIR_Y + 2]), legN: A(180, -96), legF: A(180, -96), footN: -60, footF: -60 };
  return { view: "side", tempo: 1.1, poses: [base, { ...base, legN: A(180, 70), legF: A(180, 70), footN: 120, footF: 120 }], scene: chair, props: [pedalL("feet")] };
}

export function chairWasherWoman(): Motion {
  const mk = (hand: V, torso: number): Pose => stand({ hip: [-76, 95], torso, arch: 50, head: -30, legN: T([-76, ANK]), legF: T([-76, ANK]), armN: T(hand), armF: T(hand) });
  return { view: "side", tempo: 1.5, poses: [mk([-46, 40], -52), mk([-48, 20], -66)], scene: chair, props: [pedalL("hands")] };
}

export function chairMermaid(): Motion {
  // de frente: sentado de lado no assento, a mão de fora desce o pedal e o tronco inclina
  const scene: Shape[] = [{ k: "poly", pts: [[-26, 0], [-26, CHAIR_Y], [26, CHAIR_Y], [26, 0]], tone: "bench" }];
  const piv: V = [26, 16];
  const base = fseat({ hip: [-4, CHAIR_Y + 10], armN: A(120, 100), armF: T([58, 44]) });
  return { view: "front", tempo: 1.6, poses: [base, { ...base, torso: 60, head: -10, armN: A(40, 20), armF: T([60, 22]) }], scene, props: [{ k: "lever", pivot: piv, at: "handF" }] };
}

export function chairCalfPress(): Motion {
  const mk = (foot: V, ang: number): Pose => ({ hip: [-4, CHAIR_Y + 10], torso: 92, armN: A(-100, -80), armF: A(-100, -80), legN: T(foot, 1), legF: T(foot, 1), footN: ang, footF: ang });
  return { view: "side", tempo: 1, poses: [mk([50, 42], 10), mk([52, 38], -50)], scene: chair, props: [{ k: "lever", pivot: PEDAL_PIVOT, at: "feet" }] };
}

// ---------- Barrel: barril à esquerda, escada à direita ----------
const BARREL_C: V = [0, 80];
const LADDER_X = 88;
const ladderBarrel: Shape[] = [
  post([0, 0], [0, 56], 8),
  { k: "circle", c: BARREL_C, r: 26, tone: "bench" },
  post([LADDER_X, 0], [LADDER_X, 120], 4),
  post([LADDER_X + 14, 0], [LADDER_X + 14, 120], 4),
  ...[24, 48, 72, 96].map((y): Shape => post([LADDER_X, y], [LADDER_X + 14, y], 3)),
  post([0, 30], [LADDER_X, 30], 4),
];
const RUNG: V = [LADDER_X + 4, 50];

export function barrelSwan(): Motion {
  // quadril em cima do barril, cabeça para a esquerda; pés na escada
  const mk = (torso: number, arch: number, head: number): Pose => ({ hip: [10, 108], torso, arch, head, armN: A(torso + 4, torso + 4), armF: A(torso + 4, torso + 4), legN: T(RUNG), legF: T(RUNG), footN: -60, footF: -60 });
  return { view: "side", tempo: 1.6, poses: [mk(236, 40, -20), mk(184, -20, 16)], scene: ladderBarrel };
}

export function barrelSideStretch(): Motion {
  const scene: Shape[] = [post([0, 0], [0, 56], 8), { k: "circle", c: BARREL_C, r: 26, tone: "bench" }, post([LADDER_X, 0], [LADDER_X, 120], 4), ...[24, 48, 72, 96].map((y): Shape => post([LADDER_X - 6, y], [LADDER_X + 6, y], 3))];
  const mk = (t: number): Pose => ({ hip: [12, 114], torso: t, head: 0, armN: A(t, t), armF: A(t + 6, t + 6), legN: T([LADDER_X - 4, 52]), legF: T([LADDER_X - 4, 60]), footN: 0, footF: 0 });
  return { view: "front", tempo: 1.6, poses: [mk(214), mk(168)], scene };
}

export function barrelSitUps(): Motion {
  const sit: Pose = { hip: [2, 112], torso: 90, armN: A(-20, 150), armF: A(-20, 150), legN: T(RUNG, 1), legF: T(RUNG, 1), footN: 10, footF: 10 };
  return { view: "side", tempo: 1.6, poses: [sit, { ...sit, torso: 168, arch: 40, head: -24 }], scene: ladderBarrel };
}

export function barrelHamstring(): Motion {
  const top: V = [-10, 110];
  const mk = (torso: number, hand: V): Pose => stand({ hip: [-78, 95], torso, arch: 16, head: -10, legN: T(top), legF: T([-78, ANK]), footN: 90, armN: T(hand), armF: T(hand) });
  return { view: "side", tempo: 1.8, poses: [mk(88, [-44, 92]), mk(40, [-24, 104])], scene: ladderBarrel };
}

export function barrelLunge(): Motion {
  const rung: V = [LADDER_X - 2, 48 + ANK];
  const mk = (hip: V): Pose => stand({ hip, torso: 86, legN: T(rung, 1), legF: T([-20, ANK]), footF: -30, armN: A(-60, -20), armF: A(-60, -20) });
  return { view: "side", tempo: 1.6, poses: [mk([40, 86]), mk([52, 70])], scene: ladderBarrel };
}

/** Spine Corrector: meia cúpula com um degrau, desenhada como polígono. */
const ARC_R = 34;
const spineCorrector: Shape[] = [
  { k: "poly", pts: [...Array.from({ length: 13 }, (_, i): V => add([0, 0], mul(dir(180 - i * 7.5), ARC_R))), [40, 18], [62, 18], [62, 0]], tone: "bench" },
];

export function scChestOpener(): Motion {
  const mk = (arms: number): Pose => ({ hip: [40, 16], torso: 160, arch: -40, head: 10, armN: A(arms, arms), armF: A(arms, arms), legN: T([96, ANK], 1), legF: T([96, ANK], 1), footN: 0, footF: 0 });
  return { view: "side", tempo: 1.6, poses: [mk(100), mk(196)], scene: spineCorrector };
}

export function scLegCircles(): Motion {
  const base: Pose = { hip: [10, 46], torso: 204, arch: -10, head: 10, armN: A(-10, -10), armF: A(-10, -10), ...legs(90) };
  return { view: "side", loop: 2.4, poses: [90, 104, 76, 60, 76].map((a) => ({ ...base, ...legs(a) })), scene: spineCorrector };
}

export function scTeaser(): Motion {
  const low: Pose = { hip: [34, 16], torso: 160, arch: -24, head: 10, armN: A(170, 170), armF: A(170, 170), ...legs(8) };
  const v: Pose = { hip: [34, 14], torso: 122, head: -6, armN: A(48, 48), armF: A(48, 48), ...legs(50) };
  return { view: "side", tempo: 1.6, poses: [low, v], scene: spineCorrector };
}

export function scSideLift(): Motion {
  // de frente: cintura sobre o arco, pernas para a direita até o chão; o tronco sobe de lado
  const mk = (t: number): Pose => ({ hip: [10, 50], torso: t, head: 0, armN: A(t, t), armF: A(t + 8, t + 8), legN: T([96, ANK]), legF: T([96, ANK + 2]), footN: 0, footF: 0 });
  return { view: "front", tempo: 1.4, poses: [mk(198), mk(160)], scene: spineCorrector };
}

// =====================================================================
// FUNCIONAL
// =====================================================================

export function kettlebellSwing(): Motion {
  const hinge: Pose = { ...stand({ hip: [-22, 80], torso: 40, head: 10 }), armN: T([4, 44]), armF: T([4, 44]) };
  const top: Pose = { ...stand({ torso: 90 }), armN: A(-4, -4), armF: A(-4, -4) };
  return { view: "side", tempo: 0.8, poses: [hinge, top], props: [{ k: "kettlebell", at: "hands" }] };
}

export function burpee(): Motion {
  const up = stand();
  const crouch: Pose = { ...stand({ hip: [-12, 42], torso: 60, legN: T([6, ANK]), legF: T([6, ANK]) }), armN: T([38, 6]), armF: T([38, 6]) };
  const pl = plank({}).poses[0];
  const plankP: Pose = { ...pl, hip: add(pl.hip, [-40, 0]), armN: T([pl.hip[0] + 4, 7]), armF: T([pl.hip[0] + 4, 7]), legN: T([-40, 17]), legF: T([-40, 17]) };
  // no meio do pulo para a prancha o quadril sobe um pouco (os joelhos não raspam o chão)
  const mid = lerpPose(crouch, plankP, 0.5);
  const kick: Pose = { ...mid, hip: [mid.hip[0], mid.hip[1] + 14] };
  return { view: "side", tempo: 1.2, poses: [up, crouch, kick, plankP] };
}

export function mountainClimbers(): Motion {
  // quadril um pouco alto (como no exercício de verdade): o joelho passa por baixo do corpo sem tocar o chão
  const b = 36;
  const hip = add([0, 17] as V, mul(dir(b), 87));
  const hand: V = [add(hip, mul(dir(b), 46))[0], 7];
  const drive = A(322, 196);
  const back = A(216, 216);
  const base: Pose = { hip, torso: b, armN: T(hand), armF: T(hand), legN: back, legF: back, footN: -72, footF: -72 };
  const mid = A(270, 190);
  const cross: Pose = { ...base, legN: mid, legF: mid, footN: -40, footF: -40 };
  return { view: "side", loop: 0.9, poses: [{ ...base, legN: drive, footN: 10 }, cross, { ...base, legF: drive, footF: 10 }, cross] };
}

export function jumpSquat(): Motion {
  const bottom = stand({ hip: [-20, 52], torso: 56, legN: T([0, ANK]), legF: T([0, ANK]), armN: A(-120, -110), armF: A(-120, -110) });
  const air = stand({ hip: [0, 114], torso: 90, legN: T([2, ANK + 18]), legF: T([2, ANK + 18]), footN: -40, footF: -40, armN: A(110, 100), armF: A(110, 100) });
  return { view: "side", tempo: 0.7, poses: [bottom, air] };
}

export function boxJump(): Motion {
  const box: Shape[] = [{ k: "poly", pts: [[44, 0], [44, 50], [96, 50], [96, 0]], tone: "bench" }];
  const squatP = stand({ hip: [-20, 54], torso: 58, legN: T([0, ANK]), legF: T([0, ANK]), armN: A(-130, -120), armF: A(-130, -120) });
  const air = stand({ hip: [40, 128], torso: 80, legN: A(-20, -120), legF: A(-20, -120), armN: A(60, 60), armF: A(60, 60) });
  const land = stand({ hip: [58, 50 + 70], torso: 66, legN: T([70, 50 + ANK]), legF: T([70, 50 + ANK]), armN: A(-30, -10), armF: A(-30, -10) });
  return { view: "side", tempo: 1.1, poses: [squatP, air, land], scene: box };
}

export function farmersWalk(): Motion {
  const w = walk({ belt: false });
  return { ...w, poses: w.poses.map((p) => ({ ...p, armN: HANG, armF: HANG })), props: eqProps("dumbbell") };
}

/** alt: ondas alternadas (um braço sobe, o outro desce); sem alt, ondas duplas (as duas juntas). */
export function battleRope({ alt = true }: { alt?: boolean } = {}): Motion {
  const base = stand({ hip: [-6, 78], torso: 82, legN: T([16, ANK]), legF: T([-10, ANK]) });
  const up = A(-20, 10);
  const down = A(-60, -40);
  return { view: "side", alt, tempo: 0.3, poses: [{ ...base, armN: up, armF: up }, { ...base, armN: down, armF: down }], props: [{ k: "cable", from: [180, 6], at: "handN" }, { k: "cable", from: [180, 6], at: "handF" }] };
}

export function medBallSlam(): Motion {
  const top = stand({ armN: A(96, 96), armF: A(96, 96), shrug: 3 });
  const slam: Pose = { ...stand({ hip: [-20, 70], torso: 40, head: 10, legN: T([4, ANK]), legF: T([4, ANK]) }), armN: T([32, 22]), armF: T([32, 22]) };
  return { view: "side", tempo: 0.7, poses: [top, slam], props: [{ k: "ball", at: "hands", r: 11 }] };
}

export function wallBall(): Motion {
  const bottom: Pose = { ...stand({ hip: [-20, 52], torso: 64, legN: T([2, ANK]), legF: T([2, ANK]) }) };
  const chest = at(bottom, (s) => add(add(s.shoulder, mul(s.n, 14)), mul(s.d, -8)));
  const throwP = stand({ armN: A(80, 84), armF: A(80, 84) });
  return { view: "side", tempo: 0.9, poses: [{ ...bottom, armN: T(chest, -1), armF: T(chest, -1) }, throwP], props: [{ k: "ball", at: "hands", r: 11 }], scene: [post([64, 0], [64, 300], 8)] };
}

export function bearCrawl(): Motion {
  // mãos sob os ombros, joelhos suspensos sob o quadril, pés atrás
  const mk = (a: number, b: number): Pose => ({ hip: [0, 52], torso: 4, head: 10, armN: T([46 + a, 6]), armF: T([46 - a, 6]), legN: T([-34 + b, ANK + 4], 1), legF: T([-34 - b, ANK + 4], 1), footN: -30, footF: -30 });
  return { view: "side", loop: 1, poses: [mk(8, -8), mk(-8, 8)] };
}

export function skaters(): Motion {
  // aterrissa numa perna (a outra cruza por trás, encolhida); braços vão para o lado da aterrissagem
  const left: Pose = { ...fstand({ hip: [-26, 78], legN: T([-34, ANK], -1, [0.9, 1]), legF: A(-120, -160, [0.8, 0.6]) }), armN: A(-150, -150), armF: A(-80, -70) };
  const right: Pose = { ...fstand({ hip: [26, 78], legF: T([34, ANK], 1, [0.9, 1]), legN: A(-60, -20, [0.8, 0.6]) }), armN: A(-100, -110), armF: A(-30, -30) };
  return { view: "front", tempo: 0.8, poses: [left, right] };
}

export function trxRow(): Motion {
  const anchor: V = [110, 222];
  const mk = (b: number, pull: boolean): Pose => {
    const ankle: V = [0, ANK];
    const hip = add(ankle, mul(dir(b), 87));
    const p: Pose = { hip, torso: b, head: -6, armN: HANG, armF: HANG, legN: T(ankle), legF: T(ankle) };
    const sh = at(p, (s) => s.shoulder);
    const toward = mul(dir(Math.atan2(anchor[1] - sh[1], anchor[0] - sh[0]) * (180 / Math.PI)), pull ? 18 : 56);
    const hand = add(sh, toward);
    return { ...p, armN: T(hand, -1), armF: T(hand, -1) };
  };
  return { view: "side", tempo: 1.1, poses: [mk(116, false), mk(104, true)], props: [{ k: "cable", from: anchor, at: "hands" }, { k: "handle", at: "hands" }] };
}

export function shoulderTaps(): Motion {
  const p = plank({}).poses[0];
  const sh = at(p, (s) => s.shoulder);
  return { view: "side", tempo: 0.6, poses: [p, { ...p, armN: T(add(sh, [-2, 10]), -1) }] };
}

// =====================================================================
// MAPEAMENTO
// =====================================================================

export { A, R, T, CROSSED };

// =====================================================================
// FUNCIONAL — LEVA 2 (kettlebell, TRX, medicine ball)
// =====================================================================
const KB1: Prop[] = [{ k: "kettlebell", at: "handN" }];
const BALL: Prop[] = [{ k: "ball", at: "hands", r: 11 }];
/** rack: mão na frente do ombro, cotovelo junto às costelas */
const rackAt = (p: Pose): Limb => T(at(p, (s) => add(add(s.shoulder, mul(s.n, 12)), mul(s.d, -8))), -1);
const upAt = (p: Pose): Limb => T(at(p, (s) => add(s.shoulder, [3, 54])));
const chestAt = (p: Pose): Limb => T(at(p, (s) => add(add(s.shoulder, mul(s.n, 15)), mul(s.d, -10))), -1);
const FREE = A(-70, -50);

export function kbSwingSingle(): Motion {
  const m = kettlebellSwing();
  return { ...m, poses: m.poses.map((p) => ({ ...p, armF: FREE })), props: KB1 };
}

export function kbDeadlift(): Motion {
  return { ...deadlift({ kind: "sumoDb" }), props: [{ k: "kettlebell", at: "hands" }] };
}

export function kbClean(): Motion {
  const hinge = { ...kettlebellSwing().poses[0], armF: FREE };
  const top = stand();
  const pull: Pose = { ...stand({ hip: [-4, 93], torso: 86 }), armN: T(at(top, (s) => add(add(s.shoulder, mul(s.n, 16)), mul(s.d, -24))), -1), armF: FREE };
  return { view: "side", tempo: 0.9, poses: [hinge, pull, { ...top, armN: rackAt(top), armF: FREE }], props: KB1 };
}

export function kbPress(): Motion {
  const b = stand();
  return { view: "side", poses: [{ ...b, armN: rackAt(b) }, { ...b, armN: upAt(b) }], props: KB1 };
}

export function kbSnatch(): Motion {
  const hinge = { ...kettlebellSwing().poses[0], armF: FREE };
  const b = stand();
  const pull: Pose = { ...b, armN: T(at(b, (s) => add(add(s.shoulder, mul(s.n, 18)), mul(s.d, 6))), 1), armF: FREE };
  return { view: "side", tempo: 0.9, poses: [hinge, pull, { ...b, armN: upAt(b), armF: FREE }], props: KB1 };
}

export function turkishGetUp(): Motion {
  // deitado com o kettlebell no alto → apoio no antebraço/mão → ajoelhado → em pé; o braço do peso fica sempre vertical
  const up = (p: Pose): Pose => ({ ...p, armN: T(at(p, (s) => add(s.shoulder, [0, 54]))) });
  const hand = (p: Pose, dx: number): Limb => T(at(p, (s) => [s.shoulder[0] + dx, 5]));
  const lying: Pose = { hip: [0, 12], torso: 180, head: 0, armN: HANG, armF: HANG, legN: T([36, ANK]), legF: T([86, ANK]), footF: 0 };
  const sit: Pose = { ...lying, torso: 138, legN: T([36, ANK]), legF: T([84, ANK]) };
  const kneel: Pose = { hip: [-4, 54], torso: 96, armN: HANG, armF: HANG, legN: T([38, ANK]), legF: T([-42, 9]), footF: 180 };
  const top = stand();
  return {
    view: "side",
    tempo: 2.6,
    poses: [up({ ...lying, armF: hand(lying, -6) }), up({ ...sit, armF: hand(sit, -14) }), up({ ...kneel, armF: FREE }), up({ ...top, armF: FREE })],
    props: KB1,
  };
}

export function kbHalo(): Motion {
  // o kettlebell dá a volta em torno da cabeça, rente ao pescoço
  const pts: V[] = [[0, 130], [-24, 160], [0, 184], [24, 160]];
  return { view: "front", loop: 2.2, poses: pts.map((p) => ({ ...fstand(), armN: T([p[0] - 4, p[1]], -1), armF: T([p[0] + 4, p[1]], 1) })), props: [{ k: "kettlebell", at: "hands" }] };
}

export function kbWindmill(): Motion {
  // de frente: braço do peso sempre vertical; o quadril vai para o lado e a outra mão desce até o pé
  const legs = { legN: T([-30, ANK]), legF: T([30, ANK]) };
  const mk = (hip: V, torso: number, low: V): Pose => {
    const p = fstand({ hip, torso, ...legs });
    const sh = at(p, (s) => s.shoulder, "front");
    return { ...p, armN: T([sh[0], sh[1] + 54]), armF: T(low) };
  };
  return { view: "front", tempo: 1.6, poses: [mk([0, 92], 90, [26, 92]), mk([-16, 86], 34, [30, 24])], props: KB1 };
}

export function suitcaseCarry(): Motion {
  return { ...farmersWalk(), props: KB1 };
}

export function frontRackCarry(): Motion {
  const w = walk({ belt: false });
  return { ...w, poses: w.poses.map((p) => ({ ...p, armN: rackAt(p), armF: rackAt(p) })), props: [{ k: "kettlebell", at: "handN" }, { k: "kettlebell", at: "handF" }] };
}

// ---------- TRX (ponto de ancoragem alto: à frente ou atrás do corpo) ----------
const TRX_F: V = [110, 222];
const TRX_B: V = [-120, 222];
const trxProps = (from: V, at_: "hands" | "feet" = "hands"): Prop[] => (at_ === "feet" ? [{ k: "cable", from, at: "feet" }] : [{ k: "cable", from, at: at_ }, { k: "handle", at: at_ }]);
/** mão no caminho do ombro até a ancoragem, a `len` cm do ombro */
const toAnchor = (p: Pose, anchor: V, len: number, bend: 1 | -1 = -1): Limb => {
  const sh = at(p, (s) => s.shoulder);
  return T(add(sh, mul(dir((Math.atan2(anchor[1] - sh[1], anchor[0] - sh[0]) * 180) / Math.PI), len)), bend);
};
/** corpo reto inclinado a partir dos tornozelos (b = ângulo do corpo; > 90 = para trás) */
const leanP = (b: number, o: Partial<Pose> = {}): Pose => {
  const ankle: V = [0, ANK];
  return { hip: add(ankle, mul(dir(b), 87)), torso: b, head: 0, armN: HANG, armF: HANG, legN: T(ankle), legF: T(ankle), ...o };
};

export function trxSquat(): Motion {
  const mk = (p: Pose): Pose => ({ ...p, armN: toAnchor(p, TRX_F, 50), armF: toAnchor(p, TRX_F, 50) });
  return { view: "side", poses: [mk(stand({ hip: [-4, 94], torso: 92 })), mk(stand({ hip: [-30, 50], torso: 74 }))], props: trxProps(TRX_F) };
}

export function trxLunge(): Motion {
  const mk = (p: Pose): Pose => ({ ...p, armN: toAnchor(p, TRX_F, 50), armF: toAnchor(p, TRX_F, 50) });
  const top = stand({ hip: [-2, 94], torso: 92 });
  const bot = stand({ hip: [-10, 50], torso: 88, legN: T([20, ANK]), legF: T([-56, 12]), footF: -38 });
  return { view: "side", poses: [mk(top), mk(bot)], props: trxProps(TRX_F) };
}

export function trxChestPress(): Motion {
  // de costas para a ancoragem, corpo inclinado à frente: desce como numa flexão em pé
  const mk = (b: number, reach: number): Pose => {
    const p = leanP(b);
    const hand = at(p, (s) => add(add(s.shoulder, mul(s.n, reach)), mul(s.d, reach > 30 ? -4 : -14)));
    return { ...p, armN: T(hand, 1), armF: T(hand, 1) };
  };
  return { view: "side", poses: [mk(48, 12), mk(62, 52)], props: trxProps(TRX_B) };
}

export function trxYRaise(): Motion {
  const start = leanP(114);
  const end = leanP(102);
  const y = at(end, (s) => add(s.shoulder, mul(dir(end.torso - 18), 54)));
  return { view: "side", poses: [{ ...start, armN: toAnchor(start, TRX_F, 54), armF: toAnchor(start, TRX_F, 54) }, { ...end, armN: T(y), armF: T(y) }], props: trxProps(TRX_F) };
}

export function trxCurl(): Motion {
  const start = leanP(116);
  const end = leanP(106);
  const sh = at(end, (s) => s.shoulder);
  const ang = (Math.atan2(TRX_F[1] - sh[1], TRX_F[0] - sh[0]) * 180) / Math.PI;
  const head = add(add(sh, mul(dir(ang), 12)), mul(dir(end.torso), 20));
  return { view: "side", poses: [{ ...start, armN: toAnchor(start, TRX_F, 54), armF: toAnchor(start, TRX_F, 54) }, { ...end, armN: T(head, 1), armF: T(head, 1) }], props: trxProps(TRX_F) };
}

export function trxTriceps(): Motion {
  // de costas para a ancoragem, braços acima da cabeça: o cotovelo dobra (mãos atrás da cabeça) e estica
  const mk = (b: number, straight: boolean): Pose => {
    const p = leanP(b);
    const hand = at(p, (s) => (straight ? add(s.shoulder, mul(dir(b + 6), 54)) : add(add(s.shoulder, mul(s.d, 28)), mul(s.n, -6))));
    return { ...p, armN: T(hand, 1), armF: T(hand, 1) };
  };
  return { view: "side", poses: [mk(54, false), mk(64, true)], props: trxProps(TRX_B) };
}

export function trxPike(): Motion {
  // prancha com os pés nas alças; o quadril sobe em V e os pés vêm junto
  const hands: V = [128, 7];
  const plankP: Pose = { hip: [86, 57], torso: 7, armN: T(hands), armF: T(hands), legN: T([0, 46]), legF: T([0, 46]), footN: -60, footF: -60 };
  const pike: Pose = { hip: [98, 106], torso: -58, head: 10, armN: T(hands), armF: T(hands), legN: T([30, 52]), legF: T([30, 52]), footN: -80, footF: -80 };
  return { view: "side", tempo: 1.3, poses: [plankP, pike], props: trxProps([6, 222], "feet") };
}

export function trxHamCurl(): Motion {
  // de costas no chão, calcanhares nas alças, quadril no alto; puxa os calcanhares até o glúteo
  const mk = (hipY: number, ankle: V): Pose => {
    const torso = 180 + (Math.asin((hipY - 24) / 46) * 180) / Math.PI;
    const p: Pose = { hip: [0, hipY], torso, head: 30, armN: HANG, armF: HANG, legN: T(ankle, 1), legF: T(ankle, 1), footN: 60, footF: 60 };
    const hand = at(p, (s) => [s.shoulder[0] + 40, 5] as V);
    return { ...p, armN: T(hand), armF: T(hand) };
  };
  return { view: "side", poses: [mk(40, [84, 42]), mk(54, [36, 46])], props: trxProps([88, 222], "feet") };
}

// ---------- medicine ball ----------
export function mbChestPass(): Motion {
  const b = stand({ legN: T([18, ANK]), legF: T([-16, ANK]) });
  return { view: "side", tempo: 0.7, poses: [{ ...b, armN: chestAt(b), armF: chestAt(b) }, { ...b, torso: 86, armN: T(at(b, (s) => add(s.shoulder, [54, -2]))), armF: T(at(b, (s) => add(s.shoulder, [54, -2]))) }], props: BALL };
}

export function mbRotThrow(): Motion {
  // de frente: a bola sai do quadril de um lado e é lançada alto do outro, girando o tronco
  const legs = { legN: T([-26, ANK]), legF: T([26, ANK]) };
  const mk = (hip: V, torso: number, p: V): Pose => ({ ...fstand({ hip, torso, ...legs }), armN: T([p[0] - 3, p[1]], -1), armF: T([p[0] + 3, p[1]], 1) });
  return { view: "front", tempo: 0.8, poses: [mk([-6, 84], 100, [-34, 90]), mk([6, 90], 82, [40, 150])], props: BALL };
}

export function mbOverheadThrow(): Motion {
  const legs = { legN: T([18, ANK]), legF: T([-18, ANK]) };
  const back = stand({ torso: 98, arch: -10, ...legs });
  const fwd = stand({ torso: 82, ...legs });
  const behind = at(back, (s) => add(add(s.shoulder, mul(s.d, 22)), mul(s.n, -8)));
  const release = at(fwd, (s) => add(s.shoulder, mul(dir(40), 54)));
  return { view: "side", tempo: 0.7, poses: [{ ...back, armN: T(behind, 1), armF: T(behind, 1) }, { ...fwd, armN: T(release), armF: T(release) }], props: BALL };
}

export function mbWoodchop(): Motion {
  const legs = { legN: T([-28, ANK]), legF: T([28, ANK]) };
  const mk = (hip: V, torso: number, p: V): Pose => ({ ...fstand({ hip, torso, ...legs }), armN: T([p[0] - 3, p[1]]), armF: T([p[0] + 3, p[1]]) });
  return { view: "front", tempo: 0.9, poses: [mk([-4, 92], 96, [-36, 186]), mk([6, 70], 78, [32, 46])], props: BALL };
}

export function mbSquatPress(): Motion {
  const bot = stand({ hip: [-20, 52], torso: 66 });
  const top = stand();
  return { view: "side", tempo: 1, poses: [{ ...bot, armN: chestAt(bot), armF: chestAt(bot) }, { ...top, armN: upAt(top), armF: upAt(top) }], props: BALL };
}

export function mbLungeTwist(): Motion {
  // passada à frente com a bola no peito; embaixo, a bola vai para o lado da perna da frente (braços esticados)
  const ps = lunge({}).poses;
  const [a, , c] = ps;
  const low = at(c, (s) => add(add(s.shoulder, mul(s.n, 46)), mul(s.d, -22)));
  return { view: "side", poses: [{ ...a, armN: chestAt(a), armF: chestAt(a) }, { ...c, armN: T(low), armF: T(low) }], props: BALL };
}

// =====================================================================
// FUNCIONAL — LEVA 3 (peso corporal, pliometria, corda naval)
// =====================================================================
const FWD = A(0, 0);
const ROPES: Prop[] = [{ k: "cable", from: [180, 6], at: "handN" }, { k: "cable", from: [180, 6], at: "handF" }];

export function bodyweightSquat(): Motion {
  const m = squat({ bar: "dumbbell" });
  return { ...m, props: [], poses: [m.poses[0], { ...m.poses[1], armN: FWD, armF: FWD }] };
}

export function walkingLunges(): Motion {
  return { ...lunge({}), props: [] };
}

export function inchworm(): Motion {
  const fold: Pose = { ...stand({ hip: [-8, 92], torso: -70, head: 10 }), armN: T([24, 7]), armF: T([24, 7]) };
  const pl = plank({}).poses[0];
  const pike: Pose = { ...stand({ hip: [-6, 94], torso: -48, head: 10 }), armN: T([50, 7]), armF: T([50, 7]) };
  return { view: "side", tempo: 1.6, poses: [stand(), fold, pike, pl] };
}

export function squatThrust(): Motion {
  return { ...burpee(), tempo: 0.9, poses: burpee().poses.slice(1) };
}

export function hollowHold(): Motion {
  const pose = sup({ hip: [0, 13], torso: 158, arch: 22, head: -16, armN: A(164, 164), armF: A(166, 166), legN: A(24, 24), legF: A(24, 24), footN: 40, footF: 40 });
  return { view: "side", hold: true, poses: [pose] };
}

export function spidermanPushUp(): Motion {
  const [top, bot] = pushUp({}).poses;
  // na descida o joelho vem por fora em direção ao cotovelo (alterna o lado)
  const knee = A(14, 196);
  return { view: "side", loop: 2.4, poses: [top, { ...bot, legN: knee, footN: 110 }, top, { ...bot, legF: knee, footF: 110 }] };
}

export function plankJacks(): Motion {
  // visto de cima: prancha alta (braços em escorço até o chão), pernas abrem e fecham com saltinhos
  const mk = (a: number): Pose => ({ hip: [0, 60], torso: 90, tfs: 0.96, armN: A(-100, -96, [0.2, 0.15]), armF: A(-80, -84, [0.2, 0.15]), legN: A(-90 - a, -90 - a, [1, 1]), legF: A(-90 + a, -90 + a, [1, 1]) });
  const mat: Shape[] = [{ k: "poly", pts: [[-60, -20], [60, -20], [60, 196], [-60, 196]], tone: "bench" }];
  return { view: "back", top: true, noFloor: true, tempo: 0.45, poses: [mk(4), mk(22)], scene: mat };
}

const runInPlace = (knee: Limb, footUp: number): Motion => {
  const down = T([0, ANK]);
  const mk = (n: boolean, k: number): Pose => stand({ hip: [0, 98], torso: 86, legN: n ? knee : down, legF: n ? down : knee, footN: n ? footUp : -30, footF: n ? -30 : footUp, armN: swing(k, true), armF: swing(-k, true) });
  const mid = (k: number): Pose => stand({ hip: [0, 100], torso: 86, footN: -30, footF: -30, armN: swing(k * 0.2, true), armF: swing(-k * 0.2, true) });
  return { view: "side", loop: 0.7, poses: [mk(true, -1), mid(1), mk(false, 1), mid(-1)] };
};

export function highKnees(): Motion {
  return runInPlace(A(4, -88), -20);
}

export function buttKicks(): Motion {
  return runInPlace(A(-100, 104), 160);
}

export function tuckJump(): Motion {
  const bottom = stand({ hip: [-14, 70], torso: 70, legN: T([0, ANK]), legF: T([0, ANK]), armN: A(-120, -110), armF: A(-120, -110) });
  const air = stand({ hip: [0, 136], torso: 84, legN: A(24, -104), legF: A(24, -104), footN: -40, footF: -40, armN: A(-20, 0), armF: A(-20, 0) });
  return { view: "side", tempo: 0.7, poses: [bottom, air] };
}

export function broadJump(): Motion {
  const load = stand({ hip: [-22, 62], torso: 40, head: 10, legN: T([0, ANK]), legF: T([0, ANK]), armN: A(-140, -130), armF: A(-140, -130) });
  const air = stand({ hip: [60, 116], torso: 64, legN: A(-10, -100), legF: A(-10, -100), footN: 0, footF: 0, armN: A(30, 40), armF: A(30, 40) });
  const land = stand({ hip: [106, 62], torso: 58, legN: T([126, ANK]), legF: T([126, ANK]), armN: FWD, armF: FWD });
  return { view: "side", tempo: 1.1, poses: [load, air, land] };
}

export function splitJump(): Motion {
  const low = (n: boolean): Pose => stand({ hip: [0, 52], torso: 88, legN: n ? T([40, ANK]) : T([-46, 12]), legF: n ? T([-46, 12]) : T([40, ANK]), footN: n ? 0 : -38, footF: n ? -38 : 0, armN: swing(n ? -1 : 1, true), armF: swing(n ? 1 : -1, true) });
  const air = stand({ hip: [0, 112], torso: 88, legN: T([12, 40]), legF: T([-16, 44]), footN: -30, footF: -30, armN: swing(0, true), armF: swing(0, true) });
  return { view: "side", loop: 1.6, poses: [low(true), air, low(false), air] };
}

export function lateralBound(): Motion {
  const [left, right] = skaters().poses;
  const shift = (p: Pose, dx: number): Pose => ({ ...p, hip: [p.hip[0] + dx, p.hip[1]], legN: "to" in p.legN && p.legN.to ? { ...p.legN, to: [p.legN.to[0] + dx, p.legN.to[1]] } : p.legN, legF: "to" in p.legF && p.legF.to ? { ...p.legF, to: [p.legF.to[0] + dx, p.legF.to[1]] } : p.legF });
  const air: Pose = { ...fstand({ hip: [0, 112], legN: A(-104, -96, [0.9, 0.9]), legF: A(-76, -84, [0.9, 0.9]) }), armN: A(-130, -130), armF: A(-50, -50) };
  return { view: "front", loop: 1.8, poses: [shift(left, -24), air, shift(right, 24), air] };
}

export function pogoJumps(): Motion {
  const down = stand({ hip: [0, 96], legN: T([0, ANK + 2]), legF: T([0, ANK + 2]), footN: -30, footF: -30, armN: A(-80, -40), armF: A(-80, -40) });
  const up = stand({ hip: [0, 106], legN: A(-90, -90), legF: A(-90, -90), footN: -50, footF: -50, armN: A(-80, -40), armF: A(-80, -40) });
  return { view: "side", tempo: 0.3, poses: [down, up] };
}

export function lateralBoxJump(): Motion {
  const H = 40;
  const box: Shape[] = [{ k: "poly", pts: [[36, 0], [36, H], [116, H], [116, 0]], tone: "bench" }];
  const dip: Pose = { ...fstand({ hip: [-50, 74], legN: T([-62, ANK], -1, [0.8, 1]), legF: T([-38, ANK], 1, [0.8, 1]) }), armN: A(-120, -120), armF: A(-60, -60) };
  const air: Pose = { ...fstand({ hip: [20, 138], legN: A(-110, -80, [0.8, 0.8]), legF: A(-70, -100, [0.8, 0.8]) }), armN: A(150, 150), armF: A(30, 30) };
  const land: Pose = { ...fstand({ hip: [76, H + 78], legN: T([64, H + ANK], -1, [0.85, 1]), legF: T([88, H + ANK], 1, [0.85, 1]) }), armN: A(-110, -100), armF: A(-70, -80) };
  return { view: "front", tempo: 1.1, poses: [dip, air, land], scene: box };
}

export function plyoPushUp(): Motion {
  const [top, bot] = pushUp({}).poses;
  const b = 24;
  const hip = add([0, 17] as V, mul(dir(b), 87));
  const S = add(hip, mul(dir(b), 46));
  const air: Pose = { ...top, hip, torso: b, armN: T([S[0] - 4, 24]), armF: T([S[0] - 4, 24]) };
  return { view: "side", tempo: 0.6, poses: [bot, top, air] };
}

export function depthJump(): Motion {
  const H = 46;
  const box: Shape[] = [{ k: "poly", pts: [[-96, 0], [-96, H], [-40, H], [-40, 0]], tone: "bench" }];
  const onBox = stand({ hip: [-62, H + 95], armN: A(-100, -90), armF: A(-100, -90) });
  const step = stand({ hip: [-40, H + 92], torso: 88, legN: A(-60, -100), legF: T([-60, H + ANK]), footN: -20, armN: A(-60, -40), armF: A(-60, -40) });
  const land = stand({ hip: [-6, 58], torso: 56, legN: T([12, ANK]), legF: T([12, ANK]), armN: A(-130, -120), armF: A(-130, -120) });
  const air = stand({ hip: [10, 124], torso: 88, legN: T([12, ANK + 20]), legF: T([12, ANK + 20]), footN: -40, footF: -40, armN: A(100, 96), armF: A(100, 96) });
  return { view: "side", tempo: 1.4, poses: [onBox, step, land, air], scene: box };
}

export function ropeSlams(): Motion {
  const up = stand({ hip: [-4, 90], torso: 88, legN: T([16, ANK]), legF: T([-10, ANK]), armN: A(84, 88), armF: A(84, 88) });
  const down = stand({ hip: [-14, 66], torso: 64, legN: T([16, ANK]), legF: T([-10, ANK]), armN: A(-36, -50), armF: A(-36, -50) });
  return { view: "side", tempo: 0.55, poses: [up, down], props: ROPES };
}

export function ropeSideToSide(): Motion {
  // de frente: mãos juntas, as cordas vêm do chão à frente; o arco vai de um quadril ao outro
  const legs = { legN: T([-30, ANK], -1, [0.88, 1]), legF: T([30, ANK], 1, [0.88, 1]) };
  const mk = (x: number): Pose => ({ ...fstand({ hip: [0, 82], torso: 90 - x * 0.12, ...legs }), armN: T([x - 3, 70]), armF: T([x + 3, 70]) });
  return { view: "front", tempo: 0.5, poses: [mk(-42), mk(0), mk(42)], props: [{ k: "cable", from: [-6, 2], at: "handN" }, { k: "cable", from: [6, 2], at: "handF" }] };
}

export function ropeJacks(): Motion {
  const closed: Pose = { ...fstand({ hip: [0, 92] }), armN: A(-100, -100) };
  const open: Pose = { ...fstand({ hip: [0, 96], legN: T([-30, ANK]) }), armN: A(196, 196) };
  return { view: "front", sym: true, tempo: 0.5, poses: [closed, open], props: [{ k: "cable", from: [-16, 2], at: "handN" }, { k: "cable", from: [16, 2], at: "handF" }] };
}
