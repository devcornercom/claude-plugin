// A window's delivery trail: a small rolling record, on the machine alone, of
// how the page's words of the window chat it mirrors reach it: each held
// request and what it answered, its own sockets as they open and are lost and
// each frame they are sent (a wake, a notice, a claim), each look and post and
// what its answer carried, each failure and when the window tries again. It holds when, what
// and how many, never a message's words, a path or a token, so it can be read or
// handed on as it is. register.tsx writes it (`noteTrail`); these are its
// pure parts.

import type { Held } from "./wire";

/** The most lines a trail keeps, the newest: a few hours of an idle window's holds, one every 25 s. */
export const TRAIL_LINES = 400;

/** The longest one line of it is, so the file stays within about 60 KB. */
const TRAIL_LINE_MAX = 160;

/** The folder of the plugin's files the trails go in, one a conversation. */
const TRAIL_FOLDER = "delivery";

/** The trail's file for the conversation `id` under the plugin's folder `base`; undefined for an id that is no plain name. */
export function trailFile(
  base: string | undefined,
  id: string,
): string | undefined {
  if (base === undefined || !/^[A-Za-z0-9_-]+$/.test(id)) return undefined;
  return `${base}/${TRAIL_FOLDER}/${id}.log`;
}

/** One line: when (UTC, to the millisecond), what (`hold`, `socket`, `look`, `post`, `poll`, `words`), and what it came to, on one line and cut short. */
export function trailLine(at: number, what: string, said: string): string {
  const line = `${new Date(at).toISOString()} ${what} ${said}`
    .replace(/\s+/g, " ")
    .trim();
  return line.length > TRAIL_LINE_MAX
    ? `${line.slice(0, TRAIL_LINE_MAX - 1)}…`
    : line;
}

/**
 * Why a call failed, as the trail keeps it: the error's own words, short,
 * with anything that may be a credential left out (a bearer token, a long run
 * of key-like characters), no query string and no file path.
 */
export function trailWhy(error: unknown): string {
  const words = error instanceof Error ? error.message : String(error);
  return (
    words
      .replace(/Bearer\s+\S+/gi, "Bearer …")
      .replace(/\?\S*/g, "")
      // Any run with a slash in it, a path or a URL however it is joined to
      // the words before it (`path=/x`, `file:///x`), goes whole.
      .replace(/[^\s'"()]*[\\/][^\s'"()]*/g, "…")
      .replace(/[A-Za-z0-9_\-+/=.]{32,}/g, "…")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80)
  );
}

/** What a held request answered, as a trail's line says it: its kind, with the chat, the message's id or the failure, never words. */
export function heldSaid(held: Held): string {
  switch (held.kind) {
    case "chat":
      return `chat ${held.chat}`;
    case "wake":
      return `wake ${held.id}`;
    case "notice":
      return `notice ${held.id}`;
    case "not-live":
      return `not-live ${held.session}`;
    case "updating":
      return `updating, back in ${held.after} ms`;
    case "failed":
      return `failed: ${held.why ?? "an answer it could not read"}`;
    default:
      return held.kind;
  }
}

/** The trail as it is kept: what the file held and the lines since, its newest `TRAIL_LINES` lines, ending with a newline. */
export function keptTrail(before: string, added: readonly string[]): string {
  const lines = [
    ...before.split("\n").filter((line) => line !== ""),
    ...added,
  ].slice(-TRAIL_LINES);
  return lines.length === 0 ? "" : `${lines.join("\n")}\n`;
}
