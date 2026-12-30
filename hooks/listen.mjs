// devcorner's listener: one per Claude Code window, started by the plugin's
// module (hooks/register.tsx, `listen`) with `node`, and ended with it.
//
// It holds the window's sockets to devcorner's stores, which hibernate while
// they are idle, so an idle window asks devcorner nothing on a timer: the
// `Listen` hook event hands it a one-time ticket for each socket (the
// window's conversation in the person's own store, and the session it works
// as where that is kept), and it prints each frame a socket is sent as one
// line of JSON on standard output, ids only, for the module to act on. It
// alone reconnects, after a deploy, a lost connection or a change of the
// session the window works as (`{claim}`), waiting longer after each
// failure. It ends with the window's process, and, where that mirrored a
// chat, first tells devcorner it is gone (`WindowGone`): a process that was
// killed says no end of its own, and its sockets' closing looks the same as
// a lost network. Only a process the helper finds gone here is said so.
//
// Plain JavaScript with Node's own fetch and WebSocket (Node 22 or later), no
// dependency, run by its path with no shell, so it runs alike on macOS,
// Linux and Windows. What it needs comes on standard input, so the token is
// never in its arguments: { base, token, conversation, cursors, computer }
// (this computer's id, which each Listen says as the held request does),
// `mirror`, the copy of the plugin that mirrors the window's chat while one
// does ({ generation }), which each Listen says so the socket keeps that chat
// online, and `pingMs`, which only a test sets, to hear silence sooner.
//
// Lines it prints:
//   {"connected": 2}              its sockets are open
//   {"connected": 1, "missing": 1}  one was refused as it opened: the others
//                                 hear, and it asks for them all again, a
//                                 few times (MISSING_TRIES), or until it
//                                 opens where it is the conversation's own
//   {"frame": {"wake": ..., ...}} a frame a socket was sent
//   {"down": "closed", "retry": ms}  it lost them, and tries again in ms
//   {"end": "refused"}            it stops (refused, gone, unsupported, or
//                                 no-mirror, the mirrored chat not kept online
//                                 by its socket): the module falls back to the
//                                 held request

/** How often each socket says "ping", which the store answers without waking. */
const PING_MS = 30_000;
/** A socket that has answered nothing for this many pings' time is taken as gone. */
const SILENT_PINGS = 2.5;
/** The first wait after a failure, doubled each time, with jitter, up to MAX_RETRY_MS. */
const FIRST_RETRY_MS = 1_000;
/**
 * The longest wait between tries. Nothing else listens for the window while
 * the helper is down (the module holds no request while it runs), so this
 * bounds how late a wake is told once devcorner is back.
 */
const MAX_RETRY_MS = 60_000;
/**
 * How many times in a row the sockets are asked for again because a session's
 * was refused while the others hear, each after twice the wait before, half a
 * minute in all: long enough for a store that restarts. After that a refused
 * one costs nothing more. The sockets are asked for again when the others
 * close or a `{claim}` comes, which the first wake that finds no socket sends
 * (`Hub.tellUnheard`) on the conversation's own socket. So that one, refused,
 * is asked for until it opens (`ownWait`): nothing else would ever say that it
 * may open again.
 */
const MISSING_TRIES = 5;
/** How many tries of the conversation's own socket are MAX_RETRY_MS apart at most: 5 to 10 minutes of them with the jitter, past any restart. */
const OWN_TRIES = 15;
/** The longest wait between two tries of it after those. */
const OWN_MAX_MS = 60 * 60_000;

/**
 * The wait before the next try of the conversation's own socket, refused
 * `missed` times in a row while the others hear: doubled up to MAX_RETRY_MS,
 * then, past OWN_TRIES, doubled again up to OWN_MAX_MS, so one refused for
 * good costs about one request an hour, and one let in again is asked for
 * within about the time it was refused.
 */
const ownWait = (missed) =>
  missed < OWN_TRIES
    ? Math.min(FIRST_RETRY_MS * 2 ** missed, MAX_RETRY_MS)
    : Math.min(MAX_RETRY_MS * 2 ** (missed - OWN_TRIES + 1), OWN_MAX_MS);
/** A connection that stayed up this long resets the wait. */
const STEADY_MS = 30_000;
/** How long devcorner may take to answer `Listen` or open a socket. */
const ASK_MS = 20_000;
/** How often the window's process is looked for. */
const GONE_MS = 2_000;
/** How long devcorner is told that the window's process is gone while it cannot be reached: past this its silence ended the turn there. */
const TELL_GONE_MS = 120_000;

const print = (line) => {
  try {
    process.stdout.write(`${JSON.stringify(line)}\n`);
  } catch {
    process.exit(0);
  }
};
/** What standard output's end does: it stops the helper at once, until `main` knows the window's process to look for. */
let unread = () => process.exit(0);
// The module reads standard output: once it is gone, so is the window.
process.stdout.on("error", () => unread());

/** Says why it stops, then stops once the line is written: a pipe may write later. */
const end = (why) => {
  try {
    process.stdout.write(`${JSON.stringify({ end: why })}\n`, () =>
      process.exit(1),
    );
  } catch {
    process.exit(1);
  }
  // Nothing more runs meanwhile.
  return new Promise(() => {});
};

/** The store a message id is from, its number left out: me-m, ra-m@rangojs. */
const storeOf = (id) => String(id).replace(/-m\d+/, "-m");

async function readInput() {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return JSON.parse(text);
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** A wait of up to `top` ms, at least half of it, so windows that lost devcorner together do not all come back at once. */
const spread = (top) => Math.round(top / 2 + Math.random() * (top / 2));

async function main() {
  if (typeof WebSocket !== "function" || typeof fetch !== "function")
    return end("no-websocket");
  let input;
  try {
    input = await readInput();
  } catch {
    return end("no-input");
  }
  const { base, token, conversation } = input;
  const computer =
    typeof input.computer === "string" && input.computer !== ""
      ? input.computer
      : null;
  if (!base || !token || !conversation) return end("no-input");
  const mirror = input.mirror ?? null;
  const ping =
    Number.isFinite(input.pingMs) && input.pingMs > 0 ? input.pingMs : PING_MS;
  // The newest id woken for in each store, sent with each Listen so a
  // socket that opens again gives no wake twice.
  const cursors = new Map(
    (Array.isArray(input.cursors) ? input.cursors : []).map((id) => [
      storeOf(id),
      id,
    ]),
  );
  // The window's parent: once it is gone (its Claude Code killed), so is
  // this helper, with no socket left open in its name. Windows keeps the
  // old ppid after the parent ends, so its being there is asked too.
  const parent = process.ppid;
  const orphaned = () => {
    if (process.ppid !== parent) return true;
    try {
      process.kill(parent, 0);
      return false;
    } catch (error) {
      return error?.code === "ESRCH";
    }
  };
  // A terminal that closes signals the helper with its window, which may end
  // without a word of its own then: the helper stays until it sees it gone.
  if (mirror !== null) process.on("SIGHUP", () => {});
  let leaving = false;
  /** Lets go of the sockets held now. */
  let letGo = () => {};
  /** Whether the window's process is gone, and the helper with it: once it told devcorner so, where the window mirrored a chat. */
  const over = () => {
    if (leaving) return true;
    if (!orphaned()) return false;
    leaving = true;
    letGo();
    const told = mirror === null ? Promise.resolve() : tellGone();
    void told.finally(() => process.exit(0));
    return true;
  };
  setInterval(over, GONE_MS);
  // A process that is killed closes its pipes just before it is gone.
  unread = () =>
    setTimeout(() => {
      if (!over()) process.exit(0);
    }, 100);
  let failures = 0;
  /** How many times the sockets were asked for again for one that was missing, since all of them last opened (`hold`). */
  let missed = 0;

  for (;;) {
    // Before each Listen too: one posted for a window that is gone would
    // mark its conversation heard.
    if (over()) return;
    const began = Date.now();
    const why = await connectOnce();
    if (over()) return;
    if (Date.now() - began >= STEADY_MS) failures = 0;
    let wait;
    if (typeof why === "number") {
      // devcorner is updating: as long as it said.
      wait = why;
    } else if (why === "claim" || why === "missing") {
      // The session the window works as changed, or a socket that was
      // missing has had its wait while the others heard: at once.
      wait = 0;
    } else {
      failures += 1;
      wait = spread(
        Math.min(FIRST_RETRY_MS * 2 ** (failures - 1), MAX_RETRY_MS),
      );
    }
    print({ down: typeof why === "number" ? "updating" : why, retry: wait });
    await sleep(wait);
  }

  /** Posts a hook event of the window's conversation. */
  function post(event) {
    return fetch(`${base}/mcp/hooks/claude-code`, {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${token}`,
        "content-type": "application/json",
        ...(process.env.DEVCORNER_LAUNCH && {
          "X-Devcorner-Launch": process.env.DEVCORNER_LAUNCH,
        }),
      },
      body: JSON.stringify({ ...event, session_id: conversation }),
      signal: AbortSignal.timeout(ASK_MS),
    });
  }

  /**
   * Tells devcorner that the window's process is gone, again while it cannot
   * be reached. It names the copy of the plugin that mirrored the chat, so a
   * word that comes once the session runs again ends nothing.
   */
  async function tellGone() {
    const until = Date.now() + TELL_GONE_MS;
    for (let top = FIRST_RETRY_MS; ; top = Math.min(top * 2, 10_000)) {
      try {
        const res = await post({ hook_event_name: "WindowGone", mirror });
        // Told, or refused for good: asking again changes nothing.
        if (res.status < 500 && res.status !== 408 && res.status !== 429)
          return;
      } catch {
        // Out of reach: tried again below.
      }
      const wait = spread(top);
      if (Date.now() + wait > until) return;
      await sleep(wait);
    }
  }

  /**
   * Asks for tickets, opens a socket with each, and holds them until one
   * closes or falls silent: answers why it stopped ("closed", "silent",
   * "claim", "missing", "failed"), or how long devcorner asked to be left (updating).
   * Ends the helper where devcorner refuses it.
   */
  async function connectOnce() {
    let res;
    try {
      res = await post({
        hook_event_name: "Listen",
        // Told that its conversation is not open, the module's held request
        // hears it too, and tells its start again.
        readsUnopened: true,
        ...(computer !== null ? { computer } : {}),
        ...(mirror !== null ? { mirror } : {}),
        ...(cursors.size > 0 ? { cursors: [...cursors.values()] } : {}),
      });
    } catch {
      return "failed";
    }
    // A devcorner older than `Listen` answers it with nothing.
    if (res.status === 204) return end("unsupported");
    // A refusal asking again would not change (signed out, revoked, a body
    // it cannot read): the module falls back to the held request, which
    // says why. Too many asks, or one that timed out, is tried again.
    if (
      res.status >= 400 &&
      res.status < 500 &&
      res.status !== 408 &&
      res.status !== 429
    )
      return end("refused");
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (res.status === 503 && body?.error === "updating") {
      const said = Number(res.headers.get("retry-after") ?? body.retryAfter);
      return (Number.isFinite(said) && said > 0 ? said : 5) * 1000;
    }
    if (!res.ok) return "failed";
    // devcorner knows no open conversation of this id: nothing to hold.
    if (body?.session === null) return end("gone");
    if (mirror !== null && body?.mirror !== true) return end("no-mirror");
    const urls = Array.isArray(body?.sockets) ? body.sockets : [];
    if (urls.length === 0) return "failed";
    return hold(urls);
  }

  /**
   * Holds a socket with each address until one that opened closes or falls
   * silent. While one is missing, refused as it opened, the others hear, and
   * all are asked for again after a wait that doubles each time ("missing"),
   * MISSING_TRIES times until all open, or for as long as the first is
   * refused, the conversation's: devcorner gives no address for a
   * session nothing would wake, so one it gave and refused was refused for a
   * moment, as by a store that restarts, and its mail would find no window
   * until something else closed the others. None opened is a failure, and so
   * is the conversation's refused while the window mirrors a chat: only that
   * one keeps the chat online and hears its page.
   */
  function hold(urls) {
    return new Promise((done) => {
      // Each open socket, with when it was last heard: each its own, so one
      // half-open is not kept alive by another's pongs.
      const sockets = new Map();
      // Every socket made, open or still opening: each is closed as the hold
      // ends, so one that opens later is not left beside the next hold's.
      const made = [];
      let settled = 0;
      /** Whether the conversation's own socket was refused. */
      let deaf = false;
      let over = false;
      let again;
      const finish = (why) => {
        if (over) return;
        over = true;
        clearInterval(ticker);
        clearTimeout(opening);
        clearTimeout(again);
        for (const ws of made) {
          try {
            ws.close(1000, "done");
          } catch {
            // Closed already.
          }
        }
        done(why);
      };
      letGo = () => finish("closed");
      // Each address is settled once: open, or refused before it opened.
      const opened = () => {
        if (++settled < urls.length) return;
        clearTimeout(opening);
        if (sockets.size === 0) return finish("failed");
        const missing = urls.length - sockets.size;
        print({ connected: sockets.size, ...(missing > 0 ? { missing } : {}) });
        if (missing === 0) {
          missed = 0;
          return;
        }
        if (missed >= MISSING_TRIES && !deaf) return;
        const wait = ownWait(missed);
        missed += 1;
        again = setTimeout(() => finish("missing"), spread(wait));
      };
      const opening = setTimeout(() => finish("failed"), ASK_MS);
      const ticker = setInterval(() => {
        const now = Date.now();
        for (const [ws, heard] of sockets) {
          if (now - heard > ping * SILENT_PINGS) return finish("silent");
          try {
            ws.send("ping");
          } catch {
            return finish("closed");
          }
        }
      }, ping);
      for (const url of urls) {
        let ws;
        const own = url === urls[0];
        try {
          ws = new WebSocket(url);
        } catch {
          deaf ||= own;
          opened();
          continue;
        }
        made.push(ws);
        // "opening", then "open", or "left" when refused as it opened.
        let state = "opening";
        ws.addEventListener("open", () => {
          if (over) return;
          state = "open";
          sockets.set(ws, Date.now());
          opened();
        });
        ws.addEventListener("message", (event) => {
          if (over) return;
          sockets.set(ws, Date.now());
          if (typeof event.data !== "string" || event.data === "pong") return;
          let frame;
          try {
            frame = JSON.parse(event.data);
          } catch {
            return;
          }
          if (frame === null || typeof frame !== "object") return;
          if (typeof frame.wake === "string" && typeof frame.id === "string") {
            cursors.set(storeOf(frame.id), frame.id);
            // Said back, so the store records the wake as reaching this
            // window; one sent into a socket that had died is given again.
            try {
              ws.send(JSON.stringify({ woke: frame.id }));
            } catch {
              // Closing: the next socket is given it again.
            }
          }
          print({ frame });
          // The session the window works as changed: the sockets it waits
          // on may be other ones now, so it asks for them again.
          if (typeof frame.claim === "string") finish("claim");
        });
        const gone = () => {
          if (over) return;
          if (state === "open") return finish("closed");
          if (state === "left") return;
          if (mirror !== null && own) return finish("failed");
          state = "left";
          deaf ||= own;
          opened();
        };
        ws.addEventListener("close", gone);
        ws.addEventListener("error", gone);
      }
    });
  }
}

main().catch(() => end("failed"));
