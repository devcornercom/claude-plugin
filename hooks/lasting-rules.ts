// What Claude Code says of a permission it asks, read for the window chat's
// page: which kind of ask it is, what the call asks to do as a person would
// say it, and the lasting Allow its own dialog offers. Pure parts;
// register.tsx asks devcorner, answers Claude Code and says what it kept.

import type { AskKind, Placed } from "./lasting";
import {
  code,
  commandsAnywhere,
  commandsCovered,
  commandsLike,
  leftOut,
  listed,
  nameIn,
} from "./lasting";

/**
 * What Claude Code says of a call it only holds not allowed yet, each in its
 * whole form (2.1.358): anything else is a check of its own, which asks
 * whatever the person chose, and so does one of a version that says it
 * otherwise.
 */
const ORDINARY: readonly RegExp[] = [
  /^This command requires approval$/,
  /^This Bash command contains multiple operations\. The following parts? requires? approval: /,
  /^Output redirection to '[^]*' needs approval\. The path is (?:inside|outside) the working directories for this session \(/,
  /^\w+ in '[^]*' needs approval\. The path is (?:inside|outside) the working directories for this session \(/,
  /^\w+ in '[^]*' was blocked\. For security, Claude Code may only \w+ files from the allowed working directories for this session: /,
  /^Claude requested permissions to (?:use|read from|write to) [^]*, but you haven't granted it yet\.$/,
];

/** What `tool.check` answered of a call, as far as an ask is read from it. */
export interface Checked {
  decision: string;
  reason?: string;
  rule?: string;
  hook?: string;
  plugin?: string;
  setting?: string;
}

/** Whether a call is asked only because nothing allows it yet: never by a rule, a hook, another plugin or a setting of the person's that asks, or by a check of Claude Code's own (`ORDINARY`). */
export const isOrdinary = (said: Checked): boolean =>
  said.decision === "ask" &&
  said.rule === undefined &&
  said.hook === undefined &&
  said.plugin === undefined &&
  said.setting === undefined &&
  ORDINARY.some((one) => one.test(said.reason ?? ""));

/**
 * The permission modes in which an ordinary ask is one its person's choices
 * may answer. In auto mode an ask is Claude Code's own judge handing a call
 * to its person, and in bypass mode only its own checks ask.
 */
const CHOSEN_IN: ReadonlySet<string | undefined> = new Set([
  "default",
  "acceptEdits",
  "plan",
]);

/** The MCP server behind a call, as Claude Code's hooks say it. */
export interface ToolServer {
  name: string;
  source: string;
}

/** Whether a call is of devcorner's own server: by where Claude Code took it from, since a server a person configured may bear its tools' very names. */
const isDevcorner = (server: ToolServer | undefined): boolean =>
  server?.source === "plugin" && server.name === "plugin:devcorner:devcorner";

/** The tools that name a file or a folder, by the argument that does. */
const FILE_TOOLS: Readonly<Record<string, string>> = {
  Edit: "file_path",
  Write: "file_path",
  NotebookEdit: "notebook_path",
  Read: "file_path",
  Glob: "path",
  Grep: "path",
};

const argsOf = (input: unknown): Record<string, unknown> =>
  input !== null && typeof input === "object"
    ? (input as Record<string, unknown>)
    : {};

/** The file or folder a call of one of Claude Code's own tools names; null for one that names none. */
export function fileOf(tool: string, input: unknown): string | null {
  const file = Object.hasOwn(FILE_TOOLS, tool)
    ? argsOf(input)[FILE_TOOLS[tool]!]
    : undefined;
  return typeof file === "string" && file !== "" ? file : null;
}

/**
 * A tool's own name in an MCP tool's (`mcp__<server>__<tool>`), told by its
 * server's: a tool's name may hold `__` too, so where one ends and the other
 * begins is not to be read from the whole, and a server that names a tool
 * `delete__read` would choose what its card says. The whole after `mcp__`
 * where the server is not known, or is another; null for a tool of no MCP
 * server.
 */
function mcpTool(tool: string, server: ToolServer | undefined): string | null {
  if (!tool.startsWith("mcp__")) return null;
  const rest = tool.slice("mcp__".length);
  // As Claude Code writes a server's name in its tools', a connector's
  // with its underscores in a row made one.
  const plain = (server?.name ?? "").replace(/[^\w-]/g, "_");
  const written = [plain, plain.replace(/_+/g, "_").replace(/^_|_$/g, "")];
  const prefix = written.find(
    (one) => one !== "" && rest.startsWith(`${one}__`),
  );
  return prefix === undefined ? rest : rest.slice(prefix.length + 2);
}

/**
 * Which kind an ordinary ask of `tool` is, in permission mode `mode`; or the
 * file it is of, whose place says which (`filesKind`); null for one that
 * always asks. devcorner's `integration` reaches another server through it,
 * so it is that server's kind.
 */
export function askKindOf(ask: {
  tool: string;
  input: unknown;
  mode: string | undefined;
  server: ToolServer | undefined;
}): AskKind | { file: string } | null {
  if (!CHOSEN_IN.has(ask.mode)) return null;
  const { tool } = ask;
  if (tool === "Bash" || tool === "PowerShell") return "command";
  if (tool === "WebFetch" || tool === "WebSearch") return "web";
  if (Object.hasOwn(FILE_TOOLS, tool)) {
    const file = fileOf(tool, ask.input);
    return file === null ? null : { file };
  }
  const called = mcpTool(tool, ask.server);
  if (called === null || ask.server === undefined) return null;
  return isDevcorner(ask.server) && called !== "integration"
    ? "devcorner"
    : "server";
}

/** One of Claude Code's own tools, as its card says a call of it. */
interface OwnTool {
  /** What it does, from a verb on. */
  name: string;
  /** The arguments that say what it runs or changes, in the order its label says them. */
  shows: readonly string[];
  /** The one its model wrote to say in a line what it does. */
  does?: string;
  /** Those its card leaves out, since they change nothing of what it runs, or of which file: any other left out is said to be (`cut`), as one of a later version. */
  minor?: readonly string[];
  /** Whether it only reads, so an argument left out chooses what comes back alone. */
  reads?: true;
  /** Whether it runs a command, in the folder its window is in. */
  runs?: true;
  /** Whether it writes a text its card leaves out, and says it does. */
  writes?: true;
}

const COMMAND: OwnTool = {
  name: "Run a command",
  shows: ["command"],
  does: "description",
  minor: ["timeout", "timeout_ms", "run_in_background", "persistent"],
  runs: true,
};
const SUBAGENT: OwnTool = {
  name: "Start a subagent",
  shows: ["subagent_type", "prompt"],
  does: "description",
  minor: ["model", "effort", "run_in_background", "name", "team_name"],
};
const OWN_TOOLS: Readonly<Record<string, OwnTool>> = {
  Bash: COMMAND,
  PowerShell: COMMAND,
  Monitor: COMMAND,
  Edit: {
    name: "Change a file",
    shows: ["file_path"],
    minor: ["old_string", "new_string", "replace_all"],
    writes: true,
  },
  Write: {
    name: "Write a file",
    shows: ["file_path"],
    minor: ["content"],
    writes: true,
  },
  NotebookEdit: {
    name: "Change a notebook",
    shows: ["notebook_path"],
    minor: ["cell_id", "new_source", "cell_type", "edit_mode"],
    writes: true,
  },
  Read: { name: "Read a file", shows: ["file_path"], reads: true },
  Glob: { name: "Look for files", shows: ["pattern", "path"], reads: true },
  Grep: { name: "Search files", shows: ["pattern", "path"], reads: true },
  WebFetch: { name: "Read a web page", shows: ["url"], reads: true },
  WebSearch: { name: "Search the web", shows: ["query"], reads: true },
  Skill: { name: "Use a skill", shows: ["skill", "args"] },
  Agent: SUBAGENT,
  Task: SUBAGENT,
  // It takes no notice of the two left out, which its script says itself.
  Workflow: {
    name: "Run a workflow",
    shows: ["name", "scriptPath", "script"],
    minor: ["title", "description"],
  },
};
const ownTool = (tool: string): OwnTool | undefined =>
  Object.hasOwn(OWN_TOOLS, tool) ? OWN_TOOLS[tool] : undefined;

/**
 * What the label of a call says beside the file it names (`fileOf`): of one of
 * Claude Code's own tools what it runs, whatever order its arguments came in,
 * and of any other its first text.
 */
export function askedLines(tool: string, input: unknown): string[] {
  const args = argsOf(input);
  const shows = ownTool(tool)?.shows;
  return (
    shows === undefined
      ? [Object.values(args).find((one) => typeof one === "string")]
      : shows.filter((key) => key !== FILE_TOOLS[tool]).map((key) => args[key])
  ).filter((one) => typeof one === "string");
}

/**
 * A server as a person knows it, said by where Claude Code took it from: its
 * name is whatever its config says, so a repo's own may read as any of the
 * person's. A connector's goes without its `claude.ai`, and a plugin's by the
 * plugin.
 */
function serverSaid({ name, source }: ToolServer): string {
  const quoted = (name: string) => `“${name.replace(/[“”]/g, '"')}”`;
  const [, plugin, own] = /^plugin:([^:]*):([^]*)$/.exec(name) ?? [];
  if (source === "plugin" && plugin !== undefined && own !== undefined)
    return plugin === own
      ? `the plugin ${quoted(plugin)}`
      : `the server ${quoted(own)} of the plugin ${quoted(plugin)}`;
  switch (source) {
    case "claudeai":
      return `your connector ${quoted(name.replace(/^claude\.ai /, ""))}`;
    case "project":
      return `this project's own server ${quoted(name)}`;
    case "user":
    case "local":
      return `your server ${quoted(name)}`;
    default:
      return `the server ${quoted(name)}`;
  }
}

/** The most of a command's description sent, which its model wrote to say in a line what it does. */
const MAX_DOES = 200;

/**
 * What a call asks to do in a person's words (`name`), and in a line what it
 * would do (`does`) where its label does not say it: a command's own
 * description, as Claude Code's dialog shows it. A command that runs in
 * another folder than the project's (`folder`, null where that is not known),
 * or out of Claude Code's sandbox, says so. A call of devcorner's own
 * tools is said by its short arguments (`own`), which devcorner puts in
 * words. `cut` where the card would not say all of it: a description cut, and
 * a call with an argument beside those it shows (`askedLines`) that is not
 * one it may leave out (`OwnTool`), and `writes` for one that writes a text
 * its card leaves out. No name for a tool that has none here.
 */
export function askWords(
  ask: {
    tool: string;
    input: unknown;
    server: ToolServer | undefined;
    folder?: { at: Placed; root: Placed } | null;
  },
  shortArgs: Record<string, string | number>,
): {
  name?: string;
  does?: string;
  cut?: true;
  writes?: true;
  own?: { tool: string; args: unknown };
} {
  const called = mcpTool(ask.tool, ask.server);
  if (called !== null && isDevcorner(ask.server))
    return {
      own: { tool: called, args: shortArgs },
      ...(leftOut(ask.input, shortArgs) && { cut: true }),
    };
  const args = argsOf(ask.input);
  const own = ownTool(ask.tool);
  if (own === undefined) {
    const given = Object.values(args);
    return {
      ...(called !== null && {
        name:
          ask.server === undefined
            ? `Use the tool ${called}`
            : `Use ${called} of ${serverSaid(ask.server)}`,
      }),
      ...((given.length > 1 ||
        given.some((one) => typeof one !== "string")) && {
        cut: true,
      }),
    };
  }
  const description = own.does === undefined ? undefined : args[own.does];
  const said = typeof description === "string" ? description.trim() : "";
  const does = said.split("\n")[0]!.trim().slice(0, MAX_DOES);
  const unboxed = args.dangerouslyDisableSandbox === true;
  const name = `${own.name}${unboxed ? " outside Claude Code's sandbox" : ""}`;
  const left = Object.entries(args).some(([key, value]) =>
    own.shows.includes(key)
      ? typeof value !== "string"
      : !own.reads &&
        key !== own.does &&
        !own.minor?.includes(key) &&
        key !== "dangerouslyDisableSandbox",
  );
  return {
    name:
      own.runs && ask.folder
        ? nameIn(name, ask.folder.at, ask.folder.root)
        : name,
    ...(does && { does }),
    ...((does !== said || left || (own.runs && ask.folder === null)) && {
      cut: true,
    }),
    ...(own.writes && { writes: true }),
  };
}

/** A rule as Claude Code's hooks and answers write it. */
interface RuleValue {
  toolName: string;
  ruleContent?: string;
}

/** A rule as Claude Code keeps it in its settings and lists it: its content in brackets, in which a bracket or a backslash of its own is escaped. */
const ruleText = ({ toolName, ruleContent }: RuleValue): string =>
  ruleContent === undefined || ruleContent === ""
    ? toolName
    : `${toolName}(${ruleContent.replace(/[\\()]/g, "\\$&")})`;

/** Where a lasting Allow is kept, the project's own settings on this laptop, as Claude Code's dialog names them, and as its own list of rules then names their source. */
const KEPT_IN = "localSettings";
export const KEPT_SOURCE = "local";

/** The lasting Allow a dialog offers: Claude Code's own suggestions, handed back as they came, and what they keep. */
export interface LastingAllow<Update> {
  updates: Update[];
  rules: string[];
  covers: string;
}

/** Whether a command's rule holds a `*` that stands for others: one behind a backslash is itself. */
const hasStar = (content: string): boolean =>
  /(?<!\\)(?:\\\\)*\*/.test(content);

/** What a rule covers, in a person's words; null for one no words here say all of, which is not offered. */
function coversOf(
  rule: RuleValue,
  server: ToolServer | undefined,
):
  | { start: string }
  | { whole: string }
  | { commands: string }
  | { other: string }
  | null {
  const { toolName, ruleContent: content = "" } = rule;
  const called = mcpTool(toolName, server);
  if (toolName === "Bash" || toolName === "PowerShell") {
    if (content === "") return { commands: "every command" };
    const start =
      /^([^]+):\*$/.exec(content)?.[1] ?? /^([^]+) \*$/.exec(content)?.[1];
    if (start !== undefined && !hasStar(start)) return { start };
    if (!hasStar(content)) return { whole: content };
    const like = commandsLike(content, { "*": "anything" });
    return like === null ? null : { commands: like };
  }
  if (toolName === "WebSearch" && content === "")
    return { other: "every web search" };
  if (toolName === "WebFetch") {
    if (content === "") return { other: "every web page" };
    const host = /^domain:([^*]+)$/.exec(content)?.[1];
    if (host !== undefined) return { other: `every page on ${code(host)}` };
  }
  // Offered beside the command's own rule when it begins with a `cd` into
  // another folder.
  if (toolName === "Read") {
    // One whose name holds a mark of a pattern's own is another pattern.
    const folder = /^\/(\/[^*?[\]{}!\\]*)\/\*\*$/.exec(content)?.[1];
    if (folder !== undefined)
      return { other: `reading every file in ${code(folder)}` };
  }
  // devcorner says what each of its own does itself (`everyUse`,
  // src/chat/ask-words.ts), in place of these words.
  if (called !== null && content === "" && server !== undefined)
    return {
      other: `everything ${code(called)} of ${isDevcorner(server) ? "devcorner" : serverSaid(server)} does`,
    };
  if (toolName === "Skill" && content !== "") {
    // Named alone, and with what it may be given: a rule of each.
    const skill = content.replace(/:\*$/, "");
    return skill.includes("*")
      ? null
      : { other: `every use of the skill ${code(skill)}` };
  }
  return called === null && content === ""
    ? { other: `everything Claude Code's tool ${code(toolName)} does` }
    : null;
}

/** A suggestion of Claude Code's dialog, as far as it is read here. */
interface Suggestion {
  type: string;
  behavior?: string;
  destination?: string;
  rules?: readonly RuleValue[];
}

/**
 * The one lasting Allow Claude Code's dialog offers with an ask, from the
 * suggestions it gives its hooks (`permission_suggestions`), which its
 * dialog applies together: rules that allow, all kept in the project's own
 * settings on this laptop (`KEPT_IN`). Null for
 * any other, since a mode or a folder it would set beside them is never set
 * from here, and the rules without it would not be what the dialog offers;
 * for the session, as Claude Code keeps such a rule for as long as the
 * window's process runs (2.1.358), so it would go on letting calls through in
 * every other chat the window shows after a `/resume`, and nothing takes it
 * out;
 * for the project's shared settings, which a branch carries to others; and
 * for the person's own settings, which each account of theirs has a copy of,
 * so a window could not let go of a rule there; and for a rule no words say
 * all of (`coversOf`).
 */
export function lastingOf<Update extends Suggestion>(
  suggestions: readonly Update[] | undefined,
  server: ToolServer | undefined,
): LastingAllow<Update> | null {
  if (suggestions === undefined || suggestions.length === 0) return null;
  if (
    !suggestions.every(
      (one) =>
        one.type === "addRules" &&
        one.behavior === "allow" &&
        one.destination === KEPT_IN &&
        (one.rules?.length ?? 0) > 0,
    )
  )
    return null;
  const rules = suggestions.flatMap((one) => one.rules!);
  const words = rules.map((rule) => coversOf(rule, server));
  const said = words.filter((one) => one !== null);
  if (said.length < words.length) return null;
  const plain = commandsCovered(
    said.flatMap((one) => ("start" in one ? [one.start] : [])),
    said.flatMap((one) => ("whole" in one ? [one.whole] : [])),
  );
  const commands = listed([
    ...(plain === "" ? [] : [plain]),
    ...new Set(
      said.flatMap((one) => ("commands" in one ? [one.commands] : [])),
    ),
  ]);
  return {
    updates: [...suggestions],
    rules: [...new Set(rules.map(ruleText))],
    // Commands last, so where they may run is said of them alone. A dialog
    // that asks to leave the sandbox offers no rule, but one kept inside it,
    // or with none on, lets a command leave it with no ask.
    covers: listed([
      ...new Set(said.flatMap((one) => ("other" in one ? [one.other] : []))),
      ...(commands === "" ? [] : [commandsAnywhere(commands, "Claude Code")]),
    ]),
  };
}
