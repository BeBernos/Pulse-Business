// O treino inteiro no navegador, sem servidor nem conta: Início → check-in → todas as séries → fim → resumo.
// Passa por recarregar no meio, ficar sem internet e o "Desfazer". Roda no GitHub a cada mudança.
//   npm run build && node scripts/e2e-treino.mjs [pasta-prints]      (PLAYWRIGHT e CHROME como no e2e-pulso)
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

const pwMod = await import(process.env.PLAYWRIGHT ?? "playwright");
const { chromium } = pwMod.chromium ? pwMod : pwMod.default;
const root = fileURLToPath(new URL("..", import.meta.url));
const OUT = process.argv[2];
if (OUT) mkdirSync(OUT, { recursive: true });
const plan = JSON.parse(readFileSync(`${root}src/data/seed-plan.json`, "utf8"));
plan.block.startDate = "2026-11-02"; // segunda-feira

const server = await preview({ root, preview: { port: 4188, strictPort: true }, logLevel: "error" });
const BASE = "http://localhost:4188/";
const browser = await chromium.launch({ executablePath: process.env.CHROME, channel: process.env.CHANNEL });
const ctx = await browser.newContext({ viewport: { width: 390, height: 797 }, hasTouch: true, isMobile: true, locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block" });
const p = await ctx.newPage();
p.setDefaultTimeout(10_000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const check = (ok, what) => { if (!ok) throw new Error(what); console.log("•", what); };
let shot = 0;
const snap = async (n) => { if (OUT) await p.screenshot({ path: `${OUT}/${String(++shot).padStart(2, "0")}-${n}.png` }); };
const store = (fn, arg) => p.evaluate(([f, a]) => new Function("db", "a", `return (${f})(db, a)`)(window.__treino.db, a), [fn.toString(), arg]);

try {
  await p.clock.install({ time: new Date("2026-11-02T07:00:00-03:00") });
  await p.goto(BASE);
  await p.getByText("Bem-vindo ao").waitFor();
  await store(async (db, plan) => {
    await db.plans.put({ id: plan.block.id, plan, importedAt: Date.now() });
    await db.settings.bulkPut([{ key: "activePlanId", value: plan.block.id }, { key: "lang", value: "pt" }]);
  }, plan);
  await p.reload();
  await p.waitForTimeout(1500);
  await snap("inicio");

  await p.getByRole("button", { name: /Começar treino/ }).first().click();
  await p.getByText("Como você chega hoje?").waitFor();
  await snap("check-in");
  await p.getByRole("button", { name: /Entrar no treino A/ }).click();
  await p.getByRole("button", { name: "Finalizar", exact: true }).waitFor();
  const done = () => store(async (db) => (await db.sets.toArray()).filter((s) => s.done).length);
  const total = await store(async (db) => (await db.sets.toArray()).length);
  check(total > 10, `treino aberto com ${total} séries`);
  await snap("treino");

  // conclui a série da vez até acabar; no caminho recarrega uma vez, fica sem internet e desmarca uma série
  let last = -1;
  for (let n = 0; n < 120; n++) {
    const now = await done();
    if (now === total) break;
    if (now !== last && now === 5) {
      await p.reload();
      await p.getByRole("button", { name: "Finalizar", exact: true }).waitFor();
      check((await done()) === 5, "recarregar no meio não perde série");
      await ctx.setOffline(true);
    }
    last = now;
    const skip = p.getByRole("button", { name: /^(Pular|Fechar)$/ }).last();
    if (await skip.isVisible().catch(() => false)) { await skip.click(); await p.waitForTimeout(400); continue; }
    const step = p.getByRole("button", { name: /^Aquecimento feito$/ });
    if (await step.isVisible().catch(() => false)) { await step.click(); await p.waitForTimeout(400); continue; }
    const set = p.locator(".sf-check.primary").first();
    if (!(await set.isVisible().catch(() => false))) {
      const next = p.locator(".nx-row").first();
      if (!(await next.isVisible().catch(() => false))) break;
      await next.click();
      await p.waitForTimeout(400);
      continue;
    }
    await set.click();
    await p.clock.fastForward(60_000);
  }
  await snap("fim-das-series");
  check((await done()) === total, `as ${total} séries foram gravadas (sem internet)`);
  await ctx.setOffline(false);

  await p.getByRole("button", { name: "Finalizar", exact: true }).click();
  await p.waitForTimeout(500);
  await snap("finalizar");
  await p.getByRole("button", { name: /^Salvar/ }).last().click();
  await p.waitForURL(/#\/resumo\//);
  await p.waitForTimeout(1500);
  await snap("resumo");
  const s = await store(async (db) => (await db.sessions.toArray())[0]);
  check(s.status === "done" && s.endedAt > s.startedAt && s.dayKey === "A", "treino salvo como feito");
  await p.getByRole("button", { name: "Concluir", exact: true }).click();
  await p.waitForTimeout(800);
  const home = await p.evaluate(() => document.body.innerText);
  check(/1\/5/.test(home) && !/Continuar treino/.test(home), "o Início conta o treino na semana");
  await snap("inicio-depois");
  check(!errors.length, `sem erros na tela ${errors.join(" | ")}`);
} catch (e) {
  await snap("falhou");
  console.error(e, errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
