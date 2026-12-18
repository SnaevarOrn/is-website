"use strict";
(() => {
  const map = window.kortMap;
  if (!map) return;

  // Drangey: https://www.natt.is/is/dyr/fuglar/mikilvaeg-fuglasvaedi/drangey
  const drangey = [-19.68911, 65.94664];
  const container = map.getContainer();
  const scale = container.querySelector(".maplibregl-ctrl-scale");
  if (!scale) return;

  const game = document.getElementById("gameScreen");
  const bubble = document.createElement("a");
  bubble.className = "kort-drangey-bubble";
  bubble.href = "/drangey/";
  bubble.target = "_blank";
  bubble.rel = "noopener";
  bubble.setAttribute("role", "link");
  bubble.textContent = "3D";
  // Do not let a tap on the link also count as a tap on the map.
  bubble.addEventListener("click", event => event.stopPropagation());

  const marker = new maplibregl.Marker({element: bubble, anchor: "bottom", offset: [0, -10]})
    .setLngLat(drangey);
  // MapLibre assigns its own label during marker construction.
  bubble.setAttribute("aria-label", "Skoða Drangey í þrívídd (opnast í nýjum flipa)");
  let visible = false;

  function sync() {
    // Use the label actually shown by the map, including rounded values.
    const label = scale.textContent.trim().match(/^(\d+(?:[.,]\d+)?)\s*(m|km)$/i);
    const metres = label ? Number(label[1].replace(",", ".")) * (label[2].toLowerCase() === "km" ? 1000 : 1) : Infinity;

    let show = metres <= 1000 && (!game || game.hidden)
      && !(window.kortMeasure && window.kortMeasure.isOn());
    if (show) {
      const point = map.project(drangey);
      show = point.x >= 25 && point.x <= container.clientWidth - 25
        && point.y >= 55 && point.y <= container.clientHeight;
    }

    if (show === visible) return;
    visible = show;
    if (show) marker.addTo(map);
    else marker.remove();
  }

  map.on("move", sync);
  map.on("resize", sync);
  document.addEventListener("kort:tools", sync);
  if (game) new MutationObserver(sync).observe(game, {attributes:true, attributeFilter:["hidden"]});
  sync();
})();
