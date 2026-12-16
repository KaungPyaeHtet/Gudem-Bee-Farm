/* Staff page (staff PIN; not linked in the guide, opened from the staff QR card): owner statistics (api/stats.js) and
 * "Bees & shop" (#/admin?view=show): switch a bee the farm no longer keeps, or a sold-out product, off for every visitor (api/settings.js).
 * "Visitors" = people checked in at the entrance (a group adds the number of people its leader entered). Guide opens are only used for the languages.
 * Filter: one Day, one Month (Jan to Dec of a year), one Year, or All (every day since STATS_START). Every day is kept forever.
 * "Download this period (CSV)" saves the chosen period as a spreadsheet file: one row per day, a Total row at the bottom. */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, setActions = App.setActions;

  // On a computer (localhost) there is no stats server, so read the live numbers from the site in content.json "farm.siteUrl".
  function statsUrl() {
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    return local && App.C.farm.siteUrl ? App.C.farm.siteUrl.replace(/\/$/, "") + "/api/stats" : "api/stats";
  }

  var STATS_START = "2026-12-16"; // first day of counting (numbers before this were cleared for the new start)
  var KEY = "gudem.adminFilter"; // the chosen filter, remembered in this browser tab

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function lastDay(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); } // m = 1..12
  // Month names in the chosen language (Jan ... Dec), from the browser, so no text is hard-coded.
  function monthName(m, long) {
    try { return new Date(Date.UTC(2026, m - 1, 15)).toLocaleDateString(App.lang === "zh" ? "zh-CN" : App.lang, { month: long ? "long" : "short", timeZone: "UTC" }); }
    catch (e) { return String(m); }
  }
  function niceDay(d) { return App.niceDate ? App.niceDate(d) : d; }

  // The period of a filter: { from, to, title }.
  function period(f) {
    var today = App.farmDate();
    if (f.kind === "day") return { from: f.day, to: f.day, title: niceDay(f.day) };
    if (f.kind === "month") return { from: f.year + "-" + pad(f.month) + "-01", to: f.year + "-" + pad(f.month) + "-" + pad(lastDay(f.year, f.month)), title: monthName(f.month, true) + " " + f.year };
    if (f.kind === "year") return { from: f.year + "-01-01", to: f.year + "-12-31", title: String(f.year) };
    return { from: STATS_START, to: today, title: ui("adminAll") };
  }
  function clampFrom(p) { return p.from < STATS_START ? STATS_START : p.from; }

  // Totals of a list of days.
  function totals(days) {
    var s = { visits: 0, checkin: 0, lang: {}, rate: {}, from: {} };
    days.forEach(function (d) {
      ["visits", "checkin"].forEach(function (k) { s[k] += d[k] || 0; });
      ["lang", "rate", "from"].forEach(function (g) { Object.keys(d[g] || {}).forEach(function (k) { s[g][k] = (s[g][k] || 0) + (d[g][k] || 0); }); });
    });
    return s;
  }

  // CSV of the period: one row per day (oldest first), then a Total row. Column names in the dashboard's language.
  function csv(days) {
    var F = App.C.feedback || { rate: [], from: [] };
    function q(v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var head = [ui("adminDate"), ui("visitors")]
      .concat(F.from.map(function (o) { return t(o.label); }))
      .concat(App.C.languages.map(function (l) { return l.label; }))
      .concat(F.rate.map(function (o) { return t(o.label); }));
    function line(label, d) {
      return [label, d.checkin || 0]
        .concat(F.from.map(function (o) { return (d.from || {})[o.id] || 0; }))
        .concat(App.C.languages.map(function (l) { return (d.lang || {})[l.code] || 0; }))
        .concat(F.rate.map(function (o) { return (d.rate || {})[o.id] || 0; })).map(q).join(",");
    }
    var rows = days.slice().reverse().map(function (d) { return line(d.date, d); });
    return "﻿" + head.map(q).join(",") + "\n" + rows.join("\n") + "\n" + line(ui("adminTotal"), totals(days)) + "\n"; // ﻿: Excel reads the Chinese / Indonesian names correctly
  }
  function saveFile(name, text) {
    var url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    var a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  // Two staff views: the numbers, and "Bees & shop" (switch a bee or a product off for every visitor).
  function viewTabs(cur) {
    return '<div class="adm-tabs adm-views" role="group">' +
      '<a href="#/admin" aria-pressed="' + (cur === "stats") + '">' + icon("person") + ui("adminViewStats") + "</a>" +
      '<a href="#/admin?view=show" aria-pressed="' + (cur === "show") + '">' + icon("hex") + ui("adminViewShow") + "</a></div>";
  }

  /* ---------- Bees & shop: what visitors see (api/settings.js) ---------- */
  function showView(pin) {
    var S = { hiddenBees: (App.settings && App.settings.hiddenBees || []).slice(), hiddenProducts: (App.settings && App.settings.hiddenProducts || []).slice() };
    function sw(kind, id, pic, name, sub) {
      var list = kind === "bee" ? S.hiddenBees : S.hiddenProducts, on = list.indexOf(id) === -1;
      return '<div class="show-row' + (on ? "" : " off") + '"><span class="show-pic">' + pic + '</span><span class="show-name"><strong>' + name + "</strong>" +
        (sub ? "<small>" + sub + "</small>" : "") + "</span>" +
        '<button type="button" class="switch" role="switch" aria-checked="' + on + '" data-kind="' + kind + '" data-id="' + esc(id) + '" aria-label="' + esc(name.replace(/<[^>]+>/g, "")) + '">' +
        "<i></i><span>" + ui(on ? "showOn" : "showOff") + "</span></button></div>";
    }
    function draw(msg) {
      var bees = App.ALL_BEES.slice().sort(function (a, b) { return Number(a.sign) - Number(b.sign); }).map(function (b) {
        return sw("bee", b.id, App.beePic(b), App.nm(t(b.short || b.name)), ui("hiveN", { n: esc(b.sign) }));
      }).join("");
      var prods = App.C.allProducts.map(function (p) {
        return sw("product", p.id, p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : "", App.withNames(t(p.name)), esc(p.price || ""));
      }).join("");
      app.innerHTML = "<h1>" + ui("adminTitle") + "</h1>" + viewTabs("show") +
        '<p class="lead" style="margin-top:12px">' + ui("showHint") + "</p>" +
        '<p class="show-status" id="show-status" aria-live="polite">' + (msg || "") + "</p>" +
        '<section class="section"><h2>' + icon("bee") + ui("showBees") + '</h2><div class="panel show-list">' + bees + "</div>" +
          '<p class="muted" style="font-size:.9rem;margin-top:8px">' + ui("showSignsNote") + "</p></section>" +
        '<section class="section"><h2>' + icon("bag") + ui("showProducts") + '</h2><div class="panel show-list">' + prods + "</div></section>" +
        '<div class="section stack"><button type="button" class="btn quiet" id="lock">' + icon("no-entry") + ui("staffLock") + "</button></div>";
      setActions("");
      document.getElementById("lock").addEventListener("click", App.staffLock);
      app.querySelectorAll(".switch").forEach(function (b) { b.addEventListener("click", function () { toggle(b.dataset.kind, b.dataset.id); }); });
    }
    function toggle(kind, id) {
      var list = kind === "bee" ? S.hiddenBees : S.hiddenProducts, i = list.indexOf(id);
      if (i === -1) {
        if (kind === "bee" && S.hiddenBees.length >= App.ALL_BEES.length - 1) return draw('<span class="bad">' + ui("showLastBee") + "</span>");
        list.push(id);
      } else list.splice(i, 1);
      draw(ui("showSaving"));
      fetch(App.settingsUrl(), { method: "POST", headers: { "x-staff-pin": pin, "Content-Type": "application/json" }, body: JSON.stringify(S), cache: "no-store" })
        .then(function (r) {
          if (r.status === 401) { App.staffLock(); throw ui("staffWrongPin"); }
          if (!r.ok) throw ui("adminNotReady");
          return r.json();
        })
        .then(function (saved) {
          S = saved; App.store("set", App.KEY.SETTINGS, JSON.stringify(saved)); App.applySettings(saved);
          draw('<span class="good">' + icon("check") + ui("showSaved") + "</span>");
        })
        .catch(function (m) { // put the switch back: nothing was saved
          if (i === -1) list.splice(list.indexOf(id), 1); else list.push(id);
          draw('<span class="bad">' + (typeof m === "string" ? m : ui("adminNotReady")) + "</span>");
        });
    }
    draw("");
    // Show the newest switches (another staff phone may have changed them).
    fetch(App.settingsUrl(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
      if (!s || !document.getElementById("show-status")) return;
      S = { hiddenBees: s.hiddenBees || [], hiddenProducts: s.hiddenProducts || [] };
      App.store("set", App.KEY.SETTINGS, JSON.stringify(S)); App.applySettings(S); draw("");
    }).catch(function () {});
  }

  App.pages.admin = function (query) {
    if (query && query.view === "show") return App.staffGate(ui("adminTitle"), showView);
    var pin = "", today = App.farmDate(), thisYear = +today.slice(0, 4), data = null, ask = 0; // ask: only the newest request is shown (quick taps)
    var f = { kind: "day", day: today, month: +today.slice(5, 7), year: thisYear };
    try { var saved = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (saved && saved.kind) f = saved; } catch (e) { /* private mode */ }

    function form(msg) { // shown only when the numbers cannot be loaded (offline / stats not set up)
      app.innerHTML = "<h1>" + ui("adminTitle") + '</h1><p class="lead" style="color:#A0361C">' + msg + "</p>" +
        '<div class="section stack"><button type="button" class="btn" id="retry">' + icon("reset") + ui("refresh") + "</button></div>";
      document.getElementById("retry").addEventListener("click", load);
    }
    function load() {
      try { sessionStorage.setItem(KEY, JSON.stringify(f)); } catch (e) { /* private mode */ }
      if (navigator.onLine === false) return form(ui("adminOffline"));
      var p = period(f), mine = ++ask;
      var box = document.getElementById("adm-body");
      if (box) { box.style.opacity = ".4"; box.setAttribute("aria-busy", "true"); } // dimmed while the new numbers load
      else app.innerHTML = '<div class="loading"><img class="brand-logo" src="assets/logo-192.png" alt="" width="72" height="72"></div>';
      fetch(statsUrl() + "?from=" + clampFrom(p) + "&to=" + p.to, { headers: { "x-staff-pin": pin }, cache: "no-store" })
        .then(function (r) {
          if (mine !== ask) throw null; // a newer filter was chosen meanwhile
          if (r.status === 401) { App.staffLock(); throw ui("staffWrongPin"); }
          if (!r.ok) throw ui("adminNotReady");
          return r.json();
        })
        .then(function (d) { if (mine === ask) { data = d; show(); } })
        .catch(function (m) { if (m !== null && mine === ask) form(typeof m === "string" ? m : ui("adminNotReady")); });
    }
    function pct(v, tot) { return tot ? Math.round(v / tot * 100) : 0; }
    // One row per answer: name, number, percent, and a bar on a light track (empty track when 0).
    function listRows(opts, counts) {
      var tot = opts.reduce(function (s, o) { return s + (counts[o.id] || 0); }, 0);
      return opts.map(function (o) {
        var v = counts[o.id] || 0;
        return '<div class="adm-row"><div class="adm-row-top"><span>' + esc(o.label) + '</span><strong>' + v + ' <small>' + pct(v, tot) + "%</small></strong></div>" +
          '<span class="adm-track"><i style="width:' + pct(v, tot) + '%"></i></span></div>';
      }).join("");
    }
    // Indonesia / Foreign: one split bar with the two numbers underneath (the locals' main question).
    function homeSplit(opts, counts) {
      var tot = opts.reduce(function (s, o) { return s + (counts[o.id] || 0); }, 0);
      return '<div class="panel adm-split"><div class="adm-split-bar' + (tot ? "" : " empty") + '">' + opts.map(function (o, i) {
        return '<i class="c' + i + '" style="flex-grow:' + (counts[o.id] || 0) + '"></i>';
      }).join("") + '</div><div class="adm-split-keys">' + opts.map(function (o, i) {
        var v = counts[o.id] || 0;
        return '<div class="adm-key"><span class="dot c' + i + '"></span><span class="adm-key-name">' + esc(o.label) + '</span><strong>' + v + "</strong><small>" + pct(v, tot) + "%</small></div>";
      }).join("") + "</div></div>";
    }
    // Bars over time: days of the month, months of the year, or months / years for All.
    function chart(days) {
      if (f.kind === "day" || !days.length) return "";
      var groups = [], byKey = {};
      var by = f.kind === "month" ? "day" : f.kind === "year" ? "month" : (days[days.length - 1].date.slice(0, 4) === days[0].date.slice(0, 4) ? "month" : "year");
      if (f.kind === "year") for (var m = 1; m <= 12; m++) { var k0 = f.year + "-" + pad(m); byKey[k0] = { key: k0, label: monthName(m), v: 0 }; groups.push(byKey[k0]); }
      days.slice().reverse().forEach(function (d) {
        var k = by === "day" ? d.date : by === "month" ? d.date.slice(0, 7) : d.date.slice(0, 4);
        if (!byKey[k]) { byKey[k] = { key: k, label: by === "day" ? String(+d.date.slice(8)) : by === "month" ? monthName(+d.date.slice(5, 7)) : k, v: 0 }; groups.push(byKey[k]); }
        byKey[k].v += d.checkin || 0; // visitors = people checked in at the entrance
      });
      var max = Math.max.apply(null, groups.map(function (g) { return g.v; }).concat([1])), many = groups.length > 14;
      return '<section class="section"><h2>' + icon("route") + ui("adminChart") + '</h2><div class="panel adm-chart">' +
        groups.map(function (g, i) {
          var showLabel = !many || i === 0 || i === groups.length - 1 || (i + 1) % 5 === 0;
          return '<div class="adm-col">' + (many ? "" : "<strong>" + g.v + "</strong>") +
            '<span class="adm-bar" style="height:' + Math.max(3, Math.round(g.v / max * 120)) + 'px" title="' + esc(g.label) + ": " + g.v + '"></span>' +
            "<small>" + (showLabel ? esc(g.label) : "&nbsp;") + "</small></div>";
        }).join("") + "</div></section>";
    }
    function years() { var a = []; for (var y = +STATS_START.slice(0, 4); y <= thisYear; y++) a.push(y); return a; }
    function filterBar() {
      var kinds = ["day", "month", "year", "all"], names = { day: "adminDay", month: "adminMonth", year: "adminYear", all: "adminAll" };
      var tabs = '<div class="adm-tabs" role="group">' + kinds.map(function (k) {
        return '<button type="button" data-kind="' + k + '" aria-pressed="' + (f.kind === k) + '">' + ui(names[k]) + "</button>";
      }).join("") + "</div>";
      var yearSel = '<select id="adm-year" class="adm-input">' + years().map(function (y) { return '<option value="' + y + '"' + (y === f.year ? " selected" : "") + ">" + y + "</option>"; }).join("") + "</select>";
      var extra = "";
      if (f.kind === "day") extra = '<input type="date" id="adm-day" class="adm-input" min="' + STATS_START + '" max="' + today + '" value="' + esc(f.day) + '">';
      else if (f.kind === "month") {
        extra = yearSel + '<div class="adm-months">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) {
          var future = f.year === thisYear && m > +today.slice(5, 7), before = (f.year + "-" + pad(m)) < STATS_START.slice(0, 7);
          return '<button type="button" data-month="' + m + '" aria-pressed="' + (f.month === m) + '"' + (future || before ? " disabled" : "") + ">" + esc(monthName(m)) + "</button>";
        }).join("") + "</div>";
      } else if (f.kind === "year") extra = yearSel;
      return '<div class="adm-filter">' + tabs + (extra ? '<div class="adm-extra">' + extra + "</div>" : "") + "</div>";
    }
    function show() {
      var days = data.days, s = totals(days), p = period(f), F = App.C.feedback || { rate: [], from: [] };
      var label = function (o) { return { id: o.id, label: t(o.label) }; };
      app.innerHTML =
        "<h1>" + ui("adminTitle") + "</h1>" + viewTabs("stats") + '<p class="muted" style="margin-top:8px">' + ui("adminSince", { date: esc(niceDay(STATS_START)) }) + " · " + esc(data.timezone) + "</p>" +
        filterBar() +
        '<div id="adm-body">' +
        '<section class="adm-hero"><span class="adm-hero-period">' + icon("clock") + esc(p.title) + "</span>" +
          '<div class="adm-hero-main"><span class="adm-hero-ic">' + icon("people") + '</span><div><div class="adm-hero-n">' + s.checkin + "</div>" +
          '<div class="adm-hero-l">' + ui("visitors") + '</div><div class="adm-hero-s">' + ui("visitorsSub") + "</div></div></div></section>" +
        '<section class="section"><h2>' + icon("globe") + ui("adminFrom") + "</h2>" + homeSplit(F.from.map(label), s.from) + "</section>" +
        chart(days) +
        '<section class="section"><h2>' + icon("globe") + ui("languages") + '</h2><div class="panel adm-list">' + listRows(App.C.languages.map(function (l) { return { id: l.code, label: l.label }; }), s.lang) + "</div></section>" +
        '<section class="section"><h2>' + icon("smile") + ui("adminRating") + '</h2><div class="panel adm-list">' + listRows(F.rate.map(label), s.rate) + "</div></section>" +
        '<section class="section stack"><button type="button" class="btn" id="csv">' + icon("download") + ui("adminCsv") + '</button><p class="muted" style="font-size:.9rem">' + ui("adminCsvHint") + "</p></section>" +
        '<p class="muted" style="margin-top:16px;font-size:.9rem">' + ui("privacyNote") + "</p>" +
        '<div class="section stack"><button type="button" class="btn quiet" id="lock">' + icon("no-entry") + ui("staffLock") + "</button></div></div>";
      setActions('<button type="button" class="btn" id="refresh">' + icon("reset") + ui("refresh") + "</button>");
      document.getElementById("refresh").addEventListener("click", load);
      document.getElementById("lock").addEventListener("click", App.staffLock);
      document.getElementById("csv").addEventListener("click", function () {
        saveFile("gudem-visitors-" + (f.kind === "all" ? "all-" + today : clampFrom(p) + (p.from === p.to ? "" : "_" + (p.to > today ? today : p.to))) + ".csv", csv(days));
      });
      app.querySelectorAll("[data-kind]").forEach(function (b) { b.addEventListener("click", function () { f.kind = b.dataset.kind; load(); }); });
      app.querySelectorAll("[data-month]").forEach(function (b) { b.addEventListener("click", function () { f.month = +b.dataset.month; load(); }); });
      var ys = document.getElementById("adm-year");
      if (ys) ys.addEventListener("change", function () {
        f.year = +ys.value;
        if (f.year === thisYear && f.month > +today.slice(5, 7)) f.month = +today.slice(5, 7);
        if (f.year + "-" + pad(f.month) < STATS_START.slice(0, 7)) f.month = +STATS_START.slice(5, 7);
        load();
      });
      var ds = document.getElementById("adm-day");
      if (ds) ds.addEventListener("change", function () { if (/^\d{4}-\d{2}-\d{2}$/.test(ds.value)) { f.day = ds.value; load(); } });
    }
    App.staffGate(ui("adminTitle"), function (p) { pin = p; load(); });
  };
})();
