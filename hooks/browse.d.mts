// The types of what hooks/browse.mjs exports, for its tests.

/** A socket as the relay uses one: a WebSocket, or Chrome's DevTools pipe. */
export interface RelaySocket {
  send(data: string): void;
  addEventListener(type: "message", listener: (event: Event) => void): void;
}

/** What `watch` knows of the browser's targets. */
export interface SeenTargets {
  urlsOf(message: {
    sessionId?: unknown;
    params?: { targetId?: unknown };
  }): (string | undefined)[];
}

export function watch(browser: RelaySocket): SeenTargets;
export function refusal(message: unknown, seen: SeenTargets): string | null;
export function prepare(browser: RelaySocket, ms?: number): Promise<void>;
export function chromeCandidates(
  platform: string,
  env: Record<string, string | undefined>,
): string[];
export function relay(
  devcorner: RelaySocket,
  browser: RelaySocket,
  seen: SeenTargets,
): void;
