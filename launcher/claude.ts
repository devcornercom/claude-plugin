// What starts and brings back a Claude Code background session for a
// window chat, as commands and the reading of their answers, run by the
// devcorner service (./claude-start.ts) in a chat's worktree; the Claude
// Code plugin (plugins/claude-code/hooks/register.tsx) reads `claude agents`
// with it too, and says what a restart would lose of its session
// (`RESTART_ASK`). Pure, with no import, so the plugin's module can take it in
// and the repo's typecheck reads it without the plugin's own types.

/** A model the devcorner service can start a Claude Code chat on, as its offer names it. */
interface OfferModel {
  id: string;
  label: string;
  provider: string | null;
}

/**
 * The models a launcher offers for Claude Code: Claude Code takes each family
 * by its alias, whatever its version, and runs that family's newest it serves.
 */
export const CLAUDE_MODELS: readonly OfferModel[] = [
  { id: "opus", label: "Opus", provider: "Anthropic" },
  { id: "sonnet", label: "Sonnet", provider: "Anthropic" },
  { id: "haiku", label: "Haiku", provider: "Anthropic" },
];

/** The variables a window gives a child it starts that would make the child think it runs inside that window. */
const NESTED_VARIABLES = ["CLAUDECODE", "CLAUDE_CODE_SESSION_ID"];

/** A word devcorner's answer gives, trimmed; null for none. */
export const wordOf = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

/** Whether a `version` is `least` or later (Claude Code's, or a plugin's); a version that is not one is not. */
export function atLeast(version: unknown, least: string): boolean {
  if (typeof version !== "string") return false;
  const have = version.split(".").map(Number);
  const want = least.split(".").map(Number);
  for (let i = 0; i < want.length; i++) {
    const [h, w] = [have[i] ?? 0, want[i]!];
    if (h !== w) return h > w;
  }
  return true;
}

/** The efforts `claude --effort` takes. */
const RUN_EFFORTS = new Set(["low", "medium", "high", "xhigh", "max"]);

/** A model `claude --model` takes as one word: an alias or an id, a variant (`[1m]`) included, never a flag. */
const RUN_MODEL = /^[A-Za-z0-9][A-Za-z0-9._:@/[\]-]{0,119}$/;

/** A Claude Code session id whole, as `claude --resume` takes it. */
const SESSION_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A Claude Code session id as devcorner names one to revive: hex digits alone, never a word `claude respawn` would read as a flag. */
export const SESSION_ID = /^[0-9a-f]{6,40}$/i;

/**
 * `--model` and `--effort` for the model and effort devcorner gave, each
 * left out when it gave none or one `claude` would not take as one word.
 */
function runFlags(runsOn: {
  model: string | null;
  effort: string | null;
}): string[] {
  return [
    ...(runsOn.model !== null && RUN_MODEL.test(runsOn.model)
      ? ["--model", runsOn.model]
      : []),
    ...(runsOn.effort !== null && RUN_EFFORTS.has(runsOn.effort)
      ? ["--effort", runsOn.effort]
      : []),
  ];
}

/**
 * The command that starts a background session: run with no shell, the
 * window's own session variables cleared. It names the model and effort
 * devcorner gave a chat's launch (`runFlags`; none for the launcher), so
 * the options Claude Code saves for the session carry both and a later
 * `claude respawn` brings it back on them; and, from the devcorner service,
 * the settings file that gives the session its devcorner connection
 * (`settings`), which Claude Code saves with them and reads again on each
 * respawn. With `resume`, the session goes on with that conversation: under
 * the conversation's own id where no background session has it, else as a
 * copy under a new one, since a flag is passed (`reviveArgv`).
 */
export function launchArgv(
  name: string,
  prompt: string,
  runsOn: { model: string | null; effort: string | null } = {
    model: null,
    effort: null,
  },
  settings: string | null = null,
  resume: string | null = null,
): string[] {
  return [
    "env",
    ...NESTED_VARIABLES.flatMap((one) => ["-u", one]),
    "claude",
    "--bg",
    "-n",
    name,
    ...runFlags(runsOn),
    ...(settings === null ? [] : ["--settings", settings]),
    ...(resume === null ? [] : ["--resume", resume]),
    prompt,
  ];
}

/**
 * The command that revives a window chat's parked background session as
 * itself: `claude respawn <id>`, which restarts it under the same id, in its
 * saved folder with its saved options (its name among them), so it rejoins
 * its chat with its whole context. Never `claude --bg --resume <id>` with a
 * flag, which starts a copy under a new id. Run with no shell, the window's
 * own session variables cleared.
 */
export function respawnArgv(id: string): string[] {
  return [
    "env",
    ...NESTED_VARIABLES.flatMap((one) => ["-u", one]),
    "claude",
    "respawn",
    id,
  ];
}

/** What a launcher says `claude --bg` came to: started (with the id it printed), or why not, in its own words. */
export interface LaunchOutcome {
  problem: "untrusted" | "failed" | null;
  words: string | null;
  bg: string | null;
}

/** What a command a launcher ran answered: its exit code and its output. */
export interface Ran {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/**
 * Reads `claude --bg`'s answer: exit 0 with "backgrounded · <id> · <name>"
 * started one; "Workspace not trusted" is a folder Claude Code never
 * trusted, fixed by opening `claude` there once; anything else failed, said
 * in its own words.
 */
export function launchOutcome(ran: Ran): LaunchOutcome {
  const said = `${ran.stdout}\n${ran.stderr}`.trim();
  if (ran.exitCode === 0) {
    const bg = /backgrounded\s*·\s*([0-9a-f]{6,40})/i.exec(said)?.[1] ?? null;
    return { problem: null, words: null, bg };
  }
  return {
    problem: /workspace not trusted/i.test(said) ? "untrusted" : "failed",
    words:
      said === "" ? `claude --bg exited ${ran.exitCode}` : said.slice(0, 400),
    bg: null,
  };
}

/** Reads `claude respawn`'s answer: exit 0 restarted the session `id`; anything else failed, said in its own words. */
export function respawnOutcome(ran: Ran, id: string): LaunchOutcome {
  if (ran.exitCode === 0) return { problem: null, words: null, bg: id };
  const said = `${ran.stdout}\n${ran.stderr}`.trim();
  return {
    problem: "failed",
    words:
      said === ""
        ? `claude respawn exited ${ran.exitCode}`
        : said.slice(0, 400),
    bg: null,
  };
}

/**
 * Reads how `claude --bg --resume <id>` went: exit 0 brought back the
 * session `id` (the one whose id begins with what it printed, or itself
 * when it printed none); a copy under another id was started instead, said
 * as failed with how to stop it; anything else failed, in its own words.
 */
export function resumeOutcome(ran: Ran, id: string): LaunchOutcome {
  const started = launchOutcome(ran);
  if (started.problem !== null) return started;
  const short = id.slice(0, 8).toLowerCase();
  const printed = started.bg?.toLowerCase() ?? short;
  if (id.toLowerCase().startsWith(printed) || printed.startsWith(short))
    return { problem: null, words: null, bg: short };
  return {
    problem: "failed",
    words: `Claude Code started a copy of the session (${printed}) rather than the session itself. claude stop ${printed} stops the copy.`,
    bg: null,
  };
}

/**
 * A revive as devcorner's `LaunchTake` answered it: the session's short id
 * (`respawn`) and its id whole (`session`), the model and effort its chat
 * last ran on (which a window of its own comes back on, and which a
 * background session's saved options are held to, `savedOptionsSay`),
 * whether its window ran in a terminal of its own (`own`), which comes back
 * as a background session, the folder it ran in, and whether its own window
 * asked it (`restart`).
 */
export interface Revival {
  respawn: string;
  session: string | null;
  model: string | null;
  effort: string | null;
  /** The family alias that names `model` now, as devcorner says it (`opus`); null for none. */
  alias: string | null;
  own: boolean;
  folder: string | null;
  restart: boolean;
}

/** The revive a `LaunchTake` answered; null for a launch that is no revive. */
export function revivalOf(body: Record<string, unknown>): Revival | null {
  const respawn = wordOf(body.respawn);
  if (respawn === null) return null;
  return {
    respawn,
    session: wordOf(body.session),
    model: wordOf(body.model),
    effort: wordOf(body.effort),
    alias: wordOf(body.alias),
    own: body.own === true,
    folder: wordOf(body.folder),
    restart: body.restart === true,
  };
}

/**
 * How a revive brings its chat back where no session of the machine is on
 * its conversation (`sessionOn`), as devcorner's `LaunchTake` says it
 * (`LaunchTaken.apart`): that conversation, in a session of its own under
 * `name`, whose first prompt joins the chat. Null from a devcorner too old to
 * say it, for a chat whose window ran in a terminal of its own, and for one
 * that names no conversation `claude --resume` takes.
 */
export function apartOf(
  body: Record<string, unknown>,
): { conversation: string; name: string; prompt: string } | null {
  const said = (body.apart ?? null) as Record<string, unknown> | null;
  const conversation = wordOf(said?.conversation);
  const name = wordOf(said?.name);
  const prompt = wordOf(said?.prompt);
  return conversation !== null &&
    SESSION_UUID.test(conversation) &&
    name !== null &&
    prompt !== null
    ? { conversation, name, prompt }
    : null;
}

/** How a chat's conversation brought back in a session of its own went (`apartOf`), with the words its page says once it did. */
export function begunOutcome(ran: Ran): LaunchOutcome {
  const started = launchOutcome(ran);
  return started.problem === null
    ? {
        ...started,
        words:
          "This chat goes on in a session of its own now: no session on this laptop had its conversation open any more.",
      }
    : started;
}

/**
 * The command that brings a revive's session back as itself. A background
 * session comes back only on its own saved options, by `claude respawn
 * <short id>` with no flag: Claude Code 2.1.332 keeps those options, and
 * `claude --bg --resume <id>` with any flag starts a copy under a new id
 * ("keeps its own saved options, so the flags you passed started a copy").
 * A chat whose window ran in a terminal of its own has no saved options and
 * no `claude respawn`: it comes back by `claude --bg --resume <id>` with the
 * model and effort its chat last ran on (`runFlags`), a copy said as one
 * (`resumeOutcome`); null when it names no session id whole. Run with no
 * shell, the window's own session variables cleared.
 */
export function reviveArgv(revival: Revival): string[] | null {
  if (!revival.own) return respawnArgv(revival.respawn);
  if (revival.session === null || !SESSION_UUID.test(revival.session))
    return null;
  return [
    "env",
    ...NESTED_VARIABLES.flatMap((one) => ["-u", one]),
    "claude",
    "--bg",
    "--resume",
    revival.session,
    ...runFlags(revival),
  ];
}

/** How a revive went: as a launch's (`LaunchOutcome`), or `running` for a session left as it is because it still runs. */
export type Revived = Omit<LaunchOutcome, "problem"> & {
  problem: LaunchOutcome["problem"] | "running";
};

/** What the launcher read of a revive's session: whether it runs (`listedLife`, its process judged). */
export type Life = "parked" | "runs" | "unknown";

/**
 * Why a revive's session is left as it is, by what the launcher read of it
 * (`life`; null for an id that is no session's), `found` as `claude agents`
 * lists it: one that runs is said as `running` with the id that opens it,
 * whether it is in a turn, at its prompt or in a terminal window, and one
 * whose state could not be read as `failed`. `draft` says what a restart would
 * lose at its prompt. Null when it is to be brought back.
 */
export function revivalLeft(
  revival: Revival,
  life: Life | null,
  found?: ListedAgent,
  draft: string | null = null,
): Revived | null {
  const id = revival.respawn;
  const window =
    found === undefined ? revival.own : found.kind === "interactive";
  if (life === null)
    return {
      problem: "failed",
      words: `${id} is no Claude Code session id: nothing was restarted.`,
      bg: null,
    };
  if (life === "runs") {
    const idle = found !== undefined && idleNow(found);
    return {
      problem: "running",
      words: revival.restart
        ? idle
          ? `Background session ${id} was not restarted: no turn has run in this conversation there yet, so it would come back on the one before. Send /restart again after its next turn.`
          : `Background session ${id} is in a turn now, so it was not restarted: send /restart again once it is quiet.`
        : window
          ? `Session ${id} still runs on this machine, in its own terminal window, so it was left as it is: switch to that window.`
          : idle
            ? `This conversation is open in background session ${id} on this machine${draft === null ? "" : `, and a restart would lose ${draft}`}, so that session was left as it is and what you say here waits. Go on in it, or end it with claude stop ${id}: this chat then comes back for what waits here, or when you open it.`
            : `Background session ${id} still runs on this machine, in a turn (a long command, or a question waiting for you), so it was not restarted: claude attach ${id} opens it.`,
      bg: window ? null : id,
    };
  }
  if (life === "unknown")
    return {
      problem: "failed",
      words: `claude agents could not say whether ${window ? "session" : "background session"} ${id} still runs on this machine, so it was not restarted. claude agents shows it.`,
      bg: null,
    };
  return null;
}

/**
 * The command that brings a revive's session back: `claude respawn` for a
 * restart its own window asked, else `reviveArgv`; the revive's failure
 * when it names no session `claude --resume` takes.
 */
export function revivalArgv(revival: Revival): string[] | Revived {
  const argv = revival.restart
    ? respawnArgv(revival.respawn)
    : reviveArgv(revival);
  return (
    argv ?? {
      problem: "failed",
      words: `devcorner named no whole session id for ${revival.respawn}, which claude --resume needs: nothing was restarted.`,
      bg: null,
    }
  );
}

/**
 * How a revive's command (`argv`, `revivalArgv`) went: a resume read by
 * `resumeOutcome`, a respawn by `respawnOutcome`, with words when the
 * session's saved options (`saved`, read before it ran) name another model
 * or effort than its chat last ran on (`savedOptionsSay`).
 */
export function revivedOutcome(
  revival: Revival,
  argv: readonly string[],
  ran: Ran,
  saved: { model: string | null; effort: string | null } | null,
): Revived {
  if (argv.includes("--resume"))
    return resumeOutcome(ran, revival.session ?? revival.respawn);
  const respawned = respawnOutcome(ran, revival.respawn);
  return respawned.problem === null
    ? { ...respawned, words: savedOptionsSay(revival, saved) }
    : respawned;
}

/**
 * The words of a background session's saved options (`respawnFlags` in
 * Claude Code's `jobs/<short id>/state.json`, a list of words or one line),
 * the ones `claude respawn` restarts it with; null when the state cannot be
 * read as such.
 */
export function savedFlags(state: string): string[] | null {
  let read: unknown;
  try {
    read = JSON.parse(state);
  } catch {
    return null;
  }
  const flags = (read as { respawnFlags?: unknown } | null)?.respawnFlags;
  return Array.isArray(flags)
    ? flags.filter((one): one is string => typeof one === "string")
    : typeof flags === "string"
      ? flags.split(/\s+/).filter((one) => one !== "")
      : null;
}

/** The value of flag `--<name>` among `words` (`--name value` or `--name=value`); null when it is not there. */
export function flagOf(words: readonly string[], name: string): string | null {
  for (const [i, word] of words.entries()) {
    if (word === `--${name}`) return words[i + 1] ?? null;
    if (word.startsWith(`--${name}=`)) return word.slice(name.length + 3);
  }
  return null;
}

/**
 * The model and effort a background session's saved options name
 * (`savedFlags`), each null when they name none; null when the state cannot
 * be read as such.
 */
export function savedRunsOn(
  state: string,
): { model: string | null; effort: string | null } | null {
  const words = savedFlags(state);
  if (words === null) return null;
  return { model: flagOf(words, "model"), effort: flagOf(words, "effort") };
}

/**
 * Whether a background session's saved model (`saved`, as `--model` was
 * given: an alias such as `opus` or an id) is the model its chat last ran on
 * (`chat`, the id the window said, such as `claude-opus-5-5`): the same id,
 * or the family alias devcorner says names that id now (`alias`, `opus` for
 * `claude-opus-5-5`; null when none does, as for an older model of a family,
 * which `claude respawn` on the alias would not bring back).
 */
export function sameModel(
  saved: string,
  chat: string,
  alias: string | null,
): boolean {
  const word = (model: string) => model.trim().toLowerCase();
  return (
    word(saved) === word(chat) ||
    (alias !== null && word(saved) === word(alias))
  );
}

/**
 * What a background session brought back by `claude respawn` came back on,
 * said plainly when its saved options (`saved`, `savedRunsOn`) name another
 * model or effort than its chat last ran on: its model by another id than
 * the chat's and not by the alias that names it now (`sameModel`), or no
 * effort or another while the chat named one. Null when they agree, when
 * devcorner knows neither, or when the options could not be read.
 */
export function savedOptionsSay(
  revival: Revival,
  saved: { model: string | null; effort: string | null } | null,
): string | null {
  if (saved === null) return null;
  const model =
    revival.model !== null &&
    (saved.model === null ||
      !sameModel(saved.model, revival.model, revival.alias));
  const effort = revival.effort !== null && saved.effort !== revival.effort;
  if (!model && !effort) return null;
  const was = [
    saved.model ?? "Claude Code's default model",
    saved.effort === null
      ? "Claude Code's default effort"
      : `${saved.effort} effort`,
  ].join(", ");
  const chat = [
    revival.model,
    revival.effort === null ? null : `${revival.effort} effort`,
  ]
    .filter((one) => one !== null)
    .join(", ");
  return `It came back on the options it was started with (${was}); its chat last ran on ${chat}. /model and /effort in the chat switch it.`;
}

/** One session as `claude agents --json` lists it, its fields as it prints them, each read with a check. */
export type ListedAgent = Record<string, unknown>;

/**
 * The sessions `claude agents --json` printed (a list, or one under
 * `agents`); null when what it printed cannot be read as either.
 */
export function agentsListed(printed: string): ListedAgent[] | null {
  let listed: unknown;
  try {
    listed = JSON.parse(printed);
  } catch {
    return null;
  }
  const all = Array.isArray(listed)
    ? listed
    : Array.isArray((listed as { agents?: unknown } | null)?.agents)
      ? (listed as { agents: unknown[] }).agents
      : null;
  return all === null
    ? null
    : all.filter(
        (one): one is ListedAgent => one !== null && typeof one === "object",
      );
}

/**
 * Whether a session `claude agents --json` lists is a background session at
 * its prompt now (`idle`), which a restart cuts no turn of. A turn under way
 * (`busy`), one waiting on its person (`waiting`), a status a later Claude
 * Code adds, and an interactive window, which is its person's, are not.
 */
export const idleNow = (agent: ListedAgent): boolean =>
  agent.kind !== "interactive" && agent.status === "idle";

/**
 * The first Claude Code whose record of a background session's process says
 * whether a terminal is attached to it.
 */
const ATTACHED_SAID_SINCE = "2.1.336";

/**
 * What Claude Code's own record of a background session's process
 * (`sessions/<pid>.json` of its config folder, `record` its text, null when it
 * could not be read) says at this moment: whether a terminal is attached,
 * whose person a stop or a restart would cut off with what they typed, and
 * its `status`, as `claude agents` lists it, null when it names none. It says
 * `unwatched` while no terminal is attached. One that cannot be read counts
 * as attached; `attached` is null by a Claude Code too old to say
 * (`ATTACHED_SAID_SINCE`).
 */
export function processNow(record: string | null): {
  attached: boolean | null;
  status: string | null;
} {
  try {
    const said = JSON.parse(record ?? "") as {
      unwatched?: unknown;
      version?: unknown;
      status?: unknown;
    } | null;
    return {
      attached:
        said?.unwatched === true
          ? false
          : atLeast(said?.version, ATTACHED_SAID_SINCE) || null,
      status: wordOf(said?.status),
    };
  } catch {
    // Not there, or being written.
    return { attached: true, status: null };
  }
}

/**
 * The session `claude agents --json --all` lists for `id`: the one Claude
 * Code knows by it, which its conversation does not change, else, for a
 * window, which has none, the one whose conversation begins with it.
 */
export const sessionNamed = (
  agents: ListedAgent[],
  id: string,
): ListedAgent | undefined =>
  agents.find((one) => one.id === id) ??
  agents.find(
    (one) => typeof one.sessionId === "string" && one.sessionId.startsWith(id),
  );

/**
 * The session a chat is in, or comes back in, as `found`, and whether
 * devcorner may restart it, as `free`; no `found` when none is, and its
 * conversation comes back in a session of its own (`apartOf`).
 *
 * **The rule: devcorner never restarts, stops or moves a session that has a
 * terminal attached, that is in a turn, or that is in another chat's
 * conversation or folder. The chat's own, at its prompt with no terminal
 * attached, it may**, for a wake, a page opened, words sent and a Revive
 * alike, which devcorner asks only of a chat it no longer hears. A restart
 * closes the terminals attached to a session and drops what is typed in them,
 * and brings another chat's back in that chat's worktree, on its branch.
 *
 * So a session that runs on the chat's conversation is the answer before any
 * other, since Claude Code opens that conversation nowhere else: free when it
 * is the chat's own and `quiet`, else for its caller to leave as it is and to
 * say where the chat is (`revivalLeft`). Among those that stopped, a
 * conversation alone does not say whose a session is, since a `/clear`, a
 * `/resume` or a `/branch` changes it and never the session's id or the folder
 * it comes back in: the chat's own is the one devcorner names for it
 * (`session`), else one of its own `folder`, that would come back on its
 * conversation (`back`, from Claude Code's own state of it, as the list names
 * a stopped one by the conversation it began with).
 */
export function sessionOn(
  agents: ListedAgent[],
  chat: { conversation: string; session: string; folder: string | null },
  here: {
    runs: (one: ListedAgent) => boolean;
    back: (one: ListedAgent) => { conversation: unknown; folder: unknown };
    /** Whether a restart cuts nothing of one that runs: no turn, no terminal, and it comes back on the conversation it is in. */
    quiet: (one: ListedAgent) => boolean;
  },
): { found: ListedAgent | undefined; free: boolean } {
  const named = (one: ListedAgent) => one.id === chat.session;
  const inFolder = (one: ListedAgent) =>
    chat.folder !== null && here.back(one).folder === chat.folder;
  const running = agents.find(
    (one) => one.sessionId === chat.conversation && here.runs(one),
  );
  if (running !== undefined)
    return {
      found: running,
      free: (named(running) || inFolder(running)) && here.quiet(running),
    };
  const stopped = agents.filter(
    (one) =>
      !here.runs(one) && here.back(one).conversation === chat.conversation,
  );
  const found = stopped.find(named) ?? stopped.find(inFolder);
  return { found, free: found !== undefined };
}

/**
 * Whether session `found` of `claude agents --json --all` runs, in a turn or
 * at its prompt: by its pid, for `kill -0` to judge, as 2.1.332 names one for
 * every session whose process runs; `runs` with no pid but a status, as
 * 2.1.327 listed one; `parked` with neither, as one paused (its `state`
 * "working" or "blocked", which a running one has too), with `done`, as
 * 2.1.325 and 2.1.326 listed a paused one, or when it is not listed, which
 * `claude respawn` then says in its own words.
 */
export function listedLife(
  found: ListedAgent | undefined,
): { pid: number } | "runs" | "parked" {
  if (typeof found?.pid === "number") return { pid: found.pid };
  return typeof found?.status === "string" && found.status !== "done"
    ? "runs"
    : "parked";
}

/**
 * The variable that names the file the devcorner service asks a session it
 * started what a restart would lose of it with (`RestartAsk`). Claude Code
 * watches that file for the plugin, which answers in the one beside it
 * (`restartAnswerFile`), so neither waits on devcorner.
 */
export const RESTART_ASK = "DEVCORNER_RESTART_ASK";

/** Where the plugin answers the ask in `file`. */
export const restartAnswerFile = (file: string) => `${file}.answer`;

/** The service's ask: its own mark, and the conversation it asks, since a Claude Code the session starts has the same variable. */
export interface RestartAsk {
  ask: string;
  conversation: string;
}

/**
 * What a restart would lose of the session, as its plugin says it to the ask
 * it names: words or an image `typed` at the prompt, which a closed terminal
 * leaves there, words sent there that wait for a turn to end (`queued`), or
 * words that may be put `aside` (Claude Code's stash, which looks to a plugin
 * as a prompt cleared does); and whether anything is under way (`busy`), as
 * words of the chat's page waiting to be typed in.
 */
export interface RestartAnswer {
  ask: string;
  draft: "typed" | "queued" | "aside" | null;
  busy: boolean;
}

/** Each draft a session may keep, named as what ending or restarting the session would lose. */
export const DRAFTS: Record<NonNullable<RestartAnswer["draft"]>, string> = {
  typed: "what is typed at its prompt",
  queued: "what was sent at its prompt and is not answered yet",
  aside:
    "words that may be put aside at its prompt, or wait there behind a command",
};

/** How many sessions of a Revive all a launcher brings back at once (devcorner's `REVIVE_AT_ONCE`): the laptop runs short of memory. */
export const REVIVE_AT_ONCE = 2;

/** How long a round of a Revive all's sessions settles before the next starts. */
export const REVIVE_SETTLE_MS = 10_000;

/**
 * The latest a round of a Revive all starts after the one before began:
 * devcorner takes a chat of round `r` until `r` of its rounds (45 s each,
 * `REVIVE_ROUND_MS` there) and 20 s (`LAUNCH_TAKE_MS`) after the ask, and
 * its launcher took the lead within those 20 s, so a round begun no later
 * than this is always in time, however long the round before takes.
 */
export const REVIVE_ROUND_MS = 40_000;

/** The launches a Revive all's lead names after it (`LaunchTaken.batch`), as their numbers, in their order; none for any other launch. */
export function launchesAfter(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (one): one is number =>
        typeof one === "number" && Number.isSafeInteger(one) && one > 0,
    )
    .map(String);
}

/**
 * The rounds a Revive all's chats come back in on this machine, the lead's
 * round first: `REVIVE_AT_ONCE` a round, the lead among the first.
 */
export function reviveRounds(rest: readonly string[]): string[][] {
  const rounds: string[][] = [rest.slice(0, REVIVE_AT_ONCE - 1)];
  for (let i = REVIVE_AT_ONCE - 1; i < rest.length; i += REVIVE_AT_ONCE)
    rounds.push(rest.slice(i, i + REVIVE_AT_ONCE));
  return rounds;
}
