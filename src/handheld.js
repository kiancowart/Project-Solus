/**
 * handheld.js — refuse phones and tablets before the terminal boots.
 * A desk browser, including a narrow window, is left alone.
 * Runs from the document head so the class is set before first paint.
 */
(function () {
  var ua = navigator.userAgent || "";
  var phoneOrTablet = /Android|iPhone|iPad|iPod|IEMobile|BlackBerry|Opera Mini|Mobile/i.test(ua);
  var coarse = window.matchMedia("(pointer: coarse)").matches;
  var narrow = window.matchMedia("(max-width: 900px)").matches;
  /* iPadOS reports itself as a Mac. A touchscreen Mac still has a fine pointer. */
  var iPadOs = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1 && coarse;
  var preview = /(?:\?|&)handheld=1(?:&|$)/.test(location.search);
  if (preview || phoneOrTablet || iPadOs || (coarse && narrow)) {
    document.documentElement.classList.add("is-handheld");
  }
})();
