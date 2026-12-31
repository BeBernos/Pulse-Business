import { Component, type ReactNode } from "react";
import { exportBackup } from "../backup";
import { tr } from "../i18n";
import { isDbHiccup, recordError } from "../lib/feedback";
import { isoDay } from "../lib/calendar";
import { AsyncButton, downloadText } from "./ui";

/** Uma tela quebrou (ex.: registro estragado) ou o banco do aparelho não abriu: explica e dá saída, em vez de ficar em branco. */
export function CrashScreen({ error }: { error: unknown }) {
  return (
    <div className="screen">
      <div className="card stack" style={{ marginTop: 24 }}>
        <div className="title-md">{tr("Algo deu errado nesta tela")}</div>
        <p className="small muted" style={{ margin: 0 }}>{tr("Seus treinos continuam guardados. Volte ao início e tente de novo; se repetir, baixe o backup e me conte no Feedback do app.")}</p>
        <button className="btn primary block" onClick={() => { location.hash = "#/inicio"; location.reload(); }}>{tr("Voltar ao início")}</button>
        <AsyncButton className="btn block" busyLabel={tr("Gerando…")} onClick={async () => downloadText(`treino-backup-${isoDay()}.json`, await exportBackup())}>{tr("Baixar backup")}</AsyncButton>
        <div className="tiny dim" style={{ overflowWrap: "anywhere" }}>{error instanceof Error ? error.message : String(error)}</div>
      </div>
    </div>
  );
}

/** Segura o erro de desenho do que está dentro. Só existe como classe no React. */
export class CrashGuard extends Component<{ children: ReactNode; wrap?: (screen: ReactNode) => ReactNode }, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error("?") };
  }
  componentDidCatch(error: unknown) {
    recordError(error);
    // tropeço do banco (não da tela): recarrega sozinho, no máximo uma vez por minuto
    if (!isDbHiccup(error)) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem("pulso.reload") ?? 0) < 60_000) return;
      sessionStorage.setItem("pulso.reload", String(Date.now()));
    } catch { return; }
    location.reload();
  }
  render() {
    if (this.state.error == null) return this.props.children;
    const screen = <CrashScreen error={this.state.error} />;
    return this.props.wrap ? this.props.wrap(screen) : screen;
  }
}
