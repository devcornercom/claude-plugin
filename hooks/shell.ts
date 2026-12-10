// A shell line the person sent from their window chat's page (a message that
// begins with "!"), run with no engine's help but the one call that runs it:
// how the window's own shell is started for it, how long it may run, what of
// its output the chat keeps and is shown while it runs, and what the
// person's line came to, as the chat's turn says it. devcorner marks a line
// only for the person's own words from the page, on a machine whose switch
// is on (`WindowWords.shell`, src/mcp/laptop-chat.ts); the window runs only
// marked lines.

/**
 * How long a shell line from the page may run before the window stops it:
 * the most Claude Code's own Bash tool lets a command run. The page shows
 * its output as it prints and its Stop ends it sooner, so a line that prints
 * something to act on and waits (a device sign-in's code) has the time to be
 * finished from the page.
 */
export const SHELL_LINE_MS = 10 * 60_000;

/** The most of a shell line's output the chat keeps, under the most a reply holds (`MAX_CHAT_ANSWER`, 20,000); the most the page is shown while it runs, too. */
export const SHELL_OUTPUT_CHARS = 16_000;

/** How much of the start of an output longer than `SHELL_OUTPUT_CHARS` is kept; the rest kept is its end, where an error says what went wrong. */
const SHELL_OUTPUT_HEAD = 4_000;

/** The most one live part's text holds, under the most devcorner keeps of one (`MAX_PART_TEXT`, 8,000, src/mcp/laptop-chat.ts). */
const SHELL_LIVE_PIECE = 4_000;

/**
 * Runs the line in the person's own shell (`$0`) with its standard error
 * folded into its output, so the chat shows both in the order they were
 * printed, and hands its exit status back as the run's. Beside it a beat
 * writes a dot to the run's own standard error every second, which is never
 * the line's output: the window's read of the run wakes at least that often,
 * so a stop (its limit, the page's Stop) ends a line that prints nothing
 * while it waits. The beat's `sleep` holds neither of the run's streams, so
 * once the line ends and the beat is killed the run ends at once.
 */
export const SHELL_LINE_SCRIPT =
  '(while sleep 1 2>/dev/null; do printf . >&2; done) >/dev/null & b=$!; "$0" -c "$1" 2>&1; s=$?; kill "$b" 2>/dev/null; exit "$s"';

/** The command a shell line runs as: `sh` starts the person's shell on the line, which reaches it as one argument, never parsed by `sh`. */
export function shellArgv(shell: string, line: string): string[] {
  return ["sh", "-c", SHELL_LINE_SCRIPT, shell, line];
}

/** The person's line as the chat and the window show it. */
export function shellLine(command: string): string {
  return `! ${command}`;
}

/**
 * What a running line printed, kept to what the chat keeps of it: its first
 * `SHELL_OUTPUT_HEAD` characters, and the last of the rest up to
 * `SHELL_OUTPUT_CHARS` in all, with how much it printed in all.
 */
export interface ShellPrinted {
  head: string;
  tail: string;
  total: number;
}

/** What a line printed before it printed anything. */
export const NOTHING_PRINTED: ShellPrinted = { head: "", tail: "", total: 0 };

/** What a line printed once it printed `text` more. */
export function keepPrinted(kept: ShellPrinted, text: string): ShellPrinted {
  const room = Math.max(0, SHELL_OUTPUT_HEAD - kept.head.length);
  const head = kept.head + text.slice(0, room);
  const tail = (kept.tail + text.slice(room)).slice(
    -(SHELL_OUTPUT_CHARS - SHELL_OUTPUT_HEAD),
  );
  return { head, tail, total: kept.total + text.length };
}

/** A run of the line as the window read it: how it ended and what it printed, or why it did not run. */
export type ShellRan =
  | { printed: ShellPrinted; exitCode: number | null }
  | { printed: ShellPrinted; stopped: "limit" | "page" }
  | { error: string };

/** What a shell line from the page came to, as its turn's end says it. */
export interface ShellEnd {
  text: string;
  outcome: "done" | "failed" | "stopped";
}

/**
 * What a shell line came to, for the chat: its output in a code block, cut
 * to `SHELL_OUTPUT_CHARS` (its start and its end kept), with its exit status
 * when it was not 0, `done` only for 0; or, after what it printed until
 * then, that it timed out at `SHELL_LINE_MS` (`failed`) or was stopped by
 * the page's Stop (`stopped`); or why it did not run.
 */
export function shellEnd(ran: ShellRan): ShellEnd {
  if ("error" in ran)
    return {
      text: `Not run in the window: ${ran.error.trim().replace(/\.$/, "") || "Claude Code did not run it"}.`,
      outcome: "failed",
    };
  const shown = printedBlock(ran.printed);
  if ("stopped" in ran)
    return ran.stopped === "page"
      ? { text: `${shown}\n\nStopped from the page.`, outcome: "stopped" }
      : {
          text: `${shown}\n\nTimed out after ${SHELL_LINE_MS / 60_000} minutes: a shell line from the page runs in the window for at most that long. Run a longer one in the window itself.`,
          outcome: "failed",
        };
  const status =
    ran.exitCode === 0
      ? null
      : ran.exitCode === null
        ? "Ended by a signal."
        : `Exit ${ran.exitCode}.`;
  return {
    text: [shown, ...(status === null ? [] : [status])].join("\n\n"),
    outcome: ran.exitCode === 0 ? "done" : "failed",
  };
}

/**
 * The live part that marks a page's shell line as running in the window,
 * sent as its turn begins: when it started and when `SHELL_LINE_MS` stops it,
 * by the window's clock, so the page counts how long it has run and says when
 * its limit stops it, in place of the model's thinking (`data-shell`,
 * src/chat/model.ts).
 */
export interface ShellMark {
  type: "data-shell";
  data: { at: number; until: number };
}

/** The running mark of a line that started at `at` (`ShellMark`). */
export function shellMark(at: number): ShellMark {
  return { type: "data-shell", data: { at, until: at + SHELL_LINE_MS } };
}

/**
 * The line a line's whole turn begins with once it ended, when the window
 * began a turn of its own while it ran (`shellRunning`): the person's line
 * is drawn once, in the turn that took it, and this one is the plugin's.
 */
export const SHELL_ENDED_LINE =
  "The shell line from the page ended in the window: its whole output.";

/**
 * The turn of a line still running when the window began a turn of its own,
 * which ends it on the chat (a turn begun beside another ends that one): what
 * it printed so far, and that its whole output comes in a turn of its own.
 */
export function shellRunning(printed: ShellPrinted): ShellEnd {
  return {
    text: `${printedBlock(printed)}\n\nStill running in the window, which began a turn of its own: the line's whole output comes in a turn of its own once it ends.`,
    outcome: "done",
  };
}

/**
 * The line a running line's turn begins with again once a turn of the
 * window's own that ended it on the chat (`shellRunning`) is over, so the
 * page marks it running and can stop it again: the person's line was drawn
 * in the turn that took it, and this one is the plugin's.
 */
export function shellGoesOnLine(line: string): string {
  return `The shell line from the page still runs in the window: ${line}`;
}

/** The live parts that show what a line printed so far from the start of a turn begun again (`shellGoesOnLine`), as `shellLiveParts` shows output as it prints. */
export function shellShownAgain(printed: ShellPrinted): {
  live: ShellLive;
  parts: ShellLivePart[];
} {
  return shellLiveParts(SHELL_LIVE_START, printedText(printed));
}

/** What a line printed, its start and its end with how much was cut between them. */
function printedText(printed: ShellPrinted): string {
  const cut = printed.total - printed.head.length - printed.tail.length;
  return cut <= 0
    ? `${printed.head}${printed.tail}`
    : `${printed.head}\n[… ${cut} characters cut …]\n${printed.tail}`;
}

/** What a line printed as a code block, or that it printed nothing. */
function printedBlock(printed: ShellPrinted): string {
  const text = printedText(printed).replace(/\s+$/, "");
  return text === "" ? "No output." : fenced(text);
}

/** A text as a Markdown code block whose fence no run of backticks in it closes. */
function fenced(text: string): string {
  const fence = fenceFor(longestTicks(text));
  return `${fence}\n${text}\n${fence}`;
}

/** The longest run of backticks in a text. */
function longestTicks(text: string): number {
  return Math.max(0, ...[...text.matchAll(/`+/g)].map((run) => run[0].length));
}

/** A code fence no run of `longest` backticks closes. */
const fenceFor = (longest: number) => "`".repeat(Math.max(3, longest + 1));

/**
 * What of a running line's output the page was shown so far, as text parts
 * of the line's turn: the code block open now, by its number and its fence
 * (null before the first output), how many backticks the output shown ends
 * with (a run its next output may go on), how much was shown, and whether
 * the page is shown no more of it.
 */
export interface ShellLive {
  block: number;
  fence: string | null;
  ticks: number;
  shown: number;
  full: boolean;
}

/** What the page was shown of a line before it printed anything. */
export const SHELL_LIVE_START: ShellLive = {
  block: 0,
  fence: null,
  ticks: 0,
  shown: 0,
  full: false,
};

/** A live text part of a shell line's turn, as the window's own turns send them (`MirrorPart`). */
export type ShellLivePart =
  | { type: "text-start" | "text-end"; id: string }
  | { type: "text-delta"; id: string; delta: string };

/** The id of a shell line's live text block. */
const shellBlock = (block: number) => `shell-${block}`;

/**
 * The live parts that show the page what a running line printed next: its
 * output in a code block, as its kept turn draws it. A block whose fence a
 * run of backticks in the output would close is closed first and the output
 * goes on in a block whose fence it does not. Past `SHELL_OUTPUT_CHARS` the
 * block closes with a line saying the rest comes as the line ends, and the
 * page is shown no more; its kept turn holds the start and the end.
 */
export function shellLiveParts(
  live: ShellLive,
  text: string,
): { live: ShellLive; parts: ShellLivePart[] } {
  if (live.full || text === "") return { live, parts: [] };
  const shown = text.slice(0, SHELL_OUTPUT_CHARS - live.shown);
  const parts: ShellLivePart[] = [];
  let { block, fence } = live;
  const ticks = longestTicks("`".repeat(live.ticks) + shown);
  if (fence !== null && ticks >= fence.length) {
    parts.push(...closeBlock(block, fence));
    fence = null;
  }
  if (fence === null) {
    block += 1;
    fence = fenceFor(ticks);
    parts.push(
      { type: "text-start", id: shellBlock(block) },
      { type: "text-delta", id: shellBlock(block), delta: `${fence}\n` },
    );
  }
  for (let at = 0; at < shown.length; at += SHELL_LIVE_PIECE)
    parts.push({
      type: "text-delta",
      id: shellBlock(block),
      delta: shown.slice(at, at + SHELL_LIVE_PIECE),
    });
  const trailing = /`*$/.exec(shown)![0].length;
  const next: ShellLive = {
    block,
    fence,
    ticks: trailing === shown.length ? live.ticks + trailing : trailing,
    shown: live.shown + shown.length,
    full: false,
  };
  if (shown.length === text.length) return { live: next, parts };
  return {
    live: { ...next, fence: null, full: true },
    parts: [
      ...parts,
      ...closeBlock(block, fence),
      { type: "text-start", id: shellBlock(block + 1) },
      {
        type: "text-delta",
        id: shellBlock(block + 1),
        delta:
          "More output than the page is shown while it runs: its end is kept once the line ends.",
      },
      { type: "text-end", id: shellBlock(block + 1) },
    ],
  };
}

/** The parts that close the code block a running line's output is shown in, as the line ends; none when none is open. */
export function shellLiveEnd(live: ShellLive): ShellLivePart[] {
  return live.fence === null ? [] : closeBlock(live.block, live.fence);
}

/** The parts that close a live code block: its fence on a line of its own, and the block's end. */
function closeBlock(block: number, fence: string): ShellLivePart[] {
  return [
    { type: "text-delta", id: shellBlock(block), delta: `\n${fence}` },
    { type: "text-end", id: shellBlock(block) },
  ];
}
