import { existsSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIBRARY } from "./library";
import { VIDEO_NAMES, videoSlug, videoThumb, videoUrl } from "./videos";

describe("vídeos dos exercícios", () => {
  it("cada nome existe na biblioteca e tem o arquivo", () => {
    const names = new Set(LIBRARY.map((e) => e.name));
    for (const n of VIDEO_NAMES) {
      expect(names.has(n), n).toBe(true);
      expect(existsSync(`public/${videoUrl(n)}`), n).toBe(true);
      expect(existsSync(`public/${videoThumb(n)}`), n).toBe(true);
    }
  });
  it("peso: nenhum vídeo passa de 700 KB e a pasta de 80 MB (o repositório guarda cada versão para sempre)", () => {
    const sizes = readdirSync("public/videos").map((f) => ({ f, kb: statSync(`public/videos/${f}`).size / 1024 }));
    expect(sizes.filter((x) => x.kb > 700).map((x) => x.f)).toEqual([]);
    expect(sizes.reduce((a, x) => a + x.kb, 0) / 1024).toBeLessThan(80);
  });
  it("slug e endereço", () => {
    expect(videoSlug("Machine Rear Delt Seated Fly")).toBe("machine-rear-delt-seated-fly");
    expect(videoSlug("90/90 Hip Switch (Floor)")).toBe("90-90-hip-switch-floor");
    expect(videoUrl("Seated Leg Press")).toBe("videos/seated-leg-press.mp4");
    expect(videoUrl("Nada")).toBeUndefined();
  });
});
