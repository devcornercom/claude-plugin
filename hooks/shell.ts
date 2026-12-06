// A shell line the person sent from their window chat's page (a message that
// begins with "!"), run with no engine's help but the one call that runs it:
// how the window's own shell is started for it, how long it may run, what of
// its output the chat keeps, and what the person's line came to, as the
// chat's turn says it. devcorner marks a line only for the person's own words
// from the page, on a machine whose switch is on (`WindowWords.shell`,
// src/mcp/laptop-chat.ts); the window runs only marked lines.

/** How long a shell line from the page may run before the window stops it, as Claude Code's own Bash tool waits by default. */
export const SHELL_LINE_MS = 120_000;

/** The most of a shell line's output the chat keeps, under the most a reply holds (`MAX_CHAT_ANSWER`, 20,000). */
export const SHELL_OUTPUT_CHARS = 16_000;

/** How much of the start of an output longer than `SHELL_OUTPUT_CHARS` is kept; the rest kept is its end, where an error says what went wrong. */
const SHELL_OUTPUT_HEAD = 4_000;

/**
 * Runs the line in the person's own shell (`$0`) with its standard error
 * folded into its output, so the chat shows both in the order they were
 * printed; `exec` hands the shell's exit status back as the run's.
 */
export const SHELL_LINE_SCRIPT = 'exec "$0" -c "$1" 2>&1';

/** The command a shell line runs as: `sh` starts the person's shell on the line, which reaches it as one argument, never parsed by `sh`. */
export function shellArgv(shell: string, line: string): string[] {
  return ["sh", "-c", SHELL_LINE_SCRIPT, shell, line];
}

/** The person's line as the chat and the window show it. */
export function shellLine(command: string): string {
  return `! ${command}`;
}

/** A run of the line as the engine answered it, or why it did not run or end. */
export type ShellRan =
  | {
      exitCode: number | null;
      stdout: string;
      stderr: string;
      isStdoutTruncated?: boolean;
    }
  | { error: string };

/** What a shell line from the page came to, as its turn's end says it. */
export interface ShellEnd {
  text: string;
  outcome: "done" | "failed";
}

/**
 * What a shell line came to, for the chat: its output in a code block, cut
 * to `SHELL_OUTPUT_CHARS` (its start and its end kept), with its exit status
 * when it was not 0, `done` only for 0. A line still running at
 * `SHELL_LINE_MS` was stopped there, which the engine says in its refusal,
 * and any other refusal is why it did not run.
 */
export function shellEnd(ran: ShellRan): ShellEnd {
  if ("error" in ran) {
    if (/still running after/.test(ran.error))
      return {
        text: `Stopped after ${SHELL_LINE_MS / 1000} s: a shell line from the page runs in the window for at most that long, and its output is not kept. Run a longer one in the window itself.`,
        outcome: "failed",
      };
    return {
      text: `Not run in the window: ${ran.error.trim().replace(/\.$/, "") || "Claude Code did not run it"}.`,
      outcome: "failed",
    };
  }
  const printed = [ran.stdout, ran.stderr]
    .map((one) => one.replace(/\s+$/, ""))
    .filter((one) => one !== "")
    .join("\n");
  const shown = cutOutput(printed, ran.isStdoutTruncated === true);
  const status =
    ran.exitCode === 0
      ? null
      : ran.exitCode === null
        ? "Ended by a signal."
        : `Exit ${ran.exitCode}.`;
  const parts = [
    shown === "" ? "No output." : fenced(shown),
    ...(status === null ? [] : [status]),
  ];
  return {
    text: parts.join("\n\n"),
    outcome: ran.exitCode === 0 ? "done" : "failed",
  };
}

/** An output kept to `SHELL_OUTPUT_CHARS`: its start and its end, with a line saying how much of its middle was cut, and one when Claude Code kept only its start. */
function cutOutput(printed: string, truncated: boolean): string {
  const tail = truncated
    ? "\n[… the rest was more than Claude Code keeps of a command's output]"
    : "";
  if (printed.length <= SHELL_OUTPUT_CHARS) return `${printed}${tail}`;
  const end = SHELL_OUTPUT_CHARS - SHELL_OUTPUT_HEAD;
  const cut = printed.length - SHELL_OUTPUT_HEAD - end;
  return `${printed.slice(0, SHELL_OUTPUT_HEAD)}\n[… ${cut} characters cut …]\n${printed.slice(-end)}${tail}`;
}

/** A text as a Markdown code block whose fence no run of backticks in it closes. */
function fenced(text: string): string {
  const longest = Math.max(
    0,
    ...[...text.matchAll(/`+/g)].map((run) => run[0].length),
  );
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}\n${text}\n${fence}`;
}
