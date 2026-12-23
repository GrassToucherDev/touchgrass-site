// Motion kit: fade-and-rise elements as they enter the viewport. Adds .is-in once. Works without JS (CSS shows them).
import { prefersReducedMotion } from "./pinned-chapters.js";
export function reveal(selector = "[data-reveal]") {
  const els = [...document.querySelectorAll(selector)];
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("is-in")); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } }), { threshold: 0.2 });
  els.forEach((e) => io.observe(e));
}
