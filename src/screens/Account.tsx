import Dexie from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { changePassword, createInvite, currentAccount, familyList, forgetAccount, listDevices, logoutServer, passkeySupported, registerPasskey, removePasskey, revokeLogin, type Account, type Devices } from "../account";
import { Icon } from "../components/Icon";
import { AsyncButton, Section, Sheet, copyText, toast } from "../components/ui";
import { db } from "../db";
import { fmtShort, isoDay } from "../lib/calendar";
import { deleteLegacy, LEGACY_KEEP_DAYS, legacyExists, migrationReport } from "../migrate";
import { href } from "../router";
import { pendingCount, syncNow, stopSync } from "../sync";
import { tr } from "../i18n";
import { useSync, ago, DataRescue, DeviceCode } from "./Pulso";

export function AccountSettings() {
  const account = currentAccount();
  const info = useSync();
  const pending = useLiveQuery(pendingCount, []);
  const [devices, setDevices] = useState<Devices | null>(null);
  const [family, setFamily] = useState<(Account & { createdAt: number })[] | null>(null);
  const [invite, setInvite] = useState<{ code: string; expiresAt: number; name?: string } | null>(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const reload = () => {
    listDevices().then(setDevices).catch(() => undefined);
    if (account?.role === "admin") familyList().then((f) => setFamily(f.users)).catch(() => undefined);
  };
  useEffect(reload, [account?.id, account?.role]);

  if (!account)
    return (
      <>
        <Section title={tr("Conta")} />
        <a className="group item" href={href("pulso")} style={{ textDecoration: "none" }}>
          <span className="ico" style={{ ["--c" as string]: "var(--blue)" }}><Icon name="bolt" size={18} /></span>
          <div className="grow"><div className="t">{tr("Ativar o Pulse")}</div><div className="s">{tr("Conta com senha + digital, dados no servidor")}</div></div>
          <Icon name="chevron" size={16} />
        </a>
        <LegacyData />
      <RescueItem />
      </>
    );

  const statusText =
    info.status === "syncing" ? tr("Sincronizando…")
    : info.status === "offline" ? tr("Sem internet — envia quando voltar")
    : info.status === "auth" ? tr("Entre de novo para sincronizar")
    : info.status === "error" ? tr("Erro: {0}", tr(info.error ?? ""))
    : tr("Sincronizado {0}", ago(info.lastAt)) + (info.refused ? ` · ${tr("{0} com problema, só neste aparelho", info.refused)}` : "");

  return (
    <>
      <Section title={tr("Conta")} action={<span className="tiny dim">{account.role === "admin" ? tr("principal") : tr("família")}</span>} />
      <div className="group">
        <div className="item">
          <span className="ico" style={{ ["--c" as string]: "var(--blue)" }}><Icon name="history" size={18} /></span>
          <div className="grow"><div className="t">{account.name}</div><div className="s">{statusText}{pending ? tr(" · {0} a enviar", pending) : ""}</div></div>
          <AsyncButton className="btn sm" busyLabel="…" onClick={async () => { await syncNow(); toast(tr("Sincronizado")); }}>{tr("Agora")}</AsyncButton>
        </div>
        <a className="item" href={href("pulso")}>
          <div className="grow"><div className="t">{tr("Conferir dados no servidor")}</div><div className="s">{tr("Quantos registros há aqui e lá")}</div></div>
          <Icon name="chevron" size={16} />
        </a>
        {passkeySupported() && (
          <AsyncButton className="item" busyLabel={tr("Aguardando a digital…")} onClick={async () => { const r = await registerPasskey(); toast(r === "new" ? tr("Digital cadastrada") : tr("Este aparelho já tinha a digital cadastrada")); reload(); }}>
            <div className="grow" style={{ textAlign: "left" }}><div className="t">{tr("Cadastrar a digital neste aparelho")}</div><div className="s">{tr("Entrar sem senha (no PC: Windows Hello ou o celular)")}</div></div>
          </AsyncButton>
        )}
        <button className="item" onClick={() => setPwOpen(true)}><div className="grow t" style={{ textAlign: "left" }}>{tr("Trocar senha")}</div></button>
      </div>
      <DeviceCode />

      {devices && (
        <>
          <Section title={tr("Aparelhos conectados")} />
          <div className="group">
            {devices.logins.map((l) => (
              <div key={l.id} className="item">
                <div className="grow"><div className="t">{l.device}{l.current ? tr(" (este)") : ""}</div><div className="s">{l.method === "passkey" ? tr("digital") : l.method === "code" ? tr("código do celular") : tr("senha")} {tr("· visto")} {ago(l.lastSeen)}</div></div>
                {!l.current && <AsyncButton className="btn sm" busyLabel="…" onClick={async () => { await revokeLogin(l.id); toast(tr("Aparelho desconectado")); reload(); }}>{tr("Desconectar")}</AsyncButton>}
              </div>
            ))}
            {devices.passkeys.map((p) => (
              <div key={p.id} className="item">
                <div className="grow"><div className="t">{tr("Digital:")} {tr(p.label)}</div><div className="s">{tr("usada")} {ago(p.lastUsedAt)}</div></div>
                <AsyncButton className="btn sm" busyLabel="…" onClick={async () => { await removePasskey(p.id); toast(tr("Digital removida")); reload(); }}>{tr("Remover")}</AsyncButton>
              </div>
            ))}
          </div>
        </>
      )}

      {account.role === "admin" && family && (
        <>
          <Section title={tr("Família")} />
          <div className="group">
            {family.map((u) => (
              <div key={u.id} className="item">
                <div className="grow"><div className="t">{u.name}</div><div className="s">{u.role === "admin" ? tr("principal") : tr("família")} {tr("· desde")} {fmtShort(isoDay(new Date(u.createdAt)))}</div></div>
                {u.id !== account.id && <AsyncButton className="btn sm" busyLabel="…" onClick={async () => setInvite(await createInvite("reset", u.id))}>{tr("Redefinir senha")}</AsyncButton>}
              </div>
            ))}
            <AsyncButton className="item" busyLabel={tr("Gerando…")} onClick={async () => setInvite(await createInvite("join"))}>
              <Icon name="plus" size={18} /> <span className="t">{tr("Gerar convite (conta nova)")}</span>
            </AsyncButton>
          </div>
        </>
      )}

      <div className="group" style={{ marginTop: 12 }}>
        <button className="item" onClick={() => setLeaving(true)}><div className="grow t" style={{ textAlign: "left", color: "var(--danger)" }}>{tr("Sair deste aparelho")}</div></button>
      </div>
      <LegacyData />
      <RescueItem />

      <Sheet open={!!invite} onClose={() => setInvite(null)} footer={<button className="btn primary block" onClick={async () => { toast((await copyText(invite!.code)) ? tr("Código copiado") : tr("Não consegui copiar")); }}>{tr("Copiar código")}</button>}>
        <div className="title-md">{invite?.name ? tr("Redefinir a senha de {0}", invite.name) : tr("Convite")}</div>
        <div className="big num center" style={{ letterSpacing: ".12em", margin: "14px 0" }}>{invite?.code}</div>
        <p className="small muted">
          {invite?.name ? tr("No celular de {0}: abrir o Pulse → Esqueci → este código → senha nova.", invite.name) : tr("No celular da pessoa: abrir o Pulse → Convite → este código → nome e senha dela.")} {tr("Vale 48 h, uma vez só. Você não vê a senha.")}
        </p>
      </Sheet>
      <PasswordSheet open={pwOpen} onClose={() => setPwOpen(false)} />
      <LeaveSheet open={leaving} onClose={() => setLeaving(false)} pending={pending ?? 0} lastAt={info.lastAt} />
    </>
  );
}

function PasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  return (
    <Sheet open={open} onClose={onClose} footer={<AsyncButton className="btn primary block" busyLabel={tr("Trocando…")} disabled={pw.length < 8} onClick={async () => { await changePassword(cur, pw); toast(tr("Senha trocada · outros aparelhos desconectados")); onClose(); }}>{tr("Trocar")}</AsyncButton>}>
      <div className="title-md">{tr("Trocar senha")}</div>
      <div className="stack" style={{ marginTop: 12 }}>
        <label className="field"><span>{tr("Senha atual")}</span><input className="input" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></label>
        <label className="field"><span>{tr("Nova senha (mín. 8)")}</span><input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></label>
        <div className="tiny dim">{tr("Os outros aparelhos saem e entram de novo com a digital ou a senha nova.")}</div>
      </div>
    </Sheet>
  );
}

function LeaveSheet({ open, onClose, pending, lastAt }: { open: boolean; onClose: () => void; pending: number; lastAt: number | null }) {
  const canWipe = pending === 0 && !!lastAt;
  async function leave(wipe: boolean) {
    await logoutServer().catch(() => undefined);
    stopSync();
    const name = db.name;
    forgetAccount({ unbindDb: wipe });
    if (wipe) {
      db.close();
      await Dexie.delete(name);
    }
    window.location.hash = "#/inicio";
    window.location.reload();
  }
  return (
    <Sheet open={open} onClose={onClose} footer={
      <>
        <AsyncButton className="btn block" busyLabel={tr("Saindo…")} onClick={() => leave(false)}>{tr("Sair (dados ficam neste aparelho)")}</AsyncButton>
        <AsyncButton className="btn danger block" busyLabel={tr("Apagando…")} disabled={!canWipe} onClick={() => leave(true)}>{tr("Sair e apagar os dados deste aparelho")}</AsyncButton>
        <button className="btn ghost block" onClick={onClose}>{tr("Cancelar")}</button>
      </>
    }>
      <div className="title-md">{tr("Sair deste aparelho?")}</div>
      {pending > 0 ? (
        <div className="alert danger small" style={{ marginTop: 10 }}><Icon name="alert" size={16} /><div>{pending} {tr("mudanças ainda não chegaram ao servidor. Sincronize antes de apagar.")}</div></div>
      ) : (
        <p className="small muted">{tr("Tudo está no servidor. Para entrar de novo: digital ou senha.")}</p>
      )}
    </Sheet>
  );
}

function RescueItem() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="group" style={{ marginTop: 12 }}>
        <button className="item" onClick={() => setOpen(true)}>
          <div className="grow" style={{ textAlign: "left" }}><div className="t">{tr("Treinos antigos / diagnóstico")}</div><div className="s">{tr("Ver o que existe neste aparelho, copiar do app antigo ou de um backup")}</div></div>
          <Icon name="chevron" size={16} />
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)}><DataRescue /></Sheet>
    </>
  );
}

/** O banco do app antigo (fica guardado; apagar só à mão, depois de 30 dias da migração). */
function LegacyData() {
  const report = useLiveQuery(migrationReport, []);
  const [exists, setExists] = useState(false);
  useEffect(() => {
    legacyExists().then(setExists).catch(() => undefined);
  }, []);
  if (!exists || !report) return null;
  const days = Math.floor((Date.now() - report.at) / 86_400_000);
  const allowed = days >= LEGACY_KEEP_DAYS;
  return (
    <div className="group" style={{ marginTop: 12 }}>
      <div className="item">
        <div className="grow"><div className="t">{tr("Dados do app antigo")}</div><div className="s">{tr("Copiados em")} {fmtShort(isoDay(new Date(report.at)))} {tr("· guardados como garantia")}{allowed ? "" : tr(" · apagar libera em {0} dias", LEGACY_KEEP_DAYS - days)}</div></div>
        <AsyncButton className="btn sm" busyLabel="…" disabled={!allowed} onClick={async () => { await deleteLegacy(); setExists(false); toast(tr("Dados antigos apagados")); }}>{tr("Apagar")}</AsyncButton>
      </div>
    </div>
  );
}
