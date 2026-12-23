// How a turn's calls and words are kept for the reply its end carries, read
// from the live parts a Claude Code window posts while it runs: by the
// window itself (`Mirror`, plugins/claude-code/hooks/register.tsx), and by
// the devcorner service, for a turn whose Claude Code can no longer end it
// (../launcher/claude-watch.ts).

/** One step of a turn that made tool calls: the words written before them, "" for none, and how many it made. */
export interface TurnStep {
  text: string;
  calls: number;
}

/** A turn's steps so far, and the words of its text blocks since its last call. */
export interface TurnSteps {
  steps: TurnStep[];
  said: string[];
}

/** What `keepStep` reads of a live part; any other says nothing of a step. */
export interface StepPart {
  type: string;
  delta?: unknown;
}

/** The words of text blocks written one after another, as one step's or one reply's. */
export function saidWords(said: readonly string[]): string {
  return said
    .filter((text) => text.trim() !== "")
    .join("\n\n")
    .trim();
}

/**
 * Keeps one part in the turn's steps, as the page folds the live turn
 * (`liveTurn`, src/apps/app/features/chat/lib/live-parts.ts), so the kept
 * reply draws its steps where the live one did: the text blocks since the
 * last tool call are the words of the step that calls next, and a call with
 * no words before it joins the step before.
 */
export function keepStep(turn: TurnSteps, part: StepPart): void {
  if (part.type === "text-start") turn.said.push("");
  else if (part.type === "text-delta") {
    if (turn.said.length === 0) turn.said.push("");
    turn.said[turn.said.length - 1] += String(part.delta);
  } else if (part.type === "tool-input-available") {
    const words = saidWords(turn.said);
    const last = turn.steps.at(-1);
    if (words === "" && last !== undefined) last.calls += 1;
    else turn.steps.push({ text: words, calls: 1 });
    turn.said = [];
  }
}
