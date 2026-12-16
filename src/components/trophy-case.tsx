import { Link } from "react-router";

import { TrophyBadge } from "@/components/awards/trophy-badge";
import { Button } from "@/components/ui/button";
import { ACCENT_TEXT } from "@/lib/pod-skin";
import { formatTrophyPoints, trophyShowcase, type TrophyShowcaseItem } from "@/lib/trophy-view";
import { cn } from "@/lib/utils";
import type { PlayerSummary, PodTrophiesResponse, TrophyState } from "@shared/api";
import { TROPHY_CATEGORY_LABELS, type TrophyCategory } from "@shared/trophies";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const HEADING = "font-display text-3xl leading-none md:text-4xl";

function itemsByCategory(items: readonly TrophyShowcaseItem[]): { category: TrophyCategory; items: TrophyShowcaseItem[] }[] {
  const order: TrophyCategory[] = [];
  const groups = new Map<TrophyCategory, TrophyShowcaseItem[]>();
  for (const item of items) {
    const group = groups.get(item.definition.category);
    if (group) {
      group.push(item);
    } else {
      groups.set(item.definition.category, [item]);
      order.push(item.definition.category);
    }
  }
  return order.map((category) => ({ category, items: groups.get(category) ?? [] }));
}

function TrophyTile({ item, onReplay }: { item: TrophyShowcaseItem; onReplay: (state: TrophyState) => void }) {
  if (item.secretLocked) {
    return (
      <li
        aria-label="Locked secret trophy"
        className="flex min-h-20 items-center justify-center border-2 border-border p-2"
      >
        <TrophyBadge trophyId={item.definition.id} tier={0} size={40} locked />
      </li>
    );
  }

  const name = item.definition.name;
  const state = item.state;

  const body = (
    <>
      <TrophyBadge trophyId={item.definition.id} tier={state?.tier ?? 0} size={40} locked={item.locked} />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-base font-bold uppercase tracking-wide">{name}</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-ink-soft">
          {item.earned && state
            ? `${item.tierLabel ?? "Earned"} · ${formatTrophyPoints(item.points)} points`
            : "Locked"}
          {item.disabled ? " · switched off" : ""}
        </span>
      </span>
    </>
  );

  if (item.earned && state) {
    return (
      <li>
        <button
          type="button"
          onClick={() => onReplay(state)}
          aria-label={`Replay the ${name} trophy`}
          title={`Play the ${name} award again`}
          className="flex min-h-20 w-full items-center gap-3 border-2 border-border p-2 text-left hover:border-foreground focus-visible:border-foreground"
        >
          {body}
        </button>
      </li>
    );
  }

  return <li className="flex min-h-20 items-center gap-3 border-2 border-border p-2">{body}</li>;
}

function TrophyShelf({ items, onReplay }: { items: readonly TrophyShowcaseItem[]; onReplay: (state: TrophyState) => void }) {
  return (
    <div className="space-y-5">
      {itemsByCategory(items).map((group) => (
        <section key={group.category} aria-labelledby={`trophy-category-${group.category}`}>
          <h3 id={`trophy-category-${group.category}`} className={LABEL}>
            {TROPHY_CATEGORY_LABELS[group.category]}
          </h3>
          <ul aria-label={`${TROPHY_CATEGORY_LABELS[group.category]} trophies`} className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {group.items.map((item) => (
              <TrophyTile key={item.definition.id} item={item} onReplay={onReplay} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

type TrophyCaseProps = {
  trophies: PodTrophiesResponse;
  players: readonly PlayerSummary[];
  playerHref: (playerId: string) => string;
  /** Owner only: where the trophy switches live. */
  settingsHref?: string | null;
  onReplay: (state: TrophyState) => void;
};

/** The pod's showcase: its points, every pod trophy, then each player's badges. */
export function TrophyCase({ trophies, players, playerHref, settingsHref, onReplay }: TrophyCaseProps) {
  const podItems = trophyShowcase(trophies.trophies, trophies.awards, trophies.disabled, "pod");
  const playerPoints = Object.values(trophies.points.players).reduce((sum, points) => sum + points, 0);

  return (
    <section aria-labelledby="trophies-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id="trophies-heading" className={cn(HEADING, ACCENT_TEXT)}>
          Trophy case
        </h2>
        <p className="text-[15px] text-ink-soft">
          {formatTrophyPoints(trophies.points.pod)} pod points · {formatTrophyPoints(playerPoints)} held by players
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 border-y-2 border-foreground py-4">
        <div>
          <p className={LABEL}>Pod points</p>
          <p className="mt-1 font-display text-5xl leading-none text-foreground">
            {formatTrophyPoints(trophies.points.pod)}
          </p>
        </div>
        <p className="max-w-[38ch] text-[15px] leading-relaxed text-ink-soft">
          The pod&rsquo;s own trophies count for {formatTrophyPoints(trophies.points.pod)} points. Its players hold{" "}
          {formatTrophyPoints(playerPoints)} points of their own; the two are never added together.
        </p>
        {settingsHref ? (
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10 sm:ml-auto" asChild>
            <Link to={settingsHref}>Trophy switches</Link>
          </Button>
        ) : null}
      </div>

      {podItems.length === 0 ? (
        <p className="mt-4 border-2 border-border p-4 text-[15px] text-ink-soft">No pod trophies are awarded yet.</p>
      ) : (
        <div className="mt-5">
          <TrophyShelf items={podItems} onReplay={onReplay} />
        </div>
      )}

      <section aria-labelledby="player-trophies-heading" className="mt-9 border-t-2 border-border pt-7">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 id="player-trophies-heading" className="font-display text-2xl leading-none md:text-3xl">
            Players
          </h3>
          <p className="text-[15px] text-ink-soft">Every name on the roster, with what it has earned.</p>
        </div>

        {players.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">No players on the roster yet.</p>
        ) : (
          <ul aria-label="Trophies by player" className="mt-3 border-t-2 border-foreground">
            {players.map((player) => {
              const earned = trophies.awards.filter(
                (award) => award.owner === "player" && award.playerId === player.id,
              );
              const points = trophies.points.players[player.id] ?? 0;
              return (
                <li key={player.id} className="border-b-2 border-border py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <Link
                      to={playerHref(player.id)}
                      className="text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                    >
                      {player.name}
                    </Link>
                    <span className="text-[15px] text-ink-soft">{formatTrophyPoints(points)} points</span>
                  </div>

                  {earned.length === 0 ? (
                    <p className="mt-1 text-[13px] text-ink-faint">No player trophies yet.</p>
                  ) : (
                    <ul aria-label={`${player.name}'s trophies`} className="mt-1.5 flex flex-wrap gap-1.5">
                      {earned.map((award) => {
                        const item = trophyShowcase(
                          trophies.trophies,
                          [award],
                          trophies.disabled,
                          "player",
                          player.id,
                        ).find((candidate) => candidate.definition.id === award.trophyId);
                        if (!item) return null;
                        const label = `${item.definition.name}${item.tierLabel ? ` · ${item.tierLabel}` : ""}${
                          item.disabled ? " · switched off" : ""
                        }`;
                        return (
                          <li key={`${award.trophyId}-${award.tier}`}>
                            <button
                              type="button"
                              onClick={() => onReplay(award)}
                              title={label}
                              aria-label={`Replay the ${label} trophy`}
                              className={cn(
                                "flex min-h-8 items-center gap-1.5 border-2 border-border px-1.5 py-0.5 text-left text-[13px] text-ink-soft hover:border-foreground hover:text-foreground",
                                item.disabled && "opacity-60",
                              )}
                            >
                              <TrophyBadge trophyId={award.trophyId} tier={award.tier} size={20} />
                              <span className="max-w-[18rem] truncate">{item.definition.name}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </section>
  );
}

/** One player's page: the same shelves, limited to that player's trophies. */
export function PlayerTrophyShelf({
  trophies,
  playerId,
  onReplay,
}: {
  trophies: PodTrophiesResponse;
  playerId: string;
  onReplay: (state: TrophyState) => void;
}) {
  const items = trophyShowcase(trophies.trophies, trophies.awards, trophies.disabled, "player", playerId);
  const points = trophies.points.players[playerId] ?? 0;

  return (
    <section aria-labelledby="player-trophies-heading" className="mt-9 min-w-0 border-t-2 border-border pt-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="player-trophies-heading" className={cn(HEADING, ACCENT_TEXT)}>
          Trophy case
        </h2>
        <p className="text-[15px] text-ink-soft">{formatTrophyPoints(points)} points</p>
      </div>
      <p className="mt-1.5 text-[15px] text-ink-soft">
        Earned steps are lit. The rest stay locked until a game earns them.
      </p>

      {items.length === 0 ? (
        <p className="mt-3 border-2 border-border p-4 text-[15px] text-ink-soft">No player trophies are awarded yet.</p>
      ) : (
        <div className="mt-4">
          <TrophyShelf items={items} onReplay={onReplay} />
        </div>
      )}
    </section>
  );
}
