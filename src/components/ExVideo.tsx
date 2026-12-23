import { useState } from "react";
import { tr } from "../i18n";

/** Vídeo do exercício como animação: sozinho, em loop, sem som e sem controles; toque pausa. Sem o vídeo (off-line fora do plano), mostra `fallback`. */
export function ExVideo({ name, src, fallback }: { name: string; src: string; fallback: React.ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return (
    <video
      className="ex-video"
      src={src}
      autoPlay
      loop
      muted
      playsInline
      disablePictureInPicture
      aria-label={tr("Vídeo do movimento: {0}", name)}
      onError={() => setFailed(true)}
      onClick={(e) => (e.currentTarget.paused ? e.currentTarget.play().catch(() => undefined) : e.currentTarget.pause())}
    />
  );
}
