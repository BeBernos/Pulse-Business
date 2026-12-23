import { useCallback } from "react";
import { flushSync } from "react-dom";

type Dir = 1 | -1;

export interface SwipeNav { has: (d: Dir) => boolean; go: (d: Dir) => void }

/**
 * Deslizar o exercício da vez para o lado troca de exercício (pedido do Rafael em 04/12): o cartão segue o dedo, sai
 * de lado e o próximo entra do outro lado com uma mola leve. Só gesto de toque claramente horizontal (o dobro do
 * vertical, 14 px para decidir; para trocar, 22% da largura ou um puxão rápido): rolar, ±, RIR e digitar seguem
 * iguais. Nas pontas o cartão resiste e volta. Movimento reduzido: troca direto, sem animação.
 */
export function useSwipeDeck(nav: { current: SwipeNav }) {
  return useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    let st: { x: number; y: number; id: number; lock: boolean; t: number; lx: number; vx: number } | null = null;
    let busy = false;
    let eat = false;
    const back = () => {
      el.style.transition = still() ? "none" : "transform .4s cubic-bezier(.22,1.3,.36,1), opacity .2s ease-out";
      el.style.transform = "";
      el.style.opacity = "";
    };
    const down = (e: PointerEvent) => {
      eat = false;
      if (busy || e.pointerType === "mouse" || !e.isPrimary) return;
      // campo já aberto (digitando) e o 3D (arrastar gira a câmera) ficam com o gesto; o número grande parado não
      const t = e.target as Element;
      if (t.closest("textarea, select, .m3d-stage, [data-noswipe]") || (t.closest("input") && t === document.activeElement)) return;
      st = { x: e.clientX, y: e.clientY, id: e.pointerId, lock: false, t: e.timeStamp, lx: e.clientX, vx: 0 };
    };
    const move = (e: PointerEvent) => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x;
      const dy = e.clientY - st.y;
      if (!st.lock) {
        if (Math.hypot(dx, dy) < 14) return;
        if (Math.abs(dx) < Math.abs(dy) * 2) { st = null; return; } // é rolagem
        st.lock = true;
        try { el.setPointerCapture(e.pointerId); } catch { /* já solto */ }
        el.style.transition = "none";
      }
      if (e.timeStamp > st.t) st.vx = (e.clientX - st.lx) / (e.timeStamp - st.t);
      st.t = e.timeStamp;
      st.lx = e.clientX;
      if (still()) return;
      const x = nav.current.has(dx < 0 ? 1 : -1) ? dx : dx / 4; // sem vizinho: resiste
      el.style.transform = `translateX(${x}px)`;
      el.style.opacity = String(1 - Math.min(0.4, Math.abs(x) / el.offsetWidth));
    };
    const up = (e: PointerEvent) => {
      if (!st || e.pointerId !== st.id) return;
      const s = st;
      st = null;
      if (!s.lock) return;
      eat = true; // o dedo que deslizou não aperta o botão onde parou
      const dx = e.clientX - s.x;
      const d: Dir = dx < 0 ? 1 : -1;
      const w = el.offsetWidth;
      const far = Math.abs(dx) > Math.max(72, w * 0.22) || (Math.abs(dx) > 36 && Math.abs(s.vx) > 0.45 && Math.sign(s.vx) === Math.sign(dx));
      if (e.type === "pointercancel" || !far || !nav.current.has(d)) return back();
      const land = () => {
        flushSync(() => nav.current.go(d));
        if (el.getBoundingClientRect().top < 0) window.scrollTo({ top: 0 });
      };
      if (still()) { land(); back(); return; }
      busy = true;
      el.style.transition = "transform .16s cubic-bezier(.4,0,1,1), opacity .16s ease-in";
      el.style.transform = `translateX(${-d * w}px)`;
      el.style.opacity = "0";
      window.setTimeout(() => {
        land();
        el.style.transition = "none";
        el.style.transform = `translateX(${d * w * 0.45}px)`;
        void el.offsetWidth; // aplica a posição de entrada antes de animar
        el.style.transition = "transform .48s cubic-bezier(.22,1.28,.36,1), opacity .24s ease-out";
        el.style.transform = "";
        el.style.opacity = "";
        busy = false;
      }, 160);
    };
    const click = (e: MouseEvent) => { if (eat) { eat = false; e.stopPropagation(); e.preventDefault(); } };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
    };
  }, [nav]);
}
