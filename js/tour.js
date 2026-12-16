/* First-visit tour (short, about 11 steps): dims the real page and lights up one thing at a time,
 * with a picture, one or two short sentences and a big "Next" button. Steps are in content.json "tour":
 *   { "target": CSS selector of the thing to light up (or "" for a card in the middle), "art": illustration name, "text": {en,id,zh} }
 * Steps whose target is not on the page are skipped. Shown once (localStorage); Help has a button to replay it. */
(function () {
  "use strict";
  var KEY = "gudem.tourDone";
  var layer = null, steps = [], at = 0;

  function visible(el) { var r = el && el.getBoundingClientRect(); return r && r.width > 0 && r.height > 0; }
  function target(step) { var el = step.target ? document.querySelector(step.target) : null; return visible(el) ? el : null; }

  function close(done) {
    if (layer) layer.remove();
    layer = null;
    window.removeEventListener("resize", place);
    if (done) App.store("set", KEY, "1");
  }

  function place() {
    if (!layer) return;
    var step = steps[at], el = target(step);
    var spot = layer.querySelector(".tour-spot"), card = layer.querySelector(".tour-card");
    layer.classList.toggle("dim", !el); // no lit thing: dim the whole page behind the card
    if (el) {
      var r = el.getBoundingClientRect(), pad = 6;
      spot.hidden = false;
      spot.style.left = (r.left - pad) + "px"; spot.style.top = (r.top - pad) + "px";
      spot.style.width = (r.width + pad * 2) + "px"; spot.style.height = (r.height + pad * 2) + "px";
      // Card below the lit thing, or above it when it is in the lower half of the screen.
      var below = r.top < window.innerHeight / 2;
      card.className = "tour-card " + (below ? "below" : "above");
      card.style.top = below ? (r.bottom + 18) + "px" : "";
      card.style.bottom = below ? "" : (window.innerHeight - r.top + 18) + "px";
    } else {
      spot.hidden = true;
      card.className = "tour-card middle";
      card.style.top = ""; card.style.bottom = "";
    }
  }

  function show(i) {
    at = i;
    var step = steps[at], last = at === steps.length - 1, ui = App.ui;
    var el = target(step);
    if (el) el.scrollIntoView({ block: "center" });
    layer.querySelector(".tour-card").innerHTML =
      '<div class="tour-art">' + App.art(step.art || "bee") + "</div>" +
      '<p class="tour-text">' + App.esc(App.t(step.text)) + "</p>" +
      '<div class="tour-dots">' + steps.map(function (s, k) { return "<i" + (k === at ? ' class="on"' : "") + "></i>"; }).join("") + "</div>" +
      '<div class="tour-btns">' + (last ? "" : '<button type="button" class="tour-skip">' + ui("tourSkip") + "</button>") +
        '<button type="button" class="btn tour-next">' + (last ? ui("tourDone") : ui("next")) + App.icon(last ? "check" : "arrow-right") + "</button></div>";
    layer.querySelector(".tour-next").addEventListener("click", function () { if (last) close(true); else show(at + 1); });
    var skip = layer.querySelector(".tour-skip");
    if (skip) skip.addEventListener("click", function () { close(true); });
    setTimeout(place, 50);
  }

  App.tour = {
    // Called by main.js after a page is drawn. Starts only the first time, on the start or passport page.
    maybeStart: function (route) {
      if (App.store("get", KEY) || layer || !App.lang) return;
      if (route !== "start" && route !== "passport") return;
      if (document.getElementById("party-count")) return; // the "Who is visiting?" question comes first (start.js starts the tour after it)
      var hash = location.hash;
      // Start only if the visitor is still on the same page (they may already have moved on, e.g. to a bee story).
      setTimeout(function () { if (location.hash === hash && !App.store("get", KEY)) App.tour.start(); }, 700);
    },
    start: function () {
      close(false);
      steps = (App.C.tour || []).filter(function (s) { return !s.target || target(s); });
      if (!steps.length) return;
      layer = document.createElement("div");
      layer.className = "tour"; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true");
      layer.innerHTML = '<div class="tour-spot" hidden></div><div class="tour-card middle"></div>';
      document.body.appendChild(layer);
      window.addEventListener("resize", place);
      show(0);
    },
    close: close
  };
  window.addEventListener("hashchange", function () { close(false); });
})();
