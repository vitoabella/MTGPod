/**
 * Every pod of the site for the administrator: finding one by its name or
 * its address, opening its page, and hiding it from the board of pods. Hiding
 * is the only power the administrator has over a pod, and the page says so.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";

import { SectionHeading } from "@/components/section-heading";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { PODS_BOARD_NAME } from "@/lib/leaderboard-view";
import { podPath } from "@/lib/pod-view";
import { playSaveChime } from "@/lib/sound";
import { LIMITS, type AdminPod } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const TAG = "border-2 border-border px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft";

type Status = "loading" | "ready" | "error";

function figure(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function dateOf(iso: string | null): string {
  return iso ? new Date(`${iso}T12:00:00`).toLocaleDateString() : "None yet";
}

function PodRow({
  pod,
  changing,
  onChange,
}: {
  pod: AdminPod;
  changing: boolean;
  onChange: (hidden: boolean) => void;
}) {
  return (
    <li className="p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={podPath(pod.name)}
            className="break-words font-display text-2xl leading-none hover:underline hover:underline-offset-4 md:text-3xl"
          >
            {pod.name}
          </Link>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className={TAG}>{pod.isPrivate ? "Private" : "Public"}</span>
            {pod.hidden ? (
              <span className={`${TAG} border-amber text-foreground`}>Hidden from the board</span>
            ) : null}
          </div>
        </div>
        <Button
          variant="pixel-outline"
          size="lg"
          className="h-11 px-4 md:h-10"
          disabled={changing}
          aria-pressed={pod.hidden}
          onClick={() => onChange(!pod.hidden)}
        >
          {changing ? "Saving…" : pod.hidden ? "Show on the board" : "Hide from the board"}
        </Button>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-[15px] sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className={LABEL}>Address</dt>
          <dd className="break-all">{podPath(pod.name)}</dd>
        </div>
        <div>
          <dt className={LABEL}>Roster</dt>
          <dd>{figure(pod.players, "name")}</dd>
        </div>
        <div>
          <dt className={LABEL}>Games</dt>
          <dd>{figure(pod.games, "game")}</dd>
        </div>
        <div>
          <dt className={LABEL}>Trophies</dt>
          <dd>{figure(pod.trophies, "trophy", "trophies")}</dd>
        </div>
        <div>
          <dt className={LABEL}>Created</dt>
          <dd>{dateOf(pod.createdAt.slice(0, 10))}</dd>
        </div>
        <div>
          <dt className={LABEL}>Last game</dt>
          <dd>{dateOf(pod.lastPlayedOn)}</dd>
        </div>
      </dl>
    </li>
  );
}

export function PodsSection() {
  const [query, setQuery] = useState("");
  /** The text that was searched for, so the list says what it shows. */
  const [searched, setSearched] = useState("");
  const [status, setStatus] = useState<Status>("loading");
  const [pods, setPods] = useState<AdminPod[]>([]);
  const [error, setError] = useState("");
  const [changing, setChanging] = useState<string | null>(null);
  const [changeError, setChangeError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setError("");

    void api
      .getAdminPods(searched, controller.signal)
      .then((answer) => {
        if (controller.signal.aborted) return;
        setPods(answer.pods);
        setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(messageForError(caught));
        setStatus("error");
      });

    return () => controller.abort();
  }, [searched, reload]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearched(query.trim());
  }

  async function setHidden(pod: AdminPod, hidden: boolean) {
    if (changing !== null) return;

    setChanging(pod.name);
    setChangeError("");
    try {
      const changed = await api.setPodHidden(pod.name, hidden);
      playSaveChime();
      setPods((current) => current.map((entry) => (entry.name === changed.name ? changed : entry)));
    } catch (caught) {
      setChangeError(
        isApiRequestError(caught) && caught.status === 404
          ? "That pod is no longer there. Search again."
          : messageForError(caught),
      );
    } finally {
      setChanging(null);
    }
  }

  return (
    <section aria-labelledby="admin-pods-heading" className="mt-10 border-t-2 border-border pt-8">
      <SectionHeading id="admin-pods-heading">Pods</SectionHeading>
      <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-ink-soft">
        Every pod of the site. A hidden pod is left out of {PODS_BOARD_NAME} and out of how many pods hold each trophy;
        its page, its games and its trophies stay as they are, and its owners are told why it is not on the board.
      </p>

      <form onSubmit={search} noValidate className="mt-5 flex flex-wrap items-end gap-3">
        <div className="min-w-[12rem] flex-1">
          <label htmlFor="admin-pod-search" className={LABEL}>
            Find a pod
          </label>
          <input
            id="admin-pod-search"
            type="search"
            value={query}
            maxLength={LIMITS.podName}
            placeholder="Part of a pod's name"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            className={FIELD}
          />
        </div>
        <Button type="submit" variant="pixel" size="lg" className="h-11 px-4 md:h-10">
          Search
        </Button>
      </form>

      <div className="mt-4" aria-live="polite">
        {status === "loading" ? (
          <LoadingPanel label="Reading the pods" note="The newest pods stand in the list until you search." />
        ) : null}
        {status === "error" ? <ErrorPanel title="The pods did not load" message={error} onRetry={() => setReload((n) => n + 1)} /> : null}
        {status === "ready" && pods.length === 0 ? (
          <div className="border-2 border-border p-5">
            <p className="font-display text-2xl leading-none md:text-3xl">
              {searched ? "No pod matches that" : "No pod yet"}
            </p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
              {searched ? "Try a shorter piece of the name." : "A pod appears here as soon as one is created."}
            </p>
          </div>
        ) : null}
        {status === "ready" && pods.length > 0 ? (
          <>
            <p className="text-[13px] text-ink-faint">
              {searched
                ? `${pods.length} ${pods.length === 1 ? "pod" : "pods"} that match "${searched}", newest first`
                : `The newest ${pods.length} ${pods.length === 1 ? "pod" : "pods"}`}
            </p>
            <ul className="mt-2 divide-y-2 divide-border border-2 border-border">
              {pods.map((pod) => (
                <PodRow key={pod.name} pod={pod} changing={changing !== null} onChange={(hidden) => void setHidden(pod, hidden)} />
              ))}
            </ul>
          </>
        ) : null}
      </div>
      {changeError ? (
        <p role="alert" className="mt-3 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
          {changeError}
        </p>
      ) : null}
    </section>
  );
}
