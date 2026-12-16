/**
 * The award screen's own styles and keyframes. They live here, not in
 * `src/index.css`, so the award experience travels as one folder. Class names
 * are prefixed `aw-` to stay out of the rest of the app's way.
 */

export const AWARD_STYLES = `
.aw-root {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--background);
  color: var(--foreground);
}

.aw-grid {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  opacity: 0.9;
}

.aw-stage {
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
  .aw-stage { padding: 1rem 1.5rem; }
}

.aw-scene {
  --aw-accent: var(--gold);
  --aw-highlight: var(--foreground);
  position: relative;
  isolation: isolate;
  display: flex;
  width: 100%;
  max-width: 42rem;
  min-height: 20rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: auto;
}

@media (min-width: 768px) {
  .aw-scene { min-height: 26rem; }
}

.aw-fx {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.aw-body {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  animation: aw-enter 360ms steps(4, end) both;
}

/* The badge's stage: its own effects stay in here, clear of the words. */
.aw-badge-stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: min(86vw, 21rem);
  min-height: 9.5rem;
  margin-top: 0.75rem;
}

@media (min-width: 768px) {
  .aw-badge-stage { min-height: 13rem; }
}

.aw-fx-badge {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.aw-badge-stage > svg {
  position: relative;
  z-index: 1;
}

.aw-badge {
  width: 7rem;
  height: 7rem;
  animation: aw-badge-in 440ms steps(6, end) both;
}

@media (min-width: 768px) {
  .aw-badge { width: 10.5rem; height: 10.5rem; }
}

.aw-copy {
  position: relative;
  z-index: 2;
  width: 100%;
  margin-top: 0.75rem;
}

/* The pedestal: a real part of the layout, so the trophy can stand on it. */
.aw-plinth {
  position: relative;
  z-index: 2;
  display: block;
  width: 9rem;
  height: 0.5rem;
  margin: 0.4rem auto 0;
  background: var(--aw-accent, var(--gold));
  animation: aw-stand 620ms steps(6, end) both;
}

.aw-plinth::after {
  content: "";
  display: block;
  width: 7rem;
  height: 0.5rem;
  margin: 0.2rem auto 0;
  border: 2px solid var(--border);
  border-top: 0;
  background: var(--card);
}

/* The banner: cells that rise into place, with a little falling confetti. */
.aw-banner {
  position: absolute;
  left: 50%;
  top: 50%;
  display: flex;
  width: 100%;
  transform: translate(-50%, -50%);
  flex-direction: column-reverse;
  align-items: center;
  gap: 0.3rem;
}

.aw-banner-bar {
  display: block;
  width: var(--w, 70%);
  height: 0.5rem;
  background: var(--aw-accent);
  opacity: 0.5;
  animation: aw-rise 640ms steps(7, end) both;
  animation-delay: calc(var(--i, 0) * 55ms);
}

.aw-bit {
  position: absolute;
  top: 0;
  left: var(--x, 50%);
  display: block;
  width: var(--size, 6px);
  height: var(--size, 6px);
  background: var(--aw-highlight);
  opacity: 0;
  animation: aw-fall 1000ms steps(9, end) both;
  animation-delay: var(--delay, 0ms);
}

/* The burst: mana pips thrown outward around the badge. */
.aw-pip {
  position: absolute;
  left: 50%;
  top: 50%;
  display: block;
  width: 0.75rem;
  height: 0.75rem;
  border: 2px solid transparent;
  opacity: 0.28;
  transform: translate(calc(-50% + var(--dx, 0px)), calc(-50% + var(--dy, 0px)));
  animation: aw-burst 720ms steps(8, end) both;
  animation-delay: var(--delay, 0ms);
}

/* The table: seats that light one row at a time. */
.aw-table {
  position: absolute;
  left: 50%;
  top: 50%;
  display: grid;
  transform: translate(-50%, -50%);
  grid-template-columns: repeat(4, 2rem);
  grid-template-rows: repeat(3, 2rem);
  gap: 0.4rem;
}

@media (min-width: 768px) {
  .aw-table {
    grid-template-columns: repeat(4, 3rem);
    grid-template-rows: repeat(3, 3rem);
    gap: 0.5rem;
  }
}

.aw-seat {
  display: block;
  border: 2px solid var(--border);
  background: var(--card);
  opacity: 0.45;
  animation: aw-light 1000ms steps(3, end) both;
  animation-delay: var(--delay, 0ms);
}

/* The scan: a full-scene wipe line and a printed scanline pattern. */
.aw-scanlines {
  position: absolute;
  inset: 0;
  opacity: 0.6;
  background-image: repeating-linear-gradient(to bottom, #1a1a22 0 1px, transparent 1px 4px);
}

.aw-scanbar {
  position: absolute;
  left: -5%;
  right: -5%;
  top: -12%;
  display: block;
  height: 0.875rem;
  background: var(--aw-accent);
  opacity: 0;
  animation: aw-scan 760ms steps(12, end) both;
}

/* The ladder: rungs light behind the badge and a climber rises. */
.aw-ladder {
  position: absolute;
  left: 50%;
  top: 50%;
  display: flex;
  width: 13rem;
  transform: translate(-50%, -50%);
  flex-direction: column-reverse;
  gap: 0.5rem;
}

.aw-rung {
  display: block;
  height: 0.4rem;
  border: 2px solid var(--border);
  background: transparent;
  animation: aw-rung 900ms steps(2, end) both;
  animation-delay: var(--delay, 0ms);
}

.aw-climber {
  position: absolute;
  left: 50%;
  bottom: -0.25rem;
  width: 0.75rem;
  height: 0.75rem;
  margin-left: -0.375rem;
  background: var(--aw-highlight);
  animation: aw-climb 900ms steps(6, end) both;
}

/* The boss: a screen flash and a shake, with sparks around the badge. */
.aw-scene[data-kind="boss"] {
  animation: aw-shake 380ms steps(3, end) 1;
}

.aw-boss-flash {
  position: absolute;
  inset: 0;
  z-index: 50;
  pointer-events: none;
  opacity: 0;
  animation: aw-screen-flash 460ms steps(3, end) both;
}

.aw-hp {
  position: absolute;
  top: 0;
  left: 6%;
  right: 6%;
  display: block;
  height: 0.5rem;
  border: 2px solid var(--border);
  padding: 2px;
}

.aw-hp-fill {
  display: block;
  height: 100%;
  background: var(--aw-accent);
  transform: scaleX(0.12);
  transform-origin: left center;
  animation: aw-drain 760ms steps(10, end) 140ms both;
}

.aw-spark {
  position: absolute;
  left: 50%;
  top: 50%;
  display: block;
  width: var(--size, 8px);
  height: var(--size, 8px);
  background: var(--aw-accent);
  opacity: 0;
  animation: aw-spark 700ms steps(7, end) both;
  animation-delay: var(--delay, 0ms);
}

.aw-shine {
  position: absolute;
  left: 50%;
  top: 8%;
  width: 2px;
  height: 50%;
  background: var(--aw-highlight);
  opacity: 0;
  animation: aw-shine 700ms steps(6, end) 520ms both;
}

/* Per-scene entrances, so the same stage feels different in every category. */
.aw-scene[data-kind="scan"] .aw-body {
  animation: aw-reveal 460ms steps(6, end) 220ms both;
}

.aw-scene[data-kind="boss"] .aw-body {
  animation: aw-reveal 300ms steps(3, end) 120ms both;
}

.aw-scene[data-kind="ladder"] .aw-body {
  animation: aw-enter 380ms steps(4, end) 180ms both;
}

.aw-scene[data-kind="pedestal"] .aw-body {
  animation: aw-land 560ms steps(5, end) 240ms both;
}

.aw-scene[data-kind="table"] .aw-body {
  animation: aw-enter 380ms steps(4, end) 320ms both;
}

.aw-scene[data-kind="burst"] .aw-body {
  animation: aw-enter 380ms steps(4, end) 60ms both;
}

@keyframes aw-enter {
  from { transform: translateY(0.5rem); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes aw-reveal {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes aw-badge-in {
  from { transform: scale(0.4); opacity: 0; }
  70% { transform: scale(1.05); opacity: 1; }
  to { transform: scale(1); opacity: 1; }
}

@keyframes aw-rise {
  from { transform: translateY(2.5rem); opacity: 0; }
  to { transform: translateY(0); opacity: 0.5; }
}

@keyframes aw-fall {
  0% { transform: translateY(-2rem); opacity: 0; }
  15% { opacity: 0.9; }
  100% { transform: translateY(22rem); opacity: 0; }
}

@keyframes aw-burst {
  0% { transform: translate(-50%, -50%) scale(0.35); opacity: 0; }
  25% { opacity: 1; }
  80% { opacity: 0.9; }
  100% {
    transform: translate(calc(-50% + var(--dx, 0px)), calc(-50% + var(--dy, 0px))) scale(1);
    opacity: 0.28;
  }
}

@keyframes aw-light {
  0% { border-color: var(--border); opacity: 0.35; }
  45% { border-color: var(--aw-accent); background: var(--aw-accent); opacity: 1; }
  100% { border-color: var(--aw-accent); background: var(--card); opacity: 0.6; }
}

@keyframes aw-scan {
  0% { top: -12%; opacity: 0; }
  12% { opacity: 0.9; }
  100% { top: 104%; opacity: 0; }
}

@keyframes aw-rung {
  0% { border-color: var(--border); background: transparent; }
  40% { border-color: var(--aw-accent); background: var(--aw-accent); }
  100% { border-color: var(--aw-accent); background: transparent; }
}

@keyframes aw-climb {
  from { transform: translateY(0); }
  to { transform: translateY(-7rem); }
}

@keyframes aw-shake {
  0%, 100% { transform: translate(0, 0); }
  25% { transform: translate(-3px, 2px); }
  50% { transform: translate(3px, -2px); }
  75% { transform: translate(-2px, -1px); }
}

@keyframes aw-screen-flash {
  0% { opacity: 0.5; }
  40% { opacity: 0.3; }
  100% { opacity: 0; }
}

@keyframes aw-drain {
  from { transform: scaleX(1); }
  to { transform: scaleX(0.12); }
}

@keyframes aw-spark {
  0% { transform: translate(-50%, -50%) scale(0.4); opacity: 0; }
  20% { opacity: 1; }
  100% {
    transform: translate(calc(-50% + var(--dx, 0px)), calc(-50% + var(--dy, 0px))) scale(0.9);
    opacity: 0;
  }
}

@keyframes aw-stand {
  from { transform: translateY(2rem); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes aw-land {
  from { transform: translateY(-2.75rem); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes aw-shine {
  0% { opacity: 0; transform: translate(-50%, -1rem); }
  40% { opacity: 0.8; }
  100% { opacity: 0; transform: translate(-50%, 7rem); }
}

/* The calm version: the scene keeps its final composition and stops moving. */
.aw-scene[data-reduced="true"],
.aw-scene[data-reduced="true"] * {
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .aw-root,
  .aw-root *,
  .aw-root *::before,
  .aw-root *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

/** Rendered by the award screen; the styles are scoped by their `aw-` prefix. */
export function AwardStyles() {
  return <style>{AWARD_STYLES}</style>;
}
