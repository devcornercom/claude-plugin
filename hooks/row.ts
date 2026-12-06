// The row above the prompt: its pieces and links, laid out in the cells the
// terminal gives it, the offer in a repo devcorner does not know, and the
// rule by which Claude Code's terminal draws links at all.

import type { LaptopLine, Status } from "../types";
import { CONVERSATION, MESSAGE, shortId } from "./ids";
import type { Segment } from "./text";
import { cells, cutAtWord, lineText, oneLine, piece } from "./text";

/** A size Claude Code gave, when it is one. */
const sizeOf = (n: number | undefined) =>
  n !== undefined && Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;

/** What devcorner could not read for the answer (dc-t137); none from an older devcorner. */
export const unreadOf = (s: Status) => s.couldNotRead ?? [];

/**
 * How many things wait on the person, as the row says it: the count, or with
 * a part of devcorner unread (dc-t137) "2+", or "?" for none of what it read,
 * since what it could not read may hold some.
 */
export function waitingCount(s: Status): string {
  if (unreadOf(s).length === 0) return String(s.waiting);
  return s.waiting > 0 ? `${s.waiting}+` : "?";
}

/** The page "devcorner" opens: the project's place, else the workspace's or Personal's, as devcorner named them. */
export const projectHome = (s: Status) => s.links?.project ?? s.links?.place;

/** What the row draws before its words. */
const BULLET = "● ";

/**
 * The short id of the session the conversation works as (dc-t533): s7, of
 * dc-s7@acme, acme-s7 or me-s7; an id of another shape without its store's
 * tail.
 */
export function shortSession(id: string): string {
  return /-(s\d+)(?:@|$)/.exec(id)?.[1] ?? shortId(id) ?? id;
}

/**
 * The window's name as /dc and /dc sessions say it (dc-t589): devcorner's
 * label for it, else, from an older devcorner, which gives none, the
 * conversation's own name; null for neither.
 */
export const windowName = (s: Status): string | null =>
  s.label ?? s.thisConversation?.name ?? null;

/**
 * The row above the prompt (dc-t533): one line of links, and nothing to
 * press. "devcorner" opens the project's home (else the workspace's place,
 * or Personal's for a repo in none); the short id of the session the
 * conversation works as opens that session's page; and "waiting N" opens the
 * inbox of the repo's place, said only while something waits there, "2+" or
 * "?" with a part of devcorner unread (dc-t137). A part devcorner named no
 * page for is plain. A message the loop cap holds for this conversation
 * comes last, in plain text (`heldLine`), until a typed turn releases it.
 *
 * The window's label (dc-t589), the conversation's `/dc name` else its
 * machine and place, comes first, in plain text, then the id: "devcorner ·
 * MacBook Air 1 (Web) · s213 · waiting 2", and with no session the label
 * alone, since it names the window. With none, as from an older devcorner or
 * on a token that names no machine, the row is as it was: the id with the
 * conversation's name after it, "devcorner · s7 reviewer · waiting 2", and
 * with no session neither. Given the cells Claude Code lays the row out in,
 * the label or the name is cut at a word, "(Web)" first, else left out, so
 * the line never wraps; nothing else is cut, the id never.
 */
export function rowSegments(
  s: Status,
  columns?: number,
  chat: LaptopLine | null = null,
): Segment[] {
  const head = piece("devcorner", projectHome(s));
  const id = s.session
    ? [piece(" · "), piece(shortSession(s.session.id), s.links?.session)]
    : [];
  const held = heldLine(s);
  const turned = turnedDownLine(s);
  const waiting = [
    ...(s.waiting > 0 || unreadOf(s).length > 0
      ? [piece(" · "), piece(`waiting ${waitingCount(s)}`, s.links?.inbox)]
      : []),
    ...(held === null ? [] : [piece(" · "), piece(held)]),
    ...(turned === null ? [] : [piece(" · "), piece(turned)]),
    ...(chat === null
      ? []
      : [piece(" · "), piece(laptopLineText(chat), chat.url ?? undefined)]),
  ];
  const room = sizeOf(columns);
  const fixed = cells(BULLET) + cells(lineText([head, ...id, ...waiting]));
  /** The words cut to the room left after the rest and `before`, which comes before them. */
  const fitted = (words: string, before: string) =>
    room === undefined ? words : cutAtWord(words, room - fixed - cells(before));
  const label = s.label ? oneLine(s.label) : "";
  if (label) {
    const cut = fitted(label, " · ");
    return [
      head,
      ...(cut ? [piece(" · "), piece(cut)] : []),
      ...id,
      ...waiting,
    ];
  }
  const name =
    s.session && s.thisConversation?.name
      ? oneLine(s.thisConversation.name)
      : "";
  const cut = name ? fitted(name, " ") : null;
  return [head, ...id, ...(cut ? [piece(` ${cut}`)] : []), ...waiting];
}

/** What the row says of the window chat this window mirrors: its id, and whether it reaches devcorner now. */
export function laptopLineText(chat: LaptopLine): string {
  return `window chat ${chat.thread} ${chat.reconnecting ? "reconnecting…" : "live"}`;
}

/**
 * The row in a repo devcorner does not know (dc-t533): what sets it up and
 * what hides this, as commands, since the row has nothing to press, and
 * "devcorner" linked as the row's own is.
 */
export function nudgeSegments(s: Status): Segment[] {
  return [
    piece("devcorner", projectHome(s)),
    piece(" · new project here · /dc setup sets it up · /dc hide hides this"),
  ];
}

/**
 * The row while a subagent's ask of `tool` waits for devcorner's page because
 * nobody saw this window: where to answer it, the page linked to the window
 * chat's own (`chat`) when devcorner named it. Clicking the window focuses
 * it, which hands the ask to its own dialog.
 */
export function unseenAskSegments(
  tool: string,
  chat: string | null,
): Segment[] {
  return [
    piece(`An agent asks to use ${tool}: answer on `),
    piece("devcorner's page", chat),
    piece(", or click here to answer in this window."),
  ];
}

/**
 * The environment variables Claude Code reads to decide whether its terminal
 * draws links (dc-t577), each undefined while unset.
 */
export type LinkEnv = Readonly<Record<string, string | undefined>>;

/** The terminals Claude Code takes to draw links by their name alone. */
const LINK_TERMINALS = [
  "ghostty",
  "Hyper",
  "kitty",
  "alacritty",
  "iTerm.app",
  "iTerm2",
  "WarpTerminal",
];

/** CI services whose logs draw colour, as Claude Code's colour check names them. */
const COLOUR_CI = [
  "TRAVIS",
  "CIRCLECI",
  "APPVEYOR",
  "GITLAB_CI",
  "GITHUB_ACTIONS",
  "BUILDKITE",
];

/**
 * A terminal's version as Claude Code's link check reads it: "3.5.0" as
 * 3 and 5, and VTE's "6003" as 0 and 60. A part it cannot read is NaN, which
 * no comparison holds.
 */
function versionOf(text: string): { major: number; minor: number } {
  const vte = /^\d{3,4}$/.test(text) ? /(\d{1,2})(\d{2})/.exec(text) : null;
  if (vte) return { major: 0, minor: parseInt(vte[1]!, 10) };
  const [major, minor] = text.split(".").map((part) => parseInt(part, 10));
  return { major: major ?? NaN, minor: minor ?? NaN };
}

/**
 * Whether Claude Code draws colour on its terminal (the `supports-color`
 * package it bundles, for a TTY): links are drawn only where colour is.
 */
function coloursIn(env: LinkEnv): boolean {
  const force = env.FORCE_COLOR;
  const forced =
    force === undefined
      ? undefined
      : force === "true" || force === ""
        ? 1
        : force === "false"
          ? 0
          : Math.min(parseInt(force, 10), 3);
  if (forced === 0) return false;
  const floor = Boolean(forced);
  const term = env.TERM ?? "";
  if (term === "dumb") return floor;
  if (env.CI !== undefined) {
    return (
      COLOUR_CI.some((name) => env[name] !== undefined) ||
      env.CI_NAME === "codeship" ||
      floor
    );
  }
  if (env.TEAMCITY_VERSION !== undefined) {
    return /^(9\.(0*[1-9]\d*)\.|\d{2,}\.)/.test(env.TEAMCITY_VERSION);
  }
  return (
    env.COLORTERM !== undefined ||
    env.TERM_PROGRAM === "iTerm.app" ||
    env.TERM_PROGRAM === "Apple_Terminal" ||
    /-256(color)?$/i.test(term) ||
    /^screen|^xterm|^vt100|^vt220|^rxvt|color|ansi|cygwin|linux/i.test(term) ||
    floor
  );
}

/**
 * The `supports-hyperlinks` package's answer for Claude Code's terminal, a
 * TTY, as Claude Code bundles it: FORCE_HYPERLINK first, then colour, then
 * the terminal's name and version.
 */
function hyperlinkPackage(env: LinkEnv): boolean {
  if (env.FORCE_HYPERLINK) return parseInt(env.FORCE_HYPERLINK, 10) !== 0;
  if (env.NETLIFY) return true;
  if (!coloursIn(env)) return false;
  if (env.WT_SESSION !== undefined) return true;
  if (env.CI || env.TEAMCITY_VERSION) return false;
  const version = versionOf(env.TERM_PROGRAM_VERSION ?? "");
  switch (env.TERM_PROGRAM) {
    case "iTerm.app":
      return version.major === 3 ? version.minor >= 1 : version.major > 3;
    case "WezTerm":
      return version.major >= 20200620;
    case "vscode":
      return version.major > 1 || (version.major === 1 && version.minor >= 72);
    case "ghostty":
      return true;
  }
  if (env.VTE_VERSION) {
    if (env.VTE_VERSION === "0.50.0") return false;
    const vte = versionOf(env.VTE_VERSION);
    return vte.major > 0 || vte.minor >= 50;
  }
  return env.TERM === "alacritty";
}

/**
 * Whether Claude Code draws a `Link` on its terminal as a link (dc-t577), by
 * its own rule (Claude Code 2.1.312), which the plugin API does not expose:
 * where it does not, a `Link` is drawn as its words then its whole address,
 * so the row draws plain words there. The rule's parts a plugin cannot read
 * are left out: what an attached client says it draws, which comes first,
 * and the command-line flags it reads from Claude Code's own (such as
 * `--no-hyperlink`, `--hyperlink=never` and `--no-color`).
 */
export function hyperlinksIn(env: LinkEnv): boolean {
  if (env.FORCE_HYPERLINK !== undefined) return hyperlinkPackage(env);
  if (hyperlinkPackage(env)) return true;
  const program = env.TERM_PROGRAM;
  if (program && LINK_TERMINALS.includes(program)) return true;
  if (env.TERMINAL_EMULATOR === "JetBrains-JediTerm") return true;
  if (env.WT_SESSION && program !== "tmux" && !env.TMUX) return true;
  if (program === "tmux") {
    const { major, minor } = versionOf(env.TERM_PROGRAM_VERSION ?? "");
    if (major > 3 || (major === 3 && minor >= 4)) return true;
  }
  if (env.LC_TERMINAL && LINK_TERMINALS.includes(env.LC_TERMINAL)) return true;
  return env.TERM?.includes("kitty") ?? false;
}

/**
 * The pause of this conversation's chain of relays on the person's word
 * (dc-t312): "dc-h3 ↔ dc-h4 paused after 4 wakes, type to continue", from
 * devcorner's `paused`, ids of a conversation's shape alone. Null when it is
 * not paused, or an older devcorner says nothing of it.
 */
export function pausedLine(s: Status): string | null {
  const here = s.thisConversation?.id;
  const paused = s.paused;
  const shape = CONVERSATION;
  if (!here || !paused || !shape.test(here) || !shape.test(paused.with)) {
    return null;
  }
  const wakes =
    Number.isInteger(paused.wakes) && paused.wakes > 0 ? paused.wakes : null;
  return `${here} ↔ ${paused.with} paused${wakes === null ? "" : ` after ${wakes} wakes`}, type to continue`;
}

/**
 * What waits without waking this conversation, as the row says it: the
 * messages held past the hour's wakes, "3 held · hour's wakes spent · type
 * to release", which its person's next typed turn hands. An older devcorner
 * said the loop cap's held message instead: "me-m9 from me-h4 held after 4
 * wakes · type to release", with "(+1)" for each other held. Ids of a
 * message's and a conversation's shape alone; null when none is held.
 */
export function heldLine(s: Status): string | null {
  // A session's count holds its conversation's too; a conversation with no
  // session says its own.
  const over = (s.session?.overBudget ?? s.conversation?.overBudget)?.count;
  if (Number.isInteger(over) && over! > 0)
    return `${over} held · hour's wakes spent · type to release`;
  const held = (s.held ?? []).filter(
    (h) => MESSAGE.test(h.message) && CONVERSATION.test(h.from),
  );
  const last = held.at(-1);
  if (last === undefined) return null;
  const wakes =
    Number.isInteger(last.wakes) && last.wakes > 0
      ? ` after ${last.wakes} wakes`
      : "";
  const more = held.length > 1 ? ` (+${held.length - 1})` : "";
  return `${last.message} from ${last.from} held${wakes}${more} · type to release`;
}

/**
 * What this conversation turned down, as the row says it, by short id:
 * "muted s12, r3 · quiet s9", a family's with a "+" ("muted s12+"), every
 * sender as "all". Null when nothing is, or from an older devcorner.
 */
export function turnedDownLine(s: Status): string | null {
  const on = (s.turnedDown ?? []).filter(
    (v) =>
      typeof v.from === "string" && (v.level === "mute" || v.level === "quiet"),
  );
  const named = (level: "mute" | "quiet") =>
    on
      .filter((v) => v.level === level)
      .map((v) =>
        v.from === "all"
          ? "all"
          : `${/-([srh]\d+)(?:@|$)/.exec(v.from)?.[1] ?? v.from}${v.family === true ? "+" : ""}`,
      );
  const muted = named("mute");
  const quiet = named("quiet");
  const parts = [
    ...(muted.length > 0 ? [`muted ${muted.join(", ")}`] : []),
    ...(quiet.length > 0 ? [`quiet ${quiet.join(", ")}`] : []),
  ];
  return parts.length === 0 ? null : parts.join(" · ");
}
