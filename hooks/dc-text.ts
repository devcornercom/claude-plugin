// What /dc and its subcommands say: the project's picture as text (/dc), what
// waits by work stream (/dc waits), what the session is on (/dc now), the
// person's other sessions (/dc sessions), the words of /dc mute, /dc quiet and
// /dc shell, and the prompt /dc setup sends.

import type {
  Status,
  StatusInFlight,
  StatusOther,
  StatusOvernight,
  StatusPaste,
  StatusWait,
  StatusWindow,
} from "../types";
import {
  pausedLine,
  projectHome,
  unreadOf,
  waitingCount,
  windowName,
} from "./row";
import { agoText, expiresText, oneLine, sizeText } from "./text";
import { ID, shortId } from "./ids";

/** The width of the label column in /dc's text (dc-t313): one lower-case label a line, its value after it. */
export const LABEL_WIDTH = 8;

/** A label in the label column; "" for a line that goes on from the one above. */
const labelled = (name: string) => name.padEnd(LABEL_WIDTH);

/** "3 sessions", "1 run": a count and its noun. */
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** The longest of some ids. */
export const widest = (ids: string[]) =>
  Math.max(0, ...ids.map((id) => id.length));

/**
 * How many things wait on the person in their other places (dc-t518), as
 * /dc says it after what waits here: " (+3 elsewhere)"; empty when none
 * does, and from an older devcorner, whose `waiting` counts every place's.
 */
function elsewhereText(s: Status): string {
  const n = s.waitingElsewhere ?? 0;
  return n > 0 ? ` (+${n} elsewhere)` : "";
}

/**
 * The work in flight /dc says (In flight, its moving line): what every read
 * says (dc-t508), else its picture's, which is all an older devcorner says.
 */
const inFlightIn = (s: Status): StatusInFlight | null =>
  s.inFlight ?? s.expanded?.inFlight ?? null;

/**
 * Who this conversation is, as /dc and /dc now open with it: "devcorner",
 * the session it works as, else the conversation's own id (dc-t312, part 5),
 * with the window's label (dc-t589, `windowName`), then the pause of its
 * relays on the person's word when there is one: "devcorner · dc-s7@acme
 * MacBook Air 1 (Web)".
 */
function whoHead(s: Status): string {
  const here = s.thisConversation;
  const id = s.session?.id ?? here?.id ?? null;
  const label = windowName(s);
  const name = label ? ` ${oneLine(label)}` : "";
  const paused = pausedLine(s);
  return [
    "devcorner",
    ...(id === null ? [] : [`${id}${name}`]),
    ...(paused === null ? [] : [paused]),
  ].join(" · ");
}

/**
 * A sender as the person types it back: the row shows short ids ("muted
 * s12+, r3"), so "s12" is dc-s12. A whole id, a run, a conversation or
 * "all" goes as it is.
 */
export function senderId(word: string): string {
  const typed = word.trim();
  return /^[srh]\d+$/.test(typed) ? `dc-${typed}` : typed;
}

/**
 * What /dc mute and /dc quiet are given: the sender (a session, a run, a
 * conversation or "all"), then a time ("30m", "2h", "1h30m", or minutes
 * alone), then "family" for the sessions below a session too, in any order
 * after the sender. A refusal's words when there is no sender or a word is
 * neither.
 */
export function muteArgs(
  words: string,
): { from: string; minutes?: number; family: boolean } | string {
  const [from, ...rest] = words.trim().split(/\s+/).filter(Boolean);
  if (from === undefined) {
    return "Name who to turn down: /dc mute <session, run, conversation or all> [30m] [family].";
  }
  // No time typed is no time sent: devcorner's own default lasts (MUTE_MINUTES_DEFAULT).
  let minutes: number | undefined = undefined;
  let family = false;
  for (const word of rest) {
    if (word === "family") {
      family = true;
      continue;
    }
    const time = /^(?:(\d+)h)?(?:(\d+)m?)?$/.exec(word);
    if (time === null || (time[1] === undefined && time[2] === undefined)) {
      return `"${word}" is neither a time (30m, 2h, 1h30m) nor "family". Nothing was changed.`;
    }
    minutes = Number(time[1] ?? 0) * 60 + Number(time[2] ?? 0);
  }
  return { from, ...(minutes === undefined ? {} : { minutes }), family };
}

/**
 * What /dc mute, /dc quiet, /dc unmute and /dc mutes answer, from devcorner's
 * answer to Mute: its words, what it did and what is on, or that nothing is.
 * An older devcorner knows no Mute, and answers 204.
 */
export function mutedText(status: number, body: unknown): string {
  const answer = (body ?? {}) as {
    ok?: unknown;
    text?: unknown;
    error?: unknown;
  };
  if (status === 200 && answer.ok === true) {
    return typeof answer.text === "string" && answer.text
      ? answer.text
      : "Nothing is turned down in this conversation. /dc mute <id> [30m] or /dc quiet <id> turns a sender down.";
  }
  if (status === 204 || status === 404) {
    return "This devcorner does not take /dc mute yet, so nothing was changed.";
  }
  const why = typeof answer.error === "string" ? answer.error : null;
  return why
    ? `devcorner did not change it: ${why}`
    : `devcorner did not change it (HTTP ${status}), so nothing was changed.`;
}

/** What /dc shell answers to words it does not take. */
export const SHELL_USAGE =
  "/dc shell on lets this machine's window chat pages run shell lines (a message that begins with !) in the window's shell, /dc shell off stops them, and /dc shell status says which.";

/**
 * The switch /dc shell asks for in its words: on, off, or a read (null), or
 * undefined for words it does not take.
 */
export function shellArg(words: string): boolean | null | undefined {
  const arg = words.trim().toLowerCase();
  if (arg === "on") return true;
  if (arg === "off") return false;
  if (arg === "" || arg === "status") return null;
  return undefined;
}

/**
 * What /dc shell on, off and status answer, from devcorner's answer to
 * Shell: whether this machine's window chat pages run shell lines now, and
 * whether this call changed it. `asked` is the switch asked for, null for a
 * read. An older devcorner knows no Shell, and answers 204.
 */
export function shellText(
  status: number,
  body: unknown,
  asked: boolean | null,
): string {
  const answer = (body ?? {}) as {
    ok?: unknown;
    on?: unknown;
    changed?: unknown;
    error?: unknown;
  };
  if (status === 200 && answer.ok === true && typeof answer.on === "boolean") {
    const now =
      asked === null ? "" : answer.changed === false ? " already" : " now";
    return answer.on
      ? `Shell lines are on${now} for this machine: a message that begins with ! on a window chat's page runs in that window's shell once it is idle, and the line and its output are kept in the chat. /dc shell off turns them off.`
      : `Shell lines are off${now} for this machine: a window chat's page sends none here, and a line still waiting is refused when the window takes it. /dc shell on, or Turn on in the page's popup, turns them on.`;
  }
  const nothing =
    asked === null ? "so its switch was not read" : "so nothing was changed";
  if (status === 204 || status === 404) {
    return `This devcorner does not take /dc shell yet, ${nothing}.`;
  }
  const why = typeof answer.error === "string" ? answer.error : null;
  return why
    ? `devcorner did not ${asked === null ? "say it" : "change it"}: ${why}`
    : `devcorner did not ${asked === null ? "say it" : "change it"} (HTTP ${status}), ${nothing}.`;
}

/** A ticket after its label: its id, as wide as `width`, then its title. */
const ticketText = (t: { id: string; title: string }, width: number) =>
  `${t.id.padEnd(width)} ${oneLine(t.title)}`;

/**
 * The newest paste of this conversation's sessions (dc-t490), as /dc says
 * it: its id and title, its size, when it expires (given the time) and how
 * many more of theirs are kept.
 */
function pasteText(paste: StatusPaste, time?: number): string {
  const more = Math.max(0, paste.count - 1);
  return [
    `${paste.id} ${oneLine(paste.title)}`,
    sizeText(paste.length),
    ...(time === undefined ? [] : [expiresText(paste.expiresAt, time)]),
    ...(more > 0 ? [`${more} more`] : []),
  ].join(" · ");
}

/** An other session's facts after its id, as devcorner words them (dc-t491): "acme/shop, waits on you". */
const otherFacts = (o: StatusOther) =>
  [o.repo, o.state].filter((fact) => fact).map((fact) => oneLine(fact!));

/**
 * The person's other live sessions (dc-t491), as /dc says them: each its id,
 * its conversation's name, its repo and how it stands, "acme-s4 reviewer
 * acme/shop, waits on you · me-s9 a/notes, idle 2 h", then how many more
 * devcorner counted than it named.
 */
function othersText(items: StatusOther[], total: number): string {
  const after = (o: StatusOther) =>
    [o.name ? oneLine(o.name) : "", otherFacts(o).join(", ")]
      .filter((words) => words)
      .map((words) => ` ${words}`)
      .join("");
  return [
    ...items.map((o) => `${o.id}${after(o)}`),
    ...(total > items.length ? [`${total - items.length} more`] : []),
  ].join(" · ");
}

/**
 * The repo's OA (dc-t213), as /dc says it: "dc-o3 Working (lands), 2/7
 * landed, 3 acts, 1 wait on you", and what of it nobody hears (dc-t536).
 */
function oaText(night: StatusOvernight): string {
  const facts = [
    night.room ? oneLine(night.room) : "",
    night.tasks ? oneLine(night.tasks) : "",
    ...oneLine(night.counts).split(", "),
    night.unheard ? oneLine(night.unheard) : "",
  ].filter((fact) => fact);
  return [`${night.id} ${oneLine(night.state)}`, ...facts].join(", ");
}

/** How many work streams /dc names before saying how many more things wait (dc-t492). */
export const WAITS_SHOWN = 4;

/**
 * What /dc says after the streams it names (dc-t492): the things waiting in
 * the streams it does not name, which `/dc waits` lists as far as devcorner
 * lists them, and the inbox whole.
 */
const WAITS_MORE_TEXT = (n: number) => `${n} more, in /dc waits and the inbox`;

/** How many things wait in these streams (dc-t492). */
const thingsIn = (streams: StatusWait[]) =>
  streams.reduce((n, w) => n + w.count, 0);

/**
 * How many things wait on the person over every stream (dc-t492), listed or
 * not, as devcorner counts them; from a devcorner that does not count them,
 * those of the streams it lists.
 */
const waitingThings = (s: Status, waits: StatusWait[]) =>
  Math.max(s.expanded?.waitingThings ?? 0, thingsIn(waits));

/**
 * How a work stream's thing is named under it (dc-t492): by what of its id
 * the stream's does not say ("q4" for dc-t423-q4 under dc-t423), by its id
 * without its store's tail when it is on another ticket (dc-t237-q1 under
 * dc-t206, the stream's id saying the store), and by nothing when it is the
 * stream's own ticket, session or run, or no devcorner id (a routine's, an
 * alert's), whose words alone say it.
 */
export function waitItemName(item: string, stream: string): string | null {
  if (!ID.test(item)) return null;
  const own = shortId(item) ?? item;
  const home = shortId(stream) ?? stream;
  if (own === home) return null;
  return own.startsWith(`${home}-`) ? own.slice(home.length + 1) : own;
}

/**
 * A work stream (dc-t492): its id, as wide as `width`, its title, what it
 * asks, how long ago its newest ask began (given the time), and its repo
 * when it is another's. A stream named by a word, not an id (the setup), is
 * said by it: its title would say it again.
 */
function streamText(
  w: StatusWait,
  width: number,
  s: Status,
  time: number | undefined,
): string {
  const titled = ID.test(w.id);
  const facts = [
    oneLine(w.asks),
    time === undefined ? "" : agoText(w.at, time),
    w.repo && w.repo !== s.repo ? oneLine(w.repo) : "",
  ].filter((fact) => fact);
  return [
    w.id.padEnd(width),
    ...(titled ? [` ${oneLine(w.title)}`] : []),
    ...facts.map((fact, i) => `${i === 0 && !titled ? " " : " · "}${fact}`),
  ].join("");
}

/**
 * A work stream's things, for the line under it (dc-t492), from its title's
 * column: each named (`waitItemName`) and said in its words, the newest
 * first, then how many more it asks than devcorner named. Null for a stream
 * devcorner named no thing of.
 */
function itemsText(w: StatusWait, width: number): string | null {
  if (w.items.length === 0) return null;
  const more = w.count - w.items.length;
  const said = w.items.map((item) => {
    const name = waitItemName(item.id, w.id);
    const words = oneLine(item.title);
    return name ? `${name} ${words}` : words;
  });
  return `${" ".repeat(width + 1)}${[...said, ...(more > 0 ? [`${more} more`] : [])].join(" · ")}`;
}

/**
 * What /dc says (dc-t218, dc-t533): the project's picture as text, then the
 * pages its lead items open, since a command's answer draws no links. Also
 * where the picture is when Claude Code's [-] hides the row. Its first line
 * names who this is, the workspace and the project; then Project home,
 * Active actions (what waits on the person, the row's count) and In flight
 * (the work moving now); then one fact a line under its label:
 *
 *   here    ticket dc-t10
 *   paste   me-p14 Reply to the reviewer · 1.2k chars · expires in 6 d
 *   others  acme-s4 acme/shop, waits on you · me-s9 a/notes, idle 2 h
 *   waits   dc-t4 Rate limits · Decide 2 · 2 d ago
 *           dc-t9 Tidy the docs · Yours 1 · 3 d ago
 *           5 more, in /dc waits and the inbox
 *   oa      dc-o3 Working (lands), 2/7 landed, 3 acts, 1 wait on you
 *   moving  3 live sessions · 1 run · 1 pull request
 *   cloud   dc-s9 Max · 3 of 5 runs · 2 workers
 *   next    dc-t5 Export
 *   code    main at ccccccc · deployed bbbbbbb 3 h ago
 *
 * Each fact is said once: next leaves out a ticket whose stream the waits
 * lines name, or the first of what waits from an older devcorner, which
 * lists no streams. A fact devcorner said nothing of is left out; the
 * picture's come only from a read that asked for it.
 */
export function dcText(s: Status, time?: number): string {
  const links = s.links;
  const more = s.expanded ?? null;
  const flight = inFlightIn(s);
  const lines = [
    s.repo === null
      ? s.unread === undefined
        ? "repo: none, since this folder has no git remote devcorner can name"
        : `repo: not known, since git cannot read this folder's: ${s.unread}`
      : `repo: ${s.repo}${s.known ? "" : " (new to devcorner)"}`,
    [
      whoHead(s),
      ...(s.workspace
        ? [oneLine(s.workspace.name)]
        : s.repo === null
          ? []
          : ["personal"]),
      ...(s.project ? [oneLine(s.project.name)] : []),
    ].join(" · "),
    [
      "Project home",
      `Active actions: ${waitingCount(s)}${elsewhereText(s)}`,
      flight ? `In flight: ${flight.count}` : "In flight",
    ].join(" · "),
  ];
  if (s.session?.ticket) {
    lines.push(`${labelled("here")}ticket ${s.session.ticket}`);
  }
  if (s.paste) lines.push(`${labelled("paste")}${pasteText(s.paste, time)}`);
  const others = s.others ?? null;
  if (others && others.items.length > 0) {
    lines.push(
      `${labelled("others")}${othersText(others.items, others.count)}`,
    );
  }
  // What waits by work stream (dc-t492), in place of the first of it, which
  // is all an older devcorner names.
  const listed = more?.waits;
  const first = listed === undefined ? (more?.firstWaiting ?? null) : null;
  const streams = (listed ?? []).slice(0, WAITS_SHOWN);
  const named = new Set([
    ...(first ? [first.id] : []),
    ...streams.map((w) => w.id),
  ]);
  const next = (more ? more.next : s.next ? [s.next] : []).filter(
    (t) => !named.has(t.id),
  );
  // What waits and Next share the tickets' column.
  const tickets = widest([...named, ...next.map((t) => t.id)]);
  if (first) lines.push(`${labelled("first")}${ticketText(first, tickets)}`);
  streams.forEach((w, i) => {
    lines.push(
      `${labelled(i === 0 ? "waits" : "")}${streamText(w, tickets, s, time)}`,
    );
  });
  const rest = waitingThings(s, listed ?? []) - thingsIn(streams);
  if (streams.length > 0 && rest > 0) {
    lines.push(`${labelled("")}${WAITS_MORE_TEXT(rest)}`);
  }
  const night = s.overnight;
  if (night) lines.push(`${labelled("oa")}${oaText(night)}`);
  const moving = flight
    ? [
        flight.sessions > 0 ? count(flight.sessions, "live session") : null,
        flight.runs > 0 ? count(flight.runs, "run") : null,
        flight.pulls > 0 ? count(flight.pulls, "pull request") : null,
        // The oa line says it.
        flight.night && !night ? "an OA" : null,
      ].filter((fact) => fact !== null)
    : [];
  if (moving.length > 0) {
    lines.push(`${labelled("moving")}${moving.join(" · ")}`);
  }
  const cloud = widest((more?.cloud ?? []).map((c) => c.id));
  (more?.cloud ?? []).forEach((c, i) => {
    lines.push(
      `${labelled(i === 0 ? "cloud" : "")}${[
        `${c.id.padEnd(cloud)} ${oneLine(c.routine)}`,
        oneLine(c.held),
        count(c.workers, "worker"),
      ].join(" · ")}`,
    );
  });
  next.forEach((t, i) => {
    lines.push(`${labelled(i === 0 ? "next" : "")}${ticketText(t, tickets)}`);
  });
  if (more?.code) lines.push(`${labelled("code")}${oneLine(more.code)}`);
  // Why a count is a part, in devcorner's words (dc-t137).
  lines.push(...unreadOf(s));
  const pages = [
    projectHome(s) ? `project home: ${projectHome(s)}` : null,
    links?.inbox ? `active actions: ${links.inbox}` : null,
    links?.work ? `in flight: ${links.work}` : null,
    s.paste
      ? `paste: ${s.paste.page ? `${s.paste.page} · ` : ""}/dc paste copies it`
      : null,
    `board: ${s.page}`,
  ].filter((line) => line !== null);
  return [...lines, ...pages].join("\n");
}

/** What /dc waits says from a devcorner that lists no work streams (dc-t492). */
export const WAITS_OLDER =
  "This devcorner does not list what waits on you by work stream yet; /dc says the first of it.";

/**
 * What /dc waits says (dc-t492): what waits on the person by work stream,
 * the newest first, every stream devcorner listed with its things on the
 * line under it; then how many more the inbox holds, why a count is a part
 * (dc-t137), and the inbox's page, since a command's answer draws no links.
 */
export function waitsText(s: Status, time?: number): string {
  const waits = s.expanded?.waits;
  if (waits === undefined) return WAITS_OLDER;
  const inbox = s.links?.inbox ? [`inbox: ${s.links.inbox}`] : [];
  if (waits.length === 0 && s.waiting === 0 && unreadOf(s).length === 0) {
    return [`${labelled("waits")}nothing waits on you`, ...inbox].join("\n");
  }
  const width = widest(waits.map((w) => w.id));
  const lines = waits.flatMap((w) => {
    const things = itemsText(w, width);
    return [
      `${labelled("")}${streamText(w, width, s, time)}`,
      ...(things === null ? [] : [`${labelled("")}${things}`]),
    ];
  });
  // Things, as /dc counts them; a part when some of devcorner was not read
  // (dc-t137).
  const things = waitingThings(s, waits);
  const rest = things - thingsIn(waits);
  const counted =
    unreadOf(s).length === 0 ? String(things) : things > 0 ? `${things}+` : "?";
  return [
    `${labelled("waits")}${counted} on you, by work stream, latest first`,
    ...lines,
    ...(rest > 0 ? [`${labelled("")}and ${rest} more, in the inbox`] : []),
    ...unreadOf(s),
    ...inbox,
  ].join("\n");
}

/**
 * Why /dc now has nothing of the session to say (dc-t489): the conversation
 * works as no session, devcorner is too old to say it, or it did not say it
 * this time.
 */
function nowMissing(s: Status): string {
  if (!s.session) return "this conversation works as no devcorner session";
  return s.now === undefined
    ? "this devcorner does not say what a session is on yet"
    : "devcorner did not say what this session is on this time";
}

/**
 * What /dc now says (dc-t489): who this is with how the session stands, then
 * one fact a line under its label, in devcorner's words (`Status.now`, the
 * rule `show(<session>:now)` writes too), then the session's page, since a
 * command's answer draws no links:
 *
 *   on      dc-t9 Export the row
 *   doing   Wiring the plugin row · noted 5 min ago
 *   lately  6 min ago  commit a1b2c3d: Status gives the now
 *           7 min ago  Drew the row
 *   asked   2 open · Label · Width
 *   runs    dc-r5 dc-t8 Review the row · picked up by dc-s9
 *
 * A fact it has none of is left out; with nothing of the session, a line
 * says why (`nowMissing`).
 */
export function nowText(s: Status): string {
  const now = s.now ?? null;
  const lines = [
    [whoHead(s), ...(now ? [oneLine(now.state)] : [])].join(" · "),
  ];
  if (!now) {
    lines.push(`${labelled("now")}${nowMissing(s)}`);
    return lines.join("\n");
  }
  lines.push(
    `${labelled("on")}${now.ticket ? ticketText(now.ticket, 0) : "no ticket"}`,
    `${labelled("doing")}${oneLine(now.doing.text)} · ${
      now.doing.from === "note"
        ? `noted ${now.doing.when}`
        : "its goal, no note yet"
    }`,
  );
  now.lately.forEach((move, i) => {
    lines.push(
      `${labelled(i === 0 ? "lately" : "")}${oneLine(move.when)}  ${oneLine(move.text)}`,
    );
  });
  const more = (shown: number, total: number) =>
    total > shown ? [`${total - shown} more`] : [];
  if (now.asked.count > 0) {
    lines.push(
      `${labelled("asked")}${[
        `${now.asked.count} open`,
        ...now.asked.items.map((q) => oneLine(q.title)),
        ...more(now.asked.items.length, now.asked.count),
      ].join(" · ")}`,
    );
  }
  const runs = widest(now.runs.items.map((r) => r.id));
  now.runs.items.forEach((run, i, all) => {
    lines.push(
      `${labelled(i === 0 ? "runs" : "")}${[
        ticketText(run, runs),
        oneLine(run.state),
        ...(i === all.length - 1 ? more(all.length, now.runs.count) : []),
      ].join(" · ")}`,
    );
  });
  if (now.page) lines.push(`session page: ${now.page}`);
  return lines.join("\n");
}

/** What /dc sessions ends with: how to message one of them (dc-t491), or have one do something and answer here (dc-t611). */
export const SESSIONS_SEND =
  "message one: /dc send <id> <text>; have one do something and answer here: /dc ask <id> <task>";

/**
 * What /dc sessions says (dc-t491): this conversation's session with the
 * window's label (dc-t589, `windowName`), then every other live session of
 * the person's, in every project, one a line under the labels, each with
 * where it runs (its cloud routine, else its conversation's name, then "this
 * machine" for one on this machine), its title
 * (dc-t627), its repo, how it stands, its ticket and whether a
 * /dc send wakes it (dc-t610), in devcorner's words; then their other
 * windows that work as no session; then how to message one. Or why
 * devcorner listed none: an older one lists no sessions, and a read that
 * could not list them says so.
 */
export function sessionsText(s: Status): string {
  const hereId = s.session?.id ?? s.thisConversation?.id ?? null;
  const label = windowName(s);
  const hereName = label ? ` ${oneLine(label)}` : "";
  const here =
    hereId === null
      ? `${labelled("here")}this conversation, unknown to devcorner yet`
      : `${labelled("here")}${hereId}${hereName}  ${[
          s.repo,
          s.session ? null : "no session",
          s.session?.ticket ? `on ${s.session.ticket}` : null,
        ]
          .filter((fact) => fact !== null)
          .join(" · ")}`;
  if (s.others === undefined) {
    return `${here}\nThis devcorner does not list your other sessions yet.`;
  }
  if (s.others === null) {
    return `${here}\ndevcorner did not list your other sessions this time.`;
  }
  const { items, count: total } = s.others;
  // A devcorner before dc-t610 names no windows.
  const windows = s.others.windows ?? [];
  const idle = windowLines(windows);
  if (items.length === 0) {
    const none = `${here}\n${labelled("others")}none live, in any project`;
    return idle.length === 0 ? none : [none, ...idle, SESSIONS_SEND].join("\n");
  }
  const width = widest(items.map((o) => o.id));
  const lines = items.map((o, i) => {
    const facts = [
      ...otherFacts(o),
      ...(o.ticket ? [`on ${o.ticket.id}`] : []),
      // The plugin its window runs; a devcorner before it says none.
      ...(o.plugin ? [oneLine(o.plugin)] : []),
      ...(o.reach ? [oneLine(o.reach)] : []),
    ].join(" · ");
    // Where it runs (dc-t627): its cloud routine, else its conversation's
    // name; a devcorner before it names the conversation only.
    const where = o.where === undefined ? o.name : o.where;
    const name = where ? ` ${oneLine(where)}` : "";
    // Its title (dc-t627); a devcorner before it names none.
    const title = o.title ? `"${oneLine(o.title)}" · ` : "";
    return `${labelled(i === 0 ? "others" : "")}${o.id.padEnd(width)}${name}  ${title}${facts}`;
  });
  const rest =
    total > items.length
      ? [`${labelled("")}and ${total - items.length} more`]
      : [];
  return [here, ...lines, ...rest, ...idle, SESSIONS_SEND].join("\n");
}

/**
 * The person's other windows that work as no session (dc-t610), as /dc
 * sessions says them under `windows`: each its id, where it runs (its name,
 * then "this machine" when it runs on this one; from a devcorner
 * before it, its name), its repo, when it was last heard from and that a
 * /dc send wakes it, in devcorner's words.
 */
function windowLines(windows: StatusWindow[]): string[] {
  const width = widest(windows.map((w) => w.id));
  return windows.map((w, i) => {
    const facts = [w.repo, w.state, w.plugin, w.reach]
      .filter((fact) => fact)
      .map((fact) => oneLine(fact!))
      .join(" · ");
    const where = w.where === undefined ? w.name : w.where;
    const name = where ? ` ${oneLine(where)}` : "";
    return `${labelled(i === 0 ? "windows" : "")}${w.id.padEnd(width)}${name}  ${facts}`;
  });
}

export function nudgePrompt(s: Status): string {
  if (s.joinWorkspace) {
    return `Set this repo up in devcorner: start a session for it, and if it is in no workspace, offer to add it to my workspace ${s.joinWorkspace.slug}. Ask me before changing anything.`;
  }
  const slug = s.suggestWorkspace?.slug ?? "a name of your choice";
  return `Set this repo up in devcorner: start a session for it, and if it is in no workspace, offer me a workspace named ${slug} for it. Ask me before making anything.`;
}
