/* Help: tour replay, the farm's phone number (content.json "contact", a template until the owner fills it in),
 * toilet, map, language, Instagram, FAQ, staff links. */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon;

  function contact() {
    var c = App.C.contact;
    if (!c || !c.number) return "";
    var num = String(c.number), tel = num.replace(/[^+\d]/g, "");
    return '<section class="section"><h2>' + icon("phone") + ui("contactTitle") + '</h2><div class="panel"><div class="row contact-row">' +
      '<span class="bubble">' + icon("phone") + '</span><strong class="contact-label">' + esc(t(c.label)) + "</strong>" +
      '<a class="btn contact-call" href="tel:' + esc(tel) + '" aria-label="' + ui("callNow") + " " + esc(num) + '">' + icon("phone") + "<span>" + esc(num) + "</span></a></div></div></section>";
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
      contact() +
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
