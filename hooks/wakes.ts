// What a wake and a hand-over of messages say: the toast the person sees, the
// prompt a wake submits and the line after a hand-over, built from devcorner's
// ids and counts alone, never from a message's text; and what an idle
// conversation does with devcorner's answer.

import type { StatusConversation, StatusSession, StatusWake } from "../types";
import { CONVERSATION, ID, MESSAGE } from "./ids";
import { cutAtWord } from "./text";

/** How often an idle conversation asks devcorner while its session waits on its person. */
export const WAITING_MS = 15_000;
/** And while it waits on nobody: its person may still write to it. */
export const IDLE_MS = 60_000;

/** What a run ended as, or that it waits for room, in the words a wake says it: "run dc-r3 finished". */
const RUN_NEWS: Record<string, string> = {
  done: "finished",
  partial: "finished as partial",
  abandoned: "finished as abandoned",
  expired: "expired",
  lost: "ended without finishing",
  cancelled: "was cancelled",
  // Not an end: an OA's run that waits for room on its accounts (dc-t254).
  held: "waits for room",
  // Not an end: a run dispatched to the session, the person's own request
  // (dc-t576).
  dispatch: "was dispatched here",
};

/**
 * What a wake names an item by: a pull request as #210, a devcorner id as it
 * is (ra-r3, ra-t3-q2, me-t5). Null for anything of another shape, so nothing but
 * an id or a number reaches a wake's words.
 */
function itemName(item: string | null): string | null {
  if (item === null) return null;
  const pull = /^[\w.-]{1,100}\/[\w.-]{1,100}#(\d{1,9})$/.exec(item);
  if (pull) return `#${pull[1]}`;
  return ID.test(item) ? item : null;
}

/** A plain branch name, as devcorner gives one (`refName`), else null. */
const branchName = (name: string | null) =>
  name !== null && /^[\w.][\w./-]{0,199}$/.test(name) ? name : null;

/** A GitHub login, as GitHub allows one, else null. */
const loginName = (name: string | null) =>
  name !== null && /^[A-Za-z\d](?:[A-Za-z\d]|-(?=[A-Za-z\d])){0,38}$/.test(name)
    ? name
    : null;

/**
 * What one message that wakes the session is, in a few words (dc-t204):
 * "GitHub — #210 conflicts with main", "run dc-r312 finished", "your answer
 * to dc-q110". Built from devcorner's `wakes` alone, its kinds and ids, never
 * from a message's text, so the words may stand in the wake's prompt. Only a
 * message the person wrote says "your": to them on the toast, and "your
 * user's" to the agent in the prompt. Null for what this version cannot name.
 */
export function wakeWords(
  w: StatusWake,
  reader: "person" | "agent",
): string | null {
  const item = itemName(w.item);
  const your = reader === "person" ? "your" : "your user's";
  const you = reader === "person" ? "you" : "your user";
  if (w.from === "run") {
    const news = RUN_NEWS[w.what];
    return item && news ? `run ${item} ${news}` : null;
  }
  if (w.from === "github") {
    if (w.what !== "conflict" || !item) return null;
    return `GitHub — ${item} conflicts with ${branchName(w.detail) ?? "its base branch"}`;
  }
  // Another of the person's sessions on their word (dc-t312), named by the
  // conversation it was sent from.
  if (w.from === "relay") {
    const from = item && CONVERSATION.test(item) ? item : null;
    if (reader === "person") {
      return `${from ?? "another conversation"} sent this on your word`;
    }
    return `a message ${from ? `${from} sent` : "sent"} on your user's word`;
  }
  // Another of the person's sessions answering what woke it (dc-t585): on
  // nobody's word, so it never says "your". An answer to the person's own
  // ask (dc-t611) says whose ask it answers.
  if (w.from === "reply") {
    const from = item && CONVERSATION.test(item) ? item : null;
    return w.what === "answer"
      ? `${from ?? "another conversation"} answered ${your} ask`
      : `${from ?? "another conversation"} replied`;
  }
  // Another of the person's sessions on its own, not on their word: named
  // by the conversation it was sent from, as a reply is.
  if (w.from === "agent") {
    const from = item && CONVERSATION.test(item) ? item : null;
    return reader === "person"
      ? `${from ?? "another conversation"} sent this`
      : `a message ${from ? `${from} sent` : "sent"} on its own, not on ${your} word`;
  }
  // A project chat of the person's, its coordinator on its own: named by
  // the chat's conversation, never on the person's word.
  if (w.from === "chat") {
    const from = item && CONVERSATION.test(item) ? item : null;
    return reader === "person"
      ? `${from ?? "a project chat"} (chat) sent this`
      : `a message ${from ? `${from}, a project chat,` : "a project chat"} sent on its own, not on ${your} word`;
  }
  // An OA the session gave, with news it must act on: asking its person a
  // question (dc-t576), named by the question; its mind's stop, its end or a
  // checkpoint that waits on the person's go (dc-t536), named by the OA.
  if (w.from === "oa") {
    if (!item) return null;
    switch (w.what) {
      case "asked":
        return `an OA asks ${you} ${item}`;
      case "mind-stopped":
        return `${item}'s mind stopped`;
      case "ended":
        return `${item} ended`;
      case "checkpoint":
        return `${item} waits on ${your} go`;
      default:
        return null;
    }
  }
  if (w.from !== "person" && w.from !== "member") return null;
  const own = w.from === "person";
  if (w.what === "github-comment") {
    if (!item) return null;
    if (own) return `GitHub — ${your} comment on ${item}`;
    const login = loginName(w.detail);
    return `GitHub — ${login ? `@${login}` : "a comment"} on ${item}`;
  }
  if (own && w.what === "message") return `${your} message`;
  if (own && w.what === "answer") return `${your} answer`;
  if (!item) return null;
  switch (w.what) {
    case "comment":
      return own ? `${your} comment on ${item}` : null;
    case "decided":
      return `${own ? your : "an"} answer to ${item}`;
    case "changed":
      return `${own ? your : "a"} changed answer to ${item}`;
    case "reopened":
      return own ? `${you} reopened ${item}` : `${item} reopened`;
    case "post":
      return `${own ? your : "a"} post on ${item}`;
    default:
      return null;
  }
}

/**
 * What a wake is for: the live session the conversation works as, or the
 * conversation itself when it works as none (dc-t312), whose own mail wakes
 * it as a session's does.
 */
type Woken = StatusSession | StatusConversation;

/**
 * What a read says of the session a conversation works as: a full Status, or
 * the light one a read on a timer takes.
 */
export type WokenStatus = {
  session: StatusSession | null;
  conversation?: StatusConversation | null;
};

/** What a wake goes by: the session, else the conversation with no session; null with neither. */
export function wokenOf(s: WokenStatus): Woken | null {
  return s.session ?? s.conversation ?? null;
}

/** Whether a wake is for a conversation with no session (dc-h3), not a session. */
const isConversation = (w: Woken) => CONVERSATION.test(w.id);

/** How many stores' cursors are kept: the person's own, and the workspaces' a session may be kept in. */
const CURSORS_KEPT = 8;

/**
 * The held request's cursors with `id` woken for (dc-t312): the newest id of
 * each store, by the label it is written with (dc-m9@acme is acme's, dc-m9
 * the person's own), since each store numbers its own messages and the held
 * request holds on two. Only message ids are kept.
 */
export function withCursor(kept: readonly string[], id: string): string[] {
  if (!MESSAGE.test(id)) return [...kept];
  // The store an id is of: what is left of it without its number, its key
  // and any @slug (me, ra, ra@rangojs; dc and dc@acme as an older devcorner
  // wrote them).
  const store = (c: string) => c.toLowerCase().replace(/-m\d+/, "");
  const others = kept.filter((c) => !MESSAGE.test(c) || store(c) !== store(id));
  return [...others, id].slice(-CURSORS_KEPT);
}

/** How many messages wake the session: at least the one a wake is for. */
const wakeCount = (session: Woken) => Math.max(1, session.wakeMessages ?? 1);

/**
 * What came, for a wake (dc-t204): "GitHub — #210 conflicts with main", or
 * "run dc-r3 finished; your answer to dc-q4; and 1 more" for several. Null
 * from an older devcorner, or when this version can name none of them.
 */
export function wakeLine(
  session: Woken,
  reader: "person" | "agent",
): string | null {
  const words = (session.wakes ?? [])
    .map((w) => wakeWords(w, reader))
    .filter((w) => w !== null);
  if (words.length === 0) return null;
  const more = wakeCount(session) - words.length;
  return `${words.join("; ")}${more > 0 ? `; and ${more} more` : ""}`;
}

/** The toast a wake shows its person: "dc: run dc-r3 finished", "dc: 2 messages: …". */
export function wakeToast(session: Woken): string {
  const count = wakeCount(session);
  const line = wakeLine(session, "person");
  const many = `${count} messages`;
  if (line === null) {
    return `dc: ${count === 1 ? "a message" : many} woke ${session.id}`;
  }
  return `dc: ${count === 1 ? line : `${many}: ${line}`}`;
}

/**
 * The prompt a wake submits, naming what came (`wakeLine`). It never holds a
 * message's text: the hook on this prompt hands the messages over, fenced as
 * someone else's text, so no text from devcorner becomes a turn of its own.
 */
export function wakePrompt(session: Woken): string {
  const count = wakeCount(session);
  const line = wakeLine(session, "agent");
  const what = line === null ? "" : `: ${line}`;
  // A conversation with no session is handed its mail by this prompt's hook,
  // and starts a session before it replies (dc-t312).
  const alone = isConversation(session);
  const idle = alone
    ? "this conversation, which works as no devcorner session,"
    : "this session";
  const missing = alone ? "call start, then check" : "call check";
  return count === 1
    ? `While ${idle} was idle, a devcorner message woke it${what}. It comes with this prompt as a devcorner message: read it and carry on from it, and if it ends with "…", read it whole with show(its id) first. If it is not there, ${missing}.`
    : `While ${idle} was idle, ${count} devcorner messages woke it${what}. They come with this prompt as devcorner messages: read them and carry on from them, and if one ends with "…", read it whole with show(its id) first. If they are not there, ${missing}.`;
}

/** A wake's prompt, as `wakePrompt` writes it: one line. */
const WAKE_LINE = String.raw`While this (?:session|conversation, which works as no devcorner session,) was idle, (?:a devcorner message|\d+ devcorner messages) woke it.* call (?:start, then )?check\.`;

/**
 * A wake's prompt and nothing else: as the plugin submits it, or as Claude
 * Code gives it to the model, between the plugin's name and a line of its
 * own. One a person quotes with words of theirs is their prompt.
 */
const WAKE_PROMPT = new RegExp(
  String.raw`^(?:${WAKE_LINE}|The \S+ plugin sent a message:\n${WAKE_LINE}(?:\n\nThis is how Claude Code [^\n]*)?)$`,
);

/**
 * Whether a prompt is a wake's (`wakePrompt`), whichever copy of the plugin
 * submitted it.
 */
export const isWakePrompt = (text: string): boolean =>
  WAKE_PROMPT.test(text.trim());

/**
 * The toast for mail the conversation is told of without a turn (dc-t312):
 * the held request's `notice`, which carries the message's id alone. The
 * next prompt's hook hands it over.
 */
export function noticeToast(id: string): string {
  const named = MESSAGE.test(id) ? ` (${id})` : "";
  return `dc: a message waits for this conversation${named}; your next prompt hands it over`;
}

/**
 * A line of a hand-over of messages, as devcorner writes one for the hook
 * script (`formatDelivery` in src/hub/format.ts), that names the messages or
 * the work the person sent. A hand-over opens with one; two the script joins
 * (what an ask in the background kept, and the hook's own) have one each.
 */
const HAND_OVER =
  /^devcorner: (?:\d+ new messages? for |your user sent work to )/;

/** How many messages a hand-over's line names. */
const HANDED_COUNT = /^devcorner: (\d+) new messages? for /;

/** A fence's head, on a line of its own, its attributes between. */
const FENCE_HEAD = /^<devcorner-message (.*)>$/;

/** How many characters of the first message's words a hand-over's toast shows. */
export const HANDED_WORDS = 60;

/** Whether a hook's text is devcorner's hand-over of messages. */
export function isHandOver(text: string): boolean {
  return HAND_OVER.test(text);
}

/** Attribute `name` of a fence's head, or "" when it has none. */
const fenceAttr = (head: string, name: string) =>
  new RegExp(` ${name}="([^"]*)"`).exec(` ${head}`)?.[1] ?? "";

/** What a hand-over's line names, to the end of its first sentence, wherever Claude Code's own words before it end. */
const HANDED_LINE =
  /devcorner: (?:\d+ new messages? for |your user sent work to )(.*?)\.(?: |$)/;

/** The ids of the messages a text hands over, each once: whole or as a gist, one a fence, or by id alone in the line that names them all. */
export function handedIds(text: string): string[] {
  const named = text.split("\n").flatMap((line) => {
    const head = FENCE_HEAD.exec(line)?.[1];
    return head === undefined
      ? (HANDED_LINE.exec(line)?.[1] ?? "").split(/[\s(),]+/)
      : [fenceAttr(head, "id")];
  });
  return [...new Set(named.filter((id) => MESSAGE.test(id)))];
}

/**
 * What Claude Code writes as the model's answer to a turn it finds cut off as
 * a session starts again, and leaves there: it writes none where it goes on
 * with that turn itself.
 */
const LEFT_THERE = "No response requested.";

/** A conversation as its next request sends it (`$.session.messages`). */
type Rows = readonly {
  role: string;
  content: readonly { type: string; text?: unknown }[];
}[];

/** What a row of the model's says or calls; what it thought is no word. */
const wordsIn = ({ content }: Rows[number]) =>
  content.filter(({ type }) => !type.includes("thinking"));

/** Whether a row's words are Claude Code's own of a turn it leaves (`LEFT_THERE`). */
const leaves = (said: Rows[number]["content"]): boolean =>
  said.length === 1 && String(said[0]!.text ?? "").trim() === LEFT_THERE;

/** What Claude Code writes beside a prompt or with none, whole: a hook's context and a plugin's note between its tags, and a start's own context, which stands alone. */
const BESIDE =
  /<system-reminder>.*?<\/system-reminder>|^\s*SessionStart hook additional context:.*/gs;

/**
 * Whether Claude Code left the last turn of `rows` where it was cut off, as a
 * session started again (`LEFT_THERE`). Not one a prompt follows, as the
 * message sent again after such a turn does: that is of the turn before, and
 * where the later one is cut off too, Claude Code goes on with it by itself.
 */
export function leftThere(rows: Rows): boolean {
  const at = rows.findLastIndex(
    (row) => row.role === "assistant" && wordsIn(row).length > 0,
  );
  const besides = ({ role, content }: Rows[number]) =>
    role === "system" ||
    content.every(
      ({ text }) =>
        String(text ?? "")
          .replace(BESIDE, "")
          .trim() === "",
    );
  return (
    at !== -1 && leaves(wordsIn(rows[at]!)) && rows.slice(at + 1).every(besides)
  );
}

/**
 * The messages a conversation was handed in a turn cut off before its model's
 * first word, by id, once its session came back idle: those between the
 * model's last word or tool call in `rows` and Claude Code's own
 * (`LEFT_THERE`). None where that turn goes on. Claude Code writes no word
 * of one cut off behind a turn's end, as a message handed over there begins
 * no prompt: with `idle`, the session known to have come back so, those
 * after the model's last word are such a turn's too.
 */
export function cutOffIds(rows: Rows, idle = false): string[] {
  if (!idle && !leftThere(rows)) return [];
  let left = idle;
  const ids: string[] = [];
  for (const row of [...rows].reverse()) {
    if (row.role === "assistant") {
      const said = wordsIn(row);
      if (said.length === 0) continue;
      if (!leaves(said)) break;
      left = true;
    } else if (left)
      ids.push(
        ...row.content.flatMap(({ text }) =>
          typeof text === "string" ? handedIds(text) : [],
        ),
      );
  }
  return ids;
}

/** What the model reads beside messages handed over again whose turn before was cut off with its Claude Code (`cutOffIds`), as beside a page message sent again so (`CUT_LINE`, src/hub/cut-turns.ts). */
export const cutMailLine = (ids: readonly string[]): string =>
  `[Claude Code ended unexpectedly in a turn that was handed ${ids.join(", ")} before, and restarted. Commands it ran then may have finished or may still be running, and may not show in this conversation. Before you repeat one that changes something, check whether it was done.]`;

/**
 * What a hand-over says: its lines that name the messages and the work sent,
 * and each fence's kind, sender and first line of words. Only lines outside
 * the fences are read as devcorner's own: devcorner escapes a fence's tags in
 * a message's words, so none can open or close one, but a message may hold a
 * line that reads like a hand-over's.
 */
function handOverParts(text: string): {
  heads: string[];
  fences: { kind: string; from: string; first: string }[];
} {
  const heads: string[] = [];
  const fences: { kind: string; from: string; first: string }[] = [];
  let open: { kind: string; from: string; first: string | null } | null = null;
  for (const line of text.split("\n")) {
    if (open !== null) {
      if (line === "</devcorner-message>") {
        fences.push({ ...open, first: open.first ?? "" });
        open = null;
      } else if (open.first === null) {
        open.first = line;
      }
      continue;
    }
    const head = FENCE_HEAD.exec(line)?.[1];
    if (head !== undefined) {
      open = {
        kind: fenceAttr(head, "kind"),
        from: fenceAttr(head, "from"),
        first: null,
      };
    } else if (HAND_OVER.test(line)) {
      heads.push(line);
    }
  }
  return { heads, fences };
}

/**
 * The toast for a hand-over of messages: how many, from whom and the first
 * words of the first, on one line, as `dc: question from dc-s3: eu or us?` or
 * `dc: 3 messages from dc-s3, your user +1: Rebase on main first.` The person
 * sees this and never the text, which goes to the model whole. A sender is
 * named up to its first comma (`dc-s3, your child session` is dc-s3).
 */
export function handOverToast(text: string): string {
  const { heads, fences } = handOverParts(text);
  // A dispatch's line gives no count: its fence counts it.
  const count =
    heads.reduce(
      (n, line) => n + Number(HANDED_COUNT.exec(line)?.[1] ?? 0),
      0,
    ) + fences.filter((f) => f.kind === "dispatch").length;
  const first = fences[0];
  if (first === undefined) {
    const line = (heads[0] ?? text.split("\n", 1)[0]!).replace(
      /^devcorner: /,
      "",
    );
    return `dc: ${cutAtWord(line, 100) ?? line.slice(0, 100)}`;
  }
  const senders = [...new Set(fences.map((f) => f.from.split(", ")[0]!))];
  const who =
    senders.length > 2
      ? `${senders.slice(0, 2).join(", ")} +${senders.length - 2}`
      : senders.join(", ");
  const said = first.first.replace(/\s+/g, " ").trim();
  const words =
    cutAtWord(said, HANDED_WORDS) ?? `${said.slice(0, HANDED_WORDS - 1)}…`;
  const what =
    count <= 1
      ? first.kind === "chat"
        ? "message"
        : first.kind
      : `${count} messages`;
  return `dc: ${what} from ${who}${words ? `: ${words}` : ""}`;
}

/**
 * What the person reads of a hand-over the model was given whole just before
 * it: its lines that name the messages and the work sent, each to the end of
 * its first sentence, which names them (what follows is for the model: how to
 * weigh them, what to do with a dispatch), and where their text is.
 */
export function handOverLine(text: string): string {
  const { heads } = handOverParts(text);
  const named = heads.map((line) => {
    const end = line.indexOf(". ");
    return end === -1 ? line : line.slice(0, end + 1);
  });
  return `${named.join(" ")} Their whole text came just before this line.`;
}

/**
 * What an idle conversation does with devcorner's answer: wake for a message
 * it has not woken for, or ask again later, sooner while its session waits on
 * its person. A conversation that works as no session is woken by its own
 * mail, its person's word to it (dc-t312). Null stops asking: nothing to
 * wake, or a devcorner too old to say what would wake it. A turn starts the
 * asking again.
 *
 * A delivered message leaves the count, so devcorner alone says whether a
 * wake is owed. `wokeFor`, the message a wake's turn last began for, matters
 * only when that turn's hook did not hand it over, as past the hooks' hourly
 * limit: without it, each turn's end would wake for it again.
 */
export function nextStep(
  s: WokenStatus,
  wokeFor: string | null,
): { wake: string } | { after: number } | null {
  const woken = wokenOf(s);
  if (!woken || woken.wakeMessages === undefined) return null;
  const latest = woken.wakeMessageId;
  if (woken.wakeMessages > 0 && latest && latest !== wokeFor) {
    return { wake: latest };
  }
  return {
    after: s.session?.waitingOnPerson ? WAITING_MS : IDLE_MS,
  };
}
