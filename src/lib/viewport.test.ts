import { describe, expect, it } from "vitest";
import { stuckGap } from "./viewport";

describe("stuckGap (barra do descanso no iPhone)", () => {
  it("tela normal: não mexe", () => expect(stuckGap(797, { offsetTop: 0, height: 797 })).toBe(0));
  it("teclado fechou e a área visível ficou deslocada: desce o que falta", () => expect(stuckGap(797, { offsetTop: 300, height: 797 })).toBe(300));
  it("teclado aberto: não sobe a barra", () => expect(stuckGap(797, { offsetTop: 120, height: 460 })).toBe(0));
});
