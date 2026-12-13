/**
 * cursor.js — site cursors drawn under the CRT glass.
 * Native cursors paint above every overlay, so the pointer is a page element
 * at z-index 999, just beneath .crt (1000). Scanlines, RGB, noise, and
 * vignette then treat it like every other red mark.
 *
 * Which glyph shows follows --lattice-cursor, set beside each cursor rule.
 * Horizontal resizes (col-resize, ew-resize) share the column mark.
 * Vertical resize uses the row mark.
 */

const SOURCE = 150;

/**
 * [file, hotspot x, hotspot y, rendered size]. Hotspots are in the 150px art.
 * A pointing mark uses its tip. A symmetric mark uses its center.
 */
const CURSORS = {
  default: ["assets/images/cursors/default.png", 39.5, 28.5, 38],
  drop: ["assets/images/cursors/default.png", 39.5, 28.5, 20],
  pointer: ["assets/images/cursors/pointer.png", 48.5, 4, 32],
  text: ["assets/images/cursors/text.png", 74.5, 74.5, 32],
  "not-allowed": ["assets/images/cursors/not-allowed.png", 74.5, 74.5, 32],
  grab: ["assets/images/cursors/grab.png", 78, 3, 32],
  grabbing: ["assets/images/cursors/grabbing.png", 78, 20, 32],
  "col-resize": ["assets/images/cursors/col-resize.png", 74.5, 74.5, 32],
  "ew-resize": ["assets/images/cursors/col-resize.png", 74.5, 74.5, 32],
  "row-resize": ["assets/images/cursors/row-resize.png", 74.5, 74.5, 32],
};

export function initLatticeCursor() {
  if (document.documentElement.classList.contains("is-handheld")) return;
  if (window.matchMedia("(pointer: coarse)").matches) return;

  const root = document.createElement("div");
  root.className = "lattice-cursor";
  root.hidden = true;
  root.setAttribute("aria-hidden", "true");
  const img = document.createElement("img");
  img.alt = "";
  img.draggable = false;
  root.appendChild(img);
  document.body.appendChild(root);
  document.documentElement.classList.add("has-lattice-cursor");

  let spec = CURSORS.default;
  let x = 0;
  let y = 0;
  let frame = 0;

  const paint = () => {
    frame = 0;
    const size = spec[3];
    const scale = size / SOURCE;
    const hx = spec[1] * scale;
    const hy = spec[2] * scale;
    img.style.width = `${size}px`;
    img.style.height = `${size}px`;
    root.style.width = `${size}px`;
    root.style.height = `${size}px`;
    root.style.transform = `translate(${x - hx}px, ${y - hy}px)`;
  };

  const place = (clientX, clientY) => {
    x = clientX;
    y = clientY;
    root.hidden = false;
    if (!frame) frame = requestAnimationFrame(paint);
  };

  const applyKind = (kind) => {
    const next = CURSORS[kind] || CURSORS.default;
    if (next === spec && img.getAttribute("src")) {
      root.hidden = false;
      return;
    }
    spec = next;
    if (img.getAttribute("src") !== next[0]) img.src = next[0];
    root.hidden = false;
    place(x, y);
  };

  const kindFrom = (el, clientX, clientY) => {
    const page = document.documentElement;
    if (page.classList.contains("is-lattice-drag")) {
      const under = document.elementFromPoint(clientX, clientY);
      const canDrop = Boolean(
        under?.closest?.(".imperial-well") ||
          under?.closest?.(".chart-lock__orbit-slot") ||
          under?.closest?.("#orbit-bar") ||
          under?.closest?.("#orbit-tray")
      );
      return canDrop ? "drop" : "grabbing";
    }
    if (!(el instanceof Element) || el === root) return "default";
    const named = getComputedStyle(el).getPropertyValue("--lattice-cursor").trim();
    return named || "default";
  };

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") return;
      place(e.clientX, e.clientY);
      applyKind(kindFrom(e.target, e.clientX, e.clientY));
    },
    { passive: true }
  );

  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") return;
    place(e.clientX, e.clientY);
    applyKind(kindFrom(e.target, e.clientX, e.clientY));
  });

  document.documentElement.addEventListener("mouseleave", () => {
    root.hidden = true;
  });
  document.documentElement.addEventListener("mouseenter", (e) => {
    place(e.clientX, e.clientY);
    applyKind(kindFrom(e.target, e.clientX, e.clientY));
  });
}
