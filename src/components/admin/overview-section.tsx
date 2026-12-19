/**
 * The Overview of the Admin page: the site's figures in a band of cells, in
 * the manner of a pod's own record. Later parts of the administration add
 * their figures to this section.
 */
import { SectionHeading } from "@/components/section-heading";
import { Glyph } from "@/components/pixel-glyph";
import { RunningWell } from "@/components/admin/running-well";
import type { GlyphName } from "@/lib/pixel/glyphs";
import { cn } from "@/lib/utils";
import { LIMITS, type AdminHealth, type AdminStatistics } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const NUMERAL = "font-display text-5xl leading-none";
const LINE = "mt-1.5 text-[15px] leading-snug text-ink-soft";

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function Cell({
  glyph,
  label,
  value,
  line,
}: {
  /** A pixel glyph that stands for the cell, beside its numeral. */
  glyph: GlyphName;
  label: string;
  value: string;
  line: string;
}) {
  return (
    <div className="bg-background px-3 py-3">
      <p className={cn(LABEL, "flex min-h-6 items-center")}>{label}</p>
      <div className="mt-1 flex items-end justify-between gap-2">
        <p className={NUMERAL}>{value}</p>
        <span className="pb-0.5">
          <Glyph name={glyph} />
        </span>
      </div>
      <div className={LINE}>{line}</div>
    </div>
  );
}

/** What the site holds and how much was played lately. */
export function StatisticsCells({ statistics }: { statistics: AdminStatistics }) {
  const { pods, recent, recentDays } = statistics;

  return (
    <div className="grid grid-cols-2 gap-0.5 bg-border md:grid-cols-3">
      <Cell
        glyph="podium"
        label="Pods"
        value={String(pods.all)}
        line={`${plural(pods.onBoard, "pod")} on the board · ${plural(pods.private, "private pod", "private pods")}`}
      />
      <Cell glyph="star" label="Names" value={String(statistics.players)} line="On every roster" />
      <Cell glyph="links" label="People" value={String(statistics.people)} line="Names joined by their account" />
      <Cell glyph="target" label="Accounts" value={String(statistics.accounts)} line="Signed up on the site" />
      <Cell glyph="the-99" label="Games" value={String(statistics.games)} line="Recorded over every season" />
      <Cell
        glyph="seasons"
        label={`Last ${recentDays} days`}
        value={String(recent.games)}
        line={plural(recent.people, "person", "people")}
      />
    </div>
  );
}

/** The Overview section: the site's figures, and whether the site is running well. */
export function OverviewSection({ statistics, health }: { statistics: AdminStatistics; health: AdminHealth }) {
  return (
    <section aria-labelledby="admin-overview-heading" className="mt-8">
      <SectionHeading id="admin-overview-heading">Overview</SectionHeading>
      <div className="mt-4">
        <StatisticsCells statistics={statistics} />
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-ink-faint">
        A pod stands on the board from its {LIMITS.rankedPodGames}th recorded game. A person is the account behind a
        claimed name; a name nobody has claimed counts as a person of its own.
      </p>
      <RunningWell health={health} />
    </section>
  );
}
