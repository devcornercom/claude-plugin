export type Status = {
  /** The repo it is of; null for a window in no repo, which devcorner answers with nothing a repo decides. */
  repo: string | null;
  /** What git said where it could not read the folder's repo, by this plugin alone: `repo` is then null, and not known to be none. */
  unread?: string;
  /** Whether devcorner holds anything of the repo; true with no repo, where there is nothing to set up. */
  known: boolean;
  workspace: { slug: string; name: string } | null;
  project: { slug: string; name: string } | null;
  projects: number;
  session: StatusSession | null;
  /**
   * The window chat whose page's words wait for this window's next post, by
   * its id as the person's page shows it: a poll names it, so an
   * idle window opens its held request at once rather than at its next
   * backoff tick. Null when none waits, and absent from an older devcorner.
   */
  waitingChat?: string | null;
  /**
   * That chat's mark (`chat_laptops.words_at`), which tells one waiting mark
   * from the next: the plugin opens its hold at once once for each stamp and
   * falls back to its ordinary backoff for a mark answered again. Null when
   * none waits, and absent from an older devcorner.
   */
  waitingChatAt?: number | null;
  /**
   * The conversation, when it works as no live session (dc-t312): the mail
   * that waits for it, and what of it wakes it. Null with a session, whose
   * counts hold it, and absent from an older devcorner.
   */
  conversation?: StatusConversation | null;
  /**
   * This conversation (dc-t312, part 5), by its id and its name, with a
   * session or none: the row labels its session with the name, and /dc
   * opens with it. Absent from an older devcorner.
   */
  thisConversation?: { id: string; name: string | null } | null;
  /**
   * The machine this window runs on (dc-t589): the name its hook token's
   * grant gives it, at /device, by `connect_plugin` or on the connections
   * page. Null for a token that names none, and absent from an older
   * devcorner.
   */
  machine?: string | null;
  /**
   * This window's label (dc-t589): the conversation's `/dc name`, else the
   * machine and the place the repo is in, "MacBook Air 1 (Web)". The row
   * draws it before the session's short id. Null with neither, and absent
   * from an older devcorner: the row is then as before.
   */
  label?: string | null;
  /**
   * This conversation's chain of relays on the person's word, paused with
   * another conversation after that many wakes (dc-t312) until the person
   * types in either; null when not paused. Absent from an older devcorner.
   */
  paused?: { with: string; wakes: number } | null;
  /**
   * The messages from another of the person's conversations that the loop
   * cap held for this one, from a devcorner before the cap was removed:
   * each message, the conversation it came from, and the wakes between the
   * two that held it. Absent from a newer devcorner, which says what the
   * hour's wakes hold as `StatusSession.overBudget`.
   */
  held?: { message: string; from: string; wakes: number }[];
  /**
   * The newest paste a session of this conversation wrote, still kept
   * (dc-t490), which /dc names to copy; null when none is. Absent from an
   * older devcorner.
   */
  paste?: StatusPaste | null;
  /**
   * What waits on the person in the place the repo is in (its project, else
   * its workspace, else Personal), as that place's inbox lists it
   * (`links.inbox`); an older devcorner counts every place's.
   */
  waiting: number;
  /**
   * What waits on them in their other places (dc-t518): /dc's "(+N
   * elsewhere)". Absent from an older devcorner, which counts it in
   * `waiting`.
   */
  waitingElsewhere?: number;
  /**
   * The repo's work moving now, on every read (dc-t508): /dc's In flight.
   * Absent from an older devcorner, which says it only in `expanded`.
   */
  inFlight?: StatusInFlight;
  next: { id: string; title: string } | null;
  suggestWorkspace: { slug: string } | null;
  /** The person's own workspace of that slug, to add the repo to. */
  joinWorkspace?: { slug: string; name: string } | null;
  /** The board's page. */
  page: string;
  /** The pages the row above the prompt and /dc link to. Absent from an older devcorner. */
  links?: StatusLinks;
  /** The repo's Orchestrator Agent (OA), armed or paused (dc-t213); the field keeps its first name. Absent from an older devcorner. */
  overnight?: StatusOvernight | null;
  /**
   * What this conversation turned down that is on now (/dc mute, /dc quiet),
   * each sender once, the soonest to end first: the row names them, and
   * /dc unmute lifts one. Absent from an older devcorner.
   */
  turnedDown?: StatusMute[];
  /**
   * The repo's picture for /dc and /dc waits (dc-t218), when the plugin
   * asked for it (`expanded: true`); null otherwise. Absent from an older
   * devcorner.
   */
  expanded?: StatusExpanded | null;
  /**
   * What the session the conversation works as is on and did lately
   * (dc-t489), when the plugin asked for it (`now: true`); null otherwise,
   * and with no session. Absent from an older devcorner.
   */
  now?: StatusNow | null;
  /**
   * The person's other live sessions, in every project and store (dc-t491),
   * when the plugin asked for them (`others: true`) or for the picture: those
   * that wait on them first, then the last alive first; `count` of them all,
   * `items` the first few; `windows`, their other plugin windows heard from
   * lately that work as no session (dc-t610), absent from a devcorner before
   * it. Null otherwise, and absent from an older devcorner.
   */
  others?: {
    count: number;
    items: StatusOther[];
    windows?: StatusWindow[];
  } | null;
  /**
   * What devcorner could not read of the registry for this answer (dc-t137),
   * each a sentence: with any, `waiting` counts only what it read. Absent
   * from an older devcorner.
   */
  couldNotRead?: string[];
  /**
   * The branch this Status said git is on (dc-t334), once devcorner took it;
   * null when it said none or devcorner could not take it now, and absent
   * from an older devcorner: either way the next Status says it again.
   */
  branch?: string | null;
  /**
   * What devcorner made of the session this Status stated the window runs
   * as (dc-t588); null when it stated none, and absent from an older
   * devcorner, which reads no claim.
   */
  claim?: StatusClaim | null;
  /**
   * This plugin's version as devcorner took it from this Status;
   * null when it said none, or devcorner could not keep it now, and absent
   * from an older devcorner: either way the next Status says it again.
   */
  plugin?: string | null;
  /**
   * When this window's person asked it to reload its plugin,
   * which it does once idle; null when no ask waits, and absent from an
   * older devcorner.
   */
  reload?: number | null;
  /**
   * The plugin version devcorner ships: a window that runs an
   * older one fetches and reloads it by itself once idle. Absent from an
   * older devcorner.
   */
  shippedPlugin?: string;
  /**
   * What devcorner took of this Status's word on whether its own MCP tools
   * are signed out in this window ("out" or "in"); null when it said none or
   * devcorner could not keep it, and absent from an older devcorner: either
   * way the next Status says it again.
   */
  tools?: "out" | "in" | null;
};

/**
 * What a Status read on a timer answers: the session the
 * conversation works as, with its mail, and the reload ask, never the repo's
 * work. The plugin keeps the last full Status and takes these from a light
 * one; devcorner answers one for a Status that says `light: true` and carries
 * no news of its own (no branch that moved, no claim, no version).
 */
export type StatusLight = {
  light: true;
  repo: string | null;
  /** The session the conversation works as, as a full Status gives it. */
  session: StatusSession | null;
  /** The window chat whose page's words wait, and its mark's stamp, as a full Status names them. */
  waitingChat?: string | null;
  waitingChatAt?: number | null;
  /** The conversation, when it works as no live session (dc-t312). */
  conversation?: StatusConversation | null;
  /** When this window's person asked it to reload its plugin (dc-t588). */
  reload?: number | null;
};

/**
 * devcorner's word on the session a window stated it runs as (dc-t588):
 * `kept` when it works as it already, `repaired` when it does now, `refused`
 * with why.
 */
export type StatusClaim = {
  /** The session stated, as it was sent. */
  session: string;
  outcome: "kept" | "repaired" | "refused";
  /** What the window worked as before a repair; null for none, and otherwise. */
  was: string | null;
  why: string | null;
  /** It can never be taken (finished, a child's or another's, its connection moved on): the plugin forgets it. */
  final: boolean;
};

/** A ticket the picture names, with its page. */
export type StatusItem = { id: string; title: string; page: string | null };

/**
 * A sender this conversation turned down for a while: a session, a run, a
 * conversation or "all"; `family` for the sessions below a session too;
 * quiet (it never wakes, and comes only at a turn's end) or mute (never
 * handed, named in one message once it ends); `until` in ms.
 */
export type StatusMute = {
  from: string;
  family: boolean;
  level: "quiet" | "mute";
  setAt: number;
  until: number;
};

/**
 * A paste of this conversation's sessions (dc-t490), as Status names it: its
 * head, never its text, which the plugin reads only to copy it (the hook
 * route's Paste).
 */
export type StatusPaste = {
  /** Such as me-p14. */
  id: string;
  title: string;
  /** Its text's length, in characters. */
  length: number;
  createdAt: number;
  expiresAt: number;
  /** How many pastes this conversation's sessions wrote are kept, this one among them. */
  count: number;
  /** Its page, whose Copy button is the way to copy where a terminal takes no copy. */
  page: string | null;
};

/** The repo's work moving now: live sessions, runs waiting or picked up, open pull requests of its tickets, and an armed OA; `count` adds them up. */
export type StatusInFlight = {
  count: number;
  sessions: number;
  runs: number;
  pulls: number;
  night: boolean;
};

/**
 * A topic that waits on the person (dc-t492), as Status lists it: a piece of
 * work by devcorner's one rule (a task's things under its initiative, a
 * ticket of none on its own, a session left unfinished or a run on no ticket
 * each its own, the setup one), with what it asks and its newest things.
 */
export type StatusWait = {
  /** A Work's or a ticket's id, a session's, a run's, or "setup". */
  id: string;
  /** Its title, else its newest line's words. */
  title: string;
  /** What it asks, in devcorner's words: "Decide 4 · Yours 1". */
  asks: string;
  /** How many things it asks. */
  count: number;
  /** When its newest ask began to wait (ms): the order, the newest first. */
  at: number;
  /** Its repo; null for none and for the setup. */
  repo: string | null;
  /** Its page, the inbox for the setup. */
  page: string | null;
  /** Its newest things, the newest first: each its id, its words ("Landed?", "Yours") and its page. */
  items: StatusItem[];
};

/** The repo's picture: what waits, the work in flight, the cloud sessions, Next's first three and the code. */
export type StatusExpanded = {
  /** The newest topic that waits, the repo's own first: /dc's first line from a devcorner that lists no waits. */
  firstWaiting: StatusItem | null;
  /**
   * What waits on the person by work stream (dc-t492), in any repo, the
   * newest first, the first few; `Status.waiting` counts them all. Absent
   * from an older devcorner.
   */
  waits?: StatusWait[];
  /**
   * How many things wait on the person over every stream, listed or not
   * (dc-t492): /dc counts those in the streams it does not name. Absent from an older devcorner.
   */
  waitingThings?: number;
  /** The work in flight, as `Status.inFlight` says it; the only place an older devcorner says it. */
  inFlight: StatusInFlight;
  /** The live cloud sessions (dc-t214): its routine, and how full ("3 of 5 runs"). */
  cloud: {
    id: string;
    page: string | null;
    routine: string;
    held: string;
    workers: number;
  }[];
  next: StatusItem[];
  /** "main at a1b2c3d · deployed 9f8e7d6 3 h ago · 2 commits on main not deployed yet" (dc-t215). */
  code: string | null;
};

/** One of the person's other live sessions, as devcorner names it (dc-t491). */
export type StatusOther = {
  /** Such as acme-s4. */
  id: string;
  /** Its title, the short name devcorner lists it by (dc-t627); absent from a devcorner before it. */
  title?: string;
  /** Its page; null where none opens. */
  page: string | null;
  /** The conversation it works in, such as me-h3, and that conversation's name; null in none (dc-t610). */
  conversation: string | null;
  name: string | null;
  /** Where it runs, in a few words: "cloud · Routine Ivo (Max)", else its conversation's name, then "this machine" when it runs on this one, as "reviewer · this machine"; null when devcorner holds none of these (dc-t627); absent from a devcorner before it. */
  where?: string | null;
  repo: string | null;
  /** The ticket it works on, with its page; null on none. */
  ticket: { id: string; title: string; page: string | null } | null;
  /** How it stands, in devcorner's words: "waits on you", "idle 2 h", "working". */
  state: string;
  /** Whether your /dc send wakes it now (dc-t610); absent from a devcorner before it. */
  wakes?: boolean;
  /** That in devcorner's words: "wakes", or "no wake: an MCP connection's, read at its next devcorner call" (dc-t610); absent before it. */
  reach?: string;
  /** The devcorner plugin its window runs, in devcorner's words: "plugin 0.75.0, behind 0.77.0"; null for no plugin window, and absent from an older devcorner. */
  plugin?: string | null;
};

/** One of the person's other plugin windows heard from lately that works as no session, as devcorner names it (dc-t610). */
export type StatusWindow = {
  /** The conversation, such as me-h3. */
  id: string;
  /** Its page; null where none opens. */
  page: string | null;
  name: string | null;
  /** Where it runs, in a few words: its name, then "this machine" when it runs on this one, as "reviewer · this machine"; null for neither; absent from a devcorner before it. */
  where?: string | null;
  repo: string | null;
  /** When it was last heard from, in devcorner's words: "last heard 2 min ago". */
  state: string;
  /** Whether your /dc send wakes it now. */
  wakes: boolean;
  /** That in devcorner's words: "wakes". */
  reach: string;
  /** The devcorner plugin it runs, in devcorner's words; null for none, and absent from an older devcorner. */
  plugin?: string | null;
};

/**
 * What the conversation's session is on and did lately (dc-t489), in
 * devcorner's words (`sessionNow`, the rule `show(<session>:now)` writes
 * too), each item with its page.
 */
export type StatusNow = {
  id: string;
  /** The session's page. */
  page: string | null;
  /** "live 3 h", "live 3 h, waiting on a person". */
  state: string;
  /** The ticket it is on; null on none. */
  ticket: StatusItem | null;
  /** Its latest note, which wins over its goal; its goal while it noted nothing. `when`: "12 min ago". */
  doing: { text: string; from: "note" | "goal"; when: string };
  /** Its last moves before that note, newest first: "commit 1a2b3c4: Fix the row". */
  lately: { when: string; text: string }[];
  /** The questions it asked that are open: how many, and the first few, each by its header or its text. */
  asked: { count: number; items: StatusItem[] };
  /** Its runs out: how many, and the first few, each its ticket and goal, and its state. */
  runs: { count: number; items: (StatusItem & { state: string })[] };
};

/** The repo's OA: its id, how it stands, what it did, and its page. */
export type StatusOvernight = {
  id: string;
  /** "Working (lands)". */
  state: string;
  /** "3 acts, 1 wait on you". */
  counts: string;
  /** "waits for room until 01:00 18 Oct (UTC)" while a run of its waits for room on its accounts; null otherwise, and absent from an older devcorner. */
  room?: string | null;
  /** Its tasks in one short piece (dc-t248): "2/7 landed". Absent from an older devcorner. */
  tasks?: string;
  /** Its questions that wait on the person. Absent from an older devcorner. */
  waits?: number;
  /** What of it waits on its coordinator that no live session hears (dc-t536): "nobody hears its local e2e run dc-r3"; null when every one is heard, and absent from an older devcorner. */
  unheard?: string | null;
  page: string | null;
};

/**
 * The pages the row links to, each an absolute address on the devcorner that
 * answered, so the plugin builds none. A page that is not there is null, and
 * its part of the row stays plain text.
 */
export type StatusLinks = {
  /** The workspace's place, or Personal's when the repo is in no workspace. */
  place: string;
  /** The project's place, when the repo is in exactly one. */
  project: string | null;
  /** The page of the session the conversation works as. */
  session: string | null;
  /** The page of that session's ticket. */
  ticket: string | null;
  /** What waits on the person: the row's "waiting N", and /dc's "Active actions". */
  inbox: string;
  /** /dc's "In flight": the Work tab of the project's place, else the workspace's or Personal's. The row's "devcorner" and /dc's "Project home" are `project`, else `place`. Absent from an older devcorner. */
  work?: string;
};

/**
 * One message that wakes the session (devcorner's `StatusWake`): who it is
 * from and what it is, in ids, a branch and a login, never anyone's text.
 */
export type StatusWake = {
  /** The message, such as acme-m42 or me-m42. */
  id: string;
  /** Its own person's word, another member's, devcorner's GitHub App's notice, a run it asked for or an OA it gave sent or one dispatched to it, another of its person's sessions on their word ("relay", dc-t312, `item` the conversation it was sent from), another of its person's sessions replying to what woke it or answering their ask ("reply", dc-t585, dc-t611, `item` the conversation it was sent from), another of its person's sessions on its own, not on their word ("agent", `item` the conversation it was sent from), or an OA it gave with news it must act on ("oa": asking its person, dc-t576, `item` the question; its mind's stop, its end or a checkpoint, dc-t536, `item` the OA). */
  from:
    | "person"
    | "member"
    | "github"
    | "run"
    | "relay"
    | "reply"
    | "agent"
    | "chat"
    | "oa"
    | (string & {});
  /** "message", "answer", "comment", a question's event, "github-comment", "conflict", what a run ended as, "held" for an OA's run that waits for room, "dispatch" for a run dispatched to it, from an OA "asked", "mind-stopped", "ended" or "checkpoint", or from a reply "message", or "answer" for an answer to its person's ask (dc-t611). */
  what: string;
  /** A run (dc-r3), a question, a ticket, or a pull request (owner/name#3); null when about none. */
  item: string | null;
  /** A conflict's base branch, or a GitHub comment's author by login; null otherwise. */
  detail: string | null;
  /** When it was sent (ms). Absent from an older devcorner. */
  at?: number;
  /** A relay's or a reply's place in its chain of wakes (dc-t312, dc-t585); 0 for any other. Absent from an older devcorner. */
  hops?: number;
};

/**
 * A conversation that works as no session (dc-t312), as `Status` gives it:
 * its person's word to it wakes it as a session's wake does, and its next
 * prompt's hook hands it all its mail.
 */
export type StatusConversation = {
  /** Such as me-h3. */
  id: string;
  /** Its person's messages to it, not yet handed over. */
  wakeMessages?: number;
  /** The newest of them: the conversation wakes once for each. */
  wakeMessageId?: string | null;
  /** What the newest of them are, oldest first. */
  wakes?: StatusWake[];
  /** How many messages its next prompt's hook would hand it. */
  pending?: number;
  /** The messages held past the hour's wakes for it: how many, and the newest. Absent from an older devcorner. */
  overBudget?: { count: number; newest: string | null };
};

/** The live session the conversation works as. */
export type StatusSession = {
  id: string;
  ticket: string | null;
  /** Its question waits on its person. These three are absent from an older devcorner. */
  waitingOnPerson?: boolean;
  /** Messages that wake it, such as its person's answer, not yet handed over. */
  wakeMessages?: number;
  /** The newest of them, such as me-m42: the conversation wakes once for each. */
  wakeMessageId?: string | null;
  /**
   * What the newest of them are, oldest first (dc-t204), so a wake names what
   * came. Absent from an older devcorner.
   */
  wakes?: StatusWake[];
  /**
   * How many messages a prompt's hook would hand it now, of any kind (dc-t173).
   * The module writes it to the marker the hooks read. Absent from an older
   * devcorner.
   */
  pending?: number;
  /**
   * The messages held past the hour's wakes for it and its conversation,
   * which wake nothing until its person types: how many, and the newest.
   * Absent from an older devcorner.
   */
  overBudget?: { count: number; newest: string | null };
};

declare module "claude-code" {
  interface PluginState {
    devcorner: {
      /** The last good answer from devcorner; never holds the token. */
      status: Status | null;
      /** Repos whose nudge the person dismissed (mirrors $.store). */
      dismissed: string[];
      /** The turn running in the main conversation, or null while it is idle. */
      turn: string | null;
      /** The message the last wake's turn began for, or Claude Code refused a wake for: no other turn begins for it unless devcorner has it back. */
      woke: string | null;
      /**
       * The newest message woken for in each store (dc-t312), one id a store
       * (me-m9 the person's own, acme-m9 a workspace's), sent with the
       * held request so each store it holds on reads its own cursor.
       */
      cursors: string[];
      /**
       * Until when (ms) devcorner, updating after a deploy, asked to be left
       * alone, which the row says; null when it answered as usual.
       */
      updating: number | null;
      /**
       * Where signing this machine in stands (dc-t224), which the row draws
       * in place of devcorner's line: signed out, asking for a code, or the
       * code to enter. Null while the machine has a token. Never the token,
       * and never the secret a sign-in polls with.
       */
      signIn: SignIn | null;
      /**
       * The window chat this window mirrors, which the row names, and whether
       * its last post or held request reached devcorner; null while
       * mirroring is off.
       */
      laptop: LaptopLine | null;
      /**
       * The copy of the plugin loaded last in this window (its
       * `GENERATION`): a copy that finds another named here was replaced by
       * a reload, and stops its timers.
       */
      generation: string | null;
      /**
       * This window's own key, made once by the first copy that needs it and
       * kept across reloads, by which a chat it mirrored is rejoined under a
       * new conversation: that one begins with none, and the copy puts it
       * back (`windowKeyOf`).
       */
      windowKey: string | null;
      /**
       * When this window came to its conversation, by devcorner's clock (ms),
       * which a reload keeps (`keepOpenedAt`): of two windows on one, the
       * later has the chat.
       */
      openedAt: number | null;
      /** The same by this machine's clock, which devcorner is told until it answered with its own (`cameTo`). */
      cameAt: number | null;
      /**
       * The turn under way of the chat this window mirrors (`keepTurn`): what
       * a copy a reload loads as the turn begins goes on with. Null while none
       * runs.
       */
      turnShown: ShownTurn | null;
      /**
       * The chat this window's own memory named for a rejoin that has not
       * settled yet (devcorner down around a reload or a /clear), which a
       * turn that begins first and the
       * next copy's or conversation's start rejoins; null once a rejoin
       * took it or was refused with a code, and once another chat opened.
       */
      rejoining: string | null;
      /**
       * The conversation this window goes to, from its SessionStart hook until
       * it began, with the chat that goes along: what a copy a reload loads
       * meanwhile takes over (`leaveArrival`). Null at any other time.
       */
      arrival: { conversation: string; along: string | null } | null;
      /**
       * What the window still owes its chats' pages (`keepOwed`): what a copy
       * a reload loads takes over, and what the next conversation is handed.
       * Null until a copy that keeps it began here.
       */
      owed: Owed | null;
      /**
       * The tool a subagent asks to use while its ask waits for devcorner's
       * page because nobody can see this window, which the row says in place
       * of devcorner's line; null while no ask waits so.
       */
      unseenAsk: string | null;
      /**
       * How many times the prompt was emptied by no edit since something was
       * last submitted there (`submittedHere`), the last at `at` (ms): while
       * it is not 0, words may be put aside there (`RestartAnswer.draft`).
       * `older` counts those before it that nothing accounted for, each
       * perhaps of words or a shell line not heard of yet. `during`: the
       * session was busy already at the last.
       */
      setAside: { times: number; older: number; at: number; during: boolean };
      /**
       * The words sent at the prompt while a turn ran that still wait for it,
       * oldest first, each with whether Claude Code's row of its queue said
       * it took them (`sentRow`).
       */
      sentHere: { text: string; kept: boolean }[];
      /**
       * The prompts whose turn's beginning is still to be heard, by turn
       * (`keepPrompts`), which the copy a reload loads goes on with.
       */
      promptsKept: PromptGroup[];
      /** How this session is being left, for the copy a reload loads next; null when it is not. */
      leaving: Leaving | null;
    };
  }
}

/** A prompt as its row of the conversation says it. */
export interface PromptRow {
  text: string;
  /** Where the engine says it came from. */
  origin: {
    kind: string;
    name?: string;
    asUser?: true;
    server?: string;
  } | null;
  /** The slash command a command's row names, as `/name`; null for any other. */
  command: { name: string; args: string } | null;
  /** None is said by a row. */
  images: never[];
  /** Whether the person never saw it typed. */
  meta: boolean;
  /** Whether an image or a file came with it. */
  attached: boolean;
  /** When the prompt submitted last before the row came was: any later one is not this. */
  after: number;
  /** Whether its words were taken back as they were sent. */
  back: boolean;
}

/** Words typed in the window while a turn ran, which that turn was handed after a step's results. */
export interface JoinedRow extends PromptRow {
  /** Their row's id in the conversation. */
  key: string;
}

/** The prompts one turn of the main loop begins with, in order, and what was typed into it since. */
export interface PromptGroup {
  /** The turn, once it made a step. */
  turn: string | null;
  /** Whether the turn was stopped before any step, so no later row is its own. */
  cut: boolean;
  rows: PromptRow[];
  /** What joined it and its page was not told yet, oldest first; absent for none. */
  joined?: JoinedRow[];
}

/**
 * A session being left: its chat went elsewhere, or refused it, and it is to
 * end, or to be said to stay open.
 */
export interface Leaving {
  /** The copy of the plugin (`generation`) that acts on it. */
  by: string;
  /** Why it is left, as its transcript says it. */
  why: string;
  /** The chat it had, or the launch that started it for one. */
  chat: { thread: string } | { launch: number };
  /** Whether what waits in it is being taken back: until then every turn that begins asks no model. */
  taking: boolean;
  /** Whether it was said to stay open, or could not be ended. */
  said: boolean;
  /** What was taken back and is not at the prompt yet, oldest first, and whether an image or a file came with any. */
  words: string[];
  media: boolean;
  /** How many of the last of `words` were sent since it is left: what was sent before goes ahead of them. */
  since: number;
  /** How many times something was taken. */
  times: number;
  /** Whether a subagent ran in the background in the copy before `by`, which alone knew of it. */
  subagent: boolean;
}

/** What a window still owes its chats' pages, kept for the next copy of the plugin and the next conversation. */
export interface Owed {
  /** The copy of the plugin that acts on it (its `GENERATION`), the window's newest: no other changes it. */
  by: string;
  /** The page's words typed in whose turn has not begun; null for none. */
  typed: TypedPageWords | null;
  /** The posts not gone yet of each chat, in order. */
  posts: {
    thread: string;
    /** The conversation, and the copy of the plugin, devcorner has the chat bound to. */
    conversation: string | null;
    generation: string;
    /** `MirrorPayload`s, as hooks/register.tsx sends them. */
    unsent: unknown[];
  }[];
}

/** A turn of the window under way in its chat, kept for the next copy of the plugin. */
export interface ShownTurn {
  /** The copy of the plugin that keeps it (its `GENERATION`). */
  by: string;
  thread: string;
  /** The conversation, and the copy of the plugin, devcorner had the chat bound to. */
  conversation: string | null;
  generation: string;
  /** The window's turn, and the part of it under way: its key and its place. */
  turn: string;
  key: string;
  part: number;
  /** The number of its last parts posted. */
  posted: number;
  /** What the part began with, as hooks/register.tsx posts it. */
  begin: unknown;
}

/** The page's words the plugin typed in, until the turn they begin. */
export interface TypedPageWords {
  keys: string[];
  /** The chat whose page they were said on: a conversation with another is never asked them (`forAnotherChat`). */
  thread: string | null;
  text: string;
  /** The words as submitted, the prompt its turn begins with; "" for a command until its prompt is handed over. */
  prompt: string;
  /** The page's command, by the name the window lists it by, once its prompt is handed over (`runInWindow`); null before that and for words typed in. */
  command: string | null;
  /** When the words were typed in (`WAKE_SETTLE_MS` bounds their hold). */
  since: number;
}

/** The window chat a window mirrors, as the row says it. */
export interface LaptopLine {
  /** The chat, as its person is shown it (me-k3). */
  thread: string;
  /** Its page on devcorner, which the row links; null when devcorner gave none. */
  url: string | null;
  /** Whether the window's last post or held request failed: it tries again, and says reconnecting until one goes. */
  reconnecting: boolean;
}

/** Where signing this machine in stands (dc-t224). */
export type SignIn =
  | {
      step: "out";
      why?: "denied" | "expired" | "revoked" | "failed";
      /** What went wrong, for a failure. */
      detail?: string;
    }
  | { step: "asking" }
  | {
      step: "code";
      /** "KQ4F-9XZT". */
      code: string;
      /** The page to open. */
      page: string;
      /** The same with the code filled in, which the row links. */
      link: string;
      expiresAt: number;
    };
