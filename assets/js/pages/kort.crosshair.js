"use strict";
(() => {
  const map = window.kortMap;
  if (!map) return;
  const panel = document.getElementById("kortCoords");
  const marker = document.getElementById("kortCrossMarker");
  const output = document.getElementById("kortState");
  const alt = document.getElementById("kortAlt");
  const btn = document.getElementById("btnCopyState");
  let on = false, timer, controller, key = "", copyTimer;
  const cache = new Map();
  const center = () => {
    const c = map.getCenter();
    return {lat:c.lat.toFixed(5),lng:c.lng.toFixed(5)};
  };
  function cancel(){
    clearTimeout(timer);
    controller?.abort();
    controller = null;
  }
  function paint(){
    if (!on) return;
    const {lat,lng} = center();
    output.value = lat + ", " + lng;
    if (key !== output.value) {
      key = output.value;
      alt.textContent = cache.has(key) ? "Hæð: " + cache.get(key) + " m" : "Hæð: —";
    }
  }
  function lookup(){
    cancel();
    if (!on) return;
    paint();
    const {lat,lng} = center(), current = key;
    if (cache.has(current)) {alt.textContent = "Hæð: " + cache.get(current) + " m"; return;}
    timer = setTimeout(async () => {
      if (!on || current !== key) return;
      const req = new AbortController();
      controller = req;
      try {
        const res = await fetch("/api/elevation?" + new URLSearchParams({lat,lng}),{signal:req.signal});
        if (!res.ok) return;
        const d = await res.json();
        const elevation = d.elevation_m ?? d.meters ?? d.elevation;
        if (!d.ok || !Number.isFinite(elevation)) return;
        if (cache.size >= 100) cache.delete(cache.keys().next().value);
        cache.set(current,Math.round(elevation));
        if (on && current === key && !req.signal.aborted) alt.textContent = "Hæð: " + cache.get(current) + " m";
      } catch {} finally { if (controller === req) controller = null; }
    }, 550);
  }
  function set(next){
    on = !!next;
    panel.hidden = marker.hidden = !on;
    if (on) lookup();
    else {
      cancel();
      key = "";
      output.value = "";
      alt.textContent = "";
      clearTimeout(copyTimer);
      btn.textContent = "Afrita";
    }
    document.dispatchEvent(new Event("kort:tools"));
    return on;
  }
  map.on("movestart",cancel);
  map.on("move",paint);
  map.on("moveend",lookup);
  btn.addEventListener("click",async () => {
    if (!on) return;
    try {
      await navigator.clipboard.writeText(output.value);
      if (!on) return;
      btn.textContent = "Afritað";
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {btn.textContent = "Afrita";},1250);
    } catch {
      window.kortNotify("Ekki tókst að afrita hnitin.");
    }
  });
  window.kortCrosshair = {get:()=>on,set,toggle:()=>set(!on),refresh:lookup};
})();
