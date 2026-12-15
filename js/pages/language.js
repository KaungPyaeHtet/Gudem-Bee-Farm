/* Language screen: the very first screen. Mr Meldi (the farm guide) welcomes the visitor, then three big buttons (EN / ID / 中文). */
(function () {
  "use strict";
  var app = App.app, store = App.store, esc = App.esc;

  App.pages.language = function () {
    var btns = App.C.languages.map(function (l) {
      return '<button type="button" data-lang="' + esc(l.code) + '" aria-pressed="' + (l.code === App.lang) + '">' + esc(l.label) + "</button>";
    }).join("");
    var title = App.C.languages.map(function (l) { return esc(App.C.ui.chooseLanguage[l.code] || App.C.ui.chooseLanguage.en); }).join(" · ");
    app.innerHTML =
      '<section class="lang-screen">' +
      (App.guideHero() || '<img class="logo brand-logo" src="assets/logo.jpg" alt="">') +
      '<p class="hello">' + App.C.languages.map(function (l) { return esc(App.C.ui.welcome[l.code] || App.C.ui.welcome.en); }).join(" · ") + "</p>" +
      "<h1>" + esc(App.C.farm.name.en) + "</h1>" +
      '<p class="sub">' + title + "</p>" +
      '<div class="lang-list">' + btns + "</div></section>";
    app.querySelectorAll("[data-lang]").forEach(function (b) {
      b.addEventListener("click", function () {
        App.lang = b.dataset.lang;
        store("set", App.KEY.LANG, App.lang);
        if (App.precacheMedia) setTimeout(App.precacheMedia, 3000); // save this language's voices for offline
        var after = store("get", App.KEY.AFTER_LANG);
        store("del", App.KEY.AFTER_LANG);
        App.go(after || (store("get", App.KEY.CHECKIN) ? "#/passport" : "#/start"));
      });
    });
  };
})();
