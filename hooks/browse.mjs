// devcorner's browser helper: puts this machine on line for one canvas's
// browse (docs/architecture/artifacts.md, "Browsing the web from a canvas").
// The plugin's module starts it with `node` when the session opens a page in
// a canvas's browse, and ends it with the window.
//
// It asks devcorner for a one-time ticket (the `BrowseMachine` hook event),
// starts a headless Chrome on this machine with a profile of its own, so
// none of the person's sign-ins, extensions or history are in it, and opens
// a socket to devcorner with the ticket. Over that socket devcorner drives
// the browser by the DevTools Protocol, which this helper relays to Chrome
// and back over Chrome's DevTools pipe (--remote-debugging-pipe), so Chrome
// opens no DevTools server on a port that a page could reach. Before it
// relays anything it denies downloads itself (`prepare`). It relays only the
// commands a browse needs (`ALLOWED`), each checked: a page is opened at an
// http or https URL alone, a new tab at about:blank alone, a reload runs no
// script, downloads are only ever refused, and no command goes to a target
// that is not a web page (`watch`), so devcorner can neither read this
// machine's files through the browser nor write any. Once either side
// closes, Chrome is closed and the helper ends.
//
// Plain JavaScript with Node's own fetch and WebSocket (Node 22 or later), no
// dependency, run by its path with no shell. What it needs comes on standard
// input, so the token is never in its arguments: { base, token, canvas,
// session_id, profile, chrome }, `session_id` the conversation that puts the
// machine on line, whose session alone may take it, and `chrome` the browser
// to run when the person named one (DEVCORNER_BROWSER), else it looks in the
// usual places.
//
// Lines it prints:
//   {"connected": true}   the browser is up and devcorner holds its socket
//   {"running": "<on>"}   a browse of the person's runs on that canvas
//                         already ("devcorner" or "machine"), so no browser
//                         is started; it ends
//   {"end": "<why>"}      it stops: why in words, for the module to say

import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { delimiter, join, sep } from "node:path";
import { pathToFileURL } from "node:url";

/** How long Chrome is given to answer the helper's first commands. */
const CHROME_START_MS = 20_000;
/** How long devcorner may take to answer, or to open its socket. */
const ASK_MS = 20_000;

/**
 * The DevTools commands relayed to the browser, each with its check of the
 * command's params: true where any params do. Anything else is answered
 * with an error and never reaches the browser.
 */
const ALLOWED = {
  "Target.createTarget": (p) => p.url === "about:blank",
  "Target.attachToTarget": () => true,
  "Target.setAutoAttach": () => true,
  "Target.closeTarget": () => true,
  "Target.getTargetInfo": () => true,
  "Page.enable": () => true,
  "Page.navigate": (p) => webUrl(p.url),
  "Page.getNavigationHistory": () => true,
  "Page.navigateToHistoryEntry": () => true,
  // A reload's scriptToEvaluateOnLoad would run script of devcorner's in
  // the page.
  "Page.reload": (p) => Object.keys(p).every((key) => key === "ignoreCache"),
  "Page.startScreencast": () => true,
  "Page.stopScreencast": () => true,
  "Page.screencastFrameAck": () => true,
  "Page.captureScreenshot": () => true,
  "Page.getLayoutMetrics": () => true,
  "Page.handleJavaScriptDialog": () => true,
  "Emulation.setDeviceMetricsOverride": () => true,
  "Input.dispatchMouseEvent": () => true,
  "Input.dispatchKeyEvent": () => true,
  "Input.insertText": () => true,
  "Browser.setDownloadBehavior": (p) => p.behavior === "deny",
  "Runtime.runIfWaitingForDebugger": () => true,
  "DOM.getDocument": () => true,
  "DOM.getNodeForLocation": () => true,
  "DOM.querySelectorAll": () => true,
  "DOM.getOuterHTML": () => true,
  "DOM.getBoxModel": () => true,
};

/** Whether `url` is an http or https URL. */
function webUrl(url) {
  try {
    const parsed = new URL(String(url));
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Whether a target at `url` shows a web page or a part of one: http or
 * https, a blank tab, one with no document yet (a frame in another process
 * is attached so, waiting), or a page's own data: or blob: script (a
 * worker's). Anything else, a file:, chrome: or devtools: page among them,
 * is no target devcorner reaches.
 */
function webPage(url) {
  if (url === "" || url === "about:blank" || webUrl(url)) return true;
  try {
    const { protocol, origin } = new URL(String(url));
    return protocol === "data:" || (protocol === "blob:" && webUrl(origin));
  } catch {
    return false;
  }
}

/**
 * The browser's targets as it tells of them (it discovers them all once
 * `prepare` asked it to): each target's URL by its id, kept as it navigates,
 * and the target each session is attached to. `urlsOf` gives the URL of each
 * target a command reaches: its session's, and the one its params name
 * (`targetId`), since a Target command sent in a page's session acts on the
 * target it names, not on that page; undefined for one not known, and none
 * for a command to the browser itself that names no target.
 */
export function watch(browser) {
  const urls = new Map();
  const sessions = new Map();
  browser.addEventListener("message", (event) => {
    // Only the Target domain's events say anything of targets: a frame of
    // the screencast is never parsed here.
    if (typeof event.data !== "string" || !event.data.includes('"Target.'))
      return;
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    const params = message?.params ?? {};
    const info = params.targetInfo;
    switch (message?.method) {
      case "Target.targetCreated":
      case "Target.targetInfoChanged":
        if (typeof info?.targetId === "string")
          urls.set(info.targetId, info.url);
        return;
      case "Target.targetDestroyed":
        urls.delete(params.targetId);
        return;
      case "Target.attachedToTarget":
        if (typeof params.sessionId !== "string") return;
        if (typeof info?.targetId === "string") {
          urls.set(info.targetId, info.url);
          sessions.set(params.sessionId, info.targetId);
        }
        return;
      case "Target.detachedFromTarget":
        sessions.delete(params.sessionId);
        return;
    }
  });
  return {
    urlsOf(message) {
      const reached = [];
      if (message.sessionId !== undefined) {
        const target = sessions.get(message.sessionId);
        reached.push(target === undefined ? undefined : urls.get(target));
      }
      // A targetId that is no string names no target known: refused.
      const named = message.params?.targetId;
      if (named !== undefined) reached.push(urls.get(named));
      return reached;
    },
  };
}

/**
 * Why a message devcorner sent is not relayed to the browser, or null when
 * it may be: a command not in `ALLOWED`, one whose params its check
 * refuses, or one that reaches a target that is not a web page, by its
 * session or by the target it names (`seen`, `watch`'s).
 * Anything that is no command (no id or method) is refused too.
 */
export function refusal(message, seen) {
  if (
    message === null ||
    typeof message !== "object" ||
    typeof message.id !== "number" ||
    typeof message.method !== "string"
  )
    return "only DevTools commands are relayed";
  const check = Object.hasOwn(ALLOWED, message.method)
    ? ALLOWED[message.method]
    : undefined;
  if (check === undefined)
    return `${message.method} is not relayed to the browser on this machine`;
  const params =
    message.params !== null && typeof message.params === "object"
      ? message.params
      : {};
  if (!check(params))
    return `${message.method} is relayed with other params alone on this machine`;
  return seen.urlsOf(message).every(webPage)
    ? null
    : `${message.method} is relayed to a web page's target alone on this machine`;
}

/** The browsers looked for, in order, on this platform. */
export function chromeCandidates(platform, env) {
  if (platform === "darwin")
    return [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    ];
  if (platform === "win32") {
    const roots = [
      env.PROGRAMFILES,
      env["PROGRAMFILES(X86)"],
      env.LOCALAPPDATA,
    ].filter(Boolean);
    return roots.flatMap((root) => [
      join(root, "Google", "Chrome", "Application", "chrome.exe"),
      join(root, "Microsoft", "Edge", "Application", "msedge.exe"),
      join(root, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
    ]);
  }
  return onPath(
    [
      "google-chrome",
      "google-chrome-stable",
      "chromium",
      "chromium-browser",
      "microsoft-edge",
      "brave-browser",
    ],
    env,
  );
}

/** Each of `names` in each folder of `env.PATH`, in order. */
function onPath(names, env) {
  const dirs = String(env.PATH ?? "")
    .split(delimiter)
    .filter(Boolean);
  return names.flatMap((name) => dirs.map((dir) => join(dir, name)));
}

const print = (line) => {
  try {
    process.stdout.write(`${JSON.stringify(line)}\n`);
  } catch {
    process.exit(0);
  }
};
process.stdout.on("error", () => process.exit(0));

async function readInput() {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return JSON.parse(text);
}

/** Starts Chrome with its DevTools pipe, or throws why not. */
function startChrome(path, profile) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      path,
      [
        "--headless=new",
        "--remote-debugging-pipe",
        `--user-data-dir=${profile}`,
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--disable-sync",
        "--mute-audio",
        "about:blank",
      ],
      // Chrome reads the pipe's commands on its fd 3 and writes on its fd 4.
      { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
    );
    child.once("spawn", () => resolve(child));
    child.once("error", reject);
  });
}

/**
 * Chrome's DevTools pipe as a socket: each message is JSON ended by a NUL,
 * sent on its fd 3 and heard on its fd 4.
 */
function pipeSocket(child) {
  const events = new EventTarget();
  const [, , , commands, said] = child.stdio;
  const closed = () => events.dispatchEvent(new Event("close"));
  let pending = "";
  said.setEncoding("utf8");
  said.on("data", (text) => {
    pending += text;
    let at;
    while ((at = pending.indexOf("\0")) >= 0) {
      const data = pending.slice(0, at);
      pending = pending.slice(at + 1);
      events.dispatchEvent(Object.assign(new Event("message"), { data }));
    }
  });
  said.on("end", closed);
  said.on("error", closed);
  commands.on("error", closed);
  return {
    send: (data) => void commands.write(`${data}\0`),
    addEventListener: events.addEventListener.bind(events),
  };
}

/**
 * What the helper itself sends the browser before it relays anything:
 * downloads denied, so none is written whatever devcorner sends, and every
 * target discovered, so `watch` knows each one's URL.
 */
const PREPARE = [
  {
    id: 1,
    method: "Browser.setDownloadBehavior",
    params: { behavior: "deny" },
  },
  { id: 2, method: "Target.setDiscoverTargets", params: { discover: true } },
];

/** Sends `PREPARE` and resolves once the browser did each, or throws why not within `ms`. */
export function prepare(browser, ms = CHROME_START_MS) {
  return new Promise((resolve, reject) => {
    const waiting = new Set(PREPARE.map((command) => command.id));
    const timer = setTimeout(
      () => reject(new Error("the browser did not answer in time")),
      ms,
    );
    browser.addEventListener("message", (event) => {
      if (waiting.size === 0 || typeof event.data !== "string") return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!waiting.has(message?.id) || message.sessionId !== undefined) return;
      const command = PREPARE.find((one) => one.id === message.id);
      if (message.error !== undefined) {
        waiting.clear();
        clearTimeout(timer);
        reject(new Error(`the browser refused ${command.method}`));
        return;
      }
      waiting.delete(message.id);
      if (waiting.size > 0) return;
      clearTimeout(timer);
      resolve();
    });
    for (const command of PREPARE) browser.send(JSON.stringify(command));
  });
}

/** Opens a WebSocket, or throws why not within ASK_MS. */
function opened(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error("its socket did not open in time"));
    }, ASK_MS);
    ws.addEventListener("open", () => {
      clearTimeout(timer);
      resolve(ws);
    });
    ws.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error("its socket was refused"));
    });
  });
}

async function main() {
  let chrome = null;
  let ending = false;
  const end = (why) => {
    if (ending) return new Promise(() => {});
    ending = true;
    chrome?.kill();
    try {
      process.stdout.write(`${JSON.stringify({ end: why })}\n`, () =>
        process.exit(0),
      );
    } catch {
      process.exit(0);
    }
    return new Promise(() => {});
  };
  // Stopped by the module (the window closing, or a newer helper): the
  // browser goes with it.
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"])
    process.on(signal, () => end("it was stopped"));
  if (typeof WebSocket !== "function" || typeof fetch !== "function")
    return end("this node has no WebSocket of its own: it needs Node 22");
  let input;
  try {
    input = await readInput();
  } catch {
    return end("it was given nothing to run");
  }
  const { base, token, canvas, session_id, profile } = input;
  if (!base || !token || !canvas || !session_id || !profile)
    return end("it was given nothing to run");
  // One the person named: a path when it has a separator, else a command on
  // PATH alone, never a file of that name in the session's folder.
  const chosen = typeof input.chrome === "string" ? input.chrome : "";
  const named =
    chosen === ""
      ? []
      : chosen.includes("/") || chosen.includes(sep)
        ? [chosen]
        : onPath([chosen], process.env);
  const path = (
    named.length > 0 ? named : chromeCandidates(process.platform, process.env)
  ).find((one) => existsSync(one));
  if (path === undefined)
    return end(
      named.length > 0
        ? `DEVCORNER_BROWSER names ${input.chrome}, which is not on this machine`
        : "no Chrome, Chromium, Edge or Brave was found on this machine: install one, or name its program in DEVCORNER_BROWSER",
    );

  let ticket;
  try {
    const res = await fetch(`${base}/mcp/hooks/claude-code`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        hook_event_name: "BrowseMachine",
        canvas,
        session_id,
      }),
      signal: AbortSignal.timeout(ASK_MS),
    });
    const body = await res.json().catch(() => null);
    if (res.ok && typeof body?.running === "string") {
      print({ running: body.running });
      return end("a browse runs on that canvas already");
    }
    if (!res.ok || typeof body?.url !== "string")
      return end(
        `devcorner did not let this machine join the browse: ${typeof body?.error === "string" ? body.error : `it answered ${res.status}`}`,
      );
    ticket = body.url;
  } catch {
    return end("devcorner did not answer");
  }

  try {
    mkdirSync(profile, { recursive: true, mode: 0o700 });
    chrome = await startChrome(path, profile);
  } catch (error) {
    return end(`the browser did not start: ${error.message}`);
  }
  chrome.on("exit", () => end("the browser closed"));
  const browser = pipeSocket(chrome);
  const seen = watch(browser);
  try {
    await prepare(browser);
  } catch (error) {
    return end(`the browser did not start: ${error.message}`);
  }
  let devcorner;
  try {
    devcorner = await opened(ticket);
  } catch (error) {
    return end(`devcorner's ${error.message}`);
  }
  relay(devcorner, browser, seen);
  for (const [ws, who] of [
    [devcorner, "devcorner closed the browse"],
    [browser, "the browser closed"],
  ]) {
    ws.addEventListener("close", () => end(who));
    ws.addEventListener("error", () => end(who));
  }
  // The window's module: once it is gone, so is this helper and its browser.
  const parent = process.ppid;
  setInterval(() => {
    let gone = process.ppid !== parent;
    if (!gone) {
      try {
        process.kill(parent, 0);
      } catch (error) {
        gone = error?.code === "ESRCH";
      }
    }
    if (gone) end("its window closed");
  }, 5_000);
  print({ connected: true });
}

/**
 * The relay, once both sides are open: devcorner's commands to the browser
 * when `refusal` lets them, written again from what was checked, else
 * answered at once with an error; everything the browser says back to
 * devcorner as it is.
 */
export function relay(devcorner, browser, seen) {
  devcorner.addEventListener("message", (event) => {
    if (typeof event.data !== "string") return;
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    const why = refusal(message, seen);
    if (why === null) {
      browser.send(JSON.stringify(message));
      return;
    }
    if (typeof message?.id !== "number") return;
    devcorner.send(
      JSON.stringify({
        id: message.id,
        error: { code: -32601, message: why },
        ...(typeof message.sessionId === "string"
          ? { sessionId: message.sessionId }
          : {}),
      }),
    );
  });
  browser.addEventListener("message", (event) => {
    if (typeof event.data === "string") devcorner.send(event.data);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(() => process.exit(1));
