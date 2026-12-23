import { useEffect, useState } from "react";
import { tr } from "../i18n";
import { Icon } from "./Icon";
import { toast } from "./ui";

/** O aparelho está sem internet (atualiza na hora). */
export function useOffline(): boolean {
  const [off, setOff] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOff(!navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", on); };
  }, []);
  return off;
}

/** Selo discreto no topo quando o aparelho fica sem internet. No treino ativo não aparece (cobria o tempo): lá o aviso fica no cabeçalho (`OfflineMark`). */
export function OfflinePill() {
  if (!useOffline()) return null;
  return <div className="offline-pill" role="status">{tr("Sem internet · salvo no celular")}</div>;
}

/** Aviso de sem internet no cabeçalho do treino ativo: ícone pequeno; tocar explica. */
export function OfflineMark() {
  if (!useOffline()) return null;
  return (
    <button className="wk-off" onClick={() => toast(tr("Sem internet · o treino fica salvo no celular e sobe quando a internet voltar."))} aria-label={tr("Sem internet · salvo no celular")}>
      <Icon name="unlink" size={15} />
    </button>
  );
}
