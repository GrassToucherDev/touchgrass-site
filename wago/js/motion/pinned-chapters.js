// Motion kit: a tall section with a sticky stage inside. Reports scroll progress (0..1) through the section.
// No scroll hijacking: the page scrolls normally, the stage just stays put. Callers decide what progress means.
// With reduced motion requested, nothing is pinned or animated: onFrame(1) once, and the section is marked .is-static.
export const prefersReducedMotion = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function pinChapters(section, onFrame) {
  if (prefersReducedMotion()) { section.classList.add("is-static"); onFrame(1); return () => {}; }
  let queued = false;
  const frame = () => {
    queued = false;
    const r = section.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    onFrame(total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1);
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  frame();
  return () => { removeEventListener("scroll", ask); removeEventListener("resize", ask); };
}
