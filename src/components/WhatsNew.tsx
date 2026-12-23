import { lazy, Suspense, useState } from "react";
import { Sheet } from "./ui";

import { tr } from "../i18n";
const ReleaseNotes = lazy(() => import("./ReleaseNotes").then((m) => ({ default: m.ReleaseNotes })));
const KEY = "pulso.seenVersion";

/** Aparelho novo (tela de entrar): já conta a versão atual como vista — novidades são para quem já usava. */
export function markSeenIfNew(): void {
  try {
    if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, __APP_VERSION__);
  } catch {
    /* sem armazenamento */
  }
}

/** Mostra as novidades uma vez quando a versão muda (aparelho novo começa já "visto": sem susto na 1ª abertura). */
export function WhatsNew() {
  const [open, setOpen] = useState(() => {
    try {
      const seen = localStorage.getItem(KEY);
      if (!seen) {
        localStorage.setItem(KEY, __APP_VERSION__);
        // primeira vez com o controle de versão, mas o app já era usado: mostra a 1.0
        return localStorage.getItem("pulso.account") !== null || localStorage.getItem("pulso.activated") !== null;
      }
      return seen !== __APP_VERSION__;
    } catch {
      return false;
    }
  });
  const close = () => {
    try { localStorage.setItem(KEY, __APP_VERSION__); } catch { /* sem armazenamento */ }
    setOpen(false);
  };
  return (
    <Sheet open={open} onClose={close} footer={<button className="btn primary block" onClick={close}>{tr("Bora treinar")}</button>}>
      {open && <Suspense fallback={null}><ReleaseNotes latest /></Suspense>}
    </Sheet>
  );
}
