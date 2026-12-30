// The body of every event a plugin's own code sends to devcorner's hook route,
// by its `hook_event_name`, each built here from what the plugin read. A
// plugin posts it as it is, and the module's own posts add the conversation's
// `session_id` last; its keys are in the order devcorner has always been sent
// them. The events a tool's own hooks hand the shell hook client
// (`hooks/devcorner.sh`) and the listener's (`hooks/listen.mjs`) are built
// there. Every name is one of the wire contract's (`HOOK_EVENTS`, in
// devcorner's src/mcp/hook-contract.ts), which test/plugin-packages.test.ts
// holds.

import { muteArgs, senderId } from "./dc-text";

/**
 * Who started a turn, as `Turn` says it (dc-t312): the plugin's wake, for the
 * message its prompt was submitted for; the harness, for a prompt Claude Code
 * or another plugin made (`turnWords`), which is no turn the person typed and
 * so never starts the hour's wakes over; else the person, by typing or by
 * `/dc <words>`, which are their own words. Only a message id is sent.
 */
export type TurnBy =
  | { by: "wake"; for: string }
  | { by: "person" }
  | { by: "harness" };

/** What an outcome of starting or reviving a window chat on this machine says to devcorner. */
type LaunchSaid = {
  problem: string | null;
  words: string | null;
  bg: string | null;
};

/**
 * The copy of the plugin and the window a window chat is bound to, and when
 * that window came to its conversation: how long ago (`openedAgo`, ms), or the
 * moment by devcorner's clock (`openedAt`) once it answered an opening with it.
 */
export type ChatBound = { generation: string; windowKey: string } & (
  | { openedAt: number }
  | { openedAgo: number }
);

/** Where a window works, as a window chat's head says it: its folder, its branch and its git state, each left out when not read. */
type ChatWhere = {
  folder?: string;
  branch?: string | null;
  git?: unknown;
};

/**
 * The window's picture of devcorner's Status: the repo, left out in a folder
 * of no repo (null), the conversation and its folder, the branch when it
 * moved, the session its start returned (`claim`) and whether a call named it
 * rather than the start, this plugin's version until devcorner says it back
 * and the reload ask its load answers, the parts of the picture asked for,
 * the window chat it mirrors waiting on it, a light read, and why the window
 * holds no socket of its own.
 */
export function statusEvent(e: {
  repo: string | null;
  sessionId: string;
  cwd: string;
  branch: string | null;
  claim: string | null;
  claimFromCall: boolean;
  plugin: string | null;
  reloaded: number | null;
  expanded: boolean;
  now: boolean;
  others: boolean;
  waitingChat: boolean;
  light: boolean;
  delivery: string | null;
  /**
   * Whether devcorner's own MCP tools are signed out in the window, said
   * until devcorner says it back: "out" once the model called Claude Code's
   * `authenticate` tool in their place, "in" once one answered or the
   * plugin loaded again. Absent from a harness that cannot tell.
   */
  tools?: "out" | "in" | null;
  /**
   * The key the window's MCP connections send too, said with the plugin's
   * version. Absent from a harness whose client names its
   * conversation on each call.
   */
  connectionKey?: string | null;
}) {
  return {
    hook_event_name: "Status",
    ...(e.repo !== null ? { repo: e.repo } : {}),
    session_id: e.sessionId,
    cwd: e.cwd,
    ...(e.branch !== null ? { branch: e.branch } : {}),
    ...(e.claim !== null ? { claim: e.claim } : {}),
    ...(e.claimFromCall ? { claim_from: "call" } : {}),
    ...(e.plugin !== null ? { plugin: e.plugin } : {}),
    ...(e.reloaded !== null ? { reloaded: e.reloaded } : {}),
    ...(e.expanded ? { expanded: true } : {}),
    ...(e.now ? { now: true } : {}),
    ...(e.others ? { others: true } : {}),
    ...(e.waitingChat ? { waitingChat: true } : {}),
    ...(e.light ? { light: true } : {}),
    ...(e.delivery !== null ? { delivery: e.delivery } : {}),
    ...(e.tools ? { tools: e.tools } : {}),
    ...(e.connectionKey ? { connection_key: e.connectionKey } : {}),
  };
}

/**
 * The held request: hold this long (`timeout`, ms) for what wakes the
 * conversation, from the newest message it woke for (`cursor`, and the
 * newest of each store in `cursors`).
 */
export function waitEvent(e: {
  sessionId: string;
  timeout: number;
  mirror: { generation: string; turn: string | null } | null;
  aside: string | null;
  cursor: string | undefined;
  cursors: string[];
  /** This computer's id (`computerFile`), which a Claude Code window and the devcorner service say; null or absent where none is kept. */
  computer?: string | null;
  /** Whether it reads the answer that says its conversation is not open (`{unopened}`), and tells its start again: a Claude Code window. Any other holds on. */
  readsUnopened?: true;
}) {
  return {
    hook_event_name: "Wait",
    session_id: e.sessionId,
    timeout: e.timeout,
    // The computer it runs on: a laptop whose windows and service signed in
    // apart is one machine by it.
    ...(e.computer ? { computer: e.computer } : {}),
    // The window chat it mirrors, which only this copy keeps online, and
    // the turn it still owes devcorner.
    ...(e.mirror !== null ? { mirror: e.mirror } : {}),
    // This plugin reads the answer that says the session it works as is
    // not live (`{notLive}`), and leaves that session out of its next
    // holds (`aside`).
    readsNotLive: true,
    ...(e.readsUnopened ? { readsUnopened: true } : {}),
    // The session devcorner said is not live, left out of the hold while
    // the conversation alone is held (`sessionAside`).
    ...(e.aside !== null ? { aside: e.aside } : {}),
    ...(e.cursor ? { cursor: e.cursor } : {}),
    // The newest woken for in each store (dc-t312): the held request
    // holds on two, each of which reads only its own ids.
    ...(e.cursors.length > 0 ? { cursors: e.cursors } : {}),
  };
}

/** The Claude account's capacity: its five-hour and seven-day windows as `capacityBody` keeps them. */
export function capacityEvent(sessionId: string, rateLimits: unknown) {
  return {
    hook_event_name: "Capacity",
    session_id: sessionId,
    rate_limits: rateLimits,
  };
}

/** Earlier work a research tool call should read first: the tool and the input it searches by, for the window (`agent_id`) and the call. */
export function recallEvent(
  sessionId: string,
  call: { agentId?: string; tool_use_id?: string },
  asked: { tool: string; input: Record<string, string> },
) {
  return {
    hook_event_name: "Recall",
    session_id: sessionId,
    ...(call.agentId ? { agent_id: call.agentId } : {}),
    ...(call.tool_use_id ? { tool_use_id: call.tool_use_id } : {}),
    ...asked,
  };
}

/** The items of earlier work a window's results carried, so it is not pointed to them again. */
export function recalledEvent(
  sessionId: string,
  window: string,
  items: readonly string[],
) {
  return {
    hook_event_name: "Recall",
    delivered: true,
    session_id: sessionId,
    ...(window ? { agent_id: window } : {}),
    items,
  };
}

/** devcorner's memories for the repo, after a lookup in Claude Code's own memory. */
export function memoryEvent(sessionId: string, call: { agentId?: string }) {
  return {
    hook_event_name: "Memory",
    session_id: sessionId,
    ...(call.agentId ? { agent_id: call.agentId } : {}),
  };
}

/** Who the machine's token stands for. */
export function whoEvent() {
  return { hook_event_name: "Who" };
}

/** Revokes the machine's token. */
export function signOutEvent() {
  return { hook_event_name: "SignOut" };
}

/** Renames this machine, or with no name asks its name. */
export function machineEvent(name: string) {
  return { hook_event_name: "Machine", ...(name ? { name } : {}) };
}

/** Turns this machine's shell lines from its window chat pages on or off, or with null reads whether they are on. */
export function shellEvent(on: boolean | null) {
  return { hook_event_name: "Shell", ...(on === null ? {} : { on }) };
}

/**
 * The person's setup steps as devcorner checks them, about `repo`'s project
 * (/dc setup), or with `check` the steps' check run sent as their own word
 * (/dc setup check).
 */
export function setupEvent(repo: string | null, check: boolean) {
  return {
    hook_event_name: "Setup",
    ...(repo ? { repo } : {}),
    ...(check ? { check: true } : {}),
  };
}

/** Names this conversation, or with no name clears its name. */
export function nameEvent(name: string) {
  return { hook_event_name: "Name", name };
}

/** The person's own words to others of theirs (/dc send): a text, or a paste by its id. */
export function sendEvent(
  body: { to: string; text: string } | { to: string; paste: string },
) {
  return { hook_event_name: "Send", ...body };
}

/** The person's ask of one session or conversation of theirs (/dc ask), whose answer wakes this window. */
export function askEvent(read: { to: string; text: string }) {
  return { hook_event_name: "Send", ...read, ask: true };
}

/**
 * /dc mute, /dc quiet, /dc unmute and /dc mutes: a sender turned down, a mute
 * lifted ("all" every one), or what is on. A refusal's words when /dc mute or
 * /dc quiet is given no sender or a word that is neither a time nor "family".
 */
export function muteEvent(
  change: "mute" | "quiet" | "unmute" | "mutes",
  words: string,
): Record<string, unknown> | string {
  let event: Record<string, unknown> = { hook_event_name: "Mute" };
  if (change === "mute" || change === "quiet") {
    const args = muteArgs(words);
    if (typeof args === "string") return args;
    event = { ...event, ...args, from: senderId(args.from), level: change };
  } else if (change === "unmute") {
    event = { ...event, lift: senderId(words) || "all" };
  }
  return event;
}

/** Who started a turn of this conversation. */
export function turnEvent(turnId: string, by: TurnBy) {
  return { hook_event_name: "Turn", turn_id: turnId, ...by };
}

/** What this conversation's hooks were handed and no turn read: `messages`, a prompt's whose turn ended before its model read them, and whatever came of `asks`, whose answer never reached the machine. */
export function unreadEvent(given: { messages: string[]; asks: string[] }) {
  return { hook_event_name: "Unread", ...given };
}

/** One paste whole: the one `id` names, else the newest of this conversation's sessions, else the person's newest. */
export function pasteEvent(id?: string) {
  return { hook_event_name: "Paste", ...(id ? { id } : {}) };
}

/** The person's kept pastes. */
export function pastesEvent() {
  return { hook_event_name: "Pastes" };
}

/** Opens this window as a new window chat, with the conversation so far. */
export function chatOpenEvent(e: {
  title: string;
  launch: string | null;
  bound: ChatBound;
  history: unknown;
  runsOn: unknown;
  commands: unknown;
  where: ChatWhere;
  repo: string | null;
  background: boolean | null;
  /** The id the tool lists its background session by, where that is not its conversation's (Claude Code's). */
  agent?: string | null;
}) {
  return {
    hook_event_name: "ChatOpen",
    title: e.title,
    ...(e.launch !== null ? { launch: e.launch } : {}),
    ...e.bound,
    history: e.history,
    runsOn: e.runsOn,
    commands: e.commands,
    ...e.where,
    repo: e.repo,
    background: e.background,
    ...(e.agent ? { agent: e.agent } : {}),
  };
}

/** Continues an existing window chat in this window, taking it over from another when asked. */
export function chatContinueEvent(e: {
  thread: string;
  takeover: boolean;
  launch: string | null;
  bound: ChatBound;
  runsOn: unknown;
  commands: unknown;
  where: ChatWhere;
  repo: string | null;
  background: boolean | null;
  /** The id the tool lists its background session by, where that is not its conversation's (Claude Code's). */
  agent?: string | null;
}) {
  return {
    hook_event_name: "ChatOpen",
    thread: e.thread,
    takeover: e.takeover,
    ...(e.launch !== null ? { launch: e.launch } : {}),
    ...e.bound,
    runsOn: e.runsOn,
    commands: e.commands,
    ...e.where,
    repo: e.repo,
    background: e.background,
    ...(e.agent ? { agent: e.agent } : {}),
  };
}

/**
 * Takes back the window chat this window mirrored, after a reload, a resume
 * or a new conversation; `windowKept` when the window's own memory named it
 * rather than the conversation's store.
 */
export function chatRejoinEvent(e: {
  thread: string;
  bound: ChatBound;
  windowKept: boolean;
  /** Whether Claude Code restarted and left its last turn where it was cut off (`leftThere`), whose words from the page devcorner sends again. */
  left: boolean;
  runsOn: unknown;
  commands: unknown;
  where: ChatWhere;
  background: boolean | null;
  /** The id the tool lists its background session by, where that is not its conversation's (Claude Code's). */
  agent?: string | null;
}) {
  return {
    hook_event_name: "ChatOpen",
    thread: e.thread,
    rejoin: true,
    ...e.bound,
    // Named by this window's own memory, not this session's store: a chat
    // an older plugin bound with no window key is still this window's.
    ...(e.windowKept ? { windowKept: true } : {}),
    ...(e.left ? { left: true } : {}),
    runsOn: e.runsOn,
    commands: e.commands,
    ...e.where,
    background: e.background,
    ...(e.agent ? { agent: e.agent } : {}),
  };
}

/** The start of this window's conversation, told again where devcorner has it not open: what the SessionStart hook says of it, by its `source`. */
export function startAgainEvent(source: string) {
  return { hook_event_name: "SessionStart", source };
}

/** Turns the window chat this window mirrors off. */
export function chatCloseEvent(thread: string) {
  return { hook_event_name: "ChatClose", thread };
}

/**
 * A session devcorner would have ended, as its chat went elsewhere or
 * refused it, that stays open for what it holds (`kept`), told to that chat:
 * by its id, else by the launch that started the session for it.
 * `background` is whether it is a background session, null when that could
 * not be read, and `agent` the id Claude Code lists such a one by.
 */
export function chatLeftEvent(e: {
  chat: { thread: string } | { launch: number };
  background: boolean | null;
  agent: string | null;
  kept: "typed" | "queued" | "aside" | "terminal";
}) {
  return {
    hook_event_name: "ChatLeft",
    ...e.chat,
    background: e.background,
    agent: e.agent,
    kept: e.kept,
  };
}

/**
 * One post of a window chat's turn: its parts, the page's words it began
 * with or joined and how long each was held, its end, whether a Stop in the
 * window holds the page's words (`holds`), the copy that posts
 * (`generation`), and what the window says of itself (`says`).
 */
export function chatPartsEvent(
  payload: {
    thread: string;
    turn: string | null;
    begin: unknown;
    join: string[];
    held: Record<string, number>;
    parts: unknown;
    post: number;
    end: unknown;
  },
  holds: boolean,
  generation: string,
  says: Record<string, unknown>,
) {
  return {
    hook_event_name: "ChatParts",
    thread: payload.thread,
    turn: payload.turn,
    ...(payload.begin ? { begin: payload.begin } : {}),
    ...(payload.join.length > 0 ? { join: payload.join } : {}),
    ...(Object.keys(payload.held).length > 0 ? { held: payload.held } : {}),
    parts: payload.parts,
    post: payload.post,
    ...(payload.end ? { end: payload.end } : {}),
    // Every post says whether a Stop in the window holds the page's words,
    // so the page can tell its person to type there (`tellHolds`).
    holds,
    // The copy that posts: devcorner refuses one the chat is not bound to.
    generation,
    ...says,
  };
}

/** A file the page sent with a window chat's words, fetched whole by the page-file script. */
export function chatFileEvent(
  thread: string,
  file: string,
  generation: string,
  sessionId: string,
) {
  return {
    hook_event_name: "ChatFile",
    thread,
    file,
    raw: true,
    generation,
    session_id: sessionId,
  };
}

/**
 * A permission ask of a window chat's as it arrives, before the page is told
 * of it: which kind it is, null for one that always asks. devcorner answers
 * whether its person's choices let it through, and whether a rule could be
 * taken back there (`arrivedOf`, ./lasting).
 */
export function chatAskEvent(
  thread: string,
  generation: string,
  kind: string | null,
) {
  return { hook_event_name: "ChatAsk", thread, generation, kind };
}

/**
 * What a window chat's tool says of the rules its person always allowed from
 * the page, each by devcorner's id of it: those it has now, those it was not
 * seen to keep, and those it no longer has; and the others its window holds,
 * which it asks whether they have a row still.
 */
export function chatRulesEvent(
  thread: string,
  generation: string,
  said: { kept: string[]; lost: string[]; gone: string[]; others?: string[] },
) {
  return { hook_event_name: "ChatRules", thread, generation, ...said };
}

/** Restarts the window chat's session, as its page's /restart asks. */
export function chatRestartEvent(thread: string) {
  return { hook_event_name: "ChatRestart", thread };
}

/** Takes a window chat's launch on this machine, asked from devcorner's page. */
export function launchTakeEvent(launch: string) {
  return { hook_event_name: "LaunchTake", launch };
}

/** How a launch or a revive went, and the folder it ran in. */
export function launchDoneEvent(
  launch: string,
  outcome: LaunchSaid,
  folder: string | null,
) {
  return {
    hook_event_name: "LaunchDone",
    launch,
    problem: outcome.problem,
    words: outcome.words,
    bg: outcome.bg,
    folder,
  };
}

/**
 * A checkout's key as its launcher offers it: a digest (FNV-1a, 64 bits) of
 * its real root folder, so devcorner's page names a checkout by it and never
 * sends a path. Not a secret: the launcher alone turns it back into a folder,
 * by reading its own checkouts again and comparing their keys.
 */
export function checkoutKey(root: string): string {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(root)) {
    hash ^= BigInt(byte);
    hash = (hash * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return hash.toString(16).padStart(16, "0");
}

/** A folder as the person reads it: under their home folder, written from `~`. */
export function shownFolder(folder: string, home: string | undefined): string {
  if (!home || home === "/") return folder;
  const base = home.replace(/[\\/]+$/, "");
  return folder === base
    ? "~"
    : folder.startsWith(base + "/") || folder.startsWith(base + "\\")
      ? "~" + folder.slice(base.length)
      : folder;
}

/**
 * A git remote folded to the form devcorner's repos are matched by: its
 * host and path, lower-case, with no scheme, user or `.git`
 * ("github.com/acme/shop").
 */
export function foldRemote(remote: string): string {
  return remote
    .trim()
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "")
    .replace(/^[a-z+]+:\/\//i, "")
    .replace(/^[^@/]+@/, "")
    .replace(/^([^/:]+):/, "$1/")
    .toLowerCase();
}

/** A token of its own for the window's local subagents, for the session the window claimed. */
export function subagentTokenEvent(claim: string) {
  return { hook_event_name: "SubagentToken", claim };
}

/** Begins a local subagent's first round. */
export function childBeginEvent(ask: {
  kind: string | null;
  description: string | null;
  minutes: unknown;
  budget_usd: unknown;
  branch: string | undefined;
}) {
  return {
    hook_event_name: "ChildBegin",
    subagent_type: ask.kind,
    description: ask.description,
    minutes: ask.minutes,
    budget_usd: ask.budget_usd,
    branch: ask.branch,
  };
}

/** Begins another round of a local subagent that ran before. */
export function childResumeEvent(ask: {
  child: string;
  minutes: unknown;
  budget_usd: unknown;
}) {
  return {
    hook_event_name: "ChildResume",
    child: ask.child,
    minutes: ask.minutes,
    budget_usd: ask.budget_usd,
  };
}

/** Ends a local subagent's round: how it ended, why, and how long it ran. */
export function childEndEvent(
  child: string,
  round: unknown,
  outcome: string,
  reason: string | null,
  ms: number,
) {
  return {
    hook_event_name: "ChildEnd",
    child,
    round,
    outcome,
    reason,
    ms,
  };
}
