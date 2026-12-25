// Claude Code's own rules in its settings text, taken out with every other
// byte left as it was: by the devcorner program when a person takes one back
// (../launcher/rules.mjs), and by the plugin when it lets one go; and which
// folders of a project it keeps and reads them in. Pure, so both read it.

/**
 * Claude Code's settings `text` without `rules` in its `permissions.allow`,
 * all else as written; `text` itself when it has none of them; null for one
 * that is not JSON, as with a comment in it, which Claude Code reads no rule
 * from either, when it may hold one of them: it has the rule's words, or an
 * escape, in which they may be written.
 */
export function withoutAllowed(
  text: string,
  rules: readonly string[],
): string | null {
  let settings: { permissions?: { allow?: unknown } } | null;
  try {
    settings = JSON.parse(text);
  } catch {
    return text.includes("\\") || rules.some((rule) => text.includes(rule))
      ? null
      : text;
  }
  const allow: unknown = settings?.permissions?.allow;
  const wanted = (one: unknown) =>
    typeof one === "string" && rules.includes(one);
  if (!Array.isArray(allow) || !allow.some(wanted)) return text;
  const list = arrayIn(text, ["permissions", "allow"]);
  if (list === null) return null;
  const kept = list.items.filter((_, at) => !wanted(allow[at]));
  // Each item kept goes with what stands before it, the first with what
  // opens the list, so the lines and commas left are the ones written.
  let inside = "";
  for (const [n, item] of kept.entries()) {
    const at = list.items.indexOf(item);
    const before =
      n === 0
        ? text.slice(list.start + 1, list.items[0]!.start)
        : text.slice(list.items[at - 1]!.end, item.start);
    inside += before + text.slice(item.start, item.end);
  }
  if (kept.length > 0)
    inside += text.slice(list.items.at(-1)!.end, list.end - 1);
  const next = `${text.slice(0, list.start + 1)}${inside}${text.slice(list.end - 1)}`;
  settings!.permissions!.allow = allow.filter((one) => !wanted(one));
  // The text is written only as the settings it was meant to be, whose keys
  // stand in the order they are read in.
  return JSON.stringify(JSON.parse(next)) === JSON.stringify(settings)
    ? next
    : null;
}

/** Where a value stands in a text, its end past it. */
interface Span {
  start: number;
  end: number;
}

/** Where the array at `path` stands in the JSON `text`, which parses: its brackets, and each item's own start and end. The last of a key named twice, as `JSON.parse` reads it. */
function arrayIn(
  text: string,
  path: readonly string[],
): (Span & { items: Span[] }) | null {
  let at = 0;
  let found: (Span & { items: Span[] }) | null = null;
  const space = () => {
    while (/\s/.test(text[at] ?? "")) at++;
  };
  const string = (): string => {
    const start = at++;
    while (text[at] !== '"') at += text[at] === "\\" ? 2 : 1;
    at++;
    return JSON.parse(text.slice(start, at)) as string;
  };
  const value = (left: readonly string[] | null): Span => {
    space();
    const start = at;
    if (text[at] === '"') string();
    else if (text[at] === "{") {
      at++;
      for (space(); text[at] !== "}"; space()) {
        const key = string();
        space();
        at++;
        value(left !== null && left[0] === key ? left.slice(1) : null);
        space();
        if (text[at] === ",") at++;
      }
      at++;
    } else if (text[at] === "[") {
      const items: Span[] = [];
      at++;
      for (space(); text[at] !== "]"; space()) {
        items.push(value(null));
        space();
        if (text[at] === ",") at++;
      }
      at++;
      if (left?.length === 0) found = { start, end: at, items };
    } else while (/[^\s,\]}]/.test(text[at] ?? "")) at++;
    return { start, end: at };
  };
  value(path);
  return found;
}

/** What stands at a path, as `projectFolders` asks: a file's text, true for a folder, null for nothing. */
export type Look = (path: string) => Promise<string | true | null>;

/** Where Claude Code keeps the rules of a project's own (`.claude/settings.local.json`): the folder it writes one in, and every folder it may read one from. */
export interface ProjectFolders {
  keeps: string;
  reads: string[];
}

/**
 * Those of a window that started in `folder`, a whole path, as Claude Code
 * 2.1.358 was seen to choose: the top of the repo it is in, wherever in it the
 * window started; for a linked worktree the main checkout, or, where the repo
 * has none (a bare one, a submodule's), the very folder the window started in;
 * and that folder where there is no repo. Told by git's own files, not by
 * asking git, which answers nothing of a repo it holds unsafe, where Claude
 * Code keeps a rule all the same.
 */
export async function projectFolders(
  folder: string,
  look: Look,
): Promise<ProjectFolders> {
  const reads: string[] = [];
  for (let at = folder; ; at = parentOf(at)) {
    reads.push(at);
    const git = await look(under(at, ".git"));
    if (git !== null) {
      const main = git === true ? at : await mainFolder(at, git, look);
      return main === null
        ? { keeps: folder, reads }
        : { keeps: main, reads: [...new Set([...reads, main])] };
    }
    if (parentOf(at) === at) return { keeps: folder, reads: [folder] };
  }
}

/** The main checkout of the repo whose folder `top` has the file `.git` that says `text`: `top` itself but for a linked worktree, and null for a worktree of a repo with none. */
async function mainFolder(
  top: string,
  text: string,
  look: Look,
): Promise<string | null> {
  const said = /^gitdir:[ \t]*(.+?)[ \t]*$/m.exec(text)?.[1];
  if (said === undefined) return top;
  const gitDir = resolved(top, said);
  // Only a linked worktree's names the repo's own folder apart from its own.
  const common = await look(under(gitDir, "commondir"));
  if (typeof common !== "string") return top;
  const repo = resolved(gitDir, common.trim());
  return /[\\/]\.git$/.test(repo) ? parentOf(repo) : null;
}

/** `name` in the folder `folder`. */
const under = (folder: string, name: string): string =>
  `${folder.replace(/[\\/]+$/, "")}/${name}`;

/** The root a whole path starts from. */
const ROOT = /^(?:[A-Za-z]:)?[\\/]/;

/** The folder `path` is in; a root is in itself. */
function parentOf(path: string): string {
  const root = ROOT.exec(path)?.[0] ?? "";
  const cut = path.replace(/[\\/]+[^\\/]*[\\/]*$/, "");
  return cut.length < root.length ? root : cut;
}

/** `path` as it stands from `folder`, with no `.` or `..` in it. */
function resolved(folder: string, path: string): string {
  const root = ROOT.exec(path)?.[0];
  let at = root ?? folder;
  for (const name of path.slice(root?.length ?? 0).split(/[\\/]+/))
    if (name === "..") at = parentOf(at);
    else if (name !== "" && name !== ".") at = under(at, name);
  return at;
}
