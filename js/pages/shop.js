/* Shop: honey products and prices from content.json "products", then honey fun facts ("funFacts").
 * A product with an empty price shows "Ask at reception". */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, jarSvg = App.jarSvg;

  App.pages.shop = function () {
    var cards = App.C.products.map(function (p) {
      var name = t(p.name);
      return '<article class="product"><div class="product-img">' + (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(name) + '" loading="lazy">' : jarSvg(p.color, name)) + "</div>" +
        "<div><h3>" + esc(name) + "</h3>" + (p.size ? '<div class="meta">' + esc(p.size) + "</div>" : "") +
        '<div class="price">' + (p.price ? esc(p.price) : ui("askPrice")) + '</div><p class="desc">' + esc(t(p.description)) + "</p></div></article>";
    }).join("");
    app.innerHTML =
      "<h1>" + ui("shopTitle") + "</h1>" +
      '<section class="section"><div class="panel">' + cards + "</div></section>" +
      '<section class="section"><div class="panel">' +
      '<div class="row">' + App.art("gift") + "<span>" + ui("shopIncluded") + "</span></div>" +
      '<div class="row">' + App.art("bag") + "<strong>" + ui("shopBuyAt") + "</strong></div></div></section>" +
      '<section class="section"><h2>' + icon("bulb") + ui("funFactsTitle") + "</h2>" + App.rows(App.C.funFacts || []) + "</section>";
  };
})();
