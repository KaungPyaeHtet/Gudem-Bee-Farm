/* Shop: honey products and prices from content.json "products". */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, jarSvg = App.jarSvg;

  App.pages.shop = function () {
    var cards = App.C.products.map(function (p) {
      var name = t(p.name);
      return '<article class="product"><div class="product-img">' + (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(name) + '" loading="lazy">' : jarSvg(p.color, name)) + "</div>" +
        "<div><h3>" + esc(name) + '</h3><div class="meta">' + esc(p.size) + '</div><div class="price">' + esc(p.price) + '</div><p class="desc">' + esc(t(p.description)) + "</p></div></article>";
    }).join("");
    app.innerHTML =
      "<h1>" + ui("shopTitle") + "</h1>" +
      '<section class="section"><div class="panel">' + cards + "</div></section>" +
      '<section class="section"><div class="panel">' +
      '<div class="row"><span class="bubble">' + icon("gift") + "</span><span>" + ui("shopIncluded") + "</span></div>" +
      '<div class="row"><span class="bubble dark">' + icon("home") + "</span><strong>" + ui("shopBuyAt") + "</strong></div></div></section>" +
      '<section class="section"><details class="more"><summary><span class="bubble">' + icon("bulb") + "</span>" + ui("whyTasteTitle") + icon("chevron", "chev") +
      '</summary><div class="body"><p>' + ui("whyTasteText") + "</p></div></details></section>";
  };
})();
