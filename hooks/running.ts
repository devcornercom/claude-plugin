// What a call still running printed, as a chat's page is sent it
// (`data-tool-output`): one rule for every agent tool's chat, the devcorner
// service's (`liveTurn`, plugins/core/launcher/live-turn.mjs) and a Claude
// Code window's (`followOutput`, plugins/claude-code/hooks/register.tsx).

/**
 * The most of a running call's output one part carries, devcorner's own
 * (`MAX_RUNNING_OUTPUT`, src/chat/model.ts): its last lines.
 */
const MAX_RUNNING = 1_000;

/**
 * How much of a running call's output is kept to cut its last lines from:
 * enough that a line a redraw rewrites (`\r`) is read whole before it is
 * cut.
 */
export const KEPT_RUNNING = 4 * MAX_RUNNING;

/**
 * How often a running call's output goes at most, each part its newest end
 * in place of the one before: a command that prints for ten minutes costs
 * the turn a short part a second, never a part a line.
 */
export const RUNNING_EVERY_MS = 1_000;

/**
 * A running call's output as a terminal would show its bottom now: a line a
 * redraw rewrote (`\r`) as it stands last, and its last `MAX_RUNNING`
 * characters from a line's start where one falls in them. Colour codes stay,
 * as in what the call came back with: a tool runs its commands with no
 * terminal, so few print any. "" for nothing to show.
 */
export function runningTail(text: string): string {
  const shown = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\r+$/, ""))
    .map((line) => line.slice(line.lastIndexOf("\r") + 1))
    .join("\n");
  if (shown.trim() === "") return "";
  if (shown.length <= MAX_RUNNING) return shown;
  const end = shown.slice(-MAX_RUNNING);
  const line = end.indexOf("\n");
  return line !== -1 && line < end.length - 1
    ? end.slice(line + 1)
    : /^[\uDC00-\uDFFF]/.test(end)
      ? end.slice(1)
      : end;
}
