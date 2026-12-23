// Atalho do iPhone → Pulse: o app Atalhos lê peso e sono do app Saúde e manda para um endereço secreto da pessoa
// (POST /api/atalho/<token>, { "peso": "82,4", "sono": "7:10" }). O endereço só grava: não lê nada nem mexe no treino.
import { HttpError, json } from "./auth.js";
import { secretOwner, secretUrl, UPSERT_ONE } from "./coach.js";
import { forward, personFor, settleWeights } from "./ponte.js";

/** "82,4 kg" → 82.4; fora de 25–300 → null. */
export function pesoDe(x) {
  const n = Number(String(x ?? "").match(/\d+(?:[.,]\d+)?/)?.[0]?.replace(",", "."));
  return n >= 25 && n <= 300 ? Math.round(n * 10) / 10 : null;
}

/** Sono em horas: aceita "7:10", "7,2" (horas), minutos (430) ou segundos (25800); fora de 0–16 h → null. */
export function sonoDe(x) {
  const s = String(x ?? "").trim();
  const hm = s.match(/^(\d{1,2}):(\d{2})/);
  let h = hm ? Number(hm[1]) + Number(hm[2]) / 60 : Number(s.match(/\d+(?:[.,]\d+)?/)?.[0]?.replace(",", "."));
  if (h > 1000) h /= 3600;
  else if (h > 24) h /= 60;
  return h > 0 && h <= 16 ? Math.round(h * 10) / 10 : null;
}

export async function handleAtalho(req, env, url, DB) {
  if (url.pathname === "/api/atalho/token") return secretUrl(req, env, url, DB, "atalho");
  const userId = await secretOwner(url, DB, "atalho");
  if (!userId) return json({ error: "Endereço desconhecido. Gere outro em Ajustes → Seus dados." }, 404);
  if (req.method !== "POST") throw new HttpError(405, "Use POST.");
  const b = await req.json().catch(() => null);
  const peso = pesoDe(b?.peso);
  const sono = sonoDe(b?.sono);
  if (peso == null && sono == null) throw new HttpError(400, "Mande \"peso\" (kg) ou \"sono\" (horas).");
  const now = Date.now();
  // shortcut: dia no horário de Brasília (o servidor não sabe o fuso do celular), trocar se alguém da família mudar de país
  const day = new Date(now - 3 * 3600_000).toISOString().slice(0, 10);
  const recs = [];
  const saved = [];
  if (peso != null) {
    const id = `saude-${day}`;
    // peso anotado à mão no dia vale mais que o do atalho
    const manual = await DB.prepare(
      `SELECT 1 FROM records WHERE user_id = ? AND t = 'measures' AND k <> ? AND v IS NOT NULL AND json_extract(v, '$.type') = 'peso' AND json_extract(v, '$.date') = ?`,
    ).bind(userId, id, day).first();
    if (manual) saved.push("o peso de hoje já estava anotado");
    else {
      recs.push({ t: "measures", k: id, u: now, v: JSON.stringify({ id, date: day, type: "peso", value: peso, note: "iPhone" }) });
      saved.push(`peso ${String(peso).replace(".", ",")} kg`);
    }
  }
  if (sono != null) {
    recs.push({ t: "settings", k: "lastSleep", u: now, v: JSON.stringify({ key: "lastSleep", value: { date: day, h: sono } }) });
    saved.push(`sono ${String(sono).replace(".", ",")} h`);
  }
  if (recs.length) await DB.prepare(UPSERT_ONE).bind(userId, JSON.stringify(recs), now).run();
  // o peso também vai para a Mesa, como qualquer peso do Pulse
  if (env.FAMILIA && recs[0]?.t === "measures") {
    const user = await DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(userId).first();
    const person = await personFor(DB, user);
    await settleWeights(DB, userId, person, [{ kind: "weight", person, day }]).then((o) => forward(env, person, o)).catch((e) => console.error("atalho: ponte falhou", e));
  }
  return json({ ok: true, texto: `Pulse: ${saved.join(" · ")}` });
}
