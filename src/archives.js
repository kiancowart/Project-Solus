/**
 * =============================================================================
 * archives.js — Ship Memory (offline / nonfunctional)
 * =============================================================================
 * Archives open after Imperial Clearance but do not search or recover lore.
 * Any query prints ERR; the right pane stays on the offline notice.
 * =============================================================================
 */

const META_OFFLINE = "0/0 Entries Recovered · OFFLINE";

const PANE_OFFLINE = `ALL SEARCH QUERIES WILL BE REBUFFED
ARCHIVAL MEMORY MAY TAKE LONGER TO REPAIR`;

/** Bind offline Archives chrome — terminal rejects every query with ERR. */
export function initArchives() {
  const form = document.getElementById("adb-search");
  const input = document.getElementById("adb-query");
  const log = document.getElementById("adb-log");
  const pane = document.getElementById("adb-pane");
  const meta = document.getElementById("adb-meta");
  if (!form || !input || !log || !pane) return;

  if (meta) meta.textContent = META_OFFLINE;

  pane.innerHTML = `<p class="adb__idle">${PANE_OFFLINE}</p>`;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const query = input.value.trim();
    input.value = "";
    if (!query) return;

    const idleLine = log.querySelector(".adb__line--sys");
    if (idleLine && log.children.length === 1) idleLine.remove();

    const line = document.createElement("p");
    line.className = "adb__line adb__line--out";
    line.textContent = "ERR";
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
  });
}

/** Keep meta line offline after clearance / channel refresh. */
export function paintArchivesMeta() {
  const meta = document.getElementById("adb-meta");
  if (meta) meta.textContent = META_OFFLINE;
}
