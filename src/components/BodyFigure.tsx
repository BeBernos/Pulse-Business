import { useEffect, useRef, type ReactNode } from "react";
import atlas from "../assets/body/atlas.json";
import backMuscles from "../assets/body/back-muscles.webp";
import backSkin from "../assets/body/back-skin.webp";
import backBody from "../assets/body/back.webp";
import frontMuscles from "../assets/body/front-muscles.webp";
import frontSkin from "../assets/body/front-skin.webp";
import frontBody from "../assets/body/front.webp";
import type { MuscleId } from "../lib/muscles";
import { litLevel } from "../lib/heat";

import { tr } from "../i18n";
/*
 * Boneco "Vidro" (escolhido pelo Rafael em 24/12): corpo anatômico de frente/costas em imagem (src/assets/body, do
 * Z-Anatomy, CC BY-SA 4.0) e, por cima, os músculos do treino acesos na cor do treino. Miniaturas usam `BodyLines`.
 */

export type BodySide = "front" | "back";
export const FIG_W = atlas.w;
export const FIG_H = atlas.h;

type Sprite = HTMLImageElement;
const SRC = { front: [frontBody, frontSkin, frontMuscles], back: [backBody, backSkin, backMuscles] };
const loading: Partial<Record<BodySide, Promise<Sprite[]>>> = {};

function load(side: BodySide): Promise<Sprite[]> {
  return (loading[side] ??= Promise.all(SRC[side].map((src) => new Promise<Sprite>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  }))).catch((e) => {
    delete loading[side]; // falhou (sem rede): tenta de novo na próxima
    throw e;
  }));
}

function canvas(w = FIG_W, h = FIG_H): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

/** Qualquer cor do CSS (inclusive color-mix) → [r, g, b]. */
function rgb(color: string): [number, number, number] {
  const [, x] = canvas(1, 1);
  x.fillStyle = color;
  x.fillRect(0, 0, 1, 1);
  const [r, g, b] = x.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

/** Músculo em brasa: sombra na cor funda + brilho nas partes claras, para o relevo continuar aparecendo. */
function ember(img: Sprite, [sx, sy, w, h]: number[], color: [number, number, number], level: number): HTMLCanvasElement {
  const css = (c: number[]) => `rgb(${c.map(Math.round).join(",")})`;
  const low = Math.min(...color);
  const deep = color.map((v) => v - 0.95 * low * (1 - v / 255)); // sem isto o vermelho acende rosado
  const hot = css(color) === "rgb(255,59,92)" ? "#ff7a3d" : css(color); // vermelho do Pulse brilha alaranjado
  const layer = (fill: string, times: number) => {
    const [c, x] = canvas(w, h);
    x.drawImage(img, sx, sy, w, h, 0, 0, w, h);
    x.globalCompositeOperation = "multiply";
    for (let i = 0; i < times; i++) x.drawImage(img, sx, sy, w, h, 0, 0, w, h);
    x.fillStyle = fill;
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = "destination-in";
    x.drawImage(img, sx, sy, w, h, 0, 0, w, h);
    return [c, x] as const;
  };
  const [c, x] = layer(css(deep), 0);
  x.globalCompositeOperation = "lighter";
  x.globalAlpha = 0.75 * level;
  x.drawImage(layer(hot, 2)[0], 0, 0);
  x.globalAlpha = 1;
  x.globalCompositeOperation = "destination-in";
  x.drawImage(img, sx, sy, w, h, 0, 0, w, h);
  return c;
}

/** Desfoque por reduzir e ampliar (o Safari não tem `ctx.filter`). */
function blur(src: HTMLCanvasElement, steps: number): HTMLCanvasElement {
  let out = src;
  const step = (w: number, h: number) => {
    const [c, x] = canvas(w, h);
    x.drawImage(out, 0, 0, w, h);
    out = c;
  };
  let [w, h] = [FIG_W, FIG_H];
  for (let i = 0; i < steps; i++) step((w = Math.ceil(w / 2)), (h = Math.ceil(h / 2)));
  for (let i = 0; i < steps; i++) step((w *= 2), (h *= 2));
  return out;
}

function paint(target: HTMLCanvasElement, side: BodySide, [body, skin, muscles]: Sprite[], heat: ReadonlyMap<MuscleId, number>, color: [number, number, number]) {
  const x = target.getContext("2d")!;
  const [on, o] = canvas();
  const pos = atlas[side] as Partial<Record<MuscleId, number[]>>;
  for (const [m, h] of heat) {
    const p = pos[m];
    if (!p || h <= 0) continue;
    o.globalAlpha = litLevel(h);
    o.drawImage(ember(muscles, p, color, litLevel(h)), p[4], p[5]);
  }
  const wide = blur(on, 4);
  const layer = (img: CanvasImageSource, alpha: number, mode: GlobalCompositeOperation = "source-over") => {
    x.globalCompositeOperation = mode;
    x.globalAlpha = alpha;
    x.drawImage(img, 0, 0, FIG_W, FIG_H);
  };
  x.clearRect(0, 0, FIG_W, FIG_H);
  layer(wide, 0.7);
  layer(body, 0.6);
  layer(on, 1);
  layer(wide, 0.3, "lighter");
  layer(blur(on, 2), 0.12, "lighter");
  // pele de vidro: contorno frio por cima, mais fina onde o músculo está aceso
  const [glass, g] = canvas();
  g.drawImage(skin, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#b9c4e6";
  g.fillRect(0, 0, FIG_W, FIG_H);
  g.globalCompositeOperation = "destination-out";
  g.globalAlpha = 0.65;
  g.drawImage(on, 0, 0);
  layer(glass, 0.85, "lighter");
}

const NONE: ReadonlyMap<MuscleId, number> = new Map();

/**
 * `heat`: intensidade 0–1 por músculo; a cor é o `--accent` de onde o boneco está.
 * `children`: sobreposição em SVG no sistema de coordenadas do boneco (FIG_W × FIG_H).
 */
export function BodyFigure({ side, heat = NONE, width = 142, decorative = false, children }: { side: BodySide; heat?: ReadonlyMap<MuscleId, number>; width?: number; decorative?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawn = useRef("");
  // a cor vem do CSS: confere a cada render e só repinta se algo mudou
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const color = getComputedStyle(el).color;
    const key = `${side}|${color}|${[...heat].join(";")}`;
    if (drawn.current === key) return;
    let live = true;
    load(side).then((imgs) => {
      if (!live) return;
      paint(el, side, imgs, heat, rgb(color));
      drawn.current = key;
    }).catch(() => undefined); // sem as imagens, a legenda ao lado já diz os músculos
    return () => { live = false; };
  });
  return (
    <div className="body-fig" style={{ width }} {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": side === "front" ? tr("Corpo, frente") : tr("Corpo, costas") })}>
      <canvas ref={ref} width={FIG_W} height={FIG_H} />
      {children && <svg viewBox={`0 0 ${FIG_W} ${FIG_H}`}>{children}</svg>}
    </div>
  );
}
