import { useLiveQuery } from "dexie-react-hooks";
import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Icon } from "./components/Icon";
import { CrashGuard } from "./components/Crash";
import { ToastHost } from "./components/ui";
import { WhatsNew } from "./components/WhatsNew";
import { LiveWorkout } from "./components/LiveWorkout";
import { OfflinePill } from "./components/OfflinePill";
import { uploadNotes } from "./lib/feedback";
import { db, MEASURE_TYPES, type MeasureType } from "./db";
import { useWide } from "./hooks";
import { href, useRoute } from "./router";
import { Home } from "./screens/Home";
import { PulsoScreen } from "./screens/Pulso";

import { tr } from "./i18n";

const loaders: (() => Promise<unknown>)[] = [];
/** Telas em arquivos próprios: o app abre só com o Início; as outras chegam logo depois (`preloadScreens`). */
function chunk<M extends object>(load: () => Promise<M>) {
  loaders.push(load);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return <K extends keyof M>(name: K) => lazy(() => load().then((m) => ({ default: m[name] as M[K] & ComponentType<any> }), () => ({ default: LoadFailed as unknown as M[K] & ComponentType<any> })));
}
/** Arquivo da tela não veio (sem internet na primeira vez, ou versão trocada no meio): recarregar resolve. */
function LoadFailed() {
  return <div className="screen"><div className="card stack"><div className="bold">{tr("Não consegui abrir esta tela")}</div><button className="btn primary" onClick={() => location.reload()}>{tr("Tentar de novo")}</button></div></div>;
}
const body = chunk(() => import("./screens/Body"));
const editor = chunk(() => import("./screens/ProgramEditor"));
const exercises = chunk(() => import("./screens/Exercises"));
const progress = chunk(() => import("./screens/Progress"));
const settings = chunk(() => import("./screens/Settings"));
const Workout = chunk(() => import("./screens/Workout"))("Workout");
const CheckInScreen = chunk(() => import("./screens/CheckIn"))("CheckInScreen");
const Summary = chunk(() => import("./screens/Summary"))("Summary");
const Workouts = chunk(() => import("./screens/Workouts"))("Workouts");
const ExerciseDetail = chunk(() => import("./screens/ExerciseDetail"))("ExerciseDetail");
const Photos = chunk(() => import("./screens/Photos"))("Photos");
const ClaudeScreen = chunk(() => import("./screens/Claude"))("ClaudeScreen");
const Feedback = chunk(() => import("./screens/Feedback"))("Feedback");
const MesaScreen = chunk(() => import("./screens/Mesa"))("MesaScreen");
const MotionGallery = chunk(() => import("./screens/MotionGallery"))("MotionGallery");
const Body = body("Body"), MeasureDetail = body("MeasureDetail"), CompositionScreen = body("CompositionScreen");
const ProgramEditor = editor("ProgramEditor"), DayEditor = editor("DayEditor");
const Exercises = exercises("Exercises"), ExerciseGroup = exercises("ExerciseGroup");
const Progress = progress("Progress"), SessionDetail = progress("SessionDetail");
const Settings = settings("Settings"), ImportPlan = settings("ImportPlan");

/** Com o Início já desenhado, busca as outras telas uma por uma: a primeira troca de aba não espera nada. */
async function preloadScreens(): Promise<void> {
  for (const load of loaders) await load().catch(() => undefined);
}

const TABS = [
  { id: "inicio", label: "Início", icon: "home" },
  { id: "treinos", label: "Treinos", icon: "dumbbell" },
  { id: "exercicios", label: "Exercícios", icon: "list" },
  { id: "progresso", label: "Progresso", icon: "chart" },
  { id: "corpo", label: "Corpo", icon: "body" },
];

/** Rotas antigas (antes da reformulação) continuam abrindo a tela certa. */
const LEGACY: Record<string, string> = { hoje: "inicio", plano: "treinos", biblioteca: "exercicios", historico: "progresso", medidas: "corpo", mais: "ajustes" };

export function App() {
  const wide = useWide();
  const route = useRoute();
  const [raw, a, b, c, d] = route;
  const page = raw === "historico" && a ? "historico" : LEGACY[raw] ?? raw;
  // anotações do Feedback que ainda não chegaram ao servidor: ao abrir e quando a internet volta
  useEffect(() => {
    const up = () => uploadNotes().catch(() => {});
    up();
    window.addEventListener("online", up);
    return () => window.removeEventListener("online", up);
  }, []);
  useEffect(() => {
    const t = window.setTimeout(preloadScreens, 1500);
    return () => window.clearTimeout(t);
  }, []);
  // grupo do exercício aberto (para a lista ao lado, no PC)
  const exGroup = useLiveQuery(async () => (wide && page === "exercicio" && a ? (await db.exercises.get(a))?.group ?? null : null), [wide, page, a]);

  let screen;
  let tab = page;
  let atmosPage = false;
  switch (page) {
    case "treino":
      screen = <Workout />;
      atmosPage = true;
      break;
    case "resumo":
      screen = <Summary id={a ?? ""} />;
      atmosPage = true;
      break;
    case "antes":
      screen = <CheckInScreen dayKey={a} />;
      atmosPage = true;
      break;
    case "treinos":
      if (a === "programa" && b) screen = <ProgramEditor id={b} />;
      else if (a === "dia" && b && c) screen = <DayEditor key={`${b}/${c}/${d ?? ""}`} planId={b} dayKey={c} week={d ? Number(d) || undefined : undefined} />;
      else if (a === "importar" || (raw === "mais" && a === "importar")) screen = <ImportPlan />;
      else {
        screen = <Workouts spy={a === "espiar" ? b : undefined} />;
        atmosPage = true;
      }
      break;
    case "exercicios":
      screen = a ? <ExerciseGroup group={a} /> : <Exercises />;
      atmosPage = true;
      break;
    case "exercicio":
      screen = <ExerciseDetail name={a} />;
      tab = "exercicios";
      break;
    case "progresso":
      screen = <Progress tab={a} param={b} />;
      atmosPage = true;
      break;
    case "historico":
      // links antigos (antes do Pulse) usavam o número da sessão: 57 → "m00000057"
      screen = <SessionDetail id={/^\d+$/.test(a ?? "") ? `m${a.padStart(8, "0")}` : a ?? ""} />;
      tab = "progresso";
      break;
    case "corpo":
      screen = a === "medida" && b ? <MeasureDetail type={b} /> : a === "composicao" ? <CompositionScreen /> : a === "fotos" ? <Photos /> : <Body add={a === "novo" && b && b in MEASURE_TYPES ? (b as MeasureType) : undefined} />;
      atmosPage = true;
      break;
    case "movimentos":
      screen = <MotionGallery group={a} cols={Number(b) || 2} filter={c} />;
      tab = "exercicios";
      break;
    case "ajustes":
      screen = <Settings sec={a} />;
      atmosPage = true;
      tab = "inicio";
      break;
    case "feedback":
      screen = <Feedback />;
      tab = "inicio";
      break;
    case "claude":
      screen = <ClaudeScreen id={a} />;
      tab = "progresso";
      break;
    case "mesa":
      screen = <MesaScreen />;
      tab = "inicio";
      break;
    case "pulso":
      screen = <PulsoScreen />;
      tab = "inicio";
      break;
    default:
      screen = <Home />;
      tab = "inicio";
      atmosPage = true;
  }

  // PC: lista à esquerda e detalhe à direita (exercício, sessão, análise do Claude)
  let content = <div key={route.join("/")}>{screen}</div>;
  if (wide) {
    const split = (list: ReactNode, main: ReactNode) => (
      <div className="split">
        <div className="split-list">{list}</div>
        <div className="split-main" key={route.join("/")}>{main}</div>
      </div>
    );
    if (page === "exercicio" && a) content = split(exGroup ? <ExerciseGroup group={exGroup} /> : <Exercises />, screen);
    else if (page === "exercicios" && a) content = split(screen, <div className="split-empty">{tr("Escolha um exercício da lista para ver o vídeo, o passo a passo e a sua evolução.")}</div>);
    else if (page === "historico" && a) content = split(<Progress tab="sessoes" />, screen);
    else if (page === "claude" && a) content = split(<ClaudeScreen />, screen);
  }
  // névoa forte só onde há um número grande; em lista e leitura ela fica baixa
  const calm = ["exercicios", "ajustes"].includes(page) || (page === "progresso" && !!a && (a !== "evolucao" || !!b)) || (page === "corpo" && !!a && a !== "novo");
  const isSplit = wide && content.type === "div" && (content.props as { className?: string }).className === "split";

  return (
    <div className={`app${page === "treino" || page === "resumo" || page === "antes" ? " focus" : ""}${atmosPage ? " atmos" : ""}${calm ? " calm" : ""}`}>
      <div className={`content${isSplit ? " split-wrap" : ""}`}><CrashGuard key={route.join("/")}><Suspense fallback={<div className="screen" />}>{content}</Suspense></CrashGuard></div>
      {page !== "treino" && page !== "resumo" && page !== "antes" && (
        <div className="tabbar">
          <a className="side-only side-brand" href={href("inicio")} aria-label={tr("Pulse — início")}><span className="dot" />{tr("Pulse")}</a>
          <nav>
            {TABS.map((t) => (
              <a key={t.id} href={href(t.id)} aria-current={tab === t.id && !(wide && (page === "claude" || page === "ajustes" || page === "mesa")) ? "page" : undefined}>
                <span className="pill"><Icon name={t.icon} size={22} /></span>
                {tr(t.label)}
              </a>
            ))}
            <div className="side-only side-sep" />
            <a className="side-only" href={href("claude")} aria-current={page === "claude" ? "page" : undefined}>
              <span className="pill"><Icon name="bolt" size={22} /></span>{tr("Claude")}
            </a>
            <a className="side-only" href={href("mesa")} aria-current={page === "mesa" ? "page" : undefined}>
              <span className="pill"><Icon name="scale" size={22} /></span>{tr("Mesa")}
            </a>
            <a className="side-only" href={href("ajustes")} aria-current={page === "ajustes" ? "page" : undefined}>
              <span className="pill"><Icon name="gear" size={22} /></span>{tr("Ajustes")}
            </a>
          </nav>
          <div className="side-only side-foot">{tr("Pulse · treino pessoal")}</div>
        </div>
      )}
      <UpdatePrompt />
      <WhatsNew />
      <LiveWorkout />
      {page !== "treino" && <OfflinePill />}
      <ToastHost />
    </div>
  );
}

function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // o app instalado fica aberto em segundo plano: confere versão nova ao voltar para ele e a cada hora
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
      setInterval(check, 60 * 60 * 1000);
    },
  });
  if (!needRefresh) return null;
  return (
    <div className="toast" role="status">
      {tr("Nova versão disponível")}
      <button className="btn sm primary" onClick={() => updateServiceWorker(true)}>{tr("Atualizar")}</button>
    </div>
  );
}
