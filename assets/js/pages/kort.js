"use strict";
(() => {
  const el = document.getElementById("kort-map");
  if (!el) return;
  const notice = document.getElementById("kortNotice");
  let timer;
  window.kortNotify = (message, {duration = 3800} = {}) => {
    clearTimeout(timer);
    notice.textContent = message || "";
    notice.hidden = !message;
    if (message && duration) timer = setTimeout(() => { notice.hidden = true; }, duration);
  };
  window.KORT_ICELAND_BOUNDS = [[-24.55, 63.17], [-13.49, 66.60]];
  window.KORT_STREET_STYLE = {
    version: 8,
    sources: { osm: {
      type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256, maxzoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }},
    layers: [{id:"osm",type:"raster",source:"osm"}]
  };
  window.KORT_STYLE_MAP = window.KORT_STREET_STYLE;
  const start = [-21.9426,64.1466];
  let map;
  try {
    map = new maplibregl.Map({
      container:el, style:window.KORT_STREET_STYLE, center:start, zoom:10.8,
      attributionControl:false
    });
  } catch {
    window.kortNotify("Kortið náði ekki að hlaðast. Prófaðu að endurhlaða síðuna eða opna í öðrum vafra.", {duration:0});
    return;
  }
  window.kortMap = map;
  // Keep map credit visible even on phones.
  map.addControl(new maplibregl.AttributionControl({compact:false}),"bottom-right");
  map.addControl(new maplibregl.NavigationControl({showCompass:true}),"top-right");
  map.addControl(new maplibregl.ScaleControl({maxWidth:90,unit:"metric"}),"bottom-left");
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => map.resize()).observe(el);
  window.kortGoHome = () => map.fitBounds(window.KORT_ICELAND_BOUNDS, {
    padding:{top:80,bottom:64,left:54,right:54},duration:740
  });
  let locationMarker;
  window.kortUseLocation = () => {
    if (!navigator.geolocation) return window.kortNotify("Vafrinn styður ekki staðsetningu.");
    window.kortNotify("Sæki staðsetningu…");
    navigator.geolocation.getCurrentPosition(({coords}) => {
      const center = [coords.longitude,coords.latitude];
      if (!locationMarker) locationMarker = new maplibregl.Marker({color:"#197d9b"}).setLngLat(center).addTo(map);
      else locationMarker.setLngLat(center);
      map.flyTo({center,zoom:Math.max(14,map.getZoom())});
      window.kortNotify("Staðsetning fundin.");
    }, error => window.kortNotify(error.code===1 ? "Leyfðu staðsetningu í vafranum til að sjá hvar þú ert." : "Staðsetning fannst ekki. Reyndu aftur."), {enableHighAccuracy:true,timeout:8000,maximumAge:2000});
  };
})();
