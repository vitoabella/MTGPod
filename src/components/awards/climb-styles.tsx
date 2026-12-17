/**
 * The climb screen's own styles and keyframes. They live here, beside the
 * award screen's, so the two ceremonies travel as one folder. Class names are
 * prefixed `cl-` to stay out of the rest of the app's way. Everything moves in
 * whole steps, as the award screen does.
 */

export const CLIMB_STYLES = `
.cl-root {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--background);
  color: var(--foreground);
}

.cl-grid {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  opacity: 0.9;
}

.cl-stage {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  align-items: center;
  justify-content: center;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 0.25rem 1rem;
}

@media (min-width: 768px) {
  .cl-stage { padding: 1rem 1.5rem; }
}

/* One row of the board window is this tall, so rows can exchange slots. */
.cl-scene {
  --cl-row: 3.5rem;
  position: relative;
  isolation: isolate;
  display: flex;
  width: 100%;
  max-width: 42rem;
  flex-direction: column;
  margin: auto;
}

@media (min-width: 768px) {
  .cl-scene { --cl-row: 4rem; }
}

.cl-label {
  text-align: center;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-soft);
  animation: cl-reveal 240ms steps(3, end) both;
}

.cl-title {
  min-height: 1em;
  margin-top: 0.5rem;
  text-align: center;
  font-family: var(--font-display);
  font-size: 40px;
  line-height: 1;
  animation: cl-enter 320ms steps(4, end) both;
}

@media (min-width: 768px) {
  .cl-title { font-size: 64px; }
}

.cl-title[data-shown="false"] {
  visibility: hidden;
  animation: none;
}

.cl-title[data-tone="gold"] {
  color: var(--gold);
}

.cl-meta {
  margin-top: 0.75rem;
  text-align: center;
  font-size: 15px;
  line-height: 1.4;
  color: var(--ink-soft);
  animation: cl-reveal 320ms steps(4, end) 160ms both;
}

/* The board window: as many slots as it has rows, each row standing in its slot. */
.cl-board {
  position: relative;
  height: calc(var(--count) * var(--cl-row));
  margin-top: 1.25rem;
}

.cl-board[data-leaving="true"] .cl-inner {
  animation: cl-leave 240ms steps(3, end) both;
}

.cl-row {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  height: var(--cl-row);
  transform: translateY(calc(var(--slot) * var(--cl-row)));
  transition: transform 220ms steps(4, end);
}

.cl-inner {
  display: flex;
  height: 100%;
  align-items: center;
  gap: 0.75rem;
  padding: 0 0.75rem;
  border-bottom: 2px solid var(--border);
  background: var(--background);
  color: var(--ink-soft);
  animation: cl-row-in 240ms steps(4, end) both;
  animation-delay: calc(var(--enter) * 45ms);
}

.cl-row[data-mover="true"] {
  z-index: 2;
}

.cl-row[data-mover="true"] .cl-inner {
  border-left: 4px solid var(--amber);
  padding-left: 0.5rem;
  color: var(--foreground);
}

.cl-row[data-landed="true"] .cl-inner {
  animation: cl-land 520ms steps(4, end) 1;
}

/* The mover's row stays opaque while it travels over another row: its flash
   is an inset layer over the cabinet black, never a see-through tint. */
.cl-row[data-mover="true"] .cl-inner {
  box-shadow: inset 0 0 0 999px transparent;
}

.cl-rank {
  width: 2.5rem;
  flex-shrink: 0;
  text-align: right;
  font-family: var(--font-display);
  font-size: 32px;
  line-height: 1;
}

@media (min-width: 768px) {
  .cl-rank { width: 3rem; font-size: 40px; }
}

.cl-name {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.cl-you {
  flex-shrink: 0;
  border: 2px solid var(--amber);
  padding: 2px 6px;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  line-height: 1.3;
  color: var(--amber);
}

.cl-points {
  flex-shrink: 0;
  font-family: var(--font-display);
  font-size: 32px;
  line-height: 1;
}

.cl-more {
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-faint);
}

/* The ladder of a promotion: rungs light from the tier left to the tier reached, and a climber rises. */
.cl-ladder {
  position: relative;
  display: flex;
  width: min(100%, 16rem);
  margin: 2.5rem auto 0;
  padding-bottom: 0.5rem;
  flex-direction: column-reverse;
  gap: 0.5rem;
  animation: cl-reveal 200ms steps(2, end) both;
}

/* A rung's resting state is lit: with its outline in gold, and the top rung
   filled. The animation only shows it lighting up. */
.cl-rung {
  display: block;
  height: 0.5rem;
  border: 2px solid var(--gold);
  background: transparent;
  animation: cl-rung 360ms steps(3, end) both;
  animation-delay: calc(var(--i) * 70ms);
}

.cl-rung[data-gap="true"] {
  width: 40%;
  margin: 0 auto;
  border-color: var(--border);
  opacity: 0.6;
  animation: none;
}

/* The rung reached stays filled. */
.cl-rung[data-top="true"] {
  background: var(--gold);
  animation-name: cl-rung-top;
}

/* One pitch is a rung and the gap above it. The climber stands on rung --at. */
.cl-climber {
  position: absolute;
  left: 50%;
  bottom: calc(var(--at) * 1rem + 0.5rem);
  width: 1rem;
  height: 1rem;
  margin-left: -0.5rem;
  background: var(--amber);
  transition: bottom 640ms steps(6, end) 200ms;
  animation: cl-reveal 160ms steps(2, end) both;
}

/* The new tier arrives as a banner of cells that rise into place. */
.cl-banner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  margin-top: 1.5rem;
  animation: cl-reveal 200ms steps(2, end) both;
}

.cl-banner-bar {
  display: block;
  width: var(--w, 70%);
  height: 0.5rem;
  background: var(--gold);
  opacity: 0.5;
  animation: cl-rise 520ms steps(6, end) both;
  animation-delay: calc(var(--i) * 50ms);
}

.cl-tier-name {
  margin-top: 0.75rem;
  text-align: center;
  font-family: var(--font-display);
  font-size: 40px;
  line-height: 1;
  animation: cl-enter 360ms steps(4, end) 200ms both;
}

@media (min-width: 768px) {
  .cl-tier-name { font-size: 64px; }
}

.cl-spark {
  position: absolute;
  left: 50%;
  top: 50%;
  display: block;
  width: var(--size, 8px);
  height: var(--size, 8px);
  background: var(--gold);
  opacity: 0;
  animation: cl-spark 700ms steps(7, end) both;
  animation-delay: var(--delay, 0ms);
}

.cl-spark-field {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.cl-wait {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-soft);
  animation: cl-reveal 200ms steps(2, end) both;
}

.cl-dot {
  display: inline-block;
  width: 14px;
  height: 14px;
  background: var(--amber);
  animation: cl-blink 1.2s steps(2, end) infinite;
}

@keyframes cl-enter {
  from { transform: translateY(0.5rem); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes cl-reveal {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes cl-row-in {
  from { transform: translateX(0.5rem); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}

@keyframes cl-leave {
  to { transform: translateY(-0.5rem); opacity: 0; }
}

@keyframes cl-land {
  0% { box-shadow: inset 0 0 0 999px color-mix(in srgb, var(--amber) 28%, transparent); }
  100% { box-shadow: inset 0 0 0 999px transparent; }
}

@keyframes cl-rung {
  0% { border-color: var(--border); background: transparent; }
  50% { border-color: var(--gold); background: var(--gold); }
  100% { border-color: var(--gold); background: transparent; }
}

@keyframes cl-rung-top {
  0% { border-color: var(--border); background: transparent; }
  60% { border-color: var(--gold); background: var(--gold); }
  100% { border-color: var(--gold); background: var(--gold); }
}

@keyframes cl-rise {
  from { transform: translateY(2.5rem); opacity: 0; }
  to { transform: translateY(0); opacity: 0.5; }
}

@keyframes cl-spark {
  0% { transform: translate(-50%, -50%) scale(0.4); opacity: 0; }
  20% { opacity: 1; }
  100% {
    transform: translate(calc(-50% + var(--dx, 0px)), calc(-50% + var(--dy, 0px))) scale(0.9);
    opacity: 0;
  }
}

@keyframes cl-blink {
  50% { opacity: 0.4; }
}

/* The calm version: each scene keeps its final composition and stops moving. */
.cl-root[data-reduced="true"] *,
.cl-root[data-reduced="true"] *::before,
.cl-root[data-reduced="true"] *::after {
  animation: none !important;
  transition: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .cl-root,
  .cl-root *,
  .cl-root *::before,
  .cl-root *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

/** Rendered by the climb screen; the styles are scoped by their `cl-` prefix. */
export function ClimbStyles() {
  return <style>{CLIMB_STYLES}</style>;
}
