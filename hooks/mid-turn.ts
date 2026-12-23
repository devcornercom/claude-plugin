// The words a chat's turn under way is handed from devcorner's page, marked
// as the person's: one wording for every agent tool's chat, the devcorner
// service's (plugins/core/launcher/codex/background.mjs, ../opencode.mjs),
// a Claude Code window's (`joinPageWords`,
// plugins/claude-code/hooks/register.tsx) and a shared Codex window's
// (plugins/codex/hooks/chat.mjs).

/**
 * What goes before the page's words: they are the person's own, who waits
 * to hear back, so the agent answers them briefly now and then goes on with
 * its work. A bare message joins the turn and often gets no reply of its
 * own, so the person could not tell it was read.
 */
const MID_TURN_WORDS =
  "Your person wrote this to you on devcorner's page of this chat while you were working: these are their own words, sent mid-turn, and they are waiting to hear back. Answer them briefly now, then go on with your work, taking them into account:";

/** The page's `text` as a turn under way is handed it (`MID_TURN_WORDS`). */
export function midTurnWords(text: string): string {
  return `${MID_TURN_WORDS}\n\n${text}`;
}
