import type { MuscleMap } from "../lib/muscles";
import { MotionFigure } from "./MotionFigure";
import { ExVideo } from "./ExVideo";
import { videoUrl } from "../lib/videos";

/** Animação do exercício: o vídeo; sem ele (exercício próprio, ou off-line fora do plano), o desenho. */
export function MotionView({ name, group, muscles, aspect = 1.3, children }: { name: string; group?: string; muscles?: MuscleMap; aspect?: number; children?: React.ReactNode }) {
  const video = videoUrl(name);
  const view = (
    <>
      <MotionFigure name={name} group={group} muscles={muscles} aspect={aspect} />
      {children}
    </>
  );
  return video ? <ExVideo name={name} src={video} fallback={view} /> : view;
}
