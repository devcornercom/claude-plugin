// The held-request path for a native interactive thread. Claude Code uses
// the same wire contract over its own hibernating socket instead.
import { waitEvent } from "./events";
import { readHeld, backoff } from "./wire";
import { withCursor } from "./wakes";

type Mirror = { generation: string; turn: string | null };
interface Listener {
  sessionId: string;
  owns(): boolean;
  /** The local client's own readiness check: no request to devcorner. */
  ready(): Promise<"available" | "idle" | "busy" | "unavailable">;
  inspect(): Promise<string | null | undefined>;
  submit(
    key: string,
  ): Promise<"busy" | "duplicate" | "queued" | "uncertain" | "unavailable">;
  post(body: ReturnType<typeof waitEvent>): Promise<unknown>;
  pause(ms: number): Promise<unknown>;
  mirror?(): Mirror | null;
  page?(generation: string): void;
  /** Once, after the first local readiness check answered. */
  started?(): void;
  /** After each Status devcorner answered following a start or an outage. */
  connected?(): void;
  offline?(): void;
  rejected?(): Promise<void>;
  /** An adapter's own retryable failure, such as a lock another hook holds. */
  transient?(error: unknown): boolean;
}

function transient(client: Listener, error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  return (
    client.transient?.(error) === true ||
    error instanceof TypeError ||
    error instanceof SyntaxError ||
    (error instanceof Error && error.name === "TimeoutError") ||
    status === 408 ||
    status === 429 ||
    (status !== undefined && status >= 500)
  );
}

/**
 * Never promote a notification into a prompt. Re-read delivery state after
 * a change, reconnect or busy turn. A hook could have delivered it already.
 *
 * A failure before the first local readiness check ends the listener, so a
 * hook that waits on `started` hears of it at once; after it, a transient
 * failure is retried at a limited rate however long devcorner is away. It
 * resolves to the message of the failure that stopped it, if one did.
 */
export async function listenForMail(
  client: Listener,
): Promise<string | undefined> {
  let failures = 0;
  let cursors: string[] = [];
  let aside: string | null = null;
  let started = false;
  let connected = false;
  let changed = true;
  let busy = 0;
  while (client.owns()) {
    const start = Date.now();
    try {
      const state = await client.ready();
      if (!client.owns() || state === "unavailable") return;
      if (!started) {
        started = true;
        client.started?.();
      }
      // A tool or Stop hook can hand this over while the thread works.
      // Retry the local readiness check only, then revalidate with DC.
      if (changed && state === "busy") {
        await client.pause(backoff(++busy, 1000, 15_000));
        continue;
      }
      busy = 0;
      const key = changed ? await client.inspect() : null;
      if (!client.owns()) return;
      if (changed && !connected) {
        connected = true;
        client.connected?.();
      }
      if (key) {
        const result = await client.submit(key);
        if (!client.owns() || result === "unavailable") return;
        // A lost queue acknowledgement may already have started a turn.
        // The adapter retains the lease until a prompt confirms delivery.
        if (result !== "duplicate" && result !== "uncertain") {
          // The answer that led here was no failure, however quick: `submit`
          // queues one key once, so words nobody takes still slow it.
          if (result === "queued") failures = 0;
          await client.pause(1000);
          continue;
        }
      }
      const mirror = client.mirror?.() ?? null;
      const event = waitEvent({
        sessionId: client.sessionId,
        timeout: 50_000,
        cursor: undefined,
        cursors,
        aside,
        mirror,
      });
      const reply = readHeld(JSON.stringify(await client.post(event)));
      if (!client.owns() || reply.kind === "failed") return;
      changed = reply.kind !== "empty";
      if (reply.kind === "chat" && mirror) client.page?.(mirror.generation);
      if (reply.kind === "not-live") aside = reply.session;
      if (reply.kind === "claim") aside = null;
      if (reply.kind === "wake" || reply.kind === "notice")
        cursors = withCursor(cursors, reply.id);
      failures =
        Date.now() - start < 500 && reply.kind !== "wake" ? failures + 1 : 0;
    } catch (error) {
      changed = true;
      // The transport can cancel the listener as soon as it sees a 401.
      // Still let the adapter clear the specific rejected grant.
      if ((error as { status?: number } | null)?.status === 401)
        await client.rejected?.();
      if (!client.owns() || !started) return;
      if (!transient(client, error))
        return error instanceof Error ? error.message : String(error);
      if (connected) client.offline?.();
      connected = false;
      failures++;
    }
    await client.pause(failures ? backoff(failures, 1000, 30_000) : 100);
  }
}
