import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../../components/Icon";
import { restPush } from "../../push";
import { useNow } from "../../hooks";
import { fmtClock } from "../../lib/metrics";
import { stuckGap } from "../../lib/viewport";
import { tr } from "../../i18n";

/** Descanso do treino: contagem (sobrevive a fechar o app), bipe e tela cheia. */

export interface RestState {
  endsAt: number;
  total: number;
  label: string;
  /** Cronômetro de série por tempo: ao terminar preenche as reps (segundos) desta série. */
  setId?: string;
  /** Passo do aquecimento: item, lado, o que está sendo contado; no descanso entre séries, `setId` = a próxima. */
  step?: { i: number; side: number; sub: string; last: boolean; setId?: string };
}

export const REST_KEY = "app-treino:rest";

/** O descanso sobrevive a sair da tela e voltar (fica no localStorage do aparelho). */
export function useRestTimer() {
  const [rest, setRestState] = useState<RestState | null>(() => {
    try {
      const r = JSON.parse(localStorage.getItem(REST_KEY) ?? "null") as RestState | null;
      return r && r.endsAt > Date.now() - 60_000 ? r : null;
    } catch {
      return null;
    }
  });
  // o botão da notificação (LiveWorkout) mexeu no descanso: relê
  useEffect(() => {
    const on = () => { try { setRestState(JSON.parse(localStorage.getItem(REST_KEY) ?? "null")); } catch { /* sem armazenamento */ } };
    window.addEventListener("pulso-live", on);
    return () => window.removeEventListener("pulso-live", on);
  }, []);
  const setRest = useCallback((r: RestState | null) => {
    setRestState(r);
    restPush(r?.endsAt ?? null, r?.label);
    try {
      if (r) localStorage.setItem(REST_KEY, JSON.stringify(r));
      else localStorage.removeItem(REST_KEY);
    } catch {
      /* armazenamento indisponível */
    }
  }, []);
  return [rest, setRest] as const;
}

/** Mantém o descanso (barra ou tela cheia) na borda de baixo do que se vê; ver `stuckGap`. */
function useStayAtBottom() {
  const ref = useRef<HTMLDivElement>(null);
  const fix = useCallback(() => {
    const el = ref.current;
    const view = window.visualViewport;
    if (!el || !view) return;
    el.style.transform = "";
    const gap = stuckGap(el.getBoundingClientRect().bottom, view);
    if (gap) el.style.transform = `translateY(${gap}px)`;
  }, []);
  useLayoutEffect(fix); // a cada redesenho: a contagem anda 4x por segundo
  useEffect(() => {
    const view = window.visualViewport;
    view?.addEventListener("resize", fix);
    view?.addEventListener("scroll", fix);
    window.addEventListener("scroll", fix, { passive: true });
    return () => {
      view?.removeEventListener("resize", fix);
      view?.removeEventListener("scroll", fix);
      window.removeEventListener("scroll", fix);
    };
  }, [fix]);
  return ref;
}

let audioCtx: AudioContext | null = null;

/** O iPhone só libera som dentro de um toque: qualquer toque no treino deixa o bipe pronto para o fim do descanso. */
function unlockAudio() {
  try {
    if (!audioCtx) {
      // toca por cima da música sem parar nada (o botão de silencioso do iPhone também cala o bipe)
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "ambient";
      audioCtx = new AudioContext();
    }
    if (audioCtx.state !== "running") void audioCtx.resume().catch(() => undefined);
  } catch {
    /* áudio indisponível */
  }
}

function beep() {
  try {
    unlockAudio();
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    [0, 0.18, 0.36].forEach((d, i) => {
      const o = audioCtx!.createOscillator();
      const g = audioCtx!.createGain();
      o.frequency.value = i === 2 ? 1320 : 880;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.3, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.15);
      o.connect(g).connect(audioCtx!.destination);
      o.start(t + d);
      o.stop(t + d + 0.16);
    });
  } catch {
    /* áudio indisponível */
  }
}

export function RestTimer({ rest, onChange, vibrate, sound, onTimedDone, onNext, full, after }: { rest: RestState | null; onChange: (r: RestState | null) => void; vibrate: boolean; sound: boolean; onTimedDone: (r: RestState) => void; onNext?: { label: string; run: () => void }; full?: boolean; after?: { name: string; set: string } }) {
  const now = useNow(250);
  const box = useStayAtBottom();
  const fired = useRef<number | null>(null);
  // tela cheia (Atmosfera) até tocar em "Ver o treino": aí vira a barra de baixo até o próximo descanso
  const [mini, setMini] = useState<number | null>(null);
  const left = rest ? rest.endsAt - now : 0;
  useEffect(() => {
    if (!rest || left > 0 || fired.current === rest.endsAt) return;
    fired.current = rest.endsAt;
    if (vibrate && navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 400]);
    if (sound) beep();
    if (rest.setId) onTimedDone(rest);
  }, [rest, left, vibrate, sound, onTimedDone]);
  // olhando para o cronômetro: o aviso do servidor não precisa chegar
  const near = !!rest && left <= 3000;
  useEffect(() => {
    if (near && document.visibilityState === "visible") restPush(null);
  }, [near]);
  useEffect(() => {
    if (!sound) return;
    document.addEventListener("click", unlockAudio, true);
    return () => document.removeEventListener("click", unlockAudio, true);
  }, [sound]);
  useEffect(() => {
    if (rest && left < -60_000) onChange(null);
  }, [rest, left, onChange]);
  if (!rest) return null;
  const over = left <= 0;
  const pct = Math.max(0, Math.min(1, 1 - left / (rest.total * 1000)));
  const R = 28;
  const C = 2 * Math.PI * R;
  const start = Math.round((rest.endsAt - rest.total * 1000) / 1000); // ±15 muda fim e total juntos: o começo fica igual
  const minus = () => onChange({ ...rest, endsAt: rest.endsAt - 15_000, total: Math.max(15, rest.total - 15) });
  const plus = () => onChange({ ...rest, endsAt: Math.max(Date.now(), rest.endsAt) + 15_000, total: rest.total + 15 });
  if (full && mini !== start) {
    const RF = 124;
    const CF = 2 * Math.PI * RF;
    return (
      <div ref={box} className={`rest-full ${over ? "over" : ""}`} role="status">
        <div className="rf-aura" aria-hidden />
        {rest.step && <div className="rf-now"><b>{rest.label}</b>{rest.step.sub && <span className="muted">{rest.step.sub}</span>}</div>}
        <span className="muted">{over ? (rest.setId ? tr("Tempo!") : tr("Bora!")) : rest.setId ? tr("Série por tempo") : tr("Descanso")}</span>
        <div className="rf-ring">
          <svg viewBox="0 0 260 260" aria-hidden>
            <circle cx="130" cy="130" r={RF} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="3" />
            <circle cx="130" cy="130" r={RF} fill="none" stroke="var(--text)" strokeWidth="3" strokeLinecap="round" strokeDasharray={CF} strokeDashoffset={CF * pct} style={{ transition: "stroke-dashoffset .25s linear" }} transform="rotate(-90 130 130)" />
          </svg>
          <b className="clock">{over ? `+${fmtClock(-left)}` : fmtClock(left + 999)}</b>
        </div>
        <div className="rf-btns">
          <button onClick={minus} aria-label={tr("Menos 15 segundos")}>−15 s</button>
          <button onClick={plus} aria-label={tr("Mais 15 segundos")}>+15 s</button>
          <button className="solid" onClick={() => onChange(null)}>{over ? tr("Fechar") : tr("Pular")}</button>
        </div>
        {over && onNext && <button className="btn primary lg rf-next" onClick={onNext.run}>{onNext.label}</button>}
        {after ? (
          <div className="rf-after">
            <span className="tiny muted">{tr("Depois")}</span>
            <b>{after.name}</b>
            <span className="num muted">{after.set}</span>
          </div>
        ) : !rest.step && <div className="small muted">{rest.label}</div>}
        <button className="rf-mini small muted" onClick={() => setMini(start)}>{tr("Ver o treino")}</button>
      </div>
    );
  }
  return (
    <>
    <div className="rest-space" aria-hidden />
    <div ref={box} className={`rest ${over ? "over" : ""}`}>
      <div className="inner">
        <div style={{ position: "relative", width: 66, height: 66, flex: "none" }}>
          <svg width="66" height="66" viewBox="0 0 66 66" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="33" cy="33" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="5" />
            <circle cx="33" cy="33" r={R} fill="none" stroke={over ? "var(--blue)" : "var(--accent)"} strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: "stroke-dashoffset .25s linear" }} />
          </svg>
          <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><Icon name={rest.setId ? "stopwatch" : "timer"} size={18} /></span>
        </div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="tiny muted bold" style={{ textTransform: "uppercase", letterSpacing: ".08em" }}>{over ? (rest.setId ? tr("Tempo!") : tr("Bora!")) : rest.setId ? tr("Série por tempo") : tr("Descanso")}</div>
          <div className="clock" style={{ fontSize: 32, lineHeight: 1.1 }}>{over ? `+${fmtClock(-left)}` : fmtClock(left + 999)}</div>
        </div>
        <button className="icon-btn" onClick={minus} aria-label={tr("Menos 15 segundos")}><span className="tiny bold">−15</span></button>
        <button className="icon-btn" onClick={plus} aria-label={tr("Mais 15 segundos")}><span className="tiny bold">+15</span></button>
        <button className="icon-btn" onClick={() => onChange(null)} aria-label={tr("Fechar")}><Icon name="close" size={18} /></button>
        {/* linha inteira embaixo: "Próximo: <nome>" sem cortar */}
        {rest.label && <div className="rest-next small muted">{rest.label}</div>}
      </div>
    </div>
    </>
  );
}

/* ---------------- folhas ---------------- */
