import { CHANGELOG, LATEST } from "../data/changelog";
import { lang, tr } from "../i18n";

/** Lista de novidades; `latest` = só a versão atual. Em arquivo próprio: o texto de todas as versões só carrega ao abrir. */
export function ReleaseNotes({ latest }: { latest?: boolean }) {
  return (
    <div className="stack">
      {(latest ? [LATEST] : CHANGELOG).map((r) => (
        <div key={r.version} className="stack" style={{ gap: 8 }}>
          <div><div className="eyebrow">{tr("Novidades · v")}{r.version}</div><div className="title-md">{lang() === "en" && r.en ? r.en.title : r.title}</div></div>
          <ul className="bullets">{(lang() === "en" && r.en ? r.en.items : r.items).map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}
