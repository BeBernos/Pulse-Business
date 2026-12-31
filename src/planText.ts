import { copyText } from "./components/ui";
import { db } from "./db";
import { currentLoads } from "./sessions";
import { loadsForPrompt } from "./lib/analytics";
import { isoDay } from "./lib/calendar";
import { libraryForPrompt, PROMPT_FOR_CLAUDE } from "./lib/claudePrompt";

/** Instruções para o Claude montar um plano: formato + biblioteca (sem vetados) + suas cargas. `ask` vai no fim (o pedido). */
export async function copyPlanInstructions(ask?: string): Promise<boolean> {
  const [exercises, flags, loads] = await Promise.all([db.exercises.toArray(), db.flags.toArray(), currentLoads()]);
  const text = [PROMPT_FOR_CLAUDE, libraryForPrompt(exercises, new Set(flags.filter((f) => f.type === "vetoed").map((f) => f.exercise))), loadsForPrompt(loads, isoDay()), ask].filter(Boolean).join("\n\n");
  return copyText(text);
}
