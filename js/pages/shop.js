/* Shop: what visitors can buy at the farm (content.json "products"), as picture cards in two groups:
 * "Our honey" (group "honey") and "More from the farm" (group "more": drink, honey sticks, soap, crochet bee).
 * Then "About our honey" facts ("funFacts"). A product with an empty price shows "Ask at reception". */
(function () {
  "use strict";
  var app = App.app, esc = App.esc, t = App.t, ui = App.ui, icon = App.icon, jarSvg = App.jarSvg;

  function card(p) {
    var name = t(p.name), size = t(p.size);
    return '<article class="shop-card"><div class="shop-pic">' +
        (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(name) + '" loading="lazy" width="480" height="600">' : jarSvg(p.color, name)) +
        (size ? '<span class="shop-size">' + esc(size) + "</span>" : "") + "</div>" +
      '<div class="shop-info"><h3>' + App.withNames(name) + '</h3><div class="shop-price">' + (p.price ? esc(p.price) : ui("askPrice")) + "</div>" +
        (p.priceNote ? '<div class="shop-price2">' + esc(t(p.priceNote)) + "</div>" : "") +
      '<p class="shop-desc">' + App.withNames(t(p.description)) + "</p></div></article>";
  }
  function group(id, title, ic) {
    var list = App.C.products.filter(function (p) { return (p.group || "honey") === id; });
    return list.length ? '<section class="section"><h2>' + icon(ic) + ui(title) + '</h2><div class="shop-grid">' + list.map(card).join("") + "</div></section>" : "";
  }

  App.pages.shop = function () {
    app.innerHTML =
      "<h1>" + ui("shopTitle") + "</h1>" +
      '<p class="shop-pay">' + icon("bag") + "<span>" + ui("shopPay") + "</span></p>" +
      group("honey", "shopHoney", "jar") +
      group("more", "shopMore", "gift") +
      '<section class="section"><h2>' + icon("bulb") + ui("funFactsTitle") + "</h2>" + App.rows(App.C.funFacts || []) + "</section>";
  };
})();
