import lines from "../assets/body/lines.json";
import type { MuscleId } from "../lib/muscles";
import { litLevel } from "../lib/heat";
import type { BodySide } from "./BodyFigure";

import { tr } from "../i18n";

const NONE: ReadonlyMap<MuscleId, number> = new Map();

/** Miniatura do boneco (listas): só contorno e cor chapada, porque o detalhe do `BodyFigure` some abaixo de ~70 px. */
export function BodyLines({ side, heat = NONE, width, decorative = false }: { side: BodySide; heat?: ReadonlyMap<MuscleId, number>; width: number; decorative?: boolean }) {
  const { body, m } = lines[side];
  return (
    <svg viewBox={`0 0 ${lines.w} ${lines.h}`} width={width} style={{ display: "block", overflow: "visible" }} {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": side === "front" ? tr("Corpo, frente") : tr("Corpo, costas") })}>
      <path d={body} fill="#1b1b25" stroke="rgba(255,255,255,.38)" strokeWidth="5" />
      {Object.entries(m).map(([id, d]) => {
        const h = heat.get(id as MuscleId) ?? 0;
        return <path key={id} d={d} fill={h > 0 ? "var(--accent)" : "rgba(255,255,255,.05)"} fillOpacity={h > 0 ? 0.15 + 0.85 * litLevel(h) : 1} />;
      })}
    </svg>
  );
}
