import { useState } from "react";
import { PAIN_AREAS, PAIN_MORE } from "../lib/insights";
import { tr } from "../i18n";

/** Regiões de dor em fichas; "Outro" abre mais regiões e só fica como "Outro" se nenhuma servir. */
export function PainAreas({ on, onToggle }: { on: (area: string) => boolean; onToggle: (area: string) => void }) {
  const [more, setMore] = useState(() => on("Outro") || PAIN_MORE.some(on));
  const chip = (a: string) => <button key={a} className="chip" aria-pressed={on(a)} onClick={() => onToggle(a)}>{tr(a)}</button>;
  return (
    <>
      {PAIN_AREAS.map(chip)}
      <button className="chip" aria-expanded={more} aria-pressed={on("Outro")} onClick={() => { if (!more) setMore(true); else onToggle("Outro"); }}>{tr("Outro")}</button>
      {more && <span className="small muted" style={{ flexBasis: "100%" }}>{tr("Onde?")}</span>}
      {more && PAIN_MORE.map(chip)}
    </>
  );
}
