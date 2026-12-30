// What a permission ask is about, and how the lasting Allows its tool offers
// read, by one rule for the Claude Code plugin and the devcorner program: a
// laptop says which kind an ask is (`ChatAsk`), and devcorner decides by its
// person's choices whether it asks them at all. Pure: whoever reads it finds
// where a path leads itself, since a plugin has no `fs` of Node's.

/** The kinds of ask a person may say may not ask, as devcorner names them (`ASK_KINDS`, src/hub/laptop-rules.ts). */
export type AskKind =
  | "command"
  | "file"
  | "web"
  | "folder"
  | "server"
  | "devcorner";

/** How long an ask waits for devcorner's word of what it comes to (`ChatAsk`) before it asks its person as any. */
export const ASK_ARRIVES_MS = 3_000;

/** What devcorner says of an ask that arrives: whether its person's choices let it through, and whether a rule kept for longer than its chat could be taken back there. */
export interface Arrived {
  allow: boolean;
  keeps: boolean;
}

/** What an ask comes to where devcorner did not say: it asks, and offers nothing that outlasts its chat. */
export const ASKS: Arrived = { allow: false, keeps: false };

/** `ChatAsk`'s answer, read; `ASKS` for any other, as an older devcorner's. */
export function arrivedOf(answer: unknown): Arrived {
  const said = (answer ?? {}) as { allow?: unknown; keeps?: unknown };
  return { allow: said.allow === true, keeps: said.keeps === true };
}

/**
 * How long a tool has to be seen to keep a rule its person always allowed,
 * from the answer that allows it: past it, devcorner is told it did not.
 */
export const RULE_SEEN_MS = 10_000;

const SEPARATOR = /[\\/]+/;

/** A path's names, each `..` taken by its text, as a tool that opens the path so does: where the disk takes one is `Placed`'s `real`. */
const namesOf = (path: string): string[] => {
  const names: string[] = [];
  for (const name of path.split(SEPARATOR))
    if (name === "..") names.pop();
    else if (name !== "" && name !== ".") names.push(name);
  return names;
};

/** Whether `path` is `folder` or in it, its names exactly so: one that differs in case alone may be another folder. */
export function within(path: string, folder: string): boolean {
  const names = namesOf(path);
  return namesOf(folder).every((name, at) => names[at] === name);
}

/**
 * A path or a name as a file system that takes several writings for one has
 * it: macOS's takes a letter for its other cases and forms (a long s for an s,
 * the ligature for "fi"), and its older one passes by characters that do not
 * show. Only to know a place that asks however it is written.
 */
export const folded = (path: string): string =>
  path
    .replace(/\p{Default_Ignorable_Code_Point}/gu, "")
    .normalize("NFKC")
    .toLowerCase();

/** `path` as every writing of it on macOS comes to: `folded`, and without the folder its disk's data is also reached by, which names nothing of its own. */
const written = (path: string): string =>
  folded(path).replace(/^\/system\/volumes\/data(?=\/|$)/, "");

/** `within`, each as `written`. */
const withinWritten = (path: string, folder: string): boolean =>
  within(written(path), written(folder));

/** The folders an agent tool or devcorner keeps its own settings in, wherever one stands, each with the folders in it that hold projects like any: worktrees, and those of devcorner's chats that start in no repo. */
const KEEPS_PROJECTS: ReadonlyMap<string, readonly string[]> = new Map([
  [".claude", ["worktrees"]],
  [".codex", ["worktrees"]],
  [".opencode", ["worktrees"]],
  [".devcorner", ["worktrees", "chats"]],
]);
/** Every folder that holds settings by which an agent may do more, wherever one stands: `.agents` has the skills and plugins several tools read, and Codex holds it, `.aws` and `.git` read-only in a project it may write in. */
const OWN_FOLDERS: ReadonlySet<string> = new Set([
  ...KEEPS_PROJECTS.keys(),
  ".agents",
  ".aws",
  ".git",
]);
/** The files an agent tool or git reads its own settings from, wherever one stands. */
const OWN_FILES: ReadonlySet<string> = new Set([
  ".claude.json",
  ".gitconfig",
  ".mcp.json",
  "opencode.json",
  "opencode.jsonc",
]);

/** The folders of the settings folder named `name` that hold projects like any. */
const projectsIn = (name: string | undefined): readonly string[] =>
  KEEPS_PROJECTS.get(name ?? "") ?? ["worktrees"];

/** A folder or a file a tool, git or devcorner keeps its own settings in, and the folders in it that hold projects like any, by the name it is known by: where a link takes it, it may have another. */
export interface OwnHome {
  path: string;
  projects: readonly string[];
}

/** Where each tool, git and devcorner keep their own settings on this machine, from its environment: each a home that may be a link, so where it leads is one too, with the same `projects`. */
export function ownHomes(
  env: Readonly<Record<string, string | undefined>>,
): OwnHome[] {
  const home = env.HOME ?? env.USERPROFILE;
  return [
    ...(home
      ? [
          ".claude",
          ".claude.json",
          ".codex",
          ".opencode",
          ".config/opencode",
          // What it was always allowed and its sign-ins, its plugins' code,
          // and its state.
          ".local/share/opencode",
          ".cache/opencode",
          ".local/state/opencode",
          ".config/git",
          ".agents",
          ".aws",
          ".devcorner",
        ].map((name) => `${home}/${name}`)
      : []),
    env.CLAUDE_CONFIG_DIR,
    env.CODEX_HOME,
    env.OPENCODE_CONFIG_DIR,
    ...[
      env.XDG_CONFIG_HOME,
      env.XDG_DATA_HOME,
      env.XDG_CACHE_HOME,
      env.XDG_STATE_HOME,
    ].flatMap((base) => (base ? [`${base}/opencode`] : [])),
    ...(env.XDG_CONFIG_HOME ? [`${env.XDG_CONFIG_HOME}/git`] : []),
  ]
    .filter((path): path is string => Boolean(path))
    .map((path) => ({
      path,
      projects: projectsIn(namesOf(written(path)).at(-1)),
    }));
}

/**
 * Whether `path` is where a tool, git or devcorner keeps its own settings, by
 * which it asks: a write there could widen what an agent may do, so it always
 * asks. A project a tool or devcorner keeps under its own folder is one like
 * any (`KEEPS_PROJECTS`), but git's own folder of a worktree is not.
 */
function isOwn(path: string, homes: readonly OwnHome[]): boolean {
  const names = namesOf(written(path));
  return (
    names.some(
      (name, at) =>
        OWN_FOLDERS.has(name) &&
        !(
          KEEPS_PROJECTS.has(name) &&
          projectsIn(name).includes(names[at + 1] ?? "")
        ),
    ) ||
    OWN_FILES.has(names.at(-1) ?? "") ||
    homes.some(
      (home) =>
        withinWritten(path, home.path) &&
        !home.projects.includes(
          names[namesOf(written(home.path)).length] ?? "",
        ),
    )
  );
}

/** A path as its tool names it, whole, and where it leads on the disk, a `..` after a link from where the link leads; null where that is not known. */
export interface Placed {
  said: string;
  real: string | null;
}

/**
 * Which kind a change of the files `paths` is, asked in the project's folder
 * `root` (where it leads): one of the project, or of a folder outside it.
 * Null, so it always asks, for none, for one that is a tool's own settings
 * (`isOwn`) as it is named or where it leads, and for one that leads nowhere
 * known.
 */
export function filesKind(
  paths: readonly Placed[],
  root: string,
  homes: readonly OwnHome[],
): "file" | "folder" | null {
  if (
    paths.length === 0 ||
    paths.some(
      ({ said, real }) =>
        real === null || isOwn(said, homes) || isOwn(real, homes),
    )
  )
    return null;
  return paths.every(({ real }) => within(real!, root)) ? "file" : "folder";
}

/**
 * Which kind leave to use the folders `paths` is: a folder outside the
 * project, or null, so it always asks, where one is a tool's own settings or
 * holds some (`holds`, whether a folder has one of `OWN_IN` in it, or may).
 */
export function foldersKind(
  paths: readonly Placed[],
  homes: readonly OwnHome[],
  holds: (folder: string) => boolean,
): "folder" | null {
  return filesKind(paths, "/", homes) === null ||
    paths.some(
      ({ real }) =>
        homes.some((home) => withinWritten(home.path, real!)) || holds(real!),
    )
    ? null
    : "folder";
}

/** The links macOS keeps at the root of its disk, by where each leads. */
const DISK_LINKS: readonly (readonly [string, string])[] = [
  ["/private/tmp", "/tmp"],
  ["/private/var", "/var"],
  ["/private/etc", "/etc"],
  ["/System/Volumes/Data/home", "/home"],
];

/** `path`'s names, by the short name of a place macOS itself links (`DISK_LINKS`): every path there goes through that link, so it says nothing of the path. */
const linkedNames = (path: string): string => {
  const link = DISK_LINKS.find(([leads]) => within(path, leads));
  return (
    link === undefined
      ? namesOf(path)
      : [...namesOf(link[1]), ...namesOf(path).slice(namesOf(link[0]).length)]
  ).join("/");
};

/**
 * Where `place` leads, for one whose place on the disk is not as its path says
 * it: from the project's folder `root` for one in it, else whole (`to`), and
 * whether a link takes it there, or its path is only another writing of that
 * place's (`written`). Null for one that leads where it is named, whatever
 * leads to the project itself; and undefined where it leads nowhere known, as
 * a link to a file not there yet.
 */
function leadsTo(
  place: Placed,
  root: Placed,
): { to: string; link: boolean } | null | undefined {
  if (place.real === null) return undefined;
  // Its path by where the project's folder leads, for one `inside` it.
  const named = (inside: boolean) =>
    root.real !== null && inside
      ? `${root.real}/${namesOf(place.said).slice(namesOf(root.said).length).join("/")}`
      : place.said;
  const exactly = named(within(place.said, root.said));
  if (linkedNames(place.real) === linkedNames(exactly)) return null;
  const folding = named(within(folded(place.said), folded(root.said)));
  return {
    to: fromRoot(place.real, root.real),
    link: linkedNames(written(place.real)) !== linkedNames(written(folding)),
  };
}

/** `path` from the folder `root` for one in it, else whole, as is one with a `..`, which its names alone do not say. */
export const fromRoot = (path: string, root: string | null): string =>
  root !== null &&
  path !== root &&
  within(path, root) &&
  !path.split(SEPARATOR).includes("..")
    ? namesOf(path).slice(namesOf(root).length).join("/")
    : path;

/**
 * A file or a folder an ask is of, which its tool names `named`, as its card
 * says it: where a link takes it elsewhere, that place first, so no name a
 * repo gives a link hides what the call would touch; and one named in another
 * writing, as in other letters, as the disk has it, which is no link.
 */
export function placeSaid(named: string, place: Placed, root: Placed): string {
  const leads = leadsTo(place, root);
  return leads === null
    ? named
    : leads === undefined
      ? `${named} (where it leads is not known)`
      : leads.link
        ? `${leads.to} (named ${named}, which is a link)`
        : leads.to;
}

/** The same as what a lasting Allow covers says it, its paths as code; null for one that leads nowhere known, which no words say whole. */
export function placeCovered(place: Placed): string | null {
  const leads = leadsTo(place, { said: "/", real: null });
  return leads === undefined
    ? null
    : leads === null
      ? code(place.said)
      : `${code(place.said)} (which leads to ${code(leads.to)})`;
}

/**
 * What a call asks to do (`name`), with the folder it runs in where that is
 * not the project's (`root`): in the name, which is devcorner's own words,
 * since a line of its own beside a command is one the command can hold too.
 */
export const nameIn = (name: string, folder: Placed, root: Placed): string =>
  folder.real !== null && folder.real === root.real
    ? name
    : `${name} in ${placeSaid(fromRoot(folder.said, root.said), folder, root)}`;

/** A file a change is of, as its card says it: where one it moves goes (`to`) and whether its text changes too (`edited`), and whether it deletes it. */
export interface ChangedFile {
  path: string;
  to?: string;
  edited?: boolean;
  deleted?: boolean;
}

/** What a change of `files` asks to do, a line for each file, those it deletes or moves first, so a long list is not cut before them, and `writes` where it writes a text, as one that only deletes or moves does not. */
export function changeSaid(files: readonly ChangedFile[]): {
  name: string;
  lines: string[];
  writes?: true;
} {
  const deleted = files.filter((one) => one.deleted === true);
  const moved = files.filter((one) => one.deleted !== true && one.to);
  const all = (some: readonly ChangedFile[]) =>
    files.length > 0 && some.length === files.length;
  const does = all(deleted)
    ? "Delete"
    : !all(moved)
      ? "Change"
      : moved.some((one) => one.edited)
        ? "Move and change"
        : "Move";
  return {
    name: `${does} ${files.length > 1 ? "files" : "a file"}`,
    lines: [
      ...deleted.map(({ path }) => (all(deleted) ? path : `delete ${path}`)),
      ...moved.map(
        ({ path, to, edited }) =>
          `${path} moved to ${to}${edited ? ", and changed" : ""}`,
      ),
      ...files
        .filter((one) => !deleted.includes(one) && !moved.includes(one))
        .map(({ path }) => path),
    ],
    ...(files.some(({ to, edited, deleted }) => (to ? edited : !deleted)) && {
      writes: true,
    }),
  };
}

/** What a project's own folder may hold of a tool's or git's settings, by name. */
export const OWN_IN: readonly string[] = [...OWN_FOLDERS, ...OWN_FILES];

/** The most of an ask's label devcorner keeps (`MAX_LABEL`, src/agent/laptop-asks.ts). */
const ASK_LABEL = 300;

/**
 * An ask's label from its `lines`, the blank ones left out, as the page
 * keeps it (`ASK_LABEL`): a longer one is cut with a mark, and said to be
 * (`cut`), so a person who approves it knows they did not see all of it.
 */
export function askLabel(lines: readonly unknown[]): {
  label: string;
  cut?: true;
} {
  const text = lines
    .filter((line) => typeof line === "string" && line.trim())
    .join("\n");
  return text.length > ASK_LABEL
    ? { label: `${text.slice(0, ASK_LABEL - 1)}…`, cut: true }
    : { label: text };
}

/** The arguments of a call of devcorner's own tools that say nothing of what it does: whose it is, and what its laptop adds. */
const NOT_ASKED: ReadonlySet<string> = new Set(["session", "capacity"]);

/** Whether `sent`, the short arguments of such a call devcorner is sent, leaves one of its `args` out, so its card cannot say all it does. */
export const leftOut = (args: unknown, sent: object): boolean =>
  Object.keys(args ?? {}).some(
    (key) => !NOT_ASKED.has(key) && !Object.hasOwn(sent, key),
  );

/**
 * Words of a tool's own in a line, which the page draws as code: fenced as
 * Markdown reads a code span, by one backtick more than their longest run of
 * them, so none of a command is hidden by a backtick of its own.
 */
export function code(words: string): string {
  const runs = words.match(/`+/g) ?? [];
  const fence = "`".repeat(Math.max(0, ...runs.map((run) => run.length)) + 1);
  const pad = words.startsWith("`") || words.endsWith("`") ? " " : "";
  return `${fence}${pad}${words}${pad}${fence}`;
}

/** `items` as a person lists them: "a, b and c". */
export function listed(items: readonly string[]): string {
  return items.length < 2
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/**
 * What a rule covers that allows every command its `pattern` matches, where
 * its marks stand for others (`marks`, each with what it stands for). Null for
 * one whose first word holds a mark: which program it lets run is then in no
 * words, so it is not offered.
 */
export function commandsLike(
  pattern: string,
  marks: Readonly<Record<string, string>>,
): string | null {
  const there = Object.entries(marks).filter(([mark]) =>
    pattern.includes(mark),
  );
  const first = /^\s*(\S*)/.exec(pattern)![1]!;
  return there.some(([mark]) => first.includes(mark))
    ? null
    : `every command of the form ${code(pattern)}, where ${listed(there.map(([mark, stands]) => `${code(mark)} stands for ${stands}`))}`;
}

/**
 * What a lasting Allow of commands covers, in the words its card reads after
 * "Always allow covers": those that start with one of `starts`, and each of
 * `whole` alone.
 */
export function commandsCovered(
  starts: readonly string[],
  whole: readonly string[] = [],
): string {
  return listed([
    ...(starts.length > 0
      ? [`commands that start with ${listed(starts.map(code))}`]
      : []),
    ...(whole.length > 0 ? [`exactly ${listed(whole.map(code))}`] : []),
  ]);
}

/**
 * `commands`, what a rule kept of them covers, with where it lets them run: in
 * any folder, whichever it was asked in, and outside the sandbox of a tool
 * that has one (`sandboxOf`), with no ask, though it was kept of a command
 * asked inside it.
 */
export const commandsAnywhere = (
  commands: string,
  sandboxOf?: string,
): string =>
  `${commands}, in any folder${sandboxOf === undefined ? "" : ` and outside ${sandboxOf}'s sandbox too`}`;
