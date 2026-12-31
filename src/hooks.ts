import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef, useState } from "react";
import { db, effectiveRestrictions, getSettings, planToday, type AppSettings, type SetEntry, type StoredPlan } from "./db";
import { doneSets } from "./sessions";
import { isoDay } from "./lib/calendar";
import { strengthSets } from "./lib/analytics";
import { trainedMs } from "./lib/metrics";
import type { Restriction } from "./lib/plan";
import { queueInput, type QueueInput } from "./lib/queue";

export function useSettings(): AppSettings | undefined {
  return useLiveQuery(getSettings, []);
}

/** O plano que vale hoje (`currentPlan`: o próximo bloco, importado antes da hora, espera o dia dele). */
export function useActivePlan(): StoredPlan | null | undefined {
  const today = useToday();
  return useLiveQuery(() => planToday(today), [today]);
}

export function useRestrictions(stored: StoredPlan | null | undefined): Restriction[] {
  return useLiveQuery(() => effectiveRestrictions(stored?.plan), [stored]) ?? [];
}

/** Data de hoje, que vira sozinha à meia-noite (app aberto de um dia pro outro). */
export function useToday(): string {
  const [today, setToday] = useState(isoDay);
  useEffect(() => {
    const id = setInterval(() => setToday(isoDay()), 30_000);
    const onVis = () => setToday(isoDay());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  return today;
}

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Mantém a tela acesa enquanto `on` (Screen Wake Lock API). */
export function useWakeLock(on: boolean): void {
  const lock = useRef<WakeLockSentinel | null>(null);
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let cancelled = false;
    const acquire = async () => {
      try {
        const l = await navigator.wakeLock.request("screen");
        if (cancelled) l.release();
        else lock.current = l;
      } catch {
        /* sem permissão ou aba em segundo plano */
      }
    };
    acquire();
    const onVis = () => document.visibilityState === "visible" && acquire();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      lock.current?.release();
      lock.current = null;
    };
  }, [on]);
}

/** Aplica a cor do treino como --accent no documento inteiro. */
export function useAccent(color: string | undefined): void {
  useEffect(() => {
    if (!color) return;
    const root = document.documentElement;
    const prev = root.style.getPropertyValue("--accent");
    root.style.setProperty("--accent", color);
    root.style.setProperty("--accent-2", `color-mix(in srgb, ${color} 70%, white)`);
    return () => {
      if (prev) root.style.setProperty("--accent", prev);
      else root.style.removeProperty("--accent");
      root.style.removeProperty("--accent-2");
    };
  }, [color]);
}

export function useLibrary() {
  return useLiveQuery(() => db.exercises.orderBy("name").toArray(), []);
}

export function usePlans(): StoredPlan[] | undefined {
  return useLiveQuery(() => db.plans.orderBy("importedAt").reverse().toArray(), []);
}

/** Sessões finalizadas + séries de trabalho feitas (musculação) + cardio + datas puladas: base de calendário e análises. */
export function useTrainingData() {
  return useLiveQuery(async () => {
    const sessions = (await db.sessions.where("status").equals("done").toArray()).sort((a, b) => a.startedAt - b.startedAt);
    const all = await doneSets();
    const done = all.filter((s) => s.kind === "work");
    const bySession = new Map<string, SetEntry[]>();
    for (const s of all) bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);
    // mobilidade, aquecimento e cardio ficam fora de volume, recordes e contagem de séries (cardio tem análise própria)
    const sets = strengthSets(done, sessions);
    const cardio = done.filter((s) => s.mode === "cardio");
    const skips = await db.skips.toArray();
    return { sessions: sessions.map((s) => ({ ...s, trainedMs: trainedMs(s, bySession.get(s.id) ?? []) })), sets, skips, cardio };
  }, []);
}

/** O que a fila de treinos (`lib/queue.ts`) precisa; indefinido enquanto carrega. */
export function useQueue(data: ReturnType<typeof useTrainingData>): QueueInput | undefined {
  const s = useSettings();
  const [short, light] = [s?.shortWeeks, s?.lightUntil];
  const library = useLibrary();
  return useMemo(() => (data && short && library ? queueInput(data, short, light, library) : undefined), [data, short, light, library]);
}

export function useMeasures(type?: string) {
  return useLiveQuery(async () => {
    const rows = type ? await db.measures.where("type").equals(type).toArray() : await db.measures.toArray();
    return rows.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  }, [type]);
}

/** Tela larga (PC): menu lateral e lista + detalhe lado a lado. Mesmo limite do CSS (1000 px). */
export function useWide(min = 1000): boolean {
  const q = typeof matchMedia !== "undefined" ? `(min-width: ${min}px)` : "";
  const [wide, setWide] = useState(() => (q ? matchMedia(q).matches : false));
  useEffect(() => {
    if (!q) return;
    const m = matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [q]);
  return wide;
}
