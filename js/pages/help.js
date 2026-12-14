/* Help: toilet, reception, FAQ, staff links. */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon;

  App.pages.help = function () {
    var faq = App.C.faq.map(function (f) {
      return "<details><summary>" + esc(t(f.q)) + icon("chevron", "chev") + "</summary><p>" + esc(t(f.a)) + "</p></details>";
    }).join("");
    app.innerHTML =
      '<div class="center"><div class="big-mark honey">' + icon("home") + "</div><h1>" + ui("helpTitle") + '</h1><p class="lead">' + ui("helpText") + "</p></div>" +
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
