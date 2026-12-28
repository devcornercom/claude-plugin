// What passes between a plugin and devcorner or the hook script, read and
// made with no engine: the marker the prompt hooks read and the folder it is
// kept in, devcorner's answer that it is updating, the remote a repo is named
// by, the held request's answer, the wait after a failure, and a light Status
// laid over a full one.

import type { Status, StatusLight } from "../types";

/** After a failed ask: a minute, as the hook script waits, doubling up to ten. */
export const DOWN_MS = 60_000;
export const MAX_DOWN_MS = 10 * 60_000;

/**
 * The marker the prompt hooks read (dc-t173): how many messages a prompt's
 * hook would hand the conversation's session now, as devcorner's Status last
 * said, and when (unix seconds), on one line: "2 1760000000". "unknown" when
 * the module could not tell: no answer, or a devcorner too old to count them,
 * and the hooks then ask as before. While it says 0 the hooks stay quiet, and
 * ask anyway once it and their own last ask are five minutes old
 * (DEVCORNER_HOOK_FALLBACK in hooks/devcorner.sh).
 */
export function markerText(pending: number | null, nowMs: number): string {
  const at = Math.floor(nowMs / 1000);
  return `${pending === null ? "unknown" : Math.max(0, Math.floor(pending))} ${at}\n`;
}

/**
 * Where the marker for conversation `id` goes: where the hook script reads
 * it (`markers` in hooks/devcorner.sh), named from the same variables. The
 * module cannot read the CLAUDE_PLUGIN_DATA a command hook is given, so the
 * marker is not kept beside the script's stamps there. Undefined with no
 * home to keep it in, or an id the hook would not read.
 */
export function markerFile(id: string, env: StateEnv): string | undefined {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return undefined;
  const base = stateDir(env);
  return base ? `${base}/waiting/${id}.waiting` : undefined;
}

/**
 * Where the module says, before each prompt's hooks run, that it runs in
 * conversation `id`: beside the marker, for the hook script to take (`.here` in
 * hooks/devcorner.sh). Claude Code unloads a plugin's module for the rest of
 * a session when it holds the module at fault, its command hooks running on,
 * so they alone can tell the person.
 */
export function hereFile(id: string, env: StateEnv): string | undefined {
  return markerFile(id, env)?.replace(/waiting$/, "here");
}

/** How long past its end an ask with no answer is told devcorner again: it may hand over on it still, once it gets to a call the machine gave up (`LOST_TOLD` in hooks/devcorner.sh). */
const LOST_TOLD_MS = 120_000;

/** An ask of the hook script's with no answer (`asks` in hooks/devcorner.sh). */
export interface LostAsk {
  id: string;
  file: string;
  /** Whether its call has ended: until then its answer may come. */
  lost: boolean;
  /** How long until devcorner can hand nothing on it any more, so it is told a last time and forgotten; past that, 0 or less. */
  overIn: number;
}

/** The folder the hook script notes its asks in, beside the markers. */
export function asksDir(env: StateEnv): string | undefined {
  const base = stateDir(env);
  return base && `${base}/asks`;
}

/**
 * The asks of conversation `id`'s own hooks that have no answer, from the
 * names of the files in their folder: `<conversation>.<ask>.ask` while one
 * may still be answered, `.lost` once it failed. An ask's id begins with the
 * second by which its call has ended.
 */
export function lostAsksIn(
  names: readonly string[],
  id: string,
  nowMs: number,
): LostAsk[] {
  return names.flatMap((file) => {
    const [conversation, ask = "", state, more] = file.split(".");
    const second = /^(\d+)-\d+$/.exec(ask)?.[1];
    if (conversation !== id || second === undefined || more !== undefined)
      return [];
    const ends = Number(second) * 1000;
    if (state !== "ask" && state !== "lost") return [];
    return [
      {
        id: ask,
        file,
        lost: state === "lost" || ends < nowMs,
        overIn: ends + LOST_TOLD_MS - nowMs,
      },
    ];
  });
}

/** The variables the plugin's folder is named from. */
export type StateEnv = { state?: string; cache?: string; home?: string };

/**
 * The folder the plugin keeps its files in, named as the hook script names it
 * (`markers` in hooks/devcorner.sh): DEVCORNER_HOOK_STATE, else
 * $XDG_CACHE_HOME/devcorner, else ~/.cache/devcorner. Undefined with no home.
 */
export function stateDir(env: StateEnv): string | undefined {
  return (
    env.state ||
    (env.cache
      ? `${env.cache}/devcorner`
      : env.home
        ? `${env.home}/.cache/devcorner`
        : undefined)
  );
}

/**
 * Where this computer's id is kept: `~/.devcorner/computer`, in the devcorner
 * program's folder, read by the program's service and the plugin alike, and
 * made by whichever comes first. Each says it on its held request, so
 * devcorner knows a laptop whose windows and service signed in apart as one
 * machine. Undefined with no home.
 */
export function computerFile(home: string | undefined): string | undefined {
  return home ? `${home}/.devcorner/computer` : undefined;
}

/** A computer's id: 32 hex digits, 16 random bytes, as both makers write it. */
const COMPUTER_ID = /^[0-9a-f]{32}$/;

/** The id a computer file's text holds, or null when it holds none. */
export function computerIdOf(text: string): string | null {
  const id = text.trim();
  return COMPUTER_ID.test(id) ? id : null;
}

/**
 * Reads this computer's id (`computerFile`, its first argument), or makes it
 * once, as the plugin's module runs it with `sh -c`: 16 random bytes written
 * as hex beside the file and linked in place, which never replaces one the
 * devcorner program made meanwhile (its `computerId` links the same way).
 * Prints the file's text.
 */
export const COMPUTER_ID_SCRIPT = `f=$1
if [ ! -s "$f" ]; then
  umask 077
  mkdir -p "\${f%/*}" &&
    od -An -N16 -tx1 /dev/urandom | tr -d ' \\n' >"$f.$$.new" &&
    echo >>"$f.$$.new" &&
    ln "$f.$$.new" "$f" 2>/dev/null
  rm -f "$f.$$.new"
fi
cat "$f"`;

/** What the row says while devcorner is updating, after a deploy. */
export const UPDATING_LINE = "devcorner is updating, back in a moment";
/** The longest a "try again in" from devcorner is waited, in case one is wrong. */
export const MAX_UPDATING_MS = 5 * 60_000;
/** How long past that wait the row still says devcorner is updating, unless it answers again. */
export const UPDATING_GRACE_MS = 15_000;

/**
 * How long devcorner asked to be left alone, in ms, when it answered that it
 * is updating: for about a minute after a deploy that changed what it and its
 * stores say to each other, every call is answered 503 with Retry-After and
 * `{ "error": "updating", "retryAfter": N }` (devcorner's src/hub/updating.ts).
 * Null for any other answer, which is a failure as before.
 */
export function updatingFor(res: {
  status: number;
  headers: Record<string, string>;
  text: string;
}): number | null {
  if (res.status !== 503) return null;
  let body: unknown;
  try {
    body = JSON.parse(res.text);
  } catch {
    return null;
  }
  if ((body as { error?: unknown } | null)?.error !== "updating") return null;
  const said = Number(
    res.headers["retry-after"] ?? (body as { retryAfter?: unknown }).retryAfter,
  );
  const seconds = Number.isFinite(said) && said > 0 ? said : 5;
  return Math.min(seconds * 1000, MAX_UPDATING_MS);
}

/**
 * The remote git prints for origin (dc-t565): devcorner folds it into the
 * repo's name, owner/name on GitHub and with its host on another, as
 * bitbucket.org/acme/shop, so the plugin never drops the host. A user or a
 * token an https remote holds is left out, as the hook script leaves it
 * out. Undefined when git printed none.
 */
export function remoteOf(printed: string): string | undefined {
  const remote = printed
    .trim()
    .replace(/^([a-z][a-z0-9+.-]*:\/\/)[^@/\s]*@/i, "$1");
  return remote && !/\s/.test(remote) ? remote : undefined;
}

/**
 * The folder a remote names when it is one on this machine, as git prints
 * it: an absolute path, as a clone of a folder keeps, or a file:/// URL
 * (dc-t565). devcorner names no repo for it, so the plugin reads the remote
 * that folder's repo came from in its place, as the hook script does.
 * Undefined for a remote on a host, and for a relative path, which git
 * reads from the repo's own top folder, not the conversation's.
 */
export function folderOf(printed: string): string | undefined {
  const remote = printed.trim();
  const file = /^file:\/\/(\/.+)$/i.exec(remote);
  if (file) return file[1];
  return /^(?:\/|[a-z]:[\\/])./i.test(remote) ? remote : undefined;
}

/**
 * What the server's held request (`Wait`) answered: a message that wakes the
 * session or the conversation (ids only), mail the conversation is told of
 * without a turn (`notice`, dc-t312), nothing yet (`{}`, the hold ran out),
 * or a failure that hands the conversation to the Status poll: no answer, a
 * refusal, an answer not understood, or a conversation devcorner does not
 * know. Or that devcorner is updating, and asks to be left alone `after` ms.
 * Or that the session the conversation works as is not live any more
 * (`notLive`), so nothing would wake it: the window leaves it out of its
 * holds until its next turn or session.
 */
export type Held =
  | { kind: "wake"; session: string; id: string }
  | { kind: "notice"; id: string }
  | { kind: "claim" }
  | { kind: "chat"; chat: string; free?: true }
  | { kind: "launch"; launch: string }
  /**
   * A machine request for the machine's devcorner service: a sign-in of
   * one of its agent tools to begin, the code its person pasted for one,
   * or a cancel (src/hub/laptop-sign-ins.ts), answered with `MachineDone`.
   */
  | { kind: "machine"; request: Record<string, unknown> }
  | { kind: "reload" }
  | { kind: "stop"; chat: string; to: string | null }
  | { kind: "not-live"; session: string }
  | { kind: "empty" }
  /**
   * `why`, when the caller knows it: a status or the fetch's own error, which
   * a window's delivery trail keeps. `lost` when no answer came at all (the
   * fetch itself failed): devcorner may still hold that request. `unopened`
   * when devcorner has the conversation not open.
   */
  | { kind: "failed"; why?: string; lost?: true; unopened?: true }
  | { kind: "updating"; after: number };

export function readHeld(text: string): Held {
  try {
    const v: unknown = JSON.parse(text);
    if (typeof v !== "object" || v === null || Array.isArray(v)) {
      return { kind: "failed" };
    }
    const o = v as Record<string, unknown>;
    if ("session" in o && o.session === null)
      return {
        kind: "failed",
        ...(o.unopened === true ? { unopened: true as const } : {}),
      };
    // The session this conversation works as has ended: no hold would ever
    // wake it, so the window leaves it out of its holds until its next turn
    // or session.
    if (typeof o.notLive === "string")
      return { kind: "not-live", session: o.notLive };
    if (typeof o.wake === "string" && typeof o.id === "string") {
      return { kind: "wake", session: o.wake, id: o.id };
    }
    if (typeof o.notice === "string") return { kind: "notice", id: o.notice };
    // The session the conversation works as changed (dc-t588): a Status says
    // the one it kept from its start.
    if (typeof o.claim === "string") return { kind: "claim" };
    // Words from devcorner's page wait for this window's window chat: ids
    // only, fetched with ChatParts. `free` when no window has that chat now,
    // whether words wait or not: this one asks for it where it shows none.
    if (typeof o.chat === "string")
      return {
        kind: "chat",
        chat: o.chat,
        ...(o.free === true ? { free: true as const } : {}),
      };
    // A window chat to start on this machine, asked from devcorner's page:
    // the launch's number alone, taken with LaunchTake.
    if (typeof o.launch === "string")
      return { kind: "launch", launch: o.launch };
    // A machine request for the devcorner service, read by its kind there.
    if (
      typeof o.machine === "object" &&
      o.machine !== null &&
      !Array.isArray(o.machine)
    )
      return {
        kind: "machine",
        request: o.machine as Record<string, unknown>,
      };
    // Its person asked this window to reload its plugin: a Status
    // says the ask, which `reloadWhenIdle` takes.
    if (typeof o.reload === "string") return { kind: "reload" };
    // devcorner's page moves the window chat this window mirrors to
    // devcorner, or to a window on another machine (`to`, its name), and its
    // person stopped this window first: what `stopForMove` acts on. A
    // devcorner that names no machine moved it to devcorner.
    if (typeof o.stop === "string")
      return {
        kind: "stop",
        chat: o.stop,
        to: typeof o.to === "string" ? o.to : null,
      };
    return { kind: "empty" };
  } catch {
    return { kind: "failed" };
  }
}

/**
 * How long to leave devcorner alone after `failures` failed asks in a row:
 * `base`, doubling with each more, up to `most`.
 */
export function backoff(
  failures: number,
  base = DOWN_MS,
  most = MAX_DOWN_MS,
): number {
  return Math.min(base * 2 ** Math.max(0, failures - 1), most);
}

export function isStatus(v: unknown): v is Status {
  return (
    typeof v === "object" &&
    v !== null &&
    typeof (v as Status).known === "boolean"
  );
}

/** Whether devcorner's answer is a light status: the session part alone, for a read on a timer. */
export function isStatusLight(v: unknown): v is StatusLight {
  return (
    typeof v === "object" && v !== null && (v as StatusLight).light === true
  );
}

/**
 * A stored status with what a light read said: its session, its
 * mail and the reload ask. Null for no stored status yet, which only a full
 * read fills.
 */
export function withLight(
  before: Status | null,
  light: StatusLight,
): Status | null {
  if (before === null) return null;
  return {
    ...before,
    repo: light.repo,
    session: light.session,
    waitingChat: light.waitingChat ?? null,
    waitingChatAt: light.waitingChatAt ?? null,
    conversation: light.conversation ?? null,
    ...(light.reload !== undefined ? { reload: light.reload } : {}),
  };
}
