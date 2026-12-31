import { MUSCLES, type MuscleId } from "../lib/muscles";
import { fmtKg } from "../lib/prescription";
import type { MuscleSplit } from "../lib/heat";

import { tr } from "../i18n";

/** Vai ativar: músculos principais (acesos) e de apoio (mais fracos). */
export function SplitLegend({ split }: { split: MuscleSplit }) {
  const row = (label: string, list: MuscleId[], cls = "") => list.length > 0 && <div><i className={cls} /><span><b>{label}</b> {list.map((m) => tr(MUSCLES[m].label)).join(", ")}</span></div>;
  return <div className="fig-split">{row(tr("Principal"), split.primary)}{row(tr("Apoio"), split.support, "soft")}</div>;
}

/** Já treinado: séries por músculo (principal 1, secundário ½), os mais trabalhados primeiro. */
export function SetsLegend({ sets, n = 5 }: { sets: ReadonlyMap<MuscleId, number>; n?: number }) {
  const top = [...sets].sort((a, b) => b[1] - a[1]).slice(0, n);
  const max = top[0]?.[1] ?? 1;
  return (
    <div className="fig-sets">
      {top.map(([m, v]) => <div key={m}><span className="ellipsis">{tr(MUSCLES[m].label)}</span><u><i style={{ width: `${(v / max) * 100}%` }} /></u><b className="num">{fmtKg(v)}</b></div>)}
    </div>
  );
}
