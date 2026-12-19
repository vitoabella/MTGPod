/**
 * The announcement of the Admin page: the text shown as a strip under the
 * top bar of every page. A new announcement gets a new id, so every browser
 * shows it again, even one that closed the one before.
 */
import { useState } from "react";

import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { announcementText } from "@/lib/announcement";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { rememberSite, useSite } from "@/lib/site";
import { playSaveChime } from "@/lib/sound";
import { LIMITS } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "w-full border-2 border-border bg-background px-2 py-2 text-base leading-relaxed text-foreground placeholder:text-ink-faint focus-visible:border-foreground";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

export function AnnouncementSection() {
  const { site } = useSite();
  const saved = site.announcement;
  const [draft, setDraft] = useState(saved?.text ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const next = announcementText(draft);
  const changed = (next ?? null) !== (saved?.text ?? null);
  const tooLong = (next?.length ?? 0) > LIMITS.announcement;

  async function save(text: string | null) {
    if (saving) return;

    setSaving(true);
    setError("");
    try {
      const answer = await api.updateAnnouncement(text);
      playSaveChime();
      rememberSite({ ...site, announcement: answer.announcement });
      setDraft(answer.announcement?.text ?? "");
      setJustSaved(true);
    } catch (caught) {
      if (isApiRequestError(caught) && caught.fields.announcement) setError(caught.fields.announcement);
      else setError(messageForError(caught));
    } finally {
      setSaving(false);
    }
  }

  const status = changed
    ? tooLong
      ? "Too long to save"
      : "Not saved yet"
    : saved
      ? justSaved
        ? "Saved. Every page shows it now."
        : "This is the announcement every page shows."
      : "There is no announcement.";

  return (
    <section aria-labelledby="admin-announcement-heading" className="mt-10 border-t-2 border-border pt-8">
      <SectionHeading id="admin-announcement-heading">Announcement</SectionHeading>
      <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-ink-soft">
        A strip under the top bar of every page. A visitor can close it; a new announcement is shown to everyone again.
      </p>

      <form
        noValidate
        className="mt-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (tooLong) return;
          void save(next);
        }}
      >
        <label htmlFor="admin-announcement" className={LABEL}>
          Announcement
        </label>
        <textarea
          id="admin-announcement"
          rows={3}
          value={draft}
          maxLength={LIMITS.announcement + 50}
          aria-invalid={Boolean(tooLong || error)}
          aria-describedby={error ? "admin-announcement-error" : "admin-announcement-status"}
          onChange={(event) => {
            setDraft(event.target.value);
            setJustSaved(false);
            setError("");
          }}
          className={`${FIELD} ${tooLong || error ? "border-destructive" : ""}`}
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p id="admin-announcement-status" className="text-[13px] leading-snug text-ink-soft">
            {status} <span className="text-ink-faint">{Math.min(next?.length ?? 0, LIMITS.announcement)} / {LIMITS.announcement}</span>
          </p>
          <div className="flex flex-wrap gap-3">
            {saved ? (
              <Button
                type="button"
                variant="pixel-outline"
                size="lg"
                className="h-11 px-4 md:h-10"
                disabled={saving}
                onClick={() => void save(null)}
              >
                {saving ? "Removing…" : "Remove"}
              </Button>
            ) : null}
            <Button type="submit" variant="pixel" size="lg" className="h-11 px-4 md:h-10" disabled={saving || tooLong || !changed}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </form>
      {error ? (
        <p id="admin-announcement-error" role="alert" className={`${FIELD_ERROR} mt-2`}>
          {error}
        </p>
      ) : null}
    </section>
  );
}
