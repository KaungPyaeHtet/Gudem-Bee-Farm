/* Owner statistics (staff only, PIN). Numbers come from api/stats.js.
 * "Download all data (CSV)" saves every day since STATS_START as a spreadsheet file (a backup and a monthly report). */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, setActions = App.setActions;

  // Owner dashboard. PIN is checked by the server (ADMIN_PIN env var); kept only for this browser tab.
  // On a computer (localhost) there is no stats server, so read the live numbers from the site in content.json "farm.siteUrl".
  function statsUrl() {
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    return local && App.C.farm.siteUrl ? App.C.farm.siteUrl.replace(/\/$/, "") + "/api/stats" : "api/stats";
  }

  var STATS_START = "2026-12-11"; // first day of counting

  // Every day since the start, as CSV: one row per day, one column per number (opens in Excel / Google Sheets).
  function csv(data) {
    var F = App.C.feedback || { rate: [], from: [] };
    var head = ["date", "visitors", "checkins", "finished", "badges"]
      .concat(App.C.languages.map(function (l) { return "lang_" + l.code; }))
      .concat(App.BEES.map(function (b) { return "hive" + b.sign + "_" + b.id; }))
      .concat(F.rate.map(function (o) { return "rating_" + o.id; }))
      .concat(F.from.map(function (o) { return "from_" + o.id; }));
    var rows = data.days.slice().reverse().map(function (d) {
      return [d.date, d.visits, d.checkin || 0, d.finish, d.badge || 0]
        .concat(App.C.languages.map(function (l) { return d.lang[l.code] || 0; }))
        .concat(App.BEES.map(function (b) { return d.scans[b.id] || 0; }))
        .concat(F.rate.map(function (o) { return (d.rate || {})[o.id] || 0; }))
        .concat(F.from.map(function (o) { return (d.from || {})[o.id] || 0; })).join(",");
    });
    return head.join(",") + "\n" + rows.join("\n") + "\n";
  }
  function saveFile(name, text) {
    var url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    var a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function sum(days, field, id) { return days.reduce(function (s, d) { return s + (((d[field] || {})[id]) || 0); }, 0); }

  App.pages.admin = function () {
    var KEY_PIN = "gudem.adminPin", pin = null;
    try { pin = sessionStorage.getItem(KEY_PIN); } catch (e) {}
    function form(msg) {
      app.innerHTML =
        "<h1>" + ui("adminTitle") + "</h1>" +
        (msg ? '<p class="lead" style="color:#A0361C">' + msg + "</p>" : "") +
        '<form class="section stack" id="pin-form"><label for="pin" class="muted">' + ui("adminPin") + "</label>" +
        '<input id="pin" type="password" inputmode="numeric" autocomplete="current-password" required ' +
        'style="min-height:60px;font:inherit;font-size:1.4rem;padding:0 16px;border-radius:14px;border:1.5px solid var(--line);background:var(--surface)">' +
        '<button class="btn" type="submit">' + ui("adminEnter") + "</button></form>" +
        '<p class="muted" style="margin-top:16px;font-size:.9rem">' + ui("privacyNote") + "</p>";
      document.getElementById("pin-form").addEventListener("submit", function (e) {
        e.preventDefault();
        pin = document.getElementById("pin").value;
        try { sessionStorage.setItem(KEY_PIN, pin); } catch (er) {}
        load();
      });
    }
    function load() {
      if (navigator.onLine === false) return form(ui("adminOffline"));
      app.innerHTML = '<div class="loading"><img class="brand-logo" src="assets/logo-192.png" alt="" width="72" height="72"></div>';
      fetch(statsUrl() + "?days=7&bees=" + App.BEES.map(function (b) { return b.id; }).join(","), { headers: { "x-admin-pin": pin }, cache: "no-store" })
        .then(function (r) {
          if (r.status === 401) { try { sessionStorage.removeItem(KEY_PIN); } catch (e) {} throw ui("adminWrongPin"); }
          if (!r.ok) throw ui("adminNotReady");
          return r.json();
        })
        .then(show)
        .catch(function (m) { form(typeof m === "string" ? m : ui("adminNotReady")); });
    }
    function bar(n, max) { return '<span class="meter"><i class="on" style="flex:none;width:' + (max ? Math.round(n / max * 100) : 0) + '%;background:var(--honey)"></i></span>'; }
    function show(data) {
      var today = data.days[0];
      var tile = function (ic, v, label) { return '<div class="fact">' + icon(ic) + '<div class="v">' + v + '</div><div class="l">' + label + "</div></div>"; };
      var langs = App.C.languages.map(function (l) { return '<div class="taste-row"><span>' + esc(l.code.toUpperCase()) + "</span>" + bar(today.lang[l.code] || 0, today.visits) + "</div>"; }).join("");
      var maxScan = Math.max.apply(null, App.BEES.map(function (b) { return today.scans[b.id] || 0; }).concat([1]));
      var scans = App.BEES.map(function (b) {
        return '<div class="row"><span class="sign-letter">' + esc(b.sign) + '</span><span style="flex:1">' + esc(t(b.name)) +
          bar(today.scans[b.id] || 0, maxScan) + '</span><strong style="min-width:2ch;text-align:right">' + (today.scans[b.id] || 0) + "</strong></div>";
      }).join("");
      var F = App.C.feedback || { rate: [], from: [] };
      var listOf = function (field, opts) {
        var tot = opts.reduce(function (s, o) { return s + sum(data.days, field, o.id); }, 0);
        return opts.map(function (o) { var v = sum(data.days, field, o.id); return '<div class="row"><span style="flex:1">' + esc(t(o.label)) + bar(v, tot) + '</span><strong style="min-width:2ch;text-align:right">' + v + "</strong></div>"; }).join("");
      };
      var maxDay = Math.max.apply(null, data.days.map(function (d) { return d.visits; }).concat([1]));
      var week = data.days.slice().reverse().map(function (d) {
        return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px">' +
          '<strong style="font-size:.9rem">' + d.visits + "</strong>" +
          '<span style="width:100%;max-width:32px;height:' + Math.max(4, Math.round(d.visits / maxDay * 120)) + 'px;background:' + (d === today ? "var(--honey)" : "var(--line)") + ';border-radius:6px"></span>' +
          '<span class="muted" style="font-size:.75rem">' + esc(d.date.slice(8)) + "/" + esc(d.date.slice(5, 7)) + "</span></div>";
      }).join("");
      app.innerHTML =
        '<h1>' + ui("adminTitle") + '</h1><p class="muted" style="margin-top:4px">' + ui("today") + " · " + esc(today.date) + " · " + esc(data.timezone) + "</p>" +
        '<section class="section"><div class="fact-grid">' + tile("person", today.visits, ui("visitors")) + tile("qr", today.checkin || 0, ui("checkins")) + tile("check", today.finish, ui("finished")) + tile("hex", today.badge || 0, ui("badges")) + "</div></section>" +
        '<section class="section"><h2>' + icon("qr") + ui("hivePages") + '</h2><div class="panel">' + scans + "</div></section>" +
        '<section class="section"><h2>' + icon("globe") + ui("languages") + '</h2><div class="panel taste">' + langs + "</div></section>" +
        '<section class="section"><h2>' + icon("route") + ui("lastDays", { n: data.days.length }) + '</h2><div class="panel" style="display:flex;align-items:flex-end;gap:6px;padding:16px;min-height:180px">' + week + "</div></section>" +
        '<section class="section"><h2>' + icon("smile") + ui("adminRating") + '</h2><div class="panel">' + listOf("rate", F.rate) + "</div></section>" +
        '<section class="section"><h2>' + icon("globe") + ui("adminFrom") + '</h2><div class="panel">' + listOf("from", F.from) + "</div></section>" +
        '<section class="section stack"><button type="button" class="btn" id="csv">' + icon("download") + ui("adminCsv") + '</button><p class="muted" style="font-size:.9rem">' + ui("adminCsvHint") + "</p></section>" +
        '<p class="muted" style="margin-top:16px;font-size:.9rem">' + ui("privacyNote") + "</p>" +
        '<div class="section stack"><button type="button" class="btn quiet" id="lock">' + icon("no-entry") + ui("logout") + "</button></div>";
      setActions('<button type="button" class="btn" id="refresh">' + icon("reset") + ui("refresh") + "</button>");
      document.getElementById("refresh").addEventListener("click", load);
      document.getElementById("csv").addEventListener("click", function () {
        var btn = this, days = Math.max(7, Math.floor((Date.parse(App.farmDate()) - Date.parse(STATS_START)) / 864e5) + 1);
        btn.disabled = true;
        fetch(statsUrl() + "?days=" + days + "&bees=" + App.BEES.map(function (b) { return b.id; }).join(","), { headers: { "x-admin-pin": pin }, cache: "no-store" })
          .then(function (r) { if (!r.ok) throw 0; return r.json(); })
          .then(function (all) { saveFile("gudem-visitors-" + App.farmDate() + ".csv", csv(all)); })
          .catch(function () { alert(ui("adminNotReady")); })
          .then(function () { btn.disabled = false; });
      });
      document.getElementById("lock").addEventListener("click", function () { try { sessionStorage.removeItem(KEY_PIN); } catch (e) {} form(""); });
    }
    if (pin) load(); else form("");
  };
})();
