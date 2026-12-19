/**
 * The record of what the API was asked and how it answered, held in memory.
 * It covers the time since the server last started, and nothing else keeps
 * it: no table, and so nothing to clean up. Errors are also printed to the
 * server's own log, which keeps them beyond a restart.
 *
 * Only the method, the path, the status and the time are kept. Headers, the
 * query string and the body are never read here, so an owner key, a session
 * or an email cannot be caught in the record.
 */
import type { Context, MiddlewareHandler } from "hono";

/** One request as the record keeps it. */
export type RecordedRequest = {
  /** When the request was answered, in milliseconds since the epoch. */
  at: number;
  method: string;
  /** The path without its query string. */
  path: string;
  status: number;
  /** How long the answer took, in milliseconds. */
  ms: number;
};

/** A request that ended in an error nothing caught. */
export type RecordedError = RecordedRequest & {
  /** The error's message, or the name of what was thrown. */
  message: string;
};

const REQUESTS_KEPT = 1000;
const ERRORS_KEPT = 200;
const HOUR_MS = 3_600_000;

export type RecordSnapshot = {
  /** When the server started. */
  startedAt: string;
  /** For how long the server has been running, in seconds. */
  uptimeSeconds: number;
  requests: {
    /** Every request still in the record, which keeps the latest thousand. */
    total: number;
    /** The last hour, by how the request ended. */
    lastHour: {
      /** Answered with a status under 400. */
      answered: number;
      /** Refused with a status from 400 to 499. */
      refused: number;
      /** Failed with a status of 500 or more. */
      failed: number;
    };
    /** The average time of the last hour's requests, in milliseconds, or 0 with none. */
    averageMs: number;
    /** The five slowest requests of the last hour, slowest first. */
    slowest: RecordedRequest[];
  };
  /** The latest errors nothing caught, newest first. */
  errors: RecordedError[];
};

export interface RequestRecord {
  /** When the server started. */
  readonly startedAt: Date;
  /** The middleware that notes every request it wraps, once it is answered. */
  middleware: MiddlewareHandler;
  /**
   * Notes a request that ended in an error nothing caught. The middleware
   * around it then leaves the request alone, so it is counted once.
   */
  fail(c: Context, error: unknown): void;
  /** The record's figures, as the Admin page shows them. */
  snapshot(now?: Date): RecordSnapshot;
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  return "An error that is neither an Error nor a string was thrown.";
}

export function createRequestRecord(startedAt: Date = new Date()): RequestRecord {
  const requests: RecordedRequest[] = [];
  const errors: RecordedError[] = [];
  /** When the request in each context began. A context leaves the map as soon as it is noted. */
  const began = new WeakMap<object, number>();

  function note(c: Context, status: number, message?: string): void {
    const start = began.get(c);
    if (start === undefined) return;
    began.delete(c);

    const method = c.req.method;
    const path = c.req.path;
    const at = Date.now();
    const ms = Math.round((performance.now() - start) * 10) / 10;
    requests.push({ at, method, path, status, ms });
    if (requests.length > REQUESTS_KEPT) requests.splice(0, requests.length - REQUESTS_KEPT);
    if (message !== undefined) {
      errors.push({ at, method, path, status, ms, message });
      if (errors.length > ERRORS_KEPT) errors.splice(0, errors.length - ERRORS_KEPT);
    }
  }

  return {
    startedAt,
    middleware: async (c, next) => {
      began.set(c, performance.now());
      await next();
      note(c, c.res.status);
    },
    fail(c, error) {
      note(c, 500, messageOf(error));
    },
    snapshot(now = new Date()) {
      const since = now.getTime() - HOUR_MS;
      const lastHour = requests.filter((request) => request.at >= since);
      const average =
        lastHour.length === 0 ? 0 : lastHour.reduce((sum, request) => sum + request.ms, 0) / lastHour.length;

      return {
        startedAt: startedAt.toISOString(),
        uptimeSeconds: Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000)),
        requests: {
          total: requests.length,
          lastHour: {
            answered: lastHour.filter((request) => request.status < 400).length,
            refused: lastHour.filter((request) => request.status >= 400 && request.status < 500).length,
            failed: lastHour.filter((request) => request.status >= 500).length,
          },
          averageMs: Math.round(average * 10) / 10,
          slowest: [...lastHour].sort((first, second) => second.ms - first.ms).slice(0, 5),
        },
        errors: [...errors].reverse(),
      };
    },
  };
}
