/**
 * Whether the site is running well, as the Admin page shows it: how long the
 * server has been up, the health check's facts, the last hour's requests and
 * the latest errors nothing caught. The record covers the time since the
 * server last started, and the page says so.
 */
import { Glyph } from "@/components/pixel-glyph";
import { formatDuration, formatUptime } from "@/lib/admin-health-view";
import { cn } from "@/lib/utils";
import type { AdminHealth } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FACT = "bg-background px-3 py-3";
const VALUE = "mt-1 text-base font-bold text-foreground";
const NOTE = "text-[13px] leading-snug text-ink-soft";

/** A fact with a mark beside it: an amber cell for a good finding, an Error Ink one for a bad. */
function Mark({ ok }: { ok: boolean }) {
  return <span aria-hidden="true" className={cn("inline-block size-3 shrink-0", ok ? "bg-amber" : "bg-destructive")} />;
}

function Check({ label, ok, good, bad }: { label: string; ok: boolean; good: string; bad: string }) {
  return (
    <li className="flex items-center gap-2">
      <Mark ok={ok} />
      <span className={LABEL}>{label}</span>
      <span className="text-[15px] text-foreground">{ok ? good : bad}</span>
    </li>
  );
}

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/** The latest errors nothing caught, newest first, or a line that says there are none. */
export function ErrorList({ errors }: { errors: AdminHealth["errors"] }) {
  if (errors.length === 0) {
    return <p className={NOTE}>No request has failed since the server started.</p>;
  }
  return (
    <ul className="divide-y-2 divide-border border-2 border-border">
      {errors.slice(0, 10).map((error, index) => (
        <li key={`${error.at}-${index}`} className="px-3 py-2">
          <p className="break-all text-[15px] font-bold text-foreground">
            <span className="text-ink-soft">{timeOf(error.at)}</span> {error.method} {error.path}
          </p>
          <p className="break-words text-[13px] leading-snug text-destructive">{error.message}</p>
        </li>
      ))}
    </ul>
  );
}

export function RunningWell({ health }: { health: AdminHealth }) {
  const { checks, requests } = health;
  const healthy = checks.database === "ok";

  return (
    <div className="mt-6" data-testid="admin-running-well">
      <h3 className="font-display text-2xl leading-none md:text-3xl">Running well</h3>

      <div className="mt-4 grid grid-cols-2 gap-0.5 bg-border md:grid-cols-4">
        <div className={FACT}>
          <p className={LABEL}>Up for</p>
          <p className={VALUE}>{formatUptime(health.uptimeSeconds)}</p>
        </div>
        <div className={FACT}>
          <p className={LABEL}>Last hour</p>
          <p className={VALUE}>
            {requests.lastHour.answered} answered
            {requests.lastHour.failed > 0 ? (
              <span className="text-destructive"> · {requests.lastHour.failed} failed</span>
            ) : null}
            {requests.lastHour.refused > 0 ? <span className="text-ink-soft"> · {requests.lastHour.refused} refused</span> : null}
          </p>
        </div>
        <div className={FACT}>
          <p className={LABEL}>Average answer</p>
          <p className={VALUE}>{requests.lastHour.answered + requests.lastHour.refused + requests.lastHour.failed === 0 ? "No requests" : formatDuration(requests.averageMs)}</p>
        </div>
        <div className={FACT}>
          <p className={LABEL}>Kept in the record</p>
          <p className={VALUE}>{requests.total} requests</p>
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2" aria-label="Health check">
        <Check label="Server" ok good="Answering" bad="Answering" />
        <Check
          label="Database"
          ok={healthy}
          good="Answering"
          bad="Not answering. Saves will fail until it is back."
        />
        <Check
          label="Model"
          ok={checks.ai === "configured"}
          good="Configured"
          bad="Not configured. Nothing on the site needs it yet."
        />
      </ul>

      {requests.slowest.length > 0 ? (
        <div className="mt-5">
          <h4 className={LABEL}>Slowest requests of the last hour</h4>
          <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {requests.slowest.map((request, index) => (
              <li key={`${request.at}-${index}`} className="flex items-center justify-between gap-3 text-[15px]">
                <span className="min-w-0 break-all">
                  <span className="text-ink-soft">{request.method}</span> {request.path}
                  {request.status >= 400 ? <span className="text-destructive"> · {request.status}</span> : null}
                </span>
                <span className="shrink-0 text-ink-soft">{formatDuration(request.ms)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5">
        <h4 className={LABEL}>Latest errors</h4>
        <div className="mt-2">
          <ErrorList errors={health.errors} />
        </div>
      </div>

      <p className="mt-4 flex items-start gap-2 text-[13px] leading-relaxed text-ink-faint">
        <span aria-hidden="true" className="mt-0.5 shrink-0">
          <Glyph name="seasons" />
        </span>
        <span>
          The record is held by the running server, so it covers the time since the server last started. It keeps a
          request&rsquo;s method, path, status and time, and never its headers, its query or its body.
        </span>
      </p>
    </div>
  );
}
