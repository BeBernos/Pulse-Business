import { useState } from "react";
import { LIBRARY } from "../lib/library";
import { videoThumb } from "../lib/videos";
import { MotionFigure } from "./MotionFigure";

const BY_NAME = new Map(LIBRARY.map((e) => [e.name, e]));

/** Miniatura parada do exercício: o quadro do vídeo, quando existe; senão a pose do meio da repetição com os músculos em destaque. */
export function ExThumb({ name, size = 52, group, muscles }: { name: string; size?: number; group?: string; muscles?: Parameters<typeof MotionFigure>[0]["muscles"] }) {
  const info = BY_NAME.get(name);
  const [failed, setFailed] = useState(false);
  const img = failed ? undefined : videoThumb(name);
  return (
    <div className={`thumb${img ? " pic" : ""}`} style={{ width: size, height: size }} aria-hidden="true">
      {img ? <img src={img} alt="" loading="lazy" onError={() => setFailed(true)} /> : <MotionFigure name={name} group={group ?? info?.group} muscles={muscles ?? info?.muscles} animate={false} aspect={1} label="" />}
    </div>
  );
}
