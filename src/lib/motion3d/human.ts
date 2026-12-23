/**
 * Corpo humano 3D (modelo "Superhero Male" do Universal Base Characters, de Quaternius — licença CC0,
 * arquivo em `public/models/human.glb`, sem textura de pele: acabamento próprio do app).
 *
 * Não tem animação própria: a cada quadro copia a pose do boneco do app (que continua calculando tudo,
 * invisível) osso por osso. Assim todo exercício (poses à mão ou vindas do 2D) serve no corpo novo.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { LimbG } from "./body";
import { DIM } from "./poses";
import type { MuscleId, MuscleMap } from "../muscles";

let cached: Promise<THREE.Object3D> | null = null;
/** Baixa o modelo uma vez (o service worker não guarda: sem internet, fica o boneco antigo). */
export function loadHuman(): Promise<THREE.Object3D> {
  cached ??= new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/human.glb`).then((g) => g.scene);
  cached.catch(() => (cached = null));
  return cached;
}

export interface Src {
  root: THREE.Object3D;
  pelvis: THREE.Object3D;
  lumbar: THREE.Object3D;
  chest: THREE.Object3D;
  headG: THREE.Object3D;
  armL: LimbG;
  armR: LimbG;
  legL: LimbG;
  legR: LimbG;
}

// ---------- músculos: regiões na pose de repouso do modelo (T, olhando para +z, esquerda = +x) ----------
const sb = (v: number, lo: number, hi: number, e = 0.022) => {
  const s = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return s(lo - e, lo + e, v) * (1 - s(hi - e, hi + e, v));
};
/** ax = |x|, y, n = normal (z = frente, y = cima, o = para fora do corpo) */
type Rule = (ax: number, y: number, nz: number, ny: number, no: number) => number;
const F = (nz: number) => sb(nz, 0.15, 2, 0.15);
const Bk = (nz: number) => sb(nz, -2, -0.15, 0.15);
const RULES: Record<MuscleId, Rule> = {
  peito_sup: (ax, y, nz) => sb(ax, -1, 0.19) * sb(y, 1.36, 1.47) * F(nz),
  peito: (ax, y, nz) => sb(ax, -1, 0.19) * sb(y, 1.23, 1.37) * F(nz),
  delt_ant: (ax, y, nz) => sb(ax, 0.16, 0.32) * sb(y, 1.36, 1.58) * F(nz),
  delt_lat: (ax, y, _nz, ny, no) => sb(ax, 0.17, 0.34) * sb(y, 1.4, 1.62) * Math.max(sb(ny, 0.2, 2, 0.15), sb(no, 0.3, 2, 0.15)),
  delt_post: (ax, y, nz) => sb(ax, 0.16, 0.32) * sb(y, 1.36, 1.58) * Bk(nz),
  manguito: (ax, y, nz) => sb(ax, 0.06, 0.17) * sb(y, 1.3, 1.45) * Bk(nz),
  dorsal: (ax, y, nz) => sb(ax, 0.05, 0.21) * sb(y, 1.1, 1.38) * Bk(nz),
  costas_media: (ax, y, nz) => sb(ax, -1, 0.12) * sb(y, 1.3, 1.5) * Bk(nz),
  trapezio_sup: (ax, y, nz, ny) => sb(ax, -1, 0.18) * sb(y, 1.46, 1.6) * Math.max(Bk(nz), sb(ny, 0.4, 2, 0.15)),
  lombar: (ax, y, nz) => sb(ax, -1, 0.1) * sb(y, 0.98, 1.16) * Bk(nz),
  biceps: (ax, y, nz) => sb(ax, 0.24, 0.45) * sb(y, 1.38, 1.55) * F(nz),
  braquial: (ax, y, nz, _ny, no) => sb(ax, 0.36, 0.47) * sb(y, 1.38, 1.55) * Math.max(F(nz) * 0.6, sb(no, 0.2, 2, 0.15)),
  triceps: (ax, y, nz) => sb(ax, 0.24, 0.45) * sb(y, 1.38, 1.55) * Bk(nz),
  antebraco: (ax, y) => sb(ax, 0.47, 0.71) * sb(y, 1.38, 1.53),
  abdomen: (ax, y, nz) => sb(ax, -1, 0.12) * sb(y, 0.98, 1.24) * F(nz),
  obliquos: (ax, y, _nz, _ny, no) => sb(ax, 0.08, 0.2) * sb(y, 0.98, 1.22) * sb(no, 0.25, 2, 0.15),
  gluteo: (ax, y, nz) => sb(ax, -1, 0.19) * sb(y, 0.8, 1.02) * Bk(nz),
  gluteo_medio: (ax, y, _nz, _ny, no) => sb(ax, 0.1, 0.22) * sb(y, 0.88, 1.05) * sb(no, 0.3, 2, 0.15),
  quadriceps: (ax, y, nz) => sb(ax, 0.03, 0.21) * sb(y, 0.55, 0.92) * F(nz),
  posterior: (ax, y, nz) => sb(ax, 0.03, 0.21) * sb(y, 0.55, 0.84) * Bk(nz),
  adutores: (ax, y, _nz, _ny, no) => sb(ax, -1, 0.11) * sb(y, 0.6, 0.88) * sb(no, -2, -0.3, 0.15),
  gastrocnemio: (ax, y, nz) => sb(ax, 0.04, 0.21) * sb(y, 0.27, 0.52) * Bk(nz),
  soleo: (ax, y, nz) => sb(ax, 0.04, 0.21) * sb(y, 0.12, 0.3) * Bk(nz),
};

function heatAttr(geo: THREE.BufferGeometry, muscles?: MuscleMap) {
  const pos = geo.getAttribute("position");
  const nor = geo.getAttribute("normal");
  const out = new Float32Array(pos.count * 2);
  const prim = (muscles?.primary ?? []).map((m) => RULES[m]).filter(Boolean);
  const sec = (muscles?.secondary ?? []).map((m) => RULES[m]).filter(Boolean);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const a = [Math.abs(x), pos.getY(i), nor.getZ(i), nor.getY(i), Math.sign(x) * nor.getX(i)] as const;
    out[i * 2] = prim.reduce((v, f) => Math.max(v, f(...a)), 0);
    out[i * 2 + 1] = sec.reduce((v, f) => Math.max(v, f(...a)), 0);
  }
  geo.setAttribute("aHeat", new THREE.BufferAttribute(out, 2));
}

/** Acabamento do app: grafite claro fosco, relevo do modelo (normal map) e músculos do exercício acesos. */
function skin(src: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: 0xaab1c2,
    roughness: 0.5,
    metalness: 0.02,
    normalMap: src.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: src.roughnessMap ?? src.metalnessMap,
    envMapIntensity: 0.55,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uM1 = { value: new THREE.Color(0xff2448) };
    sh.uniforms.uM2 = { value: new THREE.Color(0xf0708a) };
    sh.uniforms.uRim = { value: new THREE.Color(0x9aa8ff) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aHeat;\nvarying vec2 vHeat;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHeat = aHeat;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vHeat;\nuniform vec3 uM1;\nuniform vec3 uM2;\nuniform vec3 uRim;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float hP = smoothstep(0.05, 0.95, vHeat.x);
float hS = smoothstep(0.05, 0.95, vHeat.y) * (1.0 - hP);
diffuseColor.rgb = mix(diffuseColor.rgb, uM2, hS * 0.62);
diffuseColor.rgb = mix(diffuseColor.rgb, uM1, hP * 0.88);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        // contorno frio e suave (separa o corpo do fundo escuro) + brilho leve dos músculos do exercício
        `#include <emissivemap_fragment>
float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
totalEmissiveRadiance += uRim * rim * 0.32 * (1.0 - hP);
totalEmissiveRadiance += uM1 * hP * 0.22 + uM2 * hS * 0.06;`,
      );
  };
  m.customProgramCacheKey = () => "pulse-human";
  return m;
}

type Kind = "trunk" | "limb" | "foot";
interface Link {
  bone: THREE.Bone;
  from: () => THREE.Quaternion;
  kind: Kind;
  /** inv(B0) * Q0: base de repouso → orientação de repouso do osso */
  rest: THREE.Quaternion;
}

const RZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
const UP = new THREE.Vector3(0, 1, 0);
const FRONT = new THREE.Vector3(0, 0, 1);
function basisQ(y: THREE.Vector3, z: THREE.Vector3) {
  const yy = y.clone().normalize();
  const zz = z.clone().addScaledVector(yy, -z.dot(yy)).normalize();
  const xx = new THREE.Vector3().crossVectors(yy, zz).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, zz));
}

/** Põe o corpo na cena e devolve `update()`, que copia a pose do boneco do app. */
export function attachHuman(scene: THREE.Scene, model: THREE.Object3D, s: Src, muscles?: MuscleMap, grip = false): { update(): void; object: THREE.Object3D; grip(side: "l" | "r"): THREE.Object3D; sole(side: "l" | "r"): THREE.Object3D; tips(side: "l" | "r"): THREE.Object3D[] } {
  const obj = model.clone(true);
  // clone() de malha com esqueleto: refaz o vínculo dos ossos na cópia
  const bones = new Map<string, THREE.Bone>();
  obj.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone);
  });
  obj.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh) return;
    sm.skeleton = new THREE.Skeleton(sm.skeleton.bones.map((b) => bones.get(b.name)!), sm.skeleton.boneInverses);
    sm.bind(sm.skeleton, sm.bindMatrix);
    sm.geometry = sm.geometry.clone();
    heatAttr(sm.geometry, muscles);
    sm.material = skin(sm.material as THREE.MeshStandardMaterial);
    sm.castShadow = true;
    sm.receiveShadow = true;
    sm.frustumCulled = false;
  });
  scene.add(obj);
  obj.updateMatrixWorld(true);
  const B = (n: string) => {
    const b = bones.get(n);
    if (!b) throw new Error(`osso ${n} não está no modelo`);
    return b;
  };
  const wpos = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());

  // comprimento dos ossos igual ao do boneco do app (mãos e pés caem onde está o equipamento)
  const fit = (child: string, len: number) => {
    const c = B(child);
    const d = wpos(c).distanceTo(wpos(c.parent!));
    c.position.multiplyScalar(len / d);
  };
  for (const sd of ["l", "r"]) {
    fit(`lowerarm_${sd}`, DIM.upper);
    fit(`hand_${sd}`, DIM.fore);
    fit(`calf_${sd}`, DIM.thigh);
    fit(`foot_${sd}`, DIM.shin);
  }
  obj.updateMatrixWorld(true);

  const wq = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
  const links: Link[] = [];
  const add = (name: string, from: () => THREE.Quaternion, kind: Kind, child?: string) => {
    const bone = B(name);
    const q0 = wq(bone);
    let b0: THREE.Quaternion;
    if (kind === "trunk") b0 = new THREE.Quaternion();
    else if (kind === "foot") b0 = basisQ(UP, wpos(B(child!)).sub(wpos(bone)).setY(0));
    else b0 = basisQ(wpos(B(child!)).sub(wpos(bone)), FRONT);
    links.push({ bone, from, kind, rest: b0.invert().multiply(q0) });
  };
  const mid = (a: THREE.Object3D, b: THREE.Object3D) => () => wq(a).slerp(wq(b), 0.5);
  add("pelvis", () => wq(s.pelvis), "trunk");
  add("spine_01", () => wq(s.lumbar), "trunk");
  add("spine_02", mid(s.lumbar, s.chest), "trunk");
  add("spine_03", () => wq(s.chest), "trunk");
  add("neck_01", mid(s.chest, s.headG), "trunk");
  add("Head", () => wq(s.headG), "trunk");
  for (const [sd, arm, leg] of [["l", s.armL, s.legL], ["r", s.armR, s.legR]] as const) {
    add(`upperarm_${sd}`, () => wq(arm.twist), "limb", `lowerarm_${sd}`);
    add(`lowerarm_${sd}`, () => wq(arm.joint), "limb", `hand_${sd}`);
    add(`hand_${sd}`, () => wq(arm.end), "limb", `middle_01_${sd}`);
    add(`thigh_${sd}`, () => wq(leg.twist), "limb", `calf_${sd}`);
    add(`calf_${sd}`, () => wq(leg.joint), "limb", `foot_${sd}`);
    add(`foot_${sd}`, () => wq(leg.end), "foot", `ball_${sd}`);
  }
  // dedos: fechados no pegador quando a mão segura algo; relaxados no resto
  const curl = grip ? [62, 78, 48] : [14, 22, 14];
  for (const sd of ["l", "r"]) {
    const axis = new THREE.Vector3(0, 0, sd === "l" ? -1 : 1);
    for (const f of ["index", "middle", "ring", "pinky", "thumb"]) {
      for (let k = 1; k <= 3; k++) {
        const b = bones.get(`${f}_0${k}_${sd}`);
        if (!b) continue;
        const a = f === "thumb" ? curl[k - 1] * 0.45 : curl[k - 1];
        const local = axis.clone().applyQuaternion(wq(b).invert());
        b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(local, (a * Math.PI) / 180));
        b.updateMatrixWorld(true);
      }
    }
  }
  // ponto de pegada: no meio da mão fechada, eixo x atravessando a palma (onde vai o pegador do halter)
  const grips = {} as Record<"l" | "r", THREE.Object3D>;
  for (const sd of ["l", "r"] as const) {
    const h = B(`hand_${sd}`);
    const knuckle = wpos(B(`middle_01_${sd}`));
    const across = wpos(B(`index_01_${sd}`)).sub(wpos(B(`pinky_01_${sd}`))).normalize();
    const palm = new THREE.Vector3().crossVectors(across, knuckle.clone().sub(wpos(h))).normalize();
    const g = new THREE.Group();
    g.position.copy(knuckle).addScaledVector(knuckle.clone().sub(wpos(h)).normalize(), -0.025).addScaledVector(palm, sd === "l" ? -0.03 : 0.03);
    const y = knuckle.clone().sub(wpos(h)).normalize();
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, y.clone().addScaledVector(across, -y.dot(across)).normalize(), new THREE.Vector3().crossVectors(across, y).normalize()));
    h.attach(g);
    grips[sd] = g;
  }
  // meio da sola (no chão, na pose de repouso)
  const soles = {} as Record<"l" | "r", THREE.Object3D>;
  for (const sd of ["l", "r"] as const) {
    const f = B(`foot_${sd}`);
    const g = new THREE.Group();
    g.position.copy(wpos(f).add(wpos(B(`ball_${sd}`))).multiplyScalar(0.5).setY(0));
    f.attach(g);
    soles[sd] = g;
  }
  // calcanhar e ponta do pé (da malha, na pose de repouso): contato com plataformas
  obj.updateMatrixWorld(true);
  const ends = { l: [Infinity, -Infinity, Infinity], r: [Infinity, -Infinity, Infinity] };
  const v = new THREE.Vector3();
  obj.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh) return;
    const idx = sm.geometry.getAttribute("skinIndex");
    const wt = sm.geometry.getAttribute("skinWeight");
    for (let i = 0; i < idx.count; i++) {
      let best = 0;
      for (let k = 1; k < 4; k++) if (wt.getComponent(i, k) > wt.getComponent(i, best)) best = k;
      const m = /^(foot|ball)_(l|r)$/.exec(sm.skeleton.bones[idx.getComponent(i, best)]?.name ?? "");
      if (!m) continue;
      sm.getVertexPosition(i, v).applyMatrix4(sm.matrixWorld);
      const e = ends[m[2] as "l" | "r"];
      e[0] = Math.min(e[0], v.z);
      e[1] = Math.max(e[1], v.z);
      e[2] = Math.min(e[2], v.y);
    }
  });
  const tips = {} as Record<"l" | "r", THREE.Object3D[]>;
  for (const sd of ["l", "r"] as const) {
    const g = soles[sd];
    const c = g.getWorldPosition(new THREE.Vector3());
    tips[sd] = [ends[sd][0] + 0.01, ends[sd][1] - 0.01].map((z) => {
      const t = new THREE.Object3D();
      t.position.set(0, ends[sd][2] - c.y, z - c.z);
      g.add(t);
      return t;
    });
  }
  // mão e dedos do pé que encostam no chão deitam nele (sem isso os dedos seguem a linha do braço/pé e furam o chão)
  const flats = (["l", "r"] as const).flatMap((sd) => {
    const h = B(`hand_${sd}`);
    const ball = B(`ball_${sd}`);
    const local = (b: THREE.Object3D, w: THREE.Vector3) => w.normalize().applyQuaternion(wq(b).invert());
    return [
      { bone: h, along: local(h, wpos(B(`middle_01_${sd}`)).sub(wpos(h))), len: 0.17, hand: true },
      { bone: ball, along: local(ball, wpos(ball).sub(wpos(B(`foot_${sd}`)))), len: 0.07, hand: false },
    ];
  });
  // pelve do modelo em relação ao centro dos quadris do boneco
  const pelvisB = B("pelvis");
  const hipMid = wpos(B("thigh_l")).add(wpos(B("thigh_r"))).multiplyScalar(0.5);
  const pelvisOff = wpos(pelvisB).sub(hipMid);

  // amostra da malha (1 em cada 5 vértices) para achar o ponto mais baixo a cada quadro
  const probe: [THREE.SkinnedMesh, number][] = [];
  obj.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh) for (let i = 0; i < sm.geometry.getAttribute("position").count; i += 5) probe.push([sm, i]);
  });
  const pv = new THREE.Vector3();

  return {
    object: obj,
    grip: (sd) => grips[sd],
    sole: (sd) => soles[sd],
    tips: (sd) => tips[sd],
    update() {
      obj.position.y = 0;
      obj.updateMatrixWorld(true);
      const p = s.pelvis.getWorldPosition(new THREE.Vector3()).add(pelvisOff.clone().applyQuaternion(wq(s.pelvis)));
      pelvisB.position.copy(pelvisB.parent!.worldToLocal(p));
      for (const l of links) {
        const src = l.from();
        const S = l.kind === "limb" ? src.multiply(RZ) : src;
        const target = S.multiply(l.rest);
        const parentQ = wq(l.bone.parent!);
        l.bone.quaternion.copy(parentQ.invert().multiply(target));
        l.bone.updateMatrixWorld(true);
      }
      const hip = wpos(pelvisB);
      for (const f of flats) {
        const bp = wpos(f.bone);
        const q = wq(f.bone);
        const al = f.along.clone().applyQuaternion(q);
        if (bp.y + al.y * f.len > 0.012) continue;
        // mão: dedos para longe do quadril; pé: segue o pé deitado, ou (na ponta do pé, prancha) aponta para o quadril
        const h = new THREE.Vector3(al.x, 0, al.z);
        if (f.hand) h.set(bp.x - hip.x, 0, bp.z - hip.z);
        else if (h.length() < 0.3) h.set(hip.x - bp.x, 0, hip.z - bp.z);
        if (h.lengthSq() < 1e-6) continue;
        const target = new THREE.Quaternion().setFromUnitVectors(al, h.normalize()).multiply(q);
        f.bone.quaternion.copy(wq(f.bone.parent!).invert().multiply(target));
        f.bone.updateMatrixWorld(true);
      }
      // o corpo do modelo é mais grosso que o boneco: joelho, mão ou quadril no chão afundariam; sobe o que faltar
      let low = Infinity;
      for (const [sm, i] of probe) low = Math.min(low, sm.getVertexPosition(i, pv).applyMatrix4(sm.matrixWorld).y);
      if (low < 0) {
        obj.position.y = -low;
        obj.updateMatrixWorld(true);
      }
    },
  };
}

/** ponto (x, y local) dentro do polígono da peça extrudada; peça sem polígono = caixa */
const inShape = (m: THREE.Mesh, q: THREE.Vector3) => {
  const pts = m.userData.poly as [number, number][] | undefined;
  if (!pts) return true;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > q.y !== yj > q.y && q.x < ((xj - xi) * (q.y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const TRUNK = /^(pelvis|spine_|neck_|Head|clavicle_|upperarm_|thigh_|calf_|foot_|ball_)/;
const HELD = /^(hand|index|middle|ring|pinky|thumb)_/;
/**
 * Conferência (testes visuais): quantos vértices do corpo entram em cada peça do aparelho (caixa local
 * da peça, encolhida `tol`), e o ponto mais baixo do corpo. A mão segurando o pegador não conta.
 */
export function penetration(human: THREE.Object3D, parts: THREE.Mesh[], tol = 0.012) {
  const hits = new Map<THREE.Mesh, number>();
  const depth = new Map<THREE.Mesh, number>();
  let floor = Infinity;
  const v = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  const boxes = parts.map((m) => {
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox!;
    const d = bb.getSize(new THREE.Vector3());
    // peça fina (barra, cabo): encolhe menos, senão nada conta
    const b = bb.clone().expandByScalar(-Math.min(tol, Math.min(d.x, d.y, d.z) * 0.2));
    return { m, b, inv: inv.clone().copy(m.matrixWorld).invert() };
  });
  human.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh) return;
    const idx = sm.geometry.getAttribute("skinIndex");
    const wt = sm.geometry.getAttribute("skinWeight");
    const n = sm.geometry.getAttribute("position").count;
    for (let i = 0; i < n; i++) {
      sm.getVertexPosition(i, v);
      v.applyMatrix4(sm.matrixWorld);
      floor = Math.min(floor, v.y);
      let best = 0;
      for (let k = 1; k < 4; k++) if (wt.getComponent(i, k) > wt.getComponent(i, best)) best = k;
      const held = HELD.test(sm.skeleton.bones[idx.getComponent(i, best)]?.name ?? "");
      for (const { m, b, inv: iv } of boxes) {
        if (held && m.userData.held) continue;
        const q = v.clone().applyMatrix4(iv);
        if (!b.containsPoint(q) || !inShape(m, q)) continue;
        hits.set(m, (hits.get(m) ?? 0) + 1);
        (m.userData.by ||= new Set<string>()).add(sm.skeleton.bones[idx.getComponent(i, best)]?.name);
        const d = Math.min(q.x - b.min.x, b.max.x - q.x, q.y - b.min.y, b.max.y - q.y, q.z - b.min.z, b.max.z - q.z);
        depth.set(m, Math.max(depth.get(m) ?? 0, d));
      }
    }
  });
  return { floor, hits, depth };
}

/** quanto o corpo afunda numa peça (caixa): para cada saída (±x, ±y, ±z locais) quanto a peça precisa andar; 0 = nada dentro */
export function sink(human: THREE.Object3D, m: THREE.Mesh): number[] {
  m.geometry.computeBoundingBox();
  const b = m.geometry.boundingBox!;
  const inner = b.clone().expandByScalar(-0.005);
  const iv = m.matrixWorld.clone().invert();
  const v = new THREE.Vector3();
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  let n = 0;
  const sum = new THREE.Vector3();
  const bonePos = new Map<THREE.Object3D, THREE.Vector3>();
  human.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh) return;
    const c = sm.geometry.getAttribute("position").count;
    const idx = sm.geometry.getAttribute("skinIndex");
    const wt = sm.geometry.getAttribute("skinWeight");
    for (let i = 0; i < c; i += 3) {
      // só tronco, quadril e coxas: braço e perna que esbarram são da pose, não do banco
      let best = 0;
      for (let k = 1; k < 4; k++) if (wt.getComponent(i, k) > wt.getComponent(i, best)) best = k;
      if (!TRUNK.test(sm.skeleton.bones[idx.getComponent(i, best)]?.name ?? "")) continue;
      sm.getVertexPosition(i, v).applyMatrix4(sm.matrixWorld).applyMatrix4(iv);
      if (!inner.containsPoint(v) || !inShape(m, v)) continue;
      n++;
      // lado do corpo = onde está o osso (a malha é casca: a pele dentro da peça não diz de que lado está o membro)
      const bone = sm.skeleton.bones[idx.getComponent(i, best)];
      let bp = bonePos.get(bone);
      if (!bp) bonePos.set(bone, (bp = bone.getWorldPosition(new THREE.Vector3()).applyMatrix4(iv)));
      sum.add(bp);
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a], v.getComponent(a));
        hi[a] = Math.max(hi[a], v.getComponent(a));
      }
    }
  });
  if (!n) return [0, 0, 0, 0, 0, 0];
  // [−x, +x, −y, +y, −z, +z]: a peça vai para − até passar do ponto mais baixo, para + até passar do mais alto;
  // só vale sair para o lado oposto ao do corpo (senão a peça atravessa o membro e para do outro lado)
  const c = sum.divideScalar(n);
  const mid = b.getCenter(new THREE.Vector3());
  return [0, 1, 2].flatMap((a) => {
    const bodyLow = c.getComponent(a) < mid.getComponent(a);
    return [bodyLow ? Infinity : b.max.getComponent(a) - lo[a], bodyLow ? hi[a] - b.min.getComponent(a) : Infinity];
  });
}
