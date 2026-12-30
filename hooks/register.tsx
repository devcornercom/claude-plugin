import { atom, read, update } from "claude-code";
import type {
  Register,
  CommandInfo,
  CommandRunResult,
  EngineInterface as Engine,
  PromptMedia,
  PromptSubmitAttachment,
  Timer,
  TurnStepChunk,
} from "claude-code";

import type {
  JoinedRow,
  Leaving,
  Owed,
  PromptGroup,
  PromptRow,
  SignIn,
  Status,
  StatusLight,
  StatusPaste,
  TypedPageWords,
} from "../types";
import { DEVCORNER_TOOL, SESSION_TOOL } from "./session-tools";
import {
  PAGE_FILE_SCRIPT,
  PAGE_FILE_SECONDS,
  pageFileProblem,
} from "./page-file";
import {
  dcText,
  mutedText,
  nowText,
  nudgePrompt,
  SHELL_USAGE,
  sessionsText,
  shellArg,
  shellText,
  waitsText,
  widest,
} from "./dc-text";
import type { ChatBound, TurnBy } from "./events";
import {
  askEvent,
  capacityEvent,
  chatAskEvent,
  chatCloseEvent,
  chatContinueEvent,
  chatFileEvent,
  chatLeftEvent,
  chatOpenEvent,
  chatPartsEvent,
  chatRejoinEvent,
  chatRestartEvent,
  chatRulesEvent,
  childBeginEvent,
  childEndEvent,
  childResumeEvent,
  machineEvent,
  memoryEvent,
  muteEvent,
  nameEvent,
  pasteEvent,
  pastesEvent,
  recallEvent,
  recalledEvent,
  sendEvent,
  setupEvent,
  shellEvent,
  signOutEvent,
  startAgainEvent,
  statusEvent,
  subagentTokenEvent,
  turnEvent,
  unreadEvent,
  waitEvent,
  whoEvent,
} from "./events";
import { MESSAGE, PASTE_ID } from "./ids";
import { projectFolders, withoutAllowed } from "./allowed-rules";
import type { Arrived, AskKind, OwnHome, Placed } from "./lasting";
import {
  ASKS,
  ASK_ARRIVES_MS,
  RULE_SEEN_MS,
  arrivedOf,
  askLabel,
  filesKind,
  ownHomes,
  placeSaid,
} from "./lasting";
import type { LastingAllow, ToolServer } from "./lasting-rules";
import {
  KEPT_SOURCE,
  askKindOf,
  askWords,
  askedLines,
  fileOf,
  isOrdinary,
  lastingOf,
} from "./lasting-rules";
import { midTurnWords } from "./mid-turn";
import { keepStep, saidWords, type TurnStep } from "./turn-steps";
import type { RestartAnswer, RestartAsk } from "../launcher/claude";
import {
  DRAFTS,
  agentsListed,
  processNow,
  restartAnswerFile,
} from "../launcher/claude";
import type { LinkEnv } from "./row";
import {
  hyperlinksIn,
  nudgeSegments,
  rowSegments,
  unseenAskSegments,
} from "./row";
import { KEPT_RUNNING, RUNNING_EVERY_MS, runningTail } from "./running";
import type { ShellEnd, ShellLive, ShellMark, ShellPrinted } from "./shell";
import {
  NOTHING_PRINTED,
  SHELL_ENDED_LINE,
  SHELL_LINE_MS,
  SHELL_LIVE_START,
  keepPrinted,
  shellArgv,
  shellEnd,
  shellGoesOnLine,
  shellLine,
  shellLiveEnd,
  shellLiveParts,
  shellMark,
  shellRunning,
  shellShownAgain,
} from "./shell";
import type { Segment } from "./text";
import { agoText, cutAtWord, oneLine, sizeText } from "./text";
import type { WokenStatus } from "./wakes";
import {
  IDLE_MS,
  WAITING_MS,
  cutMailLine,
  cutOffIds,
  leftThere,
  handOverLine,
  handOverToast,
  handedIds,
  isHandOver,
  isWakePrompt,
  nextStep,
  noticeToast,
  wakePrompt,
  wakeToast,
  withCursor,
  wokenOf,
} from "./wakes";
import { trailWhy, heldSaid, keptTrail, trailFile, trailLine } from "./trail";
import type { Held, LostAsk, StateEnv } from "./wire";
import {
  DOWN_MS,
  UPDATING_GRACE_MS,
  UPDATING_LINE,
  COMPUTER_ID_SCRIPT,
  asksDir,
  backoff,
  computerFile,
  computerIdOf,
  folderOf,
  hereFile,
  isStatus,
  isStatusLight,
  lostAsksIn,
  markerFile,
  markerText,
  readHeld,
  remoteOf,
  stateDir,
  updatingFor,
  withLight,
} from "./wire";
// This plugin's version, which `pnpm build:plugins` writes from the manifest:
// each Status says it until devcorner says it back, so devcorner shows which
// windows run a plugin behind the one on disk, and a reload's new copy
// confirms the version it loaded.
import { PLUGIN_VERSION } from "./version";

const status = atom({ plugin: "devcorner", key: "status" } as const, null);
const dismissed = atom({ plugin: "devcorner", key: "dismissed" } as const, []);
const turn = atom({ plugin: "devcorner", key: "turn" } as const, null);
const woke = atom({ plugin: "devcorner", key: "woke" } as const, null);
const cursors = atom({ plugin: "devcorner", key: "cursors" } as const, []);
const updating = atom({ plugin: "devcorner", key: "updating" } as const, null);
const signIn = atom({ plugin: "devcorner", key: "signIn" } as const, null);
const laptop = atom({ plugin: "devcorner", key: "laptop" } as const, null);
const generation = atom(
  { plugin: "devcorner", key: "generation" } as const,
  null,
);
const windowKey = atom(
  { plugin: "devcorner", key: "windowKey" } as const,
  null,
);
const rejoining = atom(
  { plugin: "devcorner", key: "rejoining" } as const,
  null,
);
const arrival = atom({ plugin: "devcorner", key: "arrival" } as const, null);
const openedAt = atom({ plugin: "devcorner", key: "openedAt" } as const, null);
const cameAt = atom({ plugin: "devcorner", key: "cameAt" } as const, null);
const turnShown = atom(
  { plugin: "devcorner", key: "turnShown" } as const,
  null,
);
const owed = atom({ plugin: "devcorner", key: "owed" } as const, null);
const unseenAsk = atom(
  { plugin: "devcorner", key: "unseenAsk" } as const,
  null,
);
const setAside = atom({ plugin: "devcorner", key: "setAside" } as const, {
  times: 0,
  older: 0,
  at: 0,
  during: false,
});
const sentHere = atom({ plugin: "devcorner", key: "sentHere" } as const, []);
const promptsKept = atom(
  { plugin: "devcorner", key: "promptsKept" } as const,
  [],
);
const leavingKept = atom(
  { plugin: "devcorner", key: "leaving" } as const,
  null,
);

/** A key no other window or copy of the plugin has: a UUID where the runtime gives one. */
function randomKey(): string {
  const made = (globalThis as { crypto?: { randomUUID?: () => string } })
    .crypto;
  return (
    made?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}

/**
 * This copy of the plugin: a new one each time the plugin loads in a window,
 * a reload's too. A window chat is bound to the copy that opened or rejoined
 * it, and devcorner counts no other copy's post or held request for it, so
 * a copy a reload left running never keeps the chat online.
 */
const GENERATION = randomKey();

const EVERY_MS = 30_000;
const DEFAULT_URL = "https://devcorner.devcorner.workers.dev";

/** After a held request fails, the poll has the conversation to itself this long. */
export const WAIT_RETRY_MS = 5 * 60_000;
/**
 * How long the held request asks devcorner to hold it. Claude Code's
 * $.http.fetch gives up on an answer not complete within 30 s (measured:
 * aborted at 30,002 ms on 2.1.330), so the hold stays under it with 5 s to
 * spare. devcorner's own longer limit (`WAIT_MS`, 50 s) is one no plugin's
 * fetch can wait out: a longer hold would be cut by the client every time.
 */
export const HOLD_MS = 25_000;
/** A held request answered sooner than this is "quick": the server is not holding it. */
export const QUICK_MS = 2_000;
/** This many quick answers in a row, and the poll takes over. */
export const QUICK_MAX = 3;

/**
 * After a wake is submitted, the conversation waits this long for the turn it
 * starts before it may wake again (dc-t204): that turn's prompt hook hands
 * over every message waiting then, so a second wake before it would find
 * nothing. A turn's start ends the wait at once.
 */
export const WAKE_SETTLE_MS = 2 * 60_000;

/** The hooks' folder's variables, as this Claude Code has them. */
async function stateEnvOf($: Engine): Promise<StateEnv> {
  return {
    state: await $.env.get("DEVCORNER_HOOK_STATE"),
    cache: await $.env.get("XDG_CACHE_HOME"),
    home: await $.env.get("HOME"),
  };
}

/** How many folders a remote that is a folder is followed through to the remote its repo came from. */
const FOLDER_HOPS = 3;

/** The variables `hyperlinksIn` reads, from Claude Code's environment, each named as written so `claude plugin validate` lists it. */
async function linkEnv($: Engine): Promise<LinkEnv> {
  const read = {
    FORCE_HYPERLINK: $.env.get("FORCE_HYPERLINK"),
    NETLIFY: $.env.get("NETLIFY"),
    FORCE_COLOR: $.env.get("FORCE_COLOR"),
    TERM: $.env.get("TERM"),
    COLORTERM: $.env.get("COLORTERM"),
    CI: $.env.get("CI"),
    CI_NAME: $.env.get("CI_NAME"),
    TRAVIS: $.env.get("TRAVIS"),
    CIRCLECI: $.env.get("CIRCLECI"),
    APPVEYOR: $.env.get("APPVEYOR"),
    GITLAB_CI: $.env.get("GITLAB_CI"),
    GITHUB_ACTIONS: $.env.get("GITHUB_ACTIONS"),
    BUILDKITE: $.env.get("BUILDKITE"),
    TEAMCITY_VERSION: $.env.get("TEAMCITY_VERSION"),
    TERM_PROGRAM: $.env.get("TERM_PROGRAM"),
    TERM_PROGRAM_VERSION: $.env.get("TERM_PROGRAM_VERSION"),
    VTE_VERSION: $.env.get("VTE_VERSION"),
    WT_SESSION: $.env.get("WT_SESSION"),
    TMUX: $.env.get("TMUX"),
    TERMINAL_EMULATOR: $.env.get("TERMINAL_EMULATOR"),
    LC_TERMINAL: $.env.get("LC_TERMINAL"),
  };
  return Object.fromEntries(
    await Promise.all(
      Object.entries(read).map(async ([name, value]) => [name, await value]),
    ),
  );
}

/** Whether the terminal draws links, once read (dc-t577). */
type LinksRead = { read?: Promise<boolean> };

/**
 * Whether the terminal draws links, by Claude Code's rule, read once into
 * `kept`. A read that failed is not kept, so the next draw reads again;
 * till then, links, as the row drew before.
 */
function terminalLinks($: Engine, kept: LinksRead): Promise<boolean> {
  const read = (kept.read ??= linkEnv($).then(hyperlinksIn));
  return read.catch(() => {
    if (kept.read === read) delete kept.read;
    return true;
  });
}

/**
 * /dc mute, /dc quiet, /dc unmute and /dc mutes: turns a sender down for
 * this conversation and its session, the person's own word, posted as the
 * hook route's Mute with the machine's token; lifts it ("all" every one);
 * or says what is on. The row reads the status again to show it.
 */
async function muteHere(
  $: Engine,
  change: "mute" | "quiet" | "unmute" | "mutes",
  words: string,
): Promise<string> {
  const event = muteEvent(change, words);
  if (typeof event === "string") return event;
  const posted = await postAsYou($, event, {
    command: `/dc ${change}`,
    nothing: "nothing was changed",
  });
  if (typeof posted === "string") return posted;
  if (posted.status === 200 && change !== "mutes") {
    await refresh($, true).catch(() => undefined);
  }
  return mutedText(posted.status, posted.body);
}

/**
 * /dc setup (dc-t533): in a repo devcorner does not know, `nudgePrompt` goes
 * as the person's own words once the command has answered, as the row's
 * offer says. devcorner has no page that puts a repo in a workspace, so the
 * person's agent does it with its devcorner tools, asking them first.
 */
async function setUpHere($: Engine): Promise<string> {
  const got = await refresh($, true);
  if ((await read($, updating)) !== null) {
    return got?.problem ?? UPDATING_LINE;
  }
  const s = got?.status ?? (await read($, status));
  if (!s) return got?.problem ?? NO_STATUS_LINE;
  if (s.known) return setupStepsHere($, s.repo, false);
  askDevcorner($, nudgePrompt(s));
  return `Asking Claude to set ${s.repo} up in devcorner.`;
}

/**
 * /dc setup in a repo devcorner knows, and /dc setup check: the person's
 * setup steps as devcorner checks them, about this repo's project (the hook
 * route's Setup), the same steps the project chat's checklist and Getting
 * started show; with `check`, the steps' check run, sent as the person's own
 * word.
 */
async function setupStepsHere(
  $: Engine,
  repo: string | null,
  check: boolean,
): Promise<string> {
  const posted = await postAsYou(
    $,
    setupEvent(repo, check),
    check
      ? { command: "/dc setup check", nothing: "no check run was sent" }
      : { command: "/dc setup", nothing: "the setup steps could not be read" },
  );
  return typeof posted === "string"
    ? posted
    : setupStepsText(posted.status, posted.body, check);
}

/**
 * What /dc setup says, from devcorner's answer to Setup: the steps in lines,
 * or the check run sent; devcorner's own words when it refused; and, from a
 * devcorner that does not take Setup yet, where the steps are instead.
 */
export function setupStepsText(
  status: number,
  body: unknown,
  check: boolean,
): string {
  const answer = (body ?? {}) as {
    ok?: unknown;
    text?: unknown;
    run?: unknown;
    error?: unknown;
  };
  if (status === 200 && answer.ok === true && typeof answer.text === "string")
    return check && typeof answer.run === "string"
      ? `Check run ${answer.run} sent. ${answer.text} /dc setup says when it is done.`
      : answer.text;
  if (typeof answer.error === "string" && answer.error) return answer.error;
  return "This devcorner does not list setup steps here yet: Getting started on its page has them.";
}

/**
 * /dc hide (dc-t533): the row offers nothing more for a repo devcorner does
 * not know, remembered for the repo in the plugin's store; /dc setup still
 * sets it up.
 */
async function hideNudge($: Engine): Promise<string> {
  const s = await read($, status);
  if (!s) return NO_STATUS_LINE;
  if (s.repo === null)
    return `${s.unread === undefined ? "This folder is in no repo" : "git cannot read this folder's repo"}: there is nothing to hide.`;
  if (s.known)
    return `devcorner knows ${s.repo} already: there is nothing to hide.`;
  const list = [...new Set([...(await read($, dismissed)), s.repo])];
  await $.store.set("dismissed", list);
  await update($, dismissed, () => list);
  $.ui.invalidate("ui.render");
  return `The row no longer offers to set ${s.repo} up; /dc setup still does.`;
}

let lastAt = 0;

/**
 * What one read of devcorner's Status came to. Each read keeps its own, since
 * reads may run at once (the poll, /dc, a turn's refresh) and one must never
 * take another's answer for its own.
 */
type Read = {
  status?: Status;
  /** A light read's answer, which says the session part alone. */
  light?: StatusLight;
  /** Why it found no status, for /dc to say; never the token. */
  problem?: string;
  /** Whether that problem may pass by itself: devcorner unreachable or failing. */
  down: boolean;
  /** How long devcorner, updating, asked to be left alone (ms), or null. */
  retryIn: number | null;
  /**
   * The machine has no token (`none`), or devcorner revoked the one the
   * plugin kept (`revoked`), which is then forgotten (dc-t224).
   */
  signedOut?: "none" | "revoked";
  /** The token devcorner refused, so only that one is forgotten. Kept in memory alone. */
  refused?: string;
};

/** What ends the row's "updating" if devcorner is not asked again in time. */
let updatingTimer: Timer | undefined;
/** How many answers have been noted, so the latest wins (`noteUpdating`). */
let updatingNote = 0;

/**
 * Keeps what devcorner last said of an update: that it is updating and asked
 * to be left alone `ms`, or not (null). The row says so until devcorner
 * answers again, and at most `UPDATING_GRACE_MS` past the time it named,
 * since a running turn asks nothing until it ends. The row is redrawn when
 * that starts or ends.
 */
async function noteUpdating($: Engine, ms: number | null): Promise<void> {
  // Of two answers noted at once, only the later is kept: the earlier sets
  // no timer once it resumes, and writes nothing whenever a later one has
  // been noted before its write lands (the check is in the write itself,
  // which `update` may run again).
  const note = ++updatingNote;
  const until = ms === null ? null : (await $.clock.now()) + ms;
  if (note !== updatingNote) return;
  updatingTimer?.cancel();
  updatingTimer =
    ms === null
      ? undefined
      : $.clock.after(ms + UPDATING_GRACE_MS, () => {
          updatingTimer = undefined;
          void noteUpdating($, null).catch(() => {});
        });
  let redraw = false;
  await update($, updating, (was) => {
    if (note !== updatingNote) {
      redraw = false;
      return was;
    }
    redraw = (was === null) !== (until === null);
    return until;
  });
  if (redraw) $.ui.invalidate("ui.render");
}

/** The repo last read from git, by folder: asked every 15 s, it rarely changes. */
let lastRepo: { cwd: string; repo: string } | undefined;

/** Git runs and cannot read the repo a folder is in; its message is git's own first line. */
class GitUnread extends Error {}

/**
 * Whether a folder is in a repo git cannot read, as one git holds unsafe
 * (safe.directory), one with a broken config or HEAD, or a worktree whose
 * repo is gone: a `.git` is in the folder or above it, and git reads none.
 * Told by the `.git`, not by git's words, which it translates and which are
 * the same for a repo with no HEAD as for no repo at all. The hook script's
 * `unread` is the same rule.
 */
async function gitUnread($: Engine, cwd: string): Promise<boolean> {
  let at = cwd.replace(/[\\/]+$/, "");
  while (!(await $.fs.exists(`${at}/.git`))) {
    if (!/[\\/]/.test(at)) return false;
    at = at.replace(/[\\/][^\\/]*$/, "");
  }
  const git = await $.process.run(["git", "rev-parse", "--git-dir"], {
    cwd,
    timeoutMs: 5000,
  });
  return git.exitCode !== 0;
}

/**
 * The remote of origin in a folder, followed through a remote that is a
 * folder to the remote that folder's repo came from (`folderOf`), up to
 * FOLDER_HOPS folders on. Undefined when no remote on a host is reached.
 * Throws when git could not say, which is not to have none: `GitUnread` where
 * it could not read the folder's repo, and as it failed where it could not be
 * run or ran out of time.
 */
async function repoIn($: Engine, cwd: string): Promise<string | undefined> {
  if (!directed && lastRepo?.cwd === cwd) return lastRepo.repo;
  let at: string[] = [];
  let repo: string | undefined;
  for (let hop = 0; hop <= FOLDER_HOPS; hop++) {
    const git = await $.process.run(
      ["git", ...at, "remote", "get-url", "origin"],
      { cwd, timeoutMs: 5000 },
    );
    if (git.exitCode !== 0) {
      if (hop === 0 && (await gitUnread($, cwd)))
        throw new GitUnread(
          git.stderr.trim().split("\n")[0] || `git ended with ${git.exitCode}`,
        );
      break;
    }
    // A relative folder names no repo either, and is not followed (`folderOf`).
    if (/^\.{1,2}[\\/]/.test(git.stdout.trim())) break;
    const folder = folderOf(git.stdout);
    if (folder === undefined) {
      repo = remoteOf(git.stdout);
      break;
    }
    at = ["-C", folder];
  }
  lastRepo = repo ? { cwd, repo } : undefined;
  return repo;
}

/**
 * The branch git is on in a folder, as `git branch --show-current` prints
 * it; null on a detached head, where it prints none; undefined when git
 * cannot say. Read at each Status, since it is what changes.
 */
async function branchIn(
  $: Engine,
  cwd: string,
): Promise<string | null | undefined> {
  const git = await $.process.run(["git", "branch", "--show-current"], {
    cwd,
    timeoutMs: 5000,
  });
  if (git.exitCode !== 0) return undefined;
  const branch = git.stdout.trim();
  if (branch === "") return null;
  return /\s/.test(branch) ? undefined : branch;
}

/**
 * Where a window chat's window leaves its folder in git, sent with its
 * opening and with each turn's end, never as it leaves, since a closed lid
 * sends nothing: the commit it is on, by its short id and subject, and its
 * files not committed, how many and the first `MAX_GIT_PATHS` of them.
 */
interface WindowGit {
  head: string;
  subject: string | null;
  uncommitted: number;
  paths: string[];
}

/** The most uncommitted files' paths a window's git state names; devcorner keeps no more. */
const MAX_GIT_PATHS = 20;

/** The exit code git ends with when it refuses a folder: no repo there, or no commit yet. */
const GIT_REFUSED = 128;

/**
 * Where git stands in a folder (`WindowGit`), read with two quick calls that
 * take none of git's optional locks, so they never clash with a git command
 * running beside them: null for a folder that is no repo or has no commit,
 * undefined when git could not say now (it timed out or failed otherwise),
 * which says nothing, so devcorner keeps what it was told before.
 */
async function gitIn(
  $: Engine,
  cwd: string,
): Promise<WindowGit | null | undefined> {
  const git = (args: string[]) =>
    $.process.run(["git", "--no-optional-locks", ...args], {
      cwd,
      timeoutMs: 5000,
    });
  const [log, status] = await Promise.all([
    git(["log", "-1", "--format=%h%x00%s"]),
    git(["status", "--porcelain"]),
  ]);
  if (log.exitCode === GIT_REFUSED) return null;
  if (log.exitCode !== 0 || status.exitCode !== 0) return undefined;
  const [head = "", subject = ""] = log.stdout.trim().split("\0");
  if (!/^[0-9a-f]{4,40}$/i.test(head)) return undefined;
  // Each line is two status letters, a space and the path.
  const files = status.stdout.split("\n").filter((line) => line.trim() !== "");
  return {
    head,
    subject: subject.trim() || null,
    uncommitted: files.length,
    paths: files.slice(0, MAX_GIT_PATHS).map((line) => line.slice(3).trim()),
  };
}

/**
 * Where this window works now, as a window chat's opening, its rejoin and
 * each turn's end say it: its folder, the branch git is on there
 * (`branchIn`) and where it stands (`gitIn`). A turn's end says the folder
 * and branch too, since Claude Code may move a session into a worktree of
 * its own (`.claude/worktrees/<name>`) after the chat opened, and the page
 * pairs them with the commit. The branch is null on a detached head, which
 * a turn's end tells devcorner as no branch; whatever it cannot say now is
 * left out, which keeps what devcorner was told before.
 */
async function windowWhere($: Engine): Promise<{
  folder?: string;
  branch?: string | null;
  git?: WindowGit | null;
}> {
  const cwd = await $.session.cwd().catch(() => undefined);
  if (!cwd) return {};
  const [branch, git] = await Promise.all([
    branchIn($, cwd).catch(() => undefined),
    gitIn($, cwd).catch(() => undefined),
  ]);
  return {
    folder: cwd,
    ...(branch === undefined ? {} : { branch }),
    ...(git === undefined ? {} : { git }),
  };
}

/** One of this window's own commands as a window chat's page is told it: its name, its line and where it comes from, nothing else. */
interface WindowCommand {
  name: string;
  description: string;
  source: CommandInfo["source"];
}

/**
 * This window's own commands, as a window chat's `/` list offers them: its
 * skills, plugin commands and MCP prompts (`$.command.list()`), never
 * Claude Code's built-ins, which devcorner offers from its own list
 * (`PAGE_BUILTINS`); undefined when they cannot be read now, which a post
 * leaves out, so devcorner keeps those it took before.
 */
async function windowCommands($: Engine): Promise<WindowCommand[] | undefined> {
  const listed = await $.command.list().catch(() => undefined);
  return listed
    ?.filter((one) => one.source !== "builtin")
    .map(({ name, description, source }) => ({ name, description, source }));
}

/**
 * The branch devcorner last took for a conversation's folder (dc-t334): a
 * Status says the branch only when git has moved since, so a branch that
 * stays costs devcorner nothing. Kept for the conversation and folder it
 * was read in.
 */
let branchTaken: { key: string; branch: string } | undefined;

/**
 * Whether a Status that says the branch is out now. Reads overlap (a forced
 * refresh beside the poll), and devcorner may take two in either order, so
 * only one at a time says a branch: else an older read's branch could land
 * last while a newer one's answer is kept as taken, and the session stay on
 * a branch git has left.
 */
let branchSaying = false;

/** What the module has learnt of what waits, in the order it learnt it: each read and wake takes the next. */
let learnt = 0;
/** The latest read whose answer the row holds. */
let shown = 0;
/** The latest of them the marker holds. */
let marked = 0;
/** The marker's writes, one after another, so they land in the order made. */
let marking: Promise<void> = Promise.resolve();

/**
 * Tells the prompt hooks whether messages wait (`markerText`): a count, or
 * null when the module cannot tell, as learnt by `seq` (a read's or a wake's
 * turn in `learnt`). The module is the marker's only writer, and what it
 * learnt later always wins: a read that began before another and ended after
 * it writes nothing. Where no marker is kept (`keepsMarker`) nothing is
 * written, and one left from when it was is marked unknown, so the hooks ask
 * as before. Silent on any failure: the hooks then go by an older marker, or
 * ask as before with none.
 */
function markWaiting(
  $: Engine,
  pending: number | null,
  seq: number,
): Promise<void> {
  if (seq < marked) return marking;
  marking = marking.then(async () => {
    try {
      if (seq < marked) return;
      marked = seq;
      const file = await markerOf($);
      if (!file) return;
      const at = await $.clock.now();
      if (await draws($)) await $.fs.write(file, markerText(pending, at));
      else if (await $.fs.exists(file)) {
        await $.fs.write(file, markerText(null, at));
      }
    } catch {
      /* stay silent */
    }
  });
  return marking;
}

/**
 * Whether something draws the session. Only then is a marker kept: a plain -p
 * run draws nowhere, and there the hooks ask as before, since with no next
 * prompt and no wake a message its Stop hook skipped on a marker would never
 * reach the run.
 */
async function draws($: Engine): Promise<boolean> {
  return (await $.session.surfaces()).length > 0;
}

/** Whether the conversation keeps a marker: a file to name it, and something that draws it. */
async function keepsMarker($: Engine): Promise<boolean> {
  return (await markerOf($)) !== undefined && (await draws($));
}

/** Tells the hook script, about to run on a prompt of `conversation`, that this module runs there (`hereFile`). */
async function sayHere($: Engine, conversation: string): Promise<void> {
  try {
    const file = hereFile(conversation, await stateEnvOf($));
    if (file) await $.fs.write(file, "");
  } catch (error) {
    $.ui.log(
      `devcorner could not say its plugin runs here: ${errorText(error)}`,
      { to: "debug" },
    );
  }
}

/** The marker last worked out, for the conversation it is for. */
let marker: { id: string; file: string | undefined } | undefined;

/**
 * Where the conversation's marker goes (`markerFile`), or undefined where no
 * file can name it. Worked out once for each conversation: its variables do
 * not change.
 */
async function markerOf($: Engine): Promise<string | undefined> {
  const id = await $.session.id();
  if (marker?.id !== id) {
    marker = {
      id,
      file: markerFile(id, await stateEnvOf($)),
    };
  }
  return marker.file;
}

/** How many messages wait for the hooks, as a Status says it; null when it cannot say. */
export function pendingOf(s: WokenStatus | undefined): number | null {
  if (!s) return null;
  // A conversation that works as no session is handed its own mail alone
  // (dc-t312); an older devcorner hands it nothing.
  const woken = wokenOf(s);
  if (!woken) return 0;
  return typeof woken.pending === "number" ? woken.pending : null;
}

// Signing in (dc-t224). A machine signs in from Claude Code itself, as `gh
// auth login` does: /dc login (or an agent's connect_plugin) asks devcorner
// for a code, the row says where to open and what to enter, the person
// approves it on devcorner's /device page, and the module, asking at the
// interval devcorner gave, is handed a hook token made for this machine. It
// keeps the token in its own store ($.store), never in settings.json, and
// never shows it. DEVCORNER_TOKEN in the environment still wins, for people
// who set it themselves.
//
// The command hooks (hooks/devcorner.sh) send the token too, and cannot read
// $.store, so the module hands it to them as one owner-only file in their own
// folder (`tokenFile`), the folder the markers are in, written with umask 077
// and removed at sign-out; the store stays the one source, and the file is
// written again from it at each session's start.

/** What a hook token looks like; anything else in the store is no token. */
const hookTokenShape = /^dch_[A-Za-z0-9_-]{43}$/;

/** RFC 8628's grant type, which a poll names. */
const DEVICE_GRANT_TYPE = "urn:ietf:params:oauth:grant-type:device_code";

/** The address of the devcorner the plugin talks to: DEVCORNER_URL, else the default. */
async function baseOf($: Engine): Promise<string> {
  return ((await $.env.get("DEVCORNER_URL")) ?? DEFAULT_URL).replace(
    /\/+$/,
    "",
  );
}

/**
 * The token the plugin sends, and where it came from: the environment wins
 * over the store, and the store over the sign-in the devcorner program kept
 * (`programToken`), which the plugin uses when it has none of its own.
 */
type Token = { token: string; from: "env" | "store" | "program" };

// A local launch pins this window to one workspace and checkout. The server
// verifies the header against the machine grant and conversation on each hook.
let directed: {
  header: string;
  root: string;
  wakes: boolean;
  notice?: string;
} | null = null;

function hookHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    "content-type": "application/json",
    ...(directed && { "X-Devcorner-Launch": directed.header }),
  };
}

/**
 * Whether a directed session sends from `cwd`: its launch's root or a folder
 * beneath it, as a worktree Claude Code makes for the session
 * (`.claude/worktrees/<name>`) is, as the command hooks judge it
 * (hooks/devcorner.sh).
 */
const sendsFrom = (cwd: string, root: string) =>
  cwd === root || cwd.startsWith(`${root}/`);

async function tokenOf($: Engine): Promise<Token | null> {
  if (
    directed &&
    (!directed.root ||
      !/^[A-Za-z0-9_-]+$/.test(directed.header) ||
      !sendsFrom(await $.session.cwd(), directed.root))
  )
    return null;
  const set = await $.env.get("DEVCORNER_TOKEN");
  if (set) return { token: set, from: "env" };
  const base = await baseOf($);
  // --plugin-dir has its own store. Use exactly the command hooks' grant
  // for a directed launch, even when the inline store holds an older one.
  const kept = directed ? await handedToken($, base) : await keptToken($, base);
  if (kept) return { token: kept, from: "store" };
  // A token another copy's store handed the hooks is that copy's: the hooks
  // send it before the devcorner program's (hooks/devcorner.sh), so this
  // module never speaks as the program's beside it, which would make one
  // window two sign-ins; it holds none, as any copy whose store is empty.
  if (!directed && (await handedToken($, base))) return null;
  const program = await programToken($, base);
  return program ? { token: program, from: "program" } : null;
}

/**
 * The hook token `devcorner login` kept for the devcorner at `base`
 * (`~/.devcorner/token`, the devcorner program's `launcherTokenFile`), by the
 * rule its `signingToken` reads a kept file by: the token on the first line,
 * sent only to the devcorner the second names, and only of a hook token's
 * shape. So a laptop signed in once, by `devcorner login` or `devcorner
 * setup`, is one sign-in for its service and its windows alike. Null when
 * none is kept for `base`.
 */
async function programToken($: Engine, base: string): Promise<string | null> {
  const home = await $.env.get("HOME");
  if (!home) return null;
  const file = `${home}/.devcorner/token`;
  const [token, forBase] = await handedIn($, file);
  return forBase === base && hookTokenShape.test(token) ? token : null;
}

/** This computer's id as each file was read, once a copy of the plugin. */
const computerIds = new Map<string, Promise<string | null>>();

/**
 * This computer's id (`computerFile`, ~/.devcorner/computer), which the
 * window's holds say beside the devcorner service's, so devcorner knows the
 * laptop as one machine however each signed in. Null where none can be
 * kept, and the holds then say none, as before.
 */
async function computerOn($: Engine): Promise<string | null> {
  const file = computerFile(await $.env.get("HOME"));
  if (!file) return null;
  let found = computerIds.get(file);
  if (found === undefined) {
    found = $.process
      .run(["sh", "-c", COMPUTER_ID_SCRIPT, "sh", file], { timeoutMs: 5000 })
      .then((done) => (done.exitCode === 0 ? computerIdOf(done.stdout) : null))
      .catch(() => null);
    computerIds.set(file, found);
  }
  return found;
}

/**
 * The store's key for the token a devcorner gave this machine. Each
 * devcorner's is its own, so a token is only ever sent to the devcorner that
 * made it, and a refusal from another never forgets it.
 */
export const tokenKey = (base: string) => `token:${base}`;

/** The token the store keeps for the devcorner at `base`, or null. */
async function keptToken($: Engine, base: string): Promise<string | null> {
  const kept = await $.store.get(tokenKey(base));
  return typeof kept === "string" && hookTokenShape.test(kept) ? kept : null;
}

/**
 * Where the module hands the command hooks the token it keeps: in their own
 * folder, named from the same variables as the markers (`markerFile`, and
 * `token_file` in hooks/devcorner.sh). Undefined with no home to keep it in.
 */
export function tokenFile(env: StateEnv): string | undefined {
  const base = stateDir(env);
  return base ? `${base}/token` : undefined;
}

async function tokenFileOf($: Engine): Promise<string | undefined> {
  return tokenFile(await stateEnvOf($));
}

/**
 * Where the plugin's headers helper (hooks/mcp-headers.sh) keeps the
 * machine's MCP credential for every window, beside the hooks' token file.
 * Claude Code turns its own sign-in off for a server once its helper gives a
 * credential devcorner refuses, so it goes whenever the module forgets a
 * token (`forgetToken`). Undefined with no home to keep it in.
 */
export function credentialFile(env: StateEnv): string | undefined {
  const base = stateDir(env);
  return base ? `${base}/mcp-credential` : undefined;
}

/**
 * Where the module hands the headers helper (hooks/mcp-headers.sh) a hook
 * token from DEVCORNER_TOKEN, which Claude Code strips from a plugin's
 * helper as it does any variable named like a secret: in the hooks' folder,
 * owner-only, as `handedText`. The helper reads it first, as the hooks and
 * `tokenOf` let the variable win, so a window's tools and its hooks act as
 * one grant, and a laptop signed in through that variable alone connects
 * its windows' tools on its own sign-in too. The command hooks never read
 * it: they have the variable. Undefined with no home to keep it in.
 */
export function envTokenFile(env: StateEnv): string | undefined {
  const base = stateDir(env);
  return base ? `${base}/env-token` : undefined;
}

/**
 * At a session's start, makes the headers helper's copy of DEVCORNER_TOKEN
 * (`envTokenFile`) what this window's environment says: written for this
 * devcorner when the variable holds a hook token and the file does not hold
 * it already, and removed when the variable is unset or holds no hook token,
 * so a token taken out of the shell is no longer used for devcorner's tools
 * from the next window's start. A machine whose windows start with and
 * without the variable follows the newest start; the helper also removes the
 * file once devcorner says its token is no longer good (401).
 */
async function syncEnvHandOver($: Engine): Promise<void> {
  const file = envTokenFile(await stateEnvOf($));
  if (!file) return;
  const set = await $.env.get("DEVCORNER_TOKEN");
  const there = (await $.fs.exists(file))
    ? String(await $.fs.read(file))
    : null;
  if (!set || !hookTokenShape.test(set)) {
    if (there !== null)
      await $.process.run(["rm", "-f", file], { timeoutMs: 5000 });
    return;
  }
  const text = handedText(set, await baseOf($));
  if (there !== text) await writePrivate($, file, text);
}

/**
 * Writes the token for the command hooks, readable by its owner alone: the
 * shell makes the folder and the file under umask 077, and the token reaches
 * it on standard input, never in an argument.
 */
async function handOver($: Engine, token: string, base: string): Promise<void> {
  const file = await tokenFileOf($);
  if (file) await writePrivate($, file, handedText(token, base));
}

/**
 * Writes a file its owner alone may read: the shell makes the folder and the
 * file under umask 077, and the text reaches it on standard input, never in
 * an argument.
 */
async function writePrivate(
  $: Engine,
  file: string,
  text: string,
): Promise<void> {
  await $.process.run(
    [
      "sh",
      "-c",
      'umask 077 && mkdir -p "${1%/*}" && cat >"$1.new" && mv -f "$1.new" "$1"',
      "sh",
      file,
    ],
    { stdin: text, timeoutMs: 5000 },
  );
}

/**
 * What the hooks' file holds: the token, then the devcorner it is for, which
 * the hook script checks against its own DEVCORNER_URL before it sends it.
 */
export const handedText = (token: string, base: string) =>
  `${token}\n${base}\n`;

/**
 * Takes `token` for the devcorner at `base` back from the command hooks. The
 * file is shared by every plugin store of the machine, so it goes only while
 * it holds that token: one another store wrote since, or another devcorner's
 * conversation handed them, is its own, and stays.
 */
async function takeBack($: Engine, base: string, token: string): Promise<void> {
  const file = await tokenFileOf($);
  if (!file) return;
  const [held, forBase] = await handedIn($, file);
  if (held !== token || forBase !== base) return;
  await $.process.run(["rm", "-f", file], { timeoutMs: 5000 });
}

/**
 * Removes the MCP credential the headers helper keeps (`credentialFile`):
 * made for a token devcorner refused, it may have ended with it, so the
 * helper asks devcorner again, or gives Claude Code nothing and leaves it its
 * own sign-in. Removed at every forget, a newer token's too: that costs one
 * ask.
 */
async function dropCredential($: Engine): Promise<void> {
  const file = credentialFile(await stateEnvOf($));
  if (file) await $.process.run(["rm", "-f", file], { timeoutMs: 5000 });
}

/** The hooks' file's token and the devcorner it is for, both empty with no file. */
async function handedIn(
  $: Engine,
  file: string,
): Promise<[token: string, base: string]> {
  if (!(await $.fs.exists(file).catch(() => false))) return ["", ""];
  const [token = "", base = ""] = String(
    await $.fs.read(file).catch(() => ""),
  ).split("\n");
  return [token, base];
}

/** Keeps a token devcorner gave this machine: in the store, and handed to the hooks. */
async function keepToken($: Engine, token: string): Promise<void> {
  const base = await baseOf($);
  await $.store.set(tokenKey(base), token);
  await handOver($, token, base);
  await markOffered($, base);
}

/**
 * Forgets the machine's token for this devcorner: from the store, and from
 * the hooks, with the MCP credential the headers helper kept
 * (`dropCredential`). With `only`, only while the store still holds that token: a
 * refusal of an old token never forgets a newer one another conversation
 * kept meanwhile.
 */
async function forgetToken($: Engine, only?: string): Promise<void> {
  const base = await baseOf($);
  const kept = await keptToken($, base);
  await dropCredential($);
  if (only !== undefined && kept !== only) {
    if (directed) await takeBack($, base, only);
    return;
  }
  await $.store.delete(tokenKey(base));
  if (kept) await takeBack($, base, kept);
}

/**
 * At a session's start the hooks' copy is made what the store says for this
 * devcorner when the store holds a token. A store that holds none is no
 * evidence the file is stale: the file is shared by every conversation of the
 * machine, and a window with a store of its own (an inline plugin) is empty
 * while the installed plugin's store holds the token. So an empty store
 * leaves the file alone; only a sign-out (`forgetToken`) takes it back.
 */
async function syncHandOver($: Engine): Promise<void> {
  const file = await tokenFileOf($);
  if (!file) return;
  const base = await baseOf($);
  const kept = await keptToken($, base);
  if (!kept) return;
  const there = (await $.fs.exists(file))
    ? String(await $.fs.read(file))
    : null;
  if (there !== handedText(kept, base)) await handOver($, kept, base);
}

/**
 * What the plugin says while this machine has no hook token (dc-t576, part
 * 4): at each session's start, in the transcript, and in /dc. `/mcp`'s
 * sign-in gives the agent its tools only; the hooks, the wake and the line
 * above the prompt need the machine's own hook token, and with none the hook
 * script exits without a word, so the window looked connected and heard
 * nothing.
 */
export const DELIVERY_OFF =
  "devcorner: delivery is off in this window: this machine has no hook token, so devcorner's messages, dispatches and wakes never reach this conversation, though the agent's devcorner tools still work. /dc login signs this machine in once you approve its code in your browser, which also connects its Claude Code to devcorner's tools; Claude can approve it for you, but then those tools wait for your Confirm on the machine's row on devcorner's connections page. Or set DEVCORNER_TOKEN to a hook token from that page.";

/**
 * What the plugin says, where it says `DELIVERY_OFF`, when its store holds no
 * token but the hooks' file holds one for this devcorner: another plugin
 * store of the machine handed it over, as the installed plugin does beside a
 * window started with --plugin-dir. The command hooks still send with that
 * token, so only this window's line above the prompt and its wake are off.
 */
export const WINDOW_DELIVERY_OFF =
  "devcorner: delivery is off for this window alone: its plugin holds no token of its own (a window started with --plugin-dir keeps a store of its own), so the line above the prompt and the wake are off here. This machine keeps its hook token, and the hooks still send with it, so devcorner's messages still reach this conversation and every other. /dc login signs this window's plugin in too.";

/**
 * The line that says delivery is off with no token of the plugin's own:
 * `WINDOW_DELIVERY_OFF` while the hooks' file holds a hook token for the
 * devcorner at `base`, else `DELIVERY_OFF`.
 */
async function deliveryOff($: Engine, base: string): Promise<string> {
  return (await handedToken($, base)) ? WINDOW_DELIVERY_OFF : DELIVERY_OFF;
}

async function handedToken($: Engine, base: string): Promise<string | null> {
  const file = await tokenFileOf($);
  const [token, forBase] = file ? await handedIn($, file) : ["", ""];
  return forBase === base && hookTokenShape.test(token) ? token : null;
}

/** What /dc says in a cloud session, which is never signed in (`NO_SIGN_IN.cloud`), so has no hooks' delivery. */
export const CLOUD_DELIVERY =
  "devcorner: this is a cloud session, whose plugin is never signed in, so devcorner's hooks and wake are off here; the agent's devcorner tools reach it through its own connection, and its check() reads its messages.";

/**
 * The store's key that says the devcorner at `base` was offered a sign-in on
 * this machine's first run (dc-t576, part 4): the plugin starts /dc login
 * itself once, and after that only says how.
 */
export const offeredKey = (base: string) => `offered:${base}`;

/**
 * Keeps that this machine needs no sign-in offered for the devcorner at
 * `base` any more: once offered, once signed in (`keepToken`), and once
 * signed out on purpose (`signOut`), so a person who chose to be signed
 * out is never signed in for unasked.
 */
async function markOffered($: Engine, base: string): Promise<void> {
  await $.store.set(offeredKey(base), true);
}

/**
 * At a session's start with no token on a machine that may sign in
 * (`noSignIn`): says delivery is off, and on the machine's first run for this
 * devcorner starts the sign-in itself, as /dc login does, so the person has
 * only to approve the code the line above the prompt shows. Never in a cloud
 * session, nor with DEVCORNER_TOKEN or a kept token, nor where nothing draws
 * the session. Silent on any failure.
 */
async function offerDelivery($: Engine): Promise<void> {
  try {
    if ((await noSignIn($)) !== null) return;
    // A plain -p run draws nowhere, and has no person to approve a code.
    if (!(await draws($))) return;
    const base = await baseOf($);
    $.ui.log(await deliveryOff($, base));
    if ((await $.store.get(offeredKey(base))) !== undefined) return;
    const got = await showCode($);
    // A code devcorner could not give is offered again at the next start.
    if ("problem" in got) return;
    await markOffered($, base);
    $.ui.log(
      `devcorner: this is the plugin's first run on this machine, so it began /dc login for you. ${await codeText($, got)} /dc logout stops it.`,
    );
  } catch {
    /* stay silent */
  }
}

/** "Darwin" as a person says it. */
export function osName(uname: string): string | null {
  const raw = uname.trim();
  if (!raw) return null;
  if (raw === "Darwin") return "macOS";
  if (/^(MINGW|MSYS|CYGWIN)/i.test(raw)) return "Windows";
  return raw;
}

/** What the plugin tells devcorner of this machine: its system and a name to suggest. */
async function machineOf(
  $: Engine,
): Promise<{ os: string | null; name: string | null }> {
  const run = async (argv: string[]) => {
    try {
      const done = await $.process.run(argv, { timeoutMs: 3000 });
      return done.exitCode === 0 ? done.stdout.trim() : "";
    } catch {
      return "";
    }
  };
  const os = osName(await run(["uname", "-s"]));
  // A Mac's own name ("Ann's MacBook Air") reads better than its host name.
  const name =
    (os === "macOS" ? await run(["scutil", "--get", "ComputerName"]) : "") ||
    (await run(["hostname"])).replace(/\.local$/, "");
  return { os, name: name || null };
}

/** How the row says to sign in (dc-t533): commands, since it has nothing to press. */
const SIGN_IN_HOW = " · /dc login, then approve its code in your browser";

/** What the row says while signed out, by why, and how to sign in. */
export function signedOutText(s: SignIn & { step: "out" }): string {
  switch (s.why) {
    case "denied":
      return `devcorner · sign-in was denied on the page${SIGN_IN_HOW}`;
    case "expired":
      return `devcorner · the code expired before it was approved${SIGN_IN_HOW}`;
    case "revoked":
      return `devcorner · this machine was signed out${SIGN_IN_HOW}`;
    case "failed":
      return `devcorner · could not sign in: ${s.detail ?? "devcorner did not answer"}${SIGN_IN_HOW}`;
    default:
      return `devcorner · not signed in${SIGN_IN_HOW}`;
  }
}

/** A page address as the row shows it: no scheme. */
export const shownAddress = (url: string) => url.replace(/^https?:\/\//, "");

/**
 * A code devcorner gave this machine (RFC 8628 §3.2), kept in the store
 * (`codeKey`) so every conversation, and a reload, uses the same one until it
 * runs out. Its secret, `device_code`, never leaves the store and the polls.
 */
type KeptCode = {
  device_code: string;
  /** The public code a person or an agent approves, "KQ4F-9XZT". */
  user_code: string;
  page: string;
  link: string;
  expiresAt: number;
  /** Seconds between polls. */
  interval: number;
};

/** The store's key for the code devcorner at `base` gave. */
export const codeKey = (base: string) => `device:${base}`;

/** A code is asked for again when it has less than this left, so an approval never races its end. */
const CODE_MARGIN_MS = 60_000;

/** The code the store keeps for this devcorner while it has not run out, or null. */
async function keptCode($: Engine, base: string): Promise<KeptCode | null> {
  const v = (await $.store.get(codeKey(base))) as Partial<KeptCode> | undefined;
  if (
    !v ||
    typeof v.device_code !== "string" ||
    typeof v.user_code !== "string" ||
    typeof v.page !== "string" ||
    typeof v.link !== "string" ||
    typeof v.expiresAt !== "number" ||
    typeof v.interval !== "number"
  ) {
    return null;
  }
  return v.expiresAt > (await $.clock.now()) ? (v as KeptCode) : null;
}

/** Forgets the code. */
async function forgetCode($: Engine, base: string): Promise<void> {
  await $.store.delete(codeKey(base));
}

/**
 * The code to sign in with: the kept one while it has a minute left, so
 * every conversation of this machine shows the same, else a new one
 * devcorner gives, kept. What went wrong, for the row and /dc, when there is
 * none. Asked for only when a sign-in begins (/dc login, an agent's
 * connect_plugin), never in the background.
 */
async function codeFor($: Engine): Promise<KeptCode | { problem: string }> {
  const base = await baseOf($);
  const kept = await keptCode($, base);
  const now = await $.clock.now();
  if (kept && kept.expiresAt - now > CODE_MARGIN_MS) return kept;
  try {
    const machine = await machineOf($);
    const res = await $.http.fetch(`${base}/auth/device`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: "Claude Code plugin",
        ...(machine.os ? { os: machine.os } : {}),
        ...(machine.name ? { name: machine.name } : {}),
      }),
    });
    const body = readDeviceCode(res.ok ? res.text : "");
    if (!body) {
      return { problem: `devcorner at ${base} answered HTTP ${res.status}` };
    }
    const code: KeptCode = {
      device_code: body.device_code,
      user_code: body.user_code,
      page: body.verification_uri,
      link: body.verification_uri_complete,
      expiresAt: (await $.clock.now()) + body.expires_in * 1000,
      interval: body.interval,
    };
    await $.store.set(codeKey(base), code);
    return code;
  } catch {
    return { problem: `devcorner at ${base} could not be reached` };
  }
}

/** The sign-in under way, so a newer one, a cancel or a sign-in that landed makes an older poll count for nothing. */
let flow = 0;
/** The next poll. */
let signInTimer: Timer | undefined;
/**
 * Whether the row shows a code now and polls at its interval (/dc login,
 * an agent's connect_plugin). `signIn` in $.state outlives a reload, which forgets the poll; a
 * row left showing a code by a module that no longer polls is taken up
 * again or signed out at the next read (`noteSignedOut`).
 */
let signingIn = false;
/** The code the row shows, which a shown sign-in polls, whatever the store holds now. */
let shownCode: KeptCode | undefined;
/**
 * A poll on its way: one at a time, since devcorner refuses a code polled
 * again once taken, and a second poll in flight would only be refused.
 */
let polling = false;
/**
 * When the shown code was last polled, so the poll an approval asks for at
 * once keeps to the interval: sooner, devcorner answers slow_down.
 */
let polledAt = 0;

async function setSignIn($: Engine, value: SignIn | null): Promise<void> {
  await update($, signIn, () => value);
  $.ui.invalidate("ui.render");
}

/** Ends the asking under way, if any: its poll stops. The code stays kept. */
function endFlow(): void {
  flow++;
  signInTimer?.cancel();
  signInTimer = undefined;
  signingIn = false;
  shownCode = undefined;
  polledAt = 0;
}

/** The row's step while it shows `code`. */
const codeStep = (code: KeptCode): SignIn => ({
  step: "code",
  code: code.user_code,
  page: code.page,
  link: code.link,
  expiresAt: code.expiresAt,
});

/** Whether this is a cloud session: Claude Code sets CLAUDE_CODE_REMOTE there. */
async function inCloud($: Engine): Promise<boolean> {
  return Boolean(await $.env.get("CLAUDE_CODE_REMOTE"));
}

/** Why this machine takes no sign-in (`noSignIn`). */
type NoSignIn = "env" | "in" | "program" | "cloud";

/**
 * Why this machine takes no sign-in, or null when it may: DEVCORNER_TOKEN
 * wins, a kept token is in already, the devcorner program's sign-in
 * (`programToken`) serves the plugin too, and a cloud session is never
 * signed in, since its store ends with the container and would leave a
 * grant for each container on the connections page.
 */
async function noSignIn($: Engine): Promise<NoSignIn | null> {
  const held = await tokenOf($).catch(() => null);
  if (held) return held.from === "store" ? "in" : held.from;
  return (await inCloud($)) ? "cloud" : null;
}

/** What /dc logout and `devcorner logout` each end, said where a window uses the devcorner program's sign-in. */
const PROGRAM_SIGN_IN =
  "This Claude Code uses the sign-in the devcorner program kept (devcorner login), the one its devcorner service runs on, so the plugin has none of its own to end. devcorner logout in a terminal ends it, for the service and every window that uses it.";

/** What /dc login says for each `NoSignIn`. */
const NO_SIGN_IN: Record<NoSignIn, string> = {
  env: "This Claude Code has DEVCORNER_TOKEN in its environment, which wins over a sign-in here. Remove it from your shell or from env in ~/.claude/settings.json first, then /dc login.",
  in: "This machine is signed in to devcorner already. /dc says as whom; /dc logout signs it out.",
  program:
    "This machine is signed in to devcorner through the devcorner program (devcorner login), and the plugin uses that sign-in, so there is nothing to sign in here. /dc says as whom; devcorner logout signs the machine out.",
  cloud:
    "This is a cloud session, whose plugin is never signed in: its store ends with the container. It reaches devcorner through its own connection.",
};

/** What an agent's connect_plugin is told for each `NoSignIn`. */
const AGENT_NO_SIGN_IN: Record<NoSignIn, string> = {
  env: "This machine's devcorner plugin uses DEVCORNER_TOKEN from its environment, so it has nothing to sign in.",
  in: "This machine's devcorner plugin is signed in already; /dc says as whom.",
  program:
    "This machine's devcorner plugin uses the sign-in the devcorner program kept (devcorner login), so it has nothing to sign in; /dc says as whom.",
  cloud:
    "This is a cloud session: its devcorner plugin is never signed in, since its store ends with the container.",
};

/**
 * Shows a code and asks at its interval whether it was approved: the code,
 * or what went wrong, which the row says too.
 */
async function showCode($: Engine): Promise<KeptCode | { problem: string }> {
  endFlow();
  const mine = flow;
  signingIn = true;
  await setSignIn($, { step: "asking" });
  const got = await codeFor($);
  if (mine !== flow) return { problem: "a newer sign-in took over" };
  if ("problem" in got) {
    endFlow();
    await setSignIn($, { step: "out", why: "failed", detail: got.problem });
    return got;
  }
  shownCode = got;
  await setSignIn($, codeStep(got));
  pollIn($, mine, got.interval * 1000);
  return got;
}

/** /dc login: a code shown, and what /dc login says of it. */
async function startSignIn($: Engine): Promise<string> {
  const no = await noSignIn($);
  if (no) return NO_SIGN_IN[no];
  const got = await showCode($);
  if ("problem" in got) return `Could not sign in: ${got.problem}.`;
  return codeText($, got);
}

/** What a sign-in says of the code it shows: where to approve it, and how long it lasts. */
async function codeText($: Engine, got: KeptCode): Promise<string> {
  const minutes = Math.max(
    1,
    Math.round((got.expiresAt - (await $.clock.now())) / 60_000),
  );
  return `Open ${got.link}\nand approve the code ${got.user_code} in your browser: that signs this machine in to devcorner and connects its Claude Code windows to devcorner's tools. Claude can approve the code through its own devcorner connection instead, but a machine an agent approved gets no devcorner tools of its own until you press Confirm on its row on devcorner's connections page. The code lasts ${minutes} more minutes; the row above the prompt says when this machine is signed in.`;
}

/** A code as devcorner reads it: capitals, no spaces or hyphens. */
const sameCode = (code: string) => code.toUpperCase().replace(/[\s-]/g, "");

/**
 * The code an agent's `connect_plugin` sends (the user's decision dc-c381):
 * always this machine's own. The one the row shows, or a new one shown now,
 * so the person sees the code their yes is on. A code the agent names that
 * is not it is refused: one read anywhere else, as from a prompt injection,
 * would sign in whoever asked for it. A refusal is for the agent to read.
 */
async function agentCode(
  $: Engine,
  given: unknown,
): Promise<{ code: KeptCode; flow: number } | { deny: string }> {
  const elsewhere = `Another machine's code is approved in a browser at ${await baseOf($)}/device. Nothing was sent to devcorner.`;
  const no = await noSignIn($);
  if (no) return { deny: `${AGENT_NO_SIGN_IN[no]} ${elsewhere}` };
  const now = await $.clock.now();
  const shown =
    signingIn && shownCode && shownCode.expiresAt > now ? shownCode : null;
  const typed = typeof given === "string" ? given.trim() : "";
  if (typed && (!shown || sameCode(typed) !== sameCode(shown.user_code))) {
    return {
      deny: `${typed} is not the code this machine's devcorner plugin shows, and the plugin sends only its own. Call connect_plugin again without device to sign this machine in. ${elsewhere}`,
    };
  }
  // The code the person named is the one sent; with none named, one about
  // to run out is shown anew, so an approval never races its end.
  const code =
    shown && (typed || shown.expiresAt - now > CODE_MARGIN_MS)
      ? shown
      : await showCode($);
  if ("problem" in code) {
    return {
      deny: `This machine's devcorner plugin could not get a sign-in code: ${code.problem}. Nothing was sent to devcorner.`,
    };
  }
  return { code, flow };
}

/** What devcorner gave for a code (RFC 8628 §3.2), or null for anything else. */
export function readDeviceCode(text: string): {
  device_code: string;
  user_code: string;
  verification_uri: string;
  verification_uri_complete: string;
  expires_in: number;
  interval: number;
} | null {
  try {
    const v = JSON.parse(text) as Record<string, unknown>;
    const page = String(v.verification_uri ?? "");
    const link = String(v.verification_uri_complete ?? "");
    if (
      typeof v.device_code !== "string" ||
      typeof v.user_code !== "string" ||
      !/^https?:\/\//.test(page) ||
      !link.startsWith(page) ||
      typeof v.expires_in !== "number" ||
      v.expires_in <= 0
    ) {
      return null;
    }
    const interval =
      typeof v.interval === "number" && v.interval > 0 ? v.interval : 5;
    return {
      device_code: v.device_code,
      user_code: v.user_code,
      verification_uri: page,
      verification_uri_complete: link,
      expires_in: v.expires_in,
      interval,
    };
  } catch {
    return null;
  }
}

function pollIn($: Engine, mine: number, ms: number): void {
  signInTimer?.cancel();
  signInTimer = $.clock.after(ms, () => void pollSignIn($, mine, ms));
}

/**
 * One poll (RFC 8628 §3.4) of the code the row shows: waiting goes on at
 * the interval, slow_down waits longer, and the token, once given, is kept
 * whatever happened meanwhile, and the row is devcorner's own line again.
 * The code's end says why on the row: denied, run out or refused; and when
 * another conversation of this machine took the token meanwhile, the row is
 * simply signed in. A poll that could not reach devcorner tries again at the
 * interval until the code runs out.
 */
async function pollSignIn($: Engine, mine: number, ms: number): Promise<void> {
  signInTimer = undefined;
  if (mine !== flow || polling) return;
  polling = true;
  try {
    const base = await baseOf($);
    const now = await $.clock.now();
    const code = shownCode && shownCode.expiresAt > now ? shownCode : null;
    if (!code) {
      endFlow();
      await setSignIn($, { step: "out", why: "expired" });
      return;
    }
    const interval = Math.max(ms, code.interval * 1000);
    const again = (wait: number) => {
      if (mine === flow) pollIn($, mine, wait);
    };
    let res: {
      status: number;
      ok: boolean;
      headers: Record<string, string>;
      text: string;
    };
    try {
      polledAt = now;
      res = await $.http.fetch(`${base}/auth/device/token`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          grant_type: DEVICE_GRANT_TYPE,
          device_code: code.device_code,
        }),
      });
    } catch {
      again(interval);
      return;
    }
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(res.text) as Record<string, unknown>;
    } catch {
      /* an answer that is not JSON is waited out like a failure */
    }
    // A token is kept whatever happened meanwhile: devcorner gives it once.
    if (
      res.ok &&
      typeof body.access_token === "string" &&
      hookTokenShape.test(body.access_token)
    ) {
      endFlow();
      await keepToken($, body.access_token);
      await forgetCode($, base);
      await setSignIn($, null);
      const name = typeof body.name === "string" ? body.name : "this machine";
      $.ui.toast(`dc: signed in on ${name}`);
      // The row and the idle asking start as at a session's start.
      void askedStatus($).then((got) => startAsking($, got));
      return;
    }
    if (mine !== flow) return;
    /**
     * The code is over: forgotten, and the row says why, unless another
     * conversation of this machine took its token meanwhile.
     */
    const over = async (said: SignIn & { step: "out" }) => {
      endFlow();
      await forgetCode($, base);
      if (await tokenOf($)) {
        await setSignIn($, null);
        void askedStatus($).then((got) => startAsking($, got));
        return;
      }
      await setSignIn($, said);
    };
    if (res.ok) {
      await over({
        step: "out",
        why: "failed",
        detail: "devcorner gave a token this plugin does not know",
      });
      return;
    }
    switch (body.error) {
      case "authorization_pending":
        again(interval);
        return;
      case "slow_down": {
        const told = Number(body.interval);
        again(
          Number.isFinite(told) && told > 0 ? told * 1000 : interval + 5000,
        );
        return;
      }
      case "access_denied":
        await over({ step: "out", why: "denied" });
        return;
      case "expired_token":
        await over({ step: "out", why: "expired" });
        return;
      case "invalid_grant":
        await over({
          step: "out",
          why: "failed",
          detail:
            "the code was used already, or devcorner no longer knows it; sign in again",
        });
        return;
      default: {
        // Updating after a deploy, limited, or failing: asked again after
        // the wait devcorner named, never sooner than the interval.
        const told = Number(res.headers["retry-after"]);
        const limited =
          res.status === 429 && Number.isFinite(told) && told > 0
            ? told * 1000
            : 0;
        again(Math.max(interval, updatingFor(res) ?? 0, limited));
      }
    }
  } catch {
    /* stay silent: the code runs out and says so at the next poll */
    if (mine === flow) {
      pollIn($, mine, Math.max(ms, (shownCode?.interval ?? 5) * 1000));
    }
  } finally {
    polling = false;
  }
}

/**
 * Signs this machine out (/dc logout): devcorner revokes its token, as the
 * connections page would, and the plugin forgets it. A token from the
 * environment is not the plugin's to forget. With none, it stops a sign-in
 * under way (dc-t533: the row has nothing to press), the code kept for the
 * next sign-in while it lasts.
 */
async function signOut($: Engine): Promise<string> {
  const held = await tokenOf($);
  const base = await baseOf($);
  if (!held) {
    if (await inCloud($)) {
      return "This is a cloud session, whose plugin is never signed in.";
    }
    // Signed out on purpose: no start begins a sign-in by itself (dc-t576).
    await markOffered($, base);
    const at = await read($, signIn);
    const stopped = at?.step === "asking" || at?.step === "code";
    endFlow();
    await setSignIn($, { step: "out" });
    return stopped
      ? "Stopped signing in: this machine is not signed in to devcorner. /dc login signs it in."
      : "This machine is not signed in to devcorner. /dc login signs it in.";
  }
  if (held.from === "env") {
    return `This Claude Code uses DEVCORNER_TOKEN from its environment, which the plugin does not keep. Remove it from your shell or from env in ~/.claude/settings.json, and revoke it on ${base}/settings/connections.`;
  }
  if (held.from === "program") return PROGRAM_SIGN_IN;
  let said =
    "devcorner could not be reached, so revoke this machine on its connections page";
  try {
    const res = await $.http.fetch(`${base}/mcp/hooks/claude-code`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${held.token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(signOutEvent()),
    });
    // Only devcorner's own word counts: an older one, which knows no
    // SignOut, answers 204 and revokes nothing.
    let revoked: unknown;
    try {
      revoked = (JSON.parse(res.text) as { revoked?: unknown }).revoked;
    } catch {
      revoked = undefined;
    }
    said =
      res.ok && revoked === true
        ? "devcorner revoked this machine's token"
        : res.status === 401 || (res.ok && revoked === false)
          ? "devcorner had revoked this machine's token already"
          : `devcorner did not say it revoked it (HTTP ${res.status}), so revoke this machine on ${base}/settings/connections`;
  } catch {
    said = `devcorner could not be reached, so revoke this machine on ${base}/settings/connections`;
  }
  await forgetToken($, held.token);
  await markOffered($, base);
  stopAsking();
  stopFresh();
  stopListening();
  await update($, status, () => null);
  await setSignIn($, { step: "out" });
  // The plugin's own sign-in alone ends: the devcorner program's, where it
  // keeps one, serves these windows from now on.
  return (await programToken($, base))
    ? `Signed out the plugin's own sign-in: ${said}, and the plugin forgot it. This machine's windows now use the devcorner program's sign-in (devcorner login), which devcorner logout ends.`
    : `Signed out: ${said}, and the plugin forgot it. /dc login signs in again.`;
}

/**
 * What a read found of the token: none, or one devcorner revoked, which is
 * forgotten. The row says how to sign in (/dc login, approved in the browser), saying why
 * when it knows, unless a sign-in is under way, which says what it is doing
 * itself. A code the row
 * still shows from before a reload is taken up again while it lasts. No
 * code is asked for here: only a sign-in someone began asks for one. A cloud
 * session offers none (`noSignIn`).
 */
async function noteSignedOut(
  $: Engine,
  why: "none" | "revoked",
  refused?: string,
): Promise<void> {
  if (why === "revoked") {
    await forgetToken($, refused);
    // Another conversation kept a newer token meanwhile: this one is in.
    if (await tokenOf($)) return;
  }
  await update($, status, () => null);
  if (await inCloud($)) return;
  const at = await read($, signIn);
  if ((at?.step === "asking" || at?.step === "code") && signingIn) return;
  if (at?.step === "code") {
    const code = await keptCode($, await baseOf($));
    if (code && code.user_code === at.code) {
      endFlow();
      signingIn = true;
      shownCode = code;
      pollIn($, flow, code.interval * 1000);
      return;
    }
  }
  // A sign-in that ended badly keeps saying why until the next one.
  if (!(why === "none" && at?.step === "out")) {
    await setSignIn(
      $,
      why === "revoked" ? { step: "out", why } : { step: "out" },
    );
  }
}

/** Who the token stands for, as /dc's first line says it; null when devcorner does not say. */
async function whoLine($: Engine, held: Token): Promise<string | null> {
  try {
    const res = await $.http.fetch(`${await baseOf($)}/mcp/hooks/claude-code`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${held.token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(whoEvent()),
    });
    if (!res.ok) return null;
    return whoText(JSON.parse(res.text), held.from);
  } catch {
    return null;
  }
}

/** "signed in: Ann (ann@example.com) on Ann's laptop, with a code from this machine". */
export function whoText(
  who: {
    person?: { name?: string | null; email?: string | null; id?: string };
    connection?: {
      name?: string;
      kind?: string;
      machine?: { client?: string; os?: string | null } | null;
    } | null;
  },
  from: Token["from"],
): string | null {
  const person = who.person?.name ?? who.person?.email ?? who.person?.id;
  if (!person) return null;
  const email =
    who.person?.email && who.person.email !== person
      ? ` (${who.person.email})`
      : "";
  const connection = who.connection;
  const how =
    from === "env"
      ? "with DEVCORNER_TOKEN from the environment"
      : from === "program"
        ? "with the devcorner program's sign-in (devcorner login)"
        : "signed in from this machine with /dc login";
  return connection?.name
    ? `signed in: ${person}${email} on ${connection.name}, ${how}`
    : `signed in: ${person}${email}, ${how}`;
}

/** What /dc send says when it is not given both a target and words (dc-t312). */
export const SEND_USAGE =
  "Usage: /dc send <to> <text>. <to> is a conversation of yours (me-h3), a session of yours in any project (me-s4, acme-s4; /dc sessions lists them), mine (your other live conversations), or a list with commas (me-h3,me-h5). Your words go as yours, typed here, and an idle conversation wakes for them. A paste's id alone as the text (me-p4) sends that paste.";

/**
 * /dc send's words, read (dc-t312): first where to, a target or a list with
 * commas (a space after a comma is taken as part of the list), then the
 * text. Null when either is missing.
 */
function readSend(words: string): { to: string; text: string } | null {
  const found = /^((?:[^\s,]+\s*,\s*)*[^\s,]+)\s+([\s\S]*\S)\s*$/.exec(
    words.trim(),
  );
  return found ? { to: found[1]!.replace(/\s+/g, ""), text: found[2]! } : null;
}

/**
 * What /dc send posts as Send (dc-t312): its target and its words, or, when
 * the words are a paste's id alone (dc-p4), that paste, which devcorner
 * sends as the person's own (part 6).
 */
export function sendBody(read: {
  to: string;
  text: string;
}): { to: string; text: string } | { to: string; paste: string } {
  return PASTE_ID.test(read.text)
    ? { to: read.to, paste: read.text.toLowerCase() }
    : read;
}

/** Where one target stands, as devcorner's Send answers it. */
interface SentTo {
  id?: unknown;
  /** A conversation's name (dc-t312, part 5); absent from an older devcorner. */
  name?: unknown;
  session?: unknown;
  state?: unknown;
  /**
   * False for a conversation your word does not wake now: one devcorner
   * opened for an MCP connection or its chat (dc-t312, part 2), which has no
   * hooks, and, from a devcorner that sends `reach` (dc-t610), a cloud
   * session's or a window gone quiet. Absent for a session, and from an
   * older devcorner.
   */
  wakes?: unknown;
  /**
   * Why it does not wake and when it reads the message instead, in
   * devcorner's words (dc-t610, `wakeWords`), as "no wake: a cloud session,
   * read at its next devcorner call". Absent from an older devcorner.
   */
  reach?: unknown;
}

/** One target's place in /dc send's answer: "dc-h2 (reviewer): queued, no session yet". */
function sentToText(to: SentTo): string {
  const id = `${String(to.id ?? "")}${typeof to.name === "string" && to.name ? ` (${to.name})` : ""}`;
  if (to.wakes === false) {
    return typeof to.reach === "string" && to.reach
      ? `${id}: ${to.reach}`
      : `${id}: read at its next call; it cannot be woken`;
  }
  if (to.state === "queued") return `${id}: queued, no session yet`;
  return typeof to.session === "string" && to.session !== id
    ? `${id}: for ${to.session} at its next hook event`
    : `${id}: at its next hook event`;
}

/**
 * What /dc send answers (dc-t312), from devcorner's answer to Send: what was
 * sent and where each target stands, or why nothing was sent. An older
 * devcorner knows no Send, and answers 204.
 */
function sentText(status: number, body: unknown): string {
  const answer = (body ?? {}) as {
    ok?: unknown;
    messages?: unknown;
    to?: unknown;
    error?: unknown;
  };
  if (status === 200 && answer.ok === true) {
    const messages = Array.isArray(answer.messages)
      ? answer.messages.map(String)
      : [];
    const to = Array.isArray(answer.to) ? (answer.to as SentTo[]) : [];
    // Only a conversation with hooks wakes (dc-t312, part 2).
    const wake =
      to.length > 0 && to.every((t) => t.wakes === false)
        ? ""
        : " An idle conversation wakes for it now; a busy one is handed it at its next hook event.";
    return `Sent ${messages.join(", ") || "it"} to ${to.map(sentToText).join("; ") || "devcorner"}.${wake}`;
  }
  if (status === 204 || status === 404) {
    return "This devcorner does not take /dc send yet, so nothing was sent.";
  }
  if (status === 429) {
    return "devcorner did not send it: that is more sends than a minute allows. Nothing was sent; try again shortly.";
  }
  const why = typeof answer.error === "string" ? answer.error : null;
  return why
    ? `devcorner did not send it: ${why}`
    : `devcorner did not send it (HTTP ${status}), so nothing was sent.`;
}

/**
 * /dc send (dc-t312): the person's own words, typed in this conversation,
 * for others of theirs, posted as the hook route's Send with this machine's
 * token, so devcorner reads them as the person's and an idle conversation
 * they are for wakes. The model sees none of it: the command answers itself.
 */
async function sendAsYou($: Engine, words: string): Promise<string> {
  const read = readSend(words);
  if (!read) return SEND_USAGE;
  const posted = await postAsYou($, sendEvent(sendBody(read)), {
    command: "/dc send",
    nothing: "nothing was sent",
  });
  return typeof posted === "string"
    ? posted
    : sentText(posted.status, posted.body);
}

/** How long devcorner holds the person's ask for its answer (dc-t611, `ASK_HOLD_MS`), as /dc ask says it. */
const ASK_HOLD_HOURS = 24;

/** What /dc ask says when it is not given one target and a task (dc-t611). */
export const ASK_USAGE = `Usage: /dc ask <to> <task>. <to> is one session of yours in any project (me-s4, acme-s4; /dc sessions lists them) or one conversation of yours (me-h3, or its name). Your words go as yours, typed here, and wake it if it is idle; its answer comes back to this window and wakes it, in whatever turn it is sent, within ${ASK_HOLD_HOURS} h. /dc send reaches a list.`;

/** /dc ask's words, read (dc-t611): one target, then the task. Null when either is missing, or the target is a list. */
function readAsk(words: string): { to: string; text: string } | null {
  const found = /^([^\s,]+)\s+([\s\S]*\S)\s*$/.exec(words.trim());
  return found ? { to: found[1]!, text: found[2]! } : null;
}

/**
 * What /dc ask answers (dc-t611), from devcorner's answer to Send: what was
 * asked of whom and where it stands, and that its answer comes back here;
 * or why nothing was asked. A devcorner that does not say `ask` took it as
 * a plain /dc send, whose reply wakes this window only in the turn it woke.
 */
function askedText(status: number, body: unknown): string {
  const answer = (body ?? {}) as {
    ok?: unknown;
    ask?: unknown;
    messages?: unknown;
    to?: unknown;
    error?: unknown;
  };
  if (status === 200 && answer.ok === true) {
    const messages = Array.isArray(answer.messages)
      ? answer.messages.map(String)
      : [];
    const to = Array.isArray(answer.to) ? (answer.to as SentTo[]) : [];
    const where = to.map(sentToText).join("; ") || "devcorner";
    if (answer.ask !== true) {
      return `Sent ${messages.join(", ") || "it"} to ${where}, as a plain /dc send: this devcorner does not take /dc ask yet, so a reply wakes this window only if it comes in the turn your words woke.`;
    }
    const wake =
      to.length > 0 && to.every((t) => t.wakes === false)
        ? ""
        : " An idle one wakes for it now; a busy one is handed it at its next hook event.";
    return `Asked ${messages.join(", ") || "it"} of ${where}.${wake} Its answer comes back to this window and wakes it, within ${ASK_HOLD_HOURS} h.`;
  }
  if (status === 204 || status === 404) {
    return "This devcorner does not take /dc ask yet, so nothing was asked.";
  }
  if (status === 429) {
    return "devcorner did not ask it: that is more sends than a minute allows. Nothing was asked; try again shortly.";
  }
  const why = typeof answer.error === "string" ? answer.error : null;
  return why
    ? `devcorner did not ask it: ${why}`
    : `devcorner did not ask it (HTTP ${status}), so nothing was asked.`;
}

/**
 * /dc ask (dc-t611): the person's own words, typed in this conversation,
 * asking one session or conversation of theirs to do something (test,
 * verify, …) and answer, posted as the hook route's Send with `ask`, so
 * devcorner reads them as the person's, wakes it if it is idle, and wakes
 * this window with its answer when it comes. The model sees none of it: the
 * command answers itself.
 */
async function askAsYou($: Engine, words: string): Promise<string> {
  const read = readAsk(words);
  if (!read) return ASK_USAGE;
  const posted = await postAsYou($, askEvent(read), {
    command: "/dc ask",
    nothing: "nothing was asked",
  });
  return typeof posted === "string"
    ? posted
    : askedText(posted.status, posted.body);
}

/**
 * Posts one of the person's own hook events (Send, Name, dc-t312) for this
 * conversation with this machine's token: devcorner's answer, or what the
 * command says when none came (not signed in, updating, unreachable).
 */
async function postAsYou(
  $: Engine,
  event: Record<string, unknown>,
  words: { command: string; nothing: string },
  conversation?: string | null,
): Promise<{ status: number; body: unknown } | string> {
  const held = await tokenOf($);
  if (!held) {
    return (await inCloud($))
      ? `This is a cloud session, whose plugin is never signed in, so ${words.command} cannot act for you here.`
      : `This machine is not signed in to devcorner, so ${words.nothing}. /dc login signs it in.`;
  }
  try {
    const res = await postEvent($, held.token, event, conversation);
    if (updatingFor(res) !== null) {
      return `${UPDATING_LINE} ${words.nothing.charAt(0).toUpperCase()}${words.nothing.slice(1)}.`;
    }
    let body: unknown = null;
    try {
      body = JSON.parse(res.text);
    } catch {
      body = null;
    }
    return { status: res.status, body };
  } catch {
    return `devcorner could not be reached, so ${words.nothing}.`;
  }
}

/** How many requests devcorner answered since this copy loaded, by which a post with no answer tells a lost connection from its own fault (`postMirror`). */
let answered = 0;

/**
 * Posts a hook event with `token`, as the module's own events (Send, Name,
 * Turn) go, for `conversation`, or for the one the window runs now: a window
 * chat's names the one it is of (`Stay`), which the window may have left as
 * the post goes.
 */
async function postEvent(
  $: Engine,
  token: string,
  event: Record<string, unknown>,
  conversation?: string | null,
  headers: Record<string, string> = {},
) {
  const res = await $.http.fetch(`${await baseOf($)}/mcp/hooks/claude-code`, {
    method: "POST",
    headers: { ...hookHeaders(token), ...headers },
    body: JSON.stringify({
      ...event,
      session_id: conversation ?? (await $.session.id()),
    }),
  });
  answered += 1;
  return res;
}

// What a hook was handed and no turn read goes back to devcorner, as `Unread`,
// so it waits as if never handed, and what it took back may wake the window
// again. Two things are given back. An ask of the hook script's whose answer
// never reached the machine handed nothing, whatever devcorner marked: the
// script notes each (`asksOpen`). And a prompt stopped before the model's
// first word may leave the conversation with what it was handed, and a window
// that dies there comes back idle, with nobody acting on it. Each Status read
// gives them back first (`refresh`), so it counts them; what devcorner did not
// take is said again.

/** The messages a turn left unread that devcorner has not been told of yet, by conversation. */
const unreadOwed = new Map<string, Set<string>>();
/** The tellings, one after another. */
let telling: Promise<boolean> = Promise.resolve(false);
/** Tells again what devcorner has not taken. */
let tellAgain: Timer | undefined;
/** Tellings in a row devcorner did not answer. */
let untold = 0;
/** The asks devcorner took back what they handed of, until they are over. */
const askTaken = new Set<string>();
/** The most messages, and the most asks, one `Unread` names, as devcorner reads them (`MAX_LOST_ASKS` in src/mcp/handler.ts). */
const UNREAD_TOLD = 20;

/** The messages this window's Claude Code was handed in a turn it was killed in and left (`leftUnread`): handed over again, the model is told so (`cutMailLine`). */
const cutMail = new Set<string>();

/** The messages a turn of `conversation` was handed and its model never read, given back before the next Status. */
function owesUnread(conversation: string, messages: readonly string[]): void {
  if (messages.length === 0) return;
  const owed = unreadOwed.get(conversation) ?? new Set();
  for (const id of messages) owed.add(id);
  unreadOwed.set(conversation, owed);
}

/** The asks of this conversation's hooks with no answer (`lostAsksIn`), and the folder they are noted in. */
async function asksOpen(
  $: Engine,
): Promise<{ folder: string; asks: LostAsk[] }> {
  const folder = asksDir(await stateEnvOf($));
  if (folder === undefined) return { folder: "", asks: [] };
  const names = await $.fs.list(folder).then(
    (entries) => entries.map((one) => one.name),
    () => [],
  );
  const asks = lostAsksIn(names, await $.session.id(), await $.clock.now());
  return { folder, asks };
}

/** Whether an ask of this conversation's hooks ended with no answer, and what it handed is not known to be back. */
const asksLost = async ($: Engine): Promise<boolean> =>
  (await asksOpen($)).asks.some((ask) => ask.lost && !askTaken.has(ask.id));

/** Gives devcorner back what no turn read; whether it took any back. Silent, and said again later when it did not answer. */
function giveBack($: Engine): Promise<boolean> {
  telling = telling.then(async () => {
    try {
      return await tellUnread($);
    } catch (error) {
      $.ui.log(
        `devcorner could not be told what no turn read: ${errorText(error)}`,
        { to: "debug" },
      );
      againLater($, backoff(++untold, WAITING_MS));
      return false;
    }
  });
  return telling;
}

/** Gives back in `ms` what devcorner has not taken; an idle window it then waits for asks at once. */
function againLater($: Engine, ms: number): void {
  tellAgain?.cancel();
  tellAgain = $.clock.after(ms, async () => {
    tellAgain = undefined;
    if (await superseded($)) return;
    if (await giveBack($)) void ask($, undefined, true);
  });
}

async function tellUnread($: Engine): Promise<boolean> {
  const here = await $.session.id();
  const { folder, asks } = await asksOpen($);
  // One devcorner took back is told once more as it is over: a hand-over that
  // spans two stores may have reached the second since.
  const due = asks.filter(
    (ask) => ask.lost && (ask.overIn <= 0 || !askTaken.has(ask.id)),
  );
  const waits = asks
    .filter((ask) => !due.includes(ask))
    .map((ask) => (ask.lost ? ask.overIn : WAITING_MS));
  let took = false;
  if (due.length > 0 || unreadOwed.size > 0) {
    const held = await tokenOf($);
    if (!held) return false;
    for (const conversation of new Set([here, ...unreadOwed.keys()])) {
      const owed = unreadOwed.get(conversation);
      const messages = [...(owed ?? [])].slice(0, UNREAD_TOLD);
      const told = conversation === here ? due.slice(0, UNREAD_TOLD) : [];
      if (messages.length === 0 && told.length === 0) continue;
      const res = await postEvent(
        $,
        held.token,
        unreadEvent({ messages, asks: told.map((ask) => ask.id) }),
        conversation,
      );
      // Only devcorner's answer, or its word that it knows no such
      // conversation, settles them.
      if (![200, 204, 400].includes(res.status))
        throw new Error(`HTTP ${res.status}`);
      for (const id of messages) owed?.delete(id);
      if (owed?.size === 0) unreadOwed.delete(conversation);
      const answer = (res.status === 200 ? JSON.parse(res.text) : {}) as {
        back?: unknown;
        asks?: unknown;
      };
      const back = Array.isArray(answer.back) ? answer.back : [];
      if (back.length > 0) {
        took = true;
        await update($, woke, (id) => (back.includes(id) ? null : id));
      }
      const found = Array.isArray(answer.asks) ? answer.asks : [];
      for (const ask of told) {
        if (ask.overIn <= 0) {
          askTaken.delete(ask.id);
          await $.process.run(["rm", "-f", `${folder}/${ask.file}`], {
            timeoutMs: 5000,
          });
        } else if (found.includes(ask.id)) {
          askTaken.add(ask.id);
          waits.push(ask.overIn);
        } else waits.push(WAITING_MS);
      }
      if (told.length < due.length || (owed?.size ?? 0) > 0)
        waits.push(WAITING_MS);
    }
  }
  untold = 0;
  tellAgain?.cancel();
  tellAgain = undefined;
  if (waits.length > 0) againLater($, Math.min(...waits));
  return took;
}

/** The plugin's wake as a turn's `TurnBy`, for the message its prompt was submitted for; null when no wake started it. */
export function wakeBy(
  wakingFor: string | null,
): { by: "wake"; for: string } | null {
  return wakingFor !== null && MESSAGE.test(wakingFor)
    ? { by: "wake", for: wakingFor }
    : null;
}

/**
 * Tells devcorner who started this conversation's turn (dc-t312), the hook
 * route's `Turn`, with this machine's token: a relay its agent sends counts
 * its chain of wakes from it, and a typed turn clears a paused chain, which
 * the row then stops saying. Silent: a machine not signed in, a cloud
 * session or a devcorner that does not answer sends nothing more, and its
 * relays count as from a turn devcorner cannot place; so does a harness's
 * turn told to an older devcorner, which knows no `harness` and refuses it.
 */
async function postTurn($: Engine, turnId: string, by: TurnBy): Promise<void> {
  try {
    const held = await tokenOf($);
    if (!held) return;
    const res = await postEvent($, held.token, turnEvent(turnId, by));
    if (res.status !== 200) return;
    const answer = JSON.parse(res.text) as { cleared?: unknown };
    if (Array.isArray(answer.cleared) && answer.cleared.length > 0) {
      await refresh($, true);
    }
  } catch {
    /* stay silent */
  }
}

/**
 * What /dc name answers (dc-t312, part 5), from devcorner's answer to Name:
 * the conversation's name now, or why it was not named. An older devcorner
 * knows no Name, and answers 204.
 */
function namedText(status: number, body: unknown): string {
  const answer = (body ?? {}) as {
    ok?: unknown;
    conversation?: unknown;
    name?: unknown;
    error?: unknown;
  };
  if (status === 200 && answer.ok === true) {
    const id = String(answer.conversation ?? "This conversation");
    return typeof answer.name === "string" && answer.name
      ? `This conversation, ${id}, is ${answer.name} now: /dc send ${answer.name} and message(to: "${answer.name}") reach it while it is live.`
      : `This conversation, ${id}, has no name now.`;
  }
  if (status === 204 || status === 404) {
    return "This devcorner does not take /dc name yet, so nothing was named.";
  }
  const why = typeof answer.error === "string" ? answer.error : null;
  return why
    ? `devcorner did not name it: ${why}`
    : `devcorner did not name it (HTTP ${status}), so nothing was named.`;
}

/**
 * /dc name (dc-t312, part 5): names this conversation, the person's word,
 * posted as the hook route's Name, so a message's `to` and /dc send reach it
 * by the name while it is live; with no word it clears the name. The row
 * reads the status again to show it.
 */
async function nameHere($: Engine, words: string): Promise<string> {
  const name = words.trim();
  const posted = await postAsYou($, nameEvent(name), {
    command: "/dc name",
    nothing: "nothing was named",
  });
  if (typeof posted === "string") return posted;
  if (posted.status === 200) await refresh($, true).catch(() => undefined);
  return namedText(posted.status, posted.body);
}

/**
 * What /dc machine answers (dc-t590), from devcorner's answer to Machine:
 * the machine's name now, or why it was not renamed, with devcorner's
 * warning of another machine of the person's named the same. `renaming` is
 * whether a name was given. An older devcorner knows no Machine, and
 * answers 204.
 */
export function machineText(
  status: number,
  body: unknown,
  renaming: boolean,
): string {
  const answer = (body ?? {}) as {
    ok?: unknown;
    renamed?: unknown;
    name?: unknown;
    from?: unknown;
    warning?: unknown;
    error?: unknown;
  };
  if (status === 200 && answer.ok === true) {
    const name = typeof answer.name === "string" ? answer.name : null;
    const warning =
      typeof answer.warning === "string" && answer.warning
        ? ` ${answer.warning}`
        : "";
    if (!renaming) {
      return name
        ? `This machine is ${name} to devcorner: the line above the prompt names your windows here by it. /dc machine <name> renames it.`
        : "This machine has no name in devcorner, so the line above the prompt names no machine. /dc machine <name> names it.";
    }
    if (answer.renamed !== true) {
      return name
        ? `This machine is ${name} already. Nothing was renamed.${warning}`
        : "Nothing was renamed: the machine had that name already.";
    }
    const from =
      typeof answer.from === "string" && answer.from
        ? `, renamed from ${answer.from}`
        : "";
    // A name of devcorner's own default names no machine.
    return name
      ? `This machine is ${name} now${from}: the line above the prompt names your windows here by it, and your connections page lists it so.${warning}`
      : `Renamed${from ? ` from ${String(answer.from)}` : ""} to a name devcorner gives a machine with none, so the line above the prompt names no machine now. /dc machine <name> names it.`;
  }
  if (status === 204 || status === 404) {
    return "This devcorner does not take /dc machine yet: rename the machine on your connections page.";
  }
  const why = typeof answer.error === "string" ? answer.error : null;
  return why
    ? `devcorner did not ${renaming ? "rename it" : "say its name"}: ${why}`
    : `devcorner did not ${renaming ? "rename it" : "say its name"} (HTTP ${status})${renaming ? ", so nothing was renamed" : ""}.`;
}

/**
 * /dc machine (dc-t590): with a name, renames this machine, the person's
 * word, posted as the hook route's Machine with the machine's own token, as
 * its connections page would; alone, says its name. The row reads the
 * status again to show the new name in the window's label.
 */
async function machineHere($: Engine, words: string): Promise<string> {
  const name = words.trim();
  const posted = await postAsYou(
    $,
    machineEvent(name),
    name
      ? { command: "/dc machine", nothing: "nothing was renamed" }
      : { command: "/dc machine", nothing: "its name could not be read" },
  );
  if (typeof posted === "string") return posted;
  if (posted.status === 200 && name) {
    await refresh($, true).catch(() => undefined);
  }
  return machineText(posted.status, posted.body, name !== "");
}

/**
 * /dc shell on, off and status: turns this machine's switch for shell lines
 * from its window chat pages on or off, the person's word at the laptop,
 * posted as the hook route's Shell with the machine's own token, the one way
 * besides the page's own Turn on and Turn off; alone or with status, says it.
 */
async function shellHere($: Engine, words: string): Promise<string> {
  const asked = shellArg(words);
  if (asked === undefined) return SHELL_USAGE;
  const posted = await postAsYou($, shellEvent(asked), {
    command: "/dc shell",
    nothing:
      asked === null ? "its switch could not be read" : "nothing was changed",
  });
  if (typeof posted === "string") return posted;
  return shellText(posted.status, posted.body, asked);
}

/** A paste whole, as the hook route's Paste gives it (dc-t490). */
export type PasteRead = {
  id: string;
  title: string;
  text: string;
  length: number;
  expiresAt: number;
  /** A session of this conversation wrote it. */
  here: boolean;
  page: string | null;
};

/** What reading a paste came to: the paste, none kept, or why not, in words. */
type PasteGot = { paste: PasteRead } | { none: true } | { problem: string };

/** A paste devcorner gave, when it is one this version reads; null otherwise. */
export function pasteRead(v: unknown): PasteRead | null {
  if (typeof v !== "object" || v === null) return null;
  const p = v as Record<string, unknown>;
  if (
    typeof p.id !== "string" ||
    !PASTE_ID.test(p.id) ||
    typeof p.title !== "string" ||
    typeof p.text !== "string"
  ) {
    return null;
  }
  return {
    id: p.id,
    title: p.title,
    text: p.text,
    length: typeof p.length === "number" ? p.length : Array.from(p.text).length,
    expiresAt: typeof p.expiresAt === "number" ? p.expiresAt : 0,
    here: p.here === true,
    page: typeof p.page === "string" ? p.page : null,
  };
}

/**
 * Reads one paste whole from devcorner (dc-t490), the hook route's Paste
 * with this machine's token: the one `id` names, else the newest this
 * conversation's sessions wrote, else the person's newest.
 */
async function readPaste($: Engine, id?: string): Promise<PasteGot> {
  const posted = await postAsYou($, pasteEvent(id), {
    command: "/dc paste",
    nothing: "nothing was copied",
  });
  if (typeof posted === "string") return { problem: posted };
  const answer = (posted.body ?? {}) as { paste?: unknown; error?: unknown };
  if (posted.status === 200) {
    if (answer.paste === null) return { none: true };
    const paste = pasteRead(answer.paste);
    return paste
      ? { paste }
      : {
          problem:
            "devcorner gave a paste this plugin does not understand, so nothing was copied.",
        };
  }
  if (posted.status === 204) {
    return {
      problem:
        "This devcorner does not give pastes to copy yet, so nothing was copied: open the paste's page and press Copy.",
    };
  }
  return {
    problem:
      typeof answer.error === "string"
        ? `devcorner did not give it: ${answer.error}`
        : `devcorner did not give it (HTTP ${posted.status}), so nothing was copied.`,
  };
}

/** Why a copy did not take, in words (`UiCopyResult.reason`). */
const NOT_COPIED: Record<string, string> = {
  "no-surface": "nothing draws this session",
  "no-clipboard": "this terminal took no copy",
  refused: "a plugin refused the copy",
};

/**
 * Puts a paste's text on the clipboard (dc-t490): `$.ui.copy`, which writes
 * as Claude Code's /copy does, with the machine's clipboard tool or an OSC 52
 * sequence, of the session's first surface. OSC 52 says nothing back, so a
 * terminal that drops it still reads as taken: every answer names the
 * paste's page, whose Copy button always copies.
 */
async function copyPaste(
  $: Engine,
  paste: PasteRead,
): Promise<{ copied: true } | { copied: false; why: string }> {
  const done = await $.ui.copy({ text: paste.text });
  if (!done.isCopied) {
    return { copied: false, why: NOT_COPIED[done.reason] ?? done.reason };
  }
  return { copied: true };
}

/** A title on one line, cut at a word to `max` cells (`cutAtWord`). */
const clip = (text: string, max: number) =>
  cutAtWord(oneLine(text), max) ?? "…";

/** What /dc paste says when its words are not a paste's id. */
export const PASTE_USAGE =
  "Usage: /dc paste [<id>]. With no id it copies the newest paste this conversation's sessions wrote, else your newest; /dc pastes lists yours.";

/**
 * What /dc paste answers (dc-t490): the paste, and that it was copied, with
 * its page, whose Copy button copies it where the terminal took none.
 */
function pasteCopiedText(
  paste: PasteRead,
  done: { copied: true } | { copied: false; why: string },
  named: boolean,
): string {
  const whose =
    named || paste.here ? "" : " · your newest; this conversation wrote none";
  const head = `${paste.id}  ${oneLine(paste.title)} · ${sizeText(paste.length)}${whose}`;
  const page = paste.page ? `: ${paste.page}` : "";
  const how = done.copied
    ? `copied to your clipboard · if it is not there, open it and press Copy${page}`
    : `not copied here (${done.why}) · open it and press Copy${page}`;
  return `${head}\n${how} · /dc pastes lists yours`;
}

/** /dc paste [<id>] (dc-t490): reads the paste and copies it, answering in two lines. */
async function pasteHere($: Engine, words: string): Promise<string> {
  const id = words.trim();
  if (id && !PASTE_ID.test(id)) return PASTE_USAGE;
  const got = await readPaste($, id || undefined);
  if ("problem" in got) return got.problem;
  if ("none" in got) {
    return "You have no paste kept. An agent writes one for you to copy with devcorner's paste tool; each is kept 30 days.";
  }
  const done = await copyPaste($, got.paste).catch(
    (): { copied: false; why: string } => ({
      copied: false,
      why: "the copy failed",
    }),
  );
  return pasteCopiedText(got.paste, done, id !== "");
}

/** One paste as the hook route's Pastes lists it (dc-t490). */
type PasteListed = {
  id: string;
  title: string;
  length: number;
  createdAt: number;
  here: boolean;
  page: string | null;
};

/**
 * What /dc pastes answers (dc-t490), from devcorner's answer to Pastes: the
 * person's kept pastes, newest first, one a line with its size, its age
 * (given the time), whether this conversation's sessions wrote it, and its
 * page; or why not.
 */
export function pastesText(
  status: number,
  body: unknown,
  now?: number,
): string {
  if (status === 204) {
    return "This devcorner does not list pastes yet.";
  }
  const answer = (body ?? {}) as {
    pastes?: unknown;
    more?: unknown;
    error?: unknown;
  };
  if (status !== 200 || !Array.isArray(answer.pastes)) {
    return typeof answer.error === "string"
      ? `devcorner did not list them: ${answer.error}`
      : `devcorner did not list them (HTTP ${status}).`;
  }
  const listed = (answer.pastes as Partial<PasteListed>[]).filter(
    (p): p is PasteListed =>
      typeof p.id === "string" &&
      PASTE_ID.test(p.id) &&
      typeof p.title === "string",
  );
  if (listed.length === 0) {
    return "You have no paste kept. An agent writes one for you to copy with devcorner's paste tool; each is kept 30 days.";
  }
  const width = widest(listed.map((p) => p.id));
  const lines = listed.map((p) =>
    [
      `${p.id.padEnd(width)}  ${clip(p.title, 60)}`,
      sizeText(Number(p.length) || 0),
      ...(now === undefined ? [] : [agoText(Number(p.createdAt) || now, now)]),
      ...(p.here ? ["written here"] : []),
      ...(p.page ? [p.page] : []),
    ].join(" · "),
  );
  const more = Number(answer.more) > 0 ? Number(answer.more) : 0;
  return [
    "your pastes, newest first (/dc paste <id> copies one):",
    ...lines,
    ...(more > 0 ? [`and ${more} more kept`] : []),
  ].join("\n");
}

/** /dc pastes (dc-t490): the person's kept pastes, from the hook route's Pastes. */
async function listPastes($: Engine): Promise<string> {
  const posted = await postAsYou($, pastesEvent(), {
    command: "/dc pastes",
    nothing: "nothing was listed",
  });
  if (typeof posted === "string") return posted;
  const now = await $.clock.now().catch(() => undefined);
  return pastesText(posted.status, posted.body, now);
}

/**
 * devcorner's paste tool, on a server named for devcorner, as `CARRIER`'s
 * tools are (dc-t490): after the session writes one, the transcript says so.
 */
export const PASTER = /^mcp__[\w-]*devcorner[\w-]*__paste$/i;

/** The line the transcript says when the session writes a paste (dc-t490). */
export function pasteNote(paste: StatusPaste): string {
  const page = paste.page ? `, or press Copy on ${paste.page}` : "";
  return `devcorner: paste ${paste.id} "${clip(paste.title, 80)}" is ready for you to copy: /dc paste copies it${page}`;
}

/**
 * The paste a paste tool call wrote (dc-t490), by the first words of its
 * reply as the model reads it, "Saved paste me-p14 …"; null when it names
 * none, as a refusal or another devcorner's wording.
 */
export function pasteWritten(text: string | undefined): string | null {
  const found = /^Saved paste ((?:me|dc)-p\d{1,12})\b/i.exec(text ?? "");
  return found ? found[1]!.toLowerCase() : null;
}

/**
 * After the session's paste tool call wrote `written` (dc-t490): reads
 * Status at once, and when it names that very paste as this conversation's
 * newest, says one line in the transcript, which the model never reads. A
 * paste Status does not name (one written as no session, or another
 * conversation's) is not said. Silent on any failure, and with no token, as
 * in a cloud session.
 */
async function notePaste($: Engine, written: string): Promise<void> {
  try {
    const got = await refresh($, true);
    const paste = got?.status?.paste;
    if (paste?.id.toLowerCase() === written) $.ui.log(pasteNote(paste));
  } catch {
    /* stay silent */
  }
}

/**
 * devcorner's start and finish tools, on a server named for devcorner, as
 * `CARRIER`'s are (dc-t588): the session the main conversation's start
 * returned is the one this window states it runs as, until its finish.
 */
export const STARTER = /^mcp__[\w-]*devcorner[\w-]*__start$/i;
export const FINISHER = /^mcp__[\w-]*devcorner[\w-]*__finish$/i;

/**
 * The session a start's reply says it started or carried on as, by its first
 * line as the model reads it, "devcorner · session acm-s4 · …" (dc-t588);
 * null for a child's, whose line ends " · child of acm-s3" (then its role,
 * " · review", when it has one), which is never the window's, and for a
 * reply that names none, as a refusal or another devcorner's wording. The
 * end is read, not the whole line, since a ticket's quoted title may say
 * anything.
 */
export function startedSession(text: string | undefined): string | null {
  const line = /^devcorner · session (\S+) · .*$/m.exec(text ?? "");
  if (!line || CHILD_END.test(line[0])) return null;
  const id = line[1]!;
  return CLAIMED.test(id) ? id : null;
}

/** A conversation's id as devcorner shows it: me-h3. */
const WINDOW_ID = /^[a-z][a-z0-9]*-h\d{1,12}$/i;

/**
 * The main conversation's start as this window sends it (dc-t610): naming
 * this window, as devcorner's fresh status read gives it
 * (`thisConversation`), as its `harness`, in place of what the model passed
 * or left out. A window's agent that started with no harness, or another
 * conversation's, worked as its session in a second conversation devcorner
 * opened for its MCP connection, which no hook, held request or typed turn
 * reaches, so its mail and relays went where nothing could wake it. A start
 * that names a parent is a child's, sent as it is, and so is any start
 * while devcorner names no conversation for this window.
 */
async function inThisWindow<E>($: Engine, e: E): Promise<E> {
  const parent = (e as { parent?: unknown }).parent;
  if (typeof parent === "string" && parent.trim()) return e;
  try {
    const got = await answerOf(
      $,
      refresh($, true).then((read) => read ?? null),
      HOOK_WAIT_MS,
    );
    // Not answered in time, the last read of this conversation names it.
    const here = (got === null ? await read($, status) : got.status)
      ?.thisConversation?.id;
    return typeof here === "string" && WINDOW_ID.test(here)
      ? { ...e, harness: here }
      : e;
  } catch {
    return e;
  }
}

/** devcorner's run tool, on a server named for devcorner, as `STARTER` is. */
const RUNNER = /^mcp__[\w-]*devcorner[\w-]*__run$/i;

/**
 * The main conversation's title of the window chat this window mirrors
 * (`run(action: "title")`) while devcorner has taken no session for this
 * window (`takenClaimOf`), and the call names none and no harness, sent
 * naming this window as its `harness`, as a start is (`inThisWindow`):
 * before the conversation's start its connection holds no session, so
 * devcorner could not tell which window, and so which chat, the title was
 * for, and refused the first answer's title. Once a session is taken its
 * own window decides, so the call goes as it was made, as does any other run
 * call and one that names a session or a harness. The action and a blank
 * argument are read as devcorner reads them.
 */
async function titleInThisWindow<E extends object>(
  $: Engine,
  e: E,
): Promise<E> {
  const call = e as { action?: unknown; session?: unknown; harness?: unknown };
  const said = (value: unknown) =>
    typeof value === "string" && value.trim() !== "";
  if (
    String(call.action ?? "")
      .trim()
      .toLowerCase() !== "title"
  )
    return e;
  if (said(call.session) || said(call.harness)) return e;
  if ((await takenClaimOf($)) !== null) return e;
  return inThisWindow($, e);
}

/** How a child's start line ends: its parent, then its role when it has one. */
const CHILD_END =
  / · child of [a-z][a-z0-9]*-s\d{1,12}(?:@[a-z0-9-]{1,64})?(?: · [^·]+)?$/i;

/** A session's id as devcorner shows it: me-s4, acm-s4, dc-s4@acme. */
const CLAIMED = /^[a-z][a-z0-9]*-s\d{1,12}(?:@[a-z0-9-]{1,64})?$/i;

/**
 * Where the session this conversation states it runs as is kept (dc-t588):
 * beside the markers, named from the same variables (`claims` in
 * hooks/devcorner.sh, which sends it with a SessionStart), so a reload of
 * the module, a resume and a compaction state it too. Undefined with no
 * home to keep it in, or an id the hook would not read.
 */
export function claimFile(id: string, env: StateEnv): string | undefined {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return undefined;
  const base = stateDir(env);
  return base ? `${base}/claims/${id}.claim` : undefined;
}

/** The session this conversation states it runs as, once read or kept: for which conversation, and null for none. */
let claim: { id: string; session: string | null } | undefined;

/**
 * The session this conversation states it runs as (dc-t588): the one its
 * main conversation's last `start` returned, kept by `keepClaim`, read back
 * from its file once a load; null for none. Never throws.
 */
async function claimOf($: Engine): Promise<string | null> {
  try {
    const id = await $.session.id();
    if (claim?.id === id) return claim.session;
    const file = claimFile(id, await stateEnvOf($));
    // A read that fails is not kept as none: the next one reads again.
    const there =
      file && (await $.fs.exists(file))
        ? String(await $.fs.read(file)).trim()
        : "";
    claim = { id, session: CLAIMED.test(there) ? there : null };
    return claim.session;
  } catch {
    return null;
  }
}

/**
 * Keeps `session` as the one this conversation states it runs as, or forgets
 * it with null (dc-t588): in the module, and in its file for the hooks and a
 * later load. Either way the claim is no longer one taken from a call
 * (`fromCalls.taken`). Silent on any failure: the module still holds it.
 */
async function keepClaim($: Engine, session: string | null): Promise<void> {
  try {
    const id = await $.session.id();
    claim = { id, session };
    // A claim kept anew is one devcorner has yet to take.
    claimTaken = undefined;
    if (fromCalls?.id === id) fromCalls.taken = null;
    const file = claimFile(id, await stateEnvOf($));
    if (!file) return;
    if (session !== null) await writePrivate($, file, `${session}\n`);
    else await $.process.run(["rm", "-f", file], { timeoutMs: 5000 });
  } catch {
    /* stay silent */
  }
}

/**
 * What a finish of the main conversation's means to its claim (dc-t588):
 * one that names no session, or the claimed one, ends it, and the window
 * states none until its next start; one that names another session, as a
 * child's finish its coordinator makes for it, leaves it.
 */
async function finishedHere($: Engine, named: unknown): Promise<void> {
  const kept = await claimOf($);
  if (kept === null) return;
  if (
    named === undefined ||
    named === null ||
    (typeof named === "string" &&
      (!named.trim() || named.trim().toLowerCase() === kept.toLowerCase()))
  ) {
    await keepClaim($, null);
  }
}

/**
 * What this conversation learnt from its own calls (`claimFromCall`), in the
 * module alone, for which conversation: the claim it took from one, while
 * that is still the claim; the sessions a call need not look at again
 * (`settled`, in lower case): devcorner refused one as a call's claim for
 * good, another window works as it, or devcorner ties this window to it
 * already; and those devcorner refused for now, each with when a call may
 * take it again (`later`, `CALL_CLAIM_AGAIN_MS`).
 */
let fromCalls:
  | {
      id: string;
      taken: string | null;
      settled: Set<string>;
      later: Map<string, number>;
    }
  | undefined;

/**
 * How long after devcorner refused a call's claim for now (its store not
 * read, the session not live) a call may take it again: each try costs two
 * Status reads, one of them every live session's, so a window whose every
 * call names that session tries at most once a minute.
 */
export const CALL_CLAIM_AGAIN_MS = 60_000;

/** `fromCalls` for conversation `id`, made anew for another. */
function callsLearnt(id: string): NonNullable<typeof fromCalls> {
  if (fromCalls?.id !== id) {
    fromCalls = { id, taken: null, settled: new Set(), later: new Map() };
  }
  return fromCalls;
}

/** Whether `stated`, the claim a Status carries, is one taken from a call (`claimFromCall`), which devcorner holds to more. */
function takenFromCall(id: string, stated: string): boolean {
  return fromCalls?.id === id && fromCalls.taken === stated;
}

/**
 * The claim devcorner has taken for this window, for which conversation: a
 * claim it holds is no change, so a Status says it only once
 * more after a restart and again when something asks the window to state it
 * (`forgetClaimTaken`, at the held request's `{claim}` frame).
 */
let claimTaken: { id: string; session: string } | undefined;

/** Whether devcorner has already taken `session` for the window `id`. */
function claimTakenHere(id: string, session: string): boolean {
  return claimTaken?.id === id && claimTaken.session === session;
}

/**
 * Forgets the claim devcorner took, so the next Status says it again: the
 * held request's `{claim}` frame says the window's tie changed, and only a
 * stated claim asks devcorner to repair it.
 */
function forgetClaimTaken(): void {
  claimTaken = undefined;
}

/**
 * What a Status said of the claim it carried (dc-t588): one devcorner can
 * never take (the session finished, is a child's or another's, or its
 * connection moved on) is forgotten, unless a newer start kept another
 * meanwhile. A claim taken from a call (`claimFromCall`) is only this
 * window's guess, so any refusal of it forgets it; only one that can never
 * hold (devcorner's `final`: a cloud session, another window's, or gone) is
 * not taken from a call again, and one refused for now (its store not read,
 * the session not live) is taken again at a call `CALL_CLAIM_AGAIN_MS` on.
 */
async function heardClaim($: Engine, sent: string, s: Status): Promise<void> {
  if (s.claim?.session !== sent || s.claim.outcome !== "refused") return;
  let guessed = false;
  try {
    const learnt = callsLearnt(await $.session.id());
    guessed = learnt.taken === sent;
    if (guessed) {
      const key = sent.toLowerCase();
      if (s.claim.final === true) learnt.settled.add(key);
      else learnt.later.set(key, (await $.clock.now()) + CALL_CLAIM_AGAIN_MS);
    }
  } catch {
    /* stay silent */
  }
  if (s.claim.final !== true && !guessed) return;
  if ((await claimOf($)) === sent) await keepClaim($, null);
}

/**
 * devcorner's tools whose input takes `session`, on a server named for
 * devcorner, and any of devcorner's tools by name: kept in `./session-tools`,
 * where a test of devcorner's own holds them to its tool schemas, so the list
 * cannot drift from the server.
 */
export { DEVCORNER_TOOL, SESSION_TOOL } from "./session-tools";

/**
 * The session a devcorner call names as the one it is made as,
 * its `session` as devcorner shows ids (me-s4, acm-s4, dc-s4@acme); null
 * for none, or any other value.
 */
export function namedSession(call: { session?: unknown }): string | null {
  const named = typeof call.session === "string" ? call.session.trim() : "";
  return CLAIMED.test(named) ? named : null;
}

/** The session devcorner accepted for this window, as a Status read said (`claimTaken`); null for none. */
async function takenClaimOf($: Engine): Promise<string | null> {
  try {
    const id = await $.session.id();
    return claimTaken?.id === id ? claimTaken.session : null;
  } catch {
    return null;
  }
}

/**
 * A devcorner call of the main conversation's that names no session, sent as
 * the one this window states it runs as and devcorner accepted (`claimTaken`,
 * from a Status read): a reload reconnects to devcorner, and the new
 * connection holds no session, so a call that named none was refused as if
 * the window had none while its session was live and its mail still arrived.
 * A start is its own (`STARTER`), which binds the connection; a call that
 * names a session, a tool that takes none, a subagent's call and a window
 * whose session devcorner has not accepted go as they were made.
 */
async function withWindowSession<
  E extends { tool: string; agentId?: string; session?: unknown },
>($: Engine, e: E): Promise<E> {
  if (e.agentId !== undefined) return e;
  if (!SESSION_TOOL.test(e.tool)) return e;
  // A session the agent passed, blank or malformed, goes as it was made.
  if (Object.hasOwn(e, "session")) return e;
  const here = await takenClaimOf($);
  return here === null ? e : { ...e, session: here };
}

/** How a Status's `where` says a session runs in the cloud: "cloud", or "cloud · <routine>". */
const IN_CLOUD = /^cloud(?: · |$)/;

/**
 * Whether a Status says `session` is not this window's to take from a call
 * of its own (`session` is also "one to act as"): it runs in the cloud, or
 * works in another window of the person's that a message wakes now. One
 * working in its connection's own conversation, in none, or in this window
 * is not. devcorner holds a call's claim to the same and more
 * (`ClaimWindowInput.fromCall`): a quiet window's session too, which a
 * Status does not tell from one in its connection's own conversation.
 */
export function inAnotherWindow(s: Status, session: string): boolean {
  const here = s.thisConversation?.id ?? null;
  const key = session.toLowerCase();
  return (s.others?.items ?? []).some(
    (o) =>
      o.id.toLowerCase() === key &&
      (IN_CLOUD.test(o.where ?? "") ||
        (o.conversation !== null &&
          o.conversation !== here &&
          o.wakes === true)),
  );
}

/** A `claimFromCall` under way, so calls made side by side take one claim between them. */
let takingFromCall = false;

/**
 * The window learns its session from its own calls: a
 * conversation whose `start` the plugin never saw (one started before
 * 0.30.0, or in a process that restarted, whose new MCP connection holds no
 * session) passes the session it works as on each devcorner call. Once such
 * a call of the main conversation's, never a subagent's, has gone through,
 * and while the conversation states none and devcorner ties the window to
 * none, the session it names is kept as the claim, in the module alone, and
 * a Status says it at once, marked as a call's (`claim_from`), so devcorner
 * ties the window to it (`claimWindow`, with every check a start's claim
 * gets and more: never a cloud session, nor another window's) and the row,
 * /dc and /dc sessions name it with no new start. It is never written to the
 * claim's file, so a SessionStart never states a guess as a start's claim.
 * A start's claim, or one kept before, stands, even one a start keeps while
 * this call's is being taken; a start and a finish are their own
 * (`STARTER`, `FINISHER`). A session in the cloud or another window a
 * message wakes is not taken (`inAnotherWindow`), one devcorner refused for
 * good as the claim is not taken again and one refused for now not for a
 * while (`heardClaim`), and one devcorner ties the window to already is not
 * looked at again; a call made side by
 * side with one being taken is left (`takingFromCall`). Silent on any
 * failure: the call's answer is the model's as it was.
 */
async function claimFromCall(
  $: Engine,
  e: { tool: string; agentId?: string; session?: unknown },
  ran: { deny?: string; isError?: boolean },
): Promise<void> {
  if (e.agentId !== undefined || ran.deny !== undefined || ran.isError) {
    return;
  }
  if (STARTER.test(e.tool) || FINISHER.test(e.tool)) return;
  const named = namedSession(e);
  if (named === null || takingFromCall) return;
  takingFromCall = true;
  try {
    const id = await $.session.id();
    const key = named.toLowerCase();
    if ((await claimOf($)) !== null) return;
    const learnt = callsLearnt(id);
    if (learnt.settled.has(key)) return;
    if ((learnt.later.get(key) ?? 0) > (await $.clock.now())) return;
    // Where this window works and where the session does, as devcorner
    // says them now.
    const s = (await refresh($, true, { others: true }))?.status;
    if (!s) return;
    if (s.session) {
      if (s.session.id.toLowerCase() === key) learnt.settled.add(key);
      return;
    }
    if (inAnotherWindow(s, named)) {
      learnt.settled.add(key);
      return;
    }
    // Checked and kept with no wait between, so a start's claim kept
    // meanwhile stands.
    if (claim?.id === id && claim.session !== null) return;
    claim = { id, session: named };
    learnt.taken = named;
    await refresh($, true);
  } catch {
    /* stay silent */
  } finally {
    takingFromCall = false;
  }
}

// Reloading onto the plugin on disk. After a promotion a window
// keeps the plugin it loaded until Claude Code's reload runs in it. So once
// the window is idle (`reloadIdle`) it reloads by itself when its plugin is
// behind: the plugin's folder holds a newer version than the one loaded (a
// checkout pulled), or devcorner names a newer one than both
// (`Status.shippedPlugin`), which it first asks Claude Code to fetch with the
// marketplace's update. Its person may also ask it to reload now
// (`Status.reload`, when it was asked), brought at once by the held
// request's `{reload}`. Claude Code tears this copy down, whose `await`
// never returns, and loads the new one, which says its version with its
// next Status. What a reload was for is kept in the plugin's store by
// conversation before it runs, so the new copy confirms the ask its load
// answers, and a version that did not load is never tried again; what is
// kept of a conversation long over is let go of as a window starts
// (`sweepReloadKept`).

/** The conversation whose Status devcorner said this plugin's version back for, since this window's last start. */
let pluginTaken: string | null = null;

// devcorner's own tools signed out in this window. Claude Code keeps a
// plugin server's sign-in apart from the machine's: a window whose server
// needs one, which the headers helper (hooks/mcp-headers.sh) could not give
// it (a machine not signed in, no sh, a copy of the plugin from before the
// helper), lists Claude Code's `authenticate` tool in place of devcorner's
// tools. The model calling it is the one sign this copy sees: it says so
// with each Status until devcorner takes it, and devcorner's page for a
// window chat it holds offers Reconnect, which reloads its plugins. One of
// devcorner's own tools answering, or a new copy, says they are back.

/** Claude Code's tool in place of a devcorner server's tools while it needs a sign-in. */
export const AUTHENTICATE = /^mcp__[\w-]*devcorner[\w-]*__authenticate$/i;

/** What the model is told as it calls `AUTHENTICATE`. */
export const TOOLS_OUT_LINE =
  "devcorner: devcorner's tools are signed out in this window, so Claude Code offers authenticate in their place. The way back, on a machine signed in to devcorner: when the machine's row on devcorner's connections page (/settings/connections) offers Confirm, which it does for a machine an agent signed in, its person presses it there; then /reload-plugins, which a window chat's page offers as Reconnect, signs the tools in on the machine's own sign-in. A machine not signed in runs /dc login, and its person approves the code in their browser.";

/** Whether this copy saw `AUTHENTICATE` called since one of devcorner's own tools last answered. */
let toolsOut = false;

/** What devcorner took of `toolsOut` for a conversation, as `<session> <out|in>`, since this window's last start. */
let toolsTaken: string | null = null;

/** This window's connection key once read: it is one for the life of the Claude Code process. */
let connectionKeyRead: string | null = null;

/**
 * This window's connection key (hooks/connection-key.sh), which the headers
 * helper sends with the window's MCP connection. Null where the script can
 * tell none: the Status then says none, and devcorner goes by the window's
 * start alone.
 */
async function connectionKeyOf($: Engine): Promise<string | null> {
  if (connectionKeyRead !== null) return connectionKeyRead;
  const root: unknown = $.plugin.root;
  if (typeof root !== "string" || root === "") return null;
  const done = await $.process
    .run(["sh", `${root}/hooks/connection-key.sh`], { timeoutMs: 5000 })
    .catch(() => null);
  const key = done?.exitCode === 0 ? done.stdout.trim() : "";
  if (/^[0-9a-f]{64}$/.test(key)) connectionKeyRead = key;
  return connectionKeyRead;
}

/** What a Status says of `toolsOut` for `session`: null once devcorner took it. */
function toolsSaying(session: string): "out" | "in" | null {
  const now = toolsOut ? "out" : "in";
  return toolsTaken === `${session} ${now}` ? null : now;
}

/** A hook's answer to a call of `tool`, with `TOOLS_OUT_LINE` for the model after a call of `AUTHENTICATE`. */
function toldToolsOut<R extends { additionalContext?: string[] }>(
  tool: unknown,
  ran: R,
): R {
  if (typeof tool !== "string" || !AUTHENTICATE.test(tool)) return ran;
  return {
    ...ran,
    additionalContext: [...(ran.additionalContext ?? []), TOOLS_OUT_LINE],
  };
}

/** Marks devcorner's tools signed out in this window, or back, and says so at once when that changed. */
function toolsSeen($: Engine, out: boolean): void {
  if (toolsOut === out) return;
  toolsOut = out;
  void refresh($, true);
}

/** The ask this copy tried to reload for and could not: never tried again. */
let reloadTried: number | null = null;

/** A reload's check under way, so two Status reads never run two. */
let reloadChecking = false;

/** The marketplace this plugin is installed from, whose update fetches a newer version. */
const MARKETPLACE_UPDATE = "marketplace update devcorner";

const reloadKey = (session: string) => `reload:${session}`;
const BEHIND_PREFIX = "reloadBehind:";
const behindKey = (session: string) => `${BEHIND_PREFIX}${session}`;

/** How long a conversation's tried version is kept: past it, the conversation is long over. */
const BEHIND_KEPT_MS = 7 * 24 * 60 * 60_000;

/** The version a conversation's last reload by itself was for (`behindKey`), as kept with when; null for none. */
function behindTried(kept: unknown): { version: string; at: number } | null {
  const o = kept as { version?: unknown; at?: unknown } | null;
  return o !== null &&
    typeof o === "object" &&
    isVersion(o.version) &&
    typeof o.at === "number"
    ? { version: o.version, at: o.at }
    : null;
}

/**
 * Lets go of the versions tried by conversations not heard for
 * `BEHIND_KEPT_MS`: one is kept only while its target stays newer than the
 * plugin loaded, which a version Claude Code never fetched does for good.
 */
async function sweepReloadKept($: Engine): Promise<void> {
  try {
    const now = await $.clock.now();
    for (const key of await $.store.keys()) {
      if (!key.startsWith(BEHIND_PREFIX)) continue;
      const tried = behindTried(await $.store.get(key));
      if (tried === null || now - tried.at > BEHIND_KEPT_MS)
        await $.store.delete(key);
    }
  } catch {
    // Kept for the next start: nothing depends on the sweep.
  }
}

/** How long the folder's version read last stands, so an idle window's Status every few seconds reads the manifest once a minute at most. */
const DISK_READ_MS = 60_000;

/** The folder's version as last read (`versionOnDisk`), and when. */
let diskRead: { at: number; version: string | null } | null = null;

/** A plugin version as a manifest says it, "0.77.0". */
const isVersion = (v: unknown): v is string =>
  typeof v === "string" && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v);

/** Orders two plugin versions: positive when `a` is newer; null when either is not one. */
function versionOrder(a: unknown, b: unknown): number | null {
  const parts = (v: unknown) =>
    isVersion(v) ? v.split(".").map(Number) : null;
  const x = parts(a);
  const y = parts(b);
  if (x === null || y === null) return null;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! - y[i]!;
  return 0;
}

/** Whether `version` is newer than the plugin this copy loaded. */
const newerThanLoaded = (version: string | null) =>
  (versionOrder(version, PLUGIN_VERSION) ?? 0) > 0;

/**
 * The version the plugin's folder (`$.plugin.root`) holds, its manifest's,
 * read again once `DISK_READ_MS` passed; null where it cannot be read.
 */
async function versionOnDisk($: Engine): Promise<string | null> {
  const now = await $.clock.now();
  if (diskRead !== null && now - diskRead.at < DISK_READ_MS)
    return diskRead.version;
  const version = await readVersionOnDisk($);
  diskRead = { at: now, version };
  return version;
}

async function readVersionOnDisk($: Engine): Promise<string | null> {
  try {
    const root: unknown = $.plugin.root;
    if (typeof root !== "string" || root === "") return null;
    const text = await $.fs.read(`${root}/.claude-plugin/plugin.json`);
    const version = (JSON.parse(String(text)) as { version?: unknown }).version;
    return isVersion(version) ? version : null;
  } catch {
    return null;
  }
}

/**
 * Whether anything is under way that a reload or a restart would cut off: a
 * turn, a background command or subagent, a wake or the page's words
 * submitted whose turn has not begun, a command from the page, words of the
 * page waiting to be typed, an ask of a window chat still open, or the
 * session's end (`leaving`).
 */
async function underWay($: Engine): Promise<boolean> {
  return (
    (await read($, turn)) !== null ||
    runningWork.size > 0 ||
    wokeAt !== null ||
    typedHolding(await $.clock.now()) ||
    commandFromPage !== null ||
    shellFromPage !== null ||
    pageWords.length > 0 ||
    asks.size > 0 ||
    leaving !== null
  );
}

/** Idle, as a wake waits for: nothing under way (`underWay`), and nothing typed in the prompt box. */
async function reloadIdle($: Engine): Promise<boolean> {
  if (await underWay($)) return false;
  const draft = await $.prompt.read().catch(() => ({ text: "x" }));
  return draft.text.trim() === "";
}

// What a restart would lose. The devcorner service restarts a session it
// started, while its person is away, to bring it onto a new plugin or back to
// its chat. Claude Code keeps what is typed at the prompt when the terminal
// closes and loses it in a restart, and none of its records says there is
// any (`draftHere`), so the service asks here first (`RESTART_ASK`, ../launcher/claude.ts):
// Claude Code watches the file it asks in (`watchPaths`), and tells this copy,
// a reload's too, as it is written.

/** Whether a row says that what was typed at the prompt was submitted with no `prompt.submit` and no `command.run`: a shell line, or a slash command Claude Code does not know. */
function submittedApart(row: {
  type: string;
  name?: string;
  content: readonly { type: string; text?: unknown }[];
}): boolean {
  const said = String(row.content[0]?.text ?? "");
  return row.type === "user"
    ? said.startsWith("<bash-input>")
    : row.name === "informational" && said.startsWith("Unknown command: ");
}

/** What this session holds that its person typed and a restart, or its end, would lose. Rejects where the prompt cannot be read. */
async function draftHere($: Engine): Promise<RestartAnswer["draft"]> {
  if ((await $.prompt.read()).text.trim() !== "") return "typed";
  // Taken back, and not at the prompt yet.
  if (leaving !== null && leaving.words.length > 0) return "queued";
  // Claude Code takes all that waits as the session falls idle.
  if (
    (await read($, sentHere)).length > 0 &&
    (await $.session.info()).state?.status !== "idle"
  )
    return "queued";
  return (await read($, setAside)).times > 0 ? "aside" : null;
}

/** How soon after the prompt was emptied what emptied it is heard of, unless it had to wait: a command queued behind a turn, a shell line still running, and all that is queued behind one. */
const SUBMIT_HEARD_MS = 500;

/** How soon before or after the prompt was emptied the session turns busy with what was submitted there. */
export const SUBMIT_BUSY_MS = 250;

/** Since when the session is busy, as Claude Code says it (`session.state`); null while it is not, and where this copy has not heard. */
let busySince: number | null = null;
/** When the prompt was last emptied by no edit (`prompt.change`), as this copy heard it. */
let emptiedAt: number | null = null;
/** Whether the session waits on its person at a dialog, as Claude Code last said it (`session.state`). */
let dialogOpen = false;

/**
 * Something typed at the prompt was submitted, which emptied it. Heard at
 * once, it was the last emptying, and nothing was put aside before it: Claude
 * Code puts such words back at the prompt as something is submitted, in place
 * of emptying it. Heard later, it was the oldest emptying not accounted for,
 * since words may have been put aside after it.
 *
 * Whatever waited may be heard of just after another emptying: words put
 * aside as a shell line ends. So where the session was busy already as the
 * prompt was last emptied, only what was heard as it was typed (`typed`, words
 * sent while a turn runs) was heard at once.
 */
async function submittedHere($: Engine, typed = false): Promise<void> {
  enteredHere = true;
  const now = await $.clock.now();
  await update($, setAside, (was) => {
    const { times, older, at, during } = was;
    if (now - at < SUBMIT_HEARD_MS && (typed || !during))
      return { ...was, times: 0, older: older + Math.max(0, times - 1) };
    return older > 0
      ? { ...was, older: older - 1 }
      : { ...was, times: Math.max(0, times - 1) };
  });
}

/**
 * Words sent at the prompt while a turn runs wait in Claude Code's queue
 * (`sentHere`), though `prompt.submit` is raised as they are sent. Its rows
 * say when they leave it: one of the queue (`queue`) as they are put there
 * and another as they join the turn under way or go back to the prompt, and
 * one of the conversation (`prompt`) as they begin a turn of their own.
 * Answers whether `text` began one now.
 */
async function sentRow(
  $: Engine,
  door: "queue" | "prompt",
  text: string,
): Promise<boolean> {
  let began = false;
  await update($, sentHere, (sent) => {
    const entering =
      door === "queue" ? sent.findIndex((w) => w.text === text && !w.kept) : -1;
    if (entering !== -1)
      return sent.map((w, at) => (at === entering ? { ...w, kept: true } : w));
    const leaving = sent.findIndex((w) => w.text === text);
    if (leaving === -1) return sent;
    began = door === "prompt";
    return sent.toSpliced(leaving, 1);
  });
  return began;
}

/**
 * Answers the service's ask in `changed`, a file Claude Code saw change: only
 * the file this session was given, only for the conversation the ask names,
 * and not one the service took back meanwhile. A prompt that cannot be read
 * gets no answer, which the service takes for not known.
 */
async function answerRestartAsk($: Engine, changed: string): Promise<void> {
  const file = await $.env.get("DEVCORNER_RESTART_ASK");
  if (!file || changed.split("/").pop() !== file.split("/").pop()) return;
  if (!(await $.fs.exists(file))) return;
  const asked = JSON.parse(
    String(await $.fs.read(file)),
  ) as Partial<RestartAsk>;
  if (
    typeof asked.ask !== "string" ||
    asked.conversation !== (await $.session.id())
  )
    return;
  const answer: RestartAnswer = {
    ask: asked.ask,
    draft: await draftHere($),
    // What the page is still owed is kept over a reload, never a restart.
    busy: (await underWay($)) || owing().posts.length > 0,
  };
  await $.fs.write(restartAnswerFile(file), JSON.stringify(answer));
}

/** The reload ask this conversation's last copy reloaded for, kept in the plugin's store; null for none. */
async function reloadedFor($: Engine, session: string): Promise<number | null> {
  const kept = await $.store.get(reloadKey(session)).catch(() => undefined);
  return typeof kept === "number" ? kept : null;
}

/**
 * devcorner took this copy's version and the reload ask its load answered:
 * the ask is forgotten, and the person told the window runs the plugin it
 * loaded, unless devcorner still says it waits (a newer ask, which the next
 * idle moment takes).
 */
async function reloadConfirmed(
  $: Engine,
  session: string,
  s: Status,
): Promise<void> {
  const answered = await reloadedFor($, session);
  await $.store.delete(reloadKey(session)).catch(() => {});
  if (answered !== null && typeof s.reload !== "number")
    $.ui.toast(
      `dc: reloaded devcorner's plugin, now ${PLUGIN_VERSION}, as asked`,
    );
}

/**
 * After a Status, once the window is idle and the hook or hold that read it
 * has returned: reloads when its person asked (an ask tried once a
 * conversation), or when its plugin is behind (each newer version tried
 * once a conversation). A version devcorner names that the folder does not
 * hold is fetched first; one Claude Code would not fetch is said with the
 * command to run, and no reload follows unless asked. A reload refused is
 * said with what to type.
 */
function reloadWhenIdle($: Engine, s: Status): void {
  const asked = typeof s.reload === "number" ? s.reload : null;
  const named = typeof s.shippedPlugin === "string" ? s.shippedPlugin : null;
  if (asked === null && named === null) return;
  $.clock.after(0, async () => {
    if (reloadChecking) return;
    reloadChecking = true;
    let session: string | null = null;
    try {
      // A turn's end reads Status again, and takes it then.
      if (!(await reloadIdle($))) return;
      session = await $.session.id();
      const ask =
        asked !== null &&
        asked !== reloadTried &&
        (await reloadedFor($, session)) !== asked
          ? asked
          : null;
      const disk = await versionOnDisk($);
      const target = [disk, named]
        .filter(newerThanLoaded)
        .sort((a, b) => versionOrder(b, a)!)[0];
      const kept = await $.store.get(behindKey(session)).catch(() => null);
      const tried = behindTried(kept)?.version ?? null;
      if (target === undefined && kept != null)
        await $.store.delete(behindKey(session)).catch(() => {});
      const behind = target !== undefined && tried !== target ? target : null;
      if (ask === null && behind === null) return;
      const markTried = async (version: string) =>
        $.store.set(behindKey(session!), { version, at: await $.clock.now() });
      // Only devcorner names it: the folder needs it fetched first.
      if (behind !== null && behind !== disk) {
        try {
          await $.command.run({ command: "plugin", args: MARKETPLACE_UPDATE });
        } catch (error) {
          $.ui.toast(
            `dc: devcorner's plugin ${behind} is out, and Claude Code did not fetch it here (${commandRefused(error)}): run /plugin ${MARKETPLACE_UPDATE}, then /reload-plugins`,
          );
          if (ask === null) {
            await markTried(behind);
            return;
          }
        }
      }
      // The fetch takes seconds: a turn, a wake or words begun meanwhile are
      // never cut off, and the next idle Status tries again.
      if (!(await reloadIdle($))) return;
      if (behind !== null) await markTried(behind);
      if (ask !== null) {
        reloadTried = ask;
        await $.store.set(reloadKey(session), ask);
      }
      await $.command.run({ command: "reload-plugins" });
      // Claude Code tears this copy down, so this runs only where the reload
      // left it loaded (it reloads only modules that changed on disk): it
      // reads Status now, which says its version and the ask as a new copy's
      // first would, so the ask never waits on a copy that never comes, nor
      // on an idle window's next event.
      pluginTaken = null;
      await refresh($, true);
    } catch (error) {
      // Not reloaded: no new copy answers this ask.
      if (session !== null)
        await $.store.delete(reloadKey(session)).catch(() => {});
      $.ui.toast(
        `dc: this window could not reload devcorner's plugin (${commandRefused(error)}): type /reload-plugins`,
      );
    } finally {
      reloadChecking = false;
    }
  });
}

/**
 * What a Status read asks devcorner for besides the row's own, which it
 * reads only when asked: the repo's picture for /dc and /dc waits (dc-t218,
 * dc-t492), what the conversation's session is on and did lately for /dc
 * now (dc-t489), and the person's other live sessions for /dc sessions
 * (dc-t491).
 */
type Asks = { picture?: boolean; now?: boolean; others?: boolean };

// One call to devcorner, with what it came to; a problem is kept in the
// read, never thrown. A light read asks for the session part
// alone: a timer asks it, so what waits, Next, what moves and the night are
// read only where something changed.
async function fetchStatus(
  $: Engine,
  asks: Asks,
  light = false,
): Promise<Read> {
  const failed = (problem: string, down = false): Read => ({
    problem,
    down,
    retryIn: null,
  });
  let base = DEFAULT_URL;
  let saying = false;
  try {
    base = await baseOf($);
    const held = await tokenOf($);
    if (!held) {
      return {
        ...failed(
          (await inCloud($)) ? CLOUD_DELIVERY : await deliveryOff($, base),
        ),
        signedOut: "none",
      };
    }
    const token = held.token;
    const cwd: string = await $.session.cwd();
    // None in a folder of no repo: devcorner answers for the conversation and
    // its session, and leaves out what a repo decides. A window opened for one
    // checkout is of that repo alone. Where git cannot read the folder's repo,
    // devcorner is asked with none too, so the window hears its person, and
    // the status says why it names none (`unread`).
    let unread: string | undefined;
    const repo =
      (await repoIn($, cwd).catch((error: unknown) => {
        if (!(error instanceof GitUnread)) throw error;
        unread = error.message;
        return undefined;
      })) ?? null;
    if (repo === null && directed) {
      return failed(
        "This folder has no git remote named origin on a host, nor does a folder its origin names, so devcorner cannot tell which repo it is.",
      );
    }
    const sessionId = await $.session.id();
    // The branch git is on here, said when it moved since devcorner last
    // took it (dc-t334): the conversation's session moves with it.
    const branch =
      repo === null
        ? undefined
        : ((await branchIn($, cwd).catch(() => undefined)) ?? undefined);
    const key = `${sessionId} ${cwd}`;
    const moved =
      !branchSaying &&
      branch !== undefined &&
      (branchTaken?.key !== key || branchTaken.branch !== branch);
    if (moved) branchSaying = saying = true;
    // The session this window runs as, as its start said (dc-t588): devcorner
    // checks it and ties the window to it when that had drifted. Said until
    // devcorner takes it: a claim it holds is no change, so a
    // status asked after it is read checks none.
    const claiming = await claimOf($);
    const stated =
      claiming !== null && !claimTakenHere(sessionId, claiming)
        ? claiming
        : null;
    const guessed = stated !== null && takenFromCall(sessionId, stated);
    // This plugin's version, said until devcorner says it back for this
    // conversation, and the reload ask this copy's load answers.
    const saysPlugin = pluginTaken !== sessionId;
    const reloaded = saysPlugin ? await reloadedFor($, sessionId) : null;
    // Beside it, the key by which devcorner knows the MCP connections Claude
    // Code opens anew for this window's.
    const connectionKey = saysPlugin ? await connectionKeyOf($) : null;
    // Whether devcorner's own tools are signed out here, said until
    // devcorner says it back.
    const tools = toolsSaying(sessionId);
    // Why the window holds no socket of its own, said once, so devcorner
    // counts how often a window falls back to the held request.
    const telling = listenFellBack;
    // Only an idle window that mirrors a chat can use the waiting chat, so
    // only it asks devcorner to read the mark: a Status without this makes no
    // such read at all (a turn's keepFresh, /dc, every older plugin).
    const idleMirror = mirror !== null && (await read($, turn)) === null;
    const res = await $.http.fetch(`${base}/mcp/hooks/claude-code`, {
      method: "POST",
      headers: hookHeaders(token),
      body: JSON.stringify(
        statusEvent({
          repo,
          sessionId,
          cwd,
          branch: moved ? branch! : null,
          claim: stated,
          claimFromCall: guessed,
          plugin: saysPlugin ? PLUGIN_VERSION : null,
          reloaded,
          expanded: asks.picture === true,
          now: asks.now === true,
          others: asks.others === true,
          waitingChat: idleMirror,
          light,
          delivery: telling,
          tools,
          connectionKey,
        }),
      ),
    });
    answered += 1;
    // Said once: a helper that ended again is said again.
    if (telling !== null && res.ok) {
      if (telling !== "ended") listenTold.add(telling);
      if (listenFellBack === telling) listenFellBack = null;
    }
    if (res.status === 401 && held.from === "store") {
      // The machine was revoked on the connections page: its token is
      // forgotten, and the row says how to sign in again.
      return {
        ...failed(
          "devcorner revoked this machine's token: run /dc login, then approve its code in your browser.",
        ),
        signedOut: "revoked",
        refused: token,
      };
    }
    if (res.status === 401 || res.status === 403) {
      return failed(
        held.from === "env"
          ? `devcorner at ${base} refused DEVCORNER_TOKEN (HTTP ${res.status}). Make a hook token at ${base}/settings/connections, or unset it and run /dc login.`
          : held.from === "program"
            ? `devcorner at ${base} refused the devcorner program's sign-in (HTTP ${res.status}). devcorner login in a terminal signs this machine in again.`
            : `devcorner at ${base} refused this machine's token (HTTP ${res.status}). /dc logout, then /dc login, signs it in again.`,
      );
    }
    const retryIn = updatingFor(res);
    if (retryIn !== null) {
      // Not a failure: the asking waits as long as devcorner said, and the
      // row says why.
      return {
        problem: `${UPDATING_LINE}: asking again in ${Math.round(retryIn / 1000)} s.`,
        down: false,
        retryIn,
      };
    }
    if (!res.ok) {
      return failed(`devcorner at ${base} answered HTTP ${res.status}.`, true);
    }
    const body = JSON.parse(res.text);
    if (isStatusLight(body)) {
      return { light: body, down: false, retryIn: null };
    }
    if (!isStatus(body)) {
      return failed(
        `devcorner at ${base} gave an answer this plugin does not understand; it may be older than the plugin.`,
      );
    }
    // Taken once devcorner says it back; until then each Status says it
    // again, as when a store could not take it, or devcorner is older.
    if (moved && body.branch === branch) branchTaken = { key, branch };
    if (stated !== null) await heardClaim($, stated, body);
    if (
      stated !== null &&
      body.claim?.session === stated &&
      body.claim.outcome !== "refused"
    ) {
      claimTaken = { id: sessionId, session: stated };
    }
    if (tools !== null && body.tools === tools)
      toolsTaken = `${sessionId} ${tools}`;
    if (saysPlugin && body.plugin === PLUGIN_VERSION) {
      pluginTaken = sessionId;
      if (reloaded !== null) await reloadConfirmed($, sessionId, body);
    }
    return {
      status: {
        ...body,
        repo: body.repo === undefined ? repo : body.repo,
        ...(unread !== undefined && { unread }),
      },
      down: false,
      retryIn: null,
    };
  } catch {
    return failed(`devcorner at ${base} could not be reached.`, true);
  } finally {
    if (saying) branchSaying = false;
  }
}

/**
 * Reads Status, at most every 30 s unless forced (undefined when it does
 * not), and keeps what it says: the row, the updating line and the hooks'
 * marker. On failure the last good status stays. It asks for more than the
 * row's own only when `asks` says so (/dc, /dc now, /dc waits, /dc
 * sessions), and a `light` read asks for the session part alone, which a
 * timer does: the row keeps the last full status's rest.
 */
async function refresh(
  $: Engine,
  force = false,
  asks: Asks = {},
  light = false,
): Promise<Read | undefined> {
  const now = await $.clock.now().catch(() => undefined);
  if (now === undefined || (!force && now - lastAt < EVERY_MS)) {
    return undefined;
  }
  lastAt = now;
  await giveBack($);
  const seq = ++learnt;
  const got = await fetchStatus($, asks, light);
  // A read that began before another and ended after it is older news: the
  // row and the marker keep the later one's. Its caller still goes by it.
  if (seq < shown) return got;
  shown = seq;
  try {
    await noteUpdating($, got.retryIn);
    await markWaiting($, pendingOf(got.status ?? got.light), seq);
    if (got.light) {
      const kept = got.light;
      await update($, status, (before) => withLight(before, kept));
      if ((await read($, status)) !== null) {
        // A reload is asked for at a full read's idle moment: a light one
        // hears the ask at the held request's frame or at the next turn's end.
        // A token that works: whatever the row said of signing in is over.
        endFlow();
        if ((await read($, signIn)) !== null) await setSignIn($, null);
        $.ui.invalidate("ui.render");
      }
      return got;
    }
    const s = got.status;
    if (s) {
      reloadWhenIdle($, s);
      await update($, status, () => s);
      // A token that works: whatever the row said of signing in is over, and
      // a sign-in under way here, whose token another conversation took,
      // stops polling.
      endFlow();
      if ((await read($, signIn)) !== null) await setSignIn($, null);
      $.ui.invalidate("ui.render");
    } else if (got.signedOut) {
      await noteSignedOut($, got.signedOut, got.refused);
    }
  } catch {
    /* stay silent: the read is still what it was */
  }
  return got;
}

/** What /dc says before devcorner has answered once. */
const NO_STATUS_LINE = "devcorner has given no status yet.";

// The wake. While the main conversation is idle it asks devcorner whether a
// message that wakes its session waits (see nextStep), and when one does it
// submits `wakePrompt`, naming what came. A turn pauses the asking and its end
// starts it again; no session, no token or a refused token stops it until the
// next turn, and a failed ask waits longer each time.
//
// Whether a wake is owed is devcorner's to say, by whether the message was
// handed over. Claude Code keeps a submitted prompt until the session is idle,
// and a turn that began in the same moment (a background command's end, the
// person's own prompt) is handed the message first, so the prompt is weighed
// again as it begins (`wakeOwed`): with no message beside it and none waiting
// at devcorner, it begins no turn.
let timer: Timer | undefined;
let failures = 0;

// The held request. While idle, one `Wait` request is kept open: devcorner
// answers at the first message that wakes the session (ids only), or with {}
// after about 50 s. $.http.fetch cannot be cut, so "aborting" is the epoch: a
// turn start, the end of the session or a newer hold makes the old answer
// count for nothing. Any failure hands the conversation to the Status poll.
let epoch = 0;
/** Quick answers in a row that held nothing: empty, or a window chat's frame. */
let quick = 0;
/** Held requests in a row that failed or answered at once, while mirroring a window chat. */
let holdFailures = 0;
/**
 * Held requests in a row that got no answer at all (`Held.lost`): the lost
 * hold's own retry counts from these alone, so quick answers before it never
 * lengthen its first wait; any hold that got an answer ends the run.
 */
let lostHolds = 0;
/** The earliest time a held request may be tried again. */
let holdAfter = 0;
/**
 * The waiting mark the poll opened a hold for at once (`chat:at`, the status's
 * `waitingChatAt`): only a mark not seen before opens one, so a mark that
 * stays, as a word the window cannot take, falls back to the ordinary
 * backoff rather than spinning a hold at every poll.
 */
let cuedMark: string | null = null;
/**
 * The session a held request said is not live, which its next holds leave out
 * (`aside`) while the conversation alone is held. Null when none was refused;
 * a turn or a new session tries it again.
 */
let sessionAside: string | null = null;
/** The ended sessions whose stop was said in the transcript already, once each in a load. */
const holdTold = new Set<string>();
/** The earliest time devcorner may be asked again after a failure. */
let askAfter = 0;
/**
 * When the plugin submitted a prompt whose turn has not begun yet, a wake or
 * `/dc`'s ask; null once it has (`WAKE_SETTLE_MS`).
 */
let wokeAt: number | null = null;
/** The one timer that looks again at what holds the page's words (`typePageWords`), however quietly it ends. */
let typedWait: Timer | undefined;
/**
 * The message a wake's prompt was submitted for, until its turn begins
 * (dc-t312): that turn is the wake's, and `Turn` says so. `entered` once
 * Claude Code let it in, so the next turn to begin has it: until then a turn
 * that begins is another's, which it waits out (`waited`). Null for any other
 * prompt, the person's own or `/dc <words>`.
 */
let waking: { for: string; entered: boolean; waited: boolean } | null = null;

/** The message whose wake Claude Code refused last, until it takes a plugin's prompt again (`takesAgain`, or a wake that entered). */
let wakeRefused: string | null = null;

/** The message no wake goes for: the one the last wake's turn began for (`woke`), or one Claude Code refused a wake for since (`wakeRefused`). */
async function wokenFor($: Engine): Promise<string | null> {
  return wakeRefused ?? (await read($, woke));
}

/**
 * Whether Claude Code still keeps a wake's prompt, as under a dialog open in
 * the window: no other goes beside it, however long. Past a turn it waited
 * out, the person may have taken it out of the queue, so it is given only
 * `WAKE_SETTLE_MS` more (`settling`).
 */
const wakeKept = () => waking !== null && !waking.entered && !waking.waited;

/**
 * The messages the prompt of the turn under way, or about to begin, was
 * handed, until its model's first word or tool call: a turn that ends before
 * either, thinking or not, read none of them (`owesUnread`).
 */
let promptHanded: string[] = [];

/** Why a wake's prompt begins no turn. */
const WAKE_NOT_OWED =
  "devcorner: this wake's message came with the turn before, so no turn begins for it.";

/**
 * Whether a wake's prompt that begins with no message beside it is still
 * owed: its own hook, or one just before it, had no answer, so what it was
 * handed never came, or goes back only now; or devcorner has one waiting that
 * wakes the window, as past the hooks' hourly limit, or cannot say. A turn
 * with nothing in it costs less than a message nobody hears of.
 */
async function wakeOwed($: Engine): Promise<boolean> {
  const lost = await asksLost($).catch(() => true);
  const got = await answerOf(
    $,
    refresh($, true, {}, true).then((read) => read ?? null),
    HOOK_WAIT_MS,
  );
  const s = got?.status ?? got?.light;
  const woken = s ? wokenOf(s) : null;
  return lost || woken?.wakeMessages !== 0;
}

/** The wake's prompt begins no turn: the page's words that waited for it go. */
function wakeOver($: Engine): void {
  waking = null;
  wokeAt = null;
  void typePageWords($);
}

/** Counts the sessions this module has seen begin or end: a late answer belongs to the one it was asked in (`keepLate`). */
let sessionNo = 0;

// The window's own sockets. The window holds no request and asks nothing on
// a timer to be woken: one helper (hooks/listen.mjs, run with `node` by
// `$.process.spawn`) holds a sleeping
// socket to each store a held request would wait on, and prints each frame
// it is sent, which `actOn` takes as it takes a held request's answer. While
// the window mirrors a window chat its socket names this copy of the plugin,
// which keeps the chat online, and what the chat's page asks (words, an
// answer, a Stop) is heard on it in a turn as while idle (`heardPage`). The
// helper reconnects by itself; the child is killed when this module's loop
// ends or the module unloads, so a reload or a closed window leaves none.
// With no node, no `$.process` or a helper that ended, the held request
// takes over, and the next Status says why once (`listenFellBack`).

/**
 * The helper, while it runs or starts: how to stop it, the session it was
 * started for, whether its sockets were lost since they last opened, and
 * whether its child was started (`running`), from when the asking leaves
 * the window to it (`listen` answered true). `mirrors` is whether its sockets
 * say this window mirrors a chat, and `open` is there while they are open:
 * what waits on them (`deaf`) is told as they are lost or let go. `due` is
 * there while they are not: when the helper is taken as stuck unless it says
 * a line (`awaitLine`).
 */
let listener: {
  stop: () => void;
  session: number;
  mirrors: boolean;
  lost?: boolean;
  running?: boolean;
  open?: { deaf: Promise<void>; close: () => void };
  due?: Timer;
} | null = null;
/** How long what the helper is started with, or a held request is sent with, may take to read (`readied`), before the window goes on without it. */
export const LISTEN_READY_MS = 30_000;
/**
 * How long the helper may say nothing while its sockets are not open, past
 * the wait it said (`retry`, a minute at most): it says `connected` or `down`
 * within twice its `ASK_MS` (hooks/listen.mjs), 40 s. So a window that hears
 * nothing for a stuck helper hears by its held request within two minutes.
 */
export const LISTEN_SILENT_MS = 45_000;
/**
 * How long the idle ask's own read of its Status may take (`askedStatus`):
 * what it is sent with (`LISTEN_READY_MS`) and its request, which Claude
 * Code's fetch gives up on after 30 s.
 */
export const ASK_READY_MS = 60_000;
/** The earliest time a helper may be started again after one ended. */
let listenAfter = 0;
/** Why the window falls back to the held request, said in the next Status; null when it was said or none. */
let listenFellBack: ListenFallback | null = null;
/** The lasting reasons said already in this load (no node, no process), never said twice. */
const listenTold = new Set<ListenFallback>();
/** The node the helper runs with: a path, null where none runs it, undefined until looked for. */
let listenNode: string | null | undefined;
/** Why a window holds no socket of its own, as its Status says it (`DELIVERY_FALLBACKS` in src/mcp/handler.ts). */
type ListenFallback = "no-node" | "no-process" | "ended";
/** The oldest Node whose own WebSocket the helper uses. */
const LISTEN_NODE_MAJOR = 22;
/** Where the store keeps the node the helper ran with last. */
const LISTEN_NODE_KEY = "listenNode";

/** Whether a prompt the plugin submitted lately still waits for its turn to begin (`wokeAt`). */
const settling = (now: number) =>
  wokeAt !== null && now - wokeAt < WAKE_SETTLE_MS;

/**
 * A held request said the session this conversation works as is not live:
 * its next holds leave it out (`sessionAside`) and hold the conversation
 * alone, whose mail still wakes the window, and the transcript says so once
 * for it. A turn or a session puts it back.
 */
function asideEndedSession($: Engine, session: string): void {
  sessionAside = session;
  if (holdTold.has(session)) return;
  holdTold.add(session);
  $.ui.log(
    `devcorner: delivery for ${session} stopped: that session has ended. This window hears its conversation until you send a message or start a new session.`,
  );
}

/** A new or ended session starts clean: nothing of the last one carries over. */
function forgetSession(): void {
  stopListening();
  stopBrowseHelpers();
  listenAfter = 0;
  claimTaken = undefined;
  quick = 0;
  holdFailures = 0;
  lostHolds = 0;
  holdAfter = 0;
  cuedMark = null;
  sessionAside = null;
  holdTold.clear();
  askAfter = 0;
  failures = 0;
  wokeAt = null;
  waking = null;
  promptHanded = [];
  tellAgain?.cancel();
  tellAgain = undefined;
  stoppingForMove = false;
  typedWait?.cancel();
  typedWait = undefined;
  lateLines.clear();
  // The next session's trail is its own conversation's, found afresh; a
  // write due still writes this one's.
  trail = null;
  clearTrace();
  sessionNo += 1;
}

/** How long the poll waits: sooner only while the session waits on its person. */
async function pollMs($: Engine): Promise<number> {
  const s = await read($, status);
  return s?.session?.waitingOnPerson ? WAITING_MS : IDLE_MS;
}

/** How long after a line the trail is written, so a burst of lines is one write. */
const TRAIL_WRITE_MS = 1_000;

/**
 * This conversation's delivery trail (`trail.ts`): its file (none with no
 * home), what the file holds (read at the first write in this load, so a
 * window revived or reloaded goes on from its trail before), the lines not
 * written yet in the order they were noted, the write due, and the write
 * under way, which the next waits for. Null before its first line, and again
 * as a session ends.
 */
let trail: {
  file: Promise<string | undefined>;
  kept: string | null;
  lines: Promise<string>[];
  due?: Timer;
  writing: Promise<void>;
  failedSaid?: boolean;
} | null = null;

/**
 * Adds a line to the delivery trail of a window that mirrors a window chat,
 * written within `TRAIL_WRITE_MS`. A window that mirrors none keeps none.
 * Best effort: a trail that cannot be read or written costs the window
 * nothing.
 */
function noteTrail($: Engine, what: string, said: string): void {
  if (mirror === null) return;
  const t = (trail ??= {
    file: handledLater(trailFileOf($)),
    kept: null,
    lines: [],
    writing: Promise.resolve(),
  });
  // Taken now, in the order noted; its time is read on the way.
  t.lines.push(
    handledLater($.clock.now().then((at) => trailLine(at, what, said))),
  );
  t.due ??= $.clock.after(TRAIL_WRITE_MS, () => {
    t.due = undefined;
    t.writing = t.writing
      .then(() => writeTrail($, t))
      .catch((error) => {
        // Said once a trail, in the window's log: the window's delivery
        // goes on without it.
        if (t.failedSaid) return;
        t.failedSaid = true;
        $.ui.log(
          `devcorner: this window's delivery trail could not be written: ${trailWhy(error)}`,
        );
      });
  });
}

async function trailFileOf($: Engine): Promise<string | undefined> {
  return trailFile(stateDir(await stateEnvOf($)), await $.session.id());
}

async function writeTrail(
  $: Engine,
  t: NonNullable<typeof trail>,
): Promise<void> {
  const lines = await Promise.all(t.lines.splice(0));
  const file = await t.file;
  if (file === undefined || lines.length === 0) return;
  t.kept ??= (await $.fs.exists(file)) ? String(await $.fs.read(file)) : "";
  t.kept = keptTrail(t.kept, lines);
  await $.fs.write(file, t.kept);
}

/**
 * The promise itself, marked as handled for now: it is awaited later, by a
 * write that says its failure, and a rejection before then is no unhandled
 * one.
 */
function handledLater<T>(promise: Promise<T>): Promise<T> {
  promise.catch(() => undefined);
  return promise;
}

/**
 * What the window met since its last post that went, which its next post
 * says (`WindowTrace`) so devcorner's log of the post that carries the page's
 * words says what held them: how many holds, looks and posts failed, the last
 * failure, and when a hold's frame or a poll first asked for the words.
 */
const trace: { failed: number; why: string | null; askedAt: number | null } = {
  failed: 0,
  why: null,
  askedAt: null,
};

/** A hold, look or post of a window that mirrors a chat that failed, kept for the next post's trace. */
function traceFailed(why: string): void {
  if (mirror === null) return;
  trace.failed += 1;
  trace.why = why;
}

/** The trace a post sent at `at` carries, or none while the window met nothing to say. */
function traceSaid(at: number | null): {
  trace?: { failed: number; why: string | null; asked: number | null };
} {
  if (trace.failed === 0 && trace.askedAt === null) return {};
  const asked =
    trace.askedAt === null || at === null ? null : at - trace.askedAt;
  return { trace: { failed: trace.failed, why: trace.why, asked } };
}

/** A mirror's start or end, or a session's, starts the trace afresh. */
function clearTrace(): void {
  trace.failed = 0;
  trace.why = null;
  trace.askedAt = null;
}

/** Takes what a post that went carried off the trace, keeping what failed since it was sent. */
function settleTrace(sent: ReturnType<typeof traceSaid>["trace"]): void {
  if (sent === undefined) return;
  trace.failed = Math.max(0, trace.failed - sent.failed);
  if (trace.failed === 0) trace.why = null;
  // A frame that asked while this post was on its way keeps its stamp for
  // the look it asks for.
  if (sent.asked !== null) trace.askedAt = null;
}

// A successful Status can precede a refused Listen or Wait. Confirm the
// listener only when its sockets open or a held request actually answers.
function launchNotice($: Engine, message: string): void {
  if (!directed || directed.notice === message) return;
  directed.notice = message;
  $.ui.toast(message);
}

function launchListener($: Engine, ready: boolean): void {
  if (!directed?.wakes) return;
  launchNotice(
    $,
    ready
      ? "dc: Listening for idle wakes in this window."
      : "dc: Idle wake listener disconnected. Retrying.",
  );
}

/** The held request `waitOnce` sends, or why there is none to send. */
async function waitWith(
  $: Engine,
  past?: string[],
): Promise<
  | {
      url: string;
      init: { method: string; headers: Record<string, string>; body: string };
    }
  | { failed: string }
> {
  const token = (await tokenOf($))?.token;
  if (!token) return { failed: "no token" };
  const base = await baseOf($);
  const from = (await wokenFor($)) ?? undefined;
  const each = past ?? (await read($, cursors));
  const said = mirrorSaid();
  return {
    url: `${base}/mcp/hooks/claude-code`,
    init: {
      method: "POST",
      headers: hookHeaders(token),
      body: JSON.stringify({
        ...waitEvent({
          sessionId: await $.session.id(),
          timeout: HOLD_MS,
          mirror: said,
          aside: sessionAside,
          cursor: from,
          cursors: each,
          computer: await computerOn($),
          readsUnopened: true,
        }),
      }),
    },
  };
}

/**
 * Holds devcorner's request once, past the messages this window has woken
 * for, or those `past` names. A read it is made of that never ends is a
 * failed hold (`readied`), so the caller holds again.
 */
async function waitOnce($: Engine, past?: string[]): Promise<Held> {
  const asked = await readied($, waitWith($, past));
  if ("failed" in asked) return { kind: "failed", why: asked.failed };
  // Only the request itself failing on its way is `lost`: one this window
  // never sent leaves nothing for devcorner to hold.
  let res: Awaited<ReturnType<typeof $.http.fetch>>;
  try {
    res = await $.http.fetch(asked.url, asked.init);
  } catch (error) {
    return { kind: "failed", why: trailWhy(error), lost: true };
  }
  if (res.ok) {
    const held = readHeld(res.text);
    // No window takes a launch: one an older server still tells of is left
    // alone, or it would come again on every held request.
    return held.kind === "launch" ? { kind: "empty" } : held;
  }
  const after = updatingFor(res);
  return after === null
    ? { kind: "failed", why: `status ${res.status}` }
    : { kind: "updating", after };
}

async function hold($: Engine): Promise<void> {
  const mine = ++epoch;
  timer?.cancel();
  timer = undefined;
  try {
    while (mine === epoch) {
      if ((await read($, turn)) !== null) return;
      if (await superseded($)) return;
      // The window's own sockets hear for it now, or again once a helper
      // that ended may be tried again: nothing is held here.
      if (await listen($, await $.clock.now())) return;
      const began = await $.clock.now();
      const of = stay;
      const { tells } = of;
      const held = await waitOnce($);
      if (mine !== epoch) {
        // A turn began while the request was out, and no socket hears for it:
        // what the page asked meanwhile, a Stop of the turn above all, came
        // here alone.
        if (
          (held.kind === "chat" || held.kind === "stop") &&
          typeof mirror?.key === "string" &&
          listener?.open === undefined
        )
          await heardPage($, held);
        return;
      }
      launchListener(
        $,
        held.kind !== "failed" &&
          held.kind !== "updating" &&
          held.kind !== "not-live",
      );
      if (held.kind !== "failed" && held.kind !== "updating") {
        of.starting = false;
        void rejoinDue($);
      }
      // This window runs a conversation devcorner has ended, as another
      // window's end does where no socket says that this one is there.
      else if (held.kind === "failed" && held.unopened === true)
        void openAgain($, of, tells);
      const now = await $.clock.now();
      // A hold whose epoch ended (a turn started, the session ended, a newer
      // hold) touches nothing: not the times, the timer or the row. So the
      // epoch is checked again after every wait below.
      if (mine !== epoch) return;
      noteTrail($, "hold", `${heldSaid(held)} after ${now - began} ms`);
      if (held.kind === "failed") traceFailed(`hold ${heldSaid(held)}`);
      lostHolds =
        held.kind === "failed" && held.lost === true ? lostHolds + 1 : 0;
      if (held.kind === "chat") trace.askedAt ??= now;
      const quickly = now - began < QUICK_MS;
      // A request that held a while shows devcorner holds it: the holds that
      // failed or answered at once before it are over.
      if (!quickly && held.kind !== "failed") holdFailures = 0;
      // The row says whether a mirrored chat's page reaches this window.
      if (mirror !== null)
        await mirrorReached(
          $,
          held.kind !== "failed" && held.kind !== "updating",
        );
      if (mine !== epoch) return;
      // The session the conversation works as ended: nothing would ever wake
      // it, so its next holds leave it out (`aside`) and hold the
      // conversation alone, whose mail still wakes the window. A turn or a
      // session tries it again. Said once for each session, and counted as a
      // quick answer, so one that keeps coming despite the aside falls to the
      // poll below rather than looping.
      if (held.kind === "not-live") {
        asideEndedSession($, held.session);
        quick = quickly ? quick + 1 : 0;
        if (quick < QUICK_MAX) {
          holdAfter = now;
          continue;
        }
      }
      // A failed hold that ran its whole length was cut on the way (the
      // client's fetch or a proxy between) after devcorner held it, not
      // devcorner failing: held again at once, as an empty answer is. One that
      // failed sooner is devcorner failing, and leaves the poll below.
      if (held.kind === "failed" && now - began >= HOLD_MS) {
        holdFailures = 0;
        quick = 0;
        holdAfter = now;
        continue;
      }
      // A chat frame given at once counts as an empty one does: devcorner
      // gives it to every hold until the window posts, so a window whose
      // look never goes would otherwise hold again and again at once.
      if (held.kind === "empty" || held.kind === "chat")
        quick = quickly ? quick + 1 : 0;
      if (held.kind === "empty" && quick < QUICK_MAX) continue;
      if (held.kind === "stop") {
        // The loop leaves here, so the hold the Hub keeps answering with the
        // stop is not asked for again.
        await actOn($, held);
        return;
      }
      if (
        held.kind === "notice" ||
        held.kind === "claim" ||
        held.kind === "reload"
      ) {
        // Acted on, then held again at once.
        quick = 0;
        await actOn($, held);
        if (mine !== epoch) return;
        continue;
      }
      if (held.kind === "chat") {
        // The post goes even on the frame that hands the window to the poll
        // below: a frame is never dropped, or its words wait for the hold to
        // happen to reopen.
        await heardPage($, held);
        if (mine !== epoch) return;
        if (quick < QUICK_MAX) continue;
      }
      const wokeFor = held.kind === "wake" ? await wokenFor($) : null;
      if (mine !== epoch) return;
      if (held.kind === "wake" && held.id !== wokeFor) {
        quick = 0;
        // The held request is not opened again here, so a wake submitted
        // but not yet begun is never followed by another.
        holdAfter = now;
        await actOn($, held);
        return;
      }
      if (held.kind === "updating") {
        // devcorner is updating: nothing is asked until the time it named,
        // then the poll asks first, which says when it is back, and the
        // held request after it.
        quick = 0;
        holdAfter = now + held.after;
        askAfter = now + held.after;
        await noteUpdating($, held.after);
        if (mine !== epoch) return;
        askIn($, held.after, true);
        return;
      }
      // Failed, or answering at once: the poll has it for a while. A window
      // that mirrors a window chat, which hears its page's words only on a
      // held request, holds again at the poll's next ask after the first such
      // hold, and later after each one more in a row (`backoff`), never past
      // WAIT_RETRY_MS: the poll's good Status resets `failures`, not these.
      // A hold of such a window that got no answer at all (`lost`) is not
      // left to the minute's poll: devcorner may still hold it, and tell it
      // of the page's words, which never arrive, while only the window's
      // next hold, told as it opens, hears them. So the poll asks again at
      // that hold's own retry (`MIRROR_RETRY_MS`, doubling with each more
      // lost in a row, `lostHolds`, up to WAIT_RETRY_MS), and a failed ask of it
      // backs off as ever. A hold devcorner answered with a failure ended
      // there, and goes by the poll.
      const lost =
        mirror !== null && held.kind === "failed" && held.lost === true;
      quick = 0;
      if (mirror === null) holdAfter = now + WAIT_RETRY_MS;
      else {
        holdFailures += 1;
        const retry = lost
          ? backoff(lostHolds, MIRROR_RETRY_MS, WAIT_RETRY_MS)
          : holdFailures > 1
            ? backoff(holdFailures - 1)
            : 0;
        holdAfter = now + Math.min(retry, WAIT_RETRY_MS);
      }
      if (lost) {
        const wait = holdAfter - now;
        noteTrail($, "hold", `next in ${wait} ms`);
        askAfter = now + wait;
        askIn($, wait, true);
      } else if (held.kind === "failed") {
        // A down server is left alone as a failed ask leaves it.
        const wait = backoff(++failures);
        askAfter = now + wait;
        askIn($, wait, true);
      } else {
        const ms = await pollMs($);
        if (mine !== epoch) return;
        noteTrail(
          $,
          "hold",
          `${heldSaid(held)}, ${quick} at once in a row: poll in ${ms} ms`,
        );
        askIn($, ms, true);
      }
      return;
    }
  } catch (error) {
    // A hold that throws leaves the window with neither a hold nor a poll
    // unless one is armed here: say why in the transcript, and ask again as
    // the poll does.
    const why = error instanceof Error ? error.message : String(error);
    $.ui.log(
      `devcorner: the held request failed: ${why}. This window polls devcorner again.`,
    );
    noteTrail($, "hold", `threw: ${trailWhy(error)}`);
    try {
      const ms = await pollMs($);
      if (mine === epoch) askIn($, ms, true);
    } catch {
      // The read that says how long to wait failed too: the idle poll's own.
      if (mine === epoch) askIn($, IDLE_MS, true);
    }
  }
}

/**
 * What the chat's page asks waits for this window's next post (a `{chat}`
 * frame, or a `{stop}` in a turn), which goes now: its answer carries the
 * person's words, their answer to an ask or their Stop, and ends devcorner's
 * frames for them. While the mirror has a turn under way (the window's, a
 * page's shell line's, one begun for asks) the post is that turn's, since
 * only its answer carries a Stop of it; else a look.
 */
async function heardPage(
  $: Engine,
  frame: { chat?: string; free?: boolean } = {},
): Promise<void> {
  if (mirror === null) {
    if (frame.free === true && frame.chat !== undefined)
      await takeFreed($, frame.chat);
    return;
  }
  await mirrorPost($, mirror.key === null ? { look: true } : { told: true });
}

/**
 * No window has chat `thread` now, says devcorner, and this one shows none:
 * the window that had it closed, or went to another conversation, while this
 * one has the same conversation open. It is asked for as at its start, and
 * devcorner says whether it is this window's (src/hub/laptop-chats.ts
 * `laterWindow`). devcorner names the conversation's chat, so it is kept as
 * that (`mirroredKey`) where this plugin's store names another or none, as
 * for a transcript copied from another Claude Code folder: passed over, it
 * would be told again at each held request. With no `thread`, devcorner had
 * the conversation itself not open (`openAgain`), and the chat the store names
 * is asked for, if any. A conversation whose own rejoin is not settled yet
 * asks for it by itself.
 */
async function takeFreed($: Engine, thread?: string): Promise<void> {
  const of = stay;
  if (mirror !== null || !of.arrived || !of.settled) return;
  const id = of.conversation ?? (await $.session.id());
  const own = await $.store.get(mirroredKey(id)).catch(() => null);
  if (thread === undefined && typeof own !== "string") return;
  if (of !== stay || !of.settled || mirror !== null) return;
  of.settled = false;
  if (thread !== undefined && own !== thread) await nameChat($, id, thread);
  await rejoinMirror($, of, null);
}

/**
 * What an idle window does with a frame devcorner sent it, by its held
 * request or its own socket (`listen`):
 * - `wake`, a message that wakes it: the hooks' marker says one waits, and
 *   the wake itself goes by a fresh Status (dc-t204), which names what came
 *   and says whether it is still unread, since a hook may have handed it
 *   over since. One it woke for already is passed over.
 * - `notice`, mail it is told of without a turn (dc-t312): a fresh Status
 *   puts it in the hooks' marker, so the next prompt's hook hands it, and
 *   the person is told it waits.
 * - `claim`, devcorner asks for the session this window runs as (dc-t588):
 *   a fresh Status states it again, which asks devcorner to check and repair
 *   the tie, even where the claim was taken, and the row shows what it works
 *   as now. `reload`, its person asked it to reload its plugin, which that
 *   Status says and the window does while idle.
 * - `launch`, a window chat to start on this machine: taken by the first
 *   window that asks, and started by this script, never the model.
 * - `stop`, devcorner's page moved the window chat this window holds to
 *   devcorner and its person stopped it first: the chat is mirrored no
 *   more and this session ends, or stays open for what it holds
 *   (`stopForMove`).
 * Any other is left to its caller.
 */
async function actOn($: Engine, held: Held): Promise<void> {
  if (held.kind === "wake") {
    if (held.id === (await wokenFor($))) return;
    await markWaiting($, 1, ++learnt);
    void ask($);
  } else if (held.kind === "notice") {
    await refresh($, true);
    $.ui.toast(noticeToast(held.id));
  } else if (held.kind === "claim" || held.kind === "reload") {
    if (held.kind === "claim") forgetClaimTaken();
    await refresh($, true);
  } else if (held.kind === "stop") {
    stopForMove(
      $,
      held.chat,
      `${held.chat} moved to ${held.to === null ? "devcorner" : `a window on ${held.to}`}, so this window no longer mirrors it.`,
      held.to,
    );
  }
}

/**
 * The node the helper runs with: the one kept from the last time, else the
 * one on Claude Code's own PATH, else the one the person's login shell
 * finds (nvm puts it there alone), when it is `LISTEN_NODE_MAJOR` or later;
 * null where none is. Looked for once in a load.
 */
async function listenNodeOf($: Engine): Promise<string | null> {
  if (listenNode !== undefined) return listenNode;
  const runs = async (path: string) => {
    try {
      const v = nodeVersionOf((await nodeAt($, path)).version);
      return v !== null && v[0] >= LISTEN_NODE_MAJOR;
    } catch {
      return false;
    }
  };
  const kept = await $.store.get(LISTEN_NODE_KEY).catch(() => null);
  let found: string | null = null;
  if (typeof kept === "string" && (await runs(kept))) found = kept;
  else if (await runs("node")) found = "node";
  else {
    const path = await loginShellNode($).catch(() => null);
    if (path !== null && (await runs(path))) found = path;
  }
  if (found !== null && found !== kept)
    await $.store.set(LISTEN_NODE_KEY, found).catch(() => undefined);
  listenNode = found;
  return found;
}

/**
 * Starts the window's helper (`listener`) where it may run: a window
 * that draws, signed in, with the plugin's folder, `$.process` and a node
 * that runs it. True while one runs, its own or one just started; false where
 * the held request goes on, with why kept to say once (`listenFellBack`).
 * One whose sockets say another state of the mirror than the window's is
 * started again, since a socket says it only as it opens. While it starts,
 * every other ask leaves the hearing to it, so whatever keeps it from
 * starting, a read that fails or never ends among them, lets go of it and
 * leaves the window to the held request.
 */
async function listen($: Engine, now: number): Promise<boolean> {
  const mirrors = mirror !== null;
  // devcorner keeps the chat online by the held request alone.
  if (mirror?.unheard === true) return false;
  if (listener !== null) {
    if (listener.mirrors === mirrors || listener.running !== true) return true;
    stopListening();
  }
  if (now < listenAfter) return false;
  // Taken before the first wait, so a second call meanwhile starts none.
  let run: ReturnType<Engine["process"]["spawn"]> | null = null;
  const life = sessionNo;
  const mine: NonNullable<typeof listener> = {
    stop: () => void run?.return({ code: null, signal: null }),
    session: life,
    mirrors,
  };
  listener = mine;
  const none = (why?: ListenFallback): false => {
    if (listener === mine) listener = null;
    return why === undefined ? false : fellBack(why);
  };
  const ready = await readied($, listenWith($, mirrors));
  // Stopped meanwhile (the session ended, a newer copy, a mirror).
  if (listener !== mine) return false;
  if ("failed" in ready) {
    noteTrail($, "socket", `helper not started: ${ready.failed}`);
    listenAfter = now + WAIT_RETRY_MS;
    return none();
  }
  if ("why" in ready) return none(ready.why);
  try {
    run = $.process.spawn({
      argv: [ready.node, `${ready.root}/hooks/listen.mjs`],
      // Laid over the session's environment: the helper has the token on
      // standard input alone.
      env: {
        DEVCORNER_TOKEN: "",
        ...(directed && { DEVCORNER_LAUNCH: directed.header }),
      },
      input: ready.input,
    });
  } catch {
    return none("no-process");
  }
  mine.running = true;
  const stream = run;
  /** The helper is over, `ended` as it said why, or null: the held request takes over. */
  const over = async (ended: string | null): Promise<void> => {
    if (listener !== mine) return;
    listener = null;
    mine.due?.cancel();
    mine.open?.close();
    noteTrail($, "socket", `helper ended: ${ended ?? "it stopped"}`);
    launchListener($, false);
    // devcorner counts no chat by its sockets: the chat's held request keeps
    // it online, or, with the chat let go since, sockets that say none hear.
    // It says so too where another window took the chat while this one was off
    // its network, which a look finds: the chat is this one's again
    // (`takeChatBack`), or it is refused here.
    const unheard = ended === "no-mirror";
    if (unheard && mirror !== null) {
      mirror.unheard = true;
      void mirrorPost($, { look: true }).catch(() => undefined);
    }
    // A node with no WebSocket of its own is no node for it; any other end
    // (a refused token, a conversation devcorner does not know) is tried
    // again after a while.
    if (ended === "no-websocket") listenNode = null;
    if (!unheard)
      listenFellBack = ended === "no-websocket" ? "no-node" : "ended";
    try {
      listenAfter = unheard ? 0 : (await $.clock.now()) + WAIT_RETRY_MS;
      if (life !== sessionNo || (await superseded($))) return;
      askIn($, 0, true);
    } catch {
      // The module unloaded with it: nothing is left to ask.
    }
  };
  /** Takes the helper as stuck once it said nothing for `LISTEN_SILENT_MS` past `after`, its own wait. Over once its sockets open, so an idle window keeps no timer. */
  const awaitLine = (after: number): void => {
    mine.due?.cancel();
    mine.due = $.clock.after(after + LISTEN_SILENT_MS, () => {
      mine.stop();
      void over("it said nothing");
    });
  };
  awaitLine(0);
  void (async () => {
    let pending = "";
    let ended: string | null = null;
    try {
      // `return()` on the stream kills the child (the runtime's contract
      // for `$.process.spawn`); leaving this loop does too, so one stopped
      // whose `return()` waited behind a pending read ends at its next line.
      for await (const chunk of stream) {
        if (listener !== mine) break;
        if (chunk.stream !== "stdout") continue;
        pending += chunk.text;
        let at: number;
        while ((at = pending.indexOf("\n")) >= 0) {
          const line = pending.slice(0, at);
          pending = pending.slice(at + 1);
          const said = readListenLine(line);
          if (said?.kind === "down") awaitLine(said.retry);
          else if (said?.kind === "connected") mine.due?.cancel();
          ended = (await heardListen($, said, mine)) ?? ended;
        }
      }
    } catch {
      // It could not start: the held request takes over below.
    }
    await over(ended);
  })();
  return true;
}

/** What `reads` gave, or why it gave nothing: it failed, or had no answer within `LISTEN_READY_MS`. */
async function readied<T extends object>(
  $: Engine,
  reads: Promise<T>,
): Promise<T | { failed: string }> {
  const got = await answerOf<T | { failed: string }>(
    $,
    reads.catch((error: unknown) => ({ failed: trailWhy(error) })),
    LISTEN_READY_MS,
  );
  return got ?? { failed: "no answer" };
}

/** What the helper is started with: the node that runs it, the plugin's folder, and what it reads on standard input; or why this window starts none, undefined for one it does not say (no hook token, no folder). */
async function listenWith(
  $: Engine,
  mirrors: boolean,
): Promise<
  | { node: string; root: string; input: string }
  | { why: ListenFallback | undefined }
> {
  const token = (await tokenOf($))?.token;
  const root: unknown = $.plugin.root;
  if (!token || typeof root !== "string" || root === "")
    return { why: undefined };
  const node = await listenNodeOf($);
  if (node === null) return { why: "no-node" };
  const conversation = await $.session.id();
  const computer = await computerOn($);
  const input = JSON.stringify({
    base: await baseOf($),
    token,
    conversation,
    cursors: await read($, cursors),
    ...(computer !== null ? { computer } : {}),
    ...(mirrors ? { mirror: { generation: GENERATION } } : {}),
  });
  return { node, root, input };
}

/** Keeps why the window holds no socket of its own, to say once in this load, and answers false. */
function fellBack(why: ListenFallback): false {
  if (!listenTold.has(why)) listenFellBack = why;
  return false;
}

/** Stops the window's helper, which closes its sockets. */
function stopListening(): void {
  const was = listener;
  listener = null;
  was?.due?.cancel();
  was?.open?.close();
  was?.stop();
}

/** The helper's sockets are open: what waits on the page may leave its waiting to them until they are lost or let go. */
function socketsOpen(of: NonNullable<typeof listener>): void {
  if (of.open !== undefined) return;
  let close = () => {};
  const deaf = new Promise<void>((done) => (close = done));
  of.open = {
    deaf,
    close: () => {
      of.open = undefined;
      close();
    },
  };
}

/**
 * Hands the window to the held request for a while, as a helper that ended
 * does: a socket tells of what the page asks once, and a held request tells
 * of it again each time it opens. In a turn the socket stays, since the
 * turn's next beat asks again.
 */
async function leaveSockets($: Engine): Promise<void> {
  if (listener === null || (mirror !== null && mirror.key !== null)) return;
  stopListening();
  listenAfter = (await $.clock.now()) + WAIT_RETRY_MS;
  askIn($, 0, true);
}

/**
 * One line the helper printed (hooks/listen.mjs), read: it ends and why,
 * its sockets are open (`connected`, how many, and how many of those it was
 * given were refused) or lost for a while (`down`, why, and in how many ms it
 * tries again), or a frame one was sent, read as a held request's answer is (`readHeld`).
 * Null for anything else.
 */
export type ListenLine =
  | { kind: "end"; why: string }
  | { kind: "connected"; open: number; missing: number }
  | { kind: "down"; why: string; retry: number }
  | { kind: "frame"; held: Held };

export function readListenLine(line: string): ListenLine | null {
  let said: Record<string, unknown>;
  try {
    said = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (said === null || typeof said !== "object") return null;
  if (typeof said.end === "string") return { kind: "end", why: said.end };
  if (said.connected !== undefined)
    return {
      kind: "connected",
      open: Number(said.connected) || 0,
      missing: Number(said.missing) || 0,
    };
  if (said.down !== undefined)
    return {
      kind: "down",
      why: String(said.down),
      retry: Number(said.retry) || 0,
    };
  if (said.frame !== undefined)
    return { kind: "frame", held: readHeld(JSON.stringify(said.frame)) };
  return null;
}

/** A line of the helper's as the trail keeps it: what its sockets came to, or the frame, ids only. */
function listenSaid(said: Exclude<ListenLine, { kind: "end" }>): string {
  if (said.kind === "frame") return heldSaid(said.held);
  if (said.kind === "down")
    return `lost (${said.why}), again in ${said.retry} ms`;
  return said.missing > 0
    ? `${said.open} open, ${said.missing} refused`
    : `${said.open} open`;
}

/**
 * One line the helper printed, acted on while it is this module's helper.
 * What the mirrored chat's page asks is heard at once, in a turn too
 * (`heardPage`): a `{stop}` heard in a turn is answered by that post, which
 * devcorner refuses. Any other frame is taken as a held request's answer is
 * (`actOn`) while the window is idle, and the rest wait for the turn's end,
 * whose Status reads them. Back after
 * a gap (a deploy closes every socket), what came meanwhile that no frame
 * tells as a socket opens (a notice, a reload ask) is read in one light
 * Status, which wakes for mail as an ask does. The trail of a window that
 * mirrors a chat keeps each change of its sockets and each frame. Answers
 * why, when the line says the helper ends, else null.
 */
async function heardListen(
  $: Engine,
  said: ListenLine | null,
  from: NonNullable<typeof listener>,
): Promise<string | null> {
  if (said?.kind === "end") return said.why;
  if (said === null || listener !== from) return null;
  try {
    noteTrail($, "socket", listenSaid(said));
    if (said.kind === "down") {
      from.lost = true;
      from.open?.close();
      launchListener($, false);
      if (mirror !== null) await mirrorReached($, false);
      return null;
    }
    const idle = (await read($, turn)) === null;
    // Stopped meanwhile (the conversation ended): what it says is not for
    // the one the window is in now.
    if ((await superseded($)) || listener !== from) return null;
    if (said.kind === "connected") {
      socketsOpen(from);
      launchListener($, true);
      if (mirror !== null) await mirrorReached($, true);
      if (from.lost && idle) void ask($, undefined, true);
      from.lost = false;
      stay.starting = false;
      void rejoinDue($);
      return null;
    }
    const { held } = said;
    if (held.kind === "chat" || (held.kind === "stop" && !idle)) {
      trace.askedAt ??= await $.clock.now();
      await heardPage($, held);
    } else if (idle) await actOn($, held);
  } catch {
    /* stay silent */
  }
  return null;
}

/**
 * Keeps asking: nothing while the window's own sockets hear for it
 * (`listen`), else the held request where it may be tried, else the poll in
 * `ms`. Never the held request while a wake's turn has not begun (`wokeAt`,
 * dc-t204): it would hand back at once a message that came meanwhile.
 */
async function carryOn($: Engine, ms: number): Promise<void> {
  const now = await $.clock.now();
  if (await listen($, now)) return;
  if (!settling(now) && now >= holdAfter) void hold($);
  // The held request is what it waits for: the poll in between asks the
  // light status, since nothing changed while it waits.
  else askIn($, ms, true);
}

/**
 * Submits `text` as the person's own prompt (`/dc <words>`, `/dc setup`),
 * once the `command.run` hook that asked has returned (dc-t226). Claude Code
 * refuses a prompt submitted from inside that hook, since it would wait on
 * the turn the hook holds, and a local command raises no `turn.complete` to
 * submit from: a timer due at once fires after the command answered, with
 * the session idle, and its prompt starts its turn then, interactive or
 * `-p`. Until that turn begins no wake goes (`wokeAt`): its prompt hook hands
 * over what waits. A refusal is said on a toast, since the command already
 * answered that it is asking.
 */
function askDevcorner($: Engine, text: string): void {
  $.clock.after(0, async () => {
    try {
      wokeAt = await $.clock.now();
      // The person's own words: its turn is theirs, not a wake's.
      waking = null;
      const entered = await $.prompt.submit({ text, asUser: true });
      // Dropped (a Stop in the window stands) it begins no turn either.
      if (entered.drop !== undefined) {
        wokeAt = null;
        $.ui.toast(`dc: could not ask devcorner: ${entered.drop}`);
      }
    } catch (error) {
      wokeAt = null;
      const why = error instanceof Error ? error.message : String(error);
      $.ui.toast(`dc: could not ask devcorner: ${why}`);
    }
  });
}

/**
 * Asks devcorner again in `ms`, in place of any ask already set; a `light`
 * ask reads the session part alone, as a timer does.
 */
function askIn($: Engine, ms: number, light = false): void {
  timer?.cancel();
  timer = $.clock.after(ms, () => void ask($, undefined, light));
}

function stopAsking(): void {
  epoch++;
  timer?.cancel();
  timer = undefined;
}

/**
 * Whether a newer copy of the plugin loaded in this window since this one
 * (`generation`, which each copy's start names itself in): Claude Code stops
 * a copy's `$.clock.every` at a reload, but a `$.clock.after` loop runs on
 * until the hooks in flight settle, so a copy a reload replaced would keep
 * asking devcorner and holding requests for the window. Such a copy lets go
 * of its asking, its fresh marker and its mirror, sending nothing more.
 */
async function superseded($: Engine): Promise<boolean> {
  const newest = await read($, generation).catch(() => null);
  if (newest === null || newest === GENERATION) return false;
  stopAsking();
  stopFresh();
  stopListening();
  stopBrowseHelpers();
  if (mirror !== null) {
    leaveMirror();
    mirror = null;
  }
  // That copy sends what they owed (`takeOwed`).
  for (const left of leftOwing.values()) left.retry?.cancel();
  leftOwing.clear();
  return true;
}

/** This window's own key, once this copy read or made it: it outlives the conversations of the window. */
let ownKey: string | null = null;

/**
 * This window's own key, made by the first copy that needs it. Its atom
 * (`windowKey`) hands it to the copy a reload loads, and is one
 * conversation's, so each conversation is given it again.
 */
async function windowKeyOf($: Engine): Promise<string> {
  const kept = await read($, windowKey).catch(() => null);
  ownKey ??= kept ?? randomKey();
  const key = ownKey;
  if (kept !== key) await update($, windowKey, () => key).catch(() => {});
  return key;
}

/**
 * When the window came to the conversation of its stay `of`, as an opening
 * says it: by devcorner's clock once devcorner answered one (`openedAt`), else
 * how long ago it was by this machine's, taken as it is first asked for
 * (`cameAt`). So a clock set back here moves no window before another. The
 * atoms hand both to the copy a reload loads, which came to it no later.
 */
async function cameTo(
  $: Engine,
  of: Stay,
): Promise<{ openedAt: number } | { openedAgo: number }> {
  if (of.openedAt !== null) return { openedAt: of.openedAt };
  const now = await $.clock.now();
  const at = (of.cameAt ??= now);
  if (of === stay) await update($, cameAt, () => at).catch(() => {});
  return { openedAgo: Math.max(0, now - at) };
}

/** Keeps the moment devcorner answered an opening of the stay `of` with (`cameTo`). A devcorner that answers none is told how long ago each time. */
async function keepOpenedAt($: Engine, of: Stay, body: unknown): Promise<void> {
  const at = (body as { openedAt?: unknown } | null)?.openedAt;
  if (typeof at !== "number") return;
  of.openedAt = at;
  if (of === stay) await update($, openedAt, () => at).catch(() => {});
}

/**
 * What a window chat's opening or rejoin binds the chat to: this copy of the
 * plugin and this window's own key, so devcorner counts no other copy for
 * it and takes the chat back when this window comes back under a new
 * conversation; and when the window came to its conversation, by which
 * devcorner says which of two windows on one has the chat (src/hub/
 * laptop-chats.ts `laterWindow`).
 */
async function boundTo($: Engine, of: Stay): Promise<ChatBound> {
  return {
    generation: GENERATION,
    windowKey: await windowKeyOf($),
    ...(await cameTo($, of)),
  };
}

/** `boundTo` of a chat its person asks for in this window now, as if they came to its conversation now: kept once devcorner opened it (`keepOpenedAt`). */
const boundNow = async ($: Engine): Promise<ChatBound> => ({
  generation: GENERATION,
  windowKey: await windowKeyOf($),
  openedAgo: 0,
});

/**
 * What a held request says of the window chat this window mirrors: this
 * copy, and the turn it still owes devcorner, its turn under way or the
 * first whose posts have not gone yet (its end among them). A turn devcorner
 * still has under way that the window no longer owes ended here with its
 * end lost on the way, which devcorner then says on the page.
 */
function mirrorSaid(): { generation: string; turn: string | null } | null {
  if (mirror === null) return null;
  return {
    generation: GENERATION,
    turn:
      mirror.key ??
      mirror.unsent.find((payload) => payload.turn !== null)?.turn ??
      null,
  };
}

// While a turn runs, nothing above asks devcorner, and the prompt hooks ask
// only when the marker says something waits. So the marker is kept fresh:
// Status is asked every EVERY_MS while the turn runs, and a message sent
// mid-turn reaches the next tool call's hook.
// Where no marker is kept (`keepsMarker`: no file to name it, or a plain -p
// run that draws nowhere) the hooks ask as before, and nothing is asked.
let turnTimer: Timer | undefined;

async function keepFresh($: Engine): Promise<void> {
  if (!(await keepsMarker($).catch(() => false))) {
    // A marker kept while something drew the session is marked unknown.
    await markWaiting($, null, ++learnt);
    return;
  }
  stopFresh();
  turnTimer = $.clock.after(EVERY_MS, () => {
    turnTimer = undefined;
    void (async () => {
      // The timer paces it; refresh's own throttle would skip a tick. A
      // timer set as the turn ended finds it over and stops.
      if ((await read($, turn).catch(() => null)) === null) return;
      if (await superseded($)) return;
      // A light read: a turn's timer keeps the marker and the
      // session's line fresh, and the row's rest waits for the turn's end.
      await refresh($, true, {}, true);
      await keepFresh($);
    })();
  });
}

function stopFresh(): void {
  turnTimer?.cancel();
  turnTimer = undefined;
}

/**
 * Starts asking, where a person could see a wake: never in a plain -p run.
 * It asks Status first, which says whether there is a session to hold for,
 * unless a failure keeps devcorner alone for a while.
 */
async function startAsking($: Engine, given?: Read): Promise<void> {
  try {
    if (await draws($)) {
      stopAsking();
      const wait = askAfter - (await $.clock.now());
      if (wait > 0) askIn($, wait, true);
      else void ask($, given);
    }
  } catch {
    /* stay silent */
  }
}

/**
 * The Status the idle asking goes by: one that gave no answer within
 * `ASK_READY_MS` is one devcorner did not answer, asked for again after a
 * wait (`ask`), since nothing else hears for the window meanwhile.
 */
async function askedStatus($: Engine, light = false): Promise<Read> {
  const got = await answerOf<Read | undefined>(
    $,
    refresh($, true, {}, light),
    ASK_READY_MS,
  );
  return got ?? { problem: "no answer", down: true, retryIn: null };
}

async function ask($: Engine, given?: Read, light = false): Promise<void> {
  timer = undefined;
  const life = sessionNo;
  try {
    // A running turn is handed its messages by the hooks; its end asks again.
    // (turn.start cancels the timer; this holds one already firing, or set by
    // a reload mid-turn.) Its chat's page is heard in the turn all the same.
    if ((await read($, turn)) !== null) {
      if (mirror === null || (await superseded($))) return;
      const now = await $.clock.now();
      // A helper that ended in the turn is started again once it may be; until
      // then the turn's beat hears for the page.
      if (!(await listen($, now)) && now < listenAfter)
        askIn($, listenAfter - now, true);
      return;
    }
    if (await superseded($)) return;
    // This ask goes by its own read, never by another that ran beside it.
    const got = given ?? (await askedStatus($, light));
    // Its session ended as it read (Claude Code stops a window's helper, whose
    // end asks, just before its session): nothing hears for it any more.
    if (life !== sessionNo) return;
    const s = got.status ?? got.light;
    if (!s) {
      launchNotice(
        $,
        "dc: Cannot verify message delivery for this checkout. See /dc.",
      );
      const { retryIn } = got;
      if (retryIn !== null) {
        // devcorner is updating: asked again when it said, with no failure
        // counted.
        askAfter = (await $.clock.now()) + retryIn;
        askIn($, retryIn, true);
      } else if (got.down) {
        // Sooner while the conversation's chat waits for devcorner
        // (`rejoinDue`), as a hold that got no answer is asked again.
        const wait =
          mirror === null && !stay.settled
            ? backoff(++failures, MIRROR_RETRY_MS, WAIT_RETRY_MS)
            : backoff(++failures);
        askAfter = (await $.clock.now()) + wait;
        askIn($, wait, true);
      }
      return;
    }
    failures = 0;
    askAfter = 0;
    // devcorner answers: the chat it could not be asked for comes first, and
    // the asking starts again with it (`mirrorOpened`).
    if (stay.due) {
      await rejoinDue($);
      if (life !== sessionNo || mirror !== null) return;
    }
    const step = nextStep(s, await wokenFor($));
    if (step === null) {
      launchNotice(
        $,
        "dc: Idle wakes are unavailable for this conversation. See /dc.",
      );
      return;
    }
    if (directed && !directed.wakes) {
      launchNotice(
        $,
        "dc: Idle wakes are off. Messages wait for your next prompt.",
      );
    }
    const now = await $.clock.now();
    // A status that says a page message waits for this window's chat opens
    // the held request at once, once for each mark: the mark's stamp tells a
    // new word from the same one answered again, which falls back to the
    // ordinary backoff below rather than spinning a hold at every poll. The
    // hold is what says the chat, and its frame fetches the words.
    const cue =
      s.waitingChat && typeof s.waitingChatAt === "number"
        ? `${s.waitingChat}:${s.waitingChatAt}`
        : null;
    if (cue === null) cuedMark = null;
    if (
      "after" in step &&
      mirror !== null &&
      cue !== null &&
      cue !== cuedMark &&
      !settling(now)
    ) {
      cuedMark = cue;
      holdAfter = 0;
      quick = 0;
      trace.askedAt ??= now;
      // Its own sockets, open already, tell of it no more: it looks itself.
      if (listener?.open !== undefined) {
        noteTrail($, "poll", `words wait for ${s.waitingChat}: looks now`);
        await heardPage($);
        return;
      }
      noteTrail($, "poll", `words wait for ${s.waitingChat}: holds now`);
      void hold($);
      return;
    }
    if ("after" in step) {
      await carryOn($, step.after);
      return;
    }
    if (directed && !directed.wakes) {
      // Move only the local listener cursor. The prompt hook still has
      // the message to hand over when the person starts the next turn.
      await update($, woke, () => step.wake);
      await update($, cursors, (kept) => withCursor(kept, step.wake));
      $.ui.toast(noticeToast(step.wake));
      await carryOn($, IDLE_MS);
      return;
    }
    // A wake submitted a moment ago has not begun its turn yet: that turn's
    // prompt hook hands over whatever waits then, this message too, so no
    // second wake goes before it (dc-t204). Asked again in a while, or at
    // the turn's end: one that never began is still owed.
    if (settling(now) || wakeKept()) {
      askIn($, WAITING_MS);
      return;
    }
    // Never over what the person is typing: their own prompt's hook hands
    // the message over, and if they leave the draft, the next ask wakes.
    // Nor while a command from the page runs alone: a switch it asks the
    // page about holds its turn until the person answers there; nor while a
    // shell line from the page runs, which runs alone.
    const draft = await $.prompt.read();
    if (
      draft.text.trim() === "" &&
      (await read($, turn)) === null &&
      commandFromPage === null &&
      shellFromPage === null &&
      // A copy a reload loaded as this one read Status asks for itself.
      !(await superseded($)) &&
      // Another ask beside this one may have submitted it since: nothing is
      // awaited from here to the submit.
      !settling(now) &&
      !wakeKept()
    ) {
      // The session, or the conversation with none (dc-t312): `nextStep`
      // woke for one of them.
      const woken = wokenOf(s)!;
      wokeAt = now;
      const mine = { for: step.wake, entered: false, waited: false };
      waking = mine;
      $.ui.toast(wakeToast(woken));
      // A wake refused starts no turn: the next turn is not the wake's. One
      // Claude Code drops (a Stop in the window stands) never begins one, so
      // it is passed over, the held request opens again at the next ask, a
      // window chat's page heard meanwhile, and the message waits for the next
      // prompt's hook, or wakes the window again once its person entered
      // something that began no turn (`takesAgain`). One that failed is still
      // owed, at the next ask.
      $.prompt.submit({ text: wakePrompt(woken) }).then(
        (entered) => {
          mine.entered = true;
          if (entered.drop === undefined) wakeRefused = null;
          if (entered.drop === undefined || waking !== mine) return;
          wakeOver($);
          wakeRefused = step.wake;
          $.ui.toast(`dc: Claude Code refused the wake: ${entered.drop}`);
        },
        () => {
          if (waking === mine) wakeOver($);
        },
      );
      void update($, cursors, (kept) => withCursor(kept, step.wake)).catch(
        () => {},
      );
    }
    // The poll, not the held request, until the turn begins: the held
    // request would hand back at once a message that came meanwhile.
    askIn($, WAITING_MS);
  } catch {
    /* stay silent */
  }
}

/**
 * What the status line reads of the account's limits, cut to the two windows:
 * the percentages and their reset times, nothing else. Null with none.
 */
export function capacityBody(
  limits: readonly { kind: string; percentUsed: number; resetsAt?: string }[],
): Record<string, { used_percentage: number; resets_at?: number }> | null {
  const out: Record<string, { used_percentage: number; resets_at?: number }> =
    {};
  for (const l of limits) {
    if (l.kind !== "five_hour" && l.kind !== "seven_day") continue;
    const at = l.resetsAt ? Date.parse(l.resetsAt) : NaN;
    out[l.kind] = {
      used_percentage: l.percentUsed,
      ...(Number.isNaN(at) ? {} : { resets_at: Math.round(at / 1000) }),
    };
  }
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * At most one report every CAPACITY_EVERY_MS, and none for a minute after a
 * failure. A reading that arrives inside the wait is kept (the latest only)
 * and sent when the wait ends, so the last reading before a quiet spell is not
 * lost.
 */
const CAPACITY_EVERY_MS = 30_000;
let capacityNext = 0;
let capacityPending: Record<
  string,
  { used_percentage: number; resets_at?: number }
> | null = null;
let capacityTimer: Timer | null = null;

/** A rate-limit window as the engine reports it. */
type Limit = { kind: string; percentUsed: number; resetsAt?: string };

/**
 * Keeps the latest reading and sends it now, or when the throttle opens. With
 * no token, as in a cloud session, nothing is sent: a devcorner call carries
 * the reading instead (`carriedCapacity`).
 */
async function reportCapacity(
  $: Engine,
  limits: readonly Limit[],
): Promise<void> {
  try {
    if (!(await tokenOf($))) return;
    const body = capacityBody(limits);
    if (!body) return;
    capacityPending = body;
    await flushCapacity($);
  } catch {
    /* stay silent */
  }
}

async function flushCapacity($: Engine): Promise<void> {
  let body: typeof capacityPending = null;
  try {
    const token = (await tokenOf($))?.token;
    if (!capacityPending || !token) return;
    const at = await $.clock.now();
    if (at < capacityNext) {
      capacityTimer ??= $.clock.after(capacityNext - at + 50, () => {
        capacityTimer = null;
        void flushCapacity($);
      });
      return;
    }
    body = capacityPending;
    capacityPending = null;
    capacityNext = at + CAPACITY_EVERY_MS;
    const base = await baseOf($);
    const res = await $.http.fetch(`${base}/mcp/hooks/claude-code`, {
      method: "POST",
      headers: hookHeaders(token),
      body: JSON.stringify(capacityEvent(await $.session.id(), body)),
    });
    if (!res.ok) {
      capacityNext = at + DOWN_MS;
      if (body) capacityPending ??= body;
    }
  } catch {
    if (body) capacityPending ??= body;
    try {
      capacityNext = (await $.clock.now()) + DOWN_MS;
    } catch {
      /* stay silent */
    }
  }
}

/**
 * A reading as a devcorner call carries it (dc-t221): each window's percent and
 * reset time, and when the module read them, nothing else. A cloud session
 * passes it to devcorner as it is.
 */
export type CapacityReading = {
  five_hour?: { percent: number; resets_at?: string };
  seven_day?: { percent: number; resets_at?: string };
  read_at: string;
};

/** The two windows of the engine's limits as a call carries them; null with neither. */
export function capacityReading(
  limits: readonly Limit[],
  nowMs: number,
): CapacityReading | null {
  const out: CapacityReading = { read_at: new Date(nowMs).toISOString() };
  for (const l of limits) {
    if (l.kind !== "five_hour" && l.kind !== "seven_day") continue;
    const at = l.resetsAt ? Date.parse(l.resetsAt) : NaN;
    out[l.kind] = {
      percent: l.percentUsed,
      ...(Number.isNaN(at) ? {} : { resets_at: new Date(at).toISOString() }),
    };
  }
  return out.five_hour || out.seven_day ? out : null;
}

/**
 * When a reading is due, the person's rule (dc-c361), as devcorner holds it
 * (`capacityDue` in src/registry/claude-accounts.ts, its numbers in
 * src/hub/capacity-report.ts): ten minutes after the last one carried, or
 * sooner when a window moved five points or more, crossed 80% or 95% either
 * way, began anew or appeared or went. The plugin imports nothing of
 * devcorner's, so the numbers are copied here.
 */
export const DUE_EVERY_MS = 10 * 60_000;
export const DUE_POINTS = 5;
export const DUE_THRESHOLDS: readonly number[] = [80, 95];
/** Two reset times this close are one window's. */
const SAME_WINDOW_MS = 60_000;

export function capacityDue(
  last: CapacityReading | null,
  next: CapacityReading,
): boolean {
  if (last === null) return true;
  const was = Date.parse(last.read_at);
  const now = Date.parse(next.read_at);
  if (now <= was) return false;
  if (now - was >= DUE_EVERY_MS) return true;
  return (
    windowMoved(last.five_hour, next.five_hour) ||
    windowMoved(last.seven_day, next.seven_day)
  );
}

function windowMoved(
  a: CapacityReading["five_hour"],
  b: CapacityReading["five_hour"],
): boolean {
  if (!a || !b) return a !== b;
  if (Math.abs(b.percent - a.percent) >= DUE_POINTS) return true;
  if (DUE_THRESHOLDS.some((t) => a.percent < t !== b.percent < t)) return true;
  if (!a.resets_at || !b.resets_at) return a.resets_at !== b.resets_at;
  return (
    Math.abs(Date.parse(a.resets_at) - Date.parse(b.resets_at)) > SAME_WINDOW_MS
  );
}

/**
 * devcorner's tools that carry a cloud session's reading (dc-t221): start,
 * check, note, finish and usage, on a server named for devcorner, as a
 * person's connector or this plugin's own server is (`mcp__Devcorner__check`,
 * `mcp__plugin_devcorner_devcorner__check`). Of usage, only its run_account.
 */
export const CARRIER =
  /^mcp__[\w-]*devcorner[\w-]*__(start|check|note|finish|usage)$/i;

/**
 * devcorner's workspace tool, whose connect_plugin the plugin fills with this
 * machine's code (dc-t224), on a server named for devcorner, as `CARRIER`'s.
 */
export const SIGNER = /^mcp__[\w-]*devcorner[\w-]*__workspace$/i;

/** The last reading a call carried out, which the next is due against. */
let capacityCarried: CapacityReading | null = null;
/**
 * A call that carried a reading was refused (a permission check, a rule):
 * no call of this session carries one again, so none is refused for it.
 */
let capacityRefused = false;

/** A devcorner call as the `tool.call` hook sees it: the tool and its arguments. */
type CarrierCall = { tool: string; action?: unknown; capacity?: unknown };

/**
 * The reading a devcorner call is to carry, or null (dc-t221). Only in a
 * cloud session (CLAUDE_CODE_REMOTE, which Claude Code sets there) with no
 * token, since one holds no credential (dc-t141): with a token the module
 * posts `Capacity` itself. The windows are the ones the session's last answer
 * reported ($.session.usage()), which a call always follows, so even a
 * session's first call has them. Only when one is due against the last a
 * call carried, and never over one the agent passed itself. The reading is
 * taken as carried as it is chosen, with the one it replaced, so calls made
 * beside it carry none. Null on any failure, so the call goes out as the
 * agent made it.
 */
async function carriedCapacity(
  $: Engine,
  call: CarrierCall,
): Promise<{
  reading: CapacityReading;
  before: CapacityReading | null;
} | null> {
  try {
    if (capacityRefused) return null;
    // Blank is no reading, as devcorner takes it, so the plugin's goes.
    const own = call.capacity;
    if (own != null && !(typeof own === "string" && !own.trim())) return null;
    if (/__usage$/i.test(call.tool) && call.action !== "run_account") {
      return null;
    }
    if (await tokenOf($)) return null;
    if (!(await inCloud($))) return null;
    const reading = capacityReading(
      (await $.session.usage()).rateLimits,
      await $.clock.now(),
    );
    const before = capacityCarried;
    if (!reading || !capacityDue(before, reading)) return null;
    capacityCarried = reading;
    return { reading, before };
  } catch {
    return null;
  }
}

/**
 * The research tools devcorner points to earlier work before: a web search,
 * a page fetch and a subagent's spawn. The hook route's Recall answers the
 * work of the person's an agent should read before it researches again, or
 * nothing, and never the same item twice in one context window.
 */
export const RECALL_WEB = /^(?:WebSearch|WebFetch)$/;

/** How long a spawn waits for the answer before the subagent starts without it. */
export const RECALL_WAIT_MS = 2_000;
/** How long a web tool's result waits for an answer still on its way once the tool is done. */
export const RECALL_AFTER_MS = 500;
/** How long no Recall or Memory is asked after one failed: devcorner down, refused, or too many. */
export const RECALL_BACKOFF_MS = 60_000;
/** The most of any one field of a tool's input sent, in characters. */
export const RECALL_FIELD_MAX = 2_000;

/**
 * Agent types spawned with no line: devcorner's own worker, which starts its
 * run from devcorner itself, a fork, which shares its parent's context, and
 * Claude Code's status line setup, which edits one settings file from a fixed
 * brief and researches nothing. Any other Agent call is recalled for.
 */
const NO_RECALL_AGENT =
  /^(?:(?:[\w-]+:)?devcorner:worker|fork|statusline-setup)$/i;

/** No Recall or Memory is asked before this time, after one failed. */
let recallQuietUntil = 0;
/** The tool calls with a Recall on its way, by tool_use_id: each call asks its own. */
const recalling = new Set<string>();

/** A line devcorner answered, with the ids of the items it points to. */
interface Recalled {
  line: string;
  items: string[];
}

const field = (value: unknown): string | null =>
  typeof value === "string" && value.trim()
    ? value.slice(0, RECALL_FIELD_MAX)
    : null;

/**
 * What a Recall sends of a tool call: the tool and the input devcorner
 * searches by, each field cut to RECALL_FIELD_MAX. Null for a call it does
 * not recall for: another tool, an agent type in NO_RECALL_AGENT, or one with
 * nothing to search by. Nothing of it is stored.
 */
export function recallInput(call: {
  tool: string;
  [argument: string]: unknown;
}): { tool: string; input: Record<string, string> } | null {
  const fields = (names: string[]) => {
    const input: Record<string, string> = {};
    for (const name of names) {
      const value = field(call[name]);
      if (value !== null) input[name] = value;
    }
    return Object.keys(input).length > 0 ? { tool: call.tool, input } : null;
  };
  if (call.tool === "WebSearch") return fields(["query"]);
  if (call.tool === "WebFetch") return fields(["url", "prompt"]);
  if (call.tool !== "Agent") return null;
  const type = call.subagent_type;
  if (typeof type === "string" && NO_RECALL_AGENT.test(type.trim())) {
    return null;
  }
  return fields(["description", "prompt"]);
}

/**
 * Asks devcorner for the earlier work a research tool call should be pointed
 * to: its line and item ids, or null for none. Nothing is marked seen by the
 * ask: an item counts as seen in a window only once a result of that window
 * carried it (`deliver`). Fails open: no token, a call already asking, a
 * minute after a failure, or any error, and the answer is null, so the call
 * goes on as the agent made it.
 */
async function recallFor(
  $: Engine,
  call: { tool: string; tool_use_id?: string; agentId?: string },
): Promise<Recalled | null> {
  const key = call.tool_use_id ?? "";
  let mine = false;
  try {
    const asked = recallInput(call as Parameters<typeof recallInput>[0]);
    if (asked === null || (key !== "" && recalling.has(key))) return null;
    if ((await $.clock.now()) < recallQuietUntil) return null;
    const held = await tokenOf($);
    if (!held) return null;
    if (key !== "") {
      recalling.add(key);
      mine = true;
    }
    return await askLine(
      $,
      held.token,
      recallEvent(await $.session.id(), call, asked),
    );
  } catch {
    await quietRecalls($);
    return null;
  } finally {
    if (mine) recalling.delete(key);
  }
}

/**
 * Posts one ask of the hook route's that devcorner answers with a line for
 * the model and the ids it points to (`Recall`, `Memory`), with this
 * machine's token and the folder's repo: the line and its ids, or null when
 * devcorner has nothing to add or refused. A refusal other than of a bad
 * input quiets every ask for RECALL_BACKOFF_MS; a failure throws, for the
 * caller to quiet them.
 */
async function askLine(
  $: Engine,
  token: string,
  body: Record<string, unknown>,
): Promise<Recalled | null> {
  const res = await postHook($, token, body);
  // A devcorner from before the event answers 204, with nothing.
  if (res.status === 204) return null;
  if (!res.ok) {
    // A refused input is this call's alone; anything else waits a minute.
    if (res.status !== 400) await quietRecalls($);
    return null;
  }
  const answer = JSON.parse(res.text) as {
    context?: unknown;
    items?: unknown;
  };
  if (typeof answer?.context !== "string" || !answer.context.trim()) {
    return null;
  }
  const items = Array.isArray(answer.items)
    ? answer.items.filter((item): item is string => typeof item === "string")
    : [];
  return { line: answer.context, items };
}

/** Posts a hook route event with this machine's token and the folder's repo, as `Recall` and `Memory` send them. */
async function postHook(
  $: Engine,
  token: string,
  body: Record<string, unknown>,
) {
  const repo = await repoIn($, await $.session.cwd()).catch(() => undefined);
  return $.http.fetch(`${await baseOf($)}/mcp/hooks/claude-code`, {
    method: "POST",
    headers: {
      ...hookHeaders(token),
      ...(repo ? { "X-Devcorner-Repo": repo } : {}),
    },
    body: JSON.stringify(body),
  });
}

/**
 * The tools an agent uses on Claude Code's own memory, its auto memory: a
 * folder of Markdown files read with Read, Grep and Glob and written with
 * Write and Edit. Its index, MEMORY.md, is loaded by Claude Code itself as a
 * conversation starts, which no hook sees.
 */
export const AUTO_MEMORY_TOOL = /^(?:Read|Grep|Glob|Write|Edit)$/;

/**
 * A path in Claude Code's auto-memory folder,
 * `~/.claude/projects/<project>/memory/`, with `~` expanded or not, a glob's
 * wildcard for the project, and either separator. A folder moved by
 * `autoMemoryDirectory` or `CLAUDE_CONFIG_DIR` is not matched.
 */
const AUTO_MEMORY_PATH =
  /(?:^|[\\/])\.claude[\\/]projects[\\/][^\\/]+[\\/]memory(?:[\\/]|$)/;

/**
 * Whether a tool call looks in Claude Code's own memory ("read": a Read of a
 * file there, a Grep whose path or glob is there, a Glob under it, its pattern
 * read from its path) or writes there ("write": a Write or an Edit of a file
 * there), else null. Only the path decides: nothing of it is sent.
 */
export function autoMemoryLookup(call: {
  tool: string;
  [argument: string]: unknown;
}): "read" | "write" | null {
  const text = (name: string) =>
    typeof call[name] === "string" ? (call[name] as string) : "";
  const inMemory = (...paths: string[]) =>
    paths.some((path) => AUTO_MEMORY_PATH.test(path));
  if (call.tool === "Read") return inMemory(text("file_path")) ? "read" : null;
  if (call.tool === "Grep") {
    return inMemory(text("path"), text("glob")) ? "read" : null;
  }
  if (call.tool === "Glob") {
    const pattern = text("pattern");
    const path = text("path");
    return inMemory(path, pattern, path && `${path}/${pattern}`)
      ? "read"
      : null;
  }
  if (call.tool === "Write" || call.tool === "Edit") {
    return inMemory(text("file_path")) ? "write" : null;
  }
  return null;
}

/**
 * The line a write or an edit in Claude Code's own memory is given, from the
 * module itself: it needs nothing of devcorner's, so it is said with no
 * token too, as in a cloud session, and never comes too late for its result.
 * Its words are `MEMORY_RULE`'s (src/hub/system-layer.ts), the entry
 * `memory` of devcorner's ways of working, which every session is given at
 * start; a module of the plugin cannot import devcorner's own, so the words
 * are here and test/memory.test.ts holds them to that one.
 */
export const LOCAL_MEMORY_LINE =
  "devcorner: Save what every session should know in devcorner `memory`, at the narrowest scope that fits. What is only true on one machine or in one folder stays out of it.";

/**
 * Asks the hook route's `Memory` for devcorner's memories at a lookup in
 * Claude Code's own memory: their line and ids, which the window is not
 * given again once a result of it carried them (`deliver`). Fails open as
 * `recallFor` does: no token, quiet after a failure, or any error, and the
 * answer is null.
 */
async function askMemory(
  $: Engine,
  call: { agentId?: string },
): Promise<Recalled | null> {
  try {
    if ((await $.clock.now()) < recallQuietUntil) return null;
    const held = await tokenOf($);
    if (!held) return null;
    return await askLine(
      $,
      held.token,
      memoryEvent(await $.session.id(), call),
    );
  } catch {
    await quietRecalls($);
    return null;
  }
}

/** The Memory asks on their way, by window: reads that run in parallel share one. */
const memoryAsks = new Map<string, Promise<Recalled | null>>();
/** The Memory answers a result has carried: a shared ask's line goes to one result. */
const memoryCarried = new WeakSet<Recalled>();

/**
 * The answer to a lookup in Claude Code's own memory, asked once for a
 * window: reads that run in parallel share the ask, and only the first result
 * that gets the answer carries its line, so a window is given devcorner's
 * memories once.
 */
function memoryFor(
  $: Engine,
  call: { agentId?: string },
): Promise<Recalled | null> {
  const window = call.agentId ?? "";
  const onWay = memoryAsks.get(window);
  if (onWay) return onWay;
  const asked = askMemory($, call).finally(() => {
    memoryAsks.delete(window);
  });
  memoryAsks.set(window, asked);
  return asked;
}

/** The answer a result is to carry, or null when another result of its window already did. */
function carryMemory(answer: Recalled | null): Recalled | null {
  if (answer === null || memoryCarried.has(answer)) return null;
  memoryCarried.add(answer);
  return answer;
}

/**
 * Tells devcorner a window's result carried these items, so that window is
 * not pointed to them again. Fire and forget, failing open: unsaid, the
 * window may be pointed to an item twice, never to none.
 */
async function delivered(
  $: Engine,
  window: string,
  items: readonly string[],
): Promise<void> {
  try {
    const held = await tokenOf($);
    if (!held || items.length === 0) return;
    await postHook(
      $,
      held.token,
      recalledEvent(await $.session.id(), window, items),
    );
  } catch {
    // Unsaid is safe.
  }
}

async function quietRecalls($: Engine): Promise<void> {
  try {
    recallQuietUntil = (await $.clock.now()) + RECALL_BACKOFF_MS;
  } catch {
    // No clock, no quiet: the next call asks again.
  }
}

/**
 * Lines that came after their web call stopped waiting, by window: nothing
 * is marked seen for them yet, so the window's next research result carries
 * them (`deliver`), and only then are they.
 */
const lateLines = new Map<string, Recalled[]>();

/**
 * How long one wait of a hook on devcorner takes at most, for every hook.
 *
 * Claude Code gives each hook 40 s of its own time (10 s in a build with a
 * JIT, `HookBudget`), and unloads a plugin for the rest of the session once
 * its hooks ran past that twice in a row. Time in a `$` call the hook made
 * itself is free, but a wait for a post another hook or a timer sent is the
 * hook's own, and on a slow or dead connection such a post takes its fetch's
 * whole 30 s, and those queued before it theirs. So a hook waits on devcorner
 * this long or less (`answerOf`), and then ends: what it still owes devcorner
 * is kept (`Mirror.unsent`, `keepOwed`) and goes on without it. A hook that is
 * itself the answer someone waits for (/dc, a permission asked on the page, the
 * subagent tool) waits in a `$` call of its own, or has one run all along
 * (`coverWait`).
 */
export const HOOK_WAIT_MS = 3_000;

/**
 * The answer a call waited for, when `asked` answered within `ms`, else null.
 * With `keep`, an answer past that is kept for the window's next result
 * (`lateLines`). The timer is stopped once the answer comes, so nothing
 * outlives the hook.
 */
function answerOf<T>(
  $: Engine,
  asked: Promise<T | null>,
  ms: number,
  keep?: (late: T) => void,
): Promise<T | null> {
  return new Promise((resolve) => {
    let done = false;
    let timer: Timer | null = null;
    const end = (answer: T | null) => {
      if (done) return;
      done = true;
      timer?.cancel();
      resolve(answer);
    };
    try {
      timer = $.clock.after(ms, () => end(null));
    } catch {
      end(null);
    }
    asked.then(
      (answer) => {
        if (!done) end(answer);
        else if (answer !== null) keep?.(answer);
      },
      () => end(null),
    );
  });
}

/**
 * Keeps a web call's late answer for its window's next result. `asked` is the
 * session count as of when the recall was asked.
 */
const keepLate = (window: string, asked: number) => {
  return (late: Recalled) => {
    // An answer that comes after its session ended is no one's.
    if (asked !== sessionNo) return;
    lateLines.set(window, [...(lateLines.get(window) ?? []), late]);
  };
};

/**
 * A tool's result with devcorner's lines after it, for the model alone: those
 * kept from earlier calls of the window's that came late, then this call's.
 * The items of every line the result carries are then marked seen for this
 * window, and no other.
 */
function deliver<R extends { deny?: unknown; context?: readonly string[] }>(
  $: Engine,
  ran: R,
  window: string,
  recalled: Recalled | null,
): R {
  if (ran.deny !== undefined) return ran;
  const carried = [
    ...(lateLines.get(window) ?? []),
    ...(recalled ? [recalled] : []),
  ];
  lateLines.delete(window);
  if (carried.length === 0) return ran;
  void delivered(
    $,
    window,
    carried.flatMap((c) => c.items),
  );
  return {
    ...ran,
    context: [...(ran.context ?? []), ...carried.map((c) => c.line)],
  };
}

// ---- Window chats ----
//
// `/dc chat` opens this window as a window chat in devcorner: each turn's
// words, live parts and reply are posted with the machine's hook token
// (ChatParts), and the person's own words typed on devcorner's page come back
// in the answer to a post, or on the held request (`{chat}`), to be typed in
// here as theirs, never over a draft and never mid-turn. Stop on the page
// aborts the turn. A tool call goes by its short
// name and a short label, or, for one of devcorner's own tools, with its
// short arguments, which devcorner reads what the call acts on from by the
// project chat's rule; its own arguments stay here, and what it went in with
// (a command, a file, an edit's diff, `toolDetail`) and what it printed
// (`keepOutput`) are sent. Nothing is mirrored until `/dc chat` in this
// window.

/**
 * What a window that mirrors a window chat is told of where its replies are
 * read: as a row of its conversation wherever its mirroring begins from none
 * (`/dc chat`, `/dc continue`, a rejoin after a restart or a resume), and
 * after each compaction while it mirrors, as the SessionStart hook's context.
 * Only what a laptop window needs on top of the chat rules devcorner gives
 * every chat, and when to title the chat, as a project chat's turn frame
 * tells its coordinator (`titleFrameLines`): the window is told no title
 * per turn, so devcorner's refusal of a title its person gave is what it
 * reads to leave theirs.
 */
export const LAPTOP_CHAT_INSTRUCTION =
  "Your replies are read in a devcorner chat, on a page or a phone, and the person may write to you from there. Write plain chat prose: short paragraphs and simple lists, no headings, no tables. Do work through devcorner's tools so it shows in the chat's tracking, and ask what is the person's to decide as a question rather than a paragraph. Keep the chat's title current: once its topic is clear, usually in your first answer, give it a title that names the topic in a few plain words with devcorner's run(action: \"title\", title), and set it again only when the topic has clearly moved on, never to reword it. Use rename only when the person asks you to name the chat, since it makes the name theirs; once devcorner says the person named it, leave its title as it is.";

/** How long a mirrored turn's parts gather before they go: the page runs about this far behind the window, plus the post. */
export const MIRROR_BATCH_MS = 250;
/** How often a mirrored turn says it still runs while nothing streams (a long tool, a permission ask): well within devcorner's two minutes before it calls the window gone. */
export const MIRROR_BEAT_MS = 30_000;
/** The most of this window's conversation an opening sends, as devcorner keeps at most that many. */
export const MAX_EXCHANGES = 100;
/** The most a tool's label holds: the tool's own first argument, cut. */
const MAX_LABEL = 120;
/** The most cells a tool call's line in a window chat gives its argument, cut at a word. */
const LINE_LABEL = 60;
/** The longest argument of a devcorner call sent for its line: longer ones (a body, a summary) name nothing it acts on. */
const LINE_ARG = 200;

/**
 * What a tool call carries for its line in a window chat: a short label of
 * its argument, or, for one of devcorner's own tools, its short arguments,
 * which go to devcorner anyway as the call itself, so devcorner names what
 * it acts on by the project chat's rule (`namedIn`, src/mcp/chat-calls.ts).
 */
export type MirrorToolInput =
  | { label: string }
  | { args: Record<string, string | number> };

/**
 * A tool call as a turn's end keeps it for the reply's line: its short name,
 * what its line carries, and what its page shows under the line when the
 * step is opened: what it went in with and what it printed.
 */
export interface MirrorTool {
  name: string;
  input: MirrorToolInput;
  /** An edit's diff, a shell call's command, a read's file (`toolDetail`); none for a call that shows none. */
  detail?: string;
  /** What it printed, as the window's terminal showed it (`toolOutput`); none while it works, and for a call that printed nothing. */
  output?: string;
}

/** A live part as devcorner's page draws a reply: text, summarised reasoning, a tool by its name. */
export type MirrorPart =
  | {
      type: "text-start" | "text-end" | "reasoning-start" | "reasoning-end";
      id: string;
    }
  | { type: "text-delta" | "reasoning-delta"; id: string; delta: string }
  | {
      type: "tool-input-available";
      toolCallId: string;
      toolName: string;
      input: MirrorToolInput;
      /** What the call went in with (`toolDetail`); none for a call that shows none. */
      detail?: string;
    }
  | {
      type: "tool-output-available";
      toolCallId: string;
      /** What the call printed, cut as the page keeps it (`toolOutput`). */
      output: string;
      isError: boolean;
    }
  /** A call of the main loop's ended with nothing to show of what it printed (`keepOutput`, `endLeftCalls`). */
  | { type: "data-tool-end"; data: { toolCallId: string } }
  /** What a foreground Bash call of the main loop's still running printed last, its last lines alone (`followOutput`). */
  | { type: "data-tool-output"; data: { toolCallId: string; output: string } }
  /** Said in each part of a turn just before its first call (`endsUnsaid`): it reports the end of every call of the main loop's, so the page names what runs. */
  | { type: "data-ends" }
  | { type: "data-ask"; data: AskState }
  | { type: "data-hold"; data: HoldState }
  | { type: "data-tasks"; data: { tasks: WindowTask[] } }
  /** The model that serves the turn, and the one the window is set to when Claude Code answered on another by itself (`tellServed`), as devcorner's `LaptopServed`. */
  | { type: "data-served"; data: ServedModel }
  /** A request of the main loop's Claude Code tries again by itself (`tellRetry`), as devcorner's `LaptopRetry`: Claude Code tells a plugin neither why nor how many tries it makes. */
  | { type: "data-retry"; data: { kind: "other"; attempt: number; of: null } }
  | ShellMark;

/**
 * What holds this window's turn in place while the page's words wait: a tool
 * call of the main loop that runs on (`command`), by its name and label, and
 * whether the page may move it to the background (a foreground Bash
 * command); or a dialog only the window answers (`dialog`), as a plan's
 * approval.
 */
export interface Hold {
  kind: "command" | "dialog";
  tool: string;
  label: string;
  background: boolean;
}

/** Where one hold of this window's stands, as devcorner's page is told (`data-hold`): holding, or over. */
export type HoldState =
  | { id: string; state: "held"; hold: Hold }
  | { id: string; state: "over" };

/** A task of this window's own list, Claude Code's checklist, as devcorner's page draws it: its words and where it stands. */
export interface WindowTask {
  text: string;
  state: "pending" | "in_progress" | "completed";
}

/** One question of the model's to its person, as the page draws it: its chip, its words, its options, each by its label (the answer) and its description. */
export interface AskQuestion {
  header: string;
  question: string;
  options: { label: string; description: string }[];
  multi: boolean;
}

/** Claude Code's own removal check behind a permission it refuses unanswered, or takes no answer from the page to (`removalCheck`): when it refuses the command, in ms, unless someone answers or presses a key in its dialog; null with no such limit, or where nothing says whether there is one (plan mode). */
export interface RemovalCheck {
  until: number | null;
}

/** What this window waits on its person for: a tool by its name and label (never its input whole), the model's questions, or the main loop's plan waiting for approval (`ExitPlanMode`), by its words; and whether only the window can answer it (a subagent's permission in a window, since a background agent's dialog there waits on the hook, one Claude Code takes no allow from a hook to, `ignoresAllow`, or any whose hook no longer waits for the page, `giveAskToWindow`). */
export type Ask =
  | {
      kind: "permission";
      tool: string;
      label: string;
      windowOnly: boolean;
      check?: RemovalCheck;
      /** The lasting Allow the window's own dialog offers (`lastingOf`), as devcorner's `LaptopChoice`: none where it offers none, or where a rule could not be taken back. */
      choices?: LastingChoice[];
      /** What the call asks to do as a person would say it, and in a line what it would do (`askWords`); a call of devcorner's own tools by its short arguments, which devcorner puts in words. */
      name?: string;
      does?: string;
      /** Set where its label or what it would do was cut, as neither says all of the call then. */
      cut?: true;
      /** Set where it writes a text its card leaves out. */
      writes?: true;
      own?: { tool: string; args: unknown };
    }
  | { kind: "question"; questions: AskQuestion[]; windowOnly: boolean }
  | { kind: "plan"; plan: string; windowOnly: boolean };

/** Where one of this window's asks stands, as devcorner's page is told (`data-ask`): `taken` once the page's answer reached its hook, before the call it settles ends; `expired` with no answer, `refused` when Claude Code itself then refused the call. */
export type AskState =
  | { id: string; state: "open"; ask: Ask }
  | { id: string; state: "taken" }
  | { id: string; state: "answered"; by: AnsweredBy; said: string }
  | { id: string; state: "expired"; refused?: true };

/** Who answered an ask: the person on the page or in the window, or their settings, which asked nobody (`arrives`). */
type AnsweredBy = "page" | "window" | "settings";

/** A lasting Allow as the page is told it: this window's own id of it, by which alone the page names it back, what it covers, that it lasts for the project on this laptop, the project's main folder, and Claude Code's own rules it keeps. */
export interface LastingChoice {
  id: string;
  covers: string;
  lasts: "project";
  place: string;
  rules: string[];
}

/** The person's answer from devcorner's page: a permission allowed or denied, or allowed for longer by the choice pressed and devcorner's id of the rule it keeps (`choice`), a plan approved (`allow`) or sent back to planning, or each question's chosen labels. */
export type PageAnswer =
  | { allow: boolean; choice?: { id: string; rule: string } }
  | { answers: string[][] };

/** This window's window chat while it mirrors one, and its turn under way. */
interface Mirror {
  /** The conversation that shows the chat (`Stay.conversation`), which each of its posts names. */
  conversation: string | null;
  /** The copy of the plugin devcorner has the chat bound to (`GENERATION`), which each of its posts names: this one, but for posts a copy before it left (`takeOwed`). */
  generation: string;
  /** The chat, as the person is shown it (me-k3). */
  thread: string;
  /**
   * Whether Claude Code runs this session in the background (`claude --bg`),
   * as its chat's opening or rejoin read it (`backgroundHere`, `ChatOpen`'s
   * `background`); null when it could not be read. Nobody watches a window
   * in a background session, so there a subagent's ask waits for the page.
   */
  background: boolean | null;
  /** The window's turn under way, by its id; null between turns. */
  turn: string | null;
  /**
   * The part of `turn` devcorner is sent, by its key: the turn's id, and
   * after a stop hook carried the turn on, a key of its own for each part
   * after it (`nextPart`), so each reply the window ended is a turn of the
   * chat's own. Null between turns.
   */
  key: string | null;
  /** How many parts of `turn` began before the one under way, which names the next one's key. */
  part: number;
  /** From a stop a stop hook carried on (`carryOnAtStop`) to the turn's next step: the reply the part under way ends with then, and how the next part begins. Null otherwise. */
  next: { answer: string; begin: NonNullable<Mirror["begin"]> } | null;
  /**
   * The turn's beginning, until it was posted: for `harness`, the short line
   * `turnWords` made of a prompt Claude Code or another plugin submitted, in
   * place of its text.
   */
  begin: {
    text: string;
    from: "window" | "page" | "wake" | "harness";
    took: string[];
    /** The images pasted with words typed in the window (`pastedImages`); none for any other beginning. */
    images: WindowImage[];
    /** When its words were typed in the window (`Begun.at`). */
    at?: number;
    /** That it is no message's: Claude Code goes on by itself with the turn its process was cut off in (`RESTARTED_LINE`). */
    goesOn?: true;
    /**
     * Each message, in order, where the turn began with several (`beginOf`).
     * The fields beside it say them all as one, for a devcorner that knows
     * no `messages`.
     */
    messages?: BeginMessage[];
  } | null;
  /** Parts gathered since the last post. */
  parts: MirrorPart[];
  /** The keys of the page's words joined to the turn (`joinPageWords`) since the last post, which the next one tells devcorner. */
  join: string[];
  /** The turn's tool calls, for its kept reply's lines. */
  tools: MirrorTool[];
  /** The turn's steps that made tool calls, each its words and how many calls, as the page drew them live (`keepStep`). */
  steps: TurnStep[];
  /** The text blocks written since the turn's last tool call: the next step's words, or the answer's. */
  said: string[];
  /** The text or reasoning block open in the stream, with its id and the response's index of it; null between blocks. */
  open: { kind: "text" | "reasoning"; id: string; index: number } | null;
  /** How many blocks the turn opened, which names the next. */
  blocks: number;
  /** The tool call whose arguments are still arriving, as JSON pieces; null when none is. */
  tool: { index: number; id: string; name: string; json: string } | null;
  /** The turn's number of its last parts posted, which names the next (`MirrorPayload.post`). */
  posted: number;
  /** This window's task list as its chat was last sent it (`windowTasks`, as JSON), so a turn sends it only when it changed. */
  tasksSent: string;
  /** This window's own commands as devcorner last took them (`windowCommands`, as JSON), so a post sends them only when they changed; null before it took any. */
  commandsSent: string | null;
  /** What runs (background commands and subagents) as devcorner last took them (`runningWork`, as JSON), so a post sends them only when they changed; null before it took any, when the next post sends them, none too. */
  runningSent: string | null;
  /** The last turn whose beginning devcorner took (its post answered), which a terminate from the page stops; null before any. */
  taken: string | null;
  /** Whether a Stop in the window held the page's words as devcorner last took a post (`tellHolds`); null before any. */
  holdsSent: boolean | null;
  /** Whether the window compacts its conversation between turns, as devcorner last took a post (`tellCompacting`): not, as the chat opens. */
  compactingSent: boolean;
  /** The model the window runs on as devcorner last took it (`ServedModel`, as JSON); null before any post said it. */
  modelTaken: string | null;
  /** The model the part of the turn under way was last told it is served on (`tellServed`, as JSON); null before any. */
  servedSaid: string | null;
  batch?: Timer;
  /**
   * The posts in flight, one after another: each waits for the one before,
   * so devcorner takes a turn's beginning, parts and end in their order.
   */
  sending: Promise<void>;
  /** The page's asks that go ahead of those (`askAhead`), one after another. */
  asking: Promise<void>;
  /** How many posts and asks of it were sent, which numbers each. */
  sent: number;
  /** The number of the newest one devcorner answered: what it says stands, whatever an older one's answer says after it. */
  heard: number;
  /** The number of the newest one answered of the part of the turn under way (`key`), which alone says whether the page stopped it. */
  heardInTurn: number;
  /** The count of speed asks (`speedAsks`) devcorner last heard this window's newest with. */
  speedHeard: number;
  /** The posts that carry something and did not reach devcorner yet, in order: each goes, as it was, before anything after it. */
  unsent: MirrorPayload[];
  /** How many of a look's own retries failed since it was asked; 0 for a look just asked (`mirrorPost` bounds them with `MIRROR_TRIES`). */
  lookTries: number;
  /** The next try of `unsent`, while one is due. */
  retry?: Timer;
  beat?: Timer;
  /** Set while the chat is still on its way back to this conversation (`chatToCome`): its posts are kept and none goes, until the rejoin is answered. */
  waits?: true;
  /** Set once devcorner said the window's own sockets keep this chat online no more than no socket does: its held request does (`listen`). */
  unheard?: true;
}

let mirror: Mirror | null = null;

/** A mirror of chat `thread` as `conversation` shows it, bound to the copy `generation`, with no turn yet. */
const newMirror = (
  conversation: string | null,
  thread: string,
  generation: string,
): Mirror => ({
  conversation,
  generation,
  thread,
  background: null,
  turn: null,
  key: null,
  part: 0,
  next: null,
  begin: null,
  parts: [],
  join: [],
  tools: [],
  steps: [],
  said: [],
  open: null,
  blocks: 0,
  tool: null,
  posted: 0,
  tasksSent: "[]",
  commandsSent: null,
  runningSent: null,
  taken: null,
  holdsSent: null,
  compactingSent: false,
  modelTaken: null,
  servedSaid: null,
  sending: Promise.resolve(),
  asking: Promise.resolve(),
  sent: 0,
  heard: 0,
  heardInTurn: 0,
  speedHeard: speedAsks,
  unsent: [],
  lookTries: 0,
});

/**
 * What the window still owes its chats' pages.
 *
 * A message of the page typed in waits in Claude Code's hands until its turn
 * begins, and a turn's posts wait in this copy's until devcorner answered
 * them. A switch (`Stay`) or a reload may come first. Then the message is
 * still asked once, in a conversation with its chat, and each post still
 * reaches the chat it is of:
 *
 * - The words typed in stay known (`typedFromPage`) through both.
 * - The posts of a chat the window left (`leftOwing`) go on as they were, under
 *   the conversation and the copy devcorner has that chat bound to, saying
 *   nothing of the window, which shows another conversation now. Once the
 *   window shows the chat again, its mirror sends them first
 *   (`mirrorOpened`).
 * - A turn that begins while its conversation's chat is still on its way back
 *   (`chatToCome`) is kept the same way, its posts waiting (`Mirror.waits`)
 *   for the rejoin's answer: taken, the mirror goes on with them; refused, the
 *   turn is no chat's and they go (`noChatCame`).
 * - Both are kept in `$.state` (`keepOwed`), all that a reload leaves of this
 *   copy, where the next one takes them over (`takeOwed`).
 */
const leftOwing = new Map<string, Mirror>();

/** Whether a mirror's posts still go: the window shows its chat, or left it with some to send. */
const owes = (m: Mirror): boolean =>
  mirror === m || leftOwing.get(m.thread) === m;

/** The mirror that keeps the main loop's turn `turnId`: the window's, or one with posts still to send (`leftOwing`); null for a turn of no chat's. */
const mirrorWith = (turnId: string): Mirror | null =>
  mirror?.turn === turnId
    ? mirror
    : ([...leftOwing.values()].find((m) => m.turn === turnId) ?? null);

/** The mirror that gathers what the main loop does now: the window's, else that of a turn begun while its chat is still on its way back. */
const mirrorNow = (): Mirror | null =>
  mirror ?? [...leftOwing.values()].find((m) => m.turn !== null) ?? null;

/** The chat a turn of the stay `of` belongs to while the rejoin that brings it back is on its way (`rejoinOnce` asks for the same); null once it is settled, or for a conversation with none. */
async function chatToCome($: Engine, of: Stay): Promise<string | null> {
  if (mirror !== null || of.settled) return null;
  const id = of.conversation ?? (await $.session.id());
  const own = await $.store.get(mirroredKey(id)).catch(() => null);
  return typeof own === "string"
    ? own
    : ((await of.along) ?? (await remembered($)));
}

/** The mirror that keeps the turns of `thread` until the rejoin for `conversation` is answered: the one that already owes that chat something, or a new one whose posts wait. */
function mirrorToCome(thread: string, conversation: string | null): Mirror {
  const kept = leftOwing.get(thread);
  if (kept !== undefined) {
    if (kept.waits) kept.conversation = conversation;
    return kept;
  }
  const m: Mirror = {
    ...newMirror(conversation, thread, GENERATION),
    waits: true,
  };
  leftOwing.set(thread, m);
  return m;
}

/** Asks again and again for the chat `m` waits for, as often as a post of an ended turn is tried at its slowest: past its first tries nothing else asks for minutes. */
function askForChat($: Engine, m: Mirror): void {
  m.retry ??= $.clock.after(MIRROR_RETRY_MAX_MS, () => {
    m.retry = undefined;
    if (leftOwing.get(m.thread) !== m || !m.waits) return;
    if (m.conversation !== stay.conversation) return;
    void rejoinDue($);
    askForChat($, m);
  });
}

/** The turn a mirror has under way, with all it gathered of it, for the mirror that goes on with it. */
const turnIn = (m: Mirror) => ({
  turn: m.turn,
  key: m.key,
  part: m.part,
  posted: m.posted,
  begin: m.begin,
  parts: m.parts,
  tools: m.tools,
  steps: m.steps,
  said: m.said,
  open: m.open,
  blocks: m.blocks,
  tool: m.tool,
});

/** The turn `m` has under way is its chat's no more. */
function letTurnGo(m: Mirror): void {
  Object.assign(m, {
    turn: null,
    key: null,
    begin: null,
    parts: [],
    tool: null,
  });
}

/**
 * devcorner refused the rejoin of chat `thread` in `conversation`: what waited
 * for it is no chat's, or the chat's asked for `instead`. So is a turn that
 * began beside posts the window still owes that chat from before, which stay
 * its own.
 */
function noChatCame(
  $: Engine,
  thread: string,
  conversation: string | null,
  instead: string | null = null,
): void {
  const m = leftOwing.get(thread);
  if (m === undefined) return;
  if (instead !== null) {
    const there = mirrorToCome(instead, conversation);
    if (m.waits)
      there.unsent.push(
        ...m.unsent.map((one) => ({ ...one, thread: instead })),
      );
    if (m.turn !== null) Object.assign(there, turnIn(m));
    if (there.waits) askForChat($, there);
  }
  letTurnGo(m);
  if (m.waits) {
    m.retry?.cancel();
    leftOwing.delete(thread);
  }
  void keepOwed($);
}

/** Whether this copy's `owed` holds anything, so a copy that owes nothing writes nothing. */
let owedKept = false;

/** What this copy owes now, as `owed` keeps it: a turn's beginning not posted yet too, since the page's words it took are handed again until devcorner has it; and what is said of a page's command that runs, should a reload end this copy first (`cutOff`). */
function owing(): Owed {
  const command = commandFromPage;
  const cutOff =
    command === null ||
    command.typed.prompt !== "" ||
    commandTurnsBegun.has(command.typed.keys[0]!)
      ? null
      : command.cutOff;
  const mirrors = [...leftOwing.values(), ...(mirror === null ? [] : [mirror])];
  return {
    by: GENERATION,
    typed: typedFromPage,
    posts: mirrors
      .map((m) => ({
        thread: m.thread,
        conversation: m.conversation,
        generation: m.generation,
        unsent: [
          ...m.unsent,
          ...(m.begin === null || m.key === null
            ? []
            : [{ ...payloadOf(m, m.key), begin: m.begin }]),
          ...(mirror === m && cutOff?.thread === m.thread ? [cutOff] : []),
        ],
      }))
      .filter((one) => one.unsent.length > 0),
  };
}

const owesNothing = (one: Owed): boolean =>
  one.typed === null && one.posts.length === 0;

/**
 * Keeps what this copy owes in `$.state`. Whether this copy is still the one
 * to act on it: false once a newer one took it over, which then types the
 * page's words and sends the posts itself. Both go through one value, so
 * exactly one of the two copies does.
 */
async function keepOwed($: Engine): Promise<boolean> {
  if (!owedKept && owesNothing(owing())) return true;
  try {
    const kept = await update($, owed, (was) =>
      was !== null && was.by !== GENERATION ? was : owing(),
    );
    if (kept?.by !== GENERATION) return false;
    owedKept = !owesNothing(kept);
  } catch (error) {
    $.ui.log(
      `devcorner could not keep what this window owes its chats: ${errorText(error)}`,
      { to: "debug" },
    );
  }
  return true;
}

/**
 * Takes over, as this copy loads, what the one before owed: its words typed
 * in are waited for as this copy's own, and its posts go at once, each a
 * copy of one that may be on its way still, which devcorner takes once.
 */
async function takeOwed($: Engine): Promise<void> {
  let left = null as Owed | null;
  await update($, owed, (was) => {
    left = was;
    return { typed: null, posts: [], ...was, by: GENERATION };
  }).catch((error: unknown) =>
    $.ui.log(
      `devcorner could not read what this window owes its chats: ${errorText(error)}`,
      { to: "debug" },
    ),
  );
  if (left === null || left.by === GENERATION) return;
  owedKept = true;
  if (left.typed !== null && typedFromPage === null) {
    typedFromPage = { ...left.typed };
    wokeAt = typedFromPage.since;
  }
  for (const { conversation, thread, generation, unsent } of left.posts) {
    if (leftOwing.has(thread)) continue;
    const m = newMirror(conversation, thread, generation);
    m.unsent = (unsent as MirrorPayload[]).map((payload) => ({
      ...payload,
      // A copy from before it was counted kept none.
      failed: payload.failed ?? 0,
    }));
    leftOwing.set(thread, m);
    void mirrorPost($, { retry: true, of: m }).catch(() => undefined);
  }
}

/**
 * How far apart two copies of the plugin number the posts of one turn:
 * devcorner passes over parts under a number it had (`MirrorPayload.post`),
 * and the copy before may have some on their way still.
 */
const COPY_POSTS = 100_000;

/**
 * Keeps the turn under way of the mirrored chat in `$.state` (`turnShown`),
 * all that a reload leaves of this copy, from its beginning to its end.
 *
 * Claude Code may load the next copy just as a turn begins. That copy is told
 * of no beginning, only of the steps after the one under way and of the turn's
 * end: it goes on with this turn (`mirrorOfTurn`), so the reply reaches its
 * page. What the turn begins with goes along, since devcorner may not have it
 * yet, but for the images pasted with it.
 */
async function keepTurn($: Engine, m: Mirror): Promise<void> {
  const { thread, conversation, generation, turn, key, part, posted } = m;
  if (turn === null || key === null) return;
  const begin = m.begin === null ? null : { ...m.begin, images: [] };
  await update($, turnShown, () => ({
    by: GENERATION,
    thread,
    conversation,
    generation,
    turn,
    key,
    part,
    posted,
    begin,
  })).catch(() => {});
}

/**
 * The mirror whose turn `turnId` of the window is: this copy's own, or the one
 * it goes on with from the copy before (`keepTurn`), kept with what the window
 * owes its chats (`leftOwing`) until this copy has the chat back
 * (`mirrorOpened`). Null for a turn of no chat's.
 */
async function mirrorOfTurn($: Engine, turnId: string): Promise<Mirror | null> {
  const known = () => mirrorWith(turnId);
  if (known() !== null) return known();
  // First what an earlier turn owes the same chat, which goes on in one mirror.
  await (owedTaken ??= takeOwed($));
  const left = await read($, turnShown).catch(() => null);
  if (known() !== null) return known();
  if (left === null || left.turn !== turnId || left.by === GENERATION)
    return null;
  const { thread } = left;
  const m =
    mirror?.thread === thread
      ? mirror
      : (leftOwing.get(thread) ??
        newMirror(left.conversation, thread, left.generation));
  m.turn = turnId;
  m.key = left.key;
  m.part = left.part;
  m.posted = left.posted + COPY_POSTS;
  m.begin = left.begin as Mirror["begin"];
  if (m === mirror) mirrorBeat($);
  else leftOwing.set(thread, m);
  // The page's words it began with wait for no turn any more.
  const took = m.begin?.took ?? [];
  if (typedFromPage?.keys.some((key) => took.includes(key))) {
    typedFromPage = null;
    wokeAt = null;
  }
  void keepTurn($, m);
  return m;
}

/** The one read of what a copy before this one owed, which every hook that needs it waits for: a reload does not hold the next prompt until `session.start` returned. */
let owedTaken: Promise<void> | null = null;

/** Whether this copy loaded in the place of another (`session.start`), whose last requests may still reach devcorner after this one's: its mirror looks once more (`mirrorOpened`). */
let replacedOne = false;

/**
 * The window's stay in one conversation: all that a switch to another
 * (`/clear`, `/resume`, `/branch`), a load of the plugin or a reload owns, in
 * one place, from the hook that starts it to devcorner's answer.
 *
 * 1. `session.end` ends the stay before and puts the next in its place at
 *    once, with the chat that goes along (`passedOn`).
 * 2. The next conversation's SessionStart hook names it as it is raised
 *    (`arriving`), and begins it once the hooks beneath returned and the
 *    window runs it (`beginHere`). `session.start` names and begins the first
 *    of a copy of the plugin.
 * 3. Its chat is taken back (`rejoinMirror`), and devcorner's answer settles
 *    it.
 *
 * Claude Code runs the next command before the hooks of a `/clear` are done,
 * so the next `session.end` may come at any of these steps. So whatever
 * waits (a hook, a look, a post, a retry, a turn) holds the stay it began in
 * and does nothing once that is not `stay`: only the conversation the window
 * is in now is acted on, and it always has a start of its own.
 */
interface Stay {
  /** The conversation's id; null until its start names it. */
  conversation: string | null;
  /**
   * The chat the window showed before, which this conversation takes along
   * when it has none of its own (`rejoinMirror`). A promise, as the store is
   * read for it while the next conversation may begin.
   */
  along: Promise<string | null>;
  /** Whether the window runs the conversation: false from the end of the one before. */
  arrived: boolean;
  /** Whether which chat it shows is known: devcorner answered, or there was nothing to ask. */
  settled: boolean;
  /** Its start, while it is under way: its first turn waits for it. */
  beginning: Promise<void> | null;
  /** Whether a turn of it tried to take its chat back (`rejoinForTurn`). */
  tried: boolean;
  /**
   * Whether its chat is still to be asked for, since devcorner could not be
   * reached or did not take the rejoin: asked again once devcorner answers
   * (`rejoinDue`).
   */
  due: boolean;
  /** The rejoin that asks for its chat now, until it came to an end; null for none. */
  asking: Promise<void> | null;
  /** How it began, as its SessionStart hook says it, which `tellStart` tells again; null once devcorner had it open, which it is opened to again as at a resume, and for one the hook of which this copy did not hear. */
  source: string | null;
  /**
   * Whether its SessionStart hook, which tells devcorner that it began, is
   * still to return, as a window's first may be when the plugin loaded: a
   * rejoin heard before it is no lost start (`tellStart`). Over at once where
   * devcorner answers for the conversation, as in a window running already.
   */
  starting: boolean;
  /** The telling of its start on its way, for all that ask for one (`tellStart`); null for none. */
  telling: Promise<boolean> | null;
  /** How many times devcorner was told its start again: an answer to what was asked before the last says nothing new. */
  tells: number;
  /** How many times in a row it took its chat back (`takeChatBack`), the last at `tookBackAt`: one `LENT_AFTER_MS` later begins the count again. */
  tookBack: number;
  tookBackAt: number;
  /** When the window came to it, by this machine's clock (ms); null until it is asked for (`cameTo`). */
  cameAt: number | null;
  /**
   * When the window came to it, or its person asked for its chat here, by
   * devcorner's clock (ms), as an opening was answered (`keepOpenedAt`); 0
   * where the copy a reload replaced kept neither. Null until then.
   */
  openedAt: number | null;
  /** Whether a reload of the plugin began it here: the conversation ran on, and what its turns read is known. */
  reloaded: boolean;
}

/** A stay just named or ended into, with nothing done yet. */
const newStay = (
  conversation: string | null,
  along: Promise<string | null>,
  arrived: boolean,
): Stay => ({
  conversation,
  along,
  arrived,
  settled: false,
  beginning: null,
  tried: false,
  due: false,
  asking: null,
  source: null,
  starting: false,
  telling: null,
  tells: 0,
  tookBack: 0,
  tookBackAt: 0,
  cameAt: null,
  openedAt: null,
  reloaded: false,
});

/** The conversations whose SessionStart hooks returned in this copy, which may run before the plugin's own start. */
const startsHeard = new Set<string>();

/** The window's stay now. */
let stay: Stay = newStay(null, Promise.resolve(null), true);

/**
 * How many commands that give the window another conversation (`SWITCHES`)
 * run, their pickers open included: a second may begin before the first
 * answered. The page's words wait them out (`typePageWords`), a command among
 * them too: run behind one, they would be asked of a conversation that may
 * have another chat.
 */
let switching = 0;
/** This window's conversation since the plugin loaded in it, what an opening sends once. */
const exchanges: { from: "person" | "window"; text: string }[] = [];
/**
 * The page's words the plugin typed in whose turn has not begun yet: their
 * keys, their words, the prompt they were submitted as, and when. Only a turn
 * that prompt began may take them (`takesTyped`): a wake's, a harness's or the
 * person's turn that came first is not theirs, and taking it would draw their
 * words under a reply that answers something else and hand them again as a
 * turn of their own. Their hold is bounded as a wake's is (`typedHolding`), so
 * a prompt whose turn never begins lets later words go after `WAKE_SETTLE_MS`
 * rather than hold them for the window's life.
 */
let typedFromPage: TypedPageWords | null = null;
/** Gives back all that typing the last of them took, the words too where they still wait. Null in a copy a reload loaded since. */
let putTypedBack: ((waits: boolean) => void) | null = null;

/**
 * Whether the turn a prompt began is the one the page's words were submitted
 * as: the engine gives the turn the same text as its prompt, as it gives every
 * prompt's own turn its words (`seenFor`). A command's turn is the exception:
 * it begins with Claude Code's own block naming the command
 * (`<command-name>/name</command-name>`), not with the prompt its submit
 * handed over, so it is known by that name. Any other turn leaves them for
 * theirs (`typedFromPage`): the flag of a heard submit alone would hand them to
 * any turn that began next, a folded prompt's included.
 */
function takesTyped(typed: TypedPageWords | null, text: string): boolean {
  if (typed === null || typed.prompt === "") return false;
  if (typed.prompt === text) return true;
  const named = tagWords(text, "command-name")?.replace(/^\//, "");
  return (
    typed.command !== null &&
    named !== undefined &&
    named.toLowerCase() === typed.command.toLowerCase()
  );
}

/** Whether the page's words a prompt the window holds still wait for its turn (`typedFromPage`), bounded as a wake's is (`WAKE_SETTLE_MS`). */
const typedHolding = (now: number) =>
  typedFromPage !== null && now - typedFromPage.since < WAKE_SETTLE_MS;
/**
 * A file the person's words from devcorner's page carry, which the window
 * fetches (`ChatFile`) and names by path; `tag` is the tag the words place it
 * with, `image 1`, or null when they do not, which an older
 * devcorner never says.
 */
interface PageFile {
  id: string;
  name: string;
  type: string;
  size: number;
  tag: string | null;
}

/** A slash command the person sent from devcorner's page: its name, without the slash, and the words after it. */
interface PageCommand {
  name: string;
  args: string;
}

/**
 * The person's words from devcorner's page, as a post's answer gives them:
 * what to type, and the files to fetch first; or a slash command, which the
 * window runs alone (`runPageCommand`), never typed in; or a shell line,
 * which the window runs alone in its shell (`runPageShell`), never typed in
 * either, or one devcorner refused, which runs nothing.
 */
interface PageWords {
  key: string;
  text: string;
  files: PageFile[];
  command: PageCommand | null;
  /** The command of a shell line devcorner marked as the person's own (`WindowWords.shell`): what follows the `!`. Null for words and a slash command. */
  shell: string | null;
  /** Why devcorner refused a shell line it held for the window (the answer's `refused`): it runs nothing, and the window says why. Null for any other. */
  refused: string | null;
  /** When the person said them, by devcorner's clock (ms); null from an older devcorner. */
  at: number | null;
}

/** The page's words a post answered with, waiting for the window to be idle. */
let pageWords: PageWords[] = [];
/** Whether the files of the page's words being typed are being fetched, before the words are typed. */
let fetchingPage = false;
/**
 * The page's words the window holds, by their keys: those that waited as its
 * turn was stopped there, or those Claude Code `refused` when they were typed
 * in (`submitFromPage`). They stay waiting, never typed by themselves, until
 * words come that are not among them (the person said more) or the person
 * begins a turn in the window; refused ones, which the person sent to go in,
 * until the person enters anything there (`takesAgain`). Null when nothing is
 * held.
 */
let pageHeld: { keys: Set<string>; refused: boolean } | null = null;
/** Holds the page's words that wait now (`pageHeld`). */
function holdPageWords(refused: boolean): void {
  pageHeld = { keys: new Set(pageWords.map((w) => w.key)), refused };
}

/**
 * Set while the page's words the window keeps (`pageWords`) are a copy that
 * waited, a value of its own each time something held them: a draft, a dialog,
 * a turn, a Stop, the message before them. Their person may have taken one
 * back on the page meanwhile, or moved the chat to a window that answered it,
 * and this window is told of neither. None is typed or joined until a post
 * sent since is answered: only what that answer names goes in. Null once one
 * is, so words that waited for nothing cost no request of their own.
 */
let pageUnasked: symbol | null = null;
/** The hold devcorner was asked about already (`pageUnasked`), once each: its answer types what still waits. */
let pageAsked: symbol | null = null;
/** The keys of all devcorner named as waiting in its last answer, those handed to Claude Code already among them (`handedFromPage`). */
let pageNamed: ReadonlySet<string> = new Set();
/** Something held the page's words: what the window keeps of them goes nowhere until devcorner is asked (`pageUnasked`). */
function pageWaited(): void {
  pageUnasked = Symbol();
}
/** Whether words of the page wait on devcorner's answer (`pageUnasked`). */
const pageWaits = () => pageUnasked !== null && pageWords.length > 0;
/** Lets go of the page's words the window held, once its person entered something there: what devcorner names next goes in (`pageUnasked`). */
function letGoHeld(): void {
  if (pageHeld !== null) pageWaited();
  pageHeld = null;
}

/**
 * Whether the person entered something at the window's prompt, a command or a
 * shell line too, since it last fell idle: Claude Code refuses every prompt a
 * plugin submits from a Stop pressed there until they do.
 */
let enteredHere = false;
/**
 * When the person entered something at the window's prompt whose turn has not
 * begun yet: a prompt whose hooks still run, a command, a shell line, which
 * Claude Code turns busy with as the prompt is emptied (`SUBMIT_BUSY_MS`). It
 * goes before the page's words. Null once its turn began or the window fell
 * idle.
 */
let enteredAt: number | null = null;
/** Whether what the person entered still waits for its turn (`enteredAt`), bounded as a wake's is (`WAKE_SETTLE_MS`). */
const entering = (now: number) =>
  enteredAt !== null && now - enteredAt < WAKE_SETTLE_MS;
/** The turn the page's Stop aborted, whose end holds nothing here: devcorner holds the words that waited then until the person says more or sends them now, so any the window is handed came after the Stop or were sent now. */
let stoppedFromPage: string | null = null;
/** The turn whose reply the model last streamed here: one that then ends done says Claude Code is signed in (`answered`), where a page command's end, with no reply streamed, says nothing of it. */
let modelAnswered: string | null = null;
/** The turn stopped in the window whose end is not answered yet, by the key its end is posted under (`Mirror.key`): the words its answer names are those that waited at the stop, and are held. */
let stoppedInWindow: string | null = null;
/**
 * Whether this window was told to stop for its chat's move: that is acted on
 * once, whichever tells it first, the stop on its held request or the refusal
 * of its next post, until a chat is mirrored here again.
 */
let stoppingForMove = false;
/**
 * The mirrored turn whose `turn.complete` is under way, until its end is
 * posted; null otherwise. The turn is over here as that event begins, so the
 * answer of a post sent while it ran (a batch on its way, as a short reply
 * ends) may land meanwhile: the words it names are typed by that event once
 * its end is posted, never by the answer. Claude Code ends a turn at once to
 * run a prompt that the turn's own `turn.complete` (or `turn.start`)
 * submitted; one submitted from another event's work (a batch's timer) waits
 * until the turn's events settle, which took the better part of a minute in
 * a real window, the page's message waiting meanwhile. Typed by the turn's
 * end, the words are also marked as said during its reply (`markDuring`).
 */
let endingTurn: string | null = null;
/**
 * Lets the page's words go in for the turn that ended (`endingTurn`), set once
 * its end is among the posts to send: an ask that went ahead of them
 * (`askAhead`) names the words that wait and any Stop, so the words need not
 * wait for the posts, and their turn's own go after that end all the same.
 */
let endQueued: (() => void) | null = null;

/**
 * The line a mirrored turn that an API failure ended says (`failureWords`),
 * kept by the turn it came in: Claude Code's `StopFailure` names no turn, but
 * comes while the window's one is under way. The end of that turn reads it
 * (`failureOf`).
 */
let failedTurn: {
  turn: string;
  words: Promise<string>;
  /** Whether Claude Code was signed out (`authentication_failed`): devcorner then says so in its own words and offers to sign it in again. */
  signedOut: boolean;
} | null = null;
/** Set while a failed turn's end waits for its `StopFailure`, which may come just after `turn.complete`: calling it lets the end go on. */
let failureArrived: (() => void) | null = null;

/**
 * The effort the main loop's last model call was sent at, as `turn.step`
 * gives it: Claude Code has no call that reads the session's effort, so it
 * is known from the first call on. Null before one, or on a model that
 * takes none.
 */
let windowEffort: string | null = null;

/** The model a reply is served on, and the one the window was set to when Claude Code chose another by itself; null when it is that one. */
interface ServedModel {
  model: string;
  asked: string | null;
}

/**
 * The model that answered the main loop last, and the one the window was set
 * to as it did (`tellServed`); null before the first answer.
 */
let servedOn: { model: string; set: string } | null = null;

/** Whether two of Claude Code's names say one model: its long-context variant (`[1m]`) serves the same one. */
const oneModel = (a: string, b: string) => {
  const plain = (model: string) => model.replace(/\[1m\]$/i, "").toLowerCase();
  return plain(a) === plain(b);
};

/**
 * What the window runs on, set to model `set`: that one, or the one Claude
 * Code last answered on instead, as it goes to its fallback model while the
 * one set is overloaded, with `set` beside it. A window set to another since
 * that answer runs on what it is set to.
 */
function servedNow(set: string): ServedModel {
  return servedOn === null ||
    servedOn.set !== set ||
    oneModel(servedOn.model, set)
    ? { model: set, asked: null }
    : { model: servedOn.model, asked: set };
}

/**
 * Tells the mirrored turn's stream which model serves it, once its model
 * answers a request and whenever that changes: `model`, which the request
 * named as Claude Code resolved it (the window's own, or its fallback's), and
 * `set`, the one the window was set to as the request went. The page holds
 * its reads of the chat while a turn streams, so the stream alone says it
 * then; the post that carries it says what the window runs on too
 * (`saysOfWindow`).
 */
function tellServed($: Engine, m: Mirror, model: string, set: string): void {
  servedOn = { model, set };
  const now = servedNow(set);
  const said = JSON.stringify(now);
  if (m.servedSaid === said) return;
  m.servedSaid = said;
  m.parts.push({ type: "data-served", data: now });
  mirrorSoon($);
}

/** What a window chat's head says the window runs on (`runsOn` on ChatOpen and ChatParts). */
interface WindowModel extends WindowSpeed {
  /** The model that served its last reply (`servedNow`), or the one it is set to before any did. */
  model: string | null;
  /** The model it is set to when Claude Code served the last reply on another by itself; null when it is that one. */
  askedModel: string | null;
  effort: string | null;
  /** The tokens the last response was answered over, of the model's window; null before the first. */
  context: { used: number; window: number } | null;
}

/**
 * What this window runs on now: its model, as `/model` shows it, or the one
 * Claude Code answered on instead with that one beside it, the effort
 * its last call was sent at, how full its context is, as the status line
 * has it, and the speed its last reply was served at (`windowSpeed`). Each
 * null when Claude Code could not say.
 */
async function windowModel($: Engine): Promise<WindowModel> {
  const [model, usage, speed] = await Promise.all([
    $.session.model().catch(() => null),
    $.session.usage().catch(() => null),
    windowSpeed($),
  ]);
  const used = usage?.context?.tokens;
  const window = usage?.context?.window;
  const served = model ? servedNow(model) : null;
  return {
    model: served?.model ?? null,
    askedModel: served?.asked ?? null,
    effort: windowEffort,
    ...speed,
    context:
      typeof used === "number" && typeof window === "number" && window > 0
        ? { used, window }
        : null,
  };
}

// ---- The speed that served the last reply ----
//
// Claude Code tells a plugin neither the speed a reply was served at nor why
// fast mode was not given (Claude Code 2.1.353: no fast-mode call or field on
// `$`). The conversation file it writes holds each reply's raw usage, whose
// `speed` says it (`"standard"`, `"fast"`), so the window reads the end of
// that file, as far back as its last reply. Its format is no contract of
// Claude Code's: a file that cannot be read, or a reply that names no speed,
// is said as unknown, never guessed. What the window was asked for is the
// newest of three asks: the launch's (`DEVCORNER_LAUNCH_SPEED`, which the
// devcorner service gives the session beside its `fastMode` setting, with
// when it wrote it, `DEVCORNER_LAUNCH_SPEED_AT`), each `/fast on|off` the
// page ran, and each the person typed in the window, which the same file
// records as a command row (`<command-name>/fast</command-name>` with its
// `<command-args>`) and the window reads from what it read for the last
// reply; the last two kept in the plugin's store under the session with when
// they ran, so a reload or a revive keeps them. An ask is paired only with a
// reply that began after it: until one did, the head says the change waits
// for the next reply. The newest ask that is the window's own, typed or run
// from the page, is said with when it ran (`chosenSpeed`, `chosenAt`), which
// devcorner takes as the chat's newest choice when it ran after the one it
// holds, and starts the chat's next launch at; a launch's own ask is
// devcorner's already. Times are this machine's own clock, as the
// conversation file's.
//
// Claude Code may not do what a `/fast` asks ("Fast mode unavailable: …",
// "Couldn't change fast mode. Try again."), and a run of it from the plugin
// (`$.command.run`) resolves all the same, with no text in a window (Claude
// Code 2.1.354, tried). So each `/fast`, the page's and the typed alike, is
// read by its own output in the conversation file (`fastOutput`): one that did
// not leave fast mode as it asked is no ask, and the ask before it stands. A
// bare `/fast` opens Claude Code's toggle, so its output alone says what it
// asked (`bareFast`).

/** The speed a window says its last reply was served at, and the speed it was asked for (`LaptopWindowModel` in devcorner). */
interface WindowSpeed {
  /** The speed besides the standard one, by Claude Code's name for it ("Fast"); null for the standard one, none served yet, or unknown. */
  speed: string | null;
  /** The conversation file could not say what served the last reply. */
  speedUnknown: boolean;
  /** Whether the session has a reply yet: before its first, nothing says what it runs at, which may be a Fast saved as Claude Code's default. */
  replied: boolean;
  /** The speed the window was asked for before its last reply began ("Fast", "Standard"), said only beside a speed read from a reply; null for none asked, or an ask made since (`nextSpeed`). */
  askedSpeed: string | null;
  /** A speed asked since the last reply began, when it is not the one that reply was served at: the change waits for the next reply. Null for none. */
  nextSpeed: string | null;
  /** The newest ask when it is the window's own, a `/fast` typed in it or run from the page: `fast` or `standard`. Null when the launch's is newer, or none was made. */
  chosenSpeed: string | null;
  /** When that ask ran (ms, this machine's clock), which devcorner takes it as its chat's choice only after; null beside none. */
  chosenAt: number | null;
}

/** How much of the end of the conversation file is read first for the last reply; read again twice as far back while none is found. */
const SPEED_READ_FIRST = 64 * 1024;

/** How far back from its end the conversation file is read at most, as much as one `$.fs.read` reads: a reply further back than this behind tool results is said as unknown. */
const SPEED_READ_MOST = 4 * 1024 * 1024;

/** A speed as a reply's usage names it. */
const SPEED_WORD = /^[a-z][a-z_-]{0,39}$/;

/** The main loop's last reply, as the conversation file has it: its speed, and when Claude Code wrote it (ms; null when it says no time). */
type LastReply = { speed: string; at: number | null };

/**
 * The speed the main loop's last reply was served at, as its usage names it
 * (`"standard"`, `"fast"`), and when Claude Code wrote it, read from the end
 * of the conversation file (`text`; `whole` when it is the whole file, else
 * its first line, cut, is left out). A subagent's reply, an API error's and
 * one Claude Code wrote itself are not the main loop's. `none` when the
 * whole file holds no reply yet; `unknown` when the reply names no speed;
 * `further` when what was read holds no reply, so more of the file is read.
 */
export function lastReplySpeed(
  text: string,
  whole: boolean,
): LastReply | "none" | "unknown" | "further" {
  const lines = text.split("\n");
  if (!whole) lines.shift();
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!;
    if (!line.includes('"assistant"')) continue;
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      // A line Claude Code is still writing.
      continue;
    }
    const row = entry as {
      type?: unknown;
      isSidechain?: unknown;
      isApiErrorMessage?: unknown;
      timestamp?: unknown;
      message?: { model?: unknown; usage?: unknown } | null;
    } | null;
    if (
      row?.type !== "assistant" ||
      row.isSidechain === true ||
      row.isApiErrorMessage === true ||
      row.message?.model === "<synthetic>"
    )
      continue;
    const speed = (row.message?.usage as { speed?: unknown } | null)?.speed;
    if (typeof speed !== "string" || !SPEED_WORD.test(speed)) return "unknown";
    const at =
      typeof row.timestamp === "string" ? Date.parse(row.timestamp) : NaN;
    return { speed, at: Number.isFinite(at) ? at : null };
  }
  return whole ? "none" : "further";
}

/** The marker of a `/fast` command row in the conversation file, read before a line is parsed. */
const FAST_ROW = "<command-name>/fast</command-name>";

/** The marker of any command row, which ends a command's own output. */
const COMMAND_ROW = "<command-name>";

/** The marker of a local command's own output in the conversation file. */
const COMMAND_OUT = "<local-command-stdout>";

/** Claude Code's word of where `/fast` left its fast mode, in the command's own output: "Fast mode ON", "Kept Fast mode OFF". */
const FAST_RESULT = /\bfast mode (on|off)\b/i;

/**
 * A row of the main loop's the person's side wrote (a prompt, a command, a
 * command's output), as the conversation file has it: its words and when
 * Claude Code wrote it (ms; null when it says no time). Null for a line that
 * is no JSON yet, a subagent's row and any other.
 */
function userRow(line: string): { words: string; at: number | null } | null {
  let entry: unknown;
  try {
    entry = JSON.parse(line);
  } catch {
    return null;
  }
  const row = entry as {
    type?: unknown;
    isSidechain?: unknown;
    timestamp?: unknown;
    message?: { content?: unknown } | null;
  } | null;
  if (row?.type !== "user" || row.isSidechain === true) return null;
  const content = row.message?.content;
  const words =
    typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content
            .map((part: { text?: unknown }) =>
              typeof part?.text === "string" ? part.text : "",
            )
            .join("\n")
        : "";
  const at =
    typeof row.timestamp === "string" ? Date.parse(row.timestamp) : NaN;
  return { words, at: Number.isFinite(at) ? at : null };
}

/**
 * What Claude Code said a `/fast` (the row at `from` of `lines`) came to: its
 * own output, in its row or the rows after it before the next command. Null
 * for none written yet.
 */
function fastOutput(lines: readonly string[], from: number): string | null {
  for (let i = from; i < lines.length; i++) {
    const line = lines[i]!;
    if (i > from && line.includes(COMMAND_ROW)) break;
    if (!line.includes(COMMAND_OUT)) continue;
    const out = tagWords(userRow(line)?.words ?? "", "local-command-stdout");
    if (out !== null) return out;
  }
  return null;
}

/** The speed a `/fast`'s own output says it left the window at; null for one that says neither, as one Claude Code did not apply. */
function fastLeft(out: string): string | null {
  const said = FAST_RESULT.exec(out)?.[1]?.toLowerCase();
  return said === undefined ? null : said === "on" ? "fast" : "standard";
}

/**
 * Where a bare `/fast` left fast mode, by its output (`out`): it opens Claude
 * Code's toggle, which the person switches and confirms, or leaves as it was
 * ("Fast mode ON", "Kept Fast mode OFF"). The standard speed for an output
 * that says neither, or none read: Fast bills extra, so an older Fast is
 * never assumed.
 */
const bareFast = (out: string | null): string =>
  (out === null ? null : fastLeft(out)) ?? "standard";

/**
 * The newest `/fast` the conversation file records as a command of the main
 * loop's (`text`, as `lastReplySpeed` reads it), as an ask with when Claude
 * Code wrote it: `/fast on` or `/fast off` once its output says it did that
 * (`fastLeft`), a bare `/fast` by its output (`bareFast`). Passed over for an
 * older one: words that ask neither, one Claude Code did not apply or has not
 * answered yet, and a row that says no time, which no reply can be paired
 * with. Null for none.
 */
export function lastFastTyped(text: string, whole: boolean): SpeedAsk | null {
  for (const row of fastRows(text, whole)) {
    const speed =
      row.args === "" ? bareFast(row.out) : fastSet("fast", row.args);
    if (speed === null) continue;
    if (row.args !== "" && (row.out === null || fastLeft(row.out) !== speed))
      continue;
    return { speed, at: row.at };
  }
  return null;
}

/** Each `/fast` the conversation file records as a command of the main loop's (`text`, as `lastReplySpeed` reads it), the newest first: its words, its output (`fastOutput`) and when Claude Code wrote it. */
function* fastRows(
  text: string,
  whole: boolean,
): Generator<{ args: string; out: string | null; at: number }> {
  const lines = text.split("\n");
  if (!whole) lines.shift();
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!;
    if (!line.includes(FAST_ROW)) continue;
    const row = userRow(line);
    if (row === null || !row.words.includes(FAST_ROW) || row.at === null)
      continue;
    yield {
      args: tagWords(row.words, "command-args") ?? "",
      out: fastOutput(lines, i),
      at: row.at,
    };
  }
}

/** A speed as the page names it: Claude Code's `fast` is its "Fast"; the standard one is none. */
function speedName(word: string): string | null {
  if (word === "standard") return null;
  return word === "fast" ? "Fast" : word;
}

/** A speed as the page names it beside another (`WindowSpeed.askedSpeed`, `nextSpeed`): the standard one is "Standard". */
const askedName = (word: string) => speedName(word) ?? "Standard";

/** The store key that keeps the speed the page last asked a session to run at, `fast` or `standard`, with when its `/fast` ran. */
const askedSpeedKey = (session: string) => `askedSpeed:${session}`;

/** The store key that keeps the newest `/fast on|off` typed in a session the window read, with when Claude Code recorded it. */
const typedSpeedKey = (session: string) => `typedSpeed:${session}`;

/** The speeds the window is asked for, as `/fast` and the launch say them. */
const ASKED_SPEEDS: ReadonlySet<string> = new Set(["fast", "standard"]);

/** A speed asked of the window, and when (ms, this machine's clock). */
type SpeedAsk = { speed: string; at: number };

/** A kept or given ask, read whole; null for none or one not of that shape. */
function speedAskOf(speed: unknown, at: unknown): SpeedAsk | null {
  const when = typeof at === "string" ? Number(at) : at;
  return typeof speed === "string" &&
    ASKED_SPEEDS.has(speed) &&
    typeof when === "number" &&
    Number.isSafeInteger(when)
    ? { speed, at: when }
    : null;
}

/** An ask kept in the plugin's store under `key`; null for none. */
async function keptAsk($: Engine, key: string): Promise<SpeedAsk | null> {
  const kept = (await $.store.get(key)) as {
    speed?: unknown;
    at?: unknown;
  } | null;
  return speedAskOf(kept?.speed, kept?.at);
}

/**
 * Keeps the newest `/fast` typed in this session that a read found
 * (`typed`), unless one kept is newer: a later read of the file's end may
 * no longer reach it. The same row read again with another speed replaces
 * it: a bare `/fast` read before Claude Code wrote its output is read as
 * Standard (`bareFast`), and again once it did.
 */
async function keepTyped($: Engine, typed: SpeedAsk | null): Promise<void> {
  if (typed === null) return;
  const key = typedSpeedKey(await $.session.id());
  const kept = await keptAsk($, key);
  if (
    kept === null ||
    kept.at < typed.at ||
    (kept.at === typed.at && kept.speed !== typed.speed)
  ) {
    await $.store.set(key, typed);
    speedAsks += 1;
  }
}

/**
 * The speed this session was last asked to run at, with when and whether
 * the window's own ask made it (a `/fast` run from the page or typed in it,
 * `own`) or its launch's, as the devcorner service wrote it into the
 * session's settings; null for none asked.
 */
async function askedSpeed(
  $: Engine,
): Promise<(SpeedAsk & { own: boolean }) | null> {
  const session = await $.session.id();
  const own = [
    await keptAsk($, askedSpeedKey(session)),
    await keptAsk($, typedSpeedKey(session)),
  ].reduce<SpeedAsk | null>(
    (newest, ask) =>
      ask !== null && (newest === null || ask.at >= newest.at) ? ask : newest,
    null,
  );
  const launch = speedAskOf(
    await $.env.get("DEVCORNER_LAUNCH_SPEED"),
    await $.env.get("DEVCORNER_LAUNCH_SPEED_AT"),
  );
  const newest =
    own !== null && (launch === null || own.at >= launch.at)
      ? { ...own, own: true }
      : launch === null
        ? null
        : { ...launch, own: false };
  newestAsk = newest?.speed ?? null;
  return newest;
}

/** The end of the conversation file, at most its last `back` bytes, and whether that is the whole of it; null when Claude Code names no file or no size for it. Rejects when it cannot be read. */
async function conversationEnd(
  $: Engine,
  back: number,
): Promise<{ text: string; whole: boolean } | null> {
  const path = (await $.session.info()).transcriptPath;
  if (typeof path !== "string" || path === "") return null;
  const size = (await $.fs.stat(path)).size;
  if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 0)
    return null;
  const offset = Math.max(0, size - back);
  const text = String(await $.fs.read(path, { offset, length: size - offset }));
  return { text, whole: offset === 0 };
}

/** How long a `/fast` the plugin ran is waited for in the conversation file, which Claude Code writes about 0.1 s after the run resolves (2.1.354), and how often it is read meanwhile. */
const FAST_OUTPUT_MS = 2_000;
const FAST_OUTPUT_LOOK_MS = 100;

/**
 * What Claude Code said the `/fast` the plugin ran came to (`ran`, begun at
 * `began`): what the run printed, else its output in the conversation file.
 * Null when neither says it within `FAST_OUTPUT_MS`.
 */
async function fastSaid(
  $: Engine,
  ran: CommandRunResult,
  began: number,
): Promise<string | null> {
  const printed = ran.text?.trim() ?? "";
  if (printed !== "") return printed;
  try {
    for (let waited = 0; ; waited += FAST_OUTPUT_LOOK_MS) {
      const end = await conversationEnd($, SPEED_READ_FIRST);
      if (end === null) return null;
      const [newest] = fastRows(end.text, end.whole);
      if (newest !== undefined && newest.at >= began && newest.out !== null)
        return newest.out.trim();
      if (waited >= FAST_OUTPUT_MS) return null;
      await $.clock.sleep(FAST_OUTPUT_LOOK_MS);
    }
  } catch {
    // Not readable here: what it came to is not known.
    return null;
  }
}

/**
 * Runs `/fast on|off` with `$.command.run` and keeps `speed`, what it asks,
 * as the window's newest ask with when it ran, so the head pairs it only with
 * a reply that began after it. Not when Claude Code says it did not do it:
 * the ask before stands, and the page reads Claude Code's words. One whose
 * output cannot be read is taken as done. Rejects when Claude Code refuses to
 * run it.
 */
async function runFast(
  $: Engine,
  args: string,
  speed: string,
  line: string,
): Promise<CommandEnd> {
  const began = await $.clock.now();
  const ran = await $.command.run({ command: "fast", args });
  // Read before its output is waited for, so a choice made meanwhile is newer.
  const at = await $.clock.now();
  const said = await fastSaid($, ran, began);
  if (said !== null && fastLeft(said) !== speed)
    return { text: said, outcome: "failed" };
  speedAsks += 1;
  newestAsk = speed;
  await $.session
    .id()
    .then((id) => $.store.set(askedSpeedKey(id), { speed, at }))
    .catch(() => {});
  return { text: said ?? commandOutcome(line, ran), outcome: "done" };
}

/**
 * What served the last reply, from the end of the conversation file
 * (`lastReplySpeed`), read further back while it holds none, with the newest
 * `/fast` typed in what was read (`lastFastTyped`); unknown when it cannot
 * be read.
 */
async function servedSpeed($: Engine): Promise<{
  served: LastReply | "none" | "unknown";
  typed: SpeedAsk | null;
}> {
  try {
    for (let back = SPEED_READ_FIRST; ; back *= 2) {
      const end = await conversationEnd($, Math.min(back, SPEED_READ_MOST));
      if (end === null) return { served: "unknown", typed: null };
      const read = lastReplySpeed(end.text, end.whole);
      if (read !== "further" || back >= SPEED_READ_MOST)
        return {
          served: read === "further" ? "unknown" : read,
          typed: lastFastTyped(end.text, end.whole),
        };
    }
  } catch {
    // Not readable here: the page says the speed is unknown.
    return { served: "unknown", typed: null };
  }
}

/**
 * The speed the window's last reply was served at, and beside it the speed
 * it was asked for, by the names the page shows: the ask paired with that
 * reply when it was made before the reply began, else, when it is not the
 * speed served, the change the next reply takes. None of either before a
 * first reply. And the window's own newest ask, the chat's choice.
 */
async function windowSpeed($: Engine): Promise<WindowSpeed> {
  const { served, typed } = await servedSpeed($);
  await keepTyped($, typed).catch(() => {});
  const asked = await askedSpeed($).catch(() => null);
  const own = asked?.own === true ? asked : null;
  const chosen = { chosenSpeed: own?.speed ?? null, chosenAt: own?.at ?? null };
  const none = { askedSpeed: null, nextSpeed: null, ...chosen };
  if (served === "none")
    return { speed: null, speedUnknown: false, replied: false, ...none };
  if (served === "unknown")
    return { speed: null, speedUnknown: true, replied: true, ...none };
  const speed = speedName(served.speed);
  if (asked === null)
    return { speed, speedUnknown: false, replied: true, ...none };
  // A reply that says no time is paired with no ask: which came first is
  // not known.
  if (served.at !== null && asked.at < served.at)
    return {
      speed,
      speedUnknown: false,
      replied: true,
      askedSpeed: askedName(asked.speed),
      nextSpeed: null,
      ...chosen,
    };
  return {
    speed,
    speedUnknown: false,
    replied: true,
    askedSpeed: null,
    nextSpeed: asked.speed === served.speed ? null : askedName(asked.speed),
    ...chosen,
  };
}

// ---- The Standard devcorner tells the window ----
//
// Fast bills extra, so a chat never runs at Fast after its person's newest
// choice was Standard. While it is, devcorner answers each post of a window
// whose post did not say its newest ask is Standard with `speed: "standard"`,
// and queues nothing: the window runs `/fast off` itself, between turns and
// before any page words that answer carried, when its own newest ask is not
// Standard. Only Standard is told: a Fast lost costs nothing, and the chat's
// head shows the speed.

/**
 * How many speed asks the window made since it loaded: a `/fast` it ran, from
 * the page or by itself, and a `/fast` typed in it that a read of its
 * conversation file found. A post's answer is read against the count as the
 * post went, so one sent before the window's newest ask changed is ignored.
 */
let speedAsks = 0;

/**
 * The speed of the window's newest ask as last read (`askedSpeed`): `fast`,
 * `standard`, null for none, undefined before the first read. An answer that
 * tells Standard is acted on only while this is not Standard, so a window at
 * Standard reads nothing more for it.
 */
let newestAsk: string | null | undefined = undefined;

/**
 * The count of speed asks (`speedAsks`) as the post went whose answer told
 * the window to run at Standard, which it runs between turns
 * (`runStandardTold`); null for none waiting.
 */
let standardTold: number | null = null;

/**
 * The count of speed asks (`speedAsks`) at which the window's own `/fast off`
 * last ended or was left waiting without being its newest ask. A look carries no
 * turn, so its answer tells the same Standard again at once: it runs again only
 * as a later turn's post is told it. Null before any.
 */
let standardTried: number | null = null;

/** Whether the window runs `/fast off` of its own now (`runStandardTold`), which holds the page's words meanwhile. */
let standardRuns = false;

/** The window's own `/fast off` while it has not ended (`ranStandard`), as one Claude Code keeps waiting may outlast the hold, so no other is started meanwhile; null for none. */
let standardRun: Promise<CommandEnd> | null = null;

/** The line a turn of the window's own `/fast off` keeps on its chat, as the window's act, never as its person's words. */
const STANDARD_TOLD_LINE =
  "The window ran /fast off: this chat's speed choice is Standard.";

/** The line a turn that says the window's own `/fast off` still waits keeps on its chat, and its words; and the line of the turn that says it then did not take, for one said to wait. */
const STANDARD_WAITS_LINE =
  "The window's /fast off waits at the laptop: this chat's speed choice is Standard.";
const STANDARD_WAITS =
  "Claude Code has not finished it and may be asking something in the window. Your messages go on meanwhile, and may run at Fast until it ends.";
const STANDARD_KEPT_LINE =
  "The window's /fast off did not take: it is tried again after a later turn.";

/**
 * Reads the speed a post's answer tells the window to run at (`told`), the
 * count of speed asks as that post went being `sent`: a Standard is kept to
 * run between turns while the window's newest ask is not Standard, and only
 * when no ask was made since the post went.
 */
function speedTold(told: unknown, sent: number): void {
  if (told !== "standard" || sent !== speedAsks) return;
  if (newestAsk === "standard") return;
  standardTold = sent;
}

/**
 * Runs the Standard a post's answer told (`standardTold`), between turns:
 * `/fast off` with `$.command.run`, as the window's own act. Read afresh
 * first, so a `/fast` typed in the window since the post went, which its
 * conversation file holds, wins, and nothing runs when the window's newest
 * ask is Standard already. What ran is kept as the window's own ask, which
 * its next post says (`chosenSpeed`), and posted on the chat as a turn the
 * harness began (`STANDARD_TOLD_LINE`). One that fails, or that Claude Code
 * did not apply, is tried again only once a later turn's post is told it again
 * (`standardTried`).
 */
async function runStandardTold($: Engine): Promise<void> {
  const told = standardTold;
  standardTold = null;
  if (told === null || standardRun !== null) return;
  const from = mirror;
  const { typed } = await servedSpeed($);
  await keepTyped($, typed).catch(() => undefined);
  if (told !== speedAsks) return;
  const asked = await askedSpeed($).catch(() => undefined);
  if (asked === undefined || asked?.speed === "standard") return;
  // Claude Code may keep it waiting in the window (`CONFIRMED_BUILTINS`),
  // where no hook sees it: the page's words wait for it only
  // `COMMAND_DIALOG_MS`, then the page is told and they go on, and what it
  // comes to is kept whenever it ends. Told as a turn that has ended, never a
  // hold: a hold says the page's words wait, and these do not.
  const ran = ranStandard($, from).finally(() => {
    standardRun = null;
  });
  standardRun = ran;
  let timer: { cancel(): void } | undefined;
  const waits = await Promise.race([
    ran.then(() => false),
    new Promise<boolean>((resolve) => {
      timer = $.clock.after(COMMAND_DIALOG_MS, () => resolve(true));
    }),
  ]);
  timer?.cancel();
  if (!waits) return;
  noteTrail(
    $,
    "speed",
    "/fast off waits at the laptop; the page's words go on",
  );
  await postOwnAct($, from, STANDARD_WAITS_LINE, {
    text: STANDARD_WAITS,
    outcome: "done",
  });
  void ran.then((end) =>
    end.outcome === "failed"
      ? postOwnAct($, from, STANDARD_KEPT_LINE, end)
      : undefined,
  );
}

/**
 * Runs the window's own `/fast off` (`runStandardTold`) and keeps what it
 * came to: the window's newest ask, which its next post says, and a turn the
 * harness began on the chat it mirrored as it began (`from`). One Claude
 * Code refuses or does not apply is noted in the trail, and on the chat only
 * when the chat was told it waits (`runStandardTold`), since it is tried
 * again after every turn. Never rejects.
 */
async function ranStandard(
  $: Engine,
  from: Mirror | null,
): Promise<CommandEnd> {
  const line = "/fast off";
  const end = await runFast($, "off", "standard", line).catch(
    (error: unknown): CommandEnd => ({
      text: `Not run in the window: ${commandRefused(error)}.`,
      outcome: "failed",
    }),
  );
  if (end.outcome === "failed")
    noteTrail($, "speed", `${line} did not take: ${end.text}`);
  else await postOwnAct($, from, STANDARD_TOLD_LINE, end);
  return end;
}

/** How the key of a turn of the window's own act begins (`postOwnAct`). */
const OWN_ACT = "standard-told-";
/** Names those turns, with the clock's time, so no two share a key. */
let ownActs = 0;

/** Posts an act of the window's own on the chat it mirrored as the act began (`from`), whole, as a turn the harness began with `line`; nothing once it mirrors another. Its answer tells no Standard (`speedTold`). Never rejects. */
async function postOwnAct(
  $: Engine,
  from: Mirror | null,
  line: string,
  end: CommandEnd,
): Promise<void> {
  const key = `${OWN_ACT}${++ownActs}-${await $.clock.now().catch(() => 0)}`;
  if (mirror === null || mirror !== from) return;
  await mirrorPost($, {
    whole: {
      thread: mirror.thread,
      turn: key,
      of: null,
      begin: { text: line, from: "harness", took: [], images: [] },
      parts: [],
      join: [],
      held: {},
      post: 0,
      end: { text: end.text, tools: [], steps: [], outcome: end.outcome },
      reply: end.text,
      tries: 0,
      failed: 0,
    },
  }).catch(() => undefined);
}

/** The store key that keeps which chat a Claude Code session mirrors, so a restart or a resume rejoins it. */
const mirroredKey = (session: string) => `laptopChat:${session}`;

/** Keeps in the store which chat `conversation` shows, or with null that it shows none (`mirroredKey`); the one the window runs, where it is not known. */
async function nameChat(
  $: Engine,
  conversation: string | null | undefined,
  thread: string | null,
): Promise<void> {
  try {
    const key = mirroredKey(conversation ?? (await $.session.id()));
    await (thread === null ? $.store.delete(key) : $.store.set(key, thread));
  } catch {
    /* stay silent */
  }
}

/** Keeps one exchange of this window's conversation, the newest `MAX_EXCHANGES`. */
export function keepExchange(
  kept: { from: "person" | "window"; text: string }[],
  from: "person" | "window",
  text: string,
): void {
  if (!text.trim()) return;
  kept.push({ from, text });
  if (kept.length > MAX_EXCHANGES) kept.splice(0, kept.length - MAX_EXCHANGES);
}

/**
 * A prompt as `prompt.submit` saw it: its text, where the engine says it
 * came from (`PromptOrigin`, a closed set it stamps, never read from the
 * text), the slash command it runs, whether the person never saw it typed
 * (`isMeta`), and when. `turnWords` reads it to tell the person's own
 * words from a prompt Claude Code or another plugin made.
 */
export interface PromptSeen {
  text: string;
  origin: {
    kind: string;
    name?: string;
    asUser?: true;
    server?: string;
  } | null;
  command: { name: string; args: string } | null;
  meta: boolean;
  at: number;
  /** Whether a turn of the window's ran as it was sent, so it waited behind that turn's reply. */
  behind?: boolean;
  /** Whether an image or a file came with it. */
  attached: boolean;
  /** The images pasted with it, read while this window mirrors a window chat (`pastedImages`); none otherwise. */
  images: WindowImage[];
  /** Set once its words were taken back as they were sent (`sentBegins`). */
  back?: boolean;
}

/** What is known of a turn's prompt: as `prompt.submit` saw it, else as its row says it. */
type PromptSaid = Omit<PromptSeen, "at"> & Partial<Pick<PromptSeen, "at">>;

/** An image pasted with a prompt, as a window chat's turn sends it (`begin.images`): its name, type and bytes in base64. */
export interface WindowImage {
  name: string;
  type: string;
  base64: string;
}

/** The most images one turn's beginning sends, and the most bytes of one, as devcorner keeps no more with one message (`MAX_CHAT_FILES`, `MAX_ATTACHMENT_BYTES`). */
export const MAX_PASTED_IMAGES = 4;
export const MAX_PASTED_BYTES = 10 * 1024 * 1024;

/**
 * The images pasted with a prompt, read whole by their engine handles while
 * the prompt is submitted (`$.prompt.media`, which answers only then, in
 * slices joined in order): at most `MAX_PASTED_IMAGES`, each within
 * `MAX_PASTED_BYTES`. An item that is no image, has no handle, or that the
 * engine could not read or refused is left out, as one too large is; the
 * prompt goes on all the same.
 */
export async function pastedImages(
  attachments: readonly PromptSubmitAttachment[] | undefined,
  read: (id: string, offset: number | undefined) => Promise<PromptMedia>,
): Promise<WindowImage[]> {
  const images: WindowImage[] = [];
  for (const item of attachments ?? []) {
    if (images.length >= MAX_PASTED_IMAGES) break;
    if (item.type !== "image" || !item.id) continue;
    const slices: string[] = [];
    let type = "";
    let offset: number | undefined;
    let whole = true;
    do {
      const slice = await read(item.id, offset).catch(() => null);
      if (
        slice === null ||
        slice.base64 === undefined ||
        slice.size > MAX_PASTED_BYTES
      ) {
        whole = false;
        break;
      }
      slices.push(slice.base64);
      type = slice.mediaType;
      offset = slice.next;
    } while (offset !== undefined);
    if (whole && slices.length > 0)
      images.push({
        name: item.filename || `pasted image ${images.length + 1}`,
        type,
        base64: slices.join(""),
      });
  }
  return images;
}

/**
 * Whether a prompt is the person's own words typed in this window, the one
 * kind whose images a window chat's turn sends: not a slash command, and not
 * a plugin's, the page's words this module types in among them.
 */
const typedHere = ({
  text,
  origin,
  command,
  isMeta,
}: {
  text: string;
  origin: NonNullable<PromptSeen["origin"]>;
  command?: unknown;
  isMeta?: true;
}): boolean =>
  origin.kind !== "plugin" &&
  command === undefined &&
  turnWords(text, { origin, command: null, meta: isMeta === true }).from ===
    "window";

/** The image types a file named in a prompt is sent as, by its extension. */
const IMAGE_TYPES: Readonly<Record<string, string>> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

/** An image file's extension at the end of a path, for the patterns below. */
const IMAGE_END = `\\.(?:${Object.keys(IMAGE_TYPES).join("|")})`;

/**
 * The image files dragged into the window with a prompt, by the path the
 * drop wrote into its words. `prompt.submit` marks no drag (a dropped file
 * that Claude Code does not attach comes as words alone), so a path counts
 * only in the form a drop writes it: an absolute path that is a whole
 * whitespace-separated token of its own, either in quotes or with at least
 * one character escaped by a backslash. A path written in a sentence does
 * not count: one inside other characters (`open("/tmp/a.png")`,
 * `src='/a.png'`, `"/a.png",`), or a bare one with nothing escaped
 * (`look at /tmp/a.png please`), which a drop with nothing to escape writes
 * the same as typing does, so such a drop is not sent either. A path typed
 * exactly as a drop writes it, quoted or escaped and standing alone, cannot
 * be told from one and counts. Each once, in the order the words name them.
 */
export function droppedImagePaths(text: string): string[] {
  const found: string[] = [];
  // Whole tokens: nothing but whitespace or the text's ends around them.
  const dropped = new RegExp(
    `(?<![^ \\t\\r\\n])(?:(['"])(/[^'"\\n]*?${IMAGE_END})\\1|(/(?:\\\\.|[^ \\t\\r\\n'"\\\\])+?${IMAGE_END}))(?![^ \\t\\r\\n])`,
    "gi",
  );
  for (const match of text.matchAll(dropped)) {
    const escaped = match[3];
    if (escaped !== undefined && !escaped.includes("\\")) continue;
    const path = match[2] ?? escaped!.replace(/\\(.)/g, "$1");
    if (!found.includes(path)) found.push(path);
  }
  return found;
}

/**
 * The image files dragged into the window (`droppedImagePaths`), read whole
 * from the disk (`$.fs.read`, which reads at most 4 MiB): each by its
 * file's name and the type its extension says, at most `MAX_PASTED_IMAGES`.
 * One that cannot be read is left out, and the prompt goes on all the same.
 */
export async function droppedImages(
  paths: readonly string[],
  read: (path: string) => Promise<{ base64: string }>,
): Promise<WindowImage[]> {
  const images: WindowImage[] = [];
  for (const path of paths) {
    if (images.length >= MAX_PASTED_IMAGES) break;
    const type = IMAGE_TYPES[path.split(".").pop()!.toLowerCase()];
    const file = await read(path).catch(() => null);
    if (type === undefined || file === null || file.base64 === "") continue;
    images.push({ name: path.split("/").pop()!, type, base64: file.base64 });
  }
  return images;
}

/** The most base64 one beginning's images take together: `MAX_PASTED_BYTES` of bytes, padded, so a turn's post (and its resend) stays small. */
const MAX_POST_BASE64 = Math.ceil(MAX_PASTED_BYTES / 3) * 4;
/** The most base64 the prompts waiting for their turn keep together (`noteSubmitted`): two beginnings' worth. */
export const MAX_KEPT_BASE64 = 2 * MAX_POST_BASE64;

/**
 * The images one beginning sends, in order: at most `MAX_PASTED_IMAGES`,
 * and together within `MAX_POST_BASE64`; one that would pass it is left out,
 * and a smaller one after it may still go.
 */
export function withinPost(images: readonly WindowImage[]): WindowImage[] {
  const kept: WindowImage[] = [];
  let total = 0;
  for (const image of images) {
    if (kept.length >= MAX_PASTED_IMAGES) break;
    if (total + image.base64.length > MAX_POST_BASE64) continue;
    total += image.base64.length;
    kept.push(image);
  }
  return kept;
}

/** What a prompt says in a window chat: the person's words, or a short line of what woke the chat (`turnWords`). */
export interface TurnWords {
  from: "window" | "harness";
  text: string;
}

/** The prompts seen at `prompt.submit` whose turn has not begun yet, oldest first (`seenFor`). */
const submitted: PromptSeen[] = [];
/** The most prompts kept for a turn to begin, and how long each is kept. */
const SEEN_MAX = 20;
const SEEN_MS = 5 * 60_000;

/**
 * The tags Claude Code wraps what it puts into a prompt in: a background
 * task's notification, a message of a teammate or of another session, a
 * reminder, a slash command's name, message and arguments, a local command's
 * output and a shell command typed with `!` with its output. They say what a
 * prompt is only where Claude Code does not name the person as its sender, who
 * may type any of them, and only where it begins with one (`firstTag`).
 */
const HARNESS_TAGS = [
  "task-notification",
  "teammate-message",
  "cross-session-message",
  "system-reminder",
  "command-name",
  "command-message",
  "command-args",
  "local-command-stdout",
  "local-command-stderr",
  "local-command-caveat",
  "bash-input",
  "bash-stdout",
  "bash-stderr",
] as const;

/** A tag's words, the first block of it; null when the text has none. */
function tagWords(text: string, tag: string): string | null {
  const found = new RegExp(`<${tag}>([\\s\\S]*?)(?:</${tag}>|$)`).exec(text);
  return found === null ? null : found[1]!.trim();
}

/** The line a prompt from elsewhere than the person is kept as, by where the engine says it came from. */
const ORIGIN_LINES: Record<string, string> = {
  "scheduled-trigger": "A scheduled prompt ran",
  peer: "A message from another Claude session",
  "peer-send-message": "A message from another Claude session",
  "projects-relay": "A message from the coordinating session",
  coordinator: "A message from the coordinating session",
  observer: "A report from an observer agent",
  "observer-activity": "An activity digest for this agent",
  "slack-ping": "A ping from Slack",
  "auto-continuation": "Claude Code went on after an action in the window",
};

/** The line of a prompt Claude Code made that nothing else says what it is. */
const UNNAMED_LINE = "A message Claude Code made";

/** The line of the turn a session begins by itself as Claude Code brings it back after its process ended unexpectedly. */
const RESTARTED_LINE = "Claude Code restarted and goes on with the work";

/** Whether the session came back (a `SessionStart` of source `resume`) and no turn began since. */
let resumed = false;

/** The senders that are the person: at the window's prompt, from a phone, and through the SDK host. */
const PERSON_ORIGINS: readonly string[] = ["composer", "bridge", "sdk"];

/** Whether the sender Claude Code names is the person, or a plugin that submitted the prompt as their words (`asUser`). */
const namesPerson = (origin: PromptSeen["origin"]): boolean =>
  origin !== null &&
  (PERSON_ORIGINS.includes(origin.kind) ||
    (origin.kind === "plugin" && origin.asUser === true));

/** The line of a prompt whose sender Claude Code names as another than the person; null where it names none this plugin knows. */
function originLine(
  origin: NonNullable<PromptSeen["origin"]>,
  text: string,
): string | null {
  switch (origin.kind) {
    case "task-notification":
      return taskLine(text);
    case "engine":
      return tagLine(text) ?? UNNAMED_LINE;
    case "plugin":
      return origin.name
        ? `A message from the ${origin.name} plugin`
        : "A message from a plugin";
    case "channel":
      return origin.server
        ? `A message from the ${origin.server} channel`
        : "A message from a channel";
    default:
      return ORIGIN_LINES[origin.kind] ?? null;
  }
}

/**
 * A line with its addresses and paths left out: a URL, a Windows path
 * (`C:\a`), and `/a/b`, `~/a`, `./a` or `../a` where a word or a value
 * (after `=` or `:`) begins.
 */
function withoutPaths(line: string): string {
  return line
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s"'`)]*/gi, "…")
    .replace(/\b[a-z]:\\[^\s"'`)]*/gi, "…")
    .replace(/(^|[\s"'(`=:])(?:~|\.{1,2})?\/[^\s"'`)]*/g, "$1…");
}

/**
 * A background task's notification as one line: its summary, the first
 * line, with no paths and no closing note in brackets (an exit code), as
 * `Background command "Wait one minute" completed`; else what its status
 * says. Never its ids, its output file or its output.
 */
function taskLine(text: string): string {
  const summary = tagWords(text, "summary")?.split("\n")[0] ?? "";
  const line = withoutPaths(summary.replace(/\s*\([^()]*\)\s*$/, ""))
    .trim()
    .slice(0, MAX_LABEL);
  if (line !== "") return line;
  const status = tagWords(text, "status");
  if (status === "completed") return "A background task completed";
  if (status === "failed") return "A background task failed";
  if (status === "killed" || status === "stopped")
    return "A background task was stopped";
  return "A background task finished";
}

/** A message of a teammate in a prompt: its name, and what it wrote. */
const MATE_MESSAGE =
  /<teammate-message teammate_id="([^"]*)"[^>]*>\n?([\s\S]*?)(?:<\/teammate-message>|$)/g;

/** What Claude Code itself says of a teammate in such a message, by its JSON's `type`. */
const MATE_NEWS: Record<string, string> = {
  idle_notification: "went idle",
  shutdown_approved: "ended",
  teammate_terminated: "ended",
};

/**
 * What teammates' messages, which Claude Code gives the main conversation
 * together, are as one line: who wrote, else who ended, else who went idle.
 * Never what they wrote. That a teammate is gone comes from `system`, which
 * is none, naming it.
 */
function mateLine(text: string): string {
  const named = new Map<string | null, Set<string>>();
  for (const [, id, body] of text.matchAll(MATE_MESSAGE)) {
    const type = /^\{"type":"(\w+)"/.exec(body!)?.[1];
    const news = (type && MATE_NEWS[type]) ?? null;
    const mate =
      id === "system" ? /"message":"(\S+) has shut down/.exec(body!)?.[1] : id;
    if (mate === undefined) continue;
    named.set(news, (named.get(news) ?? new Set()).add(withoutPaths(mate)));
  }
  for (const news of [null, "ended", "went idle"]) {
    const mates = named.get(news);
    if (mates === undefined) continue;
    const who = `${mates.size === 1 ? "teammate" : "teammates"} ${[...mates].join(", ")}`;
    return (
      news === null
        ? `A message from ${who}`
        : `${who[0]!.toUpperCase()}${who.slice(1)} ${news}`
    ).slice(0, MAX_LABEL);
  }
  return "A message from a teammate";
}

/** What Claude Code says before a message of a teammate or of another session. */
const SESSION_SAID = /^Another Claude session sent a message[^\n]*\n/;

/** The tag of Claude Code's that a prompt begins with; null for none, as where its person's words quote one. */
const firstTag = (text: string): (typeof HARNESS_TAGS)[number] | null => {
  const said = text.trimStart().replace(SESSION_SAID, "");
  return (
    HARNESS_TAGS.find((tag) => new RegExp(`^<${tag}[ >]`).test(said)) ?? null
  );
};

/** The slash command that Claude Code's own block names, which a command's turn begins with; null for any other text. */
function commandIn(text: string): PromptSeen["command"] {
  if (!firstTag(text)?.startsWith("command-")) return null;
  const name = tagWords(text, "command-name");
  return name === null
    ? null
    : { name, args: tagWords(text, "command-args") ?? "" };
}

/** The line of a prompt whose sender is not named, by the tag it begins with; null for none that says it. */
function tagLine(text: string): string | null {
  const first = firstTag(text);
  if (first === "task-notification") return taskLine(text);
  if (first === "teammate-message") return mateLine(text);
  if (first === "cross-session-message") return ORIGIN_LINES.peer!;
  if (first === "system-reminder") return "A reminder from Claude Code";
  if (first?.startsWith("bash-")) return "A shell command ran in the window";
  if (first?.startsWith("local-command-"))
    return "A local command ran in the window";
  return null;
}

/** A slash command as the person typed it: `/review the diff`. */
function slashLine(name: string, args: string): string {
  const command = name.startsWith("/") ? name : `/${name}`;
  return args.trim() === "" ? command : `${command} ${args.trim()}`;
}

/**
 * Whose a prompt is, for its window chat: the one rule, for a prompt a turn
 * begins with and for one a running turn is handed. The person's own words,
 * as typed, whatever they quote, a slash command as its line; or, for a prompt
 * Claude Code or another plugin made, a short line of what woke the chat,
 * never its paths, ids or output.
 *
 * `said` is what Claude Code says of the prompt (`saidOf`). Its text says what
 * it is only where that names no sender, as for a shell line. One that nothing
 * at all says the sender of is the person's: a notice shown as theirs is a
 * smaller fault than their own words shown nowhere.
 */
export function turnWords(
  text: string,
  said: Pick<PromptSaid, "origin" | "command" | "meta"> | null,
): TurnWords {
  const origin = said?.origin ?? null;
  const meta = said?.meta === true;
  // A turn that begins with no prompt at all has no words to hide.
  const made = meta || (said === null && text.trim() === "");
  const line =
    !meta && namesPerson(origin)
      ? null
      : ((origin && originLine(origin, text)) ??
        tagLine(text) ??
        (made ? UNNAMED_LINE : null));
  if (line !== null) return { from: "harness", text: line };
  const command = said === null ? commandIn(text) : said.command;
  return {
    from: "window",
    text: command === null ? text : slashLine(command.name, command.args),
  };
}

/** One message a turn of the window began with: what it says, whose it is, the page's keys it takes and the images pasted with it. */
interface Begun {
  text: string;
  from: "window" | "page" | "wake" | "harness";
  took: string[];
  images: WindowImage[];
  /**
   * When its person sent it at the prompt while a turn ran (`PromptSeen.behind`),
   * by the window's clock: that turn's reply is none they had read. A post says
   * how long ago it was (`begunAgo`). Absent for any other message: what is
   * sent with no turn under way is said as its turn begins, since devcorner
   * dates a reply as its post comes, which a lost connection may hold until
   * after its person read and answered it.
   */
  at?: number;
  goesOn?: true;
}

/** One of several messages of a turn's beginning as its post says it (`Mirror.begin`): `images` is how many of the beginning's are its own, the next ones in the messages' order. */
interface BeginMessage extends Omit<Begun, "images"> {
  images: number;
}

/**
 * How a turn that began with `begun`, in order, is told to its window chat.
 * Several are also said as one, all that their person wrote under the kind
 * that keeps it (`window` before `page`), since a devcorner from before
 * `messages` reads only that. Their images together stay within one post
 * (`MAX_POST_BASE64`).
 */
function beginOf(begun: readonly Begun[]): NonNullable<Mirror["begin"]> {
  if (begun.length === 1) return { ...begun[0]! };
  let left = MAX_POST_BASE64;
  const messages = begun.map((one) => ({
    ...one,
    images: one.images.filter((image) => {
      if (image.base64.length > left) return false;
      left -= image.base64.length;
      return true;
    }),
  }));
  const from =
    (["window", "page", "wake"] as const).find((kind) =>
      messages.some((one) => one.from === kind),
    ) ?? "harness";
  const persons = messages.filter(
    (one) => one.from === "window" || one.from === "page",
  );
  const said = persons.length > 0 ? persons : messages;
  return {
    text: said.map((one) => one.text).join("\n\n"),
    from,
    took: messages.flatMap((one) => one.took),
    images: messages.flatMap((one) => one.images),
    messages: messages.map((one) => ({ ...one, images: one.images.length })),
  };
}

/**
 * A beginning as a post made at `now` says it: how long before it each of its
 * messages was typed (`ago`, ms) in place of when, since this machine's clock
 * is not devcorner's. A post sent again says it anew.
 */
function begunAgo(begin: NonNullable<Mirror["begin"]>, now: number) {
  const said = <One extends { at?: number }>({ at, ...one }: One) => ({
    ...one,
    ...(at === undefined ? {} : { ago: Math.max(0, Math.round(now - at)) }),
  });
  const { messages, ...one } = said(begin);
  return { ...one, ...(messages && { messages: messages.map(said) }) };
}

/** One prompt of a turn's beginning: its text, and what its row of the conversation says of it; null where no row does, as for a command's. */
interface OpeningPrompt {
  text: string;
  row: PromptRow | null;
}

/**
 * The prompts that entered the conversation, by their rows (`session.append`,
 * door `prompt`), and whose turn's beginning this plugin has not heard yet:
 * one group a turn, oldest first.
 *
 * `turn.start` alone does not say which rows are its own. Claude Code holds it
 * back while this plugin's `turn.complete` of the turn before waits on
 * devcorner, but goes on by itself after some 3 s: the turn runs, ends, and
 * later ones add their rows before the first is heard to begin. So a row is
 * tied to its turn as it comes. The turn's first `turn.step`, never held back,
 * follows its rows and names it (`promptsStep`). A turn stopped before any
 * step says so in a row of its own (`promptsCut`), and what follows is the
 * next turn's. A group leaves with the one turn it is of (`promptsBegin`).
 *
 * What its person typed while a turn ran, and Claude Code handed that turn
 * after a step's results, is tied to it here too, in its group's `joined`
 * (`promptsJoin`): the turn is the one that made the last step. It stays
 * there until the turn's beginning was told (`promptsJoined`).
 *
 * Kept in `$.state` too (`keepPrompts`): the beginnings held back as a reload
 * comes are heard by the next copy, which saw none of their rows.
 */
let prompts: PromptGroup[] = [];
/** The one read of the groups the copy before this one kept, which every hook that reads or changes them waits for, so that each does in the order the events came. */
let promptsTaken: Promise<void> | null = null;

const promptsCopy = (groups: readonly PromptGroup[]): PromptGroup[] =>
  groups.map((group) => ({
    ...group,
    rows: [...group.rows],
    ...(group.joined && { joined: [...group.joined] }),
  }));

async function takePrompts($: Engine): Promise<void> {
  prompts = await read($, promptsKept)
    .then(promptsCopy)
    .catch((error: unknown) => {
      $.ui.log(
        `devcorner could not read the prompts whose turn is still to begin: ${errorText(error)}`,
        { to: "debug" },
      );
      return [];
    });
}

async function keepPrompts($: Engine): Promise<void> {
  await update($, promptsKept, () => promptsCopy(prompts)).catch(
    (error: unknown) =>
      $.ui.log(
        `devcorner could not keep the prompts whose turn is still to begin: ${errorText(error)}`,
        { to: "debug" },
      ),
  );
}

/**
 * The prompt `text` as the row just added says it. A slash command's (door
 * `command`) holds Claude Code's own block naming the command, which its turn
 * begins with.
 */
function promptRow(
  text: string,
  origin: unknown,
  isMeta: true | undefined,
  content: readonly { type: string }[],
  door?: "command",
): PromptRow {
  const last = submitted.at(-1);
  const row: PromptRow = {
    text,
    origin: origin as PromptRow["origin"],
    command: door === "command" ? commandIn(text) : null,
    meta: isMeta === true,
    attached: content.some((block) => block.type !== "text"),
    images: [],
    after: last?.at ?? 0,
    back: false,
  };
  // Sent with no turn under way, it was taken back before its row came.
  row.back =
    last !== undefined && last.back === true && submittedAs(last, text, row);
  return row;
}

/** How the row of a message handed to the running turn begins where the message has no words: its line, after the one that says a message came, is empty, and so is the next, which follows any words. */
const HANDED_NO_WORDS = /^<system-reminder>\n[^\n]+\n\n\n/;

/**
 * What was sent here that Claude Code hands the running turn as `row`, which
 * holds it on lines of its own amid Claude Code's words: the longest of what
 * waits there (`sentHere`) or was submitted lately. "" for an image the SDK
 * host sent alone (`HANDED_NO_WORDS`). Null for what was not submitted as a
 * prompt.
 */
async function wordsHanded($: Engine, row: string): Promise<string | null> {
  const lines = `\n${row}\n`;
  let words: string | null = null;
  for (const { text } of [...(await read($, sentHere)), ...submitted])
    if (
      text.length > (words?.length ?? -1) &&
      (text === "" ? HANDED_NO_WORDS.test(row) : lines.includes(`\n${text}\n`))
    )
      words = text;
  return words;
}

/**
 * Says in the debug log that the chat is told nothing of a prompt of this
 * turn, and whose Claude Code says it is, never what it said: so words of the
 * person's that a later Claude Code gives some other way can be found.
 */
async function leftOut($: Engine, row: PromptRow): Promise<void> {
  const now = await $.clock.now();
  const seen = seenFor(submitted, row.text, now, row, false);
  const { kind, name } = (seen ?? row).origin ?? { kind: "none" };
  $.ui.log(
    [
      `devcorner told the chat nothing of a prompt: its sender is ${[kind, name].filter(Boolean).join(" ")}`,
      ...(seen?.meta || row.meta ? ["Claude Code marks it as its own"] : []),
      ...(seen === null ? ["it was not seen submitted"] : []),
    ].join(", "),
    { to: "debug" },
  );
}

/** The group rows are still added to: its turn has made no step and was not stopped. */
const gathering = () =>
  prompts.find((group) => group.turn === null && !group.cut);

/** A prompt's row came. */
async function promptsRow($: Engine, row: PromptRow): Promise<void> {
  await (promptsTaken ??= takePrompts($));
  const group = gathering();
  if (group === undefined)
    prompts.push({ turn: null, cut: false, rows: [row] });
  else group.rows.push(row);
  void keepPrompts($);
}

/** The main loop's turn that made the last step; null before this copy saw one. */
let stepped: string | null = null;

/** The main loop's turn `turnId` made a step: the rows before it are its own. */
async function promptsStep($: Engine, turnId: string): Promise<void> {
  stepped = turnId;
  await (promptsTaken ??= takePrompts($));
  const group = gathering();
  if (group === undefined) return;
  group.turn = turnId;
  void keepPrompts($);
}

/** The rows that come next are of no turn before them: it was stopped before its first step, or its conversation ended. */
async function promptsCut($: Engine): Promise<void> {
  await (promptsTaken ??= takePrompts($));
  const group = gathering();
  if (group === undefined) return;
  group.cut = true;
  void keepPrompts($);
}

/** Typed words joined the turn that runs (`JoinedRow`). */
async function promptsJoin($: Engine, row: JoinedRow): Promise<void> {
  await (promptsTaken ??= takePrompts($));
  // A copy a reload loaded since that turn's last step knows it by its start.
  const turnId = stepped ?? (await read($, turn).catch(() => null));
  if (turnId === null) return;
  const group = prompts.find((one) => one.turn === turnId);
  if (group === undefined)
    prompts.push({ turn: turnId, cut: false, rows: [], joined: [row] });
  else (group.joined ??= []).push(row);
  void keepPrompts($);
}

/** What joined the turn `turnId`, whose beginning was told, since it was last asked. */
async function promptsJoined($: Engine, turnId: string): Promise<JoinedRow[]> {
  await (promptsTaken ??= takePrompts($));
  const group = prompts.find((one) => one.turn === turnId);
  if (group === undefined) return [];
  prompts = prompts.filter((one) => one !== group);
  void keepPrompts($);
  return group.joined ?? [];
}

/** The rows of the turn `turnId`, which begins with `text`; no other turn has them any more. One that made no step yet is known by that text. */
async function promptsBegin(
  $: Engine,
  turnId: string,
  text: string,
): Promise<PromptRow[]> {
  await (promptsTaken ??= takePrompts($));
  const group =
    prompts.find((one) => one.turn === turnId) ??
    prompts.find(
      (one) => one.turn === null && one.rows.some((row) => row.text === text),
    );
  if (group === undefined) return [];
  const { rows } = group;
  // What joined it already follows its beginning.
  if (group.joined === undefined)
    prompts = prompts.filter((one) => one !== group);
  else group.rows = [];
  void keepPrompts($);
  return rows;
}

/** Words typed in the window that joined its turn, as that turn's post carries them (`MirrorPayload.typed`): under their row's id, which a post sent again names again, with the images pasted with them; "" for images sent alone. */
interface TypedWords {
  key: string;
  text: string;
  images: WindowImage[];
}

/**
 * Tells what its person typed into the turn `turnId` since it was last asked
 * (`promptsJoined`): this window's conversation, and its window chat `m`,
 * null for none, each message in a post of its own that carries what the turn
 * said before it, so the page draws it where it joined. Never waits for a
 * post: a turn's step goes on meanwhile.
 */
async function tellTyped(
  $: Engine,
  turnId: string,
  m: Mirror | null,
): Promise<void> {
  const rows = await promptsJoined($, turnId);
  if (rows.length === 0) return;
  const seen = seenOf(
    rows.map((row) => ({ text: row.text, row })),
    await $.clock.now(),
  );
  const typed = rows.map(({ key, text }, at): TypedWords => {
    keepExchange(exchanges, "person", text);
    return { key, text, images: seen[at]?.images ?? [] };
  });
  if (m !== null) void mirrorPost($, { of: m, typed }).catch(() => undefined);
}

/** How the row Claude Code adds as its person or a plugin stops a turn begins. */
const INTERRUPTED = "[Request interrupted by user";

/**
 * The prompts a turn that begins with `text` holds, in order. Claude Code
 * begins what its person sent behind a turn as one turn, whose `turn.start`
 * says the last of them alone; each adds a row just before it. A turn whose
 * text no row says, a shell line's, begins with that text.
 */
function openingOf(
  rows: readonly PromptRow[],
  text: string,
  now: number,
): OpeningPrompt[] {
  // A row Claude Code hides is no message, nor is a command's or one it made
  // itself, unless it is what begins the turn. Words that begin with a
  // command's tag have a command's row too: what was submitted tells the two
  // apart.
  const shown = rows.filter(
    (row) =>
      row.text === text ||
      (!row.meta &&
        row.origin?.kind !== "engine" &&
        (row.command === null ||
          saidOf({ text: row.text, row }, now, false)?.command === null)),
  );
  return shown.some((row) => row.text === text)
    ? shown.map((row) => ({ text: row.text, row }))
    : [{ text, row: null }];
}

/**
 * What Claude Code says of a prompt: as it was submitted (`seenFor`), else as
 * its row says it, and its own by either. The submission goes first, since a
 * row may name no sender: the SDK host's never does. Both a turn's opening and
 * words handed to a running turn are asked of here; `take` is false where the
 * same prompt is asked of again (`seenOf`, for its images).
 */
function saidOf(
  { text, row }: OpeningPrompt,
  now: number,
  take = true,
): PromptSaid | null {
  const seen = seenFor(submitted, text, now, row, take);
  return seen !== null && row?.meta ? { ...seen, meta: true } : (seen ?? row);
}

/** What Claude Code says of each of a turn's prompts (`saidOf`). The last is the newest, so of two with the same words each has its own; one submitted after a row came is a later turn's. */
const seenOf = (
  opening: readonly OpeningPrompt[],
  now: number,
): (PromptSaid | null)[] =>
  opening
    .toReversed()
    .map((one) => saidOf(one, now))
    .toReversed();

/** Which of a turn's prompts is the page's words typed in (`takesTyped`); -1 for none. */
const pagePrompt = (opening: readonly OpeningPrompt[]): number =>
  opening.findIndex(
    ({ text, row }) =>
      (row === null || row.origin?.kind === "plugin") &&
      takesTyped(typedFromPage, text),
  );

/** Which of a turn's prompts, but for the page's words at `page`, this plugin submitted in its own name: a wake, `/dc`'s ask, a move's note; -1 for none. */
const ownPrompt = (opening: readonly OpeningPrompt[], page: number): number =>
  opening.findIndex(
    ({ text, row }, at) =>
      at !== page &&
      (row === null
        ? firstTag(text) === null
        : row.command === null &&
          row.origin?.kind === "plugin" &&
          row.origin.name === "devcorner" &&
          row.origin.asUser !== true),
  );

/**
 * Keeps what `prompt.submit` saw of a prompt, for the turn it begins
 * (`seenFor`), in `kept`. A prompt whose words went to the turn under way
 * begins no turn and is never taken, so the images kept stay within
 * `MAX_KEPT_BASE64` together: the oldest prompts let go of theirs first,
 * and the newest always keeps its own.
 */
export function noteSubmitted(kept: PromptSeen[], seen: PromptSeen): void {
  kept.push(seen);
  if (kept.length > SEEN_MAX) kept.splice(0, kept.length - SEEN_MAX);
  let total = 0;
  for (let at = kept.length - 1; at >= 0; at--) {
    const one = kept[at]!;
    total += one.images.reduce((sum, image) => sum + image.base64.length, 0);
    if (total > MAX_KEPT_BASE64 && one !== seen) one.images = [];
  }
}

/** Whether a prompt was submitted as `one`: with its text, which a command's `row` holds too where a person's words begin with a command's tag, or, for such a row, as that command with the same arguments; and from where that row says it came; for a row that names no sender, by whether Claude Code marks both as its own, since a schedule's prompt may say what the SDK host's does. */
const submittedAs = (
  one: PromptSeen,
  text: string,
  row: PromptRow | null,
): boolean =>
  (one.text === text ||
    (row !== null &&
      row.command !== null &&
      one.command !== null &&
      slashLine(one.command.name, one.command.args) ===
        slashLine(row.command.name, row.command.args))) &&
  (row === null ||
    one.origin?.kind === row.origin?.kind ||
    (row.origin?.kind === "unclassified" && one.meta === row.meta));

/**
 * The prompt `text` was submitted as, taken from those kept unless `take` is
 * false: the newest that is that one (`submittedAs`), and where the
 * prompt has a `row`, submitted before it. One submitted with that very text
 * goes ahead of a command, since words may begin with the block of a command
 * that was sent after them. Null when none is.
 */
export function seenFor(
  kept: PromptSeen[],
  text: string,
  now: number,
  row: PromptRow | null = null,
  take = true,
): PromptSeen | null {
  // A prompt known by its row may have waited behind a turn for longer.
  if (row === null)
    for (let at = kept.length - 1; at >= 0; at--)
      if (now - kept[at]!.at > SEEN_MS) kept.splice(at, 1);
  const is = (one: PromptSeen) =>
    submittedAs(one, text, row) && (row === null || one.at <= row.after);
  let at = kept.findLastIndex((one) => one.text === text && is(one));
  if (at === -1) at = kept.findLastIndex(is);
  if (at === -1) return null;
  return take ? kept.splice(at, 1)[0]! : kept[at]!;
}

/** A tool's short name: its full MCP name, `mcp__<server>__<tool>`, without the prefix; any other name as it is. */
const shortToolName = (name: string): string => name.replace(/^mcp__.*__/, "");

/**
 * The tools a ToolSearch call selects (`select:a,b`) by their short names, as
 * words (`select: a, b`). Any other text is as it came: a command's text is
 * what a permission ask is answered on, so it is never rewritten.
 */
export function shortToolNames(text: string): string {
  const list = /^select:(\S+)$/.exec(text)?.[1];
  return list === undefined
    ? text
    : `select: ${list.split(",").map(shortToolName).join(", ")}`;
}

/** A tool call's label from its arguments: the first line of the first that is a string, a ToolSearch selection by short names, cut; "" when none is. */
function argsLabel(args: Record<string, unknown>): string {
  const first = Object.values(args).find((v) => typeof v === "string");
  return typeof first === "string"
    ? shortToolNames(first.split("\n")[0]!).slice(0, MAX_LABEL)
    : "";
}

/**
 * What a permission ask is answered on: what its call runs or is of
 * (`askedLines`), every line of it, and the file or folder it names (`file`),
 * with where a link takes it; cut only with a mark (`askLabel`).
 */
function askedOf(
  tool: string,
  input: unknown,
  file: AskedFile | null,
): ReturnType<typeof askLabel> {
  return askLabel([
    ...askedLines(tool, input),
    ...(file === null
      ? []
      : [
          file.place === null
            ? file.named
            : placeSaid(file.named, file.place, file.root),
        ]),
  ]);
}

/** The arguments of a tool call's JSON, or null when they do not parse to an object. */
function toolArgs(json: string): Record<string, unknown> | null {
  try {
    const input: unknown = JSON.parse(json);
    return input !== null && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * A tool call as its line in a window chat goes: its short name, with no
 * MCP prefix (`mcp__github__get_me` is `get_me`), and, for one of
 * devcorner's own tools, its short arguments, from which devcorner names
 * what it acts on by the project chat's rule; for any other, whose
 * arguments stay here but whose own detail is sent (`toolDetail`), one
 * short label (`lineLabel`).
 */
export function toolCall(
  name: string,
  json: string,
): { toolName: string; input: MirrorToolInput; detail?: string } {
  const toolName = shortToolName(name);
  if (!DEVCORNER_TOOL.test(name)) {
    const detail = toolDetail(name, json);
    return {
      toolName,
      input: { label: lineLabel(json) },
      ...(detail === null ? {} : { detail }),
    };
  }
  return { toolName, input: { args: shortArgs(toolArgs(json)) } };
}

/** The short arguments of a call of devcorner's own tools, from which devcorner names what it acts on. */
function shortArgs(input: unknown): Record<string, string | number> {
  const args: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(input ?? {}))
    if (
      // A call's text names nothing it acts on, and may be what it hands
      // over (a message, a sign-in's code), so it stays here.
      key !== "text" &&
      ((typeof value === "string" && value.length <= LINE_ARG) ||
        typeof value === "number")
    )
      args[key] = value;
  return args;
}

/** The most a tool call's detail, and what it printed, holds as the page draws them: devcorner keeps no more (`MAX_CHAT_TOOL_DETAIL`). */
export const MAX_TOOL_TEXT = 2_000;

/** A text's lines with no empty last one, as a text ending at a newline gives it. */
function toolLines(text: string): string[] {
  const lines = text.split("\n");
  return lines.at(-1) === "" ? lines.slice(0, -1) : lines;
}

/**
 * A text kept to `MAX_TOOL_TEXT`, its first lines whole: a line past them is
 * dropped, and the one it stops at is cut at a word, so a call that prints
 * pages sends a page, not half a line.
 */
export function cutToolText(text: string): string {
  const whole = text.trim();
  if (whole.length <= MAX_TOOL_TEXT) return whole;
  const kept: string[] = [];
  let left = MAX_TOOL_TEXT;
  for (const line of toolLines(whole)) {
    if (line.length + 1 > left) break;
    kept.push(line);
    left -= line.length + 1;
  }
  if (kept.length === 0) {
    const cut = whole.slice(0, MAX_TOOL_TEXT);
    const at = cut.search(/\s\S*$/);
    return at === -1 ? cut : cut.slice(0, at);
  }
  return `${kept.join("\n")}\n…`;
}

/**
 * A small diff of one edit, as the window's terminal draws it: the lines the
 * old and the new text share at their start and at their end kept as they
 * are, and the block between them removed and added, an `…` where text is
 * left out.
 */
export function editDiff(oldText: string, newText: string): string {
  const before = toolLines(oldText);
  const after = toolLines(newText);
  let start = 0;
  while (
    start < before.length &&
    start < after.length &&
    before[start] === after[start]
  )
    start += 1;
  let end = 0;
  while (
    end < before.length - start &&
    end < after.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  )
    end += 1;
  const removed = before.slice(start, before.length - end);
  const added = after.slice(start, after.length - end);
  // Text that changed nothing is no diff.
  if (removed.length === 0 && added.length === 0) return "";
  return [
    ...(start === 0 ? [] : ["…"]),
    ...removed.map((line) => `-${line}`),
    ...added.map((line) => `+${line}`),
    ...(end === 0 ? [] : ["…"]),
  ].join("\n");
}

/** The text of an argument, when it is one. */
function argText(args: Record<string, unknown>, key: string): string | null {
  const value = args[key];
  return typeof value === "string" ? value : null;
}

/**
 * What a tool call goes in with, as the window's own terminal shows it: an
 * edit's change as a small diff (`editDiff`), a shell call's command, a
 * read's or a write's file. Any other call shows nothing, since what it went
 * in with is not what the terminal draws. Null for none.
 */
export function toolDetail(name: string, json: string): string | null {
  const args = toolArgs(json);
  if (args === null) return null;
  switch (shortToolName(name)) {
    case "Bash": {
      const command = argText(args, "command");
      return command === null ? null : cutToolText(command);
    }
    case "Read":
    case "Write":
    case "NotebookEdit": {
      const path = argText(args, "file_path") ?? argText(args, "notebook_path");
      return path === null ? null : cutToolText(path);
    }
    case "Edit": {
      const before = argText(args, "old_string");
      const after = argText(args, "new_string");
      return before === null || after === null
        ? null
        : cutToolText(editDiff(before, after));
    }
    case "MultiEdit": {
      const edits = Array.isArray(args.edits) ? args.edits : [];
      const diff = edits.flatMap((raw) => {
        const edit = raw as { old_string?: unknown; new_string?: unknown };
        return typeof edit?.old_string === "string" &&
          typeof edit.new_string === "string"
          ? [editDiff(edit.old_string, edit.new_string)]
          : [];
      });
      return diff.length === 0 ? null : cutToolText(diff.join("\n"));
    }
    default:
      return null;
  }
}

/**
 * What a tool call came back with, as the window's terminal shows it: what a
 * shell call printed, its output and its errors, the lines a read gave, and
 * the reply of a subagent that ran in the foreground (one in the background
 * replies later, `tellReply`). Any other call shows nothing: its result is
 * the model's to read, not the person's to scroll. Null for none, and for a
 * call that printed nothing.
 */
export function toolOutput(name: string, response: unknown): string | null {
  const result = response as {
    stdout?: unknown;
    stderr?: unknown;
    file?: { content?: unknown } | null;
    content?: unknown;
  } | null;
  if (result === null || typeof result !== "object") return null;
  if (name === "Agent") {
    const said = (Array.isArray(result.content) ? result.content : []).flatMap(
      (block: unknown) => {
        const { type, text } = (block ?? {}) as {
          type?: unknown;
          text?: unknown;
        };
        return type === "text" && typeof text === "string" && text.trim() !== ""
          ? [text.trim()]
          : [];
      },
    );
    return said.length === 0 ? null : cutToolText(said.join("\n\n"));
  }
  if (shortToolName(name) === "Bash") {
    const parts = [result.stdout, result.stderr].filter(
      (one): one is string => typeof one === "string" && one.trim() !== "",
    );
    return parts.length === 0 ? null : cutToolText(parts.join("\n"));
  }
  if (shortToolName(name) !== "Read") return null;
  const content = result.file?.content;
  return typeof content === "string" && content.trim() !== ""
    ? cutToolText(content)
    : null;
}

/**
 * A tool call's label as its line in a window chat says it, cut at a word
 * to one short line: the first line of its first string argument, a path
 * (an argument named `path` or `..._path`, as `file_path`) by its file's
 * name alone, and a command by its first words, a leading `cd <dir> &&`
 * left out, and a ToolSearch selection by short names (`shortToolNames`); ""
 * for none.
 */
export function lineLabel(json: string): string {
  const [key, value] =
    Object.entries(toolArgs(json) ?? {}).find(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ) ?? [];
  const first = shortToolNames(value?.split("\n")[0]!.trim() ?? "");
  const words = /(?:^|_)path$/.test(key ?? "")
    ? (first
        .split(/[\\/]/)
        .filter((piece) => piece !== "")
        .at(-1) ?? first)
    : first.replace(/^cd\s+(?:"[^"]*"|'[^']*'|\S+)\s*&&\s*/, "");
  return (
    cutAtWord(words, LINE_LABEL) ??
    `${Array.from(words)
      .slice(0, LINE_LABEL - 1)
      .join("")}…`
  );
}

/**
 * What a turn that an API failure ended says on the page, by the kind Claude
 * Code names (`StopFailure`'s `error`): what happened and what to do, in one
 * plain line, never the API's own words. A usage limit has its own line
 * (`failureText`), which says when it resets once that is known.
 */
const FAILURE_WORDS: Record<string, string> = {
  overloaded:
    "Claude is overloaded right now, so this turn did not finish. Send the message again in a minute.",
  server_error:
    "Claude had a server error, so this turn did not finish. Send the message again.",
  authentication_failed:
    "Claude Code could not sign in to Claude, so this turn did not finish. Sign in again in the window with /login, then send the message again.",
  oauth_org_not_allowed:
    "Your Claude organization does not allow this sign-in, so this turn did not finish. Sign in with another account in the window with /login, then send the message again.",
  billing_error:
    "Your Claude account has a billing problem, so this turn did not finish. Fix it in your Claude account settings, then send the message again.",
  account_on_hold:
    "Your Claude account is on hold, so this turn did not finish. Contact Anthropic support, then send the message again.",
  verification_required:
    "Claude needs you to verify your account, so this turn did not finish. Do it in the window, then send the message again.",
  invalid_request:
    "Claude did not accept the request, so this turn did not finish. If the chat is long, run /compact in the window, then send the message again.",
  model_not_found:
    "Your account cannot use the model this window runs on, so this turn did not finish. Pick another with /model in the window, then send the message again.",
  max_output_tokens:
    "Claude's reply reached its length limit, so this turn did not finish. Ask for it in smaller steps.",
  cloud_credential_error:
    "Claude Code could not get its cloud credentials, so this turn did not finish. Renew them in the window, then send the message again.",
};

/** For a failure whose kind is none of those above, or not known. */
const FAILURE_UNKNOWN =
  "This turn ended on an error, so it did not finish. Send the message again; if it fails again, look at the window.";

/**
 * How long the end of a turn that an API failure ended waits for the kind
 * of that failure, which `StopFailure` names and Claude Code does not order
 * against `turn.complete`, and how long the windows' reading may take for a
 * usage limit's reset time: past it the line goes without.
 */
export const FAILURE_WAIT_MS = 1_000;

/** A window's usage counts as used up from this percent, as readings are rounded. */
const LIMIT_USED_PERCENT = 99;

/**
 * When the usage limit a failed turn hit resets, from the windows' reading:
 * the latest reset among the 5-hour and weekly windows used up that have not
 * passed, since the turn can go on only when all of them have. Null when
 * none is used up (a reading taken before the limit was hit says so too), or
 * none says when.
 */
export function limitResetAt(
  limits: readonly Limit[],
  nowMs: number,
): number | null {
  let latest: number | null = null;
  for (const l of limits) {
    const at = l.resetsAt ? Date.parse(l.resetsAt) : NaN;
    if (
      (l.kind !== "five_hour" && l.kind !== "seven_day") ||
      l.percentUsed < LIMIT_USED_PERCENT ||
      Number.isNaN(at) ||
      at <= nowMs
    )
      continue;
    if (latest === null || at > latest) latest = at;
  }
  return latest;
}

/**
 * A reset time in words for the person, in their time zone (`timeZone` names
 * another, for a test): "at 9:00 PM GMT+1" on the day, else with the day,
 * "on Mon, Nov 23 at 9:00 PM GMT+1".
 */
export function resetWords(
  at: number,
  nowMs: number,
  timeZone?: string,
): string {
  const day = (ms: number) =>
    new Date(ms).toLocaleDateString("en-US", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  const time = new Date(at).toLocaleTimeString("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  return day(at) === day(nowMs) ? `at ${time}` : `on ${day(at)} at ${time}`;
}

/**
 * The line of a failed turn: by the kind of failure (`error`, null when not
 * known), and for a usage limit when it resets (`resetsAt`, null when not
 * known).
 */
export function failureText(
  error: string | null,
  resetsAt: number | null,
  nowMs: number,
  timeZone?: string,
): string {
  if (error === "rate_limit")
    return resetsAt === null
      ? "Claude hit a rate limit, most often the usage limit of your plan, so this turn did not finish. Send the message again once the limit resets."
      : `Claude's usage limit is reached, so this turn did not finish. It resets ${resetWords(resetsAt, nowMs, timeZone)}; send the message again then.`;
  return (error === null ? undefined : FAILURE_WORDS[error]) ?? FAILURE_UNKNOWN;
}

/** The usage windows now, none when the reading takes longer than `FAILURE_WAIT_MS` or fails. */
function windowsOf($: Engine): Promise<readonly Limit[]> {
  return new Promise((resolve) => {
    const timer = $.clock.after(FAILURE_WAIT_MS, () => resolve([]));
    $.session.usage().then(
      (usage) => {
        timer.cancel();
        resolve(usage.rateLimits);
      },
      () => {
        timer.cancel();
        resolve([]);
      },
    );
  });
}

/** The line of a turn that failed on `error`, with the time its usage limit resets read from the windows now; the line without it where they cannot be read. */
async function failureWords($: Engine, error: string): Promise<string> {
  try {
    const now = await $.clock.now();
    const limits = error === "rate_limit" ? await windowsOf($) : [];
    return failureText(error, limitResetAt(limits, now), now);
  } catch {
    return failureText(error, null, 0);
  }
}

/**
 * The line of the window's turn `turn`, which an API failure ended: that of
 * its `StopFailure`, waited for a moment when that has not come yet, else
 * the line for a failure of no known kind.
 */
async function failureOf(
  $: Engine,
  turn: string,
): Promise<{ words: string; signedOut: boolean }> {
  if (failedTurn?.turn !== turn)
    await new Promise<void>((resolve) => {
      const timer = $.clock.after(FAILURE_WAIT_MS, resolve);
      failureArrived = () => {
        timer.cancel();
        resolve();
      };
    });
  failureArrived = null;
  const failed = failedTurn;
  failedTurn = null;
  return failed?.turn === turn
    ? { words: await failed.words, signedOut: failed.signedOut }
    : { words: failureText(null, null, 0), signedOut: false };
}

/**
 * The live parts one chunk of a `turn.step` response makes: text and
 * thinking as they arrive, each content block opened and closed as one; a
 * tool call by its name, labelled from its arguments once they are all in
 * (the next block or the stop), and never its output, which no chunk
 * carries. A stop closes what is open; the engine's own chunks make nothing.
 */
export function stepParts(
  state: Pick<Mirror, "open" | "blocks" | "tool">,
  chunk: TurnStepChunk,
): MirrorPart[] {
  const parts: MirrorPart[] = [];
  const close = () => {
    if (state.open === null) return;
    parts.push({ type: `${state.open.kind}-end`, id: state.open.id });
    state.open = null;
  };
  const write = (block: "text" | "reasoning", index: number, delta: string) => {
    if (delta === "") return;
    if (state.open?.kind !== block || state.open.index !== index) {
      close();
      state.blocks += 1;
      state.open = { kind: block, id: `b${state.blocks}`, index };
      parts.push({ type: `${block}-start`, id: state.open.id });
    }
    parts.push({ type: `${block}-delta`, id: state.open.id, delta });
  };
  // A tool call's arguments are in once another block begins or the
  // response stops.
  const tool = state.tool;
  if (tool !== null && chunk.kind !== "input" && chunk.kind !== "engine") {
    state.tool = null;
    parts.push({
      type: "tool-input-available",
      toolCallId: tool.id,
      ...toolCall(tool.name, tool.json),
    });
  }
  switch (chunk.kind) {
    case "text":
      write("text", chunk.index, chunk.text);
      break;
    case "thinking":
      write("reasoning", chunk.index, chunk.text);
      break;
    case "tool":
      close();
      state.tool = {
        index: chunk.index,
        id: chunk.id,
        name: chunk.name,
        json: "",
      };
      break;
    case "input":
      if (state.tool?.index === chunk.index) state.tool.json += chunk.json;
      break;
    case "stop":
      close();
      break;
    case "engine":
      break;
  }
  return parts;
}

/**
 * How long after a failed post, or a failed rejoin, it is tried again. A
 * post of the turn under way is tried until it goes, and so is any that has
 * no answer; one of a turn already over is given up once devcorner answered
 * `MIRROR_END_TRIES` of its retries without taking it, and a rejoin once it
 * failed `MIRROR_TRIES` times in all.
 */
export const MIRROR_RETRY_MS = 5_000;
const MIRROR_TRIES = 3;
/** How long a window holds nothing before devcorner gives its chat to another on its conversation (`HOLD_GAP_MS` in src/hub/sockets.ts). */
export const LENT_AFTER_MS = 15_000;

/**
 * How many retries of a post of a turn already over devcorner may answer
 * without taking it before the post is given up, each waiting twice the one
 * before it (`mirrorRetryMs`): 5, 10, 20, 40 and 40 s, about two minutes in
 * all, past the minute devcorner asks to be left alone while a deploy of it
 * settles. A retry with no answer says nothing of the post and never counts,
 * so what a turn ended with outlasts any slow or lost connection. A turn's end
 * given up is said: the held request says the window no longer owes it, and
 * devcorner says on the page that its reply did not come.
 */
export const MIRROR_END_TRIES = 5;

/** The longest a post that failed waits for its next try. */
const MIRROR_RETRY_MAX_MS = 8 * MIRROR_RETRY_MS;

/** How long until the next try of a post that failed: doubling with each of its retries that failed, up to `MIRROR_RETRY_MAX_MS`. */
function mirrorRetryMs(payload: { tries: number } | undefined): number {
  return Math.min(
    MIRROR_RETRY_MS * 2 ** (payload?.tries ?? 0),
    MIRROR_RETRY_MAX_MS,
  );
}
/** The most parts one post carries, as devcorner keeps no more of one (`MAX_POST_PARTS`, src/mcp/laptop-chat.ts): more go in the posts after it. */
export const MIRROR_POST_PARTS = 400;

/** One post of a window chat, as it is sent: read from the mirror before any wait, so a turn that begins meanwhile never takes another's parts. */
interface MirrorPayload {
  thread: string;
  /** The turn devcorner keeps it under: a part's key (`Mirror.key`). */
  turn: string | null;
  /** The window's turn it is a part of, which a stop aborts; never sent. Null for a look and a command's turn (`commandTurn`). */
  of: string | null;
  begin: Mirror["begin"];
  parts: MirrorPart[];
  /** The keys of the page's words joined to the turn since the post before (`Mirror.join`); empty for none. */
  join: string[];
  /** Words typed in the window that joined the turn after all this post carries (`tellTyped`): one message a post, which begins and ends no turn, as a devcorner from before their images reads them. Absent for none. */
  typed?: TypedWords;
  /** How long the window held each of the page's messages its beginning took or it joined (`heldFor`), by key; empty for none. */
  held: Record<string, number>;
  /**
   * The turn's number of its parts (1, 2, 3...), the last one given when it
   * carries none: devcorner keeps parts once by it, so a post sent again
   * after an answer that never came doubles nothing. 0 between turns.
   */
  post: number;
  end: {
    text: string;
    tools: MirrorTool[];
    steps: TurnStep[];
    /** `failed` for a turn an API failure ended (`failureWords`) and for a command from the page the window did not run (`commandTurn`). */
    outcome: "done" | "stopped" | "failed";
    /** Why it failed, beside its words, when Claude Code was signed out: devcorner says so naming the laptop, and offers to sign it in again. */
    failure?: MirrorFailure;
    /** True when the model answered in it, so Claude Code is signed in; absent for any other end, as a page command's, which asks no model. */
    answered?: true;
  } | null;
  /** The reply its end carries, as the model wrote it, without the line of a failure, which quotes nothing (`markDuring`); never sent. "" for a post with no end. */
  reply: string;
  /** How many of its retries failed once its turn was over, which sets how long the next waits (`mirrorRetryMs`). */
  tries: number;
  /** How many of those devcorner answered, which alone give it up (`MIRROR_END_TRIES`). */
  failed: number;
  /** Set while its last try said nothing of it: nothing was answered since the try before (a slow, stalled or lost connection), or its chat is still on its way back to this window. */
  unjudged?: true;
  /** `answered` as its last try began. */
  answered?: number;
  /** Set for what the page asked for, sent ahead of the posts that catch up (`askAhead`); never sent. */
  ahead?: true;
  /** Set once devcorner took it, or refused it for good. */
  taken?: true;
  /** The store's key of what is kept until then, a page's shell line (`shellKeptKey`); never sent. */
  kept?: string;
}

/** A post of `m`'s that carries nothing, for the turn devcorner keeps under `turn`, or for none. */
const payloadOf = (m: Mirror, turn: string | null): MirrorPayload => ({
  thread: m.thread,
  turn,
  of: turn === null ? null : m.turn,
  begin: null,
  parts: [],
  join: [],
  held: {},
  post: turn === null ? 0 : m.posted,
  end: null,
  reply: "",
  tries: 0,
  failed: 0,
});

/** A turn Claude Code ended signed out, as its end tells devcorner (src/hub/laptop-sign-ins.ts `TurnFailure`): `said`, what it had answered before. */
interface MirrorFailure {
  kind: "signed-out";
  provider: null;
  said: string;
}

/** Whether a post carries what devcorner must take: a beginning, parts, words that joined or an end. A look or a beat carries none, and a failed one is not kept; a look is asked again by itself, bounded (`mirrorPost`). */
const carries = (payload: MirrorPayload) =>
  payload.begin !== null ||
  payload.parts.length > 0 ||
  payload.join.length > 0 ||
  payload.typed !== undefined ||
  payload.end !== null;

/**
 * One post of this window's window chat (ChatParts): the turn's beginning,
 * the parts gathered and its end, or with `look` a look at what waits; `turn`
 * names the turn when it is not the one under way (its end, posted as the
 * next may begin). Its answer is acted on: a stop aborts the turn, a move of
 * a held command to the background aborts it keeping the page's words
 * (`backgroundFromPage`), the person's words are typed in once the window is
 * idle, and a chat this
 * window no longer holds (moved, turned off, ended) stops the mirror, said
 * on a toast. A post that carries something and fails is kept, as it was,
 * and goes before anything after it, with the next post that has something
 * new or at its retry (`retry`): so a turn's posts reach devcorner in their
 * order, each once by its number. With `whole`, it sends that post, a turn
 * begun and ended in one (`commandTurn`), in the same order. With `typed`,
 * it sends words that joined the turn, after all it gathered before them. With
 * `of`, it is a post of that mirror's, which the window may have left
 * (`leftOwing`).
 *
 * A post that carries nothing is sent for its answer alone. So none is sent
 * once one sent after it was asked for is answered, as a turn's beginning that
 * another post took with it; and one the page asked for goes ahead of posts
 * that only catch up (`askAhead`).
 */
async function mirrorPost(
  $: Engine,
  what: {
    look?: boolean;
    turn?: string | null;
    end?: {
      text: string;
      outcome: "done" | "stopped" | "failed";
      failure?: MirrorFailure;
      answered?: true;
    };
    /** The model's own reply in that end, where its text holds more (a failure's line). */
    reply?: string;
    whole?: MirrorPayload;
    typed?: readonly TypedWords[];
    retry?: boolean;
    /** A look only to say the hold (`tellHolds`): none goes once a post before it said it. */
    holds?: boolean;
    /** A post of the turn under way for what the page asks (`heardPage`) or said (`joinPageWords`): one that carries nothing and fails is asked again, as a look is. */
    told?: boolean;
    of?: Mirror;
  },
): Promise<void> {
  const m = what.of ?? mirror;
  if (m === null) return;
  if (
    (what.look || what.told) &&
    !what.holds &&
    catchesUp(m) &&
    (await askAhead($, m, what.look === true))
  )
    return;
  const answeredSince = answersSince(m, !what.look && what.told === true);
  // A look carries no parts, so the batch under way still goes.
  if (!what.look) {
    m.batch?.cancel();
    m.batch = undefined;
  }
  const build = (): MirrorPayload => {
    const turn = what.look ? null : what.turn !== undefined ? what.turn : m.key;
    const parts = turn === null ? [] : m.parts.splice(0, MIRROR_POST_PARTS);
    if (parts.length > 0) m.posted += 1;
    const begin = turn === null ? null : m.begin;
    const join = turn === null ? [] : m.join.splice(0);
    const payload: MirrorPayload = {
      ...payloadOf(m, turn),
      begin,
      parts,
      join,
      held: heldFor([...(begin?.took ?? []), ...join]),
      // An end goes with the turn's last parts.
      end:
        what.end && turn !== null && m.parts.length === 0
          ? {
              text: what.end.text,
              tools: m.tools.map((tool) => ({ ...tool })),
              steps: m.steps.map((step) => ({ ...step })),
              outcome: what.end.outcome,
              ...(what.end.failure && { failure: what.end.failure }),
              ...(what.end.answered && { answered: what.end.answered }),
            }
          : null,
      reply: what.reply ?? what.end?.text ?? "",
    };
    if (turn !== null) m.begin = null;
    return payload;
  };
  // A turn's end is read now, before the next turn begins, in as many posts
  // as its parts take, and joins the posts to send at once, so a post queued
  // before it that builds the next turn's beginning sends it first; any
  // other post is read when its place in the queue comes.
  const ending: MirrorPayload[] = what.whole ? [what.whole] : [];
  while (what.end) {
    const payload = build();
    ending.push(payload);
    if (payload.end !== null || payload.turn === null) break;
  }
  // So are words that joined the turn: what it says from here comes after.
  for (const typed of what.typed ?? []) {
    while (m.begin !== null || m.parts.length > MIRROR_POST_PARTS)
      ending.push(build());
    ending.push({ ...build(), typed });
  }
  m.unsent.push(...ending);
  // Kept before devcorner has it: a switch or a reload may come next.
  if (ending.length > 0) void keepOwed($);
  // The window shows the chat again meanwhile: its mirror there sends these.
  if (!owes(m)) {
    if (mirror?.unsent === m.unsent) await mirrorPost($, { retry: true });
    return;
  }
  if (m.waits) return askForChat($, m);
  const sent = m.sending.then(async () => {
    // Behind posts that failed, a post with nothing new (a look, a beat)
    // waits for their retry.
    const fresh =
      ending.length > 0 ||
      m.begin !== null ||
      m.parts.length > 0 ||
      m.join.length > 0;
    if (!what.retry && !fresh && m.unsent.length > 0) {
      if (what.look)
        noteTrail(
          $,
          "look",
          `waits behind ${m.unsent.length} post(s) not sent, for their retry`,
        );
      return;
    }
    if (!(await sendUnsent($, m, what.retry === true))) return;
    // Of a chat the window left, only what it owes goes.
    if (ending.length > 0 || mirror !== m) return;
    if (what.holds && m.holdsSent === (pageHeld !== null)) return;
    let payload = build();
    if (!carries(payload)) {
      if (answeredSince()) {
        m.lookTries = 0;
        return;
      }
      // A look that failed is asked again by itself: it is what fetches the
      // page's words a held request was told of, so a post that failed after
      // devcorner took it would otherwise leave them waiting until the
      // window's next turn. Only a post the page asked for (`heardPage`), a
      // look (`tellHolds`'s too) or such a post's own retry: a beat or a batch
      // that carries nothing is not sent again, as before, and never starts
      // the count over. Bounded like a post of a turn already over
      // (`MIRROR_TRIES`), but for one whose answer the words the window held
      // wait for (`pageUnasked`): devcorner told of them already and tells no
      // hold again, so it is asked until it answers, each wait longer.
      const asked = what.look === true || what.told === true;
      if (asked && !what.retry) m.lookTries = 0;
      if (await sendMirror($, m, payload)) m.lookTries = 0;
      else if (
        mirror === m &&
        (asked || what.retry === true) &&
        (m.lookTries < MIRROR_TRIES || pageWaits())
      ) {
        const wait = mirrorRetryMs(
          pageWaits() ? { tries: m.lookTries } : undefined,
        );
        m.lookTries += 1;
        noteTrail(
          $,
          "look",
          m.retry === undefined
            ? `again in ${wait} ms (retry ${m.lookTries})`
            : `again with the posts' retry already set (retry ${m.lookTries})`,
        );
        m.retry ??= $.clock.after(wait, () => {
          m.retry = undefined;
          if (mirror === m) void mirrorPost($, { retry: true });
        });
      } else if (mirror === m && (asked || what.retry === true)) {
        noteTrail($, "look", "given up: left to the next hold");
        await leaveSockets($);
      }
      return;
    }
    // Parts past one post's most go in the posts after it.
    for (;;) {
      m.unsent.push(payload);
      if (!(await sendUnsent($, m, false))) return;
      if (payload.parts.length < MIRROR_POST_PARTS) return;
      payload = build();
      if (!carries(payload)) return;
    }
  });
  m.sending = sent.catch(() => undefined);
  await sent;
}

/** Whether an answer to one of `m`'s posts sent after this was called says what an ask made now would: any, or for a Stop (`inTurn`) one of the turn under way. */
const answersSince = (m: Mirror, inTurn: boolean): (() => boolean) => {
  const before = m.sent;
  return () => (inTurn ? m.heardInTurn : m.heard) > before;
};

/** Whether `m`'s posts only catch up: more than the one on its way wait, or that one failed and waits for its retry. */
const catchesUp = (m: Mirror): boolean =>
  mirror === m &&
  (m.unsent.length > 1 || (m.unsent.length > 0 && m.retry !== undefined));

/**
 * Asks devcorner, ahead of the posts of `m` that catch up (`catchesUp`), what
 * its page waits for: words to type in, a Stop, an answer. With `look`, of no
 * turn; else of the turn under way, whose answer alone carries a Stop of it.
 * It carries nothing and no number of the turn's parts, so devcorner passes
 * over none that come after it, and it says nothing of the window, which the
 * posts do in their order. Whether it was answered; if not, the caller's own
 * place among the posts asks again.
 */
async function askAhead($: Engine, m: Mirror, look: boolean): Promise<boolean> {
  const answeredSince = answersSince(m, !look);
  const asked = m.asking.then(async () => {
    if (answeredSince() || mirror !== m) return true;
    return sendMirror($, m, {
      ...payloadOf(m, look ? null : m.key),
      post: 0,
      ahead: true,
    });
  });
  m.asking = asked.then(
    () => undefined,
    () => undefined,
  );
  return asked;
}

/**
 * Sends the posts that did not reach devcorner yet, in order, until one
 * fails, which is tried again in `mirrorRetryMs` with what gathered behind
 * it: until it goes while its turn is under way or devcorner is out of reach,
 * and given up once that turn is over and devcorner answered
 * `MIRROR_END_TRIES` of its retries without taking it. Only a retry counts,
 * so the posts after it never spend its tries. Whether all went.
 */
async function sendUnsent(
  $: Engine,
  m: Mirror,
  retry: boolean,
): Promise<boolean> {
  let went = true;
  while (m.unsent.length > 0) {
    if (!owes(m)) return false;
    const payload = m.unsent[0]!;
    if (await sendMirror($, m, payload)) {
      m.unsent.shift();
      continue;
    }
    // The window shows the chat again: its mirror there has these posts.
    if (!owes(m)) return false;
    if (retry && (payload.of === null || payload.of !== m.turn)) {
      payload.tries += 1;
      if (payload.unjudged === undefined) payload.failed += 1;
      if (payload.failed >= MIRROR_END_TRIES) {
        pageWaited();
        m.unsent.shift();
        went = false;
      }
    }
    const waits =
      m.unsent.length > 0 ||
      m.begin !== null ||
      m.parts.length > 0 ||
      m.join.length > 0;
    // A look the page asked for, or the window's own (`pageUnasked`), waited
    // behind the post given up (`mirrorPost`), and nothing sends it now.
    if (!waits && mirror === m) {
      if (pageWaits()) void mirrorPost($, { look: true });
      else await leaveSockets($);
    }
    if (!waits) break;
    if (m.retry === undefined)
      noteTrail(
        $,
        "post",
        `again in ${mirrorRetryMs(m.unsent[0])} ms, ${m.unsent.length} not sent`,
      );
    m.retry ??= $.clock.after(mirrorRetryMs(m.unsent[0]), () => {
      m.retry = undefined;
      if (owes(m)) void mirrorPost($, { retry: true, of: m });
    });
    return false;
  }
  if (leftOwing.get(m.thread) === m && m.turn === null)
    leftOwing.delete(m.thread);
  void keepOwed($);
  if (mirror === m && pageWords.length > 0) void typePageWords($);
  return went;
}

/** Sends one post and acts on its answer, the row saying whether it went. Whether devcorner answered it: taken, or refused for a chat this window no longer holds. */
async function sendMirror(
  $: Engine,
  m: Mirror,
  payload: MirrorPayload,
): Promise<boolean> {
  const went = await postMirror($, m, payload);
  if (mirror === m) await mirrorReached($, went);
  // A post that went shows devcorner takes this window's posts: the holds
  // that failed or answered at once before it are over, as a hold that ran
  // its length shows.
  if (went) {
    holdFailures = 0;
    holdAfter = 0;
  }
  return went;
}

/**
 * Says on the row whether the window reaches devcorner for the chat it
 * mirrors: reconnecting from a post or a held request that failed, until
 * one goes. Written only when it changes, so a streamed reply redraws
 * nothing.
 */
async function mirrorReached($: Engine, reached: boolean): Promise<void> {
  const now = await read($, laptop).catch(() => null);
  if (now === null || now.reconnecting === !reached) return;
  await update($, laptop, (was) =>
    was === null ? null : { ...was, reconnecting: !reached },
  ).catch(() => undefined);
}

/**
 * What a post of the mirror says of the window besides the turn: a turn's
 * beginning and end say what it runs on (`/model` and `/effort` change it
 * between turns, and each reply fills the context), its beginning the
 * window's own commands when they changed since devcorner last took them
 * (`/reload-skills`, a plugin added: Claude Code raises nothing then, and
 * they change between turns), and its end where the window works
 * (`windowWhere`): its folder and branch, which may have moved into a
 * worktree since the chat opened, and where git stands there, which the page
 * shows once the window leaves, since a closed lid sends nothing as it goes.
 * What it runs on is said between them too once Claude Code answers on
 * another model than devcorner holds (`tellServed`). All are read at once.
 */
async function saysOfWindow(
  $: Engine,
  m: Mirror,
  payload: MirrorPayload,
): Promise<{
  runsOn?: WindowModel;
  folder?: string | null;
  branch?: string | null;
  git?: WindowGit | null;
  commands?: WindowCommand[];
  running?: WindowRunning[];
  compacting?: boolean;
}> {
  // Any post says what runs (`runningWork`), once it changed: a subagent or a
  // command starts mid-turn, and a background one's end begins a turn. A
  // mirror's first post says them even when none runs, so a list a window
  // of this chat sent before a restart is not left standing.
  const running = [...runningWork.values()];
  const runningChanged = JSON.stringify(running) !== m.runningSent;
  // Nor may one be the last word of a compaction.
  const compacting = compactsIdle(m);
  const ran = {
    ...(runningChanged ? { running } : {}),
    ...(compacting === m.compactingSent ? {} : { compacting }),
  };
  // A post that says the turn is served on another model than devcorner holds
  // says what the window runs on too.
  if (
    !payload.begin &&
    !payload.end &&
    !payload.parts.some(
      (part) =>
        part.type === "data-served" &&
        JSON.stringify(part.data) !== m.modelTaken,
    )
  )
    return ran;
  const [runsOn, where, commands] = await Promise.all([
    windowModel($),
    payload.end ? windowWhere($) : {},
    payload.begin ? windowCommands($) : undefined,
  ]);
  const changed =
    commands !== undefined && JSON.stringify(commands) !== m.commandsSent;
  return {
    runsOn,
    ...where,
    ...(changed ? { commands } : {}),
    ...ran,
  };
}

/** Posts one of the mirror's posts (`sendMirror`) and acts on its answer. */
async function postMirror(
  $: Engine,
  m: Mirror,
  payload: MirrorPayload,
): Promise<boolean> {
  // A look, and a post that begins, joins or ends a turn, go to the trail
  // whatever comes of them; a post of a reply's parts alone only when it
  // failed or its answer carried the page's words, so a streamed reply does
  // not push an idle window's holds out of it.
  const kind = payload.turn === null && !carries(payload) ? "look" : "post";
  const loud =
    kind === "look" ||
    payload.begin !== null ||
    payload.end !== null ||
    payload.typed !== undefined ||
    payload.join.length > 0;
  const held = await tokenOf($).catch(() => null);
  if (!held) {
    delete payload.unjudged;
    traceFailed(`${kind}: no token`);
    noteTrail($, kind, "not sent: no token");
    return false;
  }
  // The clock is read only for a post the trail or its trace times, so a
  // streamed reply's parts cost no read of their own.
  const timed = loud || trace.failed > 0 || trace.askedAt !== null;
  const began = timed ? await $.clock.now().catch(() => null) : null;
  // Never throws: a post devcorner took is handled whatever the clock does.
  const took = async () =>
    began === null
      ? ""
      : $.clock
          .now()
          .then((now) => ` in ${now - began} ms`)
          .catch(() => "");
  payload.unjudged = true;
  const before = payload.answered ?? answered;
  payload.answered = answered;
  try {
    // The window says nothing of itself for a chat it left: what it runs, and
    // on what, is another conversation's.
    const says =
      mirror === m && !payload.ahead ? await saysOfWindow($, m, payload) : {};
    // Read after what the post says of the window, whose read of its asks
    // may count one.
    const asksSent = speedAsks;
    const holds = mirror === m && pageHeld !== null;
    const unasked = pageUnasked;
    const traced = traceSaid(began);
    const { begin } = payload;
    const now = begin && (await $.clock.now().catch(() => null));
    const nth = ++m.sent;
    const res = await postEvent(
      $,
      held.token,
      chatPartsEvent(
        now === null ? payload : { ...payload, begin: begunAgo(begin!, now) },
        holds,
        m.generation,
        {
          ...says,
          ...traced,
          ...(payload.typed && { typed: payload.typed }),
        },
      ),
      m.conversation,
    );
    delete payload.unjudged;
    // It answers, so the chat it could not be asked for is asked for now.
    if (mirror !== m) void rejoinDue($);
    if (res.status !== 200)
      noteTrail($, kind, `status ${res.status}${await took()}`);
    if ([200, 400, 413].includes(res.status)) {
      payload.taken = true;
      if (payload.kept !== undefined)
        void $.store.delete(payload.kept).catch(() => undefined);
    }
    // devcorner refused the post itself (its shape, its size): it would
    // refuse it again, so it is not tried again and held ahead of the posts
    // after it. A turn's end lost so is said on the page (`mirrorSaid`). It
    // named no words, so a look asks for those the window held.
    if (res.status === 400 || res.status === 413) {
      if (pageWaits() && carries(payload)) void mirrorPost($, { look: true });
      return true;
    }
    if (res.status !== 200 && res.status !== 409) {
      traceFailed(`${kind}: status ${res.status}`);
      return false;
    }
    const body = JSON.parse(res.text) as {
      stop?: unknown;
      background?: unknown;
      words?: unknown;
      refused?: unknown;
      answers?: unknown;
      speed?: unknown;
      code?: unknown;
      error?: unknown;
    };
    if (res.status === 409 && typeof body.code === "string") {
      // A copy a reload replaced stops quietly whatever devcorner refused,
      // its row left as it is: the newer copy mirrors the chat in this same
      // window, draws the row and keeps the chat for a restart. Its pending
      // end's retry, refused once the newer copy took the chat back, would
      // otherwise clear that row and say the window no longer mirrors.
      if (await superseded($)) return true;
      const elsewhere =
        body.code === "laptop-detached" || body.code === "laptop-superseded";
      // Bound to another conversation, or to another copy: this window's
      // own, where a request it sent before is why. Then the chat is taken
      // back, and the post goes again; one of a chat the window left is tried
      // again meanwhile, for the rejoin that names its conversation
      // (`mirrorOpened`).
      if (elsewhere && mirror === m) {
        const back = await takeChatBack($, m);
        if (back === "taken") return await postMirror($, m, payload);
        if (back === "unanswered") {
          payload.unjudged = true;
          return false;
        }
        if (back.refused !== null) body.error = back.refused;
      }
      if (elsewhere && mirror !== m) {
        if (!stay.settled) payload.unjudged = true;
        return false;
      }
      if (mirror === m) {
        const under = m.turn;
        const why = typeof body.error === "string" ? body.error : null;
        // This copy is the window's newest, yet another window has the
        // chat: said, and kept for a restart's rejoin.
        if (body.code === "laptop-superseded") {
          stopMirror($, why, true);
          return true;
        }
        // Its person moved this chat elsewhere and told the window to stop
        // first (`stopForMove`). Every other refusal only stops the mirror.
        if (body.code === "laptop-stopped")
          stopForMove($, m.thread, why, undefined);
        else {
          stopMirror($, why, elsewhere);
          // The conversation has none now, unless another window took its
          // chat, which is its own still (`rejoinMirror`).
          if (body.code !== "laptop-detached")
            void nameChat($, m.conversation, null);
          // A chat its person terminated from the page stops the turn it
          // mirrored, as the page's Stop does; the window itself stays open.
          // Only a turn devcorner took the beginning of: one it never took
          // began after the terminate, in the window alone (an idle window
          // that missed the frame), and runs on. Stopped once the mirror is
          // gone, so the turn's end posts nothing. A page's shell line has
          // no turn of the window's: its run stops.
          // One started from the page has no window anyone works in, so what
          // its turns left running ends with it.
          if (body.code === "laptop-ended") {
            const page = await fromPage($, m);
            if (under === null || m.taken !== under) {
              if (page) await endRunning($);
            } else if (shellTurn?.id === under) {
              shellTurn.stop?.();
              if (page) await endRunning($);
            } else if (page) await stopTurn($, under);
            else await $.turn.abort({ turnId: under }).catch(() => undefined);
          }
        }
      }
      return true;
    }
    if (res.status !== 200) {
      traceFailed(`${kind}: status ${res.status}`);
      return false;
    }
    const words = Array.isArray(body.words) ? body.words.length : 0;
    if (loud || words > 0)
      noteTrail($, kind, `200, carried ${words} message(s)${await took()}`);
    // devcorner logs the trace beside the post that clears the page's mark:
    // a look, or one whose answer carried the words. Another keeps it for
    // that post, and what failed while this one was on its way stays.
    if (kind === "look" || words > 0) settleTrace(traced.trace);
    const newest = nth > m.heard;
    if (newest) {
      m.heard = nth;
      m.holdsSent = holds;
    }
    if (payload.turn !== null && payload.turn === m.key)
      m.heardInTurn = Math.max(m.heardInTurn, nth);
    if (says.commands !== undefined)
      m.commandsSent = JSON.stringify(says.commands);
    if (says.running !== undefined)
      m.runningSent = JSON.stringify(says.running);
    if (says.compacting !== undefined) m.compactingSent = says.compacting;
    if (says.runsOn) m.speedHeard = asksSent;
    if (says.runsOn?.model)
      m.modelTaken = JSON.stringify({
        model: says.runsOn.model,
        asked: says.runsOn.askedModel,
      } satisfies ServedModel);
    if (payload.begin !== null && payload.of !== null) m.taken = payload.of;
    if (Array.isArray(body.answers)) losePresses($, m, body.answers);
    // The window left the conversation while this post was on its way: what
    // the page asks and says is for the one that shows the chat now, whose
    // first look is answered with it (`mirrorOpened`).
    if (mirror !== m) return true;
    // A stop aborts the window's turn its post was a part of, while it runs,
    // whichever of its parts the page stopped. A turn begun for asks has no
    // turn of the window's to abort: its asks the page has not answered
    // close with no answer on the page, and stay in the window.
    if (body.stop === true && payload.of !== null && m.turn === payload.of) {
      if (askTurn?.id === payload.of) {
        for (const [id, one] of [...asks])
          if (!one.taken) closeAsk($, id, "expired");
        await endRunning($);
      } else if (shellTurn?.id === payload.of) {
        // A shell line's turn has no turn of the window's to abort: its run
        // stops, and its turn ends saying so.
        shellTurn.stop?.();
        await endRunning($);
      } else {
        stoppedFromPage = payload.of;
        await stopTurn($, payload.of);
      }
    }
    // The page's ask to move a held command to the background, by its hold.
    if (typeof body.background === "string" && payload.of !== null)
      await backgroundFromPage($, payload.of, body.background);
    if (Array.isArray(body.answers)) takeAnswers($, body.answers);
    // A turn that says how the window's own `/fast off` goes is answered with
    // Standard while it has not taken: acting on that would run it again at
    // once, and again with the turn that says so.
    // A post sent before devcorner heard the window's newest choice, as an ask
    // that went ahead or a look, is answered by the one before it.
    if (
      newest &&
      !payload.turn?.startsWith(OWN_ACT) &&
      m.speedHeard === asksSent &&
      (payload.turn !== null || standardTried !== asksSent)
    )
      speedTold(body.speed, asksSent);
    if (Array.isArray(body.words)) {
      // Read first, so nothing comes between the words and what they set.
      const now = await $.clock.now();
      // One the window took alone, or joined to its turn, is never taken
      // again, though an answer sent before devcorner heard of it names it.
      const waits = [
        ...pageWordsOf(body.words),
        ...pageRefusalsOf(body.refused),
      ];
      const named = waits.filter(
        (w) =>
          !takenAlone.has(w.key) &&
          !handedFromPage.has(w.key) &&
          !shellsRun.has(w.key),
      );
      if (newest) {
        pageNamed = new Set(waits.map((w) => w.key));
        pageWords = named;
        // An answer to a post sent before the hold ended may name words from
        // before that: a post sent since says.
        if (pageUnasked === unasked) pageUnasked = null;
      } else if (named.some((w) => !pageWords.some(({ key }) => key === w.key)))
        // devcorner may have read this one last all the same, and tells of
        // its words no more: they are asked for again.
        void mirrorPost($, { look: true }).catch(() => undefined);
      for (const w of pageWords)
        if (!pageHeardAt.has(w.key)) pageHeardAt.set(w.key, now);
      // devcorner answers a turn's end once it kept the reply: the words it
      // names were said before the person could read it whole.
      if (payload.end !== null && payload.of !== null)
        markDuring(
          pageWords.map((w) => w.key),
          payload.reply,
        );
      readyPageFiles($);
      // The answer to the end of a turn stopped in the window names the
      // words that waited at the stop, some perhaps never told to the window
      // yet, so no answer before it lets any go; words the person said since
      // let go of those it held.
      const held = pageHeld;
      if (payload.end !== null && payload.turn === stoppedInWindow) {
        holdPageWords(false);
        stoppedInWindow = null;
      } else if (
        held !== null &&
        stoppedInWindow === null &&
        pageWords.some((w) => !held.keys.has(w.key))
      ) {
        pageHeld = null;
      }
      void typePageWords($);
    }
    if (standardTold !== null) void typePageWords($);
    if (payload.ahead) endQueued?.();
    tellHolds($);
    return true;
  } catch (error) {
    // Something else was answered since the try before, so the connection holds
    // and this post alone does not get through, as one with images too large
    // for it.
    if (answered !== before) delete payload.unjudged;
    const why = trailWhy(error);
    traceFailed(`${kind}: ${why}`);
    noteTrail($, kind, `failed: ${why}${await took()}`);
    return false;
  }
}

/**
 * Takes the chat back that this window shows, once a post of it was refused
 * as bound to another conversation or another copy of the plugin. devcorner
 * takes a window's requests in the order they reach it, so a rejoin sent
 * before the window's last (by the copy a reload replaced, or for a
 * conversation it left) and heard after it takes the chat from the
 * conversation that shows it. "taken" once devcorner has it bound here again;
 * "unanswered" when it could not be asked, or the window left the chat
 * meanwhile; `refused` when it is not this window's to take, with why:
 * devcorner knows by what a rejoin says of the window (`boundTo`) that another
 * has the chat, or it was taken back `MIRROR_TRIES` times in a row, none
 * `LENT_AFTER_MS` after the one before. A window whose network goes again and
 * again, with another on its conversation, has it back each time: devcorner
 * lends its chat only once it was not heard for that long, where two windows
 * that take it from each other do so at each post.
 */
async function takeChatBack(
  $: Engine,
  m: Mirror,
): Promise<"taken" | "unanswered" | { refused: string | null }> {
  const of = stay;
  const now = await $.clock.now();
  if (now - of.tookBackAt >= LENT_AFTER_MS) of.tookBack = 0;
  if (of.tookBack >= MIRROR_TRIES) return { refused: null };
  const { event } = await rejoinAsk($, of, m.thread, false);
  if (mirror !== m || of !== stay) return "unanswered";
  const posted = await askRejoin($, of, m.thread, event, m.conversation);
  if (mirror !== m || typeof posted === "string") return "unanswered";
  if (posted.status === 409) {
    const { error } = (posted.body ?? {}) as { error?: unknown };
    return { refused: typeof error === "string" ? error : null };
  }
  if (posted.status !== 200) return "unanswered";
  of.tookBack += 1;
  of.tookBackAt = now;
  m.unheard = undefined;
  // What hears for the window was told to the copy or the conversation the
  // chat was bound to: it begins again, as at the chat's opening.
  const starting = listener !== null && listener.running !== true;
  stopListening();
  if (!starting && (await draws($).catch(() => false))) askIn($, 0, true);
  // A word of the chat's rules refused meanwhile counts as said.
  void sayRules($);
  return "taken";
}

/**
 * Tells devcorner, with a look, that a Stop in the window began or stopped
 * holding the page's words (`pageHeld`), when no post said it yet: the answer
 * that sets the hold comes after its own post, and a prompt Claude Code
 * drops sets it with no post at all.
 */
function tellHolds($: Engine): void {
  const m = mirror;
  if (m === null || m.holdsSent === (pageHeld !== null)) return;
  void mirrorPost($, { look: true, holds: true }).catch(() => undefined);
}

/** How many compactions of the main conversation run now, whoever asked for each: the page, the person here, or Claude Code itself. */
let compactions = 0;

/** Whether this window compacts its conversation with no turn of `m`'s under way, whose page then shows no reply to wait behind. */
const compactsIdle = (m: Mirror): boolean => compactions > 0 && m.turn === null;

/** Tells devcorner, with a look, that a compaction between turns began or ended, when no post said it yet: Claude Code takes none of the page's words meanwhile, and no turn says so. Never waited for. */
function tellCompacting($: Engine): void {
  const m = mirror;
  if (m === null || m.compactingSent === compactsIdle(m)) return;
  void mirrorPost($, { look: true }).catch(() => undefined);
}

/**
 * The calls of the turn under way whose result has not come, by the engine's
 * id of each, so its `classic.PostToolUse` fills the same call's output in
 * the reply the turn's end keeps (`MirrorTool.output`).
 */
const callOutputs = new Map<string, MirrorTool>();

/**
 * Whether the part of the turn under way has yet to say that it reports the
 * end of every call of the main loop's (`data-ends`), as each does
 * (`keepOutput`, `endLeftCalls`): said just before its first call, so a
 * part that calls nothing posts nothing more for it.
 */
let endsUnsaid = false;

/**
 * How often Claude Code tried the request of the main loop's step under way
 * again, counted over the whole step, also where Claude Code begins its own
 * count again (its rows say attempt 1 again after a stream cut half way), and
 * whether the page's head still says so: it was told, and nothing of the
 * step came since. Null while no step is under way, when no request is the
 * reply's.
 */
let retries: { made: number; shown: boolean } | null = null;

/**
 * Tells the page that Claude Code tries a request of the main loop's again
 * by itself, with its attempt. Claude Code adds an `api_error` notice to the
 * conversation as each retry begins, which `session.append` raises with no
 * words and no counts, and a session that is not `claude -p` keeps the
 * notice in no file: so the attempt is counted here, and the kind of failure
 * and the most tries are not known.
 */
function tellRetry($: Engine): void {
  if (retries === null) return;
  retries.made += 1;
  if (mirror === null || mirror.turn === null) return;
  retries.shown = true;
  mirror.parts.push({
    type: "data-retry",
    data: { kind: "other", attempt: retries.made, of: null },
  });
  mirrorSoon($);
}

/**
 * Ends the page's retrying line with `data-ends`, which draws nothing, for an
 * answer that began with no part to draw, or a step that ended before one.
 */
function endRetryLine($: Engine, m: Mirror): void {
  if (retries === null) return;
  retries.shown = false;
  endsUnsaid = false;
  m.parts.push({ type: "data-ends" });
  mirrorSoon($);
}

/** Gathers a call of the turn under way, its line kept for the reply, after the word that the turn reports each call's end where that is unsaid (`endsUnsaid`): the call as the turn's end keeps it. */
function keepCall(
  m: Mirror,
  part: Extract<MirrorPart, { type: "tool-input-available" }>,
): MirrorTool {
  keepStep(m, part);
  if (endsUnsaid) {
    endsUnsaid = false;
    m.parts.push({ type: "data-ends" });
  }
  const tool: MirrorTool = {
    name: part.toolName,
    input: part.input,
    ...(part.detail === undefined ? {} : { detail: part.detail }),
  };
  m.tools.push(tool);
  m.parts.push(part);
  return tool;
}

/** Gathers the parts a chunk of the mirrored turn's response makes, its tool lines kept for the reply, and posts them soon. */
function mirrorChunk($: Engine, m: Mirror, chunk: TurnStepChunk): void {
  const parts = stepParts(m, chunk);
  // The page says retrying until another part comes, and a tool call makes
  // none until its arguments are all in: `data-ends`, which draws nothing,
  // says the answer began.
  if (retries?.shown && chunk.kind !== "engine") {
    if (parts.length === 0) endRetryLine($, m);
    else retries.shown = false;
  }
  if (parts.length === 0) return;
  for (const part of parts) {
    if (part.type !== "tool-input-available") {
      keepStep(m, part);
      m.parts.push(part);
      continue;
    }
    callOutputs.set(part.toolCallId, keepCall(m, part));
    mainCalls.add(part.toolCallId);
  }
  mirrorSoon($);
}

/**
 * Whether tool call `id`, about to run, running or done, is one the mirrored
 * main loop's last step made. Claude Code runs a call once its block is
 * whole, which may be well before its response ends, and only the response's
 * next block or its end says the block is (`stepParts`): a call that runs has
 * its arguments whole, so the page is told of it here.
 */
function isMainCall($: Engine, id: string): boolean {
  const m = mirrorNow();
  if (m !== null && m.tool?.id === id)
    mirrorChunk($, m, { kind: "stop", stopReason: null, usage: null });
  return mainCalls.has(id);
}

/**
 * Begins a part of the window's turn under way in its window chat: devcorner
 * keeps it under `key` as a turn of its own, beginning with `begin`, and
 * what the turn gathers from here (its posts' numbers, tool lines, steps and
 * words) is this part's. An ask still waiting is asked again in it
 * (`reopenAsks`).
 */
function beginPart(
  $: Engine,
  m: Mirror,
  key: string,
  begin: NonNullable<Mirror["begin"]>,
): void {
  m.key = key;
  m.begin = begin;
  m.posted = 0;
  m.tools = [];
  m.steps = [];
  m.said = [];
  m.open = null;
  m.tool = null;
  m.servedSaid = null;
  endsUnsaid = true;
  void keepTurn($, m);
  // A chat opened since the list last changed is sent it with its turn.
  mirrorTasks($);
  reopenAsks($);
  void mirrorPost($, { of: m });
}

/** The line a part of the window's turn begins with when a stop hook other than devcorner's hand-over carried the turn on. */
export const CARRIED_ON_LINE = "A stop hook carried the turn on";

/**
 * At a stop of the mirrored turn that a stop hook carried on, its answer
 * blocking the stop or adding context (`ran`, as devcorner's hand-over of
 * messages does), the window ended a reply, and Claude Code goes on in the
 * same turn. That reply (`answer`, the stop's last message, else the words
 * written since the last tool call) is kept for the part under way, which
 * ends with it at the turn's next step (`nextPart`), so devcorner keeps it
 * as an answer of its own and never as a step of what the turn does next.
 * A carry-on that comes to nothing, no step after it, ends nothing here: the
 * turn's end ends the part as any turn's. The next part begins as a turn
 * devcorner's mail woke when the hook handed devcorner's messages, else as
 * `CARRIED_ON_LINE`.
 */
function carryOnAtStop(
  ran: { block?: string; additionalContext?: string[] },
  answer: unknown,
): void {
  const m = mirror;
  if (m === null || m.turn === null) return;
  const said = [
    ...(ran.block === undefined ? [] : [ran.block]),
    ...(ran.additionalContext ?? []),
  ];
  if (said.length === 0) return;
  m.next = {
    answer: typeof answer === "string" ? answer : saidWords(m.said),
    begin: said.some(isHandOver)
      ? { text: "", from: "wake", took: [], images: [] }
      : { text: CARRIED_ON_LINE, from: "harness", took: [], images: [] },
  };
}

/**
 * At the mirrored turn's first step after a stop a stop hook carried on
 * (`carryOnAtStop`): the part under way ends with the reply the window ended
 * at that stop, and the next begins under a key of its own.
 */
function nextPart($: Engine, m: Mirror): void {
  const next = m.next;
  if (next === null || m.turn === null || m.key === null) return;
  m.next = null;
  void mirrorPost($, {
    turn: m.key,
    end: { text: next.answer, outcome: "done" },
  });
  m.part += 1;
  beginPart($, m, `${m.turn}+${m.part}`, next.begin);
}

/** Posts the mirrored turn's parts within `MIRROR_BATCH_MS`, unless a post is already due. */
function mirrorSoon($: Engine): void {
  if (mirror === null || mirror.batch !== undefined) return;
  mirror.batch = $.clock.after(MIRROR_BATCH_MS, () => {
    if (mirror !== null) mirror.batch = undefined;
    void mirrorPost($, {});
  });
}

/** Says the turn still runs every `MIRROR_BEAT_MS` while it does. */
function mirrorBeat($: Engine): void {
  if (mirror === null) return;
  mirror.beat?.cancel();
  mirror.beat = $.clock.after(MIRROR_BEAT_MS, () => {
    if (mirror === null || mirror.turn === null) return;
    // Behind a post that failed, a beat would only send that post again off
    // its retry's backoff (`mirrorRetryMs`), as the turn's beginning waiting
    // behind it counts as something to send (`mirrorPost`); the retry sends
    // what gathered, and a post that goes says the turn runs.
    if (mirror.unsent.length > 0) return mirrorBeat($);
    void mirrorPost($, {}).then(() => mirrorBeat($));
  });
}

// ---- The window's own task list ----
//
// Claude Code keeps a checklist for its main loop from the model's own task
// calls (TaskCreate and TaskUpdate, or TodoWrite where tasks are turned off).
// The plugin keeps the same list from those calls as they end, and sends it
// whole with the mirrored turn's parts (`data-tasks`) whenever it changed, so
// devcorner's page shows it beside what the chat tracks. Only the model's own
// words go: a task's subject and where it stands, never a description.

/** This window's task list, by each task's id, in the order they were made. */
const windowTasks = new Map<string, WindowTask>();

/** The states a task of Claude Code's has, as devcorner keeps them. */
const TASK_STATES: ReadonlySet<string> = new Set([
  "pending",
  "in_progress",
  "completed",
]);

/** The most of a task's words sent: devcorner keeps no more. */
const MAX_TASK_TEXT = 200;

/** Claude Code's answer to a task made, which names its id. */
const TASK_MADE = /^Task #(\S+) created successfully/;

/**
 * Keeps this window's task list from one of the model's task calls that ran,
 * as Claude Code keeps its own: TaskCreate adds a task once its answer names
 * its id; TaskUpdate changes one's words or state, or deletes it; TodoWrite
 * gives the whole list. An update to a task this window never saw made is
 * kept only when it names the task's words, so no task's words are made up.
 * Whether the list changed.
 */
export function keepTasks(
  tasks: Map<string, WindowTask>,
  tool: string,
  input: Record<string, unknown>,
  answer: string,
): boolean {
  const words = (value: unknown) =>
    typeof value === "string"
      ? value.replace(/\s+/g, " ").trim().slice(0, MAX_TASK_TEXT)
      : "";
  const stateOf = (value: unknown) =>
    typeof value === "string" && TASK_STATES.has(value)
      ? (value as WindowTask["state"])
      : null;
  switch (tool) {
    case "TaskCreate": {
      const id = TASK_MADE.exec(answer.trim())?.[1];
      const text = words(input.subject);
      if (id === undefined || text === "") return false;
      tasks.set(id, { text, state: "pending" });
      return true;
    }
    case "TaskUpdate": {
      const id = words(input.taskId);
      if (id === "") return false;
      if (input.status === "deleted") return tasks.delete(id);
      const was = tasks.get(id);
      const text = words(input.subject) || was?.text;
      if (text === undefined) return false;
      const state = stateOf(input.status) ?? was?.state ?? "pending";
      if (was?.text === text && was.state === state) return false;
      tasks.set(id, { text, state });
      return true;
    }
    case "TodoWrite": {
      if (!Array.isArray(input.todos)) return false;
      tasks.clear();
      input.todos.forEach((todo: unknown, at) => {
        const one = (todo ?? {}) as { content?: unknown; status?: unknown };
        const text = words(one.content);
        const state = stateOf(one.status);
        // Keyed apart from TaskCreate's ids, which a TaskUpdate names.
        if (text !== "" && state !== null)
          tasks.set(`todo-${at}`, { text, state });
      });
      return true;
    }
    default:
      return false;
  }
}

/** Sends this window's task list with the mirrored turn's parts when its chat was not sent it as it stands. */
function mirrorTasks($: Engine): void {
  const m = mirrorNow();
  if (m === null || m.turn === null) return;
  const list = [...windowTasks.values()];
  const said = JSON.stringify(list);
  if (said === m.tasksSent) return;
  m.tasksSent = said;
  m.parts.push({ type: "data-tasks", data: { tasks: list } });
  mirrorSoon($);
}

/** Lets go of the mirror's timers and of its chat's page words, before it stops or another chat takes its place. */
function leaveMirror(): void {
  clearTrace();
  mirror?.batch?.cancel();
  mirror?.beat?.cancel();
  typedWait?.cancel();
  typedWait = undefined;
  mirror?.retry?.cancel();
  dropAsks();
  for (const held of holds.values()) held.timer?.cancel();
  holds.clear();
  mainCalls.clear();
  callOutputs.clear();
  launchedAgents.clear();
  lateReplies.clear();
  backgroundedFromPage = null;
  movedFromPage = null;
  carryingOn = false;
  pageWords = [];
  standardTold = null;
  takenAlone.clear();
  handedFromPage.clear();
  joinedUnread.clear();
  pageTextReady.clear();
  pageHeardAt.clear();
  windowHeld.clear();
  replyDuring.clear();
  waitedAtStart = new Set();
  pageHeld = null;
  pageUnasked = null;
  pageNamed = new Set();
  stoppedFromPage = null;
  stoppedInWindow = null;
  failedTurn = null;
}

/**
 * Stops mirroring this window, saying why when devcorner did. With
 * `chatGoesOn`, where the chat goes on without this window (another has it, or
 * the window goes to another conversation), the page's words typed in stay
 * known: their turn finds that the window does not show their chat, and asks
 * no model (`placed`), since they wait with the chat.
 */
function stopMirror($: Engine, why: string | null, chatGoesOn = false): void {
  leaveMirror();
  mirror = null;
  if (!chatGoesOn) typedFromPage = null;
  void keepOwed($);
  void update($, laptop, () => null).catch(() => undefined);
  if (why)
    $.ui.toast(`dc: this window no longer mirrors its window chat. ${why}`);
}

/**
 * devcorner's page moves the window chat this window mirrors to devcorner,
 * or to a window on another machine, and its person stops this window, so
 * nothing is answered twice: the chat is mirrored no more, and the session is
 * left (`leaveSession`): the turn it runs is aborted, what its person sent
 * there and waited behind that turn is taken back unasked, and the session
 * ends, unless it holds what its person typed or a terminal is attached to it.
 * A window the ask reaches on its held request comes here, naming where the
 * chat went (`to`: a machine's name, null for devcorner), and so does one that
 * hears it at a post instead, refused `laptop-stopped`, whose refusal's own
 * words (`why`) say where (`to` undefined).
 */
function stopForMove(
  $: Engine,
  chat: string,
  why: string | null,
  to: string | null | undefined,
): void {
  if (stoppingForMove) return;
  stoppingForMove = true;
  // The turn under way began as the chat went: what it began with is not there.
  const under = mirror?.turn ?? null;
  const unsaid =
    under !== null && mirror?.taken !== under && turnSent?.turn === under
      ? turnSent.sent
      : [];
  // Taken back here, or the chat's by now: the turn's beginning takes none.
  if (under !== null && turnSent?.turn === under) turnSent = null;
  // Nor is what was typed into it that devcorner never took.
  const typed = [
    ...(mirror?.unsent ?? []).flatMap(({ of, typed: one }) =>
      one === undefined || of !== under ? [] : [sentAs(one.text, one.images)],
    ),
    ...(prompts.find((one) => one.turn === under)?.joined ?? []).map((row) =>
      sentAs(row.text),
    ),
  ];
  // A chat this window no longer mirrors is not rejoined after a restart.
  void nameChat($, mirror?.conversation, null);
  // A session left open still begins the turn of the page's words that
  // waited in it, which the chat answers where it went.
  stopMirror($, why, true);
  leaveSession(
    to === undefined
      ? "this chat moved elsewhere"
      : to === null
        ? "this chat is devcorner's now"
        : `this chat moved to ${to}`,
    { thread: chat },
    true,
    [...unsaid, ...typed],
  );
}

/**
 * How this session is being left, from when its chat went elsewhere or refused
 * it until the session ended or was said to stay open; null otherwise. Kept in
 * `$.state` too (`keepLeaving`), where a copy a reload loads takes it over.
 */
let leaving: Leaving | null = null;
/** What the person sent that the window's last turn began with, and that turn. */
let turnSent: { turn: string; sent: Sent[] } | null = null;
/** Tells `leaveSessions` that there is a session to leave. */
let leavingHeard = () => {};
/** The one read of what a copy before this one had left to do (`takeLeaving`), which every hook that needs it waits for. */
let leavingTaken: Promise<void> | null = null;

/** What a session whose chat went elsewhere answers, in place of a model, to what waited in it. */
const TAKEN_BACK =
  "Not asked: this chat went elsewhere before Claude read this. Words you sent are back at the prompt.";

/** How long a session must do nothing before all that waited in it has begun: Claude Code begins the next some 30 ms after a turn or a command. */
const TAKEN_BACK_MS = 500;
/** How often the session is looked at meanwhile, and how often once that took longer than its end waits for. */
const TAKING_LOOK_MS = [100, 1_000] as const;
/** The longest a session's end waits for what waited in it, as behind a shell line that runs on. */
const TAKING_WAIT_MS = 10_000;

/** Has `leaveSessions` leave this session, saying `why`, with `taking` where what waits in it is taken back first, and with it `sent`. */
function leaveSession(
  why: string,
  chat: Leaving["chat"],
  taking: boolean,
  sent: readonly Sent[] = [],
): void {
  leaving = {
    by: GENERATION,
    why,
    chat,
    taking,
    said: false,
    words: [...(leaving?.words ?? []), ...sent.map((one) => one.text)],
    media: (leaving?.media ?? false) || sent.some((one) => one.attached),
    since: 0,
    times: 0,
    subagent: false,
  };
  leavingHeard();
}

/**
 * Leaves this session each time it is to be left, however that was heard.
 *
 * A move is most often heard in a turn, at a refused post, and aborts it.
 * Until the hooks of an aborted turn have returned, Claude Code rejects what
 * they wait for (`$.clock.sleep`, `$.process.run`) with `turn-abort`, in a
 * timer they armed too. So nothing of it is done there: this is begun by
 * `session.start`, whose calls belong to no turn, and runs as long as this
 * copy of the plugin does.
 */
async function leaveSessions($: Engine): Promise<void> {
  await (leavingTaken ??= takeLeaving($));
  while (!(await superseded($))) {
    const one = leaving;
    if (one === null) {
      await new Promise<void>((heard) => (leavingHeard = heard));
      continue;
    }
    await keepLeaving($);
    if (one.taking) await takeSentBack($, one);
    // Read while what is sent here is still taken back, since it takes a while.
    const here = one.said ? null : await backgroundHere($);
    // Another copy, or another move, goes on with it.
    if (leaving !== one || (await superseded($))) continue;
    one.taking = false;
    const back = one.words.length > 0;
    if (back) await putSentBack($, one);
    // The chat may be this session's again meanwhile.
    if (here !== null && mirror === null) await endSession($, one, here, back);
    if (leaving === one) leaving = null;
    await keepLeaving($);
  }
}

/** Whether a subagent runs here, in the background or in a turn. */
const subagentRuns = (): boolean =>
  [...runningWork.values()].some((work) => work.kind === "subagent");

/** Keeps `leaving` in `$.state`, unless a newer copy took it over. */
async function keepLeaving($: Engine): Promise<void> {
  await update($, leavingKept, (was) =>
    was !== null && was.by !== GENERATION
      ? was
      : leaving && { ...leaving, by: GENERATION, subagent: subagentRuns() },
  ).catch((error: unknown) =>
    $.ui.log(
      `devcorner could not keep how this session is left: ${errorText(error)}`,
      { to: "debug" },
    ),
  );
}

/** Takes over, as this copy loads, the session the one before it was leaving. */
async function takeLeaving($: Engine): Promise<void> {
  await update($, leavingKept, (was) => {
    // Versions up to 0.125.0 kept no `since`.
    leaving ??= was && {
      ...was,
      words: [...was.words],
      since: was.since ?? 0,
    };
    return was && { ...was, by: GENERATION };
  }).catch((error: unknown) =>
    $.ui.log(
      `devcorner could not read how this session is left: ${errorText(error)}`,
      { to: "debug" },
    ),
  );
}

/**
 * Takes back what the person sent in this session and Claude had not come to
 * as its chat went elsewhere: asked there, it would spend tokens in a session
 * no page shows. Claude Code takes nothing out of its queue for a plugin, and
 * begins what waits as soon as the turn under way is aborted, as it is here.
 * So a turn that begins meanwhile asks no model (`turn.step`), and a command
 * that waited does not run (`command.run`). What of them is the person's is
 * kept in `leaving`, for the prompt, where it is a draft like any other
 * (`putSentBack`). A shell line that waited runs, which no hook can stop, and
 * its output is asked of no model.
 *
 * Over once the session's main loop did nothing for a while. Where that takes
 * longer than its end waits for, the end is settled first.
 */
async function takeSentBack($: Engine, one: Leaving): Promise<void> {
  // A background subagent keeps the session busy, and nothing waits for it.
  // A background command does not, so one hides no shell line that runs.
  const works = async () =>
    (await read($, turn)) !== null ||
    ((await $.session.info()).state?.status === "busy" &&
      !subagentRuns() &&
      !one.subagent);
  let stopped: string | null = null;
  let still = 0;
  try {
    for (let waited = 0; one.taking && still < TAKEN_BACK_MS;) {
      const under = await read($, turn);
      if (under !== null && under !== unasked && under !== stopped) {
        stopped = under;
        void $.turn.abort({ turnId: under }).catch(() => undefined);
      }
      const look = TAKING_LOOK_MS[waited < TAKING_WAIT_MS ? 0 : 1];
      const { times } = one;
      await new Promise<void>((done) => $.clock.after(look, done));
      if (leaving !== one || (await superseded($))) return;
      waited += look;
      still = (await works()) || times !== one.times ? 0 : still + look;
      if (waited >= TAKING_WAIT_MS && !one.said && mirror === null) {
        const here = await backgroundHere($);
        await endSession($, one, here, false);
        await keepLeaving($);
      }
    }
  } catch (error) {
    $.ui.log(
      `devcorner could not wait for what was sent here: ${errorText(error)}`,
      { to: "debug" },
    );
  }
}

/** What Claude Code wraps a long paste in as it is sent. */
const PASTED =
  /(?:\n\n)?<pasted_content id="([^"]*)">\n([\s\S]*?)\n<\/pasted_content id="\1">(?:\n\n)?/g;

/** Puts what was taken back at the prompt (`takeSentBack`), after what is typed there. Where it cannot be, as under a dialog open over the prompt, the transcript holds it. */
async function putSentBack($: Engine, one: Leaving): Promise<void> {
  const words = one.words.join("\n").replace(PASTED, "$2");
  const filled = async () => {
    const { text } = await $.prompt.read();
    // The copy a reload replaced may have ended just after it did this.
    if (one.by !== GENERATION && text.endsWith(words)) return true;
    const { isFilled } = await $.prompt.fill({
      text: text.trim() === "" ? words : `\n${words}`,
      mode: "append",
    });
    return isFilled;
  };
  if (!(await filled().catch(() => false)))
    $.ui.log(
      `dc: these words of yours were not asked, and could not be put back at the prompt:\n${words}`,
    );
  if (one.media)
    $.ui.log(
      "dc: what you attached to these words is not back at the prompt with them: attach it again before you send them.",
    );
  one.words = [];
  one.since = 0;
  one.media = false;
  await keepLeaving($);
}

/** Something the person sent at this window's prompt, as they typed it, and whether an image or a file came with it. */
interface Sent {
  text: string;
  attached: boolean;
}

/** Words typed into a turn that ran, with whether an image or a file came with them: `images`, or as they were submitted. */
const sentAs = (text: string, images: readonly WindowImage[] = []): Sent => ({
  text,
  attached:
    images.length > 0 ||
    submitted.some((one) => one.text === text && one.attached),
});

/** What the person typed for a prompt, a slash command by its line; null for one they did not type here. */
function typedAs(seen: PromptSaid | null): Sent | null {
  if (seen?.origin?.kind !== "composer" || seen.meta) return null;
  const { command, attached } = seen;
  return {
    text: command === null ? seen.text : slashLine(command.name, command.args),
    attached,
  };
}

/** Keeps what is taken back while this session is left (`takeSentBack`): `late` for what was sent before the move was heard, ahead of all sent since. */
async function tookSent($: Engine, sent: Sent, late = false): Promise<void> {
  if (leaving === null) return;
  leaving.times += 1;
  if (late)
    leaving.words.splice(leaving.words.length - leaving.since, 0, sent.text);
  else {
    leaving.words.push(sent.text);
    leaving.since += 1;
  }
  leaving.media ||= sent.attached;
  await keepLeaving($);
}

/** Keeps words that begin a turn as they are sent, where that turn is taken back. Whether it did: their turn then keeps them no second time (`turnTaken`). */
async function sentBegins($: Engine, sent: Sent): Promise<boolean> {
  await (leavingTaken ??= takeLeaving($));
  if (leaving?.taking !== true) return false;
  await tookSent($, sent);
  return true;
}

/** Keeps what was typed into the turn `turnId`, which is taken back, after what it began with. */
async function joinedBack($: Engine, turnId: string): Promise<void> {
  for (const { text } of await promptsJoined($, turnId))
    await tookSent($, sentAs(text), true);
}

/**
 * Whether the turn `turnId`, which begins with `opening`, is taken back: every
 * one that begins while this session is left. Its words are kept as they were
 * sent (`sentBegins`), but for those sent before the move was heard.
 */
async function turnTaken(
  $: Engine,
  turnId: string,
  opening: readonly OpeningPrompt[],
): Promise<boolean> {
  await (leavingTaken ??= takeLeaving($));
  if (leaving?.taking !== true) return false;
  leaving.times += 1;
  const seen = seenOf(opening, await $.clock.now());
  for (const [at, one] of seen.entries()) {
    const sent = typedAs(one);
    // Words sent with no turn under way are marked as they were submitted,
    // those sent behind one as their row came.
    if (sent !== null && !one?.back && !opening[at]!.row?.back)
      await tookSent($, sent, true);
  }
  await joinedBack($, turnId);
  return true;
}

/** What the main loop's turn `id` answers without asking a model: one of the page's words said to another chat (`placed`), or one under way as this session is left (`turnTaken`); null for any other. */
async function inModelsPlace($: Engine, id: string): Promise<string | null> {
  if (placed?.turn === id && (await placed.elsewhere)) return OTHER_CHAT;
  await (leavingTaken ??= takeLeaving($));
  return unasked === id || leaving?.taking === true ? TAKEN_BACK : null;
}

/**
 * Ends this window's Claude Code session, saying why there. A window of
 * its own ends by Claude Code's own `/exit`, which leaves a background session
 * running idle (seen on 2.1.358): that one ends by `claude stop`. Run by
 * `leaveSessions`, never from inside a hook: a command would wait on the turn
 * the hook holds, and Claude Code tears this copy down with the session.
 *
 * Never one that holds what its person typed (`draftHere`), a window of its
 * own or not, nor a background one while a terminal is attached to it, which
 * would close on its person (the rule of `sessionOn`, ../launcher/claude.ts),
 * or whose Claude Code does not say. It then stays open: its transcript says
 * why, and so does the chat it had or was started for, where its person
 * finds what opens it and what ends it. One Claude Code refuses to end, or
 * whose prompt cannot be read, is said in the window, with what to run.
 * `here` is how Claude Code lists this window, and `back` whether something
 * sent there was taken back (`takeSentBack`): ended, the session would lose it.
 */
async function endSession(
  $: Engine,
  one: Leaving,
  here: ListedWindow,
  back: boolean,
): Promise<void> {
  one.said = true;
  const { why, chat } = one;
  const { background, agent, pid } = here;
  let refused: string;
  try {
    const kept =
      (back ? "queued" : null) ??
      (await draftHere($)) ??
      (agent !== null && (await attachedHere($, pid)) !== false
        ? "terminal"
        : null);
    if (kept !== null) {
      $.ui.log(
        `dc: ${why}. This session stays open${kept === "terminal" ? "" : `, for ${DRAFTS[kept]}`}: ${agent !== null ? `claude stop ${agent} ends it` : background === null ? "claude agents lists it if it runs in the background, and /exit ends one that does not" : "/exit ends it"}.`,
      );
      await tellLeft($, chatLeftEvent({ chat, background, agent, kept }));
      return;
    }
    $.ui.toast(`dc: ${why}, so this window's session ends`);
    if (agent === null) {
      await $.command.run({ command: "exit" });
      return;
    }
    const ran = await $.process.run(["claude", "stop", agent], {
      timeoutMs: AGENTS_READ_MS,
    });
    if (ran.exitCode === 0) return;
    refused = `${ran.stderr} ${ran.stdout}`.trim();
  } catch (error) {
    refused = commandRefused(error);
  }
  $.ui.toast(
    `dc: could not end this session (${refused}): ${agent === null ? "type /exit" : `run claude stop ${agent}`} to end it`,
  );
}

/** Tells the chat that this session was left open (`endSession`). Where devcorner does not take it, the session's transcript alone says so. */
async function tellLeft(
  $: Engine,
  left: ReturnType<typeof chatLeftEvent>,
): Promise<void> {
  const told = await postAsYou($, left, {
    command: "this",
    nothing: "its chat does not say that this session was left open",
  });
  if (typeof told !== "string" && told.status === 200) return;
  $.ui.log(
    `The chat was not told that this session was left open: ${typeof told === "string" ? told : told.status}`,
    { to: "debug" },
  );
}

/** Whether a terminal is attached to this background session, whose process is `pid`, by Claude Code's own record of it (`processNow`); null where it does not say. */
async function attachedHere(
  $: Engine,
  pid: number | null,
): Promise<boolean | null> {
  const [config, home, profile] = await Promise.all([
    $.env.get("CLAUDE_CONFIG_DIR"),
    $.env.get("HOME"),
    $.env.get("USERPROFILE"),
  ]);
  const record = await $.fs
    .read(`${config || `${home ?? profile}/.claude`}/sessions/${pid}.json`)
    .then(String, () => null);
  return processNow(record).attached;
}

/**
 * A session a launch started exists only to join its chat, so once devcorner
 * refused that join (`status`) it would run on unseen, and ends itself. A 5xx,
 * an updating devcorner or no answer leaves it up: it may still join, or its
 * card gives the command that stops it. A 408 or 429 may pass, so it is worth
 * asking again.
 *
 * Only one settled to have no chat: Claude Code runs a session's first prompt
 * again as it brings back one no turn ran in, whose launch is over by then,
 * while the session takes its chat back by itself (`rejoinMirror`), which is
 * waited for here. And never one in a turn (the rule of `sessionOn`,
 * ../launcher/claude.ts), nor one that went on in another conversation.
 */
async function endRefused(
  $: Engine,
  of: Stay,
  launch: string | null,
  status: number,
  chat: string | null,
): Promise<void> {
  if (launch === null || !refusedJoin(status)) return;
  if (mirror === null) await rejoinForTurn($);
  if (mirror !== null || of !== stay || !of.settled) return;
  if ((await read($, turn)) !== null) return;
  leaveSession(
    `devcorner refused this session's join to ${chat ?? "its chat"}`,
    chat === null ? { launch: Number(launch) } : { thread: chat },
    false,
  );
}

// ---- Asks in a window chat ----
//
// While its turn runs, the window may stop on its person: a tool's
// permission dialog, or the model's AskUserQuestion. A mirrored turn shows
// each on devcorner's page as an ask (`data-ask` parts), answerable there or
// here, and whichever answer comes first settles it. Claude Code runs a
// PermissionRequest hook beside its dialog and takes the first answer of the
// two, so the page's answer to a permission is the hook's; a tool.call hook
// on AskUserQuestion that answers while its dialog is open closes the dialog.
// A background agent's permission in a window is the exception: Claude Code
// draws its dialog only once every PermissionRequest hook has returned, so a
// hook that waited on the page kept the window blank for as long as it
// waited (2 min 42 s on 2.1.326, still so on 2.1.333). Such an ask goes to
// the page as one answered in the window alone (`windowOnly`), and the hook
// returns at once. Every subagent's ask in a window someone can see is:
// nothing the plugin hears says for sure whether an agent runs in the
// background (its definition may force it, Ctrl+B may move it there
// mid-run), and a dialog held for the page is the window left blank, while
// one the page cannot answer is only the page's loss. A window nobody can see
// has nobody to leave blank (`windowUnseen`): its terminal says it is not
// focused, or it runs in a `screen` or `tmux` session with no client
// attached. There a subagent's ask waits for the page, with a row above the
// prompt saying so (`unseenAsk`), until the window is seen again: the
// engine's `focus` turning `focused`, heard at once, or a look every
// `UNSEEN_LOOK_MS` (`lookUnseen`) finding it focused or attached, hands it to
// the window (`giveAskToWindow`), whose dialog then shows at once. A terminal
// that says nothing of its focus (`unknown`) outside a multiplexer counts as
// seen. A background session (`claude --bg`) has no window anyone watches,
// so there the reason does not hold: its subagent's asks wait for the page as
// the main loop's do (`Mirror.background`), but only up to
// `BACKGROUND_ASK_HOLD_MS`: Claude Code draws that dialog once the hook
// returns, so a `claude attach` viewer gets none while it waits. Past the
// cap the hook returns, the dialog is the session's own, and the page is told
// the ask is the window's alone (`giveAskToWindow`).
// No hook is told what the person answered here, but `tool.run` fires as a
// call they allowed begins to run, so a permission or a plan closes then
// (`callRuns`), one they denied as its tool call ends, and one no call was
// found for at its agent's next step; the main loop's asks still open close
// as its turn ends.
// devcorner keeps an ask only in the window's turn under way, so a subagent's
// ask raised while no turn is mirrored (a background agent's, after the main
// loop's turn ended) opens a turn of its own for it (`beginAskTurn`), begun
// by the harness's line `BACKGROUND_ASK_LINE`, which ends once its last ask
// closes, saying how each closed. A subagent's ask still open as the turn
// it was asked in ends, as the window begins a turn, or as its turn goes on
// under a new key (`nextPart`), is asked again in the turn that follows
// (`reopenAsks`), and its subagent's end closes it.
// The page's answer comes back on a post's answer (`answers`). While an ask
// waits on the page, the hook that waits holds devcorner's held request
// (`Wait`), which the page's answer ends with the `{chat}` frame, and then
// posts a look that takes it (`holdForPage`), and holds again, however many
// holds fail between: a network lost, a devcorner updating or a laptop
// asleep only puts the next one off. A hook's own time is bounded (10 s, 40
// in a build with no JIT) but time inside a `$` call is not, so a permission
// hook keeps one running for its whole wait (`coverWait`), and the page may
// answer for as long as the window's dialog waits (a background session's
// subagent's ask, or one in a window nobody sees, which has no dialog until
// its hook returns, for `BACKGROUND_ASK_HOLD_MS`). A hook Claude Code ends
// all the same leaves its dialog to the window, and the page is told so
// (`giveAskToWindow`), never left with buttons nothing listens to.
// Only a tool's name, its label and what it asks to do in a line go
// (`askWords`), and the rules its dialog offers to keep, never its input whole
// nor anything it read or wrote.
// Claude Code's own removal check (a command it cannot rule a dangerous
// removal out of) takes a hook's answer by the permission mode. In auto mode
// it ignores a hook's allow, draws its dialog only once the hook returned and
// refuses the command two minutes after that; so the ask is the window's
// alone, with that time, and the hook returns at once. In bypass mode the
// hook's allow counts and the dialog, beside it, has the same two minutes; in
// manual mode, and under an ask rule, the allow counts with no limit.
// Plan mode takes a hook's allow only to a call Claude Code holds read-only
// (a web fetch), and to the plan itself, so there every other permission is
// the window's alone (`ignoresAllow`). Its removal check has the two minutes
// only where auto mode reviews the plan's commands and bypass mode is not
// available, which nothing tells a plugin, so no time is said there. Tried on
// 2.1.357 but for a session with bypass mode, which is as its docs say.
// Which asks these are is what Claude Code says of the call as it decides it
// (`tool.check`), never read from the command. An allow Claude Code took no
// notice of for another reason leaves the call waiting on its dialog, so one
// no run follows in `ALLOW_RUNS_MS` turns the ask into the window's too
// (`allowIgnored`).

/** How long a wait for the page's answer pauses after a hold that failed or answered at once, before it holds again; each pause after in a row is half as long again, up to `ASK_LOOK_MAX_MS`. */
export const ASK_LOOK_MS = 1_500;
export const ASK_LOOK_MAX_MS = 15_000;
/** How long the child process that covers a hook's wait sleeps (`coverWait`), in seconds: started again as it ends, and at most this long left behind by a Claude Code that was killed. */
export const COVER_S = 3_600;
/** How long a subagent's permission ask in a background session, or in a window nobody sees, waits for the page before its hook returns and the window's own dialog takes it. Long, as the person is often away and the page is where they answer. */
export const BACKGROUND_ASK_HOLD_MS = 30 * 60_000;
/** How often a subagent's ask held for the page while nobody sees its window looks again whether anyone does (`windowUnseen`): an engine read and a local command, never a devcorner call. */
export const UNSEEN_LOOK_MS = 2_500;
/** How long a multiplexer's answer to whether a client is attached may take; past it, or failing, the window counts as seen. */
const ATTACHED_RUN_MS = 2_000;
/** The most questions, options of one, and characters of one option's label the page is sent, as devcorner keeps no more (src/agent/laptop-asks.ts): a question past them is answered in the window alone. */
const ASK_MAX_QUESTIONS = 4;
const ASK_MAX_OPTIONS = 4;
const ASK_MAX_OPTION = 200;
/** The most of a plan the page is sent, as devcorner keeps no more (`MAX_PLAN`, src/agent/laptop-asks.ts): a longer one is approved in the window alone. */
const ASK_MAX_PLAN = 20_000;
/** What a plan's answer says, from the page and from the window alike (`PLAN_APPROVED`, `PLAN_KEPT`, src/agent/laptop-asks.ts). */
const PLAN_APPROVED = "Approved";
const PLAN_KEPT = "Kept planning";
/** What the model reads as its plan's approval is refused from the page: plan mode stays on, and the person's word comes next. */
export const KEEP_PLANNING =
  "Your person chose Keep planning on devcorner's page: they do not approve this plan yet, so plan mode stays on and nothing of it starts. Say briefly that the plan stands as it is, ask what to change, and end your turn: anything they wrote on the page reaches you as their next message. Present the revised plan with ExitPlanMode once it is ready.";
/** How long Claude Code's dialog for its removal check waits in auto and bypass mode before it refuses the command. */
export const REMOVAL_LIMIT_MS = 2 * 60_000;
/** What Claude Code's reason for an ask says when its removal check made it, in each of the check's own sentences: before any quote, colon or slash, since what a reason quotes of the command, or a path it names, comes after one. */
const REMOVAL_REASON =
  /^(?:[^:'"`/\\]|(?<=\w)'(?=\w))*?\b(?:dangerous (?:rm|rmdir|removals?)|catastrophic removals?|may remove files)\b/i;
/** How the result of a call begins that Claude Code's own check refused, with no answer of the person's. */
const REFUSED_BY_CHECK =
  /^Permission for this \w+ was denied by a built-in Claude Code safety check/;
/** How long after the page's allow its call may take to begin to run before Claude Code is asked whether its dialog still waits (`allowIgnored`): an allow it takes runs the call within a moment, as a rule. */
export const ALLOW_RUNS_MS = 10_000;
/** The tools whose permission the page is never asked for: AskUserQuestion is an ask of its own (`askQuestions`). */
const WINDOW_ONLY_TOOLS: ReadonlySet<string> = new Set(["AskUserQuestion"]);

/** An ask open here and on the page: what it asks and whose it is (null for the main loop), how its wait ends, and whether the page's answer came. */
interface PendingAsk {
  ask: Ask;
  agent: string | null;
  /** Ends the hook's wait: with the page's answer, or null once the ask closed otherwise. */
  done: (answer: PageAnswer | null) => void;
  taken: boolean;
}

const asks = new Map<string, PendingAsk>();
/** The line a turn the plugin begins for a subagent's ask while no turn is mirrored is kept as (`beginAskTurn`). */
export const BACKGROUND_ASK_LINE = "A background agent waits on your answer";
/**
 * The mirrored turn the plugin began for asks (`beginAskTurn`), by its id,
 * and how each ask closed in it, its reply's lines; null while none is under
 * way. A page command's (`command`) does not end as its last ask closes: the
 * command ends it with what it came to (`endAskTurn`).
 */
let askTurn: { id: string; said: string[]; command: boolean } | null = null;
/** Names the turns begun for asks, with the clock's time, so no two share a key. */
let askTurns = 0;
/** The permission asks no tool call of the turn was found for, which the turn's next step closes as answered in the window. */
const looseAsks = new Set<string>();
/** The answer this copy gave Claude Code to each permission ask, under its tool call's id, the page's or the person's settings' (`by`), with how it is said, until the call's run (`callRuns`) or its end says whose answer Claude Code took. */
const hookAnswers = new Map<
  string,
  { allow: boolean; by: "page" | "settings"; said: string }
>();
/**
 * The tool calls of the mirrored turn under way, in the order they began,
 * each by its tool, its agent (null for the main loop) and its `tool.call`
 * input: a permission ask is told by the oldest still without one that
 * matches all three, as Claude Code's PermissionRequest names no call. And
 * what Claude Code said as it decided the call (`tool.check`): whether it is
 * read-only, whether its own removal check asks about it
 * (`REMOVAL_REASON`), and whether it asks only because nothing allows it yet
 * (`isOrdinary`).
 */
interface CallUnderWay {
  id: string;
  tool: string;
  agent: string | null;
  input: object;
  asked: boolean;
  readOnly: boolean;
  removal: boolean;
  ordinary: boolean;
  /** Whether it was allowed and runs. */
  runs: boolean;
}
const callsUnderWay: CallUnderWay[] = [];
/** The keys of a `tool.call` input that are not the tool's own arguments. */
const CALL_KEYS: ReadonlySet<string> = new Set([
  "tool",
  "tool_use_id",
  "agentId",
  "consent",
  "requestMeta",
]);
/** Names an ask no tool call of the turn can be found for. */
let askCount = 0;

/** Says one state of an ask to the page with the turn's next post: at once, unless `post` is false and a post the caller makes carries it. */
function sayAsk($: Engine, data: AskState, post = true): void {
  if (mirror === null || mirror.turn === null) return;
  mirror.parts.push({ type: "data-ask", data });
  if (post) void mirrorPost($, {});
}

/**
 * Opens an ask on the page while this window mirrors a turn, resolving to
 * the page's answer, or to null once it closed otherwise (answered here, the
 * turn ended, the mirror stopped); null at once with no turn mirrored. The
 * caller looks for the page's answer with `holdForPage`.
 */
function openAsk(
  $: Engine,
  id: string,
  ask: Ask,
  agent: string | null,
): Promise<PageAnswer | null> {
  if (mirror === null || mirror.turn === null || asks.has(id))
    return Promise.resolve(null);
  return new Promise((resolve) => {
    asks.set(id, { ask, agent, done: resolve, taken: false });
    sayAsk($, { id, state: "open", ask });
  });
}

/**
 * Begins a turn of the mirror's own for an ask while no turn is mirrored:
 * devcorner keeps an ask only in the window's turn under way, and a
 * background agent may ask after the main loop's turn ended. Begun as the
 * harness's line, as a turn a background task's end begins, beating as any
 * turn does; it ends once its last ask closes (`endAskTurn`), or as the
 * window begins a turn of its own. Whether it began one.
 *
 * With `command`, the turn is a page command's, begun before it ends since
 * it waits on its person (`switchOnPage`, `dialogOnPage`): under the key its
 * whole post would take (`commandTurn`), as the person's line taking their
 * words, and ended by the command (`runPageCommand`); begun with no wait, so
 * its caller's check of the command still holds.
 */
async function beginAskTurn(
  $: Engine,
  command?: { key: string; line: string },
): Promise<boolean> {
  const m = mirror;
  if (m === null || m.turn !== null) return false;
  const id =
    command === undefined
      ? `asks-${await $.clock.now()}-${++askTurns}`
      : `page-command-${command.key}`;
  // Another chat shown meanwhile is asked nothing of this one's.
  if (mirror !== m || m.turn !== null) return false;
  askTurn = { id, said: [], command: command !== undefined };
  if (command !== undefined) commandTurnsBegun.add(command.key);
  m.turn = id;
  m.part = 0;
  m.parts = [];
  beginPart(
    $,
    m,
    id,
    command === undefined
      ? { text: BACKGROUND_ASK_LINE, from: "harness", took: [], images: [] }
      : { text: command.line, from: "page", took: [command.key], images: [] },
  );
  mirrorBeat($);
  return true;
}

/**
 * Ends the turn begun for asks (`beginAskTurn`) while it is the mirrored one,
 * its reply saying how each ask closed, or for a page command what it came
 * to (`end`), and any still open that the turn after it asks again.
 */
function endAskTurn($: Engine, end?: CommandEnd): void {
  const m = mirror;
  const ending = askTurn;
  askTurn = null;
  if (m === null || ending === null || m.turn !== ending.id) return;
  const open = [...asks.values()]
    .filter((one) => !one.taken)
    .map((one) => `- ${askWhat(one.ask)}: still waiting, asked again below`);
  m.beat?.cancel();
  void mirrorPost($, {
    turn: m.key,
    end: {
      text: [...(end === undefined ? ending.said : [end.text]), ...open].join(
        "\n",
      ),
      outcome: end?.outcome ?? "done",
    },
  });
  m.turn = null;
  m.key = null;
  m.next = null;
}

/** Asks again, with the first post of the turn or part that begins (`beginPart`), each ask still waiting on the page, since devcorner keeps a turn's asks none of the next's. */
function reopenAsks($: Engine): void {
  for (const [id, one] of asks)
    if (!one.taken) sayAsk($, { id, state: "open", ask: one.ask }, false);
}

/** What an ask asks, in a few words, for the reply of the turn begun for it: a tool by its name and label, its first question, or a plan. */
function askWhat(ask: Ask): string {
  if (ask.kind === "question")
    return ask.questions[0]?.question ?? "A question";
  if (ask.kind === "plan") return "Its plan";
  return ask.label === "" ? ask.tool : `${ask.tool} (${ask.label})`;
}

/**
 * Looks for the page's answer to ask `id` while it waits, from inside `$`
 * calls alone, until it is answered or closed: devcorner's held request,
 * which the page's answer ends at once (`{chat}`), then a look post, whose
 * answer carries it.
 */
function holdForPage($: Engine, id: string): Promise<void> {
  return holdWhile($, () => {
    const pending = asks.get(id);
    return (
      pending !== undefined && !pending.taken && !byWindowAlone(pending.ask)
    );
  });
}

/**
 * Holds devcorner's held request while `waiting` says something waits on the
 * page, posting a look each time it ends, as `holdForPage` says. A hold that
 * failed, or that devcorner answered `updating`, is asked again after a pause
 * (`ASK_LOOK_MS`, growing to `ASK_LOOK_MAX_MS` while they go on), never given
 * up; one that failed once it had run its length was cut on the way, and is
 * asked again at once, as in `hold`. So are holds answered at once, up to
 * `QUICK_MAX` in a row, a `{chat}` frame's among them: devcorner gives it to
 * every hold until a post is heard. A message that would wake an idle window
 * answers every hold at once, ahead of the page's answer, until a hold says
 * it is past it: these say so, and only these, so the message still wakes
 * the window once its turn is over. While the window's own sockets are open
 * they hear for it (`heardPage`), so no request is held until they are lost.
 */
async function holdWhile($: Engine, waiting: () => boolean): Promise<void> {
  let quickly = 0;
  let pause = ASK_LOOK_MS;
  let past = await read($, cursors);
  while (waiting()) {
    if (listener?.open !== undefined) {
      await listener.open.deaf;
      continue;
    }
    const began = await $.clock.now();
    const held = await waitOnce($, past);
    if (!waiting()) return;
    const lasted = (await $.clock.now()) - began;
    // Whatever ended the hold, the look takes any answer the page gave.
    await mirrorPost($, {});
    if (held.kind === "not-live") asideEndedSession($, held.session);
    if (held.kind === "wake" || held.kind === "notice")
      past = withCursor(past, held.id);
    const failed =
      held.kind === "updating" || (held.kind === "failed" && lasted < HOLD_MS);
    quickly = !failed && lasted < QUICK_MS ? quickly + 1 : 0;
    if (!failed && quickly < QUICK_MAX) {
      if (quickly === 0) pause = ASK_LOOK_MS;
      continue;
    }
    if (!waiting()) return;
    try {
      await $.clock.sleep(pause);
    } catch {
      // The module unloaded with it: nothing is left to wait for.
      return;
    }
    pause = Math.min(ASK_LOOK_MAX_MS, Math.round(pause * 1.5));
  }
}

/**
 * Waits for `answer` in a hook with one `$` call kept running all along, a
 * child process that sleeps: a hook's clock stands still while one of its
 * `$` calls runs, a `$.clock` wait excepted (`HookBudget`), so what the wait
 * itself does, its pauses between failed holds above all, spends none of the
 * hook's own time, however long the person takes. Where no `sleep` runs
 * (Windows), the node of the window's helper sleeps in its place, and with
 * none found the hook pays its pauses, and is ended once they come to its
 * budget.
 */
async function coverWait<T>($: Engine, answer: Promise<T>): Promise<T> {
  let over = false;
  // Cast, as the closure below assigns it where the flow analysis cannot see.
  let child = null as ReturnType<Engine["process"]["spawn"]> | null;
  const sleeps = async (argv: string[]) => {
    try {
      while (!over) {
        const began = await $.clock.now();
        if (over) return;
        child = $.process.spawn({ argv });
        for await (const _ of child) if (over) return;
        // One that ends at once sleeps nowhere: never started in a loop.
        if ((await $.clock.now()) - began < QUICK_MS) return;
      }
    } catch (error) {
      $.ui.log(`${argv[0]} does not cover a hook's wait: ${errorText(error)}`, {
        to: "debug",
      });
    }
  };
  void (async () => {
    await sleeps(["sleep", String(COVER_S)]);
    if (typeof listenNode === "string")
      await sleeps([listenNode, "-e", `setTimeout(() => {}, ${COVER_S}e3)`]);
  })();
  try {
    return await answer;
  } finally {
    over = true;
    // Kills the child (`$.process.spawn`'s contract for `return()`).
    void child?.return({ code: null, signal: null });
  }
}

/**
 * Turns an ask still waiting on the page into the window's alone, as its hold
 * ran out (`BACKGROUND_ASK_HOLD_MS`), its window was seen again
 * (`windowSeen`) or Claude Code ended the hook that waited, its dialog still
 * open: the page is told, so it drops its buttons for an answer
 * that can no longer land, and the hook's wait ends.
 */
function giveAskToWindow($: Engine, id: string): void {
  const pending = asks.get(id);
  if (pending === undefined || pending.taken || byWindowAlone(pending.ask))
    return;
  pending.ask = { ...pending.ask, windowOnly: true };
  sayAsk($, { id, state: "open", ask: pending.ask });
  pending.done(null);
}

/**
 * The page's allow of ask `id` began no run yet. While Claude Code waits on a
 * permission, it did not take the allow and its dialog still stands: the ask
 * is the window's alone, so the page stops saying it was allowed. While it
 * waits on none the allow counted, and its call is only slow to begin. Which
 * call it waits on it does not say, so while something else waits too this
 * looks again later.
 */
async function allowIgnored($: Engine, id: string): Promise<void> {
  if (!asks.has(id) || !hookAnswers.has(id)) return;
  const { state } = await $.session.info();
  const another = [...asks].some(([other, one]) => other !== id && !one.taken);
  if (
    state !== undefined &&
    (state.waitingFor !== "permission prompt" || another)
  ) {
    $.clock.after(ALLOW_RUNS_MS, () => allowIgnored($, id));
    return;
  }
  const pending = asks.get(id);
  if (pending === undefined || !hookAnswers.delete(id)) return;
  pending.taken = false;
  giveAskToWindow($, id);
  // A subagent's, when the turn it was asked in ended meanwhile: a turn of its
  // own says it.
  await beginAskTurn($);
}

/**
 * Whether Claude Code takes no allow from a hook to the permission of `call`
 * in permission mode `mode`: in plan mode to any call it does not hold
 * read-only, one not found included, and in auto mode to its removal check.
 */
const ignoresAllow = (
  call: CallUnderWay | undefined,
  mode: string | undefined,
): boolean =>
  mode === "plan"
    ? call?.readOnly !== true
    : mode === "auto" && call?.removal === true;

/**
 * What the page is told of Claude Code's removal check behind the permission
 * asked for `call`, in permission mode `mode`, by a subagent or not; none for
 * any other ask, and where the page's answer counts with no time limit. In
 * plan mode it is told no time, since nothing says whether there is one. A
 * subagent's in bypass mode is told no limit: one in the background has none,
 * and nothing says which it is.
 */
async function removalCheck(
  $: Engine,
  call: CallUnderWay | undefined,
  mode: string | undefined,
  subagent: boolean,
): Promise<RemovalCheck | undefined> {
  if (call?.removal !== true) return undefined;
  if (mode === "plan") return { until: null };
  if (mode !== "auto" && (mode !== "bypassPermissions" || subagent))
    return undefined;
  // Claude Code's own switch, which turns the limit off.
  const limited =
    (await $.env.get("CLAUDE_CODE_DISABLE_DANGEROUS_RM_TIMEOUT")) !== "1";
  if (!limited && mode !== "auto") return undefined;
  return { until: limited ? (await $.clock.now()) + REMOVAL_LIMIT_MS : null };
}

/** The subagents' permission asks held for the page while nobody sees this window, each by its id with its tool; the row above the prompt names the first. */
const unseenAsks = new Map<string, string>();
let unseenLook: Timer | undefined;

/** A value of the engine's own as `$.state.get` answers it: Claude Code 2.1.358 gives it with the version it stands at (`{ value, version }`), 2.1.346 by itself. */
function engineValue<T>(read: T): T extends { value: infer V } ? V : T {
  return (
    read !== null && typeof read === "object" && "value" in read
      ? read.value
      : read
  ) as T extends { value: infer V } ? V : T;
}

/**
 * Whether nobody can see this window: its terminal says it is not focused, or
 * it runs in a `screen` or `tmux` session no client is attached to, whatever
 * focus its terminal last reported before the client went. A terminal that
 * says nothing of its focus (`unknown`, as inside `screen`) counts as seen
 * outside a multiplexer, so a window nobody can explain is never left blank.
 * Measured on Claude Code 2.1.333.
 */
async function windowUnseen($: Engine): Promise<boolean> {
  const focus = await $.state
    .get({ plugin: "engine", key: "focus" })
    .then(engineValue, (error: unknown) => {
      $.ui.log(`reading the terminal's focus failed: ${errorText(error)}`, {
        to: "debug",
      });
      return "unknown";
    });
  return focus === "blurred" || (await multiplexerDetached($));
}

/**
 * Whether the `screen` or `tmux` session this window runs in has no client
 * attached: `screen -ls <STY>` says `(Detached)` (`(Multi, detached)` for a
 * multiuser one), or tmux's
 * `#{session_attached}` is 0. False outside one, and when the command fails
 * or is slow, so a doubt leaves the ask to the window.
 */
async function multiplexerDetached($: Engine): Promise<boolean> {
  const [sty, tmux, pane] = await Promise.all([
    $.env.get("STY"),
    $.env.get("TMUX"),
    $.env.get("TMUX_PANE"),
  ]);
  const argv = sty
    ? ["screen", "-ls", sty]
    : tmux
      ? [
          "tmux",
          "display-message",
          "-p",
          ...(pane ? ["-t", pane] : []),
          "#{session_attached}",
        ]
      : null;
  if (argv === null) return false;
  try {
    const ran = await $.process.run(argv, { timeoutMs: ATTACHED_RUN_MS });
    // `screen -ls` exits non-zero even as it lists the session, so its words
    // alone tell.
    if (sty) return /detached\)/i.test(ran.stdout);
    return ran.exitCode === 0 && ran.stdout.trim() === "0";
  } catch (error) {
    $.ui.log(
      `asking ${argv[0]} whether it is attached failed: ${errorText(error)}`,
      {
        to: "debug",
      },
    );
    return false;
  }
}

/** Holds ask `id`, of `tool`, for the page while nobody sees the window: the row above the prompt says so, and the window is looked at until it is seen. */
async function holdUnseen($: Engine, id: string, tool: string): Promise<void> {
  unseenAsks.set(id, tool);
  lookUnseen($);
  await sayUnseen($);
}

/** Lets go of ask `id` held while nobody saw the window, once its wait ended however it did. */
async function letGoUnseen($: Engine, id: string): Promise<void> {
  if (!unseenAsks.delete(id)) return;
  if (unseenAsks.size === 0) {
    unseenLook?.cancel();
    unseenLook = undefined;
  }
  await sayUnseen($);
}

/**
 * Says the first held ask's tool on the row above the prompt, or nothing. A
 * write that fails costs only the row, never the ask's wait or the page's
 * answer, so it is logged and the hook goes on.
 */
async function sayUnseen($: Engine): Promise<void> {
  const first = unseenAsks.values().next();
  await update($, unseenAsk, () => (first.done ? null : first.value)).catch(
    (error: unknown) =>
      $.ui.log(`the row's held ask was not said: ${errorText(error)}`, {
        to: "debug",
      }),
  );
}

/** Looks again in `UNSEEN_LOOK_MS` whether anyone sees the window, while an ask is held for that, handing every such ask to the window once someone does. */
function lookUnseen($: Engine): void {
  if (unseenLook !== undefined) return;
  unseenLook = $.clock.after(UNSEEN_LOOK_MS, async () => {
    unseenLook = undefined;
    if (unseenAsks.size === 0) return;
    if (await windowUnseen($)) lookUnseen($);
    else windowSeen($);
  });
}

/** Someone sees the window: each ask held for the page meanwhile is the window's, whose dialog shows once its hook returns. */
function windowSeen($: Engine): void {
  for (const id of [...unseenAsks.keys()]) giveAskToWindow($, id);
}

/** Closes an ask still open, saying how to the page: answered (where, and in a few words), with no answer, or with none and the call refused by Claude Code itself. */
function closeAsk(
  $: Engine,
  id: string,
  how: { by: AnsweredBy; said: string } | "expired" | "refused",
  post = true,
): void {
  const pending = asks.get(id);
  if (pending === undefined) return;
  asks.delete(id);
  looseAsks.delete(id);
  pending.done(null);
  // The last ask of a turn begun for asks ends it, its end post saying this;
  // a page command's ends as the command does.
  const asking = askTurn !== null && askTurn.id === mirror?.turn;
  if (asking) {
    const closed =
      how === "expired"
        ? "closed with no answer"
        : how === "refused"
          ? "refused by Claude Code, as no answer reached it in time"
          : `${how.said || "answered"} ${how.by === "page" ? "from the page" : how.by === "settings" ? "by your settings" : "in the window"}`;
    askTurn!.said.push(`- ${askWhat(pending.ask)}: ${closed}`);
  }
  const last = asking && asks.size === 0 && !askTurn!.command;
  sayAsk(
    $,
    how === "expired"
      ? { id, state: "expired" }
      : how === "refused"
        ? { id, state: "expired", refused: true }
        : { id, state: "answered", ...how },
    post && !last,
  );
  if (last) endAskTurn($);
}

/**
 * Closes the asks still open with no answer as the main loop's turn ends,
 * said with the turn's end post: its own, and those no call was found for.
 * A subagent's told by its call may still wait in the window (a background
 * agent's), so the turn after asks it again (`reopenAsks`); a foreground
 * subagent's can be open at the turn's end only when the turn was aborted,
 * which ends it too, so an aborted turn closes every ask.
 */
function expireAsks($: Engine, aborted: boolean): void {
  for (const [id, one] of [...asks])
    if (aborted || one.agent === null || looseAsks.has(id))
      closeAsk($, id, "expired", false);
}

/**
 * A tool call was allowed and begins to run: its permission or its plan, if
 * one was asked, is answered, by the page when its yes is there, else in the
 * window, and closes on the page before the call's own time counts; a dialog
 * only the window shows was answered there; and a command of the main loop
 * begins to hold the turn. The model's questions close where their own hook
 * reads the answer.
 */
function callRuns(
  $: Engine,
  e: { tool: string; tool_use_id?: string; agentId?: string },
): void {
  const id = e.tool_use_id;
  if (mirror === null || id === undefined) return;
  const call = callsUnderWay.find((one) => one.id === id);
  if (call !== undefined) call.runs = true;
  const ask = asks.get(id)?.ask;
  if (ask !== undefined && ask.kind !== "question") {
    const given = hookAnswers.get(id);
    closeAsk(
      $,
      id,
      given?.allow === true
        ? { by: given.by, said: given.said }
        : { by: "window", said: allowWords(ask, true) },
    );
  }
  endHold($, id);
  // Its input names no agent on `classic.PreToolUse`; here it does, and the
  // main loop's calls are those its mirrored stream made (`mainCalls`).
  if (e.agentId !== undefined || !isMainCall($, id)) return;
  const hold = holdOf(e.tool, callArguments(e));
  if (hold?.kind === "command") beginHold($, id, hold);
}

/** Closes the permission asks of an agent (null for the main loop) no tool call was found for, as answered in the window: the agent went on, so the dialog was answered. */
function closeLooseAsks($: Engine, agent: string | null): void {
  for (const id of [...looseAsks])
    if (asks.get(id)?.agent === agent)
      closeAsk($, id, { by: "window", said: "" });
}

/** Lets go of every ask with nothing said, as the mirror stops or moves. */
function dropAsks(): void {
  for (const pending of asks.values()) pending.done(null);
  asks.clear();
  looseAsks.clear();
  hookAnswers.clear();
  askTurn = null;
  callsUnderWay.length = 0;
}

/** Whether only the window answers an ask, which no hook waits on. */
const byWindowAlone = (ask: Ask): boolean => ask.windowOnly;

/** The page's answers a post's answer carries, each handed to its ask's wait once. An allow or a deny is told to the page as taken at once: Claude Code says how the ask closed only once it took that answer. */
function takeAnswers($: Engine, answers: unknown[]): void {
  for (const raw of answers) {
    if (raw === null || typeof raw !== "object") continue;
    const { id, answer } = raw as { id?: unknown; answer?: unknown };
    const pending = typeof id === "string" ? asks.get(id) : undefined;
    const read = pageAnswer(answer);
    // A devcorner on the previous code may still take one for an ask that
    // is the window's alone, which nothing here waits for.
    if (
      pending === undefined ||
      pending.taken ||
      read === null ||
      byWindowAlone(pending.ask)
    )
      continue;
    pending.taken = true;
    if ("allow" in read) sayAsk($, { id: id as string, state: "taken" });
    pending.done(read);
  }
}

/** The page's answer as devcorner sends it, else null. */
export function pageAnswer(value: unknown): PageAnswer | null {
  if (value === null || typeof value !== "object") return null;
  const raw = value as {
    allow?: unknown;
    answers?: unknown;
    choice?: { id?: unknown; rule?: unknown } | null;
  };
  if (typeof raw.allow === "boolean") {
    const { id, rule } = raw.choice ?? {};
    return raw.allow && typeof id === "string" && typeof rule === "string"
      ? { allow: true, choice: { id, rule } }
      : { allow: raw.allow };
  }
  if (
    Array.isArray(raw.answers) &&
    raw.answers.every(
      (one) => Array.isArray(one) && one.every((o) => typeof o === "string"),
    )
  )
    return { answers: raw.answers as string[][] };
  return null;
}

// ---- What a window chat's person allows for longer ----
//
// A permission ask is devcorner's to decide first: its person may have said
// that kind of ask may not ask (`arrives`), and then no one is asked and its
// line on the page says so. One that asks offers the lasting Allow the
// window's own dialog offers (`lastingOf`), under an id of this window's own
// (`offerOf`): the page names that id back, and the rule Claude Code is given
// is the one held here under it, so nothing devcorner sends can widen it.
//
// A rule pressed so is held here by devcorner's id of it (`ChatRules`), and in
// the plugin's store before Claude Code is given it, until this window
// said what came of it: kept, once Claude Code's own list of rules has it, or
// lost, when it does not within `RULE_SEEN_MS`; and from then on until the list
// has it no more, which it says as gone. A copy that loads again, or a window
// that is restarted, reads those it held and says how each stands
// (`rulesAgain`), so a rule kept as the window stopped is not left on no list.
// One devcorner lists nowhere, as one taken back while its answer was on its
// way, is taken out of Claude Code's settings again (`letGo`), since no page
// can take it back.
//
// Each is its chat's own. A window that goes to a conversation with another
// chat (`Stay`) gives Claude Code none pressed in the one it left, and says
// nothing of them, whose rules in force are another conversation's by then,
// until it shows that chat again; a chat that goes along to the next
// conversation takes its rules with it. That chat may never show again, so
// once a press left so had its time, devcorner is asked whether it has a row:
// one taken back as its answer was on its way has none, and is let go of too.

/** A rule its person always allowed from the page, as this window holds it: Claude Code's own rules it keeps, the project's main folder it keeps them in, and whether devcorner was told since its last press that Claude Code has it. */
interface HeldRule {
  rules: string[];
  place: string;
  kept: boolean;
}

/** What this window holds of the rules pressed in one chat, each by devcorner's id of it. */
interface ChatRules {
  /** The chat. */
  thread: string;
  /** The conversation that showed it last, under which the store keeps `held` and `lost`; null until one did. */
  conversation: string | null;
  held: Map<string, HeldRule>;
  /** Those this copy said Claude Code has since it showed the chat: devcorner counts who uses a rule by the copy that said so, so a copy that loads again says it anew. */
  said: Set<string>;
  /** Those not seen in Claude Code's list by the time they had to be (`RULE_SEEN_MS`). */
  unseen: Set<string>;
  /** Counts the presses of each rule still within that time, so an ask answered after another of the same rule gives it the whole of its own. */
  presses: Map<string, number>;
  /** Those devcorner is to be told were not kept, with nothing held here of them. */
  lost: Set<string>;
  /** What the store kept of them, on its way into the rest (`takeRules`); null until it is asked for. */
  taken: Promise<void> | null;
}

/** The rules of each chat this window showed, by the chat. */
const chatRules = new Map<string, ChatRules>();
/** `ChatRules` of the chat `m` mirrors, begun with none. */
function rulesOf(m: Mirror): ChatRules {
  let rules = chatRules.get(m.thread);
  if (rules === undefined) {
    rules = {
      thread: m.thread,
      conversation: m.conversation,
      held: new Map(),
      said: new Set(),
      unseen: new Set(),
      presses: new Map(),
      lost: new Set(),
      taken: null,
    };
    chatRules.set(m.thread, rules);
  }
  return rules;
}
/** The word to devcorner under way, and whether something moved since it began. */
let rulesSaying: Promise<void> | null = null;
let rulesMoved = false;
/** How long before a word that did not reach devcorner is said again. */
const RULES_AGAIN_MS = 15_000;
/** How many times a rule devcorner lists nowhere is taken out of a file another save keeps bringing it back to. */
const LET_GO_TRIES = 5;

const heldRulesKey = (conversation: string, thread: string) =>
  `heldRules:${conversation}:${thread}`;

/** The file or folder a call of one of Claude Code's own tools names (`named`), where that is, and the project's folder: what an ask of it says, and its kind. */
interface AskedFile {
  named: string;
  /** Null where the window's folders could not be read, or the name is none of a place. */
  place: Placed | null;
  root: Placed;
}

/**
 * Where a call's window is (`at`: `cwd`, where Claude Code said it of the
 * call; null where that was not read) and the project's folder, the one the
 * window started in, wherever a command's `cd` took it since.
 */
async function askedFrom(
  $: Engine,
  cwd: string | undefined,
): Promise<{ at: Placed | null; root: Placed }> {
  const [at, project] = await Promise.all([
    cwd ?? $.session.cwd().catch(() => null),
    $.session.root().catch(() => null),
  ]);
  const placed = async (said: string): Promise<Placed> => ({
    said,
    real: await leadsTo($, said),
  });
  return project === null
    ? { at: null, root: { said: "", real: null } }
    : {
        at: at === null ? null : await placed(at),
        root: await placed(project),
      };
}

/** `AskedFile` of a call made `from` a folder (`askedFrom`), read from the disk; null for one that names none. */
async function askedFile(
  $: Engine,
  tool: string,
  input: unknown,
  { at, root }: Awaited<ReturnType<typeof askedFrom>>,
): Promise<AskedFile | null> {
  const named = fileOf(tool, input);
  if (named === null) return null;
  // Claude Code expands a `~` to the home folder, so it is no name in this one.
  if (at === null || named.startsWith("~")) return { named, place: null, root };
  const said = /^(?:[A-Za-z]:)?[\\/]/.test(named)
    ? named
    : `${at.said}/${named}`;
  // Whether Claude Code takes a `..` by the path's text or as the disk does
  // is not told, and the two differ after a link: it asks.
  const real = CLIMBS.test(said) ? null : await leadsTo($, said);
  return { named, place: { said, real }, root };
}

/** Which kind an ordinary ask is (`askKindOf`), where the place of the file it is of says it (`file`); null for one that always asks. */
async function askKind(
  $: Engine,
  ask: {
    tool: string;
    tool_input: unknown;
    permission_mode?: string;
    server: ToolServer | undefined;
  },
  file: AskedFile | null,
): Promise<AskKind | null> {
  const kind = askKindOf({
    tool: ask.tool,
    input: ask.tool_input,
    mode: ask.permission_mode,
    server: ask.server,
  });
  if (kind === null || typeof kind === "string") return kind;
  if (file === null || file.place === null || file.root.real === null)
    return null;
  return filesKind([file.place], file.root.real, await homesHere($));
}

/** A whole path with a `..` in it: what is before the last one, and what is after it. */
const CLIMBS = /^(.*)[\\/]\.\.(?:[\\/]+(.*))?$/s;

/** Where `path` leads on the disk, through every link, a `..` after one from where the link leads: for one not there yet, where the nearest folder of it that is there leads, and the rest of it. Null where that cannot be told. */
async function leadsTo($: Engine, path: string): Promise<string | null> {
  const climbs = CLIMBS.exec(path);
  if (climbs !== null) {
    const before = await leadsTo($, climbs[1] || "/");
    return before === null
      ? null
      : leadsTo(
          $,
          `${before.replace(/[\\/]+[^\\/]*$/, "")}/${climbs[2] ?? ""}`,
        );
  }
  let there = path.replace(/[\\/]+$/, "") || "/";
  let rest = "";
  for (;;) {
    const missing = await $.fs
      .stat(there, { resolve: true })
      .then((stat) => stat.realPath ?? null)
      .catch((error: unknown) => (isMissing(error) ? undefined : null));
    if (missing !== undefined)
      return missing === null
        ? null
        : `${missing.replace(/[\\/]+$/, "")}${rest}`;
    const cut = Math.max(there.lastIndexOf("/"), there.lastIndexOf("\\"));
    if (cut <= 0) return null;
    rest = `/${there.slice(cut + 1)}${rest}`;
    there = there.slice(0, cut);
  }
}

/** Where the agent tools, git and devcorner keep their own settings on this machine (`ownHomes`), and where each leads. */
async function homesHere($: Engine): Promise<OwnHome[]> {
  const [
    HOME,
    USERPROFILE,
    claude,
    codex,
    openCode,
    config,
    data,
    cache,
    state,
  ] = await Promise.all([
    $.env.get("HOME"),
    $.env.get("USERPROFILE"),
    $.env.get("CLAUDE_CONFIG_DIR"),
    $.env.get("CODEX_HOME"),
    $.env.get("OPENCODE_CONFIG_DIR"),
    $.env.get("XDG_CONFIG_HOME"),
    $.env.get("XDG_DATA_HOME"),
    $.env.get("XDG_CACHE_HOME"),
    $.env.get("XDG_STATE_HOME"),
  ]);
  const homes = ownHomes({
    HOME,
    USERPROFILE,
    CLAUDE_CONFIG_DIR: claude,
    CODEX_HOME: codex,
    OPENCODE_CONFIG_DIR: openCode,
    XDG_CONFIG_HOME: config,
    XDG_DATA_HOME: data,
    XDG_CACHE_HOME: cache,
    XDG_STATE_HOME: state,
  });
  const leads = await Promise.all(
    homes.map(async ({ path, projects }) => {
      const lead = await leadsTo($, path);
      return lead === null ? [] : [{ path: lead, projects }];
    }),
  );
  return [...homes, ...leads.flat()];
}

/**
 * What devcorner says of an ask of kind `kind` as it arrives (`ChatAsk`), in
 * the chat this window mirrors: within `ASK_ARRIVES_MS`, past which, or with no
 * answer, it asks as any and offers no lasting Allow.
 */
async function arrives($: Engine, kind: AskKind | null): Promise<Arrived> {
  const m = mirror;
  if (m === null) return ASKS;
  const late = Promise.withResolvers<Arrived>();
  const timer = $.clock.after(ASK_ARRIVES_MS, () => late.resolve(ASKS));
  try {
    return await Promise.race([
      late.promise,
      postOfChat($, m, chatAskEvent(m.thread, GENERATION, kind)).then(
        (answer) => arrivedOf(answer),
        () => ASKS,
      ),
    ]);
  } finally {
    timer.cancel();
  }
}

/** Posts an event of the chat `m` mirrors, as the conversation that shows it: devcorner's answer, thrown for none, or for one that refuses it (its status `status`). */
async function postOfChat(
  $: Engine,
  m: Mirror,
  event: Record<string, unknown>,
): Promise<unknown> {
  const held = await tokenOf($);
  if (!held) throw new Error("this machine is not signed in");
  const res = await postEvent($, held.token, event, m.conversation);
  if (res.status !== 200)
    throw Object.assign(new Error(`status ${res.status}`), {
      status: res.status,
    });
  return JSON.parse(res.text) as unknown;
}

/**
 * The lasting Allow the page is offered with an ask, under an id no other of
 * this window's ever had, so an answer on its way never meets another rule.
 * None where Claude Code does not say its rules, since whether it kept one
 * could then not be seen.
 */
async function offerOf(
  $: Engine,
  lasting: LastingAllow<unknown>,
): Promise<LastingChoice | null> {
  if ((await rulesNow($)) === null) return null;
  const place = await projectFolder($);
  if (place === null) return null;
  return {
    id: randomKey(),
    covers: lasting.covers,
    lasts: "project",
    place,
    rules: lasting.rules,
  };
}

/** The folder Claude Code keeps this window's project rules in, by where the window started, which no command's `cd` moves (`projectFolders`); null where that cannot be told. */
const projectFolder = ($: Engine): Promise<string | null> =>
  $.session
    .root()
    .then((root) => projectFolders(root, (path) => lookAt($, path)))
    .then(
      (folders) => folders.keeps,
      () => null,
    );

/** What stands at `path` (`Look`, ./allowed-rules.ts). */
async function lookAt($: Engine, path: string): Promise<string | true | null> {
  try {
    const stat = await $.fs.stat(path, { resolve: true });
    return stat.kind === "dir" ? true : String(await $.fs.read(path));
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

/** Whether an error of `$.fs` says there is nothing at the path. */
const isMissing = (error: unknown): boolean =>
  / failed: ENOENT$/.test(errorText(error));

/** The rules Claude Code has in force that allow, each with its source; null where it does not say them. */
async function rulesNow(
  $: Engine,
): Promise<{ rule: string; source: string }[] | null> {
  const now = await $.state
    .get({ plugin: "engine", key: "rules" })
    .then(engineValue, () => undefined);
  return now?.rules.filter((one) => one.behavior === "allow") ?? null;
}

/** A press as `holdRule` held it: what it holds of its rule, and what held that before it, if anything did. */
interface HeldPress {
  one: HeldRule;
  before: HeldRule | undefined;
}

/** Holds a rule pressed in the chat `m` mirrors that Claude Code is about to be given, in the plugin's store first, and gives it `RULE_SEEN_MS` to be seen. What it holds, for `dropRule`. */
async function holdRule(
  $: Engine,
  m: Mirror,
  id: string,
  { rules, place }: LastingChoice,
): Promise<HeldPress> {
  const of = rulesOf(m);
  // One the store holds is held: this copy may not have read it yet.
  await takeRules($, of).catch(() => undefined);
  const before = of.held.get(id);
  const one = { rules, place, kept: false };
  of.held.set(id, one);
  of.said.delete(id);
  // Counted before the write, so an earlier press said lost meanwhile lets
  // go of nothing of this one (`sayRulesOnce`).
  of.presses.set(id, (of.presses.get(id) ?? 0) + 1);
  await keepRules($, of);
  awaitRule($, of, id);
  return { one, before };
}

/** Gives a held rule its time to be seen, counted from its newest press. */
function awaitRule($: Engine, of: ChatRules, id: string): void {
  of.unseen.delete(id);
  const press = (of.presses.get(id) ?? 0) + 1;
  of.presses.set(id, press);
  $.clock.after(RULE_SEEN_MS, () => {
    if (of.presses.get(id) !== press) return;
    of.presses.delete(id);
    if (!of.held.has(id) || of.said.has(id)) return;
    of.unseen.add(id);
    void sayRules($);
  });
}

/** Says a rule pressed in the chat `m` mirrors was not kept, with nothing held of it, once the chat shows here. */
async function loseRule($: Engine, m: Mirror, id: string): Promise<void> {
  const of = rulesOf(m);
  // One the store holds is held: this copy may not have read it yet.
  await takeRules($, of).catch(() => undefined);
  if (of.held.has(id)) return;
  of.lost.add(id);
  void keepRules($, of);
  void sayRules($);
}

/**
 * Lets go of a press held (`holdRule`) that Claude Code was not given after
 * all, as the window left the chat `m` mirrored: what this press holds alone.
 * A rule held `before` it stays held, since Claude Code may have it from that
 * press, and so does one a later press holds by now, whose answer may have
 * been given first.
 */
function dropRule(
  $: Engine,
  m: Mirror,
  id: string,
  { one, before }: HeldPress,
): void {
  const of = rulesOf(m);
  if (of.held.get(id) === one) {
    of.held.delete(id);
    if (before !== undefined) {
      before.kept ||= one.kept;
      of.held.set(id, before);
    }
  }
  if (of.held.has(id)) void keepRules($, of);
  else void loseRule($, m, id);
}

/**
 * Says of each press of a lasting Allow among the page's `answers` to the chat
 * `m` mirrors that its rule was not kept, where its ask waits here no more:
 * the window left the chat, or was answered itself, as the press came.
 */
function losePresses($: Engine, m: Mirror, answers: unknown[]): void {
  for (const raw of answers) {
    const { id, answer } = (raw ?? {}) as { id?: unknown; answer?: unknown };
    const pending =
      mirror === m && typeof id === "string" ? asks.get(id) : undefined;
    if (pending !== undefined && !byWindowAlone(pending.ask)) continue;
    const read = pageAnswer(answer);
    if (read !== null && "allow" in read && read.choice !== undefined)
      void loseRule($, m, read.choice.rule);
  }
}

/** What the plugin's store keeps of a chat's rules (`ChatRules`), by the conversation that shows it. */
interface StoredRules {
  held: Record<string, HeldRule>;
  lost: string[];
}

/** The conversation a chat's rules are kept under in the store. */
const rulesUnder = async ($: Engine, of: ChatRules): Promise<string> =>
  of.conversation ?? (await $.session.id());

/**
 * Takes what the plugin's store keeps of a chat's rules into `of`, once; what
 * this copy holds already is newer. It comes before anything is written there
 * (`keepRules`): a copy a reload loads may hear of a press in a chat it does
 * not show yet, by a post the copy before it left (`takeOwed`), and would
 * write that press over the rules it does not know of. Thrown where the store
 * could not be read, which the next call asks again.
 */
function takeRules($: Engine, of: ChatRules): Promise<void> {
  const taken = (of.taken ??= rulesUnder($, of)
    .then((id) => $.store.get(heldRulesKey(id, of.thread)))
    .then((found) => {
      const kept = found as StoredRules | null | undefined;
      for (const [id, one] of Object.entries(kept?.held ?? {}))
        if (!of.held.has(id)) of.held.set(id, one);
      for (const id of kept?.lost ?? []) of.lost.add(id);
    })
    .catch((error: unknown) => {
      if (of.taken === taken) of.taken = null;
      throw error;
    }));
  return taken;
}

/** Keeps the rules held of a chat, and those to be said lost, in the plugin's store, where a copy that loads next finds them. Whether it did. */
async function keepRules($: Engine, of: ChatRules): Promise<boolean> {
  try {
    await takeRules($, of);
    const key = heldRulesKey(await rulesUnder($, of), of.thread);
    const kept: StoredRules = {
      held: Object.fromEntries(of.held),
      lost: [...of.lost],
    };
    await (of.held.size + of.lost.size === 0
      ? $.store.delete(key)
      : $.store.set(key, kept));
    return true;
  } catch (error) {
    $.ui.log(`the rules always allowed were not kept: ${errorText(error)}`, {
      to: "debug",
    });
    return false;
  }
}

/**
 * As this window takes up the chat `m` mirrors: the rules it held there
 * before it went to another, was restarted or had its plugin loaded again,
 * each said as it stands. Those of a chat that went along from the
 * conversation before are kept under this one from here on.
 */
async function rulesAgain($: Engine, m: Mirror): Promise<void> {
  const conversation = m.conversation ?? (await $.session.id());
  const of = rulesOf(m);
  const before = of.conversation;
  const goesAlong = before !== null && before !== conversation;
  if (goesAlong) await takeRules($, of).catch(() => undefined);
  if (mirror !== m) return;
  // Read again: another window may have shown the chat meanwhile.
  of.conversation = conversation;
  of.taken = null;
  await takeRules($, of).catch(() => undefined);
  if (mirror !== m) return;
  for (const id of of.held.keys()) {
    of.said.delete(id);
    // Claude Code may still be reading the settings of the conversation it
    // goes to, or of the one this copy loads in.
    awaitRule($, of, id);
  }
  void sayRules($);
  if (!goesAlong || !(await keepRules($, of))) return;
  await $.store.delete(heldRulesKey(before, m.thread)).catch(() => undefined);
}

/**
 * Tells devcorner how the rules pressed in the chat this window mirrors stand
 * by Claude Code's own list (`ChatRules`), one word at a time, and lets go of
 * those it lists nowhere. A word that did not reach it is said again.
 */
function sayRules($: Engine): Promise<void> {
  rulesMoved = true;
  rulesSaying ??= (async () => {
    try {
      while (rulesMoved) {
        rulesMoved = false;
        if (await sayRulesOnce($)) continue;
        $.clock.after(RULES_AGAIN_MS, () => void sayRules($));
      }
    } finally {
      rulesSaying = null;
    }
  })();
  return rulesSaying;
}

/** How the rules a window named stand: those it says are kept that devcorner lists nowhere, and the others it holds that have no row there. */
interface RulesStand {
  unlisted: string[];
  over: string[];
}

/** Tells devcorner how rules stand, as the chat `m` mirrors, and asks of `others`. Thrown where it did not hear it. */
async function standOf(
  $: Engine,
  m: Mirror,
  said: Record<"kept" | "lost" | "gone" | "others", string[]>,
): Promise<RulesStand> {
  const answer = await postOfChat(
    $,
    m,
    chatRulesEvent(m.thread, GENERATION, said),
  );
  const { unlisted, over } = (answer ?? {}) as Record<string, unknown>;
  return {
    unlisted: Array.isArray(unlisted) ? unlisted : [],
    over: Array.isArray(over) ? over : [],
  };
}

/** A rule this window holds, with devcorner's id of it and what is held of its chat. */
interface HeldAt {
  id: string;
  one: HeldRule;
  chat: ChatRules;
}

/** Every rule the chats of this window hold. */
const everyHeld = (): HeldAt[] =>
  [...chatRules.values()].flatMap((chat) =>
    [...chat.held].map(([id, one]) => ({ id, one, chat })),
  );

/** Whether two rules held keep one of Claude Code's own alike, in the same project. */
const alike = (one: HeldRule, other: HeldRule): boolean =>
  other.place === one.place &&
  other.rules.some((rule) => one.rules.includes(rule));

/** Whether devcorner was told, or there was nothing to tell. */
async function sayRulesOnce($: Engine): Promise<boolean> {
  const m = mirror;
  const of = m === null ? undefined : chatRules.get(m.thread);
  if (m === null || of === undefined) return true;
  if (everyHeld().length + of.lost.size === 0) return true;
  const [now, root] = await Promise.all([
    rulesNow($),
    $.session.root().catch(() => null),
  ]);
  // The window left the chat meanwhile: what was read may be of the
  // conversation it went to. Said once it shows the chat again (`rulesAgain`).
  if (mirror !== m) return true;
  const has = (one: HeldRule) =>
    now !== null &&
    one.rules.every((rule) =>
      now.some((held) => held.rule === rule && held.source === KEPT_SOURCE),
    );
  // One pressed again since, or told of again as this copy loaded, is held.
  const lost = [...of.lost].filter((id) => !of.held.has(id));
  const said = { kept: [], lost, gone: [] } as Record<
    "kept" | "lost" | "gone",
    string[]
  >;
  for (const [id, one] of of.held) {
    if (has(one)) {
      if (!of.said.has(id)) said.kept.push(id);
    } else if (now !== null && (of.said.has(id) || of.unseen.has(id)))
      said[one.kept ? "gone" : "lost"].push(id);
  }
  const words = new Set(Object.values(said).flat());
  // The presses chats left hold that Claude Code had its time to take, with
  // nothing said of them. Any write of its is done by then, so one let go of
  // stays out.
  const left = everyHeld().filter(
    ({ id, one, chat }) => chat !== of && !one.kept && chat.unseen.has(id),
  );
  if (words.size + left.length === 0) return true;
  // Those the answer may have it let go of, and what else keeps one of theirs,
  // which is asked of in the same word: one with no row keeps no other in the
  // settings. A press still on its way does.
  const mayGo = [
    ...left.map(({ one }) => one),
    ...said.kept.flatMap((id) => {
      const one = of.held.get(id);
      return one === undefined || one.kept ? [] : [one];
    }),
  ];
  const others = everyHeld().filter(
    ({ id, one, chat }) =>
      !(chat === of && words.has(id)) &&
      (one.kept || !chat.presses.has(id)) &&
      mayGo.some((other) => alike(other, one)),
  );
  let stand: RulesStand;
  try {
    stand = await standOf($, m, {
      ...said,
      others: [...new Set(others.map(({ id }) => id))],
    });
  } catch (error) {
    $.ui.log(`the rules always allowed were not said: ${errorText(error)}`, {
      to: "debug",
    });
    // Refused, as from a window that lost the chat, it would be again.
    const { status } = error as { status?: number };
    return status !== undefined && status >= 400 && status < 500;
  }
  const none = new Set(stand.unlisted);
  const over = new Set(stand.over);
  const letting: { one: HeldRule; root: string | null }[] = [];
  const moved = new Set([of]);
  for (const { id, one, chat } of left) {
    // Its chat shows again since, and says how it stands itself.
    if (chat.held.get(id) !== one || !chat.unseen.has(id)) continue;
    // Asked of alone this once: one with a row leaves the settings by its
    // laptop's service, as any taken back does.
    chat.unseen.delete(id);
    if (!over.has(id)) continue;
    chat.held.delete(id);
    letting.push({ one, root: null });
    moved.add(chat);
  }
  for (const id of said.kept) {
    const one = of.held.get(id);
    if (one === undefined) continue;
    if (none.has(id)) {
      of.held.delete(id);
      // One said kept before was on the list, and left it once it was out of
      // the settings: there again, it was allowed anew elsewhere.
      if (!one.kept) letting.push({ one, root });
      continue;
    }
    one.kept = true;
    of.said.add(id);
  }
  for (const id of [...said.lost, ...said.gone]) {
    of.lost.delete(id);
    of.unseen.delete(id);
    of.said.delete(id);
    // Pressed again meanwhile, it waits to be seen anew.
    if (!of.presses.has(id)) of.held.delete(id);
  }
  for (const { one, root } of letting) {
    // Those another press holds, in another chat or this one, are that
    // press's, unless it has no row.
    const theirs = new Set(
      everyHeld().flatMap(({ id, one: other }) =>
        alike(one, other) && !over.has(id) ? other.rules : [],
      ),
    );
    const rules = one.rules.filter((rule) => !theirs.has(rule));
    if (rules.length > 0) await letGo($, { ...one, rules }, root);
  }
  for (const chat of moved) await keepRules($, chat);
  return true;
}

/**
 * Takes a rule devcorner lists nowhere out of the settings Claude Code may
 * have kept it in, those of every folder it reads a rule of the project from:
 * by where the window started in the rule's own conversation (`root`), since
 * the one it runs by now may be of another project; null where that is not
 * known any more, and the project's own folder, which Claude Code writes it to,
 * is looked in alone.
 */
async function letGo(
  $: Engine,
  one: HeldRule,
  root: string | null,
): Promise<void> {
  const from = [one.place, root ?? one.place];
  const folders = await Promise.all(
    from.map((folder) =>
      projectFolders(folder, (path) => lookAt($, path)).then(
        ({ reads }) => reads,
        () => [folder],
      ),
    ),
  );
  for (const folder of new Set(folders.flat()))
    await letGoIn($, `${folder}/.claude/settings.local.json`, one.rules);
}

/** Takes `rules` out of the settings `file`, every other byte left as it was, until they stay out of it; one that is not there holds none. */
async function letGoIn(
  $: Engine,
  file: string,
  rules: string[],
): Promise<void> {
  let failed: unknown;
  for (let tries = 0; tries < LET_GO_TRIES; tries++) {
    failed = undefined;
    try {
      if (tries > 0) await $.clock.sleep(ASK_LOOK_MS);
      const stat = await $.fs.stat(file, { resolve: true });
      const at = stat.realPath ?? file;
      const text = String(await $.fs.read(at));
      const next = withoutAllowed(text, rules);
      if (next === null) throw new Error("it is not in a form this edits");
      // A save of Claude Code's own under way may bring it back.
      if (next === text) {
        if (tries > 0) return;
      } else
        // `version` is absent only for a file that is not there, which stat threw on.
        await $.fs.write(at, next, { ifVersion: stat.version as number });
    } catch (error) {
      if (isMissing(error) && tries > 0) return;
      // One refused for a save made since it was read is read again.
      failed = error;
    }
  }
  if (failed !== undefined)
    $.ui.log(
      `devcorner took back a rule you allowed from its page, and it could not be removed from ${file}: ${errorText(failed)}. Remove it there: ${rules.join(", ")}`,
    );
}

// ---- What holds a window chat's turn ----
//
// The page's words wait while the window's turn runs, and a turn runs on
// while a tool call of its main loop does: a dev server or a build run in
// the foreground, up to its timeout, or a dialog only the window answers (a
// plan's approval, a question the page cannot show). Such a call, once it
// held the turn `HOLD_AFTER_MS`, or a dialog at once, is told to the page as
// a hold (`data-hold`), so the page says what its words wait for. A
// foreground Bash command may be moved to the background from the page: the
// post's answer names it (`background`), and the plugin aborts the turn,
// which moves a running Bash command to the background rather than stopping
// it (`backgroundedByTurnAbort`). Unlike a stop, the words that waited are
// kept and typed in once the turn ended, after a note that says the command
// runs on (`backgroundNote`); with none waiting, the note alone goes, so the
// model carries on as it does after Ctrl+B.
//
// A dialog is kept from `classic.PreToolUse`, which fires before it opens and
// wraps nothing, until it is answered (`callRuns`); a command from
// `tool.run`, which fires once its permission is given, so the time it waits
// for that is never told as running. Both end at `classic.PostToolUse`, the
// main loop's next step or its turn's end at the latest.

/** How long a tool call of the main loop runs before the page is told it holds the turn: past most calls, so the page does not flicker. */
export const HOLD_AFTER_MS = 10_000;

/** One hold of the mirrored turn: its call's id, the turn, what it is, whether the page was told, and its timer until then. */
interface HeldCall {
  id: string;
  turn: string;
  hold: Hold;
  told: boolean;
  timer: Timer | null;
}

/** The main loop's tool calls under way in the mirrored turn, by their ids, each a hold once told. */
const holds = new Map<string, HeldCall>();
/** The ids of the tool calls the mirrored main loop's last step made, as its stream names them: `classic.PreToolUse` names no agent. */
const mainCalls = new Set<string>();
/** The turn the page asked to move a held command of to the background, which this window aborted; null otherwise. */
let backgroundedFromPage: string | null = null;
/** The labels of the commands the page moved to the background, the ids of their background tasks once their results named them, until the note after them is typed. */
let movedFromPage: { labels: string[]; tasks: string[] } | null = null;
/** Set while the note `backgroundNote` submitted alone waits for its turn to begin, which is then kept as the harness's line `BACKGROUND_LINE`. */
let carryingOn = false;
/** Set while devcorner's request is held for the holds the page may move to the background (`tellHold`). */
let holdingForPage = false;

/** The line a turn begun by the note alone (`backgroundNote`) is kept as on the page. */
export const BACKGROUND_LINE =
  "Moved to the background from the page; Claude Code goes on";

/**
 * What one tool call of the main loop holds, from what `classic.PreToolUse`
 * gives: a dialog only the window answers, a command (a foreground Bash call
 * may go to the background), or nothing, for one that never holds the turn
 * (a Bash call already in the background, a question the page shows) or the
 * page lists apart (a subagent).
 */
export function holdOf(tool: string, input: unknown): Hold | null {
  const args =
    input !== null && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  // A plan the page shows waits on the page's card (`planOf`), as a
  // question it shows does.
  if (tool === "ExitPlanMode")
    return planOf(args) === null
      ? {
          kind: "dialog",
          tool,
          label: "Its plan waits for approval in the window",
          background: false,
        }
      : null;
  if (tool === "AskUserQuestion")
    return askQuestions(args.questions) === null
      ? {
          kind: "dialog",
          tool,
          label: "A question the page cannot answer waits in the window",
          background: false,
        }
      : null;
  if (tool === "Bash" && args.run_in_background === true) return null;
  // A subagent is the page's line from its start (`agentOf`), in the
  // foreground or the background, so it is shown once, never as a hold too.
  if (tool === "Agent") return null;
  return {
    kind: "command",
    tool: shortToolName(tool),
    label: argsLabel(args),
    background: tool === "Bash",
  };
}

/**
 * The words that tell the model what the page did: its foreground commands
 * (`labels`) moved to the background, which run on as the background tasks
 * named (`tasks`), or, with no task named, that its turn was ended for that
 * and the command may have stopped; then to carry on, with the person's
 * words after it when `words`.
 */
export function backgroundNote(
  moved: { labels: string[]; tasks: string[] },
  words: boolean,
): string {
  const what = movedWhat(moved.labels);
  const why = words ? ", so their words below could reach you" : "";
  const then = words
    ? "Carry on from where you were, taking their words into account."
    : "Carry on from where you were.";
  if (moved.tasks.length > 0)
    return `[devcorner: your person moved ${what} to the background from devcorner's page${why}. It keeps running as background task ${moved.tasks.join(", ")}. ${then}]`;
  return `[devcorner: your person ended your turn from devcorner's page to move ${what} to the background${why}; it may not have started, or may have stopped, so check whether it runs before you rely on it. ${then}]`;
}

/** The commands moved to the background, by their labels in code: `pnpm dev`. */
function movedWhat(labels: readonly string[]): string {
  const named = labels
    .filter((label) => label !== "")
    .map((label) => `\`${label}\``)
    .join(", ");
  return named === "" ? "a foreground command" : named;
}

/** The reply of a turn ended to move its commands to the background from the page: what it had said, then a line of what moved. */
export function withMovedLine(
  answer: string,
  labels: readonly string[],
): string {
  const line = `Moved ${movedWhat(labels)} to the background from the page.`;
  return answer.trim() === "" ? line : `${answer.trimEnd()}\n\n${line}`;
}

/** Says one state of a hold to the page with the turn's next post, at once. */
function sayHold($: Engine, data: HoldState): void {
  if (mirror === null || mirror.turn === null) return;
  mirror.parts.push({ type: "data-hold", data });
  void mirrorPost($, {});
}

/**
 * Keeps what tool call `id` of the main loop holds of the mirrored turn, and
 * tells the page once it held it `HOLD_AFTER_MS`, a dialog at once.
 */
function beginHold($: Engine, id: string, hold: Hold): void {
  const m = mirror;
  if (m === null || m.turn === null || holds.has(id)) return;
  const held: HeldCall = { id, turn: m.turn, hold, told: false, timer: null };
  holds.set(id, held);
  if (hold.kind === "dialog") tellHold($, held);
  else held.timer = $.clock.after(HOLD_AFTER_MS, () => tellHold($, held));
}

/**
 * Tells the page of a hold still under way in its turn and, for one the page
 * may move to the background, holds devcorner's request while any such hold
 * lasts, one hold of the request for them all (`holdingForPage`), so the
 * page's ask comes at once (`holdWhile`).
 */
function tellHold($: Engine, held: HeldCall): void {
  held.timer = null;
  if (holds.get(held.id) !== held || mirror?.turn !== held.turn) return;
  held.told = true;
  sayHold($, { id: held.id, state: "held", hold: held.hold });
  if (!held.hold.background || holdingForPage) return;
  holdingForPage = true;
  void holdWhile($, () =>
    [...holds.values()].some(
      (one) => one.told && one.hold.background && one.turn === mirror?.turn,
    ),
  ).finally(() => {
    holdingForPage = false;
  });
}

/** Ends one hold: its timer stops, and the page, if told, is told it is over. */
function endHold($: Engine, id: string): void {
  const held = holds.get(id);
  if (held === undefined) return;
  holds.delete(id);
  held.timer?.cancel();
  if (held.told) sayHold($, { id, state: "over" });
}

/**
 * Ends every hold, and forgets the main loop's calls: it went on to its next
 * step, or its turn ended. A call whose result has not come by then keeps no
 * output to fill: nothing after the end posts it.
 */
function endHolds($: Engine): void {
  for (const id of [...holds.keys()]) endHold($, id);
  mainCalls.clear();
  callOutputs.clear();
}

/**
 * Moves the held commands of the mirrored turn to the background as the
 * page asked, by the hold's id: only a foreground Bash command still held in
 * the turn under way, once, and never a turn the page stopped. Aborting the
 * turn moves a running Bash command to the background; the turn's end then
 * keeps the page's words and types them in after the note.
 */
async function backgroundFromPage(
  $: Engine,
  turnId: string,
  id: string,
): Promise<void> {
  const held = holds.get(id);
  if (
    held === undefined ||
    !held.hold.background ||
    held.turn !== turnId ||
    mirror?.turn !== turnId ||
    stoppedFromPage === turnId ||
    backgroundedFromPage === turnId
  )
    return;
  backgroundedFromPage = turnId;
  movedFromPage = {
    labels: [...holds.values()]
      .filter((one) => one.turn === turnId && one.hold.background)
      .map((one) => one.hold.label),
    tasks: [],
  };
  await $.turn.abort({ turnId }).catch(() => {
    // A turn that ended meanwhile was not aborted: nothing moved.
    if (backgroundedFromPage === turnId) {
      backgroundedFromPage = null;
      movedFromPage = null;
    }
  });
}

/**
 * What a window chat's page lists while it runs, by its id, with one short
 * label: a command of the main loop's in the background, by its task's id,
 * or a subagent the main loop started, in the foreground or the background.
 */
export interface WindowRunning {
  id: string;
  label: string;
  kind: "command" | "subagent";
}

/**
 * What this window's main loop runs that its page lists, in the order each
 * began. Each Bash call whose result names its background task (started
 * there, or moved there by Ctrl+B or from the page), by that task's id. Each
 * subagent an Agent call of the main loop starts (`agentOf`), from the call's
 * `classic.PreToolUse`, by the call's id while the call runs (`agentCalls`):
 * one run in the foreground leaves at the call's result, or at its turn's
 * end; one launched in the background goes on by its agent's id
 * (`launchedOf`), which its task's notification names. A background task
 * leaves as its notification is queued, which waits for the turn's next step
 * while a dialog is open, or reaches the turn, at a call of the main loop
 * that says it ended (`endedBy`), or at a stop of the main loop that no longer counts it in
 * flight (`endedAtStop`). Every post of the window chat says them once they
 * changed (`saysOfWindow`).
 */
const runningWork = new Map<string, WindowRunning>();

/** The Agent calls of the main loop whose subagent `runningWork` holds by the call's id, until the call's result or its turn's end. */
const agentCalls = new Set<string>();

/**
 * Lets go of the subagents still listed by their call's id: the main loop
 * went on, or its turn ended, so each call came back or never will. One
 * launched in the background was moved to its agent's id at its result.
 */
function endAgentCalls(): void {
  for (const id of agentCalls) runningWork.delete(id);
  agentCalls.clear();
}

/** A subagent in the background as the Agent call that launched it: its label, the part of the turn that call is in (`Mirror.key`), and the call as that part's end keeps it. */
interface Launched {
  label: string;
  key: string | null;
  call: string;
  tool: MirrorTool | undefined;
}

/** The subagents the main loop launched in the background while the window mirrors a chat, by their agent's id. */
const launchedAgents = new Map<string, Launched>();
/** The reply of each of them that ended once its call's part was over, by its agent's id, until its notification comes (`drawReplies`). */
const lateReplies = new Map<string, string>();

/**
 * The reply of a subagent in the background, as its run ends: under its
 * Agent call while the part of the turn that made it goes on, as one in the
 * foreground gives it at the call's result (`toolOutput`); else kept for the
 * turn its notification comes in (`drawReplies`). One that ended saying
 * nothing, as one stopped, has none.
 */
function tellReply($: Engine, agent: string, answer: string): void {
  const m = mirror;
  const launched = launchedAgents.get(agent);
  const output = cutToolText(answer);
  if (m === null || launched === undefined || output === "") return;
  if (m.key === null || m.key !== launched.key) {
    lateReplies.set(agent, output);
    return;
  }
  if (launched.tool !== undefined) launched.tool.output = output;
  m.parts.push({
    type: "tool-output-available",
    toolCallId: launched.call,
    output,
    isError: false,
  });
  mirrorSoon($);
}

/**
 * Draws the reply of each background subagent of `agents` that ended after
 * its call's part was over, as its notification reaches the mirrored turn:
 * an Agent call of this turn, by the same label, with the reply it came back
 * with, since the call it answers is in a reply the page keeps already.
 */
function drawReplies($: Engine, agents: readonly string[]): void {
  const m = mirror;
  if (m === null || m.key === null) return;
  for (const agent of agents) {
    const output = lateReplies.get(agent);
    const launched = launchedAgents.get(agent);
    if (output === undefined || launched === undefined) continue;
    lateReplies.delete(agent);
    const toolCallId = `${launched.call}-reply`;
    keepCall(m, {
      type: "tool-input-available",
      toolCallId,
      toolName: "Agent",
      input: { label: launched.label },
    }).output = output;
    m.parts.push({
      type: "tool-output-available",
      toolCallId,
      output,
      isError: false,
    });
    mirrorSoon($);
  }
}

/**
 * Whether the devcorner service started this session for its chat `m`, from
 * devcorner's page: a session in the background with that service's forward,
 * which a window opened on the laptop never has.
 */
async function fromPage($: Engine, m: Mirror): Promise<boolean> {
  const forward = await $.env.get("DEVCORNER_FORWARD").catch(() => undefined);
  return m.background !== false && !!forward;
}

/** The turn the page's Stop, or the end of a chat started from the page, aborted, as whose end what the window left running ends too (`stopTurn`); null for none. */
let endsRunning: string | null = null;

/** How long the end of a stopped turn waits for Claude Code to stop what ran, at most. */
const END_RUNNING_MS = 5_000;

/** The background tasks the plugin stopped (`endRunning`), whose notification begins no turn. */
const stoppedTasks = new Set<string>();

/**
 * Stops the window's turn `turn` with what it and the turns before it left
 * running. Claude Code moves a command the turn runs in the foreground to
 * the background as the turn is aborted, and names its task before the turn
 * ends, so what runs is ended there (`turn.complete`), or at once for a turn
 * that runs no more.
 */
async function stopTurn($: Engine, turn: string): Promise<void> {
  endsRunning = turn;
  const aborted = await $.turn.abort({ turnId: turn }).then(
    () => true,
    () => false,
  );
  if (aborted || endsRunning !== turn) return;
  endsRunning = null;
  await endRunning($);
}

/**
 * Ends each background command and subagent the window's page lists
 * (`runningWork`), by Claude Code's own TaskStop, which the page's person
 * asked, so nothing of it is said beside the turn's end: Claude Code tells
 * the main loop of a subagent stopped so, in a turn of its own, which
 * `prompt.submit` drops (`stoppedTasks`). One it could not stop stays on the
 * page's list, and the debug log says why.
 */
async function endRunning($: Engine): Promise<void> {
  const running = [...runningWork.keys()].filter((id) => !agentCalls.has(id));
  if (running.length === 0) return;
  let late: Timer | undefined;
  const given = new Promise<void>((done) => {
    late = $.clock.after(END_RUNNING_MS, done);
  });
  const stopped = Promise.all(
    running.map(async (id) => {
      stoppedTasks.add(id);
      const ran = await $.tool
        .call({ tool: "TaskStop", task_id: id })
        .catch((error: unknown) => ({ deny: errorText(error) }));
      const why =
        ran.deny ??
        ("isError" in ran && ran.isError === true ? ran.text : undefined);
      if (why === undefined) {
        runningWork.delete(id);
        return;
      }
      stoppedTasks.delete(id);
      $.ui.log(`devcorner could not stop background task ${id}: ${why}`, {
        to: "debug",
      });
    }),
  );
  await Promise.race([stopped, given]);
  late?.cancel();
}

/** A line's label: its first line, with no paths, cut as `taskLine` cuts one. */
function runningLabel(named: string): string {
  return withoutPaths(named.split("\n")[0]!).trim().slice(0, MAX_LABEL);
}

/** What names a subagent in its line, as Claude Code's notification of its end does: its call's description, else its type. */
function agentLabel(input: unknown): string {
  const args = (input ?? {}) as {
    description?: unknown;
    subagent_type?: unknown;
  };
  return runningLabel(
    typeof args.description === "string" && args.description.trim() !== ""
      ? args.description
      : typeof args.subagent_type === "string"
        ? args.subagent_type
        : "",
  );
}

/**
 * The subagent an Agent call of the main loop starts, by the call's id, as
 * it is about to run: shown the same way whether it runs in the foreground
 * or the background, and whether or not it ever calls devcorner. Null for
 * any other call.
 */
export function agentOf(
  tool: unknown,
  id: string,
  input: unknown,
): WindowRunning | null {
  if (tool !== "Agent" || id === "") return null;
  return { id, label: agentLabel(input), kind: "subagent" };
}

/**
 * The subagent an Agent call's result says goes on in the background
 * (`async_launched`), by its agent's id, which its task's notification and
 * a stop's list of work in flight name; null for a call whose subagent ran
 * in the foreground and has ended, and for any other call.
 */
export function launchedOf(
  tool: unknown,
  input: unknown,
  response: unknown,
): WindowRunning | null {
  if (tool !== "Agent") return null;
  const result = response as { status?: unknown; agentId?: unknown } | null;
  if (
    result === null ||
    typeof result !== "object" ||
    result.status !== "async_launched" ||
    typeof result.agentId !== "string" ||
    result.agentId === ""
  )
    return null;
  return { id: result.agentId, label: agentLabel(input), kind: "subagent" };
}

/**
 * The background command a Bash call's result says it runs as, labelled as
 * Claude Code's own notification names it: by its description, else its
 * command's first line, with no paths, as `taskLine` cuts that one; null for
 * any other call or result.
 */
export function runningOf(
  tool: unknown,
  input: unknown,
  response: unknown,
): WindowRunning | null {
  if (tool !== "Bash") return null;
  const result = response as { backgroundTaskId?: unknown } | null;
  if (
    result === null ||
    typeof result !== "object" ||
    typeof result.backgroundTaskId !== "string" ||
    result.backgroundTaskId === ""
  )
    return null;
  const args = (input ?? {}) as { description?: unknown; command?: unknown };
  const named =
    typeof args.description === "string" && args.description.trim() !== ""
      ? args.description
      : typeof args.command === "string"
        ? args.command
        : "";
  return {
    id: result.backgroundTaskId,
    label: runningLabel(named),
    kind: "command",
  };
}

/** What a background task's status says once it runs no more, as `TaskOutput` and the notification give it. */
const TASK_ENDED = new Set(["completed", "failed", "killed"]);

/**
 * The background task a call of the main loop says runs no more, before
 * or without its notification: one `TaskStop` (`KillShell`, `KillBash`
 * before it) stopped, or one whose output `TaskOutput` (`BashOutput`) read
 * at its end; null for any other call or result.
 */
export function endedBy(
  tool: unknown,
  input: unknown,
  response: unknown,
): string | null {
  const args = (input ?? {}) as { task_id?: unknown; shell_id?: unknown };
  const asked =
    typeof args.task_id === "string" && args.task_id !== ""
      ? args.task_id
      : typeof args.shell_id === "string" && args.shell_id !== ""
        ? args.shell_id
        : null;
  if (tool === "TaskStop" || tool === "KillShell" || tool === "KillBash")
    return asked;
  if (tool !== "TaskOutput" && tool !== "BashOutput") return null;
  const result = (response ?? {}) as {
    task?: { status?: unknown };
    status?: unknown;
  };
  const status =
    typeof result.task === "object" && result.task !== null
      ? result.task.status
      : result.status;
  return typeof status === "string" && TASK_ENDED.has(status) ? asked : null;
}

/** The ids of the background tasks a prompt's notifications say ended, each `<task-id>` inside a `<task-notification>`. */
export function endedTasks(text: string): string[] {
  const ended: string[] = [];
  for (const block of text.matchAll(
    /<task-notification>([\s\S]*?)(?:<\/task-notification>|$)/g,
  )) {
    const id = tagWords(block[1]!, "task-id");
    if (id) ended.push(id);
  }
  return ended;
}

/**
 * The background tasks of `running` that a stop's own list of the work
 * still in flight (`background_tasks`) leaves out, or names as ended: each
 * ended, by any means.
 * A kill from Claude Code's tasks dialog sends no notification and no call
 * of the main loop's, so this is the first the window hears of it. None when
 * the stop carries no list (a Claude Code before it).
 */
export function endedAtStop(
  running: Iterable<string>,
  tasks: unknown,
): string[] {
  if (!Array.isArray(tasks)) return [];
  const live = new Set(
    tasks.flatMap((task: unknown) => {
      const one = task as { id?: unknown; status?: unknown } | null;
      return typeof one?.id === "string" && !TASK_ENDED.has(String(one.status))
        ? [one.id]
        : [];
    }),
  );
  return [...running].filter((id) => !live.has(id));
}

/**
 * Keeps what a call of the main loop's printed, so its page shows it as it
 * comes and its kept reply shows it once the turn ends: the part the page
 * draws under the call (`tool-output-available`), and the call's own output
 * in the reply its end carries (`MirrorTool.output`). A call that printed
 * nothing the page shows tells it only that it ended (`data-tool-end`). A
 * subagent's calls are not the chat's.
 */
function keepOutput(
  $: Engine,
  e: {
    tool_name?: unknown;
    tool_use_id?: unknown;
    tool_response?: unknown;
    error?: unknown;
    agent_id?: unknown;
  },
  failed: boolean,
): void {
  const m = mirrorNow();
  const id = typeof e.tool_use_id === "string" ? e.tool_use_id : "";
  if (m === null || e.agent_id !== undefined || !isMainCall($, id)) return;
  const name = typeof e.tool_name === "string" ? e.tool_name : "";
  // A failure with no words of why still says it failed.
  const output = failed
    ? cutToolText(typeof e.error === "string" ? e.error : "") ||
      "It failed and said nothing of why."
    : toolOutput(name, e.tool_response);
  mainCalls.delete(id);
  const tool = callOutputs.get(id);
  callOutputs.delete(id);
  if (output === null || output === "")
    m.parts.push({ type: "data-tool-end", data: { toolCallId: id } });
  else {
    if (tool !== undefined) tool.output = output;
    m.parts.push({
      type: "tool-output-available",
      toolCallId: id,
      output,
      isError: failed,
    });
  }
  mirrorSoon($);
}

/**
 * Tells the page that each call of the main loop's last step whose result
 * never came (one whose permission was denied) ended, as the main loop goes
 * on to its next step: Claude Code runs a step's calls to their end before
 * it. A turn's end needs none, as it ends every call on the page.
 */
function endLeftCalls($: Engine): void {
  const m = mirrorNow();
  if (m === null || mainCalls.size === 0) return;
  for (const id of mainCalls)
    m.parts.push({ type: "data-tool-end", data: { toolCallId: id } });
  mirrorSoon($);
}

/** Keeps the background task a command the page moved runs on as, as its result names it. */
function keepMoved(response: unknown): void {
  const result = response as {
    backgroundTaskId?: unknown;
    backgroundedByTurnAbort?: unknown;
  } | null;
  if (
    movedFromPage === null ||
    result === null ||
    typeof result !== "object" ||
    result.backgroundedByTurnAbort !== true ||
    typeof result.backgroundTaskId !== "string"
  )
    return;
  if (!movedFromPage.tasks.includes(result.backgroundTaskId))
    movedFromPage.tasks.push(result.backgroundTaskId);
}

// ---- What a running command prints ----
//
// Claude Code points a foreground Bash call's output at a file of the
// session's own, `<task id>.output` in a folder beside the session's
// scratchpad (`tasksFolder`), which grows as the command prints and goes
// once the call ends. No hook tells of it while the call runs, and nothing
// names the call a file is for, so a call of the mirrored main loop takes
// the one file new in that folder since it began, only while no other Bash
// call that could have made it runs (`shellCalls`), leaving the files of
// commands that run on in the background (`backgroundFiles`), and sends its
// end to the page once a second while it changes (`followOutput`), each
// part in place of the one before, until the call's result, which
// `keepOutput` sends whole. Where Claude Code lays its files out otherwise,
// nothing shows while a command runs, as before.

/** The Bash calls under way in any loop while the window mirrors a chat, each with the output file it took, null until it took one. */
const shellCalls = new Map<string, string | null>();
/** The output files of the Bash commands that run on in the background, as their results named their tasks, which no call takes. */
const backgroundFiles = new Set<string>();
/** This machine's user id, which names Claude Code's own temporary folder; asked once, and only where the session names no scratchpad. */
let userId: Promise<string | null> | null = null;

/**
 * The folder Claude Code keeps what the session's commands print in, from
 * what `$.session.info()` says: beside the session's scratchpad, else as
 * Claude Code lays it out under its temporary folder (`tmp`, its
 * `CLAUDE_CODE_TMPDIR`, else `/tmp`), `claude-<uid>/<project>/<session>/tasks`,
 * the project's folder and the session as the conversation's file names
 * them. Null where neither can be read, and on Windows.
 */
export function tasksFolder(
  info: {
    transcriptPath?: unknown;
    scratchpadDir?: unknown;
    platform?: unknown;
  },
  tmp: string | undefined,
  uid: string | null,
): string | null {
  if (info.platform === "windows") return null;
  if (typeof info.scratchpadDir === "string" && info.scratchpadDir !== "")
    return `${info.scratchpadDir.replace(/\/+$/, "").replace(/\/[^/]*$/, "")}/tasks`;
  const path =
    typeof info.transcriptPath === "string" ? info.transcriptPath : "";
  const [project, file] = path.split("/").slice(-2);
  if (uid === null || !project || !file?.endsWith(".jsonl")) return null;
  const root = (tmp || "/tmp").replace(/\/+$/, "");
  return `${root}/claude-${uid}/${project}/${file.slice(0, -".jsonl".length)}/tasks`;
}

/** The folder of this session's command output (`tasksFolder`), asking the machine's user id only where it is needed. */
async function tasksFolderOf($: Engine): Promise<string | null> {
  const info = await $.session.info();
  if (
    info.scratchpadDir === undefined &&
    info.platform !== "windows" &&
    typeof info.transcriptPath === "string" &&
    info.transcriptPath !== ""
  )
    userId ??= $.process.run(["id", "-u"]).then(
      (ran) => (/^\d+$/.test(ran.stdout.trim()) ? ran.stdout.trim() : null),
      () => null,
    );
  return tasksFolder(
    info,
    await $.env.get("CLAUDE_CODE_TMPDIR"),
    userId === null ? null : await userId,
  );
}

/**
 * The output files in `folder` now; none for a folder Claude Code has not
 * made yet, or that went. A link there is no command's output: Claude Code
 * names a running subagent's conversation so, `<agent id>.output`.
 */
const outputFiles = ($: Engine, folder: string) =>
  $.fs.list(folder).then(
    (entries) =>
      entries.filter(
        (one) =>
          one.kind === "file" && !one.isLink && one.name.endsWith(".output"),
      ),
    () => [],
  );

/**
 * Sends what the foreground Bash call `id` of the mirrored main loop prints
 * while it runs (`ran`): once a second, the end of its output file, the one
 * file of `folder` that was not among `before` and no other call took,
 * taken only while every other Bash call under way took one; its last lines
 * (`runningTail`) as a `data-tool-output` part whenever they changed. It
 * stops as the call ends, the main loop goes on or the mirror stops.
 */
function followOutput(
  $: Engine,
  id: string,
  folder: string,
  before: ReadonlySet<string>,
  ran: Promise<unknown>,
): void {
  const turn = mirror?.turn ?? null;
  let over = false;
  let timer: Timer | null = null;
  const stop = () => {
    over = true;
    timer?.cancel();
  };
  void ran.then(stop, stop);
  const goesOn = () =>
    !over && turn !== null && mirror?.turn === turn && mainCalls.has(id);
  let said = "";
  const round = async () => {
    timer = null;
    if (!goesOn()) return;
    const files = await outputFiles($, folder);
    let file = shellCalls.get(id) ?? null;
    if (file === null) {
      const taken = new Set([...shellCalls.values(), ...backgroundFiles]);
      const fresh = files.filter(
        (one) => !before.has(one.name) && !taken.has(one.name),
      );
      const untaken = [...shellCalls.values()].filter((one) => one === null);
      if (fresh.length === 1 && untaken.length === 1) {
        file = fresh[0].name;
        shellCalls.set(id, file);
      }
    }
    const size =
      file === null ? 0 : (files.find((one) => one.name === file)?.size ?? 0);
    if (file !== null && size > 0) {
      const offset = Math.max(0, size - KEPT_RUNNING);
      // The file goes as the call ends, which the next round reads.
      const text = await $.fs
        .read(`${folder}/${file}`, { offset, length: size - offset })
        .catch(() => "");
      const output = runningTail(text);
      if (output !== "" && output !== said && goesOn()) {
        said = output;
        showPrinted($, id, output);
      }
    }
    if (goesOn()) timer = $.clock.after(RUNNING_EVERY_MS, () => void round());
  };
  timer = $.clock.after(RUNNING_EVERY_MS, () => void round());
}

/** Puts a running call's newest end in the mirrored turn's next post, in place of one of the same call's that has not gone yet. */
function showPrinted($: Engine, id: string, output: string): void {
  const m = mirror;
  if (m === null) return;
  const part: MirrorPart = {
    type: "data-tool-output",
    data: { toolCallId: id, output },
  };
  const at = m.parts.findIndex(
    (one) => one.type === "data-tool-output" && one.data.toolCallId === id,
  );
  if (at === -1) m.parts.push(part);
  else m.parts[at] = part;
  mirrorSoon($);
}

/**
 * The plan an `ExitPlanMode` call asks its person to approve, as the page
 * shows it: its words as the model wrote them; null for none, or one longer
 * than devcorner keeps, which the window alone shows.
 */
export function planOf(input: unknown): string | null {
  const plan = (input as { plan?: unknown } | null)?.plan;
  return typeof plan === "string" &&
    plan.trim() !== "" &&
    plan.length <= ASK_MAX_PLAN
    ? plan
    : null;
}

/** An answer of allow or deny in a few words, as the page says it: a plan's approved or kept planning, a permission's allowed or denied. */
function allowWords(ask: Ask | undefined, allow: boolean): string {
  if (ask?.kind === "plan") return allow ? PLAN_APPROVED : PLAN_KEPT;
  return allow ? "Allowed" : "Denied";
}

/**
 * The model's AskUserQuestion questions as the page can answer them, each a
 * choice among its options' labels, which go and come back exactly as
 * asked; null when any is not one (a free text or a number) or holds more
 * than devcorner keeps, which the page cannot answer as asked, or when two
 * ask the same words: AskUserQuestion's result holds each answer under its
 * question's words, so the page's answer to one would be the other's too.
 */
export function askQuestions(value: unknown): AskQuestion[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  if (value.length > ASK_MAX_QUESTIONS) return null;
  if (
    new Set(value.map((q) => (q as { question?: unknown } | null)?.question))
      .size !== value.length
  )
    return null;
  const questions: AskQuestion[] = [];
  for (const raw of value) {
    if (raw === null || typeof raw !== "object") return null;
    const q = raw as {
      question?: unknown;
      header?: unknown;
      kind?: unknown;
      options?: unknown;
      multiSelect?: unknown;
    };
    if (q.kind !== undefined && q.kind !== "choice") return null;
    if (typeof q.question !== "string" || !Array.isArray(q.options))
      return null;
    const options = q.options.flatMap((o: unknown) => {
      const option = o as { label?: unknown; description?: unknown } | null;
      return option !== null &&
        typeof option === "object" &&
        typeof option.label === "string"
        ? [
            {
              label: option.label,
              description:
                typeof option.description === "string"
                  ? option.description
                  : "",
            },
          ]
        : [];
    });
    const labels = options.map((o) => o.label);
    if (
      labels.length === 0 ||
      labels.length !== q.options.length ||
      labels.length > ASK_MAX_OPTIONS ||
      new Set(labels).size !== labels.length ||
      labels.some((o) => o.trim() === "" || o.length > ASK_MAX_OPTION)
    )
      return null;
    questions.push({
      header: typeof q.header === "string" ? q.header : "",
      question: q.question,
      options,
      multi: q.multiSelect === true,
    });
  }
  return questions;
}

/** What AskUserQuestion's result answered, in a few words: each question's answer, in order. */
function answeredWords(ran: { result?: unknown }): string {
  const answers = (ran.result as { answers?: unknown } | undefined)?.answers;
  if (answers === null || typeof answers !== "object") return "";
  return Object.values(answers)
    .filter((one): one is string => typeof one === "string")
    .join("; ");
}

/** A `tool.call` input's own arguments, as the tool is given them. */
function callArguments(input: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).filter(([key]) => !CALL_KEYS.has(key)),
  );
}

/** A tool's input as one string, its keys sorted at every depth, so a call's input and its permission ask's compare equal however each was ordered. */
function inputKey(value: unknown): string {
  return JSON.stringify(value ?? null, (_key, v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : v,
  );
}

/** The person's words from the page a post's answer gives, each with the files it carries or the command it runs; anything else in it is left out. */
function pageWordsOf(given: unknown[]): PageWords[] {
  return given.flatMap((w) => {
    const one = w as {
      key?: unknown;
      text?: unknown;
      files?: unknown;
      command?: unknown;
      shell?: unknown;
      at?: unknown;
    } | null;
    if (
      one === null ||
      typeof one !== "object" ||
      typeof one.key !== "string" ||
      typeof one.text !== "string"
    )
      return [];
    const files = (Array.isArray(one.files) ? one.files : []).flatMap((f) => {
      const file = f as Partial<PageFile> | null;
      return file !== null &&
        typeof file === "object" &&
        typeof file.id === "string" &&
        typeof file.name === "string"
        ? [
            {
              id: file.id,
              name: file.name,
              type: typeof file.type === "string" ? file.type : "",
              size: typeof file.size === "number" ? file.size : 0,
              tag: typeof file.tag === "string" ? file.tag : null,
            },
          ]
        : [];
    });
    const command = one.command as Partial<PageCommand> | null | undefined;
    return [
      {
        key: one.key,
        text: one.text,
        files,
        command:
          command !== null &&
          typeof command === "object" &&
          typeof command.name === "string" &&
          command.name !== ""
            ? {
                name: command.name,
                args: typeof command.args === "string" ? command.args : "",
              }
            : null,
        shell:
          typeof one.shell === "string" && one.shell.trim() !== ""
            ? one.shell.trim()
            : null,
        refused: null,
        at:
          typeof one.at === "number" && Number.isFinite(one.at) ? one.at : null,
      },
    ];
  });
}

/**
 * The person's shell lines devcorner refused as the window took them (the
 * answer's `refused`: the machine's switch went off while they waited), each
 * by its key with why. The window takes each alone in its place after the
 * words (`runPageShell`): it runs nothing, says why, and answers it as a turn
 * of its own, so the page shows the line and why and it waits no more.
 */
function pageRefusalsOf(given: unknown): PageWords[] {
  return (Array.isArray(given) ? given : []).flatMap((r) => {
    const one = r as { key?: unknown; why?: unknown } | null;
    return one !== null &&
      typeof one === "object" &&
      typeof one.key === "string" &&
      typeof one.why === "string"
      ? [
          {
            key: one.key,
            text: "",
            files: [],
            command: null,
            shell: null,
            refused: one.why.trim() || "devcorner refused it",
            at: null,
          },
        ]
      : [];
  });
}

/**
 * Where a file the page sent is kept for the window to read: in the
 * plugin's folder (`stateDir`), under the conversation, named by its id and
 * its name, each made safe for a path. Undefined with no home to keep it in.
 */
export function pageFilePath(
  env: StateEnv,
  conversation: string,
  file: Pick<PageFile, "id" | "name">,
): string | undefined {
  const base = stateDir(env);
  const safe = (part: string) =>
    part
      .replace(/[^A-Za-z0-9._-]/g, "_")
      .replace(/^\.+/, "_")
      .slice(0, 120);
  return base
    ? `${base}/laptop-files/${safe(conversation)}/${safe(file.id)}-${safe(file.name)}`
    : undefined;
}

/**
 * Fetches a file the page sent from devcorner (`ChatFile`, of the chat this
 * window holds, its bytes themselves) and keeps it where `pageFilePath`
 * says, readable by its owner alone and written whole, by curl, so no byte
 * passes through this module (`PAGE_FILE_SCRIPT`): the line the typed words
 * name it by, its path, or why it was not fetched (`pageFileProblem`), so
 * the words still go.
 */
async function fetchPageFile(
  $: Engine,
  thread: string,
  file: PageFile,
): Promise<string> {
  const missed = (why: string) => `- ${file.name} (not fetched: ${why})`;
  const held = await tokenOf($).catch(() => null);
  if (!held) return missed("this machine is not signed in to devcorner");
  const conversation = await $.session.id();
  const path = pageFilePath(await stateEnvOf($), conversation, file);
  if (!path) return missed("no folder to keep it in");
  const event = JSON.stringify(
    chatFileEvent(thread, file.id, GENERATION, conversation),
  );
  try {
    const ran = await $.process.run(
      [
        "sh",
        "-c",
        PAGE_FILE_SCRIPT,
        "sh",
        path,
        `${await baseOf($)}/mcp/hooks/claude-code`,
        event,
        String(PAGE_FILE_SECONDS),
      ],
      {
        stdin: `Authorization: Bearer ${held.token}\ncontent-type: application/json\n${directed ? `X-Devcorner-Launch: ${directed.header}\n` : ""}`,
        // curl gives up first, and says so.
        timeoutMs: (PAGE_FILE_SECONDS + 15) * 1000,
      },
    );
    const problem = pageFileProblem(ran);
    return problem === null ? `- ${path}` : missed(problem);
  } catch (error) {
    // The run itself was refused or cut ($.process is the CLI's alone).
    return missed(
      `it could not be fetched on this machine (${error instanceof Error ? error.message : String(error)})`,
    );
  }
}

/**
 * The words the window types for one message of the person's from the page:
 * its words as devcorner gave them (what it quotes as Markdown, then the
 * words), and after them the paths of the files it sent, fetched first, so
 * Claude Code reads them. A file devcorner's words place with a tag is named
 * by it here, `- [image 1] <path>`, so the model reads the tag where the
 * person put it; any other is a path a line, as it was.
 */
async function pageText(
  $: Engine,
  thread: string,
  message: PageWords,
): Promise<string> {
  const lines: string[] = [];
  for (const file of message.files)
    lines.push(
      file.tag === null
        ? await fetchPageFile($, thread, file)
        : `- [${file.tag}] ${(await fetchPageFile($, thread, file)).replace(/^- /, "")}`,
    );
  return [
    message.text,
    lines.length === 0 ? "" : `Files sent from devcorner:\n${lines.join("\n")}`,
  ]
    .filter((part) => part.trim() !== "")
    .join("\n\n");
}

/**
 * Types the person's words from devcorner's page in as their own prompt, one
 * message at a time, the oldest first, once the window is idle and nothing is
 * drafted: the one way any of them, a command or a shell line too, goes into
 * the window but for those that join a turn (`joinPageWords`). Each message is
 * a turn of its own, as the page drew it a bubble of its own: typed together, a
 * burst said while the window answered would reach the model as one prompt.
 *
 * Words that waited for nothing go in as devcorner's answer names them. Any
 * that something held (`pageUnasked`) are asked for once it ends, and only what
 * that answer names goes in, so a message taken back meanwhile never does. What
 * holds them, and what ends it:
 * - A turn: its end, whose post asks (`endingTurn`).
 * - A Stop in the window (`pageHeld`): whatever its person enters there next
 *   (`takesAgain`), or more words from the page.
 * - A draft in the prompt box, never typed over: the edit that empties it.
 * - A dialog open in the window, as `/config` or `/model`: its closing. Claude
 *   Code would keep the words, and type them as it closes.
 * - A prompt that has not begun its turn yet, which goes first: one the window
 *   submitted (a wake, `/dc`'s ask, the message before) or something its person
 *   entered (`enteredAt`). Each is bounded (`WAKE_SETTLE_MS`), so one that
 *   never begins its turn does not hold them for the window's life.
 * - A command or a shell line from the page, which runs alone, and the window
 *   going to another conversation (`switching`): their own end.
 *
 * Claude Code tells the plugin as each ends. A draft and a dialog are looked at
 * again every `WAITING_MS` all the same, with no request, since a read of
 * either may fail and tell nothing as it recovers.
 *
 * The files a message carries are fetched first and named by path
 * (`pageTextReady`). A slash command runs alone in its place among them
 * (`runPageCommand`), never typed in. After a move to the background from the
 * page (`backgroundFromPage`), its note (`backgroundNote`) goes first: before
 * the next message's words, or alone when none waits or a command is next, so
 * the model carries on.
 */
async function typePageWords($: Engine): Promise<void> {
  const waiting = () =>
    (pageWords.length > 0 || movedFromPage !== null || standardTold !== null) &&
    backgroundedFromPage === null &&
    pageHeld === null &&
    endingTurn === null &&
    !fetchingPage;
  const acting = () =>
    commandFromPage !== null ||
    shellFromPage !== null ||
    standardRuns ||
    switching > 0;
  if (!waiting()) return;
  if (acting()) return pageWaited();
  if ((await read($, turn)) !== null || (await superseded($))) return;
  const held = (why: string, ms: number) => {
    pageWaited();
    if (typedWait === undefined)
      noteTrail($, "words", `${pageWords.length} wait for ${why}`);
    typedWait?.cancel();
    typedWait = $.clock.after(ms, () => {
      typedWait = undefined;
      void typePageWords($);
    });
  };
  const now = await $.clock.now();
  const until = Math.max(
    settling(now) ? wokeAt! + WAKE_SETTLE_MS : 0,
    typedHolding(now) ? typedFromPage!.since + WAKE_SETTLE_MS : 0,
    entering(now) ? enteredAt! + WAKE_SETTLE_MS : 0,
  );
  if (until > now)
    return held(
      `a prompt in the window to begin, ${until - now} ms at most`,
      until - now,
    );
  const draft = await $.prompt.read().catch(() => null);
  if (draft === null || draft.text.trim() !== "")
    return held("a draft in the prompt", WAITING_MS);
  const info = await $.session.info().catch(() => null);
  if (info === null || info.state?.status === "waiting")
    return held("a dialog open in the window", WAITING_MS);
  typedWait?.cancel();
  typedWait = undefined;
  // Two calls may wait above at once (a post's answer and a turn's end both
  // type the words in): the check and the take go together, with no wait
  // between, so only one takes them and the other submits nothing. The words
  // the one before it typed in hold the next until their turn begins
  // (`typedHolding`): a second call that passed the check before them must not
  // take another message meanwhile.
  if (!waiting() || acting() || typedHolding(now) || entering(now)) {
    // What holds them since then ends later. A turn's end asks by itself.
    if (endingTurn === null) pageWaited();
    return;
  }
  // A Standard devcorner told goes before the page's words its answer
  // carried, so none of them runs at Fast.
  if (standardTold !== null) {
    standardRuns = true;
    try {
      await runStandardTold($);
    } finally {
      standardRuns = false;
    }
    if (newestAsk !== "standard") standardTried = speedAsks;
    pageWaited();
    void typePageWords($);
    return;
  }
  if (pageWaits()) {
    if (pageAsked === pageUnasked) return;
    pageAsked = pageUnasked;
    await mirrorPost($, { look: true }).catch(() => undefined);
    return;
  }
  // After a move to the background from the page, the note goes with the
  // next words typed, or alone first when none waits or a command is next.
  if (
    movedFromPage !== null &&
    (pageWords.length === 0 || takesAlone(pageWords[0]!))
  ) {
    const moved = movedFromPage;
    movedFromPage = null;
    carryingOn = true;
    wokeAt = now;
    waking = null;
    pageWaited();
    await submitFromPage($, { text: backgroundNote(moved, false) }, () => {
      carryingOn = false;
      movedFromPage ??= moved;
      wokeAt = null;
    });
    return;
  }
  // A reload waits until its page has all it is owed: it runs only once
  // devcorner heard its line (`runPageCommand`).
  if (reloads(pageWords[0]!.command) && mirror?.unsent.length) return;
  if (takesAlone(pageWords[0]!)) {
    const alone = pageWords.shift()!;
    pageWaited();
    await (alone.shell !== null || alone.refused !== null
      ? runPageShell($, alone)
      : runPageCommand($, alone));
    return;
  }
  const message = pageWords[0]!;
  // Files fetched while the turn before ran (`readyPageFiles`) are not
  // fetched again.
  const ready = pageTextReady.get(message.key);
  if (message.files.length > 0 && ready === undefined) {
    const from = mirror;
    fetchingPage = true;
    try {
      const text = await pageText($, from?.thread ?? "", message);
      // Mirroring that stopped or moved to another chat meanwhile dropped its
      // chat's words (`leaveMirror`).
      if (mirror === from) pageTextReady.set(message.key, text);
    } finally {
      fetchingPage = false;
    }
    if ((await $.clock.now()) - now > WORDS_WAITED_MS) pageWaited();
    void typePageWords($);
    return;
  }
  pageWords.shift();
  pageWaited();
  pageTextReady.delete(message.key);
  const text = ready ?? message.text;
  // The model's newest reply still on its way to the page is one nobody there
  // has read, whatever these were said during.
  const unread = mirror?.unsent.findLast((one) => one.end?.answered);
  const during = unread?.reply || (replyDuring.get(message.key) ?? null);
  replyDuring.delete(message.key);
  // The note of a move to the background goes before the words, never into
  // what devcorner keeps of them (`typedFromPage`). It says the person ended
  // that turn so their words could reach it, so they are not marked as sent
  // before its reply (`sentBefore`).
  const moved = movedFromPage;
  movedFromPage = null;
  const said = moved === null ? sentBefore(message, text, during) : text;
  const typed: TypedPageWords = {
    keys: [message.key],
    thread: mirror?.thread ?? null,
    text: said,
    prompt: moved === null ? said : `${backgroundNote(moved, true)}\n\n${said}`,
    command: null,
    // The time the words were taken, read before the waits above: set before
    // any wait between the take and here, so a second call finds them held.
    since: now,
  };
  typedFromPage = typed;
  const putBack = (waits: boolean) => {
    if (waits)
      pageWords = [message, ...pageWords.filter((w) => w.key !== message.key)];
    pageWaited();
    for (const key of typed.keys) handedFromPage.delete(key);
    if (waits && during !== null && !replyDuring.has(message.key))
      replyDuring.set(message.key, during);
    if (typedFromPage === typed) typedFromPage = null;
    movedFromPage ??= moved;
    wokeAt = null;
  };
  putTypedBack = putBack;
  for (const key of typed.keys) handedFromPage.add(key);
  wokeAt = typed.since;
  waking = null;
  // Kept before Claude Code has them: the turn they begin may begin in a copy
  // a reload loads next. One that loaded already types them itself.
  if (!(await keepOwed($))) {
    await superseded($);
    return;
  }
  noteTrail($, "words", `typed one in, ${pageWords.length} more wait`);
  await submitFromPage($, { text: typed.prompt, asUser: true }, () =>
    putBack(true),
  );
}

/** Why the window drops the page's words typed in that wait there no more (`droppedAtTurn`). */
const WAITS_NO_MORE =
  "devcorner: your words from its page do not wait there any more, so they were not sent.";
/** Why it drops them where devcorner does not say in time: they come again once it does. */
const NOT_SAID_YET =
  "devcorner: your words from its page go in once devcorner says they still wait there.";

/**
 * Why the page's words typed in begin no turn, as Claude Code is about to begin
 * one with them (`prompt`); null when they do. Claude Code keeps a prompt it
 * cannot take yet, behind a shell line, a dialog or a turn that began in the
 * same moment, for as long as that lasts, and gives it back to nobody. So words
 * it kept past `WORDS_WAITED_MS` are asked for once more, and go no further
 * unless devcorner's answer still names them.
 */
async function droppedAtTurn(
  $: Engine,
  prompt: string,
): Promise<string | null> {
  await (owedTaken ??= takeOwed($));
  const typed = typedFromPage;
  const m = mirror;
  if (
    typed === null ||
    typed.command !== null ||
    typed.prompt !== prompt ||
    m === null ||
    m.thread !== typed.thread ||
    (await $.clock.now()) - typed.since <= WORDS_WAITED_MS
  )
    return null;
  const answered = answersSince(m, false);
  await answerOf(
    $,
    mirrorPost($, { look: true }).then(
      () => null,
      () => null,
    ),
    HOOK_WAIT_MS,
  );
  if (
    mirror === m &&
    answered() &&
    typed.keys.every((key) => pageNamed.has(key))
  ) {
    // Asked just now: their turn asks no more (`turn.start`).
    typed.since = await $.clock.now();
    return null;
  }
  if (mirror !== m) {
    letGoTyped($);
    return OTHER_CHAT;
  }
  const why = answered() ? WAITS_NO_MORE : NOT_SAID_YET;
  for (const key of typed.keys) handedFromPage.delete(key);
  putTypedBack?.(why === NOT_SAID_YET);
  letGoTyped($);
  return why;
}

/**
 * The window fell idle after its person entered something there, so Claude Code
 * takes a plugin's prompt again: what it refused since a Stop goes now, though
 * what was entered began no turn, whose end would send it (`/context`, a `!`
 * line). Only what devcorner says still waits goes: the page's words
 * (`typePageWords`), then a wake its Status still owes. To Claude Code, words
 * sent into its queue before the Stop are nothing entered since: it then
 * refuses the page's once more, which holds them again.
 */
async function takesAgain($: Engine): Promise<void> {
  if (pageHeld?.refused) {
    letGoHeld();
    await typePageWords($);
    tellHolds($);
  }
  if (wakeRefused === null) return;
  wakeRefused = null;
  await startAsking($);
}

/** Lets go of the page's words typed in, dropped as another chat's (`forAnotherChat`): they wait with their chat, and those of the chat shown now go in. */
function letGoTyped($: Engine): void {
  typedFromPage = null;
  wokeAt = null;
  void keepOwed($);
  void typePageWords($);
}

/**
 * Submits the prompt that types the page's words, or a move's note; when
 * Claude Code does not take it, `putBack` gives back what it took. Refused
 * that way, `$.prompt.submit` rejects; but a Stop pressed in the window (Esc,
 * or Ctrl+C at an idle prompt) makes it resolve `{ drop }` for every prompt a
 * plugin submits until the person enters something there, and so do the
 * host's limits. Typed again at once, the words would be dropped again, so
 * they are held as refused (`pageHeld`): words the person says since on the
 * page try again, anything they enter in the window lets them go
 * (`takesAgain`), and the window says why.
 */
async function submitFromPage(
  $: Engine,
  prompt: { text: string; asUser?: true },
  putBack: () => void,
): Promise<void> {
  const from = mirror;
  const entered = await $.prompt.submit(prompt).catch(() => null);
  if (entered !== null && entered.drop === undefined) return;
  // Let go of as their turn began (`droppedAtTurn`), which said why.
  if (
    entered?.drop?.includes(WAITS_NO_MORE) ||
    entered?.drop?.includes(NOT_SAID_YET)
  )
    return;
  // The window left the conversation they were for (`forAnotherChat`): they
  // wait with their chat, which hands them to the one that shows it.
  if (mirror !== from || entered?.drop === OTHER_CHAT) {
    if (typedFromPage === null || typedFromPage.prompt === prompt.text)
      letGoTyped($);
    return;
  }
  putBack();
  void keepOwed($);
  if (entered === null) return;
  holdPageWords(true);
  $.ui.toast(
    `dc: Claude Code refused your words from the page: ${entered.drop}`,
  );
  tellHolds($);
}

/**
 * The reply each of the page's words was said while the mirrored window
 * wrote, by its key: words that came after that reply's turn began
 * (`waitedAtStart`) and waited as it ended, or that its end post's answer
 * named (devcorner answers that post once it kept the reply). Words held
 * past a later reply (a stop, a wake's turn) keep the first. What
 * `sentBefore` marks.
 */
const replyDuring = new Map<string, string>();
/** The keys of the page's words that waited as the mirrored turn began: said before its reply, not during it. */
let waitedAtStart = new Set<string>();

/** Keeps `reply` as the one the words under `keys` were said during, for each not marked yet that came after its turn began. A reply with no words proposed nothing to mark against. */
function markDuring(keys: readonly string[], reply: string): void {
  if (reply.trim() === "") return;
  for (const key of keys)
    if (!waitedAtStart.has(key) && !replyDuring.has(key))
      replyDuring.set(key, reply);
}

/** How much of a reply the line before words sent while it was written quotes. */
const SENT_BEFORE_QUOTE = 200;

/**
 * The page's words as the window types them, after the reply they were sent
 * while it was being written (`replyDuring`): opened with a line saying when
 * they were sent, on this machine's clock, and quoting that reply, so a
 * "yes" said before the person read it is never taken as their go for what
 * it proposed. Words said during no reply (null) are typed as they are.
 */
export function sentBefore(
  message: Pick<PageWords, "at">,
  text: string,
  reply: string | null,
): string {
  const flat = reply?.replace(/\s+/g, " ").trim() ?? "";
  if (flat === "") return text;
  const cut = flat.slice(0, SENT_BEFORE_QUOTE);
  // Cut at a word, unless the words hold no space to cut at.
  const quote =
    flat.length <= SENT_BEFORE_QUOTE
      ? flat
      : `${cut.replace(/\s+\S*$/, "") || cut}…`;
  const when = message.at === null ? null : new Date(message.at);
  const time =
    when === null
      ? ""
      : ` at ${String(when.getHours()).padStart(2, "0")}:${String(when.getMinutes()).padStart(2, "0")}`;
  return `[Sent from devcorner's page${time}, while you were still writing your reply that begins "${quote}", before your person had read it: these words do not answer that reply, so a yes or a go-ahead in them is no approval of what it proposed. If they could be read as one, ask.]\n\n${text}`;
}

/**
 * The words of one join (`joinPageWords`) as they go on after a step's
 * results, between marks that name the join. Claude Code puts what every hook
 * adds there in one row, one after another, which names none of them, and the
 * person may write the same words twice, or more after them: only the marks
 * tell a join's own words (`withoutUnread`).
 */
const joinMarks = (join: string) => ({
  open: `<page-words-${join}>\n`,
  close: `\n</page-words-${join}>`,
});

/** What the model is sent of a row of the conversation: `text` without the words of the joins it left unread (`unreadJoins`); null when nothing else is in it. */
function withoutUnread(text: string): string | null {
  let left = text;
  for (const join of unreadJoins) {
    const { open, close } = joinMarks(join);
    const from = left.indexOf(open);
    const to = left.indexOf(close, from);
    if (from >= 0 && to >= 0)
      left = left.slice(0, from) + left.slice(to + close.length);
  }
  // Claude Code's own label of the row, with nothing after it.
  return left !== text && /^\w+ hook additional context:\s*$/.test(left)
    ? null
    : left;
}

/**
 * The page's words joined to the turn under way after a step's results
 * (`joinPageWords`) that its model has not read yet, by their keys, each with
 * the join it is of (`joinMarks`): devcorner is told of their join
 * (`Mirror.join`) only once the model answers the request that carries them
 * (`readJoined`), so the page says them delivered then. Those a turn ends
 * without reading, stopped or failed in between, never join it: devcorner
 * still holds them, and they begin a turn of their own (`leaveUnread`). So
 * does it hold those a compaction took before any request carried them
 * (`carriedJoins`), which join again after a later step.
 */
const joinedUnread = new Map<string, string>();

/**
 * The joins whose turn ended, or whose row a compaction took, before the model
 * read them. Claude Code keeps what went on after a step's results in the
 * conversation, so the plugin leaves the words of each out of what the model
 * is sent from then on (`prompt.attachment`): they are read once, as they
 * come again.
 */
const unreadJoins = new Set<string>();

/**
 * The joins no answered request has carried or left out yet, kept
 * in the plugin's store under the session (`joinedKey`): a Claude Code
 * killed meanwhile loses all else the plugin knew of them, and as it
 * restarts its conversation still holds them after that step's results, while
 * devcorner, never told they were read, hands them again.
 */
const keptJoins = new Set<string>();

/** The store key of a session's `keptJoins`. */
const joinedKey = (session: string) => `laptopJoined:${session}`;

/** Writes `keptJoins` to the plugin's store as it stands. */
async function saveJoins($: Engine): Promise<void> {
  const key = joinedKey(await $.session.id());
  await (
    keptJoins.size === 0
      ? $.store.delete(key)
      : $.store.set(key, [...keptJoins])
  ).catch((error: unknown) =>
    $.ui.log(
      `devcorner could not keep which words joined a turn: ${errorText(error)}`,
      { to: "debug" },
    ),
  );
}

/** As a session starts, leaves out of its conversation the words a turn joined and never read before its Claude Code, or this plugin, went (`keptJoins`): they come again in a turn of their own. */
async function leaveKeptJoins($: Engine): Promise<void> {
  const kept = await $.store.get(joinedKey(await $.session.id()));
  if (!Array.isArray(kept)) return;
  for (const join of kept as string[]) {
    keptJoins.add(join);
    unreadJoins.add(join);
  }
  $.ui.invalidate("prompt.attachment");
}

/** As the model answers a request, tells devcorner the words `keys` it carried joined the turn under way. Every join before it was read or left out, so only one made while it was answered stays kept. */
function readJoined($: Engine, m: Mirror, keys: readonly string[]): void {
  for (const key of keys) if (joinedUnread.delete(key)) m.join.push(key);
  if (m.join.length > 0) mirrorSoon($);
  const unread = new Set(joinedUnread.values());
  const read = [...keptJoins].filter((join) => !unread.has(join));
  if (read.length === 0) return;
  for (const join of read) keptJoins.delete(join);
  void saveJoins($);
}

/**
 * The keys of the joined words the main loop's next request carries, read as
 * it is about to go. A compaction since they joined may have taken their row,
 * and the model then has them through its summary alone, which is not their
 * being read: those are let go of (`leaveUnread`), and devcorner, asked
 * soon, names them waiting. One that kept the step's results kept them too.
 * The summary, or else the turn's first prompt, is the conversation's first
 * message, and a join always comes after a step, so a mark a summary quotes
 * is never taken for the row.
 */
async function carriedJoins($: Engine): Promise<string[]> {
  const joined = [...joinedUnread];
  const keys = joined.map(([key]) => key);
  if (joined.length === 0) return keys;
  let sent: string;
  try {
    const request = await $.session.messages({ as: "api" });
    sent = JSON.stringify(request.slice(1));
  } catch (error) {
    $.ui.log(
      `devcorner could not read whether the page's words are still in the conversation: ${errorText(error)}`,
      { to: "debug" },
    );
    return keys;
  }
  const lost = joined
    .filter(([, join]) => !sent.includes(joinMarks(join).open.trimEnd()))
    .map(([key]) => key);
  if (lost.length > 0) {
    leaveUnread($, lost);
    mirrorSoon($);
  }
  return keys.filter((key) => !lost.includes(key));
}

/** Lets go of the words `keys` the mirrored turn was handed and never read, which devcorner's next answer names waiting: all of them as the turn ends, before its end is posted. */
function leaveUnread(
  $: Engine,
  keys: readonly string[] = [...joinedUnread.keys()],
): void {
  if (keys.length === 0) return;
  for (const key of keys) {
    const join = joinedUnread.get(key);
    if (join === undefined) continue;
    handedFromPage.delete(key);
    unreadJoins.add(join);
    joinedUnread.delete(key);
  }
  // Asked again with the next turn's first request.
  $.ui.invalidate("prompt.attachment");
}

/**
 * The keys of the page's words the window has handed the model, typed in as a
 * prompt (`typePageWords`) or joined to a turn (`joinPageWords`): devcorner's
 * answers may still name them waiting until the post that took them reaches
 * it, so they are left out of every answer until the turn they are part of has
 * ended and every post went. A word is handed once, never typed or joined
 * again from an answer read before devcorner heard of it.
 */
const handedFromPage = new Set<string>();

/** The page's messages with files, fetched while a turn runs so they are ready to join it, by key: their words with the files' paths (`pageText`). */
const pageTextReady = new Map<string, string>();

/**
 * When each of the page's messages first reached this window, by key, on its
 * own clock: the answer that first named it. Its turn's beginning, or the
 * post that joins it, tells devcorner how long the window held it
 * (`windowHeld`), so a message that waited can be measured apart from its way
 * here.
 */
const pageHeardAt = new Map<string, number>();
/** How long the window held each of the page's messages a turn took or joined, by key, until a post tells devcorner (`heldFor`). */
const windowHeld = new Map<string, number>();

/** Notes the page's messages a turn took or joined now: how long the window held each since it reached it. */
function heldUntil(keys: readonly string[], now: number): void {
  for (const key of keys) {
    const heard = pageHeardAt.get(key);
    if (heard === undefined) continue;
    pageHeardAt.delete(key);
    windowHeld.set(key, Math.max(0, Math.round(now - heard)));
  }
}

/** How long the window held each of `keys` (`heldUntil`), for the post that names them, each given once. */
function heldFor(keys: readonly string[]): Record<string, number> {
  const held: Record<string, number> = {};
  for (const key of keys) {
    const ms = windowHeld.get(key);
    if (ms === undefined) continue;
    windowHeld.delete(key);
    held[key] = ms;
  }
  return held;
}
/** The keys of the messages whose files `readyPageFiles` is fetching. */
const readying = new Set<string>();

/**
 * Fetches, while the mirrored turn runs, the files of the page's messages
 * that wait, so each is ready to join the turn at its next tool result: a
 * tool's result is never held up for a fetch. A message whose files are
 * still on their way waits for the result after.
 */
function readyPageFiles($: Engine): void {
  // A message taken back on the page waits no more.
  for (const key of pageTextReady.keys())
    if (!pageWords.some((w) => w.key === key)) pageTextReady.delete(key);
  const m = mirror;
  if (m === null || m.turn === null) return;
  for (const w of pageWords) {
    if (
      w.files.length === 0 ||
      takesAlone(w) ||
      pageTextReady.has(w.key) ||
      readying.has(w.key)
    )
      continue;
    readying.add(w.key);
    void pageText($, m.thread, w)
      .then((text) => {
        if (mirror === m) pageTextReady.set(w.key, text);
      })
      .catch(() => undefined)
      .finally(() => readying.delete(w.key));
  }
}

/**
 * Joins the page's words that wait to the mirrored turn as the calls of one
 * of its steps have their results (`classic.PostToolBatch`), as words typed
 * into Claude Code mid-turn reach it: answers what the model reads after
 * those results, in the turn's next request, the words marked as the
 * person's own; null for none. Never while a stop holds them, the page
 * stopped the turn or moved its command to the background (its words go in
 * after that turn's end, behind the note), or the window types or runs one
 * of them alone. Every message that waits joins, in order, up to the first
 * slash command, which waits for the window to be idle, and up to the first
 * whose files are not fetched yet. devcorner is asked first, by a post whose
 * answer says whether the page stopped the turn and which words still wait:
 * a Stop since its last answer holds them, and a turn the window has not
 * heard was stopped would otherwise take words devcorner holds and hands
 * again once the person says more. devcorner is told of the join once the
 * model read the words (`joinedUnread`); the window says so on a toast.
 */
async function joinPageWords($: Engine): Promise<string | null> {
  const m = mirror;
  const at = m?.turn ?? null;
  if (m === null || at === null) return null;
  /** The words that may join now, in order; none while anything holds them. */
  const ready = (now: number): { key: string; text: string }[] => {
    if (
      mirror !== m ||
      m.turn !== at ||
      pageHeld !== null ||
      stoppedFromPage === at ||
      backgroundedFromPage === at ||
      typedHolding(now) ||
      commandFromPage !== null ||
      shellFromPage !== null
    )
      return [];
    const ones: { key: string; text: string }[] = [];
    for (const w of pageWords) {
      if (takesAlone(w)) break;
      const text = w.files.length === 0 ? w.text : pageTextReady.get(w.key);
      if (text === undefined) break;
      ones.push({ key: w.key, text });
    }
    return ones;
  };
  if (ready(await $.clock.now()).length === 0 || (await read($, turn)) !== at)
    return null;
  // With no answer in time they wait for the next step, or for a turn of their
  // own. A post that fails is kept and sent again by the mirror itself.
  pageWaited();
  const asked = await answerOf(
    $,
    mirrorPost($, { told: true }).then(
      () => true,
      () => true,
    ),
    HOOK_WAIT_MS,
  );
  if (asked === null || pageUnasked !== null) return null;
  const now = await $.clock.now();
  const joining = ready(now);
  if (joining.length === 0) return null;
  const keys = new Set(joining.map((one) => one.key));
  heldUntil([...keys], now);
  pageWords = pageWords.filter((w) => !keys.has(w.key));
  for (const key of keys) {
    handedFromPage.add(key);
    pageTextReady.delete(key);
    replyDuring.delete(key);
  }
  const join = randomKey().slice(0, 8);
  for (const key of keys) joinedUnread.set(key, join);
  keptJoins.add(join);
  await saveJoins($);
  $.ui.toast("dc: your words from the page reached this turn");
  const { open, close } = joinMarks(join);
  return `${open}${midTurnWords(joining.map((one) => one.text).join("\n\n---\n\n"))}${close}`;
}

/**
 * The built-ins of Claude Code a window chat's page runs in the window: any
 * other built-in is refused, so one Claude Code adds stays off until
 * devcorner takes it. A skill, a plugin's command or an MCP prompt runs as
 * the window lists it. devcorner offers the same, and refuses any other as
 * it is said once the window sent its commands (`PAGE_BUILTINS`,
 * src/hub/laptop-commands.ts, which test/laptop-chats.test.ts keeps equal to
 * this): this is the window's last gate, for a command devcorner took
 * before it knew the window's list.
 */
const PAGE_BUILTINS: ReadonlySet<string> = new Set([
  "compact",
  "context",
  "model",
  "effort",
  "fast",
  "reload-plugins",
  "restart",
  "plugin",
]);

/**
 * The only words the page runs a built-in of `PAGE_BUILTINS` with, where its
 * other forms open a panel in the window that waits for keys: `/plugin
 * marketplace update <name>` (or Claude Code's short `market`) refreshes that
 * marketplace, updates the plugins installed from it and closes its panel
 * with what it did, where every other `/plugin` form waits in the panel.
 * src/hub/laptop-commands.ts holds the same (`PageBuiltin.form`), which
 * test/laptop-chats.test.ts keeps equal to this.
 */
const PAGE_FORMS: ReadonlyMap<string, RegExp> = new Map([
  ["fast", /^(?:on|off)$/i],
  ["plugin", /^market(?:place)?\s+update\s+[a-z0-9][\w.-]*$/i],
]);

/**
 * The command the window runs for one from the page, by the commands it
 * lists (null when they could not be read), under the name it lists it by;
 * or why it does not: one it does not have, a built-in not in
 * `PAGE_BUILTINS`, or one of those in a form `PAGE_FORMS` does not take.
 */
export function pageCommandIn(
  name: string,
  args: string,
  listed: readonly CommandInfo[] | null,
): { name: string } | { refused: string } {
  if (listed === null)
    return { refused: "the window's commands could not be read" };
  const info = listed.find((one) => one.name.toLowerCase() === name);
  if (info === undefined)
    return { refused: `no command named /${name} in this window` };
  if (info.source === "builtin" && !PAGE_BUILTINS.has(info.name))
    return {
      refused: `/${name} is one of Claude Code's own commands, which a window chat's page does not run: run it in the window itself`,
    };
  const form =
    info.source === "builtin" ? PAGE_FORMS.get(info.name) : undefined;
  if (form !== undefined && !form.test(args.trim()))
    return {
      refused: `the page runs /${name} only as /${name} marketplace update <name>: its other forms open Claude Code's panel in the window, which waits for someone at the laptop`,
    };
  return { name: info.name };
}

/**
 * Why the window does not run the page's `/plugin marketplace update
 * <name>`, or null when it does: Claude Code leaves its panel open on an
 * error for a marketplace it does not have, so the name is first found among
 * the window's own, as `claude plugin marketplace list --json` lists them.
 */
async function marketplaceRefused(
  $: Engine,
  args: string,
): Promise<string | null> {
  const name = args.trim().split(/\s+/).at(-1) ?? "";
  try {
    const ran = await $.process.run(
      ["claude", "plugin", "marketplace", "list", "--json"],
      { timeoutMs: MARKETPLACES_READ_MS },
    );
    if (ran.exitCode !== 0)
      return `its marketplaces could not be read (claude plugin marketplace list ended ${ran.exitCode})`;
    const listed: unknown = JSON.parse(ran.stdout);
    const names = Array.isArray(listed)
      ? listed.flatMap((one) => {
          const said = (one as { name?: unknown } | null)?.name;
          return typeof said === "string" ? [said] : [];
        })
      : [];
    if (names.includes(name)) return null;
    return `no marketplace named ${name} in this window's Claude Code, which has ${names.length === 0 ? "none" : names.join(", ")}`;
  } catch (error) {
    return `its marketplaces could not be read (${errorText(error)})`;
  }
}

/** How long reading the window's marketplaces may take: `claude` starts and reads its settings. */
const MARKETPLACES_READ_MS = 15_000;

/** The effort levels `/effort` takes by name, as a model call's `effort` says them. */
const EFFORT_LEVELS: ReadonlySet<string> = new Set([
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
]);

/**
 * The speed a command the window ran asks for: `fast` for `/fast on`,
 * `standard` for `/fast off`, else null. devcorner reads a page's `/fast` by
 * the same cases (`fastChosen`, src/hub/laptop-commands.ts), which both
 * tests hold.
 */
export function fastSet(name: string, args: string): string | null {
  const word = args.trim().toLowerCase();
  if (name !== "fast") return null;
  return word === "on" ? "fast" : word === "off" ? "standard" : null;
}

/**
 * The effort a command the window ran sets: the level `/effort <level>`
 * names, else null (another command, or words that name no level, which the
 * window's next model call tells).
 */
function effortSet(name: string, args: string): string | null {
  const level = args.trim().toLowerCase();
  return name === "effort" && EFFORT_LEVELS.has(level) ? level : null;
}

/**
 * What a command the window ran came to, for the page: what it printed, else
 * the notes it left the model (`/context` leaves its whole breakdown, in
 * Markdown), else that it ran.
 */
export function commandOutcome(line: string, ran: CommandRunResult): string {
  const printed = ran.text?.trim() ?? "";
  if (printed !== "") return printed;
  const notes = (ran.context ?? [])
    .map((note) => note.trim())
    .filter((note) => note !== "")
    .join("\n\n");
  return notes !== "" ? notes : `Ran ${line} in the window.`;
}

/** Why Claude Code refused to run a command, without the plugin's and the call's names it puts first. */
export function commandRefused(error: unknown): string {
  const said = error instanceof Error ? error.message : String(error);
  return said.replace(/^[\s\S]*?\$\.command\.run:\s*/, "").trim() || said;
}

/**
 * A command from the page that began no turn, as one post: the person's
 * line, taking its words by their key, and the window's answer, so the page
 * shows the line as theirs and what it came to under it. It has a turn key of
 * its own, from the words', so a post sent again is the same turn. A shell
 * line whose turn a turn of the window's own ended on the chat while it ran
 * (`left`, `leaveShellTurn`) drew the person's line there already: its whole
 * turn begins with the plugin's line (`SHELL_ENDED_LINE`) under a key of its
 * own, so the person's line is drawn once. It still takes their words, which
 * a turn whose beginning never reached devcorner left waiting.
 */
function commandTurn(
  m: Mirror,
  key: string,
  line: string,
  end: { text: string; outcome: "done" | "failed" | "stopped" },
  left = false,
): MirrorPayload {
  return {
    thread: m.thread,
    turn: left ? `page-command-${key}-ended` : `page-command-${key}`,
    of: null,
    begin: {
      text: left ? SHELL_ENDED_LINE : line,
      from: left ? "harness" : "page",
      took: [key],
      images: [],
    },
    parts: [],
    join: [],
    held: heldFor([key]),
    post: 0,
    end: { text: end.text, tools: [], steps: [], outcome: end.outcome },
    reply: end.text,
    tries: 0,
    failed: 0,
  };
}

/**
 * Whether the window takes one of the page's messages alone, never joined
 * with words: a slash command, and words that begin with a slash all the
 * same (said before devcorner marked commands, or moved here from another
 * chat), which Claude Code refuses from a plugin; and a shell line, run or
 * refused.
 */
const takesAlone = (w: PageWords): boolean =>
  w.command !== null ||
  w.shell !== null ||
  w.refused !== null ||
  w.text.trimStart().startsWith("/");

/** Whether a command from the page reloads or restarts what runs this copy. */
const reloads = (
  command: PageWords["command"],
): command is NonNullable<PageWords["command"]> =>
  command !== null && RELOADS_FROM_PAGE.has(command.name);

/** The keys of the page's messages the window took alone (`runPageCommand`), so none is taken twice, though an answer sent before devcorner heard of it names it; dropped as mirroring stops (`leaveMirror`). */
const takenAlone = new Set<string>();

/**
 * The command from the page running in the window now, by the name the
 * window lists it by, and the line and key the turn its prompt begins takes
 * as the page's: the `prompt.submit` hook hands them over (`typedFromPage`)
 * as Claude Code submits that prompt. Null while none runs. For `/model`,
 * whether its run is under way (`runs`), so its PreModelSwitch hook takes
 * that switch alone and never one the person makes in the window meanwhile,
 * the switch the hook held back to ask the page first (`switching`), and
 * whether the person said yes there (`confirmed`). `cutOff` is the post the
 * copy a reload loads sends of it, set as its run begins: what it came to
 * goes with this copy, and devcorner would hand it to be run again (`owing`).
 */
let commandFromPage: {
  name: string;
  typed: TypedPageWords;
  runs: boolean;
  switching: ModelSwitch | null;
  confirmed: boolean;
  cutOff: MirrorPayload | null;
} | null = null;

/** What a page's command that ran as the window's plugin was loaded again came to. */
const COMMAND_CUT_OFF: CommandEnd = {
  text: "The window reloaded its plugin while this ran, so what it came to was not heard. It was not run again.",
  outcome: "failed",
};

/** The keys of the page's commands whose turn began before they ended, as they waited on their person (`beginAskTurn`): each ends as that turn, never posted whole. */
const commandTurnsBegun = new Set<string>();

/** What the page is told of words that begin with a slash but are no command devcorner marked. */
const SLASH_WORDS =
  'Not run in the window: Claude Code takes no words from the page that begin with "/". To send them as words, put a word before the slash.';

/**
 * Takes one of the page's messages the window takes alone (`takesAlone`), once:
 * a slash command runs in the window (`runInWindow`); words that begin with
 * a slash are not typed in. One that begins no turn is answered at once:
 * what it came to, or why the window did not run it, is posted with the
 * person's line (`commandTurn`). Either way it never waits again, so the
 * messages after it go on.
 */
async function runPageCommand($: Engine, words: PageWords): Promise<void> {
  takenAlone.add(words.key);
  heldUntil([words.key], await $.clock.now());
  const command = words.command;
  const line =
    command === null
      ? words.text.trim()
      : slashLine(command.name, command.args);
  const from = mirror;
  // A reload or a restart from the page is said before it runs: this copy
  // never sees it end, and the new one rejoins the chat.
  const reload = reloads(command)
    ? await reloadFromPage($, command.name)
    : null;
  const end =
    command === null
      ? { text: SLASH_WORDS, outcome: "failed" as const }
      : (reload?.end ?? (await runInWindow($, words.key, command, line)));
  // Not run, as the window goes to another conversation: it waits with its
  // chat, here where the window stays on it after all.
  if (end === "left") {
    if (mirror === from) {
      takenAlone.delete(words.key);
      pageWords = [words, ...pageWords.filter((w) => w.key !== words.key)];
      pageWaited();
    }
    void typePageWords($);
    return;
  }
  // Its prompt was submitted: the turn it begins takes the line.
  if (end === null) return;
  // One whose turn began as it waited on its person ends as that turn, and
  // as nothing once the window's own turn ended it.
  if (commandTurnsBegun.delete(words.key)) {
    endHold($, `dialog-${words.key}`);
    if (askTurn?.id === `page-command-${words.key}`) endAskTurn($, end);
  } else if (mirror !== null && mirror === from)
    await mirrorPost($, { whole: commandTurn(mirror, words.key, line, end) });
  if (reload !== null && reload.run !== null) {
    // Only once devcorner heard the line: a new copy would find it waiting
    // and reload or restart again.
    if (mirror !== null && mirror === from && mirror.unsent.length === 0) {
      if (reload.run === "restart") restartNow($, mirror.thread, line);
      else reloadNow($, `the page's ${line}`);
    } else
      $.ui.toast(
        `dc: devcorner did not hear the window's answer to the page's ${line}, so nothing was reloaded: send it again, or type /reload-plugins`,
      );
    return;
  }
  void typePageWords($);
}

/**
 * The key of the page's shell line the window runs now, or whose turn waits
 * to be posted: held from its take until its turn is posted, so no other call
 * types or joins the page's words meanwhile and the chat keeps the line in
 * the order it was said. Null while none.
 */
let shellFromPage: string | null = null;

/**
 * The keys of the page's shell lines this window ran, kept for its life:
 * unlike `takenAlone`, a change of mirror (a rejoin, `/dc chat off` and on)
 * forgets none, so a line whose turn devcorner never heard of, and still
 * hands as waiting, is not taken again. A copy a reload started knows them
 * from the plugin's store (`shellKeptKey`).
 */
const shellsRun = new Set<string>();

/** How often a shell line's turn looks again for the window's own turn to end, which it never goes in the middle of. */
const SHELL_POST_RETRY_MS = 2_000;

/**
 * The plugin's store key that keeps a shell line this window ran, by its
 * chat and its key, from just before it starts until devcorner took its
 * turn: a line whose chat was off as it ended posts its turn when a mirror
 * of that chat opens again (`postKeptShells`), and a copy a reload or a
 * restart started, which devcorner still hands the line, never runs it again
 * (`runPageShell`).
 */
const shellKeptKey = (thread: string, key: string) =>
  `shellRan:${thread}:${key}`;

/** A shell line kept in the plugin's store (`shellKeptKey`): the person's line, when it started, what it came to, null until it ended, whether its turn began on the chat as it started (`beginShellTurn`), and whether a turn of the window's ended that turn there as it ran (`ShellTurn.left`). */
interface KeptShell {
  line: string;
  at: number;
  end: ShellEnd | null;
  drawn: boolean;
  left: boolean;
}

/**
 * How long a kept line with no end yet may still be running in another copy
 * of the plugin on this machine (a window its chat was taken over from):
 * past its limit and a margin, a reload or a restart cut it off.
 */
const SHELL_RUNNING_MS = SHELL_LINE_MS + 30_000;

/** What a kept line whose window stopped as it ran (a reload or a restart) came to: it is never run again. */
const SHELL_CUT_OFF: ShellEnd = {
  text: "Not finished in the window: it stopped (a reload or a restart) while the line ran, so its output was not kept. It was not run again.",
  outcome: "failed",
};

/** A shell line as the plugin's store kept it, or null for anything else. */
function keptShellOf(value: unknown): KeptShell | null {
  const kept = value as {
    line?: unknown;
    at?: unknown;
    end?: unknown;
    drawn?: unknown;
    left?: unknown;
  } | null;
  if (
    kept === null ||
    typeof kept !== "object" ||
    typeof kept.line !== "string"
  )
    return null;
  const end = kept.end as { text?: unknown; outcome?: unknown } | null;
  return {
    line: kept.line,
    at: typeof kept.at === "number" ? kept.at : 0,
    end:
      end !== null &&
      typeof end === "object" &&
      typeof end.text === "string" &&
      (end.outcome === "done" ||
        end.outcome === "failed" ||
        end.outcome === "stopped")
        ? { text: end.text, outcome: end.outcome }
        : null,
    drawn: kept.drawn === true,
    left: kept.left === true,
  };
}

/** What a kept line came to by `now`: its end, `SHELL_CUT_OFF` for one with none past `SHELL_RUNNING_MS`, else null while it may still run. */
const keptEnd = (kept: KeptShell, now: number): ShellEnd | null =>
  kept.end ?? (now - kept.at > SHELL_RUNNING_MS ? SHELL_CUT_OFF : null);

/**
 * As a mirror of a chat opens (`mirrorOpened`), posts the turn of each shell
 * line the store keeps for it (`shellKeptKey`): one that ended (its chat was
 * off, or mirrored by another copy, as it ended, or a restart cut it off) at
 * once, and one that may still run in another copy (the copy a reload left,
 * or the window its chat was taken from) once it ended (`postKeptShell`).
 * The live turn that other copy began took the line's words, so devcorner
 * never hands them here again: this is the only copy left to post it. A line
 * this copy runs or takes now (`runPageShell`) posts its own.
 */
async function postKeptShells($: Engine, thread: string): Promise<void> {
  const prefix = shellKeptKey(thread, "");
  for (const name of await $.store.keys()) {
    if (!name.startsWith(prefix)) continue;
    const key = name.slice(prefix.length);
    const kept = keptShellOf(await $.store.get(name));
    if (
      kept === null ||
      shellFromPage === key ||
      takenAlone.has(key) ||
      keptShellWaits.has(key)
    )
      continue;
    takenAlone.add(key);
    void postKeptShell($, thread, key, kept, kept.drawn);
  }
}

/**
 * The kept lines (`shellKeptKey`) this copy waits on to post
 * (`postKeptShell`), by key: the chat each came from, whether the other
 * copy's live turn of it may be on that chat (`drawn`), and whether a turn
 * of the window's own began there meanwhile (`left`), which ended that live
 * turn as interrupted, so its whole output is posted as `left`.
 */
const keptShellWaits = new Map<
  string,
  { thread: string; drawn: boolean; left: boolean }
>();

/**
 * Posts the turn of a shell line the plugin's store keeps, which this copy
 * never runs (`shellsRun`): at once once it ended, else once the copy that
 * runs it notes its end, read again every `SHELL_POST_RETRY_MS`, or once
 * `SHELL_RUNNING_MS` says a reload or a restart cut it off. The page's words
 * are not held meanwhile: a restart that killed the line notes no end, and
 * would hold them for the whole limit. Gone from the store meanwhile, the
 * other copy had its turn taken. `drawn`: the other copy's live turn began
 * on the chat, so a turn of the window's begun there since, or under way as
 * it is posted, ended it as interrupted, and it is posted as `left`.
 * `postShellTurn` posts it to the chat it came from, or leaves it kept while
 * that chat is not mirrored.
 */
async function postKeptShell(
  $: Engine,
  thread: string,
  key: string,
  first: KeptShell,
  drawn: boolean,
): Promise<void> {
  shellsRun.add(key);
  const keptAs = shellKeptKey(thread, key);
  const wait = { thread, drawn, left: false };
  keptShellWaits.set(key, wait);
  try {
    let kept: KeptShell | null = first;
    while (kept !== null && keptEnd(kept, await $.clock.now()) === null) {
      await new Promise<void>((done) =>
        $.clock.after(SHELL_POST_RETRY_MS, done),
      );
      kept = keptShellOf(await $.store.get(keptAs).catch(() => undefined));
    }
    if (kept === null) return;
    const end = keptEnd(kept, await $.clock.now()) ?? SHELL_CUT_OFF;
    const under = mirror?.thread === thread && mirror.turn !== null;
    postShellTurn(
      $,
      thread,
      key,
      kept.line,
      end,
      kept.left || wait.left || (drawn && under),
    );
  } finally {
    keptShellWaits.delete(key);
  }
}

/**
 * Takes a shell line from the page alone, once (`takesAlone`): devcorner
 * marked it as the person's own (`PageWords.shell`), so it runs, alone, in
 * the window's shell (`runShellLine`), never typed in for the model; or
 * devcorner refused it as the window took it (`PageWords.refused`), so it
 * runs nothing and the window says why. Either way the person's line and what
 * it came to go to the chat as a turn of its own (`commandTurn`), so it never
 * waits again and the messages after it go on. A line the plugin's store
 * keeps (`shellKeptKey`) ran already, in this copy before a reload or in
 * another: it is never run again, and its kept turn is posted once it ended.
 */
async function runPageShell($: Engine, words: PageWords): Promise<void> {
  // Held before any wait: another call that finds the page's words now must
  // not type the next one while this line starts.
  const from = mirror;
  if (from === null) return;
  // Its chat's opening took it from the store meanwhile (`postKeptShells`).
  if (takenAlone.has(words.key)) {
    void typePageWords($);
    return;
  }
  shellFromPage = words.key;
  takenAlone.add(words.key);
  heldUntil([words.key], await $.clock.now());
  if (words.shell === null) {
    const why = words.refused ?? "devcorner refused it";
    $.ui.toast(`dc: a shell line from devcorner's page was not run: ${why}`);
    postShellTurn($, from.thread, words.key, "!", {
      text: `Not run in the window: ${why}`,
      outcome: "failed",
    });
    return;
  }
  const keptAs = shellKeptKey(from.thread, words.key);
  const kept = keptShellOf(await $.store.get(keptAs).catch(() => undefined));
  // Ran in another copy: the page's words go on while it is waited for.
  // Handed again, so that copy's live turn may never have reached devcorner:
  // a turn this window begins meanwhile does not make it `left`, which would
  // leave the person's line undrawn.
  if (kept !== null) {
    if (shellFromPage === words.key) shellFromPage = null;
    void typePageWords($);
    await postKeptShell($, from.thread, words.key, kept, false);
    return;
  }
  const line = shellLine(words.shell);
  shellsRun.add(words.key);
  // The note is what keeps a reload's copy from running it again, so a line
  // that cannot be noted is not run.
  const at = await $.clock.now();
  const noted = await $.store
    .set(keptAs, { line, at, end: null, drawn: false, left: false })
    .then(
      () => true,
      () => false,
    );
  if (!noted) {
    postShellTurn($, from.thread, words.key, line, {
      text: "Not run in the window: the plugin could not note it in its store, which keeps a line from running twice.",
      outcome: "failed",
    });
    return;
  }
  $.ui.toast(
    `dc: running ${line} from devcorner's page in this window's shell`,
  );
  const live = beginShellTurn($, from, words.key, line, at);
  // Its turn is on the chat: a copy that posts it after a reload knows a
  // turn of its window's own ends it there (`postKeptShell`).
  if (live !== null)
    live.noted = $.store
      .set(keptAs, { line, at, end: null, drawn: true, left: false })
      .catch(() => undefined);
  const end = await runShellLine($, words.shell, live);
  const drawn = live !== null;
  const left = live?.left ?? false;
  // After any note of its turn, so this one is the last. Left with no end
  // when this fails: its kept turn then says it was cut off, and it is still
  // never run again.
  const endKept = (live?.noted ?? Promise.resolve())
    .then(() => $.store.set(keptAs, { line, at, end, drawn, left }))
    .catch(() => undefined);
  // Ended on the chat before any wait, so no turn of the window's begins
  // between the line's end and its turn's.
  if (live !== null && endShellTurn($, live, end, endKept)) return;
  await endKept;
  postShellTurn($, from.thread, words.key, line, end, left);
}

/**
 * A page's shell line whose turn the chat follows while it runs: the
 * mirror's turn under way (`Mirror.turn` and `Mirror.key`, the key its whole
 * post would take, `page-command-<key>`), begun as the line starts, so the
 * page draws it running (`shellMark`) and is sent its output as it prints
 * (`shellLiveParts`) in the turn's posts and beats, and ended with what it
 * came to (`endShellTurn`). The person's line and when it started, what it
 * printed so far, what the page was shown of it, how the page's Stop ends it
 * once the run started, and whether a turn of the window's own ended its turn
 * on the chat meanwhile (`leaveShellTurn`), with the store's note of that,
 * which the line's end waits for so its own note is the last.
 */
interface ShellTurn {
  id: string;
  key: string;
  line: string;
  at: number;
  mirror: Mirror;
  printed: ShellPrinted;
  live: ShellLive;
  stop: (() => void) | null;
  left: boolean;
  noted: Promise<unknown>;
  /** How many times its turn began on the chat: 1 as it started, one more each time it began again (`resumeShellTurn`). */
  begun: number;
}

/** The page's shell line whose turn the chat follows now (`ShellTurn`); null while none. */
let shellTurn: ShellTurn | null = null;

/**
 * Begins a shell line's turn on the chat as it starts (`ShellTurn`), as the
 * mirror's turn, with the person's line taking its words. Only while the
 * window runs no turn of its own, as it does not when it takes the line:
 * else null, and the line's turn is posted whole once it ended
 * (`postShellTurn`). Its first post carries the line's running mark
 * (`shellMark`), from `at`, when it started.
 */
function beginShellTurn(
  $: Engine,
  m: Mirror,
  key: string,
  line: string,
  at: number,
): ShellTurn | null {
  if (mirror !== m || m.turn !== null) return null;
  const id = `page-command-${key}`;
  openShellTurn($, m, id, [shellMark(at)], {
    text: line,
    from: "page",
    took: [key],
    images: [],
  });
  shellTurn = {
    id,
    key,
    line,
    at,
    mirror: m,
    printed: NOTHING_PRINTED,
    live: SHELL_LIVE_START,
    stop: null,
    left: false,
    noted: Promise.resolve(),
    begun: 1,
  };
  return shellTurn;
}

/** Whether a shell line's turn is still the turn its chat's mirror follows. */
const shellMirrored = (s: ShellTurn): boolean =>
  mirror === s.mirror && s.mirror.turn === s.id;

/** Keeps what a running line printed so far, and sends the page what it printed next (`text`) with the turn's next post. */
function shellPrinted(
  $: Engine,
  s: ShellTurn,
  text: string,
  printed: ShellPrinted,
): void {
  s.printed = printed;
  if (!shellMirrored(s)) return;
  const { live, parts } = shellLiveParts(s.live, text);
  s.live = live;
  if (parts.length === 0) return;
  s.mirror.parts.push(...parts);
  mirrorSoon($);
}

/**
 * Ends a shell line's turn with what it came to, as the turn's last post,
 * while it is still the turn its chat's mirror follows; then lets go of the
 * page's words, as `postShellTurn` does. Whether it did: a line whose chat
 * was turned off, taken over or given a turn of the window's own meanwhile
 * is posted whole instead. Its kept line is let go once both its post and
 * the store's note of its end (`noted`) are through.
 */
function endShellTurn(
  $: Engine,
  s: ShellTurn,
  end: ShellEnd,
  noted: Promise<unknown>,
): boolean {
  if (shellTurn === s) shellTurn = null;
  if (!shellMirrored(s)) return false;
  const m = s.mirror;
  const posting = closeShellTurn($, s, end);
  const last = m.unsent.findLast(
    (payload) => payload.turn === s.id && payload.end !== null,
  );
  const keptAs = shellKeptKey(m.thread, s.key);
  void Promise.all([posting, noted])
    .then(() => {
      if (last === undefined) return;
      if (last.taken) return $.store.delete(keptAs);
      // Let go once a later try of it, or the next copy's, is taken.
      last.kept = keptAs;
    })
    .catch(() => undefined);
  if (shellFromPage === s.key) shellFromPage = null;
  // A background agent's ask that came while the line ran is asked again in
  // a turn begun for it, as after a turn of the window's.
  void (async () => {
    if ([...asks.values()].some((one) => !one.taken)) await beginAskTurn($);
    void typePageWords($);
  })();
  return true;
}

/**
 * Ends a running line's turn on the chat as the window begins a turn of its
 * own, which would end it there as interrupted: what it printed so far, and
 * that its whole output comes in a turn of its own (`shellRunning`). That is
 * the line's turn begun again once the window's ended (`resumeShellTurn`),
 * or, for a line that ended first, its whole output posted then
 * (`postShellTurn`); either begins with the plugin's line rather than the
 * person's again (`left`, kept for a copy a reload starts). The line runs
 * on, and the page is shown no more of it while the window's turn runs.
 */
function leaveShellTurn($: Engine): void {
  const s = shellTurn;
  if (s === null || !shellMirrored(s)) return;
  s.left = true;
  void closeShellTurn($, s, shellRunning(s.printed));
  const keptAs = shellKeptKey(s.mirror.thread, s.key);
  // After the note of its turn begun, so this one is the last.
  s.noted = s.noted
    .then(() =>
      $.store.set(keptAs, {
        line: s.line,
        at: s.at,
        end: null,
        drawn: true,
        left: true,
      }),
    )
    .catch(() => undefined);
}

/**
 * Begins a running line's turn on the chat again once the window's own turn
 * that ended it there (`leaveShellTurn`) is over and the mirror runs no
 * turn, so the page marks it running again (`shellMark`, from when it
 * started), with what it printed so far and what it prints next
 * (`shellShownAgain`), and its Stop reaches it. A turn of its own each time
 * (`page-command-<key>-<n>`, `ShellTurn.begun`), since devcorner begins no
 * turn again under a key it ended, begun by the plugin's line
 * (`shellGoesOnLine`) so the person's is drawn once; it takes the line's
 * words, as its whole post would (`commandTurn`). It ends as the line ends
 * (`endShellTurn`), or is left again by the window's next turn.
 */
function resumeShellTurn($: Engine): boolean {
  const s = shellTurn;
  const m = mirror;
  if (s === null || !s.left || m !== s.mirror || m.turn !== null) return false;
  s.begun += 1;
  s.id = `page-command-${s.key}-${s.begun}`;
  const { live, parts } = shellShownAgain(s.printed);
  s.live = live;
  openShellTurn($, m, s.id, [shellMark(s.at), ...parts], {
    text: shellGoesOnLine(s.line),
    from: "harness",
    took: [s.key],
    images: [],
  });
  return true;
}

/** Makes a shell line's turn `id` the mirror's turn under way, its first post carrying `parts` (its running mark first) with its beginning, and beats it while it runs. */
function openShellTurn(
  $: Engine,
  m: Mirror,
  id: string,
  parts: MirrorPart[],
  begin: NonNullable<Mirror["begin"]>,
): void {
  m.turn = id;
  m.part = 0;
  m.parts = parts;
  beginPart($, m, id, begin);
  mirrorBeat($);
}

/**
 * Ends a shell line's turn the mirror follows with `end`, its live block
 * closed, as the turn's last post: the turn is over here before that post
 * goes, as a window turn's is, so a turn that begins meanwhile is the next
 * one's.
 */
function closeShellTurn($: Engine, s: ShellTurn, end: ShellEnd): Promise<void> {
  const m = s.mirror;
  m.parts.push(...shellLiveEnd(s.live));
  m.beat?.cancel();
  const posting = mirrorPost($, { turn: m.key, end });
  m.turn = null;
  m.key = null;
  m.next = null;
  return posting;
}

/**
 * Runs a shell line from the page in the window's own shell (`$SHELL`, else
 * `/bin/sh`), started on the line alone with Claude Code's environment, as a
 * script runs, not as an interactive terminal: no interactive rc file
 * (`~/.zshrc`, `~/.bashrc`) is read, though what a shell reads for every
 * script still is (zsh's `~/.zshenv`, the file `$BASH_ENV` names for bash).
 * In the window's folder, with nothing on its standard input, for at most
 * `SHELL_LINE_MS`, or until the page's Stop: what it printed and how it
 * ended (`shellEnd`). Its output is read as it prints and kept to what the
 * chat keeps (`keepPrinted`), and with `live` shown to the page meanwhile
 * (`shellPrinted`). A stop lets go of the run, which Claude Code answers by
 * stopping the line's whole process tree; the run's beat
 * (`SHELL_LINE_SCRIPT`) wakes this read within a second to do it, though the
 * line prints nothing.
 */
async function runShellLine(
  $: Engine,
  command: string,
  live: ShellTurn | null,
): Promise<ShellEnd> {
  const cwd = await $.session.cwd().catch(() => undefined);
  let printed = NOTHING_PRINTED;
  let stopped: "limit" | "page" | null = null;
  let run: ReturnType<Engine["process"]["spawn"]>;
  try {
    run = $.process.spawn({
      argv: shellArgv(await loginShellOf($), command),
      ...(cwd ? { cwd } : {}),
      input: "",
    });
  } catch (error) {
    // Refused: $.process is the CLI's alone.
    return shellEnd({ error: errorText(error) });
  }
  const stop = (why: "limit" | "page") => {
    stopped ??= why;
  };
  const limit = $.clock.after(SHELL_LINE_MS, () => stop("limit"));
  if (live !== null) live.stop = () => stop("page");
  try {
    for (let step = await run.next(); ; step = await run.next()) {
      if (step.done) return shellEnd({ printed, exitCode: step.value.code });
      // Its standard error carries the beat alone: the line's own is folded
      // into its output.
      if (step.value.stream === "stdout") {
        printed = keepPrinted(printed, step.value.text);
        if (live !== null) shellPrinted($, live, step.value.text, printed);
      }
      if (stopped !== null) {
        // Letting go of the run stops its process tree.
        await run.return({ code: null, signal: null });
        return shellEnd({ printed, stopped });
      }
    }
  } catch (error) {
    return stopped !== null
      ? shellEnd({ printed, stopped })
      : shellEnd({ error: errorText(error) });
  } finally {
    limit.cancel();
    if (live !== null) live.stop = null;
  }
}

/**
 * Posts a shell line's turn, whole, to the chat it came from, once the
 * window runs no turn of its own: a turn begun beside it would end that one
 * as interrupted on devcorner's side. For a line whose turn the chat did not
 * follow as it ran (`ShellTurn`), or whose turn a turn of the window's ended
 * there (`leaveShellTurn`). A mirror of the same chat that took
 * over meanwhile (a rejoin) posts it; with one of another chat, or none, the
 * plugin's store keeps it (`shellKeptKey`) until a mirror of its chat opens
 * (`postKeptShells`). Its kept line is let go once devcorner answered the
 * post. Lets go of the hold (`shellFromPage`) as it posts, then types the
 * page's words that waited. `left`: its turn began on the chat and a turn
 * of the window's ended it there (`commandTurn`).
 */
function postShellTurn(
  $: Engine,
  thread: string,
  key: string,
  line: string,
  end: ShellEnd,
  left = false,
): void {
  const m = mirror;
  if (m !== null && m.thread === thread && m.turn !== null) {
    $.clock.after(SHELL_POST_RETRY_MS, () =>
      postShellTurn($, thread, key, line, end, left),
    );
    return;
  }
  if (m !== null && m.thread === thread) {
    const whole = commandTurn(m, key, line, end, left);
    whole.kept = shellKeptKey(thread, key);
    void mirrorPost($, { whole }).catch(() => undefined);
  }
  if (shellFromPage === key) shellFromPage = null;
  void typePageWords($);
}

/**
 * The commands a window chat's page sends that reload the window's plugins:
 * `/reload-plugins`, and `/restart`, which a plugin cannot run: a
 * background session is restarted as itself by its machine's devcorner
 * service (`restartNow`), and any other window reloads its plugins.
 * src/hub/laptop-commands.ts offers them among `PAGE_BUILTINS`.
 */
const RELOADS_FROM_PAGE: ReadonlySet<string> = new Set([
  "reload-plugins",
  "restart",
]);

/**
 * What the page is told of a reload or a restart it sent, before it runs,
 * and which runs once devcorner heard that: for a background session's
 * `/restart`, that the machine's devcorner service restarts it as itself
 * (`restart`); otherwise that the window reloads its plugins and rejoins the
 * chat (`reload`), naming the plugin version it was on; for `/restart`, also
 * that the window cannot be restarted from the page and a full restart is
 * typed in it, naming its own terminal only when `backgroundHere` read it as
 * not a background session; or, where Claude Code here has no reload, what
 * to type in the window instead (none).
 */
async function reloadFromPage(
  $: Engine,
  name: string,
): Promise<{
  end: { text: string; outcome: "done" | "failed" };
  run: "reload" | "restart" | null;
}> {
  const listed = await $.command.list().catch(() => null);
  if (!listed?.some((one) => one.name === "reload-plugins"))
    return {
      end: {
        text: `Not run in the window: Claude Code there offers no /reload-plugins. Type /${name === "restart" ? "restart" : "reload-plugins"} in the window.`,
        outcome: "failed",
      },
      run: null,
    };
  if (name !== "restart")
    return {
      end: {
        text: `Reloading this window's plugins, which reconnects devcorner. The window was on plugin ${PLUGIN_VERSION}; it loads the version on disk and rejoins this chat.`,
        outcome: "done",
      },
      run: "reload",
    };
  const { background } = await backgroundHere($);
  if (background === true)
    return {
      end: {
        text: "Restarting this background session as itself: the devcorner service of this machine runs claude respawn once it is quiet, and it rejoins this chat with its whole context on the plugin on disk. Where none can, the window reloads its plugins instead.",
        outcome: "done",
      },
      run: "restart",
    };
  // A plugin cannot restart its own session, and only a background session
  // can be respawned from outside; `backgroundHere` is null when
  // `claude agents` could not say, so the words claim a terminal only on false.
  const why =
    background === false
      ? "This window runs in its own terminal, so it can't be restarted from here."
      : "This window can't be restarted from here.";
  const typed =
    background === false
      ? "A full restart can only be typed in that terminal."
      : "A full restart can only be typed in the window.";
  return {
    end: {
      text: `${why} Its plugins were reloaded instead, which reconnects devcorner (it was on plugin ${PLUGIN_VERSION}). ${typed}`,
      outcome: "done",
    },
    run: "reload",
  };
}

/**
 * How long a window waits after devcorner opened its restart before it takes
 * the restart for not done: the time the devcorner service has to take it
 * (`LAUNCH_TAKE_MS`) and to run `claude respawn` (`LAUNCH_START_MS`), and a
 * margin.
 */
export const RESTART_WAIT_MS = 75_000;

/**
 * Asks devcorner to restart this background session as itself
 * (`ChatRestart`): a revive of its own chat, which the machine's devcorner
 * service runs with `claude respawn`, never this window, whose process the
 * restart ends. Where the service cannot take it, or
 * devcorner refuses, the window reloads its plugins instead, and a toast
 * says why and the command to run.
 */
function restartNow($: Engine, thread: string, line: string): void {
  $.clock.after(0, async () => {
    const asked = await postAsYou($, chatRestartEvent(thread), {
      command: `the page's ${line}`,
      nothing: "nothing was restarted",
    });
    const body = (typeof asked === "string" ? {} : (asked.body ?? {})) as {
      state?: unknown;
      words?: unknown;
      problem?: unknown;
      error?: unknown;
    };
    if (
      typeof asked !== "string" &&
      asked.status === 200 &&
      body.state === "opening"
    ) {
      // A restart ends this process, so a window still running once the
      // service had its time was not restarted: the service did not take it, the
      // session was busy, or `claude respawn` failed. The chat's page says
      // which.
      $.clock.after(RESTART_WAIT_MS, async () => {
        if (mirror === null || mirror.thread !== thread) return;
        $.ui.toast(
          `dc: devcorner did not restart this session after the page's ${line}: its chat's page says why, so the window reloads its plugins instead: run claude respawn ${await $.session.id()} on the laptop to restart it whole`,
        );
        reloadNow($, `the page's ${line}`);
      });
      return;
    }
    const why =
      typeof asked === "string"
        ? asked
        : body.problem === "asleep" || body.problem === "no-launcher"
          ? "the devcorner service of this machine was not heard lately"
          : ([body.error, body.words].find(
              (one): one is string => typeof one === "string" && one !== "",
            ) ?? `devcorner answered ${asked.status}`);
    $.ui.toast(
      `dc: the page's ${line} found nothing here to restart this session (${why}), so the window reloads its plugins instead: run claude respawn ${await $.session.id()} on the laptop to restart it whole`,
    );
    reloadNow($, `the page's ${line}`);
  });
}

/**
 * Runs Claude Code's reload once the hook that asked has returned: this
 * copy is torn down and never sees it end. One Claude Code refuses is said
 * in the window, with what to type.
 */
function reloadNow($: Engine, asked: string): void {
  $.clock.after(0, async () => {
    try {
      await $.command.run({ command: "reload-plugins" });
    } catch (error) {
      $.ui.toast(
        `dc: ${asked} did not run (${commandRefused(error)}): type /reload-plugins`,
      );
    }
  });
}

/**
 * Runs a slash command from the page with `$.command.run`, as the person
 * would type it, when the window runs it (`pageCommandIn`, and for
 * `/plugin marketplace update <name>` a marketplace it has,
 * `marketplaceRefused`); held meanwhile
 * (`commandFromPage`), so no other call takes the page's words. A skill, a
 * plugin's command or an MCP prompt submits its prompt before the run
 * resolves and begins a turn after (Claude Code 2.1.325), which takes the
 * line as the person's, as typed words are: null then. "left" when the window
 * goes to another conversation (`switching`), which may have another chat.
 * Else what it came to, or why it did not run.
 */
async function runInWindow(
  $: Engine,
  key: string,
  command: PageCommand,
  line: string,
): Promise<CommandEnd | "left" | null> {
  const from = mirror;
  const typed: TypedPageWords = {
    keys: [key],
    thread: mirror?.thread ?? null,
    text: line,
    prompt: "",
    command: null,
    since: await $.clock.now(),
  };
  const running: NonNullable<typeof commandFromPage> = {
    name: command.name,
    typed,
    runs: false,
    switching: null,
    confirmed: false,
    cutOff: null,
  };
  commandFromPage = running;
  try {
    const found = pageCommandIn(
      command.name,
      command.args,
      await $.command.list().catch(() => null),
    );
    if ("refused" in found)
      return {
        text: `Not run in the window: ${found.refused}.`,
        outcome: "failed",
      };
    const noMarketplace =
      found.name === "plugin"
        ? await marketplaceRefused($, command.args)
        : null;
    if (noMarketplace !== null)
      return {
        text: `Not run in the window: ${noMarketplace}.`,
        outcome: "failed",
      };
    running.name = found.name;
    const now = await $.clock.now();
    if (switching > 0 || mirror !== from || from === null) return "left";
    running.cutOff = commandTurn(from, key, line, COMMAND_CUT_OFF);
    // One a newer copy took over from leaves it to that one.
    if (!(await keepOwed($)) || mirror !== from) return "left";
    wokeAt = now;
    waking = null;
    // Claude Code may ask its person to confirm a switch in the window, where
    // no hook of the plugin's sees it: the page is told once it waits.
    const dialog = CONFIRMED_BUILTINS.has(found.name)
      ? $.clock.after(COMMAND_DIALOG_MS, () => dialogOnPage($, running, line))
      : undefined;
    let end = await runOnce($, running, command.args, line);
    dialog?.cancel();
    // Its prompt was handed over: the turn it begins takes the line, whether
    // that turn began before the run resolved or begins after it.
    if (typed.prompt !== "") return null;
    wokeAt = null;
    if (running.switching !== null)
      end = await switchOnPage($, key, line, running.switching, () => {
        running.confirmed = true;
        return runOnce($, running, command.args, line);
      });
    return end;
  } finally {
    commandFromPage = null;
  }
}

/** What a command from the page came to, as its turn's end says it. */
type CommandEnd = { text: string; outcome: "done" | "failed" };

/**
 * Runs a command from the page once, as `runInWindow` found it: what it came
 * to, or why it did not run. A skill's prompt the `prompt.submit` hook handed
 * over as the page's line, then refused (a later hook blocked it), begins no
 * turn to take it: left handed over, it would hold the page's words and take
 * the next turn begun in the window for this line.
 */
async function runOnce(
  $: Engine,
  running: NonNullable<typeof commandFromPage>,
  args: string,
  line: string,
): Promise<CommandEnd> {
  running.runs = true;
  try {
    const fast = fastSet(running.name, args);
    if (fast !== null) return await runFast($, args, fast, line);
    const ran = await $.command.run({
      command: running.name,
      ...(args === "" ? {} : { args }),
    });
    // The effort is known only from a model call (`turn.step`), so the one
    // `/effort` set is what the chat's head is told now, with this post.
    windowEffort = effortSet(running.name, args) ?? windowEffort;
    return { text: commandOutcome(line, ran), outcome: "done" };
  } catch (error) {
    // Handed over and no turn took it: no turn will, so its end says why.
    if (typedFromPage === running.typed) {
      typedFromPage = null;
      running.typed.prompt = "";
      void keepOwed($);
    }
    return {
      text: `Not run in the window: ${commandRefused(error)}.`,
      outcome: "failed",
    };
  } finally {
    running.runs = false;
  }
}

// ---- A page command Claude Code asks to confirm ----
//
// `/model` and `/effort` switch what the window's next request runs on, and
// with a prompt cache still warm Claude Code asks its person in the window
// first, since the switch re-reads the whole conversation uncached
// ("Switch model?", "Yes, switch to <model>" or "No, go back"). Sent from the
// page, that dialog would wait in a window nobody watches. A model switch
// raises Claude Code's PreModelSwitch hook before its dialog, whose answer
// decides it: allow switches with no dialog, deny cancels. That hook times
// out after 30 s, so it never waits on the page: it holds the switch back
// (`commandFromPage.switching`) and the page is asked in the command's own
// turn, with the window's two choices (`switchOnPage`), and a yes runs the
// command again, which the hook then lets through. A switch with nothing
// cached goes at once. Where no hook reaches the dialog (`/effort`'s, or a
// Claude Code with no PreModelSwitch), a command still running after
// `COMMAND_DIALOG_MS` is said on the page as waiting at the laptop
// (`dialogOnPage`), never a silent wait.

/**
 * The built-ins of `PAGE_BUILTINS` Claude Code may keep waiting in the window
 * before they run: `/model` and `/effort` on a confirm; `/fast` on what is not
 * known, since `/fast off` asked nothing where it was tried (Claude Code
 * 2.1.354, on no account with Fast).
 */
const CONFIRMED_BUILTINS: ReadonlySet<string> = new Set([
  "model",
  "effort",
  "fast",
]);
/** How long a page's `/model`, `/effort` or `/fast` may run before the page is told it waits in the window: each ends at once unless Claude Code keeps it waiting (`CONFIRMED_BUILTINS`). */
export const COMMAND_DIALOG_MS = 3_000;
/** The page's answer to a switch held back that keeps the window's model, as Claude Code's dialog words it. */
export const SWITCH_NO = "No, go back";

/** A model switch the window's PreModelSwitch hook held back for its person's word on the page: from and to which model, and how many tokens of context it re-reads. */
interface ModelSwitch {
  from: string;
  to: string;
  tokens: number;
}

/**
 * The switch a PreModelSwitch hook's input names, held back to ask the page,
 * or null when the window would not ask: nothing cached to lose, or a model
 * it does not name.
 */
function switchToAsk(input: unknown): ModelSwitch | null {
  const raw = (input ?? {}) as Record<string, unknown>;
  if (raw.prompt_cache_warm !== true || typeof raw.to_model !== "string")
    return null;
  return {
    from: typeof raw.from_model === "string" ? raw.from_model : "",
    to: raw.to_model,
    tokens:
      typeof raw.context_tokens === "number" && raw.context_tokens > 0
        ? Math.round(raw.context_tokens)
        : 0,
  };
}

/** The page's ask for a switch held back, in Claude Code's own words and with its two choices. */
function switchAsk(sw: ModelSwitch): Ask {
  const tokens =
    sw.tokens > 0 ? ` (about ${sw.tokens.toLocaleString("en-US")} tokens)` : "";
  return {
    kind: "question",
    questions: [
      {
        header: "Switch model?",
        question: `This conversation is cached for the current model${sw.from === "" ? "" : `, ${sw.from}`}. Switching to ${sw.to} means the full history gets re-read${tokens}: your next response will be slower and use more tokens.`,
        options: [
          { label: `Yes, switch to ${sw.to}`, description: "" },
          { label: SWITCH_NO, description: "" },
        ],
        multi: false,
      },
    ],
    windowOnly: false,
  };
}

/**
 * Asks the page about a switch the PreModelSwitch hook held back, in the
 * command's own turn, and makes it on a yes (`again`); what it came to. No
 * answer, as the page stopped it or the mirror ended, switches nothing.
 */
async function switchOnPage(
  $: Engine,
  key: string,
  line: string,
  sw: ModelSwitch,
  again: () => Promise<CommandEnd>,
): Promise<CommandEnd> {
  const kept = `Not switched: the window stays on ${sw.from || "its model"}.`;
  // Its turn may have begun already, for a dialog hold the hooks beneath
  // were slow enough to raise (`dialogOnPage`): the ask takes its place.
  const begun =
    askTurn?.id === `page-command-${key}` && mirror?.turn === askTurn.id;
  if (!begun && !(await beginAskTurn($, { key, line })))
    return {
      text: `Not run in the window: Claude Code asks there to confirm it, as the switch re-reads the whole conversation. Type ${line} in the window.`,
      outcome: "failed",
    };
  endHold($, `dialog-${key}`);
  const id = `switch-${key}`;
  const page = openAsk($, id, switchAsk(sw), null);
  void holdForPage($, id);
  const answer = await page;
  const chosen =
    answer !== null && "answers" in answer ? answer.answers[0]?.[0] : undefined;
  if (chosen === undefined) {
    closeAsk($, id, "expired");
    return { text: kept, outcome: "done" };
  }
  closeAsk($, id, { by: "page", said: chosen });
  return chosen === SWITCH_NO ? { text: kept, outcome: "done" } : again();
}

/**
 * Tells the page that a command of `CONFIRMED_BUILTINS` it sent still runs
 * once `COMMAND_DIALOG_MS` passed, so Claude Code waits on its person in the
 * window: a dialog hold in the command's own turn, which ends as the command
 * does (`runPageCommand`). Only while that command still runs, checked with
 * no wait before its turn begins, so a command that ended meanwhile, posted
 * whole, begins none.
 */
async function dialogOnPage(
  $: Engine,
  running: NonNullable<typeof commandFromPage>,
  line: string,
): Promise<void> {
  const key = running.typed.keys[0]!;
  if (commandFromPage !== running || !(await beginAskTurn($, { key, line })))
    return;
  const held: HeldCall = {
    id: `dialog-${key}`,
    turn: mirror!.turn!,
    hold: {
      kind: "dialog",
      tool: `/${running.name}`,
      label:
        running.name === "fast"
          ? `Claude Code has not finished ${line} and may be asking something there`
          : `Claude Code asks there to confirm ${line}, as the switch re-reads the whole conversation`,
      background: false,
    },
    told: false,
    timer: null,
  };
  holds.set(held.id, held);
  tellHold($, held);
}

/**
 * What an opening's answer gives: the chat, its page and how to resume it.
 * A window that mirrored no chat before (`/dc chat`, `/dc continue`, a
 * rejoin after a restart, a resume or a reload) is told where its replies
 * are read (`instructWindow`) as its mirroring begins. An answer that comes
 * once the window left the conversation it was asked in (`of`) only names the
 * chat as that one's.
 */
async function mirrorOpened(
  $: Engine,
  posted: { status: number; body: unknown },
  nothing: string,
  commands: WindowCommand[] | undefined,
  background: boolean | null,
  of: Stay,
): Promise<string> {
  const body = (posted.body ?? {}) as {
    chat?: { thread?: unknown; machineName?: unknown };
    url?: unknown;
    resume?: unknown;
    started?: unknown;
    movedFrom?: unknown;
    error?: unknown;
  };
  if (posted.status !== 200 || typeof body.chat?.thread !== "string") {
    return `dc: ${typeof body.error === "string" ? body.error : `devcorner did not answer, so ${nothing}.`}`;
  }
  const id = body.chat.thread;
  // Said of the conversation that asked, whatever the window runs by now: it
  // is where devcorner has the chat, and where the page says to resume it.
  void nameChat($, of.conversation, id);
  // A turn that began in the copy before this one goes on in this one.
  const under = await read($, turn).catch(() => null);
  if (under !== null) await mirrorOfTurn($, under);
  const left = leftOwing.get(id);
  if (of !== stay && left !== undefined) {
    // devcorner has it bound to that conversation now: what the window owes
    // the chat goes under it.
    left.conversation = of.conversation;
    left.generation = GENERATION;
    left.waits = undefined;
    void mirrorPost($, { retry: true, of: left }).catch(() => undefined);
  }
  if (of !== stay)
    return `dc: window chat ${id} stays with the conversation this window left. /resume it to go on there.`;
  of.settled = true;
  of.due = false;
  of.source = null;
  of.starting = false;
  const began = mirror === null;
  // What the window owes this chat goes first (`leftOwing`); nothing of
  // another it mirrored before goes into this one.
  const before = mirror?.thread === id ? mirror : left;
  leftOwing.delete(id);
  before?.retry?.cancel();
  // Turns that waited for another chat of this conversation were said before
  // this one, whose opening sends the conversation so far.
  for (const one of [...leftOwing.values()])
    if (one.conversation === of.conversation)
      noChatCame($, one.thread, of.conversation);
  // The turn under way goes on: a call of it that runs ends in this mirror.
  const goesOn = before && under !== null && before.turn === under;
  const calls = goesOn ? [...mainCalls] : [];
  const outputs = goesOn ? [...callOutputs] : [];
  leaveMirror();
  for (const id of calls) mainCalls.add(id);
  for (const [id, tool] of outputs) callOutputs.set(id, tool);
  // What hears for the window from here on names the chat, which is what
  // keeps it online: a socket says so only as it opens, and a hold
  // already out names no chat, so devcorner tells it nothing of the chat's
  // words until it runs out. So the asking starts again below, once the chat
  // is mirrored, whatever had the window before: a running helper (stopped
  // here, it hands nothing back as one that ends does), a hold without the
  // chat (a newer hold makes its answer count for nothing), or the poll's
  // timer after a hold that failed or answered at once. Left to any of them,
  // the chat's first words wait up to a minute, or until the window's next
  // turn. Only a helper stopped before its child started is left alone: its
  // caller goes on to hold, as `listen` answers false, which starts the next.
  const starting = listener !== null && listener.running !== true;
  stopListening();
  mirror = {
    ...newMirror(of.conversation, id, GENERATION),
    background,
    commandsSent: commands === undefined ? null : JSON.stringify(commands),
    ...(before && { sending: before.sending, unsent: before.unsent }),
    ...(goesOn && turnIn(before)),
  };
  const showing = mirror;
  stoppingForMove = false;
  // The chat is this session's again: what is sent here is asked.
  if (leaving !== null) {
    leaving.taking = false;
    void keepLeaving($);
  }
  if (showing.turn !== null) mirrorBeat($);
  // The page's words those posts take are never typed again before they went.
  for (const { begin, join } of [...mirror.unsent, { ...mirror, join: [] }])
    for (const key of [...(begin?.took ?? []), ...join])
      handedFromPage.add(key);
  // A hold put off before (one that failed or answered at once while no chat
  // was mirrored) would put off the chat's, which is what keeps it online.
  holdAfter = 0;
  // Only where the asking runs at all (`startAsking`): never in a plain -p
  // run, which a resume's rejoin opens too.
  // `askAfter` is not waited out, as `startAsking` does: a launched session's
  // first hold is refused before devcorner knows its conversation, and that
  // refusal's backoff is what the opening is here to get past. The ask costs
  // one status read.
  if (!starting && (await draws($).catch(() => false))) askIn($, 0, true);
  // A rejoin the window's memory waited on is settled by any chat opened.
  void update($, rejoining, () => null).catch(() => undefined);
  void update($, laptop, () => ({
    thread: id,
    url: typeof body.url === "string" ? body.url : null,
    reconnecting: false,
  })).catch(() => undefined);
  if (began) await instructWindow($, id);
  void postKeptShells($, id).catch(() => undefined);
  void rulesAgain($, showing).catch(() => undefined);
  // One look, whether or not the opening's answer named any words. devcorner
  // hands a chat's words in the answer of every post until a turn of the
  // window takes them, and a window's opening is often the first post after
  // the words were handed to a copy that is gone (a reload, a restart, a chat
  // moved from another window): that post's answer cleared their mark, so
  // nothing else tells the copy that mirrors now of them.
  void mirrorPost(
    $,
    mirror.unsent.length > 0
      ? { retry: true }
      : mirror.begin !== null
        ? {}
        : { look: true },
  ).catch(() => undefined);
  // The copy this one replaced may have a rejoin on its way still, heard
  // after this one's: a post finds out, and takes the chat back
  // (`takeChatBack`), where an idle window would post none.
  if (replacedOne && began)
    $.clock.after(MIRROR_BEAT_MS, () => {
      if (mirror === showing) void mirrorPost($, { look: true });
    });
  return [
    `dc: ${body.started === true ? "This window is now" : "This window mirrors"} window chat ${id}${typeof body.url === "string" ? `: ${body.url}` : "."}`,
    typeof body.movedFrom === "string"
      ? `It moved here from ${body.movedFrom}, which no longer mirrors it.`
      : null,
    "Your words there are typed in here as yours while the window is idle; its replies stream there. /dc chat off stops it.",
    `Another window continues it with /dc continue ${id}${typeof body.resume === "string" ? `; this exact session, ${body.resume}` : ""}.`,
    background === true ? PAUSE_LINE : null,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

/**
 * Said in a background session's first line as it begins or takes up its
 * window chat (`mirrorOpened`), as devcorner's page says it on a launch's
 * card and the chat's panel: Claude Code pauses a background session left
 * idle, devcorner brings it back when its person comes to the chat, and a pin
 * in agent view keeps it from being paused for idling.
 */
export const PAUSE_LINE =
  "Claude Code pauses this background session when it sits idle; devcorner brings it back when you open or write to its chat, through the devcorner service on this machine. To keep it running, pin it: in claude agents, select it and press Ctrl+T.";

/** What Claude Code's own list says of this window. */
interface ListedWindow {
  /**
   * Whether it is a background session (`kind` `background`; any other kind
   * reads as a window, so a kind Claude Code adds later never holds a watched
   * window's dialog blank): a window chat whose window is one can be revived
   * from its page once Claude Code parks it, and a background session's
   * subagent asks wait for the page. Null when it could not be read.
   */
  background: boolean | null;
  /** The id Claude Code lists that background session by, which stays as a `/clear`, a `/resume` or a `/branch` changes its conversation, and by which alone it is attached to and brought back; null for a window, or when it could not be read. */
  agent: string | null;
  /** That background session's process, which Claude Code keeps a record of (`processNow`); null for a window, or when it could not be read. */
  pid: number | null;
}

/** What `claude agents --json` says of the session whose conversation is `id`. */
export function listedWindow(printed: string, id: string): ListedWindow {
  const found = agentsListed(printed)?.find((one) => one.sessionId === id);
  const background =
    typeof found?.kind === "string" ? found.kind === "background" : null;
  return {
    background,
    agent: background && typeof found?.id === "string" ? found.id : null,
    pid: background && typeof found?.pid === "number" ? found.pid : null,
  };
}

/** How long `claude agents --json` may take as a chat opens, which waits on it. */
const AGENTS_READ_MS = 5_000;

/**
 * Whether this window is a background session of the machine, and which, as a
 * chat's opening tells devcorner (`ChatOpen`'s `background`, `agent`), read
 * from `claude agents --json`; null when it cannot be read, which keeps what
 * the same session told devcorner before and leaves the mirror treating the
 * session as a window (`Mirror.background`).
 */
async function backgroundHere($: Engine): Promise<ListedWindow> {
  const unread = { background: null, agent: null, pid: null };
  try {
    const id = await $.session.id();
    const ran = await $.process.run(["claude", "agents", "--json"], {
      timeoutMs: AGENTS_READ_MS,
    });
    return ran.exitCode === 0 ? listedWindow(ran.stdout, id) : unread;
  } catch {
    return unread;
  }
}

/** A launch's number in `/dc chat` or `/dc continue`'s words (`--launch N`), and the words without it. */
export function launchArg(words: string): {
  launch: string | null;
  rest: string;
} {
  const found = /(?:^|\s)--launch\s+(\d+)(?=\s|$)/.exec(words);
  if (found === null) return { launch: null, rest: words };
  return {
    launch: found[1]!,
    rest: `${words.slice(0, found.index)} ${words.slice(found.index + found[0].length)}`
      .replace(/\s+/g, " ")
      .trim(),
  };
}

/**
 * Whether devcorner refused a launch's join: a 4xx other than 408 and 429,
 * which say to ask again rather than that the join is over.
 */
function refusedJoin(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

/** /dc chat [title] and /dc chat off. */
async function chatHere($: Engine, words: string): Promise<string> {
  // A session a launch started names it, and the chat it begins joins it.
  const { launch, rest } = launchArg(words.trim());
  const arg = rest;
  if (arg === "off") {
    if (mirror === null) {
      const coming = await chatToCome($, stay);
      return coming === null
        ? "dc: this window mirrors no window chat."
        : `dc: window chat ${coming} is still on its way back to this window, as devcorner has not answered yet, so it was not turned off. What is said here goes to its page once it is back; /dc chat off turns it off then.`;
    }
    const thread = mirror.thread;
    const posted = await postAsYou($, chatCloseEvent(thread), {
      command: "/dc chat off",
      nothing: "it was not turned off",
    });
    if (typeof posted === "string") return posted;
    void nameChat($, mirror?.conversation, null);
    stopMirror($, null);
    return posted.status === 200
      ? `dc: window chat ${thread} is off: nothing more is mirrored. /dc continue ${thread} turns it on again.`
      : `dc: ${(posted.body as { error?: string } | null)?.error ?? "devcorner did not turn it off."}`;
  }
  const of = stay;
  // Read beside the rest, so its process never adds to the opening's wait.
  const reading = backgroundHere($);
  const cwd = await $.session.cwd().catch(() => undefined);
  const commands = await windowCommands($);
  const bound = await boundNow($);
  const posted = await postAsYou(
    $,
    chatOpenEvent({
      title: arg,
      launch,
      bound,
      history: exchanges,
      runsOn: await windowModel($),
      commands,
      where: await windowWhere($),
      repo: cwd
        ? ((await repoIn($, cwd).catch(() => undefined)) ?? null)
        : null,
      ...(await reading),
    }),
    { command: "/dc chat", nothing: "no window chat was opened" },
    of.conversation,
  );
  if (typeof posted === "string") return posted;
  if (posted.status === 200) await keepOpenedAt($, of, posted.body);
  const said = await mirrorOpened(
    $,
    posted,
    "no window chat was opened",
    commands,
    (await reading).background,
    of,
  );
  await endRefused($, of, launch, posted.status, null);
  return launch === null ? withRename(said, posted) : said;
}

/**
 * The line that names a chat's session as a launch names it (`<title> ·
 * me-k3`), so agent view, `claude attach me-k3` and `claude --resume` find it
 * by the chat's id: Claude Code gives a plugin no call that renames its
 * session, so the person runs `/rename` once. A session a launch started
 * was named as it started, and is not asked.
 */
export function renameLine(name: string): string {
  return `To find this session by the chat's id in agent view and with claude attach, name it once: /rename ${name}`;
}

/** An opening's words with `renameLine` after them, when the chat opened and devcorner named its session. */
function withRename(
  said: string,
  posted: { status: number; body: unknown },
): string {
  const name = (posted.body as { name?: unknown } | null)?.name;
  return posted.status === 200 && typeof name === "string" && name !== ""
    ? `${said}\n${renameLine(name)}`
    : said;
}

/** /dc continue <id> [--takeover]: an existing window chat continued in this window. */
async function continueHere($: Engine, words: string): Promise<string> {
  // A session a launch started names it: the move it joins.
  const { launch, rest } = launchArg(words.trim());
  const parts = rest.split(/\s+/).filter(Boolean);
  const takeover = parts.includes("--takeover");
  const thread = parts.find((p) => p !== "--takeover");
  if (!thread)
    return "dc: name the window chat to continue here, as /dc continue me-k3.";
  const of = stay;
  const reading = backgroundHere($);
  const cwd = await $.session.cwd().catch(() => undefined);
  const commands = await windowCommands($);
  const bound = await boundNow($);
  const posted = await postAsYou(
    $,
    chatContinueEvent({
      thread,
      takeover,
      launch,
      bound,
      runsOn: await windowModel($),
      commands,
      where: await windowWhere($),
      repo: cwd
        ? ((await repoIn($, cwd).catch(() => undefined)) ?? null)
        : null,
      ...(await reading),
    }),
    { command: "/dc continue", nothing: "nothing was continued" },
    of.conversation,
  );
  if (typeof posted === "string") return posted;
  if (posted.status === 200) await keepOpenedAt($, of, posted.body);
  const said = await mirrorOpened(
    $,
    posted,
    "nothing was continued",
    commands,
    (await reading).background,
    of,
  );
  await endRefused($, of, launch, posted.status, thread);
  await briefWindow($, posted.body);
  return launch === null ? withRename(said, posted) : said;
}

/**
 * Adds a row the model reads, and the person does not see, to this window's
 * conversation, or to subagent `agentId`'s (`$.session.append`): null once
 * it is kept, else why not.
 */
async function addRow(
  $: Engine,
  text: string,
  agentId?: string,
): Promise<string | null> {
  try {
    const kept = await $.session.append({
      message: { type: "user", content: [{ type: "text", text }] },
      ...(agentId === undefined ? {} : { agentId }),
    });
    return kept.deny ?? null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/**
 * Tells the model where its replies are read (`LAPTOP_CHAT_INSTRUCTION`) as
 * its mirroring of window chat `thread` begins, as a row of its conversation.
 * Where the row cannot be added, the person is told, since the model goes on
 * without it.
 */
async function instructWindow($: Engine, thread: string): Promise<void> {
  const why = await addRow($, LAPTOP_CHAT_INSTRUCTION);
  if (why !== null)
    $.ui.toast(
      `dc: how to write for ${thread} did not reach this window: ${why}`,
    );
}

/**
 * Hands the model the briefing devcorner answered a `/dc continue` with,
 * once the chat moved here from another window, as a row of its
 * conversation (`$.session.append`), and toasts it: the chat's summary,
 * where that window left its folder, and its last exchanges, so this
 * window's next turn knows what the chat was doing. None for a chat that
 * did not move. Where the row cannot be added, the person is told, since
 * the model goes on without it.
 */
async function briefWindow($: Engine, body: unknown): Promise<void> {
  const answer = (body ?? {}) as {
    briefing?: unknown;
    chat?: { thread?: unknown };
  };
  if (typeof answer.briefing !== "string" || answer.briefing === "") return;
  const id =
    typeof answer.chat?.thread === "string" ? answer.chat.thread : "the chat";
  const why = await addRow($, answer.briefing);
  $.ui.toast(
    why === null
      ? `dc: this window was briefed on ${id} from its summary`
      : `dc: ${id}'s briefing did not reach this window: ${why}`,
  );
}

/**
 * devcorner has the conversation this window runs not open, says the answer to
 * a hold sent after the start of `of` was told again `tells` times: it is told
 * once more, the window listens at once, and a window that shows no chat asks
 * for the conversation's. One told `MIRROR_TRIES` times is asked for at the
 * holds' own pace from then on.
 */
async function openAgain($: Engine, of: Stay, tells: number): Promise<void> {
  if (of !== stay || !of.arrived || of.starting) return;
  if (!(await tellStart($, of, tells)) || of !== stay) return;
  if (of.tells > MIRROR_TRIES) return;
  listenAfter = 0;
  holdFailures = 0;
  holdAfter = 0;
  askIn($, 0, true);
  await (of.due ? rejoinDue($) : takeFreed($));
}

/** How long a rejoin waits for one of the same chat an earlier stay has on its way, at most. */
const REJOIN_ORDER_WAIT_MS = 2_000;
/** The rejoins on their way, each of a stay and a chat, until devcorner answered or could not be reached. */
const rejoinsOut = new Set<{
  of: Stay;
  thread: string;
  answered: Promise<unknown>;
}>();

/** The chat the window's own memory names for the next copy of the plugin or the next conversation: the one its row shows, or one no rejoin settled yet (`rejoining`). */
async function remembered($: Engine): Promise<string | null> {
  const [row, due] = await Promise.all([
    read($, laptop).catch(() => null),
    read($, rejoining).catch(() => null),
  ]);
  return row?.thread ?? due;
}

/**
 * The chat that goes along from `conversation`, whose stay `left` ends, to
 * the window's next, if that one has none: the one it showed, or, when it
 * ended before devcorner settled that, the one it was to show, which is its
 * own before the one that came along to it. None from a conversation settled
 * to show none.
 */
async function passedOn(
  $: Engine,
  left: Stay,
  shown: string | null,
  conversation: string,
): Promise<string | null> {
  if (shown !== null || left.settled) return shown;
  // Read at once, before the conversation's `$.state` goes with it.
  const memory = remembered($);
  const own = await $.store.get(mirroredKey(conversation)).catch(() => null);
  return typeof own === "string" ? own : ((await left.along) ?? memory);
}

/**
 * Whether Claude Code came back and left the conversation's last turn where
 * it was cut off (`leftThere`), with none begun since. Its chat's rejoin says
 * so, before any later turn can be told to that chat, so devcorner never
 * takes another turn for it.
 */
async function leftHere($: Engine, of: Stay): Promise<boolean> {
  if (of.reloaded) return false;
  try {
    const rows = await $.session.messages({ as: "api" });
    return leftThere(rows) && (await read($, turn)) === null;
  } catch (error) {
    $.ui.log(
      `devcorner could not read whether this conversation left its last turn: ${errorText(error)}`,
      { to: "debug" },
    );
    return false;
  }
}

/**
 * What a rejoin of chat `thread` says, with what its opening then keeps:
 * what the window runs on and where it works now, which a resume may have
 * changed (`--model`, a worktree), so the chat's head says them from the
 * rejoin rather than its next turn, and the commands it has now. A revived
 * background session says it is one again, so it can be revived once more
 * when Claude Code parks it next.
 */
async function rejoinAsk(
  $: Engine,
  of: Stay,
  thread: string,
  windowKept: boolean,
) {
  const reading = backgroundHere($);
  const commands = await windowCommands($);
  const says = {
    thread,
    bound: await boundTo($, of),
    windowKept,
    runsOn: await windowModel($),
    commands,
    where: await windowWhere($),
    left: await leftHere($, of),
  };
  const { background, agent } = await reading;
  return {
    event: chatRejoinEvent({ ...says, background, agent }),
    commands,
    background,
  };
}

/** Asks a rejoin of chat `thread` for the stay `of`, in the conversation `id`: on its way (`rejoinsOut`) until devcorner answered, or could not be reached. */
async function askRejoin(
  $: Engine,
  of: Stay,
  thread: string,
  event: ReturnType<typeof chatRejoinEvent>,
  id: string | null,
): Promise<{ status: number; body: unknown } | string> {
  const answered = postAsYou(
    $,
    event,
    { command: "the window chat's rejoin", nothing: "it was not rejoined" },
    id,
  );
  const out = { of, thread, answered: answered.catch(() => null) };
  rejoinsOut.add(out);
  return answered.finally(() => rejoinsOut.delete(out));
}

/**
 * Which chat a conversation has, for every way one begins in a window: the
 * plugin's load, a reload, `claude --resume`, a `/clear`, a `/resume` and a
 * `/branch`. It has the chat it last showed, which the plugin's store names
 * (`mirroredKey`, set by `mirrorOpened`), whatever the window showed before.
 * Only one with none takes along the chat its window showed (`Stay.along`). A
 * conversation left names its chat still, so a window that comes back to it,
 * or opens it anew, shows that one; one whose chat went on in another
 * conversation of the same window brings it back by the window's key.
 *
 * It is rejoined quietly, for the stay it was asked in alone (`Stay`), and
 * after any rejoin of the same chat an earlier stay still has on its way, so
 * devcorner takes them in the window's order. Refused with a code, the chat
 * stays where it is: one another window holds is this conversation's still,
 * and the window shows none; one turned off, ended or moved off this machine
 * is forgotten here. One devcorner has the conversation not open for, since it
 * was out of reach as it began, or since another window's end closed it,
 * is told its start first (`tellStart`). Any other failure, devcorner down
 * among them, tries again a few times, then once devcorner answers
 * (`rejoinDue`), and keeps the chat for the next start: in the store, or for
 * the window's, in its `rejoining`, which outlives a reload.
 */
function rejoinMirror(
  $: Engine,
  of: Stay,
  kept: string | null,
  tries = 1,
): Promise<void> {
  const asking = rejoinOnce($, of, kept, tries).finally(() => {
    if (of.asking === asking) of.asking = null;
  });
  return (of.asking = asking);
}

/** One try of `rejoinMirror`; `told` once it told the conversation's start. */
async function rejoinOnce(
  $: Engine,
  of: Stay,
  kept: string | null,
  tries: number,
  told = false,
): Promise<void> {
  if (mirror !== null || of !== stay) return;
  // A copy a reload replaced never binds the chat back to itself: a retry
  // of its rejoin still runs after the reload.
  if (await superseded($)) return;
  const id = of.conversation ?? (await $.session.id());
  const saved = await $.store.get(mirroredKey(id));
  const thread = typeof saved === "string" ? saved : kept;
  if (thread === null) {
    of.settled = true;
    of.due = false;
    return;
  }
  const byWindow = typeof saved !== "string";
  const { event, commands, background } = await rejoinAsk(
    $,
    of,
    thread,
    byWindow,
  );
  const before = [...rejoinsOut].filter(
    (one) => one.of !== of && one.thread === thread,
  );
  if (before.length > 0)
    await answerOf(
      $,
      Promise.all(before.map((one) => one.answered)),
      REJOIN_ORDER_WAIT_MS,
    );
  if (mirror !== null || of !== stay) return;
  const { tells } = of;
  const posted = await askRejoin($, of, thread, event, id);
  if (typeof posted !== "string") await keepOpenedAt($, of, posted.body);
  if (typeof posted !== "string" && posted.status === 200) {
    // A copy a reload replaced meanwhile leaves the chat to the newer copy,
    // and one the turn's own try took back stays as that left it.
    const replaced = await superseded($);
    if (of !== stay || (mirror === null && !replaced))
      await mirrorOpened(
        $,
        posted,
        "it was not rejoined",
        commands,
        background,
        of,
      );
    return;
  }
  if (of !== stay || (await superseded($))) return;
  if (typeof posted !== "string") {
    const { code, unopened } = (posted.body ?? {}) as {
      code?: unknown;
      unopened?: unknown;
    };
    if (
      unopened === true &&
      !told &&
      !of.starting &&
      (await tellStart($, of, tells))
    )
      return rejoinOnce($, of, kept, tries, true);
    if (posted.status === 409 && typeof code === "string") {
      const over = !byWindow && code !== "laptop-detached";
      const instead = over && kept !== thread ? kept : null;
      noChatCame($, thread, id, instead);
      if (over) await nameChat($, id, null);
      if (instead !== null) return rejoinOnce($, of, instead, 1, told);
      of.settled = true;
      of.due = false;
      of.source = null;
      await update($, rejoining, () => null).catch(() => {});
      return;
    }
  }
  of.due = true;
  if (tries < MIRROR_TRIES)
    $.clock.after(MIRROR_RETRY_MS, () => {
      if (of === stay) void rejoinDue($, tries + 1);
    });
}

/**
 * devcorner answered this window: the chat of its conversation that it could
 * not be asked for (`Stay.due`) is asked for once more, after a rejoin that is
 * on its way. Called where an answer comes anyway (a Status, a held request, the
 * window's sockets open, a turn that begins), so nothing asks on a timer of
 * its own.
 */
async function rejoinDue($: Engine, tries = MIRROR_TRIES): Promise<void> {
  const of = stay;
  if (!of.due) return;
  const kept = (await of.along) ?? (await remembered($));
  while (of.asking !== null) await of.asking.catch(() => {});
  if (of.due && of === stay)
    await rejoinMirror($, of, kept, tries).catch(() => {});
}

/**
 * Tells devcorner again that the conversation of the stay `of` began, as its
 * SessionStart hook did when devcorner could not be reached. What that start
 * gives the model comes with the answer, and is handed over as a row, since
 * the hook had none to give. Once for all that ask for it at a time, and for
 * none that heard its word before the last telling, their `tells`. Whether
 * devcorner took it.
 */
async function tellStart($: Engine, of: Stay, tells: number): Promise<boolean> {
  if (of.telling === null && of.tells !== tells) return true;
  return (of.telling ??= startAgain($, of).finally(() => {
    of.telling = null;
  }));
}

/** One telling of `tellStart`. */
async function startAgain($: Engine, of: Stay): Promise<boolean> {
  try {
    const held = await tokenOf($);
    if (!held) return false;
    const cwd = await $.session.cwd();
    const [repo, branch, session] = await Promise.all([
      // A folder of no repo is said so; one git could not read is left out.
      repoIn($, cwd).then(
        (name) => name ?? "",
        () => null,
      ),
      branchIn($, cwd).catch(() => null),
      claimOf($),
    ]);
    const res = await postEvent(
      $,
      held.token,
      startAgainEvent(of.source ?? "resume"),
      of.conversation,
      {
        ...(repo === null ? {} : { "X-Devcorner-Repo": repo }),
        "X-Devcorner-Branch": branch ?? "",
        ...(session === null ? {} : { "X-Devcorner-Claim": session }),
        ...(directed && {
          "X-Devcorner-Idle-Wakes": directed.wakes ? "1" : "0",
        }),
      },
    );
    if (res.status !== 200) return false;
    of.tells += 1;
    of.source = null;
    if (of !== stay) return true;
    const { hookSpecificOutput } = JSON.parse(res.text) as {
      hookSpecificOutput?: { additionalContext?: unknown };
    };
    const given = hookSpecificOutput?.additionalContext;
    if (typeof given === "string" && given !== "") await addRow($, given);
    return true;
  } catch (error) {
    $.ui.log(
      `devcorner could not be told that this conversation began: ${errorText(error)}`,
      { to: "debug" },
    );
    return false;
  }
}

/**
 * How long the page's words typed in may wait for their turn (behind a
 * command, a turn or a reload) before that turn asks devcorner whether the
 * chat is still this window's: one its person opened on the conversation
 * meanwhile has it, is handed the words too, and asks them.
 */
const WORDS_WAITED_MS = 1_000;
/**
 * A turn begins in a conversation whose chat is not known yet: a
 * background session devcorner restarted (`claude respawn`), whose start's
 * rejoin is still on its way as the wake that brought it back begins its
 * turn, or was dropped on the way, or a prompt sent right after a `/clear`.
 * The chat is taken back first, one try waited on for at most
 * `HOOK_WAIT_MS`, so the turn is the chat's as it would have been
 * awake, rather than running where the page never sees it. Once a stay, and
 * again while devcorner could not be asked for it (`Stay.due`): a chat its
 * later turns are refused stays as that refusal left it.
 */
async function rejoinForTurn($: Engine): Promise<void> {
  const of = stay;
  const back = async (): Promise<null> => {
    await of.beginning;
    if (of !== stay || of.settled || (of.tried && !of.due)) return null;
    of.tried = true;
    const kept = (await of.along) ?? (await remembered($));
    await rejoinMirror($, of, kept, MIRROR_TRIES);
    return null;
  };
  await answerOf($, back(), HOOK_WAIT_MS);
}

/**
 * Whether the page's words, about to begin their turn, were said to another
 * chat than the one this conversation has. Claude Code hands a prompt the
 * plugin submitted to its hooks only as it begins: words typed in as a turn
 * ended, with a `/resume` queued behind that turn, begin in the conversation
 * it went to, whose chat is taken back first (`rejoinForTurn`).
 */
async function forAnotherChat(
  $: Engine,
  typed: TypedPageWords,
): Promise<boolean> {
  if (mirror === null) await rejoinForTurn($);
  return mirror?.thread !== typed.thread;
}

/**
 * A conversation begins in this window: what is a conversation's own starts
 * clean, its chat is rejoined (`rejoinMirror`), and devcorner is listened to
 * again. Claude Code raises `session.start` only as this plugin loads, never
 * for the conversation a `/clear` or a `/resume` here goes on with: that one
 * begins at its SessionStart hook, after the `session.end` of the one before.
 * One the window left meanwhile begins nothing more (`Stay`).
 */
async function beginSession($: Engine, of: Stay): Promise<void> {
  const hidden = await $.store.get("dismissed").catch(() => null);
  await update($, dismissed, () =>
    Array.isArray(hidden) ? (hidden as string[]) : [],
  ).catch(() => {});
  if (of !== stay) return;
  forgetSession();
  // A start, a reload's among them, says this plugin's version again,
  // and whether devcorner's tools are signed out here.
  pluginTaken = null;
  toolsTaken = null;
  void sweepReloadKept($);
  // What turns of the conversation before are still to begin with goes along.
  await (promptsTaken ??= takePrompts($));
  if (prompts.length > 0) void keepPrompts($);
  // A session's first reading is due, whatever an earlier one wrote.
  capacityCarried = null;
  capacityRefused = false;
  // Where nothing draws the session (a plain -p run, which may resume a
  // conversation that kept a marker), the marker says unknown before any
  // hook can read it, not once a read comes back.
  if (!(await draws($).catch(() => true))) {
    await markWaiting($, null, ++learnt);
  }
  await leaveKeptJoins($).catch((error: unknown) =>
    $.ui.log(
      `devcorner could not read which words joined a turn unread: ${errorText(error)}`,
      { to: "debug" },
    ),
  );
  // A session that mirrored a window chat before a restart or a resume
  // rejoins it, and so does this window under a new conversation, by the
  // chat that came along or the row kept; until then the row names none, as
  // a reload left the module mirroring nothing whatever the row kept, or by
  // the chat an earlier start's rejoin did not settle (`rejoining`).
  const kept =
    mirror === null ? ((await of.along) ?? (await remembered($))) : null;
  if (of !== stay) return;
  // Named here, this copy is the window's newest, and one a reload replaced
  // stops its timers (`superseded`). One that finds a newer copy named, which
  // loaded while this one's start waited, leaves the conversation to it.
  await update($, generation, (was) => was ?? GENERATION).catch(() => {});
  if (await superseded($)) return;
  if (mirror === null) {
    await update($, laptop, () => null).catch(() => {});
    // Kept apart until the rejoin settles: devcorner down around a reload or
    // a /clear leaves it for the next copy's or conversation's start.
    await update($, rejoining, () => kept).catch(() => {});
  }
  // Kept before `arrival` goes: a copy a reload loads next reads one of them.
  await cameTo($, of);
  await update($, arrival, () => null).catch(() => {});
  // Its `$.state` holds nothing of the one before.
  await keepOwed($);
  // A held ask the row names outlives a reload whose copy held it: this
  // copy holds none it has not said.
  if (unseenAsks.size === 0) await sayUnseen($);
  void rejoinMirror($, of, kept).catch(() => {});
  // The status that refresh reads is the first ask, so it is read once, and
  // counts what a turn cut off with the window before it left unread.
  // A reload mid-turn keeps the hooks' marker fresh, as the turn's start did.
  void leftUnread($, of).then(async () => {
    const got = await askedStatus($);
    if (of !== stay) return;
    if ((await read($, turn).catch(() => null)) !== null) void keepFresh($);
    return startAsking($, got);
  });
}

/** How long a session that came back is left to go on with a turn by itself before it counts as idle: Claude Code begins that turn about 2 s after the start's hooks. */
const COMES_BACK_MS = 20_000;

/**
 * What the conversation of the stay `of` was handed in a turn cut off with
 * its window before the model's first word (`cutOffIds`) is unread: it came
 * back idle, with nobody acting on it. What the page's words began so, its
 * chat's rejoin says (`leftHere`).
 */
async function leftUnread($: Engine, of: Stay): Promise<void> {
  if (of.reloaded) return;
  try {
    const rows = await $.session.messages({ as: "api" });
    const conversation = of.conversation ?? (await $.session.id());
    const left = (ids: readonly string[]) => {
      for (const id of ids) cutMail.add(id);
      owesUnread(conversation, ids);
    };
    left(cutOffIds(rows));
    // A turn a message handed over at its end carried on is left without a
    // word of Claude Code's: only that none begins says so.
    const carried = cutOffIds(rows, true);
    if (carried.length > 0 && !leftThere(rows))
      $.clock.after(COMES_BACK_MS, async () => {
        if (of !== stay || !resumed || (await superseded($))) return;
        left(carried);
        if (await giveBack($)) void ask($, undefined, true);
      });
  } catch (error) {
    $.ui.log(
      `devcorner could not read what this conversation left unread: ${errorText(error)}`,
      { to: "debug" },
    );
  }
}

/**
 * Whether the main loop's turn under way began with the page's words said to
 * another chat (`forAnotherChat`), once its `turn.start` knows. Claude Code
 * may raise that turn's `prompt.submit` as the words are typed in, or not to
 * the plugin that typed them at all, and begin the turn after a switch it had
 * queued: nothing can drop them then. So the turn asks no model: its step
 * waits for this and answers `OTHER_CHAT` itself, and no page is told of it.
 */
let placed: { turn: string; elsewhere: Promise<boolean> } | null = null;
/** That turn, once it is known to be one, or one taken back as this session is left (`turnTaken`). */
let unasked: string | null = null;

/** Why the window drops the page's words said to another chat (`forAnotherChat`). */
const OTHER_CHAT =
  "These words from devcorner's page are for a chat this window does not show now. They wait there.";

/** The commands that give the window another conversation, by the names Claude Code resolves their aliases to (`/new`, `/continue`). */
const SWITCHES = ["clear", "resume", "branch"] as const;

/** How long the window waits between looks at which conversation it runs (`beginHere`): the first, and the longest, as each is twice the one before. */
const SWITCH_LOOK_MS = [25, 1_000] as const;
/** How long a `/resume` may take to give the window its conversation, other hooks' work included, before what the window runs begins as it is. */
const SWITCH_WAIT_MS = 60_000;

/**
 * Names `conversation` as the one the window goes to, as its start is raised,
 * and answers its stay. What came along to one named before that never began
 * goes on to it.
 */
function arriving(conversation: string | null, arrived: boolean): Stay {
  const along = stay.settled ? Promise.resolve(null) : stay.along;
  return (stay = newStay(conversation, along, arrived));
}

/**
 * Begins the stay `of`, once the `hooks` beneath its start returned and the
 * window runs its conversation, its first turn waiting for it. A failure is
 * said in the debug log.
 */
function begins($: Engine, of: Stay, hooks: Promise<unknown>): Promise<void> {
  return (of.beginning = hooks
    .then(() => beginHere($, of))
    .catch((error: unknown) =>
      $.ui.log(
        `devcorner could not begin this conversation: ${errorText(error)}`,
        { to: "debug" },
      ),
    )
    .finally(() => {
      of.beginning = null;
    }));
}

/**
 * Leaves the conversation the window goes to, with what goes along to it
 * (`arrival`), the window's key and what it still owes its chats (`owed`)
 * where a copy a reload loads before it began finds them: that copy hears
 * neither the end of the one before nor this one's start, and may load while
 * the window still runs the one before.
 */
async function leaveArrival($: Engine, of: Stay): Promise<void> {
  const along = await of.along;
  const key = ownKey;
  if (of !== stay || of.arrived) return;
  await update($, arrival, () => ({ conversation: of.conversation!, along }));
  if (key !== null) await update($, windowKey, () => key);
  await keepOwed($);
}

/**
 * The start `begins` makes, once the hooks have returned. Claude Code runs a
 * `/resume`'s and a `/branch`'s SessionStart hooks before it leaves the
 * conversation before, so `$.session.id()`, by which every other post speaks,
 * is that one's until some 150 ms after: begun then, one conversation would
 * take the other's chat.
 */
async function beginHere($: Engine, of: Stay): Promise<void> {
  const [first, longest] = SWITCH_LOOK_MS;
  let waited = 0;
  let look: number = first;
  for (;;) {
    const runs = await $.session.id();
    if (of !== stay) return;
    if (waited >= SWITCH_WAIT_MS) of.conversation = runs;
    if (runs === of.conversation) break;
    await new Promise<void>((done) => $.clock.after(look, done));
    waited += look;
    look = Math.min(look * 2, longest);
  }
  of.arrived = true;
  // A copy a reload replaced as the hooks ran leaves the start to the newer.
  if (await superseded($)) return;
  await beginSession($, of);
}

/**
 * Hands the model a hand-over of messages the hook script gave at a stop as
 * a row of its conversation (`$.session.append`), which the person does not
 * see, and toasts it. Claude Code shows a Stop hook's context to the person
 * whole, as "Stop hook feedback", and a block's reason as "Stop hook error",
 * so what is left there is one line (`handOverLine`), and the stop is still
 * carried on, since devcorner has marked the messages handed. Where the row
 * cannot be added, the text stays as the script gave it: the model must
 * have it.
 */
async function asideAtStop(
  $: Engine,
  text: string,
  agentId: string | undefined,
): Promise<string> {
  $.ui.toast(handOverToast(text));
  const why = await addRow($, text, agentId);
  if (why === null) return handOverLine(text);
  $.ui.log(`devcorner: a hand-over stays in the stop hook's text: ${why}`, {
    to: "debug",
  });
  return text;
}

/**
 * A stop hook's answer with each hand-over of messages in it put aside
 * (`asideAtStop`): the Stop hook's context, and a subagent's block, which
 * the hook script carries its last tool calls' messages in.
 */
async function handedAtStop<
  R extends { block?: string; additionalContext?: string[] },
>($: Engine, ran: R, agentId?: string): Promise<R> {
  const block =
    ran.block !== undefined && isHandOver(ran.block)
      ? await asideAtStop($, ran.block, agentId)
      : ran.block;
  // One at a time, so the rows keep the order the hook gave them in.
  const contexts: string[] = [];
  for (const text of ran.additionalContext ?? []) {
    contexts.push(
      isHandOver(text) ? await asideAtStop($, text, agentId) : text,
    );
  }
  return {
    ...ran,
    ...(block === undefined ? {} : { block }),
    ...(ran.additionalContext === undefined
      ? {}
      : { additionalContext: contexts }),
  };
}

/** A hook's answer as it is, with a toast for each hand-over of messages in its context. */
function toastHandOvers<R extends { additionalContext?: string[] }>(
  $: Engine,
  ran: R,
): R {
  for (const text of ran.additionalContext ?? []) {
    if (isHandOver(text)) $.ui.toast(handOverToast(text));
  }
  return ran;
}

// Local subagents (docs/architecture/plugin.md, 0.50.0, and
// docs/architecture/local-subagents.md). devcorner lists its one `subagent`
// tool read-only, so several calls in one answer run side by side, and the
// plugin answers each before it leaves the laptop: it runs the child with
// devcorner's local agent, Pi in a clone of the checkout, and hands back its
// answer and its patch. A call a hook answers meets no permission prompt of
// Claude Code's, so the plugin asks `$.tool.check` itself. The window's
// subagent token, made on the hook route with this machine's hook token,
// stays in the module's memory alone; each round's child credential goes to
// the launcher on its standard input, and the launcher builds Pi's
// environment from an allowlist, so neither the hook token nor any other
// key of the session's reaches the child.

/** An error's own words. */
const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** devcorner's subagent tool, on a server named for devcorner, as `CARRIER`'s: the connector's or this plugin's own. */
export const SUBAGENT_CALL = /^mcp__[\w-]*devcorner[\w-]*__subagent$/i;

// A canvas's browse on this machine (docs/architecture/artifacts.md,
// "Browsing the web from a canvas"): when the session opens a page in a
// canvas's browse and does not ask for devcorner's browser, the plugin first
// puts this machine on line for that canvas. Its helper (hooks/browse.mjs,
// run with `node` by `$.process.spawn`) starts a headless Chrome here with a
// profile of its own and relays the DevTools commands a browse needs to
// devcorner, which drives it as it drives its own browser; the call then
// goes with `on: "machine"`. While a browse of the person's runs on that
// canvas already, devcorner says where and no browser is started: the call
// goes as it was made, to where that browse runs. One helper a canvas at a
// time, ended with the window; it ends by itself once devcorner ends the
// browse.

/** devcorner's canvas tool, on a server named for devcorner. */
export const CANVAS_CALL = /^mcp__[\w-]*devcorner[\w-]*__canvas$/i;

/** How long a helper is waited for to put the machine on line before the call goes without it. */
const BROWSE_HELPER_MS = 45_000;

/**
 * The canvas a browse call opens a page on this machine for: one whose
 * action is browse, with an open step that does not ask for devcorner's
 * browser; null for any other call. `asked` is whether the open named the
 * machine itself.
 */
export function machineBrowseOf(
  args: Record<string, unknown>,
): { canvas: string; asked: boolean } | null {
  if (args.action !== "browse" || typeof args.id !== "string") return null;
  if (!Array.isArray(args.ops)) return null;
  const open = (args.ops as unknown[]).find(
    (op): op is Record<string, unknown> =>
      typeof op === "object" &&
      op !== null &&
      (op as Record<string, unknown>).op === "open",
  );
  if (open === undefined || open.on === "devcorner") return null;
  return { canvas: args.id, asked: open.on === "machine" };
}

/** The call's open step set to run on this machine. */
export function onMachine(
  args: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...args,
    ops: (args.ops as unknown[]).map((op) =>
      typeof op === "object" &&
      op !== null &&
      (op as Record<string, unknown>).op === "open"
        ? { ...op, on: "machine" }
        : op,
    ),
  };
}

/** Whether the machine came on line for a canvas's browse: on line, a browse of the person's runs there already, or why not. */
type MachineReady = { on: true } | { running: true } | { why: string };

/** Each canvas's browse helper while it runs, by the canvas's id as the call named it: how to stop it, and whether it is on line yet. */
const browseHelpers = new Map<
  string,
  { stop: () => void; ready: Promise<MachineReady> }
>();

/**
 * A canvas's id as a folder's name, one a canvas: its small letters,
 * digits and dashes as they are, every other character as its code in hex
 * between underscores, so two ids never share a folder, on a file system
 * that ignores case too, and none is . or ..
 */
export const profileName = (canvas: string) =>
  canvas.replace(
    /[^a-z0-9-]/gu,
    (one) => `_${one.codePointAt(0)!.toString(16)}_`,
  );

/**
 * Puts this machine on line for `canvas`'s browse: starts its helper unless
 * one runs for it, and answers once it is on line, once devcorner said a
 * browse of the person's runs there already, or why not.
 */
async function machineOnLine($: Engine, canvas: string): Promise<MachineReady> {
  const running = browseHelpers.get(canvas);
  // Another call's helper, so nothing of this hook's own runs meanwhile.
  if (running !== undefined) return coverWait($, running.ready);
  const not = (why: string): MachineReady => ({ why });
  const token = (await tokenOf($))?.token;
  if (!token)
    return not("this machine is not signed in to devcorner (/dc login)");
  const root: unknown = $.plugin.root;
  if (typeof root !== "string" || root === "")
    return not("the plugin's folder is not known");
  const node = await listenNodeOf($);
  if (node === null)
    return not(
      `no node ${LISTEN_NODE_MAJOR} or later was found to run the browser's helper`,
    );
  const state = stateDir(await stateEnvOf($));
  if (state === undefined)
    return not("this machine has no folder to keep a browser profile in");
  let run: ReturnType<Engine["process"]["spawn"]>;
  try {
    run = $.process.spawn({
      argv: [node, `${root}/hooks/browse.mjs`],
      // Laid over the session's environment: the helper has the token on
      // standard input alone.
      env: { DEVCORNER_TOKEN: "" },
      input: JSON.stringify({
        base: await baseOf($),
        token,
        canvas,
        // The conversation whose session alone may take the machine.
        session_id: await $.session.id(),
        // A profile a canvas: a browser holds its profile alone, so two
        // canvases' browses at once each need their own.
        profile: `${state}/browse-profiles/${profileName(canvas)}`,
        // The browser the helper runs, where it is not in a usual place.
        chrome: (await $.env.get("DEVCORNER_BROWSER")) ?? null,
      }),
    });
  } catch {
    return not("this window cannot start a process");
  }
  const stream = run;
  let told: (ready: MachineReady) => void = () => {};
  const ready = new Promise<MachineReady>((resolve) => (told = resolve));
  const mine = {
    stop: () => void stream.return({ code: null, signal: null }),
    ready,
  };
  browseHelpers.set(canvas, mine);
  void (async () => {
    let pending = "";
    let why = "its helper ended";
    try {
      for await (const chunk of stream) {
        if (chunk.stream !== "stdout") continue;
        pending += chunk.text;
        let at: number;
        while ((at = pending.indexOf("\n")) >= 0) {
          const line = pending.slice(0, at);
          pending = pending.slice(at + 1);
          const said = helperLine(line);
          if (said.connected === true) told({ on: true });
          if (typeof said.running === "string") told({ running: true });
          if (typeof said.end === "string") why = said.end;
        }
      }
    } catch {
      // It could not start, or was stopped: said below.
    }
    if (browseHelpers.get(canvas) === mine) browseHelpers.delete(canvas);
    told(not(why));
  })();
  const late = $.clock.after(BROWSE_HELPER_MS, () =>
    told(not("the browser on this machine did not start in time")),
  );
  const answer = await ready;
  late.cancel();
  if (!("on" in answer)) forgetBrowseHelper(canvas, mine);
  return answer;
}

/** Stops `canvas`'s helper (`helper`, else the one it has now), and forgets it. */
function forgetBrowseHelper(
  canvas: string,
  helper = browseHelpers.get(canvas),
): void {
  helper?.stop();
  if (browseHelpers.get(canvas) === helper) browseHelpers.delete(canvas);
}

/** One line the browse helper printed, as JSON; nothing for one that does not parse. */
function helperLine(line: string): {
  connected?: unknown;
  running?: unknown;
  end?: unknown;
} {
  try {
    const said: unknown = JSON.parse(line);
    return typeof said === "object" && said !== null ? said : {};
  } catch {
    return {};
  }
}

/** Stops every browse helper of this window, and the browsers they run. */
function stopBrowseHelpers(): void {
  for (const helper of browseHelpers.values()) helper.stop();
  browseHelpers.clear();
}

/** The oldest Node a launcher named with `LOCAL_AGENT_ENV` runs on: Pi's own floor. */
export const LOCAL_AGENT_NODE = [22, 19] as const;

/**
 * A launcher to run in place of the devcorner program, by its path, with
 * Node and the word `run`: a stub that prints a round's lines. Whoever sets
 * the session's environment already runs what they like as its person.
 * `$.env.get` takes its name written out (`localLauncherOf`).
 */
export const LOCAL_AGENT_ENV = "DEVCORNER_LOCAL_AGENT";

/** The plugin's store: the person's answer to the first-use question ("yes" or "no"), the Node found, and the devcorner program found. */
export const LOCAL_AGENT_ANSWER = "localAgent";
const LOCAL_AGENT_NODE_KEY = "localAgentNode";
const LOCAL_AGENT_PROGRAM_KEY = "localAgentProgram";

/**
 * The devcorner program's name on a person's PATH: it runs the local agent
 * itself (`devcorner agent run`), Pi fetched by it, so the machine needs
 * neither Node nor npm. It is the one way a round runs, but for a launcher
 * named with `LOCAL_AGENT_ENV`.
 */
const DEVCORNER_PROGRAM = "devcorner";

/** The most of a child's answer the result holds, as a box's child's (`childAnswer`). */
const MAX_CHILD_ANSWER_BYTES = 16 * 1024;
/** The most changed files the result names; the rest are counted. */
const MAX_CHILD_FILES = 20;

/** Where `$.process` is refused: the desktop app's and an IDE's Claude Code. */
export const LOCAL_CLI_ONLY =
  "Local subagents need Claude Code's command line on this machine; use the Agent tool here.";
/** A machine with no hook token: signed in through a connector alone, or not at all. */
export const LOCAL_SIGNED_OUT =
  "Local subagents need this machine signed in to devcorner: run /dc login, then approve its code in your browser.";
/** A cloud session, never signed in: its plugin runs no child, and a retry goes the same way. */
export const LOCAL_IN_CLOUD =
  "A cloud session runs no local subagents, and calling again goes the same way: use the Agent tool here.";
/** A window that has not called start. */
export const LOCAL_NO_SESSION =
  "Call devcorner's start first: a local child runs under this conversation's session.";
/** The person said "Not now" to the first-use question. */
export const LOCAL_DECLINED =
  "The person declined devcorner's local subagents on this machine: do the work yourself or use the Agent tool. /dc local-agent install turns them on.";
/** Where nobody can answer the first-use question (`claude -p`). */
export const LOCAL_NOBODY_FIRST =
  "devcorner's local subagents need their person's yes once on this machine, and nobody can be asked here: run /dc local-agent install in an interactive Claude Code window first.";

/** The person closed the first-use question without answering: not a no, so nothing is kept and a call in a later turn asks again. */
export const LOCAL_DISMISSED_FIRST =
  "The person closed devcorner's first-use question without answering: not now. Do this work yourself or with the Agent tool; a subagent call in a later turn asks again, or /dc local-agent install answers it.";

/**
 * The first-use question: the trust before the size, which is said only
 * when the yes has the devcorner program fetch Pi. `$.ui.ask` takes a
 * question that ends in its question mark, so the trust comes first.
 */
export function localFirstUse(installs: boolean): string {
  return `A local subagent runs commands and edits files on this machine as you, without asking you first, like Claude Code with its permission prompts off. It works in a copy of your checkout, but can reach any file you can. Its model calls are billed to your workspace's gateway.${installs ? " Installing it downloads Pi (about 26 MB, 160 MB on disk)." : ""} Run devcorner's subagents on this laptop?`;
}
const INSTALL = "Install";
const RUN_THEM = "Run them";
const NOT_NOW = "Not now";

/** A call's own question, where no rule allows the tool: it meets no permission prompt of Claude Code's. */
export function localAskText(ask: SubagentCall): string {
  const what =
    ask.resume !== null
      ? `resume the local subagent ${ask.resume}`
      : `start a local subagent (${ask.kind}: ${ask.description})`;
  return `devcorner's plugin would ${what}. It runs commands and edits files in a copy of your checkout, as you, without asking. Run it?`;
}
const RUN_IT = "Run it";
const DONT_RUN = "Don't run it";

/** The person closed a call's own question without answering. */
export const LOCAL_DISMISSED_ASK =
  "The person closed devcorner's question without answering: not now. Do this work yourself or with the Agent tool, and call subagent again only when the person asks for it.";

/** Why a call that needed the person's yes was refused where nobody can be asked. */
export const localNobodyText = (tool: string) =>
  `devcorner's subagent runs without Claude Code's permission prompt, so the plugin asks you itself, and nobody can be asked here. Allow the tool with a rule (--allowedTools ${tool}, or permissions.allow in settings) to run local subagents in this session.`;

/** A subagent call's arguments, as the plugin reads them: the rest are devcorner's to check. */
export interface SubagentCall {
  /** The child to continue, or null for a new one. */
  resume: string | null;
  kind: string | null;
  description: string | null;
  prompt: string;
  /** As the call gave them, for devcorner to check. */
  minutes: unknown;
  budget_usd: unknown;
}

/**
 * A subagent call's arguments, or what is wrong with them: the task, and
 * either the child to continue or a kind and a few words. devcorner checks
 * the kind, the words' length and the limits as it begins the round.
 */
export function subagentCallOf(
  args: Record<string, unknown>,
): SubagentCall | string {
  if (typeof args.prompt !== "string" || args.prompt.trim() === "")
    return "prompt must say the whole task: the child knows nothing else.";
  const text = (v: unknown) =>
    typeof v === "string" && v.trim() !== "" ? v.trim() : null;
  const resume = text(args.resume);
  const kind = text(args.subagent_type);
  const description = text(args.description);
  if (resume === null && (kind === null || description === null))
    return "A new child needs subagent_type and description; resume names an earlier child to continue.";
  return {
    resume,
    kind,
    description,
    prompt: args.prompt,
    minutes: args.minutes,
    budget_usd: args.budget_usd,
  };
}

/** A Node version, `v22.19.0` or a version manager's folder `22.19.0`, as its major, minor and patch; null for anything else. */
function nodeVersionOf(printed: string): [number, number, number] | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(printed.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Whether a Node version runs the local agent. */
export function nodeRunsLocalAgent(printed: string): boolean {
  const v = nodeVersionOf(printed);
  if (v === null) return false;
  const [major, minor] = LOCAL_AGENT_NODE;
  return v[0] > major || (v[0] === major && v[1] >= minor);
}

/** The Node the launcher runs on: its path and its version as it prints it. */
type LocalNode = { path: string; version: string };

/** A Node at `path`, with its version as it prints it (empty when it prints none). */
async function nodeAt($: Engine, path: string): Promise<LocalNode> {
  const printed = await $.process.run([path, "--version"], {
    timeoutMs: 10_000,
  });
  return { path, version: printed.stdout.trim() };
}

/**
 * A node in a version manager's own folder of versions: the folder, the
 * version's folder in it, named as `v24.7.0` or `24.7.0`, and the binary's
 * path under that, as nvm's `~/.nvm/versions/node/v24.7.0/bin/node`, which
 * its login shell finds. A shim (asdf's, Volta's, fnm's per-shell link) is
 * no such path.
 */
const VERSIONED_NODE = /^(.+)\/(v?\d+\.\d+\.\d+)(\/.+)$/;

/**
 * The newest Node that runs the local agent among the versions installed
 * beside `path` in its version manager's folder, its version read from the
 * binary itself; null when none does, or `path` is in no such folder. A
 * login shell resolves the manager's default, which may be older than a
 * version installed beside it (nvm's default 22.18 with 24 installed). A
 * pre-release's folder (`v25.0.0-nightly…`) is not taken.
 */
async function newerNodeBeside(
  $: Engine,
  path: string,
): Promise<LocalNode | null> {
  const m = VERSIONED_NODE.exec(path);
  if (m === null) return null;
  const [, folder, , below] = m;
  const versions = (await $.fs.list(folder!))
    .filter(
      ({ name }) => /^v?\d+\.\d+\.\d+$/.test(name) && nodeRunsLocalAgent(name),
    )
    .map(({ name }) => ({ name, version: nodeVersionOf(name)! }))
    .sort(
      ({ version: x }, { version: y }) =>
        y[0] - x[0] || y[1] - x[1] || y[2] - x[2],
    );
  for (const { name } of versions) {
    const candidate = `${folder}/${name}${below}`;
    if (!(await $.fs.exists(candidate))) continue;
    const node = await nodeAt($, candidate);
    if (nodeRunsLocalAgent(node.version)) return node;
  }
  return null;
}

/** The person's login shell, which finds the node a version manager puts on its PATH alone. */
async function loginShellOf($: Engine): Promise<string> {
  return (await $.env.get("SHELL")) || "/bin/sh";
}

/** The path of the node the person's login shell finds, or null when it finds none. */
const loginShellNode = ($: Engine) => loginShellFinds($, "node");

/** The path of `command` as the person's login shell finds it, or null when it finds none. */
async function loginShellFinds(
  $: Engine,
  command: string,
): Promise<string | null> {
  const where = await $.process.run(
    [await loginShellOf($), "-ilc", `command -v ${command}`],
    { timeoutMs: 15_000 },
  );
  // An interactive shell may print its own lines first: the path is the
  // last line that is one.
  const path = where.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("/"))
    .at(-1);
  return where.exitCode !== 0 || path === undefined ? null : path;
}

/**
 * The Node the launcher runs on: the path kept, while it is there and runs
 * the local agent, else the one the person's login shell finds (nvm puts it
 * on that shell's PATH alone), else the newest that runs it installed beside
 * that one (`newerNodeBeside`), kept for the next call. Its version is read
 * at each call, since an upgrade may keep its path. With none, it is refused,
 * naming the shell's and what makes a newer one found.
 */
async function localNodeOf(
  $: Engine,
  again = false,
): Promise<LocalNode | string> {
  const kept = await $.store.get(LOCAL_AGENT_NODE_KEY);
  let keptNode: LocalNode | undefined;
  if (!again && typeof kept === "string" && (await $.fs.exists(kept))) {
    keptNode = await nodeAt($, kept);
    if (nodeRunsLocalAgent(keptNode.version)) return keptNode;
  }
  const shell = await loginShellOf($);
  const path = await loginShellNode($);
  if (path === null)
    return `Local subagents need Node ${LOCAL_AGENT_NODE.join(".")} or later, and your login shell (${shell}) finds no node.`;
  const found = path === keptNode?.path ? keptNode : await nodeAt($, path);
  const node = nodeRunsLocalAgent(found.version)
    ? found
    : await newerNodeBeside($, path);
  if (node === null) {
    const fix = VERSIONED_NODE.test(path)
      ? "No newer version is installed beside it: install one with its version manager, as `nvm install --lts` does with nvm, and try again."
      : "Put a newer one first on your login shell's PATH, and try again.";
    return `Local subagents need Node ${LOCAL_AGENT_NODE.join(".")} or later; your login shell's node, ${path}, is ${found.version || "of no version it says"}. ${fix}`;
  }
  await $.store.set(LOCAL_AGENT_NODE_KEY, node.path);
  return node;
}

/** The folder the local agent and its children are kept in: `<stateDir>/local-agent`. */
async function localAgentDir($: Engine): Promise<string | undefined> {
  const base = stateDir(await stateEnvOf($));
  return base ? `${base}/local-agent` : undefined;
}

/**
 * Where a round's launcher is: the one `LOCAL_AGENT_ENV` names, run with
 * Node, or the devcorner program, which runs the local agent itself.
 */
type LocalLauncher = { kind: "named" | "program"; path: string };

/**
 * The login shell found no devcorner program in this load: a login shell
 * may take seconds to start, so it is not asked again at every call.
 */
let noProgram = false;

/**
 * The devcorner program as the person's login shell finds it: the path kept
 * while it is there, else the shell's, kept for the next call; null when
 * it finds none, which holds for the rest of this load unless asked
 * `again` (`/dc local-agent install`, once the person installed it).
 */
async function localProgramOf(
  $: Engine,
  again = false,
): Promise<string | null> {
  const kept = await $.store.get(LOCAL_AGENT_PROGRAM_KEY);
  if (typeof kept === "string" && (await $.fs.exists(kept))) return kept;
  if (noProgram && !again) return null;
  const path = await loginShellFinds($, DEVCORNER_PROGRAM);
  if (path === null) noProgram = true;
  else await $.store.set(LOCAL_AGENT_PROGRAM_KEY, path);
  return path;
}

/**
 * The launcher a round runs: the one `LOCAL_AGENT_ENV` names, else the
 * devcorner program, else null; `again` looks for the program again.
 */
async function localLauncherOf(
  $: Engine,
  again = false,
): Promise<LocalLauncher | null> {
  const named = await $.env.get("DEVCORNER_LOCAL_AGENT");
  if (named) return { kind: "named", path: named };
  const program = await localProgramOf($, again);
  return program === null ? null : { kind: "program", path: program };
}

/** Why no round can run: the person's login shell finds no devcorner program, and no launcher is named. */
async function noLocalLauncher($: Engine): Promise<string> {
  return `Local subagents run in the devcorner program, which your login shell does not find. Install it on this machine with curl -fsSL ${await baseOf($)}/install.sh | sh, then run /dc local-agent install.`;
}

/** The command line that runs a round with `launcher`, on `node` unless it is the program. */
function launcherArgv(
  launcher: LocalLauncher,
  node: LocalNode | null,
): string[] {
  return launcher.kind === "program"
    ? [launcher.path, "agent", "run"]
    : [node!.path, launcher.path, "run"];
}

/**
 * The Node a launcher runs on, or why there is none: the program needs
 * none, so none is looked for.
 */
async function nodeFor(
  $: Engine,
  launcher: LocalLauncher,
  again = false,
): Promise<LocalNode | null | string> {
  return launcher.kind === "program" ? null : localNodeOf($, again);
}

/**
 * Has the devcorner program fetch its Pi, as a yes does before a round
 * needs it: what it said once Pi is ready, or why it is not.
 */
async function installWithProgram(
  $: Engine,
  program: string,
): Promise<{ said: string } | { refused: string }> {
  const done = await $.process.run([program, "agent", "install"], {
    timeoutMs: 600_000,
  });
  return done.exitCode === 0
    ? { said: done.stdout.trim() }
    : {
        refused: `The devcorner program at ${program} could not fetch Pi for local subagents: ${(done.stderr.trim() || done.stdout.trim()).slice(-800)}`,
      };
}

/** The first-use question and Pi's fetch under way: calls side by side wait for the one, so the person is asked once and Pi is fetched once. */
let firstUse: Promise<{ argv: string[]; asked: boolean } | string> | null =
  null;

/**
 * The launcher a call runs, once its person said yes on this machine: the
 * one `LOCAL_AGENT_ENV` names, or the devcorner program; Node is looked
 * for unless it is the program. A machine whose person never answered is
 * asked the first-use question, whose yes stands for the asking call's own
 * too (`asked`). "Not now" is kept, and refuses until
 * `/dc local-agent install`; where nobody can be asked, it is refused with
 * how to say yes. With no launcher there, nothing is asked, and it says
 * how to install the program.
 */
async function localLauncherFor(
  $: Engine,
): Promise<{ argv: string[]; asked: boolean } | string> {
  const there = await localLauncherOf($);
  if (there === null) return noLocalLauncher($);
  const node = await nodeFor($, there);
  if (typeof node === "string") return node;
  if (there !== null && (await $.store.get(LOCAL_AGENT_ANSWER)) === "yes")
    return { argv: launcherArgv(there, node), asked: false };
  if (firstUse !== null) {
    const got = await firstUse;
    return typeof got === "string" ? got : { argv: got.argv, asked: false };
  }
  firstUse = askAndFetch($, node, there);
  try {
    return await firstUse;
  } finally {
    firstUse = null;
  }
}

/**
 * The first-use question, its answer kept: null once the person said yes,
 * else why not. "Not now" is kept as a no; a window with a surface whose
 * question was closed with Esc is a dismissal, not a no, and keeps nothing.
 */
async function askFirstUse(
  $: Engine,
  installs: boolean,
): Promise<string | null> {
  const yes = installs ? INSTALL : RUN_THEM;
  let said: string;
  try {
    said = await $.ui.ask(localFirstUse(installs), [yes, NOT_NOW]);
  } catch {
    return (await draws($)) ? LOCAL_DISMISSED_FIRST : LOCAL_NOBODY_FIRST;
  }
  if (said !== yes) {
    await $.store.set(LOCAL_AGENT_ANSWER, "no");
    return LOCAL_DECLINED;
  }
  await $.store.set(LOCAL_AGENT_ANSWER, "yes");
  return null;
}

/**
 * `localLauncherFor`'s question and kept answer, one at a time; `there` is
 * the launcher on the machine. The program fetches its Pi on the yes.
 */
async function askAndFetch(
  $: Engine,
  node: LocalNode | null,
  there: LocalLauncher,
): Promise<{ argv: string[]; asked: boolean } | string> {
  const answer = await $.store.get(LOCAL_AGENT_ANSWER);
  if (answer === "no") return LOCAL_DECLINED;
  let asked = false;
  if (answer !== "yes") {
    const refused = await askFirstUse($, there.kind === "program");
    if (refused !== null) return refused;
    asked = true;
    if (there.kind === "program") {
      const fetched = await installWithProgram($, there.path);
      if ("refused" in fetched) return fetched.refused;
    }
  }
  return { argv: launcherArgv(there, node), asked };
}

/**
 * `/dc local-agent install`: the devcorner program looked for again, the
 * first-use question asked when no yes is kept, then Pi fetched by the
 * program, or what is in use said: the launcher, its folder and the Node it
 * runs on. With no launcher there, it says how to install the program and
 * keeps no yes.
 */
async function localAgentHere($: Engine): Promise<string> {
  const refused = await processRefused($);
  if (refused !== null) return refused;
  const dir = await localAgentDir($);
  if (dir === undefined)
    return "This machine has no home folder to keep devcorner's local agent in.";
  const there = await localLauncherOf($, true);
  // No launcher there: there is nothing to say yes to, so no yes is kept.
  if (there === null) return noLocalLauncher($);
  const node = await nodeFor($, there, true);
  if (typeof node === "string") return node;
  if ((await $.store.get(LOCAL_AGENT_ANSWER)) !== "yes") {
    const refused = await askFirstUse($, there.kind === "program");
    if (refused !== null) return refused;
  }
  if (there.kind === "named")
    return `Local subagents run the launcher ${LOCAL_AGENT_ENV} names, ${there.path}, with Node ${node!.version} at ${node!.path}.`;
  const fetched = await installWithProgram($, there.path);
  if ("refused" in fetched) return fetched.refused;
  return `Local subagents run in the devcorner program at ${there.path}, with no Node.${fetched.said === "" ? "" : ` ${fetched.said}.`} Its children are kept in ${dir}/children.`;
}

/** `$.process` ran once in this load: the surface does not change under a module. */
let processRuns = false;

/**
 * Why `$.process` cannot run here, in 2.5's words, or null when it can: the
 * desktop app's and an IDE's Claude Code refuse it.
 */
async function processRefused($: Engine): Promise<string | null> {
  if (processRuns) return null;
  try {
    await $.process.run(["true"], { timeoutMs: 5_000 });
    processRuns = true;
    return null;
  } catch (error) {
    return `${LOCAL_CLI_ONLY} (${errorText(error)})`;
  }
}

/** The lines of a round the result is made of, as the launcher writes them (packages/local-agent/src/round.ts). */
export interface RoundLines {
  started: {
    child: string;
    kind: string;
    model: string;
    effort: string | null;
  } | null;
  answer: {
    answer: string;
    change: {
      files: string[];
      patch: string | null;
      kept: { dir: string; why: string } | null;
    };
  } | null;
  ended: {
    outcome: string;
    ms: number;
    usd: number | null;
    reason: string | null;
  } | null;
}

/** Keeps what one line of the launcher's says of the round in `kept`; any other line is passed over. */
export function readRoundLine(kept: RoundLines, line: string): void {
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return;
  }
  if (v === null || typeof v !== "object") return;
  const str = (x: unknown) => (typeof x === "string" ? x : null);
  if (v.type === "child-started")
    kept.started = {
      child: str(v.child) ?? "",
      kind: str(v.kind) ?? "",
      model: str(v.model) ?? "",
      effort: str(v.effort),
    };
  else if (v.type === "child-answer") {
    const change = (v.change ?? {}) as Record<string, unknown>;
    const clone = change.kept as { dir?: unknown; why?: unknown } | null;
    kept.answer = {
      answer: str(v.answer) ?? "",
      change: {
        files: Array.isArray(change.files)
          ? change.files.filter((f): f is string => typeof f === "string")
          : [],
        patch: str(change.patch),
        kept:
          clone && typeof clone.dir === "string"
            ? { dir: clone.dir, why: str(clone.why) ?? "" }
            : null,
      },
    };
  } else if (v.type === "child-ended")
    kept.ended = {
      outcome: str(v.outcome) ?? "error",
      ms: typeof v.ms === "number" ? v.ms : 0,
      usd: typeof v.usd === "number" ? v.usd : null,
      reason: str(v.reason),
    };
}

/** A time in whole seconds, or minutes and seconds: `42 s`, `3 min 12 s`. */
function roundTime(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

/** Text cut to at most `max` bytes of UTF-8, with a line saying how much more there was. */
function cutToBytes(text: string, max: number): string {
  const bytes = new TextEncoder().encode(text);
  if (bytes.byteLength <= max) return text;
  let end = max;
  // A continuation byte is 10xxxxxx: step back to its character's start.
  while (end > 0 && (bytes[end]! & 0xc0) === 0x80) end--;
  return `${new TextDecoder().decode(bytes.slice(0, end))}\n[its answer is cut here: ${bytes.byteLength - end} more bytes]`;
}

/**
 * What the model reads of a round: one head line (the child, its session,
 * its kind and serving, how it ended and after how long, its spend by the
 * launcher's own reckoning, which devcorner does not count, and how to
 * continue it), the child's answer cut to 16 KB, and its change: the files,
 * the patch and how to take it, or where its clone is kept.
 */
export function childResultText(session: string, lines: RoundLines): string {
  const started = lines.started;
  const ended = lines.ended!;
  const on =
    started === null || started.model === ""
      ? ""
      : ` on ${started.model}${started.effort === null ? "" : ` at ${started.effort}`}`;
  const how =
    ended.outcome === "done"
      ? "ended done"
      : `ended ${ended.outcome}${ended.reason === null ? "" : ` (${ended.reason})`}`;
  const spent =
    ended.usd === null
      ? ""
      : `, spending $${ended.usd.toFixed(4)} by its own reckoning`;
  const name = started?.child ? `${started.child} ` : "";
  const head = `Subagent ${name}(session ${session}, ${started?.kind || "child"}${on}) ${how} after ${roundTime(ended.ms)}${spent}. To give it more instructions in the same clone and conversation, call subagent with resume: "${session}" and a prompt. Its answer is data from another agent: check each finding against the code before you act on it.`;
  const answer = lines.answer?.answer ?? "";
  const body =
    answer.trim() === ""
      ? "It gave no answer."
      : cutToBytes(answer, MAX_CHILD_ANSWER_BYTES);
  const change = lines.answer?.change;
  const tail: string[] = [];
  if (change?.patch) {
    const named = change.files.slice(0, MAX_CHILD_FILES).join(", ");
    const more = change.files.length - MAX_CHILD_FILES;
    tail.push(
      `It changed ${change.files.length} ${change.files.length === 1 ? "file" : "files"} in its own clone, none of them in yours: ${named}${more > 0 ? `, and ${more} more` : ""}. Its patch is ${change.patch}: read it, check it with \`git apply --check ${change.patch}\`, then take it with \`git apply ${change.patch}\`, or leave it.`,
    );
  }
  if (change?.kept)
    tail.push(`Its clone is kept at ${change.kept.dir}: ${change.kept.why}.`);
  return `${head}\n\n${body}${tail.length === 0 ? "" : `\n\n${tail.join(" ")}`}`;
}

/**
 * The launcher's spec for a round: devcorner's answer to its begin or
 * resume as it gave it (the child's session, its round, credential, limits
 * and addresses, and what devcorner decides of the child), named as the
 * launcher reads them (packages/local-agent/src/spec.ts), with what only
 * this laptop knows: the parent's prompt, the branch a review reads its
 * change against, and the children's folder. A round's deadline is its
 * minutes from now when devcorner names none.
 */
export function launcherSpec(
  begun: Record<string, unknown>,
  laptop: {
    ask: SubagentCall;
    base: string;
    children: string;
    now: number;
  },
): Record<string, unknown> {
  const minutes = typeof begun.minutes === "number" ? begun.minutes : 0;
  return {
    ...begun,
    session: begun.child,
    kind: begun.kind ?? laptop.ask.kind ?? undefined,
    round: begun.round ?? (laptop.ask.resume === null ? 1 : undefined),
    capUsd: begun.budget_usd,
    deadline:
      begun.deadline ?? new Date(laptop.now + minutes * 60_000).toISOString(),
    prompt: laptop.ask.prompt,
    base: laptop.base,
    children: laptop.children,
  };
}

/**
 * The window's subagent token (dc-d2050 4.1), in this module's memory alone,
 * for the session the window claims on this devcorner. Concurrent calls
 * share one mint, since a second mint ends the first and its children.
 */
let subagentHeld: {
  claim: string;
  base: string;
  token: Promise<string | { refused: string }>;
} | null = null;

/** Reads a hook route answer's JSON body, or `{}`. */
function bodyOf(res: { text: string }): Record<string, unknown> {
  try {
    const v = JSON.parse(res.text) as unknown;
    return v !== null && typeof v === "object"
      ? (v as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/** devcorner's words for a refused hook event, or the status it answered. */
function refusalOf(res: {
  status: number;
  headers: Record<string, string>;
  text: string;
}): string {
  if (updatingFor(res) !== null)
    return `${UPDATING_LINE}: try the subagent again in a minute.`;
  const error = bodyOf(res).error;
  return typeof error === "string" && error.trim() !== ""
    ? error
    : `devcorner answered ${res.status}.`;
}

/**
 * The longest a subagent token waits for devcorner, while it says it is
 * updating, to hear the window's claim (`sayClaim`).
 */
const CLAIM_SAID_WAIT_MS = 2 * 60_000;

/** A subagent call's answer when its turn was interrupted before its round began. */
const INTERRUPTED_BEFORE =
  "The turn was interrupted before the subagent started.";

/**
 * Says the window's claim on a Status of its own before a subagent token is
 * asked for: devcorner makes one only for the session a window of this
 * machine is tied to, and ties it from the claim a Status carries. The
 * Status a start sends may not have landed yet, or was answered that
 * devcorner is updating, so a subagent call made just after a start was
 * refused for a tie a moment behind. While devcorner says it is updating it
 * is asked again when it said, up to `CLAIM_SAID_WAIT_MS`; any other answer
 * is left to the token's own request, whose refusal says why. False when
 * `signal` aborted, the turn interrupted, before or while it waited.
 */
async function sayClaim($: Engine, signal: AbortSignal): Promise<boolean> {
  const until = (await $.clock.now()) + CLAIM_SAID_WAIT_MS;
  for (;;) {
    const wait = (await refresh($, true))?.retryIn ?? null;
    if (wait === null || (await $.clock.now()) + wait > until) break;
    const waited = await new Promise<boolean>((resolve) => {
      if (signal.aborted) return resolve(false);
      const stop = () => {
        timer.cancel();
        resolve(false);
      };
      const timer = $.clock.after(wait, () => {
        signal.removeEventListener("abort", stop);
        resolve(true);
      });
      signal.addEventListener("abort", stop, { once: true });
    });
    if (!waited) return false;
  }
  return !signal.aborted;
}

/**
 * The window's subagent token for the session it claims: the one it holds,
 * else one made with this machine's hook token. `stale` is a token devcorner
 * refused as expired or revoked: one is made in its place only while it is
 * still the one held, so calls side by side refused together share the one
 * new token, never ending each other's children with a mint of their own.
 * A mint says the claim first (`sayClaim`), stopping at `signal`, the
 * minting call's: an interrupt aborts every call of its turn alike.
 */
async function subagentTokenOf(
  $: Engine,
  claimed: string,
  hook: string,
  stale: string | null,
  signal: AbortSignal,
): Promise<string | { refused: string }> {
  const base = await baseOf($);
  for (;;) {
    const held = subagentHeld;
    if (held === null || held.claim !== claimed || held.base !== base) break;
    const got = await held.token.catch(() => null);
    // Another call changed the token meanwhile: look again.
    if (subagentHeld !== held) continue;
    if (got !== null && (typeof got !== "string" || got !== stale)) return got;
    break;
  }
  const token = (async (): Promise<string | { refused: string }> => {
    if (!(await sayClaim($, signal))) return { refused: INTERRUPTED_BEFORE };
    const res = await postEvent($, hook, subagentTokenEvent(claimed));
    const body = bodyOf(res);
    return res.status === 200 && typeof body.token === "string"
      ? body.token
      : { refused: refusalOf(res) };
  })();
  const held = { claim: claimed, base, token };
  subagentHeld = held;
  // A refusal or a failure is not kept: the next call asks again.
  void token
    .then((got) => {
      if (typeof got !== "string" && subagentHeld === held) subagentHeld = null;
    })
    .catch(() => {
      if (subagentHeld === held) subagentHeld = null;
    });
  return token;
}

/**
 * Begins or resumes the round on the hook route with the window's subagent
 * token: devcorner's answer, or its refusal. A held token refused as no
 * longer valid (401: expired at its 24 hours, or revoked) is made again
 * once; any other refusal stands, so a mint never stops the window's other
 * children for a refusal it would not cure.
 */
async function beginRound(
  $: Engine,
  claimed: string,
  hook: string,
  event: Record<string, unknown>,
  signal: AbortSignal,
): Promise<{ token: string; begun: Record<string, unknown> } | string> {
  let stale: string | null = null;
  for (let tries = 0; tries < 2; tries++) {
    const token = await subagentTokenOf($, claimed, hook, stale, signal);
    if (typeof token !== "string") return token.refused;
    const res = await postEvent($, token, event);
    if (res.status === 200) return { token, begun: bodyOf(res) };
    if (res.status !== 401) return refusalOf(res);
    stale = token;
  }
  return "devcorner refused this window's new subagent token too: sign this machine in again with /dc login.";
}

/**
 * The branch a review child reads its change against: origin's default
 * branch as the clone knows it, else origin's main or master, else the
 * branch the checkout is on.
 */
async function reviewBaseIn(
  $: Engine,
  root: string,
  branch: string | undefined,
): Promise<string> {
  const git = (args: string[]) =>
    $.process.run(["git", ...args], { cwd: root, timeoutMs: 5_000 });
  const head = await git([
    "symbolic-ref",
    "--quiet",
    "--short",
    "refs/remotes/origin/HEAD",
  ]);
  const named = head.exitCode === 0 ? head.stdout.trim() : "";
  if (named.startsWith("origin/")) return named.slice("origin/".length);
  for (const name of ["main", "master"])
    if (
      (
        await git([
          "rev-parse",
          "--verify",
          "--quiet",
          `refs/remotes/origin/${name}`,
        ])
      ).exitCode === 0
    )
      return name;
  return branch ?? "HEAD";
}

/** A folder made for its owner alone. */
async function privateFolder($: Engine, dir: string): Promise<void> {
  await $.process.run(["sh", "-c", 'umask 077 && mkdir -p "$1"', "sh", dir], {
    timeoutMs: 5_000,
  });
}

/**
 * The children's folder cleaned (dc-d2050 8.3): a Pi whose launcher was
 * killed outright is stopped, by its process group, once its pid file is
 * older than any round runs and its command line still names its child's
 * folder, so no other process is ever signalled; and a child whose folder
 * nothing touched for 24 hours (its last round's patch, or a launcher's pid
 * file, is written into it) goes with its clone, its Pi conversation and
 * its patches.
 */
async function sweepChildren($: Engine, children: string): Promise<void> {
  const swept = await $.process.run(
    [
      "sh",
      "-c",
      [
        '[ -d "$1" ] || exit 0',
        'for f in "$1"/*/pi.pid; do',
        '  [ -f "$f" ] || continue',
        '  [ -n "$(find "$f" -mmin +70)" ] || continue',
        '  d="${f%/pi.pid}"; p="$(cat "$f")"',
        '  case "$(ps -o args= -p "$p" 2>/dev/null)" in *"$d"*) kill -TERM -- "-$p" 2>/dev/null ;; esac',
        '  rm -f "$f"',
        "done",
        // Each folder's age is read just before it is removed, since a resume
        // touches its child's folder (`keepChild`). A folder kept, or gone to
        // another sweep, is no failure; only a removal that fails is. A glob
        // lists them, not find, which fails on a folder gone under it.
        "s=0",
        'for d in "$1"/*/; do',
        '  d="${d%/}"',
        '  [ -n "$(find "$d" -maxdepth 0 -mmin +1440 2>/dev/null)" ] || continue',
        '  rm -rf "$d" || s=1',
        "done",
        "exit $s",
      ].join("\n"),
      "sh",
      children,
    ],
    { timeoutMs: 60_000 },
  );
  if (swept.exitCode !== 0)
    throw new Error(
      `the sweep ended with ${swept.exitCode}: ${swept.stderr.trim().slice(-800)}`,
    );
}

/**
 * Marks a resumed child's folder as in use as soon as devcorner answers the
 * resume, so a sweep running beside it, from another round's end, does not
 * remove it. The folder is named by the child's full session id, which
 * devcorner's answer gives (`begun.child`), not by the call's own spelling;
 * a name that no session id can be is left alone.
 */
async function keepChild(
  $: Engine,
  children: string,
  child: string,
): Promise<void> {
  if (!/^[\w][\w.@-]*$/.test(child) || child.includes("..")) return;
  await $.process.run(
    [
      "sh",
      "-c",
      '[ -d "$1" ] && touch "$1"; exit 0',
      "sh",
      `${children}/${child}`,
    ],
    {
      timeoutMs: 10_000,
    },
  );
}

/** `sweepChildren` at a session's start, when there is a children's folder. */
async function sweepAtStart($: Engine): Promise<void> {
  const dir = await localAgentDir($);
  if (dir !== undefined && (await $.fs.exists(`${dir}/children`)))
    await sweepChildren($, `${dir}/children`);
}

/**
 * Answers a subagent call on this laptop (dc-d2050 2.2): the call's own
 * gate, what it needs here, the launcher (its Pi fetched on the person's
 * first yes), the round begun on devcorner, then the launcher run to its end in
 * the repo's root with the spec on its standard input and the session's
 * DEVCORNER_TOKEN blanked, its lines read, the round ended on devcorner and
 * the child's answer and patch answered as the tool's result. An interrupt
 * aborts `signal`: Claude Code then stops the launcher and its whole tree
 * and never runs this hook's code after the loop again, so the round's end
 * is posted from the abort listener at once.
 */
async function answerSubagent(
  $: Engine,
  e: { tool: string } & Record<string, unknown>,
  signal: AbortSignal,
): Promise<{ result: string } | { deny: string }> {
  const args = callArguments(e);
  const ask = subagentCallOf(args);
  if (typeof ask === "string") return { deny: ask };

  // A call a hook answers meets no permission prompt, so the session's own
  // rules are asked here: a deny refuses, an ask is the person's below.
  const verdict = await $.tool.check({ tool: e.tool, input: args });
  if (verdict.decision === "deny")
    return {
      deny:
        verdict.reason ??
        "A permission rule of this session denies devcorner's subagent.",
    };

  const refused = await processRefused($);
  if (refused !== null) return { deny: refused };
  const hook = await tokenOf($);
  if (hook === null)
    return { deny: (await inCloud($)) ? LOCAL_IN_CLOUD : LOCAL_SIGNED_OUT };
  const claimed = await claimOf($);
  if (claimed === null) return { deny: LOCAL_NO_SESSION };
  const dir = await localAgentDir($);
  if (dir === undefined)
    return {
      deny: "This machine has no home folder to keep devcorner's local agent and its children in.",
    };
  const launcher = await localLauncherFor($);
  if (typeof launcher === "string") return { deny: launcher };
  if (verdict.decision === "ask" && !launcher.asked) {
    let said: string;
    try {
      said = await $.ui.ask(localAskText(ask), [RUN_IT, DONT_RUN]);
    } catch {
      return {
        deny: (await draws($)) ? LOCAL_DISMISSED_ASK : localNobodyText(e.tool),
      };
    }
    if (said !== RUN_IT)
      return { deny: "The person did not let devcorner's subagent run." };
  }

  const cwd = await $.session.cwd();
  const top = await $.process.run(["git", "rev-parse", "--show-toplevel"], {
    cwd,
    timeoutMs: 5_000,
  });
  const root = top.exitCode === 0 ? top.stdout.trim() : "";
  if (root === "")
    return {
      deny: "A local subagent works in a clone of this conversation's git checkout, and this folder is in none.",
    };
  const branch = (await branchIn($, root).catch(() => undefined)) ?? undefined;
  const base = await reviewBaseIn($, root, branch);
  const children = `${dir}/children`;
  await privateFolder($, children);

  const begin = await beginRound(
    $,
    claimed,
    hook.token,
    ask.resume !== null
      ? childResumeEvent({
          child: ask.resume,
          minutes: ask.minutes,
          budget_usd: ask.budget_usd,
        })
      : childBeginEvent({
          kind: ask.kind,
          description: ask.description,
          minutes: ask.minutes,
          budget_usd: ask.budget_usd,
          branch,
        }),
    signal,
  );
  if (typeof begin === "string") return { deny: begin };
  const { token, begun } = begin;
  const child = typeof begun.child === "string" ? begun.child : "";
  // Only the sweep gains from the touch, so its failure is logged and the
  // round, already begun on devcorner, goes on.
  if (ask.resume !== null && child !== "")
    await keepChild($, children, child).catch((error: unknown) =>
      $.ui.log(`marking ${child}'s folder in use failed: ${errorText(error)}`, {
        to: "debug",
      }),
    );
  const started = Date.now();

  // The round's end is posted once, whichever comes first: the launcher's
  // end, read after its loop, or an interrupt, from the abort listener.
  let ending: Promise<void> | null = null;
  const endRound = (
    outcome: string,
    reason: string | null,
    ms: number,
  ): Promise<void> => {
    ending ??= postEvent(
      $,
      token,
      childEndEvent(child, begun.round, outcome, reason, ms),
    )
      .then((res) => {
        if (res.status !== 200)
          $.ui.log(
            `devcorner did not take the end of ${child}'s round: ${refusalOf(res)}`,
            { to: "debug" },
          );
      })
      .catch((error: unknown) =>
        $.ui.log(
          `the end of ${child}'s round did not reach devcorner: ${errorText(error)}`,
          { to: "debug" },
        ),
      )
      .then(() => sweepChildren($, children))
      .catch((error: unknown) =>
        $.ui.log(
          `cleaning the children's folder after ${child}'s round failed: ${errorText(error)}`,
          { to: "debug" },
        ),
      );
    return ending;
  };
  const stopped = () =>
    void endRound(
      "stopped",
      "the person interrupted the turn",
      Date.now() - started,
    );
  if (signal.aborted) {
    stopped();
    return { deny: INTERRUPTED_BEFORE };
  }
  signal.addEventListener("abort", stopped, { once: true });

  const kept: RoundLines = { started: null, answer: null, ended: null };
  let stderr = "";
  let pending = "";
  let exit: { code: number | null; signal: string | null } | null = null;
  try {
    const run = $.process.spawn({
      argv: launcher.argv,
      cwd: root,
      // Laid over the session's environment, which cannot be removed from:
      // the launcher builds Pi's from an allowlist, and gets no hook token.
      env: { DEVCORNER_TOKEN: "" },
      input: JSON.stringify(
        launcherSpec(begun, { ask, base, children, now: started }),
      ),
    });
    for (let step = await run.next(); ; step = await run.next()) {
      if (step.done) {
        exit = step.value;
        break;
      }
      if (step.value.stream === "stderr") {
        stderr = (stderr + step.value.text).slice(-4_000);
        continue;
      }
      pending += step.value.text;
      let at: number;
      while ((at = pending.indexOf("\n")) >= 0) {
        readRoundLine(kept, pending.slice(0, at));
        pending = pending.slice(at + 1);
      }
    }
  } catch (error) {
    stderr += `\n${errorText(error)}`;
  } finally {
    signal.removeEventListener("abort", stopped);
  }
  readRoundLine(kept, pending);

  if (kept.ended === null) {
    await endRound(
      "error",
      "the launcher ended before its round did",
      Date.now() - started,
    );
    const how =
      exit === null
        ? "could not run"
        : `ended (${exit.signal ?? `exit ${exit.code}`})`;
    return {
      deny: `devcorner's local agent ${how} before its round ended: ${stderr.trim().slice(-1_500) || "it said nothing"}`,
    };
  }
  await endRound(kept.ended.outcome, kept.ended.reason, kept.ended.ms);
  return { result: childResultText(child, kept) };
}

export const register: Register = (on) => {
  // The person sees each hand-over of messages as one toast, and the model
  // gets it whole. Between tool calls and on a prompt Claude Code gives a
  // hook's context to the model without drawing it, so it stays there; at a
  // stop it draws it, so the text goes in a row of its own (`handedAtStop`).
  // A stop a hook carried on splits a mirrored window chat's turn at the
  // reply the window ended there (`carryOnAtStop`).
  on("classic.Stop", async ($, e, next) => {
    const ran = await next(e);
    const stop = e as {
      last_assistant_message?: unknown;
      background_tasks?: unknown;
    };
    // A background command killed with no word to the main loop (from
    // Claude Code's tasks dialog) leaves the list here, so the turn's end
    // tells the page.
    for (const id of endedAtStop(runningWork.keys(), stop.background_tasks))
      runningWork.delete(id);
    carryOnAtStop(ran, stop.last_assistant_message);
    return handedAtStop($, ran);
  });
  on("classic.SubagentStop", async ($, e, next) =>
    handedAtStop($, await next(e), e.agent_id),
  );
  // An API failure ended the window's turn (a usage limit, an overload, a
  // sign-in that failed): its kind is kept for the turn under way, whose
  // `turn.complete` tells the chat (`failureOf`). A subagent's is not the
  // chat's.
  on("classic.StopFailure", async ($, e, next) => {
    const failure = e as { error?: unknown; agent_id?: unknown };
    const turn = mirror?.turn ?? null;
    if (turn !== null && failure.agent_id === undefined) {
      failedTurn = {
        turn,
        words: failureWords(
          $,
          typeof failure.error === "string" ? failure.error : "unknown",
        ),
        signedOut: failure.error === "authentication_failed",
      };
      failureArrived?.();
    }
    return next(e);
  });
  // What holds a window chat's turn (see that section): a dialog of the main
  // loop's is kept as it is about to open, a command as it begins to run
  // (`tool.run`), and each let go as it ends; a Bash command the page moved
  // names its background task in its result.
  on("classic.PreToolUse", async ($, e, next) => {
    const ran = await next(e);
    // Its input names no agent: a call of the main loop's is one its
    // mirrored stream made (`mainCalls`).
    if (
      e.tool_use_id !== undefined &&
      isMainCall($, e.tool_use_id) &&
      ran.deny === undefined
    ) {
      const args = callArguments(e);
      const hold = holdOf(e.tool, args);
      if (hold?.kind === "dialog") beginHold($, e.tool_use_id, hold);
      // A subagent is listed from its start, told to the page at once.
      const agent = agentOf(e.tool, e.tool_use_id, args);
      if (agent !== null) {
        runningWork.set(agent.id, agent);
        agentCalls.add(agent.id);
        mirrorSoon($);
      }
    }
    return ran;
  });
  on("tool.run", async ($, e, next) => {
    callRuns($, e);
    return next(e);
  }).catch(($, e, next) => next(e));
  // What a foreground command of the mirrored main loop prints reaches the
  // page while it runs (see "What a running command prints"): the output
  // folder is read before the call starts, so the file it makes is new.
  on("tool.call", { tool: "Bash" }, async ($, e, next) => {
    if (mirror === null || e.tool_use_id === undefined) return next(e);
    const id = e.tool_use_id;
    shellCalls.set(id, null);
    try {
      const follows =
        e.agentId === undefined &&
        e.run_in_background !== true &&
        mirror.turn !== null &&
        isMainCall($, id);
      // A folder that cannot be found shows nothing while the command runs,
      // and the command runs as it would with no chat.
      const folder = follows ? await tasksFolderOf($).catch(() => null) : null;
      const before =
        folder === null
          ? null
          : new Set((await outputFiles($, folder)).map((one) => one.name));
      const ran = next(e);
      if (folder !== null && before !== null)
        followOutput($, id, folder, before, ran);
      const result = await ran;
      // A command that runs on in the background keeps its file, which is
      // never another call's.
      const task = (result.result as { backgroundTaskId?: unknown } | undefined)
        ?.backgroundTaskId;
      if (typeof task === "string") backgroundFiles.add(`${task}.output`);
      return result;
    } finally {
      shellCalls.delete(id);
    }
  });
  // devcorner's tools signed out in this window (`AUTHENTICATE`): the model's
  // call of Claude Code's authenticate in their place says so to devcorner,
  // and one of devcorner's own tools answering says they are back.
  on("tool.call", { tool: DEVCORNER_TOOL }, async ($, e, next) => {
    const ran = await next(e);
    if (AUTHENTICATE.test(e.tool)) toolsSeen($, true);
    else if (ran.deny === undefined && ran.isError !== true)
      toolsSeen($, false);
    return ran;
  }).catch(($, e, next) => next(e));
  on("classic.PostToolUse", async ($, e, next) => {
    if (e.agent_id === undefined) {
      // A subagent launched in the background replies later, under this call.
      const launched = launchedOf(e.tool_name, e.tool_input, e.tool_response);
      if (launched !== null && mirror !== null)
        launchedAgents.set(launched.id, {
          label: launched.label,
          key: mirror.key,
          call: e.tool_use_id,
          tool: callOutputs.get(e.tool_use_id),
        });
      // What the call printed, kept before the turn that follows tells the page.
      keepOutput($, e, false);
      keepMoved(e.tool_response);
      // A subagent's call has ended: one run in the foreground ended with
      // it, and one launched in the background goes on by its agent's id.
      if (agentCalls.delete(e.tool_use_id)) runningWork.delete(e.tool_use_id);
      const running =
        runningOf(e.tool_name, e.tool_input, e.tool_response) ?? launched;
      if (running !== null) runningWork.set(running.id, running);
      const ended = endedBy(e.tool_name, e.tool_input, e.tool_response);
      if (ended !== null) runningWork.delete(ended);
      endHold($, e.tool_use_id);
    }
    return toldToolsOut(e.tool_name, toastHandOvers($, await next(e)));
  });
  on("classic.PostToolUseFailure", async ($, e, next) => {
    if (e.agent_id === undefined) {
      // A call that failed came back with what it refused with.
      keepOutput($, e, true);
      if (agentCalls.delete(e.tool_use_id)) runningWork.delete(e.tool_use_id);
      endHold($, e.tool_use_id);
    }
    return toldToolsOut(e.tool_name, await next(e));
  });
  on("classic.UserPromptSubmit", async ($, e, next) => {
    await sayHere($, e.session_id);
    const dropped = await droppedAtTurn($, e.prompt);
    if (dropped !== null)
      return { block: dropped, suppressOriginalPrompt: true };
    const ran = await next(e);
    const given = ran.additionalContext ?? [];
    // Another hook refused the prompt: no turn begins to read what came with it.
    if (ran.block !== undefined) {
      owesUnread(await $.session.id(), given.flatMap(handedIds));
      againLater($, 0);
      return ran;
    }
    // The messages, or a compaction's briefing told late.
    const beside = given.some((text) => text.startsWith("devcorner: "));
    if (isWakePrompt(e.prompt) && !beside && !(await wakeOwed($))) {
      if (waking !== null) wakeOver($);
      return { ...ran, block: WAKE_NOT_OWED, suppressOriginalPrompt: true };
    }
    // What a hook that gave up was handed goes back before the turn's first
    // call of devcorner, whose `check` then gives it.
    void giveBack($);
    // One queued behind a turn is read after it, not by it.
    const handed = given.flatMap(handedIds);
    if ((await read($, turn)) === null) promptHanded.push(...handed);
    toastHandOvers($, ran);
    const cut = handed.filter((id) => cutMail.has(id));
    return cut.length === 0
      ? ran
      : { ...ran, additionalContext: [...given, cutMailLine(cut)] };
  });
  // A window that mirrors a window chat is told again where its replies are
  // read after each compaction, which Claude Code follows with a
  // SessionStart of source `compact`, after what the hook script gives. A
  // start or a resume mirrors nothing until its rejoin is answered, which
  // tells it then (`mirrorOpened`).
  on("classic.SessionStart", async ($, e, next) => {
    if (e.source === "resume") resumed = true;
    if (stay.arrived && e.source !== "compact") stay.source = e.source;
    const running = next(e);
    // The start of a conversation `session.start` is not raised for: begun
    // once the hook script told devcorner of it, so its rejoin is taken.
    // Never waited for here: a /resume goes on only as this hook returns.
    if (!stay.arrived && stay.conversation !== e.session_id) {
      const of = arriving(e.session_id, false);
      of.source = e.source;
      void leaveArrival($, of).catch(() => {});
      void begins($, of, running);
    }
    const ran = await running;
    if (e.source !== "compact") {
      startsHeard.add(e.session_id);
      if (stay.starting && stay.conversation === e.session_id) {
        stay.starting = false;
        void rejoinDue($);
      }
    }
    const ask = await $.env.get("DEVCORNER_RESTART_ASK").catch(() => undefined);
    const watched = ask
      ? { ...ran, watchPaths: [...(ran.watchPaths ?? []), ask] }
      : ran;
    if (e.source !== "compact" || mirror === null) return watched;
    return {
      ...watched,
      additionalContext: [
        ...(ran.additionalContext ?? []),
        LAPTOP_CHAT_INSTRUCTION,
      ],
    };
  });

  on("classic.FileChanged", async ($, e, next) => {
    await answerRestartAsk($, e.file_path).catch((error: unknown) =>
      $.ui.log(
        `devcorner did not say what a restart would lose: ${errorText(error)}`,
        { to: "debug" },
      ),
    );
    return next(e);
  });

  // A prompt emptied by no edit: submitted, cleared, or put aside (Ctrl+S),
  // which Claude Code does not tell apart. What the person submits next says
  // it is none of the last (`submittedHere`), or puts the words back at the
  // prompt.
  on("prompt.change", { origin: { kind: "clear" } }, async ($, e, next) => {
    const at = await $.clock.now();
    const during = busySince !== null && at - busySince > SUBMIT_BUSY_MS;
    emptiedAt = at;
    if (busySince !== null && !during) enteredAt = at;
    // Once it is known whether something was entered (`enteredAt`).
    $.clock.after(SUBMIT_BUSY_MS, () => void typePageWords($));
    await update($, setAside, (was) => ({
      ...was,
      times: was.times + 1,
      at,
      during,
    }));
    return next(e);
  });
  // An undo, a recall stepped out of, or any other change that left the prompt
  // empty.
  on("prompt.change", async ($, e, next) => {
    if (e.origin.kind !== "clear" && e.text.trim() === "")
      void typePageWords($);
    return next(e);
  });
  // The person's own deletion that leaves it empty, heard as the box holds it.
  // No other edit is asked for, since the prompt waits on this hook.
  on("prompt.edit", { inputText: "" }, async ($, e, next) => {
    const box = await next(e);
    if (box.text.trim() === "") $.clock.after(0, () => void typePageWords($));
    return box;
  });

  on("session.state", async ($, e, next) => {
    const closed = dialogOpen && e.status !== "waiting";
    dialogOpen = e.status === "waiting";
    if (e.status !== "idle") {
      const now = await $.clock.now();
      if (
        busySince === null &&
        emptiedAt !== null &&
        now - emptiedAt <= SUBMIT_BUSY_MS
      )
        enteredAt = now;
      busySince ??= now;
    } else {
      busySince = null;
      enteredAt = null;
      if (enteredHere) {
        enteredHere = false;
        void takesAgain($);
      }
    }
    if (e.status === "idle" || closed) void typePageWords($);
    return next(e);
  });

  // Two things typed there submit no prompt and run no command: a shell line
  // (`!`), whose row comes once it ends, and a slash command Claude Code does
  // not know.
  on("session.append", { door: ["command", "notice"] }, async ($, e, next) => {
    if (submittedApart(e.message)) await submittedHere($);
    // A slash command's row says who gave it, as a prompt's does.
    const { content, isMeta } = e.message;
    if (e.agentId === undefined && e.door === "command") {
      const said = String(content[0]?.text ?? "");
      const row = promptRow(said, e.origin, isMeta, content, "command");
      // Words that begin with any tag Claude Code wraps its own lines in have
      // such a row too. They were submitted, as `saidOf` says; a shell line
      // and a local command's output never are, and it gives their row back.
      if (
        row.command !== null ||
        saidOf({ text: said, row }, await $.clock.now(), false) !== row
      )
        await promptsRow($, row);
    }
    return next(e);
  });

  on("session.append", { door: ["queue", "prompt"] }, async ($, e, next) => {
    let row: PromptRow | null = null;
    if (e.agentId === undefined && e.door === "prompt") {
      const { content, isMeta } = e.message;
      // The prompt is the row's first text: what a hook adds to it follows.
      const said = content.find((block) => block.type === "text");
      row = promptRow(String(said?.text ?? ""), e.origin, isMeta, content);
      await promptsRow($, row);
    }
    if (e.agentId === undefined && (await read($, sentHere)).length > 0) {
      const text = e.message.content
        .map((block) => (block.type === "text" ? block.text : ""))
        .join("");
      if (await sentRow($, e.door as "queue" | "prompt", text)) {
        const back = await sentBegins($, {
          text,
          attached: e.message.content.some((block) => block.type !== "text"),
        });
        if (row !== null && back) {
          row.back = true;
          void keepPrompts($);
        }
      }
    }
    return next(e);
  });

  // What Claude Code hands the turn that runs of what waits in its queue,
  // after a step's results. A slash command and a shell line it never does.
  // The queue's row of it as it was sent may come once the next step began.
  on("session.append", { door: "delivery" }, async ($, e, next) => {
    if (e.agentId !== undefined) return next(e);
    const { content, isMeta } = e.message;
    const handed = String(content[0]?.text ?? "");
    const text = await wordsHanded($, handed);
    const row = {
      ...promptRow(text ?? handed, e.origin, isMeta, content),
      key: e.uuid,
    };
    // Only the person's own words, by the rule of a turn's opening (`saidOf`,
    // `turnWords`), and no plugin's, which speaks for no person into a turn
    // that runs, `asUser` or not; and none where the session is left, which
    // puts them back at the prompt.
    const said =
      text === null ? null : saidOf({ text, row }, await $.clock.now(), false);
    if (
      text === null ||
      said?.origin?.kind === "plugin" ||
      turnWords(text, said).from !== "window"
    )
      await leftOut($, row);
    else if (!(await sentBegins($, sentAs(text)))) await promptsJoin($, row);
    return next(e);
  });

  // What Claude Code itself says to the main conversation: the row a stopped
  // turn leaves, and a message no prompt was submitted for and it does not
  // hide, a teammate's, which begins a turn.
  on("session.append", { door: "note" }, async ($, e, next) => {
    const { content, isMeta } = e.message;
    if (e.agentId === undefined && e.origin.kind === "engine") {
      const said = content.flatMap((block) =>
        block.type === "text" ? [String(block.text)] : [],
      );
      if (said.some((text) => text.startsWith(INTERRUPTED)))
        await promptsCut($);
      else if (isMeta !== true && said.length > 0)
        await promptsRow($, promptRow(said[0]!, e.origin, isMeta, content));
    }
    return next(e);
  });

  // Every compaction of the main conversation that takes its place: `/compact`
  // from the page or typed here, and Claude Code's own. One made ahead of
  // time (`precompute`) holds nothing up.
  on("session.compact", async ($, e, next) => {
    if (e.agentId !== undefined || e.trigger === "precompute") return next(e);
    compactions += 1;
    tellCompacting($);
    try {
      return await next(e);
    } finally {
      compactions -= 1;
      tellCompacting($);
    }
  });

  on("command.run", async ($, e, next) => {
    // The answer /btw shows is in no conversation: while it may be open the
    // prompt counts as cleared.
    if (e.origin?.kind !== "composer") return next(e);
    if (e.command === "btw") enteredHere = true;
    else await submittedHere($);
    await (leavingTaken ??= takeLeaving($));
    if (leaving?.taking !== true) return next(e);
    await tookSent($, {
      text: slashLine(e.command, e.args),
      attached: false,
    });
    return { text: TAKEN_BACK };
  });

  // The engine raises this when a window moves a whole point, after a turn.
  on("session.measure", async ($, e, next) => {
    if (e.changed.includes("rateLimits")) void reportCapacity($, e.rateLimits);
    return next(e);
  });

  // A cloud session's reading rides on a devcorner call the agent makes
  // anyway, with no step of the agent's (dc-t221): a Bash step to carry it
  // out reads as exfiltration to the cloud's permission check, which refused
  // every one (dc-c383).
  on("tool.call", { tool: CARRIER }, async ($, e, next) => {
    const carried = await carriedCapacity($, e as CarrierCall);
    if (!carried) return next(e);
    const { reading, before } = carried;
    // `capacity` is the argument devcorner reads, which no tool type declares.
    const ran = await next({ ...e, capacity: reading } as typeof e);
    if (ran.deny === undefined && ran.isError !== true) return ran;
    // A failed call may not have kept it: the next one carries it.
    if (capacityCarried === reading) capacityCarried = before;
    if (ran.deny === undefined) return ran;
    // Refused with it: the agent's call goes as it made it, and no later
    // call carries one.
    capacityRefused = true;
    return next(e);
  });

  // A browse that opens a page on this machine puts the machine on line
  // first (`machineOnLine`), then goes with on: "machine". While a browse of
  // the person's runs on that canvas, it goes as it was made, to where that
  // one runs. Where the machine cannot come on line, an open that named it
  // is refused with why, and one that named neither goes as it was made, to
  // devcorner's browser. A helper devcorner found no machine of (its socket
  // gone, a browse ended a moment before) is forgotten, so the next open
  // starts another.
  on("tool.call", { tool: CANVAS_CALL }, async ($, e, next) => {
    const asked = machineBrowseOf(callArguments(e));
    if (asked === null) return next(e);
    const ready = await machineOnLine($, asked.canvas);
    if ("why" in ready)
      return asked.asked
        ? {
            deny: `devcorner's plugin could not open a browser on this machine: ${ready.why}. Nothing was sent to devcorner.`,
          }
        : next(e);
    if ("running" in ready) return next(e);
    const ran = await next(onMachine(e as Record<string, unknown>) as typeof e);
    if (
      ran.isError === true &&
      /no machine of yours is on line/.test(ran.text ?? "")
    )
      forgetBrowseHelper(asked.canvas);
    return ran;
  }).catch(($, e, next) => next(e));

  // devcorner's subagent tool, answered on this laptop and never passed on
  // to devcorner's server, which only refuses it. A failure is the call's
  // error, in its own words.
  on("tool.call", { tool: SUBAGENT_CALL }, async ($, e, next) => {
    try {
      return await answerSubagent(
        $,
        e as { tool: string } & Record<string, unknown>,
        next.signal,
      );
    } catch (error) {
      return {
        deny: `devcorner's plugin could not run the subagent: ${errorText(error)}`,
      };
    }
  });

  on("session.start", async ($, e, next) => {
    const of = arriving(null, true);
    // This copy is the window's newest from here on: one a reload replaced
    // finds it named, and begins no conversation the window still goes to.
    let before: string | null = null;
    await update($, generation, (was) => {
      before = was;
      return GENERATION;
    }).catch(() => {});
    await (owedTaken ??= takeOwed($));
    void leaveSessions($);
    const coming = await read($, arrival).catch(() => null);
    replacedOne ||=
      coming !== null || (before !== null && before !== GENERATION);
    of.conversation = coming?.conversation ?? (await $.session.id());
    if (coming !== null) {
      of.along = Promise.resolve(coming.along);
      of.arrived = false;
    } else if (before !== null) {
      of.reloaded = true;
      of.cameAt = await read($, cameAt).catch(() => null);
      of.openedAt = await read($, openedAt).catch(() => null);
      if (of.cameAt === null) of.openedAt ??= 0;
    } else of.starting = !startsHeard.has(of.conversation);
    const header = await $.env.get("DEVCORNER_LAUNCH");
    directed = header
      ? {
          header,
          root: (await $.env.get("DEVCORNER_LAUNCH_ROOT")) ?? "",
          wakes: (await $.env.get("DEVCORNER_LAUNCH_WAKES")) === "1",
        }
      : null;
    try {
      await $.command.register({
        name: "dc",
        description:
          "devcorner: the project's picture (/dc), what this session is on and did lately (/dc now), what waits on you by work stream (/dc waits), your live sessions in every project (/dc sessions), sign this machine in or out (/dc login, /dc logout), rename this machine (/dc machine MacBook Air 1), name this conversation (/dc name reviewer), mirror this window as a window chat you can drive from devcorner (/dc chat [title], /dc chat off, /dc continue me-k3), let a window chat's page run shell lines in its window (/dc shell on, /dc shell off, /dc shell status), send your words to another conversation of yours (/dc send me-h3 text), have another session of yours do something and answer here (/dc ask me-s4 run the tests), copy a paste an agent wrote for you (/dc paste) or list them (/dc pastes), install devcorner's local agent, which runs devcorner's subagents on this laptop (/dc local-agent install), set up a repo devcorner does not know, or say your setup steps in one it knows (/dc setup), send the steps' check run (/dc setup check) or hide the offer (/dc hide), or ask it something (/dc board)",
        argumentHint:
          "[now | waits | sessions | login | logout | machine [<name>] | name [<name>] | chat [<title> | off] | continue <chat> [--takeover] | shell [on | off | status] | send <to> <text> | ask <to> <task> | paste [<id>] | pastes | local-agent install | setup [check] | hide | what to ask]",
      });
    } catch {
      /* stay silent */
    }
    // The hooks' copy of the machine's token is made what the store says,
    // and the headers helper is handed DEVCORNER_TOKEN, which it cannot see.
    if (!directed)
      await Promise.all([
        syncHandOver($).catch(() => {}),
        syncEnvHandOver($).catch(() => {}),
      ]);
    // Local children's leftovers: a Pi a killed launcher left, and files
    // past their 24 hours.
    void sweepAtStart($).catch((error: unknown) =>
      $.ui.log(
        `devcorner could not clean its local children's folder: ${errorText(error)}`,
        { to: "debug" },
      ),
    );
    // With no token, delivery is off: said, and offered once (dc-t576).
    if (!directed) void offerDelivery($);
    const begun = begins($, of, Promise.resolve());
    // The hooks of a switch under way go on in the copy before this one.
    if (coming === null) await begun;
    return next(e);
  });

  on("session.end", async ($, e, next) => {
    stopAsking();
    stopFresh();
    forgetSession();
    // The chat waits for this session's return, or another window's
    // /dc continue; devcorner calls the window gone after two minutes. A
    // new conversation in this window (a /clear) rejoins it by itself
    // (`beginSession`).
    const along = passedOn($, stay, mirror?.thread ?? null, e.sessionId);
    stay = newStay(null, along, false);
    const left = mirror;
    // Queued behind a /clear, the turn of the page's words typed in begins
    // after it, and devcorner hands them until one does.
    stopMirror($, null, true);
    // A turn whose posts have not all gone still reaches its page.
    if (left !== null && (left.unsent.length > 0 || left.turn !== null)) {
      leftOwing.set(left.thread, left);
      endingTurn = null;
      if (left.retry !== undefined) {
        left.retry = undefined;
        void mirrorPost($, { retry: true, of: left }).catch(() => undefined);
      }
    }
    // Its store keeps them for its return.
    keptJoins.clear();
    exchanges.length = 0;
    // The task list was this session's: the next one keeps its own.
    windowTasks.clear();
    // Read before the conversation's `$.state` goes with it.
    ownKey ??= await read($, windowKey).catch(() => null);
    await promptsCut($);
    await along;
    return next(e);
  });

  // What the engine says of each prompt as it is submitted: where it came
  // from, its slash command, whether the person saw it typed. The turn it
  // begins reads it (`turnWords`), so a window chat keeps a prompt the
  // harness made as a short line, never as the person's words. Only seen,
  // never changed, but for the page's words said to another chat, dropped.
  on("prompt.submit", async ($, e, next) => {
    if (e.origin?.kind === "composer") {
      const waits = e.turnId !== undefined;
      // A copy a reload loads is told once more of words that waited then, as
      // they begin their turn: they leave the queue here, and not again by
      // their row.
      const again =
        !waits &&
        (await read($, sentHere)).length > 0 &&
        (await sentRow($, "prompt", e.text));
      if (!again) await submittedHere($, waits);
      if (waits)
        await update($, sentHere, (sent) => [
          ...sent,
          { text: e.text, kept: false },
        ]);
    }
    if (e.origin?.kind === "plugin") await (owedTaken ??= takeOwed($));
    if (
      e.origin?.kind === "plugin" &&
      typedFromPage !== null &&
      typedFromPage.prompt === e.text &&
      (await forAnotherChat($, typedFromPage))
    ) {
      // The copy that typed them may be gone, and let go of its own.
      letGoTyped($);
      return { drop: OTHER_CHAT };
    }
    // The images pasted with it are read now, since the engine gives their
    // bytes only while the prompt is submitted, with the image files dragged
    // into the window, which come as their paths in the words; only for the
    // person's own words, typed here (`typedHere`), and only while this
    // window mirrors a window chat, or has one on its way back, the one place
    // they go: its turn sends them with those words (`begin.images`).
    const images: WindowImage[] = [];
    if (
      typedHere(e) &&
      (mirror !== null || (await chatToCome($, stay)) !== null)
    ) {
      images.push(
        ...(await pastedImages(e.attachments, (id, offset) =>
          $.prompt.media(offset === undefined ? { id } : { id, offset }),
        )),
      );
      // A file the engine attached already, and still named, goes once; no
      // more are read than are left to send.
      const paths = droppedImagePaths(e.text)
        .filter((path) => !images.some((one) => path.endsWith(`/${one.name}`)))
        .slice(0, Math.max(0, MAX_PASTED_IMAGES - images.length));
      images.push(
        ...(await droppedImages(paths, (path) =>
          $.fs.read(path, { as: "bytes" }),
        )),
      );
    }
    // A command from the page that submits a prompt (a skill, a plugin's
    // command, an MCP prompt) begins its turn with it: that turn is the
    // page's line, and this prompt is the one it was submitted as.
    if (
      commandFromPage !== null &&
      e.origin?.kind === "plugin" &&
      e.command?.name === commandFromPage.name
    ) {
      commandFromPage.typed.prompt = e.text;
      commandFromPage.typed.command = commandFromPage.name;
      commandFromPage.typed.since = await $.clock.now();
      typedFromPage = commandFromPage.typed;
      await keepOwed($);
    }
    // A background command's notification says it runs no more, whether it
    // joins a turn under way or begins one; the window's next post tells
    // the page.
    if (e.origin?.kind === "task-notification") {
      const ended = endedTasks(e.text);
      for (const id of ended) runningWork.delete(id);
      // The person stopped them all from the page: nothing to go on with.
      if (ended.length > 0 && ended.every((id) => stoppedTasks.has(id))) {
        for (const id of ended) stoppedTasks.delete(id);
        return { drop: "Stopped from devcorner's page." };
      }
      // One that joins the turn under way brings its subagent's reply there.
      drawReplies($, ended);
    }
    const seen: PromptSeen = {
      text: e.text,
      origin: e.origin ?? null,
      command: e.command ?? null,
      meta: e.isMeta === true,
      at: await $.clock.now(),
      behind: e.turnId !== undefined,
      attached: (e.attachments ?? []).length > 0,
      images: withinPost(images),
    };
    noteSubmitted(submitted, seen);
    // Words sent behind a turn begin theirs by their row (`sentRow`).
    const sent = e.turnId === undefined ? typedAs(seen) : null;
    if (sent !== null) seen.back = await sentBegins($, sent);
    return next(e);
  });

  on("turn.start", async ($, e, next) => {
    // A subagent's turn is not the conversation's: its prompt is the Agent
    // call's, and its run is a part of the turn under way.
    if (e.agentId !== undefined) return next(e);
    stopAsking();
    enteredAt = null;
    let place = (_elsewhere: boolean) => {};
    placed = {
      turn: e.turnId,
      elsewhere: new Promise((resolve) => (place = resolve)),
    };
    const rows = await promptsBegin($, e.turnId, e.text);
    const opening = openingOf(rows, e.text, await $.clock.now());
    for (const row of rows)
      if (row.command === null && !opening.some((one) => one.row === row))
        await leftOut($, row);
    await (owedTaken ??= takeOwed($));
    const ours = pagePrompt(opening) === -1 ? null : typedFromPage;
    if (await turnTaken($, e.turnId, opening)) unasked = e.turnId;
    if (ours === null) place(false);
    const of = stay;
    await update($, turn, () => e.turnId).catch(() => {});
    /**
     * What the turn begins with, read once: this window's conversation, kept
     * for an opening; and its window chat's turn, begun there with its words.
     * A wake's prompt is the plugin's, never the person's words, so an
     * opening's history leaves it out and the chat keeps it as devcorner's
     * line; a prompt the harness or another plugin made (a background task's
     * end, a reminder, another session's message) is left out too, and the
     * chat keeps its short line. Only the turn the page's words were submitted
     * as takes them: a turn that began first, a wake's or the person's own,
     * leaves them waiting for their own, since a page's bubble under another
     * turn's reply, and the same words typed again later, is what this window
     * must never draw.
     */
    const opens = async () => {
      const pageAt = pagePrompt(opening);
      const ownAt = ownPrompt(opening, pageAt);
      const page = pageAt === -1 ? null : typedFromPage;
      if (page !== null) {
        typedFromPage = null;
        // devcorner names them waiting until it has this turn's beginning.
        const { keys } = page;
        for (const key of keys) handedFromPage.add(key);
        pageWords = pageWords.filter((w) => !keys.includes(w.key));
        heldUntil(keys, await $.clock.now());
      }
      // A background command's end begins a turn with its notification: it
      // runs no more, which this turn's beginning tells the page.
      const ended = opening.flatMap(({ text }) => endedTasks(text));
      for (const id of ended) runningWork.delete(id);
      // The note of a move to the background, submitted alone, is the page's
      // doing, kept as the harness's line, never as the person's words.
      const carried = carryingOn && ownAt !== -1;
      if (carried) carryingOn = false;
      const seenAs = seenOf(opening, await $.clock.now());
      const sent: Sent[] = [];
      const begun = opening.map(({ text }, at): Begun => {
        if (at === pageAt && page !== null)
          return { text: page.text, from: "page", took: page.keys, images: [] };
        if (at === wakeAt) return { text, from: "wake", took: [], images: [] };
        const seen = seenAs[at] ?? null;
        const theirs = typedAs(seen);
        if (theirs !== null) sent.push(theirs);
        // Claude Code goes on with the turn a crash cut off with no prompt at
        // all, before anything else in the session it brought back.
        const goesOn = resumed && seen === null && text.trim() === "";
        const words: TurnWords =
          carried && at === ownAt
            ? { from: "harness", text: BACKGROUND_LINE }
            : goesOn
              ? { from: "harness", text: RESTARTED_LINE }
              : turnWords(text, seen);
        // Only the person's own words typed here carry what they pasted, and
        // when they were typed behind a turn.
        if (words.from !== "window")
          return { ...words, took: [], images: [], ...(goesOn && { goesOn }) };
        const { images = [], at: typedAt, behind } = seen ?? {};
        return {
          ...words,
          took: [],
          images,
          ...(behind && { at: typedAt }),
        };
      });
      resumed = false;
      turnSent = sent.length === 0 ? null : { turn: e.turnId, sent };
      return { page, ended, sent, begun };
    };
    /** Gives the turn its place in its chat: in the window's mirror, or in the one that keeps it until the chat is back. Null for a turn of no chat's, and for one whose conversation the window left as it began, which is no other's. */
    const begins = async (begun: readonly Begun[]): Promise<Mirror | null> => {
      const coming = await chatToCome($, of);
      const conversation = of.conversation ?? (await $.session.id());
      if (of !== stay) return null;
      const m =
        mirror ??
        (coming === null || of.settled
          ? null
          : mirrorToCome(coming, conversation));
      if (m === null) return null;
      // A turn begun for asks ends first; what still waits is asked again in
      // this one. A shell line's from the page ends there too, and runs on.
      endAskTurn($);
      leaveShellTurn($);
      // So does the live turn of a line another copy runs, which this one
      // posts once it ended (`postKeptShell`).
      for (const wait of keptShellWaits.values())
        if (wait.drawn && wait.thread === m.thread) wait.left = true;
      m.turn = e.turnId;
      m.part = 0;
      m.parts = [];
      // Words waiting already came before this turn's reply, not during it.
      waitedAtStart = new Set(pageWords.map((w) => w.key));
      beginPart($, m, e.turnId, beginOf(begun));
      return m;
    };
    const wakeAt = opening.findIndex(({ text }) => isWakePrompt(text));
    let opened: Awaited<ReturnType<typeof opens>> | null = null;
    let kept: Mirror | null = null;
    // Claude Code lets the model speak after some 3 s of this hook, answered
    // or not. So a turn whose chat is still to come back has its place before
    // that is waited for, and what is said meanwhile is kept there. The page's
    // words alone wait for it first: whether they are asked here depends on
    // it, and their step waits too (`placed`).
    if (mirror === null && ours === null && unasked !== e.turnId) {
      opened = await opens();
      kept = await begins(opened.begun);
    }
    try {
      if (mirror === null) {
        await rejoinForTurn($);
        // A rejoin taken meanwhile set a timer to ask again (`mirrorOpened`);
        // cancel it if it has not fired, as the call above did the one before.
        // An ask already running reads `turn` first and returns.
        stopAsking();
      } else if (
        ours !== null &&
        (await $.clock.now()) - ours.since > WORDS_WAITED_MS
      )
        await answerOf(
          $,
          mirrorPost($, { look: true }).then(
            () => null,
            () => null,
          ),
          HOOK_WAIT_MS,
        );
    } finally {
      if (ours !== null && mirror?.thread !== ours.thread) unasked = e.turnId;
      place(unasked === e.turnId);
    }
    // A turn begins the holds again: its session may be tied to a live one,
    // and its start is a fresh attempt after a window chat's hold failed or
    // answered at once in a row. Only that backoff: a held request left to
    // rest after it answered at once is not reopened by a turn's end.
    sessionAside = null;
    if (mirror !== null) {
      holdFailures = 0;
      holdAfter = 0;
    }
    // A turn has begun: its prompt hook hands over what waits. The wake's own
    // is the one that holds its prompt: another that began first leaves it to
    // begin later.
    wokeAt = null;
    const by = wakeAt === -1 ? null : wakeBy(waking?.for ?? null);
    if (wakeAt !== -1 || waking?.entered === true) waking = null;
    if (by !== null) await update($, woke, () => by.for).catch(() => {});
    void keepFresh($);
    if (unasked === e.turnId) {
      if (ours !== null) letGoTyped($);
      return next(e);
    }
    // A mirrored chat's page is heard in the turn too: a window whose
    // sockets were not started yet starts them (`ask`).
    if (
      mirror !== null &&
      listener === null &&
      (await draws($).catch(() => false))
    )
      askIn($, 0, true);
    const { page, ended, sent, begun } = (opened ??= await opens());
    // The move was heard since this turn began, before the chat had any of it.
    if (sent.length > 0 && mirror === null && leaving?.taking === true) {
      unasked = e.turnId;
      // It is no turn of the chat's, which goes on elsewhere.
      const m = mirrorWith(e.turnId);
      if (m !== null) {
        letTurnGo(m);
        void keepOwed($);
      }
      if (turnSent !== null) {
        for (const one of sent) await tookSent($, one, true);
        await joinedBack($, e.turnId);
      }
      return next(e);
    }
    // Who started it, for devcorner's count of a chain of wakes (dc-t312):
    // words typed on the page are the person's too.
    void postTurn(
      $,
      e.turnId,
      by ?? {
        by: begun.every(({ from }) => from === "harness" || from === "wake")
          ? "harness"
          : "person",
      },
    );
    for (const { from, text } of begun)
      if (from === "window" || from === "page")
        keepExchange(exchanges, "person", text);
    // A turn the person began lets go of the page's words a stop held.
    if (begun.some((one) => one.from === "window")) {
      letGoHeld();
      stoppedInWindow = null;
    }
    if (kept === null) await begins(begun);
    if (mirror !== null && mirror.turn === e.turnId) {
      drawReplies($, ended);
      mirrorBeat($);
    }
    if (page !== null) void keepOwed($);
    // What joined it before its beginning was heard follows that.
    await tellTyped($, e.turnId, mirrorWith(e.turnId));
    return next(e);
  });

  // The model's reply as it streams, for this window's window chat: each
  // chunk passes on as it came, and its parts are posted in batches. A
  // subagent's steps are not the chat's.
  on("turn.step", async function* ($, e, next) {
    if (e.agentId === undefined) await promptsStep($, e.turnId);
    const says =
      e.agentId === undefined ? await inModelsPlace($, e.turnId) : null;
    if (says !== null) {
      yield { kind: "text", index: 0, text: says };
      yield { kind: "stop", stopReason: "end_turn", usage: null };
      return {
        turnId: e.turnId,
        index: e.index,
        answer: says,
        toolUses: [],
        stopReason: "end_turn",
        usage: null,
      };
    }
    if (e.agentId === undefined && mirror?.turn !== e.turnId)
      await mirrorOfTurn($, e.turnId);
    const mirrored = () =>
      e.agentId === undefined ? mirrorWith(e.turnId) : null;
    // A subagent may run at an effort of its own; the window's is the main loop's.
    if (e.agentId === undefined) {
      windowEffort = typeof e.effort === "string" ? e.effort : null;
      retries = { made: 0, shown: false };
    }
    // An agent going on, the main loop or a subagent, means any dialog it
    // waited on was answered; and after a stop a stop hook carried on, that
    // the next part begins.
    if (mirror !== null) closeLooseAsks($, e.agentId ?? null);
    // The main loop going on means its calls before ended: none holds it,
    // and a subagent call of them that never came back (its permission
    // denied) runs no more.
    if (e.agentId === undefined) {
      if (mirrorWith(e.turnId) !== null) endLeftCalls($);
      endHolds($);
      endAgentCalls();
    }
    const going = mirrored();
    if (going !== null) {
      nextPart($, going);
      // What joined after the last step's results comes before this one's words.
      await tellTyped($, e.turnId, going);
    }
    // The page's words this request carries, which its answer shows read, and
    // the model the window is set to as it goes: any joined, and any picked,
    // while it is answered belong to the next one.
    const carried = going === null ? [] : await carriedJoins($);
    const asked = going === null ? null : $.session.model().catch(() => null);
    let answers = false;
    try {
      for await (const chunk of next(e)) {
        if (
          e.agentId === undefined &&
          (chunk.kind === "tool" ||
            (chunk.kind === "text" && chunk.text.trim() !== ""))
        )
          promptHanded = [];
        // Before its first words, so the head names the model they are of.
        const set = !answers && chunk.kind !== "engine" ? await asked : null;
        const m = mirrored();
        if (m !== null) {
          if (!answers && chunk.kind !== "engine") {
            answers = true;
            readJoined($, m, carried);
            tellServed($, m, e.model, set || e.model);
          }
          modelAnswered = m.turn;
          mirrorChunk($, m, chunk);
        }
        yield chunk;
      }
      // A response that ended with no stop of its own leaves nothing open for
      // the next one to run into.
      const m = mirrored();
      if (m !== null)
        mirrorChunk($, m, { kind: "stop", stopReason: null, usage: null });
    } finally {
      // A step that ends before any chunk, as when Claude Code goes to a
      // fallback model, leaves the next one to begin with the line unsaid.
      const m = mirrored();
      if (m !== null && retries?.shown) endRetryLine($, m);
      if (e.agentId === undefined) retries = null;
    }
  });

  // Words joined to a turn that ended before its model read them are sent to
  // it no more: they come in a turn of their own.
  on("prompt.attachment", async ($, e, next) => {
    const row = await next(e);
    return { ...row, text: row.text && withoutUnread(row.text) };
  });

  // A request of the main loop's Claude Code tries again by itself. A
  // subagent's says nothing of the turn's own.
  on("session.append", { door: "notice" }, ($, e, next) => {
    if (e.agentId === undefined && e.message.name === "api_error") tellRetry($);
    return next(e);
  });

  // A background task's end is queued as it comes, and handed to the turn only
  // at its next step: while a permission or a question waits on the person
  // that may be hours away, so the page's list hears of it here.
  on("session.append", { door: "queue" }, ($, e, next) => {
    if (e.origin.kind === "engine") {
      const text = e.message.content
        .map((block) => (block.type === "text" ? block.text : ""))
        .join("\n");
      const left = endedTasks(text).filter((id) => runningWork.delete(id));
      // With no turn under way, the turn it begins says so.
      if (left.length > 0 && mirror !== null && mirror.turn !== null)
        mirrorSoon($);
    }
    return next(e);
  });

  on("turn.complete", async ($, e, next) => {
    // A subagent's turn is not the conversation's: its end only refreshes
    // the row, at most every 30 s, and closes what it still asked, on the
    // page too.
    if (e.agentId !== undefined) {
      for (const [id, one] of [...asks])
        if (one.agent === e.agentId) closeAsk($, id, "expired");
      if (e.isAborted !== true) tellReply($, e.agentId, e.answer);
      void refresh($);
      return next(e);
    }
    stopFresh();
    const unread = promptHanded;
    promptHanded = [];
    // Before the window may leave the conversation, at a wait below.
    owesUnread(await $.session.id(), unread);
    // A subagent call still listed by its own id never came back (the turn
    // was stopped): it runs no more.
    endAgentCalls();
    // Until its end is posted, this event alone types the page's words
    // (`endingTurn`).
    // The window may leave its conversation at any wait below: the end goes to
    // the chat the turn is of (`leftOwing`).
    endQueued = null;
    const m =
      mirror?.turn === e.turnId ? mirror : await mirrorOfTurn($, e.turnId);
    if (m !== null) endingTurn = e.turnId;
    // Its end's answer names what still waits of the words it held.
    pageWaited();
    // What no step told: it was stopped first, or its window has no chat.
    await tellTyped($, e.turnId, m);
    /** The turn's end on its way to its chat, with what follows it there. */
    let ending: Promise<void> | null = null;
    /** Its end is posted, or it has none to post: the page's words may go in. */
    const told = () => {
      // A later turn's end, begun while this one's post waited, holds on.
      if (endQueued === told) endQueued = null;
      if (endingTurn !== e.turnId && unasked !== e.turnId) return;
      if (endingTurn === e.turnId) endingTurn = null;
      void typePageWords($);
    };
    try {
      await update($, turn, () => null);
      // A wake's prompt that waited out this turn goes in now, and no other
      // goes before its own turn begins.
      const ended = await $.clock.now();
      if (waking !== null) {
        waking.waited = true;
        wokeAt = ended;
      }
    } catch {
      /* stay silent */
    }
    try {
      if (endsRunning === e.turnId) {
        endsRunning = null;
        // Said to be over in the turn's end, which waits for it with every
        // post after it. The turn itself is over at once: one that begins
        // meanwhile takes nothing of this one's end.
        const over = endRunning($);
        if (m === null) await over;
        else m.sending = m.sending.then(() => over);
      }
      // The reply, kept for an opening and, for this window's window chat,
      // posted as the turn's end; then the oldest of the page's messages that
      // waited for it is typed in, unless the person stopped it in the window,
      // which holds them as they are. A Stop from the page holds none here:
      // devcorner holds those that waited and hands the window none of them
      // until the person says more or sends them now. A move to the background
      // from the page holds none either: it ended the turn so they could go
      // in, after its note.
      const answer = e.answer;
      if (unasked !== e.turnId) keepExchange(exchanges, "window", answer);
      // A turn an API failure ended is told as failed, with its line after
      // what it had said; one the person stopped stays stopped.
      const failed = e.reason === "error" && e.isAborted !== true;
      const failure =
        failed && m !== null ? await failureOf($, e.turnId) : null;
      if (m !== null && (owes(m) || mirror?.unsent === m.unsent)) {
        // The part under way ends with the turn.
        const ended = m.key;
        const shown = mirror === m;
        const moved =
          backgroundedFromPage === e.turnId && e.isAborted === true
            ? movedFromPage
            : null;
        // What waits and what is held are of the chat shown now.
        if (shown) {
          if (
            e.isAborted === true &&
            stoppedFromPage !== e.turnId &&
            backgroundedFromPage !== e.turnId
          ) {
            holdPageWords(false);
            stoppedInWindow = ended;
          }
          stoppedFromPage = null;
          backgroundedFromPage = null;
          if (moved === null) movedFromPage = null;
          endHolds($);
          // What it asked and nobody answered closes with it, on the page too.
          expireAsks($, e.isAborted === true);
        }
        // What a response cut short left open is closed.
        mirrorChunk($, m, { kind: "stop", stopReason: null, usage: null });
        m.beat?.cancel();
        if (shown) {
          // The page's words that wait as this reply ends, and those its end
          // post's answer names, were sent before it: they are typed in marked
          // so (`sentBefore`).
          markDuring(
            pageWords.map((w) => w.key),
            answer,
          );
          // Words it was handed and never read wait for a turn of their own.
          leaveUnread($);
        }
        // The turn is over here before its end is posted: a turn that begins
        // while the post waits is the next one's, never this one's.
        const posting = mirrorPost($, {
          of: m,
          turn: ended,
          reply: answer,
          end:
            failure !== null
              ? {
                  text:
                    answer.trim() === ""
                      ? failure.words
                      : `${answer.trimEnd()}\n\n${failure.words}`,
                  outcome: "failed",
                  // Signed out: devcorner says so naming the laptop, and
                  // offers to sign Claude Code in again from the page.
                  ...(failure.signedOut && {
                    failure: {
                      kind: "signed-out",
                      provider: null,
                      said: answer,
                    },
                  }),
                }
              : moved !== null
                ? { text: withMovedLine(answer, moved.labels), outcome: "done" }
                : {
                    text: answer,
                    outcome: e.isAborted === true ? "stopped" : "done",
                    // The model answered: Claude Code is signed in here, so
                    // devcorner asks for no sign-in any more.
                    ...(e.isAborted !== true &&
                      modelAnswered === e.turnId && { answered: true }),
                  },
        });
        // The chat's new mirror goes on with a turn taken over just now.
        for (const one of [m, mirror]) {
          if (one?.turn !== e.turnId) continue;
          one.beat?.cancel();
          one.turn = null;
          one.key = null;
          one.next = null;
        }
        void update($, turnShown, (was) =>
          was?.turn === e.turnId ? null : was,
        ).catch(() => {});
        // A page's shell line this turn left still runs: its turn begins
        // again, so the page marks it running and can stop it. A subagent's
        // ask still waiting in the window (a background agent's) is asked
        // again in it, else in a turn begun for it.
        if (
          shown &&
          !resumeShellTurn($) &&
          [...asks.values()].some((one) => !one.taken)
        )
          await beginAskTurn($);
        // Its end and every join before it posted, devcorner names no word
        // the window joined as waiting. A word typed in whose own turn has not
        // begun is still that turn's to take, so it stays left out; past its
        // hold's bound (`typedHolding`) it is as any word whose turn never
        // began, and goes with the later words.
        ending = posting
          .then(async () => {
            if (mirror !== m || m.unsent.length > 0) return;
            // An ask sent ahead may name them still.
            await m.asking;
            // So may any answer, those a turn begun since took or joined,
            // until its own posts went.
            const pending = new Set([
              ...(typedHolding(await $.clock.now()) ? typedFromPage!.keys : []),
              ...[...m.unsent, m].flatMap(({ begin, join }) => [
                ...(begin?.took ?? []),
                ...join,
              ]),
            ]);
            for (const key of [...handedFromPage])
              if (!pending.has(key)) handedFromPage.delete(key);
          })
          .catch((error: unknown) =>
            $.ui.log(
              `devcorner could not end this turn on its page: ${errorText(error)}`,
              { to: "debug" },
            ),
          )
          .finally(told);
        if (endingTurn === e.turnId) endQueued = told;
      }
    } finally {
      if (ending === null) told();
    }
    // Past the wait its end, and what follows it, go on without this hook. A
    // run nothing draws (`-p`) ends with its turn, and holds no next prompt
    // back: it waits for half of what the hook has.
    if (ending !== null)
      await answerOf(
        $,
        ending.then(() => null),
        (await draws($).catch(() => true))
          ? HOOK_WAIT_MS
          : Math.max(HOOK_WAIT_MS, next.budget.remainingMs / 2),
      );
    // The idle asking reads Status first, which keeps the row and the marker
    // as the turn ends; where nothing draws the session the row is not drawn
    // and no marker is kept.
    void startAsking($);
    return next(e);
  });

  // The page's words that wait reach the turn once every call of a step has
  // its result, denied ones too, before the request that carries them. A
  // subagent's step takes none.
  on("classic.PostToolBatch", async ($, e, next) => {
    const ran = await next(e);
    const words = e.agent_id === undefined ? await joinPageWords($) : null;
    if (words === null) return ran;
    return {
      ...ran,
      additionalContext: [...(ran.additionalContext ?? []), words],
    };
  }).catch(($, e, next) => next(e));

  // Asks in a window chat (see "Asks in a window chat" above). Each tool
  // call is kept while it runs and the window mirrors a chat, a background
  // agent's between turns too, so a permission ask is told by its call, and
  // closes as the call begins to run (`callRuns`), else as it ends: answered
  // in the window, unless the page's answer closed it first, or with no
  // answer when the call failed.
  on("tool.call", async ($, e, next) => {
    if (
      mirror === null ||
      e.tool_use_id === undefined ||
      WINDOW_ONLY_TOOLS.has(e.tool)
    )
      return next(e);
    const call = {
      id: e.tool_use_id,
      tool: e.tool,
      agent: e.agentId ?? null,
      input: e,
      asked: false,
      readOnly: false,
      removal: false,
      ordinary: false,
      runs: false,
    };
    callsUnderWay.push(call);
    try {
      const ran = await next(e);
      // The call ran or was refused as whoever answered first said: the
      // page, when its answer is what came of it, else the window.
      const allowed = ran.deny === undefined && ran.isError !== true;
      const given = hookAnswers.get(call.id);
      hookAnswers.delete(call.id);
      // A plan's call ends approved or not: whoever answered, it says which.
      const ask = asks.get(call.id)?.ask;
      closeAsk(
        $,
        call.id,
        !allowed &&
          given?.allow !== false &&
          REFUSED_BY_CHECK.test(ran.text ?? "")
          ? "refused"
          : given?.allow === allowed
            ? { by: given.by, said: given.said }
            : {
                by: "window",
                said:
                  ask?.kind === "plan" || allowed || given?.allow === false
                    ? allowWords(ask, allowed)
                    : "",
              },
      );
      return ran;
    } finally {
      const at = callsUnderWay.indexOf(call);
      if (at !== -1) callsUnderWay.splice(at, 1);
      hookAnswers.delete(call.id);
      closeAsk($, call.id, "expired");
    }
  });

  // What Claude Code itself decides of a call before its permission is asked,
  // heard and handed up as it came: whether it holds the call read-only, and
  // its removal check, which says so in the ask's reason (`removalCheck`), or
  // asks only because nothing allows it yet (`isOrdinary`). An ask a rule of
  // the person's makes (`rule`) is neither.
  on("tool.check", async ($, e, next) => {
    const said = await next(e);
    const call = callsUnderWay.find((one) => one.id === e.tool_use_id);
    if (call !== undefined) {
      call.readOnly = e.isReadOnly === true;
      call.removal =
        said.decision === "ask" &&
        said.rule === undefined &&
        REMOVAL_REASON.test(said.reason ?? "");
      call.ordinary = !call.removal && isOrdinary(said);
    }
    return said;
  }).catch(($, e, next) => next(e));

  // The dialog of a tool's permission, while the window mirrors a chat:
  // shown on the page as well, by the tool's name and label, after any
  // settings hook had its say, in the mirrored turn, or in one begun for it
  // when none is (`beginAskTurn`). Claude Code runs this hook beside its
  // dialog, so the person may answer either; the page's answer is this
  // hook's. It waits for it with a `$` call running all along (`coverWait`),
  // so none of the wait is its own time, however long the dialog waits and
  // however many holds fail; ended all the same, it leaves the ask to the
  // window (`next.signal`). A background agent's dialog in a window waits on this hook
  // instead, so there a subagent's ask is the window's alone and the hook
  // returns as it opens it; a background session, or a window nobody sees
  // (`windowUnseen`), has no window to keep blank, so there the ask waits
  // for the page as the main loop's does, a window nobody saw only until it
  // is seen. The main loop's plan waiting for approval (`ExitPlanMode`) is
  // asked as a plan, by its words (`planOf`): the page's Approve is this
  // hook's allow with the call's input handed back (`updatedInput`), which
  // names no mode, so Claude Code goes back to the mode from before the plan,
  // and Keep planning its deny, whose words tell the model the plan stands
  // and to ask what to change (`KEEP_PLANNING`). A subagent's plan, or one
  // the page cannot show, stays the window's. So does a permission Claude Code
  // takes no allow from a hook to (`ignoresAllow`): its removal check in auto
  // mode, whose dialog it draws once this returns, and in plan mode any call
  // but a read-only one.
  on("classic.PermissionRequest", async ($, e, next) => {
    if (mirror === null || WINDOW_ONLY_TOOLS.has(e.tool_name)) return next(e);
    const plan =
      e.tool_name === "ExitPlanMode" ? planOf(e.tool_input) : undefined;
    if (plan === null || (plan !== undefined && e.agent_id !== undefined))
      return next(e);
    // The session this window runs, read before anything waits: an ask
    // opened here belongs to it, whatever chat the mirror moves to. And the
    // window's stay in its conversation (`Stay`): one it left meanwhile is
    // asked, answered and kept in no other's chat.
    const background = mirror.background;
    const of = stay;
    const settled = await next(e);
    if (settled.decision !== undefined) return settled;
    // Its call: of the same tool and agent, with the same input, or the one
    // such call when a hook beneath rewrote the input it asks for.
    const agent = e.agent_id ?? null;
    const input = inputKey(e.tool_input);
    const alike = callsUnderWay.filter(
      (one) => !one.asked && one.tool === e.tool_name && one.agent === agent,
    );
    const call =
      alike.find((one) => inputKey(callArguments(one.input)) === input) ??
      (alike.length === 1 ? alike[0] : undefined);
    if (call !== undefined) call.asked = true;
    const id = call?.id ?? `ask-${++askCount}`;
    // Where its call is not told from others like it, one of them the check
    // asks about is taken for it.
    const judged = call ?? alike.find((one) => one.removal);
    const check = await removalCheck(
      $,
      judged,
      e.permission_mode,
      agent !== null,
    );
    const untaken =
      plan === undefined && ignoresAllow(judged, e.permission_mode);
    // What the ask comes to by its person's own settings, before anyone is
    // asked: devcorner reads them as it arrives, so none is kept here.
    const asked = { ...e, tool: e.tool_name, server: e.mcp_server };
    const ran = call?.runs;
    const from = await askedFrom($, e.cwd);
    const file = await askedFile($, e.tool_name, e.tool_input, from);
    const kind =
      plan !== undefined || untaken || call?.ordinary !== true
        ? null
        : await askKind($, asked, file);
    const lasting =
      plan !== undefined || untaken || call?.ordinary !== true
        ? null
        : lastingOf(e.permission_suggestions, e.mcp_server);
    const arrived =
      kind === null && lasting === null ? ASKS : await arrives($, kind);
    // Answered in the window meanwhile, it is asked nowhere else.
    if (
      of !== stay ||
      (call !== undefined &&
        (call.runs !== ran ||
          !callsUnderWay.includes(call) ||
          next.signal.aborted))
    )
      return settled;
    const words = {
      ...askedOf(e.tool_name, e.tool_input, file),
      ...askWords(
        {
          ...asked,
          input: e.tool_input,
          folder: from.at === null ? null : { at: from.at, root: from.root },
        },
        shortArgs(e.tool_input),
      ),
    };
    if (arrived.allow) {
      // Said for its line on the page alone, which no answer reaches.
      void openAsk(
        $,
        id,
        { kind: "permission", tool: e.tool_name, ...words, windowOnly: true },
        agent,
      );
      hookAnswers.set(id, { allow: true, by: "settings", said: "Allowed" });
      return { ...settled, decision: { behavior: "allow" as const } };
    }
    // The main loop asks only in a turn of its own, which a window that
    // began mirroring mid-turn does not mirror: such an ask stays here.
    if (agent !== null) await beginAskTurn($);
    const inWindow = agent !== null && background !== true;
    const unseen = !untaken && inWindow && (await windowUnseen($));
    const windowOnly = untaken || (inWindow && !unseen);
    const choice =
      windowOnly || lasting === null || !arrived.keeps
        ? null
        : await offerOf($, lasting);
    if (of !== stay) return settled;
    const ask: Ask =
      plan === undefined
        ? {
            kind: "permission",
            tool: e.tool_name,
            ...words,
            windowOnly,
            ...(check === undefined ? {} : { check }),
            ...(choice === null ? {} : { choices: [choice] }),
          }
        : { kind: "plan", plan, windowOnly: false };
    const chat = mirror;
    const page = openAsk($, id, ask, agent);
    if (call === undefined && asks.has(id)) looseAsks.add(id);
    // Its dialog shows once this returns; its call's run or end, or its agent's
    // next step, closes it on the page as answered in the window.
    if (windowOnly) return settled;
    // An answer another post took settles it at once; the hold's request
    // still out then ends by itself. A subagent's ask waits at most
    // `BACKGROUND_ASK_HOLD_MS`: its dialog is drawn only once this returns.
    // One held while nobody sees the window waits only until someone does.
    const cap =
      agent === null
        ? undefined
        : $.clock.after(BACKGROUND_ASK_HOLD_MS, () => giveAskToWindow($, id));
    next.signal.addEventListener("abort", () => giveAskToWindow($, id));
    if (unseen && asks.has(id)) await holdUnseen($, id, e.tool_name);
    void holdForPage($, id);
    const answer = await coverWait($, page);
    cap?.cancel();
    await letGoUnseen($, id);
    if (answer === null || chat === null) return settled;
    if (!("allow" in answer)) {
      closeAsk($, id, "expired");
      return settled;
    }
    // The rule is the one held here under the choice's id, never one the
    // answer brings: an id this ask did not offer allows the call alone.
    const pressed = answer.choice;
    const keeps =
      pressed !== undefined && pressed.id === choice?.id ? lasting : null;
    let held: HeldPress | undefined;
    if (pressed !== undefined) {
      if (keeps === null) void loseRule($, chat, pressed.rule);
      else held = await holdRule($, chat, pressed.rule, choice!);
    }
    // The window left the chat as its answer came: Claude Code is given none
    // of it.
    if (mirror !== chat) {
      if (held !== undefined) dropRule($, chat, pressed!.rule, held);
      return settled;
    }
    const said =
      keeps === null ? allowWords(ask, answer.allow) : "Always allowed";
    // Claude Code takes the first answer, the dialog's or this one, and
    // says not which: the call's run tells, or its end for one denied,
    // unless no call was found.
    if (call === undefined) closeAsk($, id, { by: "page", said });
    else {
      hookAnswers.set(id, { allow: answer.allow, by: "page", said });
      if (answer.allow) $.clock.after(ALLOW_RUNS_MS, () => allowIgnored($, id));
    }
    return {
      ...settled,
      decision: answer.allow
        ? plan === undefined
          ? {
              behavior: "allow" as const,
              ...(keeps === null ? {} : { updatedPermissions: keeps.updates }),
            }
          : {
              behavior: "allow" as const,
              // A plan is its person's own to approve, so Claude Code
              // ignores an allow that does not hand the call's input back:
              // its dialog stays open and the call never ends.
              // The call's input is an object; the hook's type has it unknown.
              updatedInput: e.tool_input as Record<string, unknown>,
            }
        : {
            behavior: "deny" as const,
            message:
              plan === undefined
                ? "The person denied it from devcorner's page."
                : KEEP_PLANNING,
          },
    };
  });

  // The rules in force, which the engine says as they change, whoever changed
  // them: one kept from the page is seen there, and one taken back is gone.
  on("state.set", { plugin: "engine", key: "rules" }, async ($, e, next) => {
    const ran = await next(e);
    void sayRules($);
    return ran;
  });

  // The terminal's focus, which the engine says as it changes: a window that
  // gains it hands each subagent's ask held for the page while nobody saw it
  // to its own dialog at once, rather than at the next look.
  on("state.set", { plugin: "engine", key: "focus" }, async ($, e, next) => {
    const ran = await next(e);
    if (e.value === "focused" && unseenAsks.size > 0) windowSeen($);
    return ran;
  });

  // A model switch the page's `/model` makes, after any settings hook had its
  // say: one Claude Code would confirm in the window, its cache still warm,
  // is held back to ask the page first (`switchOnPage`), and goes with no
  // dialog once the page said yes, or at once with nothing cached to lose.
  // Any other switch, the person's own in the window, is left as it was.
  on("classic.PreModelSwitch", async ($, e, next) => {
    const settled = await next(e);
    const running = commandFromPage;
    if (
      mirror === null ||
      running?.name !== "model" ||
      !running.runs ||
      settled.permissionDecision !== undefined
    )
      return settled;
    const switching = running.confirmed ? null : switchToAsk(e);
    if (switching === null)
      return { ...settled, permissionDecision: "allow" as const };
    running.switching = switching;
    return {
      ...settled,
      permissionDecision: "deny" as const,
      permissionDecisionReason:
        "asked on devcorner's page first, as the switch re-reads the whole conversation",
    };
  });

  // The model's questions, while the window mirrors a chat: shown on the
  // page as well, with their options, in the mirrored turn or one begun for
  // them (a background agent's). An answer from the page closes the dialog
  // (the hook answers while it is open); one in the window settles it
  // there.
  on("tool.call", { tool: "AskUserQuestion" }, async ($, e, next) => {
    const questions = askQuestions(e.questions);
    if (mirror === null || e.tool_use_id === undefined || questions === null)
      return next(e);
    if (e.agentId !== undefined) await beginAskTurn($);
    const id = e.tool_use_id;
    const page = openAsk(
      $,
      id,
      { kind: "question", questions, windowOnly: false },
      e.agentId ?? null,
    );
    // Its time is never counted while the dialog beneath is open, so this
    // hook needs no cover (`coverWait`).
    next.signal.addEventListener("abort", () => giveAskToWindow($, id));
    void holdForPage($, id);
    const beneath = next(e);
    const first = await Promise.race([
      beneath.then(
        () => null,
        () => null,
      ),
      page,
    ]);
    if (first !== null && "answers" in first) {
      const answers = Object.fromEntries(
        questions.map((q, i) => [
          q.question,
          (first.answers[i] ?? []).join(", "),
        ]),
      );
      closeAsk($, id, { by: "page", said: Object.values(answers).join("; ") });
      return { result: { questions: e.questions, answers } };
    }
    try {
      const ran = await beneath;
      closeAsk($, id, { by: "window", said: answeredWords(ran) });
      return ran;
    } catch (error) {
      closeAsk($, id, "expired");
      throw error;
    }
  });

  // The window's own task list, from the main loop's task calls as they end:
  // kept whether or not a chat is mirrored, so a chat opened later is sent
  // the list as it stands, and sent with the mirrored turn's parts.
  // One hook for each tool: the matcher types a tool by its literal name.
  for (const tool of ["TaskCreate", "TaskUpdate", "TodoWrite"] as const)
    on("tool.call", { tool: [tool] }, async ($, e, next) => {
      const ran = await next(e);
      if (
        e.agentId === undefined &&
        ran.deny === undefined &&
        ran.isError !== true &&
        keepTasks(windowTasks, tool, callArguments(e), ran.text ?? "")
      )
        mirrorTasks($);
      return ran;
    }).catch(($, e, next) => next(e));

  // An agent signs this machine in through its own devcorner connection
  // (connect_plugin, the user's decision dc-c381). The plugin owns the step,
  // so the model reads no file and never chooses the code: it sends this
  // machine's own code, shown above the prompt for the person's yes, in
  // place of none, refuses any other, and once devcorner approved it asks
  // for its token as soon as the interval allows.
  on("tool.call", { tool: SIGNER }, async ($, e, next) => {
    const sent = e as { action?: unknown; device?: unknown };
    if (sent.action !== "connect_plugin") return next(e);
    const own = await agentCode($, sent.device);
    if ("deny" in own) return { deny: own.deny };
    const ran = await next({ ...e, device: own.code.user_code } as typeof e);
    if (ran.deny === undefined && ran.isError !== true && own.flow === flow) {
      const wait = own.code.interval * 1000;
      pollIn($, own.flow, Math.max(0, polledAt + wait - (await $.clock.now())));
    }
    return ran;
  }).catch(($, e, next) =>
    // Any other call goes on as it was; a sign-in the plugin could not
    // check sends no code.
    next.called || (e as { action?: unknown }).action !== "connect_plugin"
      ? next(e)
      : {
          deny: "This machine's devcorner plugin could not get its sign-in code. Nothing was sent to devcorner.",
        },
  );

  // The main conversation's start says the session this window runs as, and
  // its finish ends that (dc-t588); a subagent's never does. What the
  // model reads is left as it was. It names this window as its harness
  // (dc-t610), so devcorner never opens a second conversation for the
  // window's connection, whatever the model passed.
  on("tool.call", { tool: STARTER }, async ($, e, next) => {
    const ran = await next(
      e.agentId === undefined ? await inThisWindow($, e) : e,
    );
    if (
      e.agentId === undefined &&
      ran.deny === undefined &&
      ran.isError !== true
    ) {
      const started = startedSession(ran.text);
      if (started !== null && started !== (await claimOf($))) {
        await keepClaim($, started);
        // The row names the session at once, not at the next read.
        void refresh($, true);
      }
    }
    return ran;
  }).catch(($, e, next) => next(e));
  // The main conversation's title of its window chat names this window, so
  // it reaches the chat before the conversation has started a session.
  on("tool.call", { tool: RUNNER }, async ($, e, next) =>
    next(e.agentId === undefined ? await titleInThisWindow($, e) : e),
  ).catch(($, e, next) => next(e));
  // A call of the main conversation's that names its session says it too,
  // while the window states none. What the model reads is left as it was.
  on("tool.call", { tool: DEVCORNER_TOOL }, async ($, e, next) => {
    const ran = await next(e);
    void claimFromCall(
      $,
      // `e` is every tool's input here; the claim reads only what it names.
      e as unknown as Parameters<typeof claimFromCall>[1],
      ran,
    );
    return ran;
  }).catch(($, e, next) => next(e));
  on("tool.call", { tool: FINISHER }, async ($, e, next) => {
    const ran = await next(e);
    if (
      e.agentId === undefined &&
      ran.deny === undefined &&
      ran.isError !== true
    ) {
      await finishedHere($, (e as { session?: unknown }).session);
    }
    return ran;
  }).catch(($, e, next) => next(e));
  // A devcorner call of the main conversation's that names no session goes
  // as the one this window states it runs as and devcorner took, so a window
  // that reconnects (a plugin reload) still acts as its session though its
  // new connection holds none. Only a tool that takes a session is given
  // one, and a start, a call that names a session, a subagent's call and a
  // window whose session devcorner has not taken go as they were made.
  on("tool.call", { tool: DEVCORNER_TOOL }, async ($, e, next) =>
    next(await withWindowSession($, e)),
  ).catch(($, e, next) => next(e));

  // The session wrote a paste for its person (dc-t490): the transcript says so
  // in one line the model never reads, and /dc paste copies it.
  on("tool.call", { tool: PASTER }, async ($, e, next) => {
    const ran = await next(e);
    const written =
      ran.deny === undefined && ran.isError !== true
        ? pasteWritten(ran.text)
        : null;
    if (written !== null) void notePaste($, written);
    return ran;
  }).catch(($, e, next) =>
    // The call goes on as the agent made it, and one already made is never
    // made again: `next` replays what it settled to.
    next(e),
  );

  // Earlier work before research: a web search or fetch runs at once, beside
  // devcorner's Recall, and its result carries the line when the answer came
  // by the time the tool was done, or within RECALL_AFTER_MS of it.
  // Neither handler has a fallback that calls `next` again: the lookups are
  // total (they fail open to no line), so there is nothing to recover from,
  // and a tool is never run a second time.
  on("tool.call", { tool: RECALL_WEB }, async ($, e, next) => {
    const window = e.agentId ?? "";
    const session = sessionNo;
    const asked = recallFor($, e);
    const ran = await next(e);
    const recalled = await answerOf(
      $,
      asked,
      RECALL_AFTER_MS,
      keepLate(window, session),
    );
    return deliver($, ran, window, recalled);
  });
  // A subagent's spawn waits up to RECALL_WAIT_MS for the line, which ends
  // its prompt, so the subagent reads it before it begins. Nothing is marked
  // seen for the spawning window or the subagent: the subagent may be pointed
  // to an item once more by its own first search, which costs a repeat, never
  // a line lost. A line that came after the wait is dropped. A late web line
  // waiting for the spawning window rides on the spawn's result.
  on("tool.call", { tool: "Agent" }, async ($, e, next) => {
    const window = e.agentId ?? "";
    const recalled = await answerOf($, recallFor($, e), RECALL_WAIT_MS);
    const ran =
      recalled === null || typeof e.prompt !== "string"
        ? await next(e)
        : await next({ ...e, prompt: `${e.prompt}\n\n${recalled.line}` });
    return deliver($, ran, window, null);
  });

  // Claude Code's own memory: a read, grep or glob of its auto-memory folder
  // runs at once beside devcorner's Memory, and its result carries
  // devcorner's memories when the answer came by the tool's end or within
  // RECALL_AFTER_MS of it; a write or an edit there carries the module's
  // line that it stays on this machine, asking nothing. A late answer is
  // dropped: nothing marked it seen, so the window's next read is given it.
  // Any other call of these tools, nearly all of them, goes on at once,
  // asking nothing. As for the web tools, the lookup is total, so there is
  // no fallback that calls the tool again.
  on("tool.call", { tool: AUTO_MEMORY_TOOL }, async ($, e, next) => {
    const lookup = autoMemoryLookup(
      e as Parameters<typeof autoMemoryLookup>[0],
    );
    if (lookup === null) return next(e);
    const window = e.agentId ?? "";
    if (lookup === "write") {
      const ran = await next(e);
      return deliver($, ran, window, { line: LOCAL_MEMORY_LINE, items: [] });
    }
    const asked = memoryFor($, e);
    const ran = await next(e);
    const answered = await answerOf($, asked, RECALL_AFTER_MS);
    return deliver(
      $,
      ran,
      window,
      ran.deny === undefined ? carryMemory(answered) : null,
    );
  });

  for (const command of SWITCHES)
    on("command.run", { command }, async ($, e, next) => {
      switching += 1;
      try {
        return await next(e);
      } finally {
        switching -= 1;
        void typePageWords($);
      }
    });

  on("command.run", { command: "dc" }, async ($, e) => {
    const arg = e.args.trim();
    // Each word is whole and exact (dc-t225); any other words ask.
    if (arg === "login") return { text: await startSignIn($) };
    if (arg === "logout") return { text: await signOut($) };
    // Your own words to another conversation of yours (dc-t312).
    if (/^send(?:\s|$)/.test(arg)) {
      return { text: await sendAsYou($, arg.slice("send".length)) };
    }
    // Your own ask of another session of yours, answered here (dc-t611).
    if (/^ask(?:\s|$)/.test(arg)) {
      return { text: await askAsYou($, arg.slice("ask".length)) };
    }
    // A noisy sender turned down for this conversation, or lifted.
    const turning = /^(mute|quiet|unmute)(?:\s|$)/.exec(arg);
    if (turning !== null) {
      const change = turning[1] as "mute" | "quiet" | "unmute";
      return { text: await muteHere($, change, arg.slice(change.length)) };
    }
    if (arg === "mutes") return { text: await muteHere($, "mutes", "") };
    // This window as a window chat in devcorner, or off.
    if (/^chat(?:\s|$)/.test(arg)) {
      return { text: await chatHere($, arg.slice("chat".length)) };
    }
    if (/^continue(?:\s|$)/.test(arg)) {
      return { text: await continueHere($, arg.slice("continue".length)) };
    }
    // This conversation's name, or none (dc-t312, part 5).
    if (/^name(?:\s|$)/.test(arg)) {
      return { text: await nameHere($, arg.slice("name".length)) };
    }
    // This machine's name, or a new one (dc-t590).
    if (/^machine(?:\s|$)/.test(arg)) {
      return { text: await machineHere($, arg.slice("machine".length)) };
    }
    // Whether this machine's window chat pages run shell lines, or a turn.
    if (/^shell(?:\s|$)/.test(arg)) {
      return { text: await shellHere($, arg.slice("shell".length)) };
    }
    // What this conversation's session is on and did lately (dc-t489).
    if (arg === "now") {
      const got = await refresh($, true, { now: true });
      if ((await read($, updating)) !== null) {
        return { text: got?.problem ?? UPDATING_LINE };
      }
      const s = got?.status;
      return {
        text: s ? nowText(s) : (got?.problem ?? NO_STATUS_LINE),
      };
    }
    // What waits on you by work stream, every stream with its things
    // (dc-t492).
    if (arg === "waits") {
      const got = await refresh($, true, { picture: true });
      if ((await read($, updating)) !== null) {
        return { text: got?.problem ?? UPDATING_LINE };
      }
      const s = got?.status;
      return {
        text: s
          ? waitsText(s, await $.clock.now().catch(() => undefined))
          : (got?.problem ?? NO_STATUS_LINE),
      };
    }
    // A paste to copy, and the person's pastes (dc-t490).
    if (/^paste(?:\s|$)/.test(arg)) {
      return { text: await pasteHere($, arg.slice("paste".length)) };
    }
    if (arg === "pastes") return { text: await listPastes($) };
    // Every live session of the person's, in every project (dc-t491).
    if (arg === "sessions") {
      const got = await refresh($, true, { others: true });
      if ((await read($, updating)) !== null) {
        return { text: got?.problem ?? UPDATING_LINE };
      }
      const s = got?.status;
      return {
        text: s ? sessionsText(s) : (got?.problem ?? NO_STATUS_LINE),
      };
    }
    // A repo devcorner does not know: set it up, or hide the row's offer
    // (dc-t533, in place of the row's buttons).
    // Local subagents on this machine: the person's yes and the install.
    if (arg === "local-agent install") return { text: await localAgentHere($) };
    if (arg === "setup") return { text: await setUpHere($) };
    if (arg === "setup check") {
      const s = await read($, status);
      return { text: await setupStepsHere($, s?.repo ?? null, true) };
    }
    if (arg === "hide") return { text: await hideNudge($) };
    if (arg) {
      askDevcorner($, `devcorner: ${arg}`);
      return { text: `Asking devcorner: ${arg}` };
    }
    // The project's picture, whatever the row shows: Claude Code's [-] may
    // hide the row, and a plugin cannot tell (dc-t218).
    const got = await refresh($, true, { picture: true });
    if ((await read($, updating)) !== null) {
      return { text: got?.problem ?? UPDATING_LINE };
    }
    // Its own read's answer, which holds the picture, even when a poll that
    // ran beside it holds the row.
    const s = got?.status ?? (await read($, status));
    if (!s) return { text: got?.problem ?? NO_STATUS_LINE };
    // Which person and which machine this is (dc-t224), when devcorner says.
    const held = await tokenOf($);
    const who = held ? await whoLine($, held) : null;
    const text = dcText(s, await $.clock.now().catch(() => undefined));
    return { text: who ? `${who}\n${text}` : text };
  });

  // Whether the terminal draws links (dc-t577), read once a load: the
  // terminal does not change under a session.
  const linksOnTerminal: LinksRead = {};

  on("ui.render", { component: "AbovePrompt" }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e);
    const { Box, Link, Text } = $.ui.resolve(e);
    // Another surface draws a link as an anchor; a terminal draws it as a
    // link only where Claude Code says it can, and else as its words then
    // its whole address, which would make the row long, so there the row is
    // its words alone (dc-t577).
    const links =
      e.surface !== "terminal" || (await terminalLinks($, linksOnTerminal));
    // The row's words, dim, each part linked to the page devcorner named
    // (dc-t533): links and nothing to press.
    const linked = (segments: Segment[]) =>
      segments.map(({ text, href }, i) =>
        href && links ? (
          <Link key={`link-${i}`} href={href}>
            {text}
          </Link>
        ) : (
          text
        ),
      );
    // A subagent's ask waits for the page while nobody sees this window, so
    // its dialog is not drawn: the row says so to whoever looks, and focusing
    // the window hands the ask back to it (`windowSeen`).
    const asking = await read($, unseenAsk);
    if (asking !== null) {
      const chat = await read($, laptop);
      return (
        <Box>
          <Text color="yellow">● </Text>
          <Text dimColor>
            {linked(unseenAskSegments(asking, chat?.url ?? null))}
          </Text>
        </Box>
      );
    }
    // For the minute after a deploy devcorner answers that it is updating:
    // the row says so, whatever it showed, until devcorner answers again.
    if ((await read($, updating)) !== null) {
      return (
        <Box>
          <Text color="yellow">● </Text>
          <Text dimColor>{UPDATING_LINE}</Text>
        </Box>
      );
    }
    // Signing in (dc-t224): signed out, the code to enter, or why it ended.
    // /dc login signs in and /dc logout stops a sign-in under way.
    const at = await read($, signIn);
    if (at) {
      if (at.step === "asking") {
        return (
          <Box>
            <Text color="cyan">● </Text>
            <Text dimColor>devcorner · getting a sign-in code…</Text>
          </Box>
        );
      }
      if (at.step === "code") {
        return (
          <Box>
            <Text color="cyan">● </Text>
            <Text dimColor>
              devcorner · Open{" "}
              {links ? (
                <Link href={at.link}>{shownAddress(at.page)}</Link>
              ) : (
                at.link
              )}{" "}
              and enter{" "}
            </Text>
            <Text weight="bold">{at.code}</Text>
          </Box>
        );
      }
      const color =
        at.why === "denied" ? "red" : at.why === "expired" ? "yellow" : "gray";
      return (
        <Box>
          <Text color={color}>● </Text>
          <Text dimColor>{signedOutText(at)}</Text>
        </Box>
      );
    }

    const s = await read($, status);
    if (!s) return next(e);

    // A repo devcorner does not know: /dc setup sets it up, and /dc hide
    // stops this, remembered for the repo.
    if (!s.known && s.repo !== null) {
      if ((await read($, dismissed)).includes(s.repo)) return next(e);
      return (
        <Box>
          <Text color="cyan">● </Text>
          <Text dimColor>{linked(nudgeSegments(s))}</Text>
        </Box>
      );
    }

    // devcorner's own line, so there is no ⚠ and no mod name in front of
    // it: one line of links that fits the cells Claude Code lays it out in
    // (dc-t533). Claude Code's [-] hides the whole row and tells the plugin
    // nothing; /dc says the project's picture whatever the row shows.
    return (
      <Box>
        <Text color="cyan">● </Text>
        <Text dimColor>
          {linked(rowSegments(s, e.props.bodyColumns, await read($, laptop)))}
        </Text>
      </Box>
    );
  });
};
