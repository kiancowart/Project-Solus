/**
 * screens.js — one page, three screens.
 * intercept (opening tuner) → boot (clearance pad) → hub (Cara's terminal).
 */

export function showLatticeScreen(name) {
  const intercept = document.getElementById("intercept-stage");
  const boot = document.getElementById("boot");
  const hub = document.getElementById("hub");
  const wasIntercept = Boolean(intercept && !intercept.hidden);
  const screens = { intercept, boot, hub };
  for (const [key, el] of Object.entries(screens)) {
    if (!el) continue;
    el.hidden = key !== name;
  }
  document.body.classList.toggle("page-intercept", name === "intercept");
  if (wasIntercept && name !== "intercept") {
    document.dispatchEvent(new CustomEvent("lattice-hide-intercept"));
  }
  if (name === "intercept") {
    document.dispatchEvent(new CustomEvent("lattice-show-intercept"));
  }
}
