/* Help: emergency phone numbers first, bee-bite first aid and safety, then toilet, reception, FAQ, staff links.
 * Numbers and texts are in content.json "emergency" (the farm number is a template until the owner fills it in). */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon;

  function emergency() {
    var E = App.C.emergency;
    if (!E) return "";
    var phones = E.phones.map(function (ph) {
      var num = String(ph.number || ""), tel = num.replace(/[^+\d]/g, "");
      return '<div class="row sos-row' + (ph.main ? " main" : "") + '"><span class="bubble">' + icon(ph.icon) + "</span>" +
        '<span class="sos-label"><strong>' + esc(t(ph.label)) + "</strong>" + (num ? "<small>" + esc(num) + "</small>" : "") + "</span>" +
        (tel ? '<a class="btn sos-call" href="tel:' + esc(tel) + '" aria-label="' + ui("callNow") + " " + esc(num) + '">' + icon("phone") + "<span>" + esc(num) + "</span></a>" : "") + "</div>";
    }).join("");
    return '<section class="section"><h2 class="sos-h">' + icon("alert") + ui("emergencyTitle") + '</h2><div class="panel sos">' + phones + "</div></section>" +
      '<section class="section"><h2>' + icon("drop") + ui("firstAidTitle") + "</h2>" + App.rows(E.firstAid) + "</section>" +
      '<section class="section"><h2>' + icon("person") + ui("protectTitle") + "</h2>" + App.suitCard() + App.rows(E.protect) + "</section>";
  }

  App.pages.help = function () {
    setTimeout(function () {
      var b = document.getElementById("tour-again");
      if (b) b.addEventListener("click", function () { App.go("#/passport"); setTimeout(App.tour.start, 500); });
    }, 0);
    var faq = App.C.faq.map(function (f) {
      return "<details><summary>" + esc(t(f.q)) + icon("chevron", "chev") + "</summary><p>" + esc(t(f.a)) + "</p></details>";
    }).join("");
    app.innerHTML =
      '<div class="center"><img class="help-hero" src="assets/illus/help.svg" alt=""><h1>' + ui("helpTitle") + '</h1><p class="lead">' + ui("helpText") + "</p></div>" +
      '<section class="section"><button type="button" class="btn quiet tour-again" id="tour-again">' + App.art("bee") + "<span>" + ui("tourAgain") + "</span></button></section>" +
      emergency() +
      '<section class="section stack">' +
      '<a class="btn" href="#/map?place=13">' + icon("toilet") + ui("findToilet") + "</a>" +
      '<a class="btn quiet" href="#/map?place=11">' + icon("map") + ui("helpMap") + "</a>" +
      '<a class="btn quiet" href="#/language">' + icon("globe") + ui("language") + "</a>" +
      '<a class="btn quiet" href="https://instagram.com/' + esc(App.C.farm.instagram) + '" target="_blank" rel="noopener">' + icon("instagram") + "@" + esc(App.C.farm.instagram) + "</a></section>" +
      '<section class="section"><h2>' + icon("help") + ui("faqTitle") + '</h2><div class="panel faq">' + faq + "</div></section>" +
      '<section class="section"><h2>' + icon("person") + ui("staffArea") + '</h2><div class="panel">' +
      '<a class="row" href="#/admin" style="text-decoration:none"><span class="bubble">' + icon("route") + "</span>" + ui("adminTitle") + "</a>" +
      '<a class="row" href="#/signs" style="text-decoration:none"><span class="bubble">' + icon("print") + "</span>" + ui("signsTitle") + "</a></div></section>";
  };
})();
