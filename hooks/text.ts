// Text as a terminal draws it: the row's pieces, a text's cells, one line of
// devcorner's words, a text cut at a word, and sizes and times in a few
// characters.

/**
 * A piece of the row above the prompt (dc-t533): its words, and the page it
 * links to when devcorner named one.
 */
export type Segment = { text: string; href?: string };

/** A piece of the row, linked when devcorner named a page for it. */
export const piece = (text: string, href?: string | null): Segment =>
  href ? { text, href } : { text };

/** A row's words, links or not. */
export const lineText = (line: Segment[]) =>
  line.map((segment) => segment.text).join("");

/**
 * Characters a terminal draws two cells wide (Unicode's East Asian Wide and
 * Full-width, emoji presented as emoji): Hangul, CJK, full-width and vertical
 * forms, and every symbol and pictograph plane, its few narrow ones counted
 * wide too, since a line counted too wide is only cut sooner.
 */
const WIDE: [number, number][] = [
  [0x1100, 0x115f],
  [0x231a, 0x231b],
  [0x2329, 0x232a],
  [0x23e9, 0x23ec],
  [0x23f0, 0x23f0],
  [0x23f3, 0x23f3],
  [0x25fd, 0x25fe],
  [0x2614, 0x2615],
  [0x2648, 0x2653],
  [0x267f, 0x267f],
  [0x2693, 0x2693],
  [0x26a1, 0x26a1],
  [0x26aa, 0x26ab],
  [0x26bd, 0x26be],
  [0x26c4, 0x26c5],
  [0x26ce, 0x26ce],
  [0x26d4, 0x26d4],
  [0x26ea, 0x26ea],
  [0x26f2, 0x26f3],
  [0x26f5, 0x26f5],
  [0x26fa, 0x26fa],
  [0x26fd, 0x26fd],
  [0x2705, 0x2705],
  [0x270a, 0x270b],
  [0x2728, 0x2728],
  [0x274c, 0x274c],
  [0x274e, 0x274e],
  [0x2753, 0x2755],
  [0x2757, 0x2757],
  [0x2795, 0x2797],
  [0x27b0, 0x27b0],
  [0x27bf, 0x27bf],
  [0x2b1b, 0x2b1c],
  [0x2b50, 0x2b50],
  [0x2b55, 0x2b55],
  [0x2e80, 0x303e],
  [0x3041, 0x33ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xa000, 0xa4cf],
  [0xa960, 0xa97f],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xfe10, 0xfe19],
  [0xfe30, 0xfe6f],
  [0xff00, 0xff60],
  [0xffe0, 0xffe6],
  [0x16fe0, 0x1b2ff],
  [0x1f000, 0x1faff],
  [0x20000, 0x3fffd],
];

/** A character's cells: two when wide, else one. */
const cellsOf = (c: number) =>
  WIDE.some(([from, to]) => c >= from && c <= to) ? 2 : 1;

/**
 * How many terminal cells a text takes (dc-t487): two for a wide character,
 * none for a combining mark or a joiner, else one; a narrow symbol that a
 * variation selector shows as an emoji (❤️) takes two.
 */
export function cells(text: string): number {
  let n = 0;
  let last = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c === 0xfe0f) {
      if (last === 1) n += 1;
      last = 2;
      continue;
    }
    if ((c >= 0x300 && c <= 0x36f) || c === 0x200d || c === 0xfe0e) continue;
    last = cellsOf(c);
    n += last;
  }
  return n;
}

/**
 * Text from devcorner as the row draws it, on one line: control characters
 * (a newline, a tab, an escape) and runs of spaces become one space, so no
 * title breaks the row or is measured short.
 */
export const oneLine = (text: string) =>
  Array.from(text, (ch) => {
    const c = ch.codePointAt(0)!;
    return c < 0x20 || (c >= 0x7f && c <= 0x9f) ? " " : ch;
  })
    .join("")
    .replace(/\s+/g, " ")
    .trim();

/** What a text cut short ends with before its "…": spaces and separators. */
const TRAILING = /[\s,;:·]+$/u;

/**
 * A text cut at a word to fit `room` cells (dc-t533): whole when it fits,
 * else the words that fit with "…" after them, the spaces and separators
 * before it trimmed; null when not even its first word fits so.
 */
export function cutAtWord(text: string, room: number): string | null {
  if (cells(text) <= room) return text;
  for (
    let end = text.lastIndexOf(" ");
    end > 0;
    end = text.lastIndexOf(" ", end - 1)
  ) {
    const kept = text.slice(0, end).replace(TRAILING, "");
    if (kept && cells(kept) + cells("…") <= room) return `${kept}…`;
  }
  return null;
}

/** A paste's size in a few characters (dc-t490): "840 chars", "1.2k chars". */
export function sizeText(length: number): string {
  const n = Math.max(0, Math.floor(length));
  if (n < 1000) return `${n} char${n === 1 ? "" : "s"}`;
  const k = (n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "");
  return `${k}k chars`;
}

const DAY_MS = 24 * 60 * 60_000;

/** How long until a paste expires (dc-t490): "expires in 6 d", "expires today". */
export function expiresText(expiresAt: number, now: number): string {
  const days = Math.floor((expiresAt - now) / DAY_MS);
  return days >= 1 ? `expires in ${days} d` : "expires today";
}

/** How long ago, in a few characters: "just now", "5 min ago", "2 h ago", "3 d ago". */
export function agoText(at: number, now: number): string {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h ago` : `${Math.floor(hours / 24)} d ago`;
}
