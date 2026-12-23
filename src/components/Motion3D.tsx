import { useEffect, useRef, useState } from "react";
import { motionFor3d } from "../lib/motion";
import { motion3For } from "../lib/motion3d/poses";
import type { Input3, View3D } from "../lib/motion3d/scene";
import type { MuscleMap } from "../lib/muscles";

import { tr } from "../i18n";
/** Corpo humano novo (protótipo aprovado aos poucos pelo Rafael): nos exercícios do plano atual (aprovado em 26/11); o resto vem em lotes. */
export const HUMAN_3D = new Set([
  "Shoulder Joints Warmup with Dumbbells",
  "Floor Slides",
  "Thread the Needle",
  "Standing Shoulder External Rotation with Cable Row",
  "Incline Barbell Bench Press",
  "Machine Incline Chest Press",
  "Low Cable Crossover",
  "Standing Dumbbell Lateral Raises",
  "V Handle Triceps Pushdown",
  "Single Arm Triceps Cable Pushdown",
  "Smith Machine Standing Calf Raise",
  "ClimbMill",
  "Doorway Chest Stretch",
  "Cat-Cow",
  "World's Greatest Stretch",
  "Dead Hang",
  "Wide Grip Lat Pulldown",
  "Lever Seated Row Machine",
  "Standing Cable Pullover",
  "One Arm Cable Lateral Raise",
  "Machine Rear Delt Seated Fly",
  "Seated Hammer Curls",
  "Seated Calf Raises",
  "Machine Bicep Curl",
  "Child's Pose",
  "90/90 Hip Switch",
  "Knee to Wall Ankle Mobilization",
  "Seated Leg Extensions",
  "Seated Leg Press",
  "Smith Machine Lunges",
  "Seated Single Leg Extensions",
  "Seated Leg Curls",
  "Leg Abduction (Machine)",
  "Back Extension",
  "Toe Press on the Leg Press",
  "Elbow Plank",
  "Kneeling Hip Flexor Stretch",
  "Flat Bench Dumbbell Chest Press",
  "Wide Grip Pulldown with Parallel Grip",
  "Smith Machine Incline Bench Press",
  "Single Arm Cable Row",
  "Seated Dumbbell Lateral Raise",
  "Inside Grip Rope Curl",
  "Triceps Pushdown (Rope Attachment)",
  "Lying Glute Stretch (Figure Four)",
  "Barbell Deadlift",
  "Single Leg Dumbbell Deadlift",
  "Glute Bridge on a Machine",
  "Standing Leg Curls",
  "Single Arm Incline Lateral Raise",
  "Hammer Strength Horizontal Calf Extensions",
  "Abdominal Crunch (Machine Assisted)",
]);

const VIEWS = [
  { v: "oblique", label: "3/4" },
  { v: "front", label: "Frente" },
  { v: "side", label: "Lado" },
  { v: "back", label: "Costas" },
  { v: "top", label: "Cima" },
] as const;

/**
 * Animação 3D: o three.js só é baixado quando este componente aparece. Poses feitas à mão quando existem
 * (giros, aberturas); nos outros exercícios, o próprio movimento 2D convertido. Arrastar gira a câmera.
 */
export function Motion3D({ name, group, muscles, height = 300 }: { name: string; group?: string; muscles?: MuscleMap; height?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<View3D | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [playing, setPlaying] = useState(true);
  const [angle, setAngle] = useState<(typeof VIEWS)[number]["v"]>("oblique");

  useEffect(() => {
    if (!host.current) return;
    const hand = motion3For(name);
    const input: Input3 = hand ? { kind: "angles", motion: hand } : { kind: "from2d", motion: motionFor3d(name, group) };
    let alive = true;
    const human = HUMAN_3D.has(name) ? import("../lib/motion3d/human").then((h) => h.loadHuman()).catch(() => null) : Promise.resolve(null);
    Promise.all([import("../lib/motion3d/scene"), human])
      .then(([{ mount }, model]) => {
        if (!alive || !host.current) return;
        view.current = mount(host.current, input, muscles, model);
        // conferência visual (testes): window.__m3d.seek(segundos)
        (window as unknown as { __m3d?: View3D }).__m3d = view.current;
        setState("ready");
      })
      .catch((e) => {
        console.error("3D indisponível", e);
        if (alive) setState("error");
      });
    return () => {
      alive = false;
      view.current?.dispose();
      view.current = null;
    };
  }, [name, group, muscles]);

  return (
    <div className="m3d">
      <div ref={host} className="m3d-stage" style={{ height }} aria-label={tr("Movimento em 3D: {0}", name)} role="img" />
      {state === "loading" && <div className="m3d-msg tiny dim">{tr("Carregando o 3D…")}</div>}
      {state === "error" && <div className="m3d-msg small">{tr("Este aparelho não conseguiu abrir o 3D (WebGL). O desenho 2D continua valendo.")}</div>}
      <div className="row wrap" style={{ gap: 6, justifyContent: "center", marginTop: 8 }}>
        {VIEWS.map((x) => (
          <button key={x.v} className="chip" aria-pressed={angle === x.v} onClick={() => { setAngle(x.v); view.current?.setView(x.v); }}>{tr(x.label)}</button>
        ))}
        <button className="chip" onClick={() => { view.current?.setPlaying(!playing); setPlaying(!playing); }}>{playing ? tr("Pausar") : tr("Animar")}</button>
      </div>
      <div className="tiny dim center" style={{ marginTop: 6 }}>{tr("Arraste para girar · pinça para aproximar")}</div>
    </div>
  );
}
