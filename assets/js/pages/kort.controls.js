"use strict";
(() => {
  const map = window.kortMap;
  const btn = id => document.getElementById(id);
  const cross = btn("toggleCrosshair"), measure = btn("toggleMeasure");
  if (!map) {
    for(const id of ["openSearch","openLayers","toggleCrosshair","toggleMeasure","useLocation","showIceland"]) btn(id).disabled = true;
    return;
  }
  function sync(){
    cross.setAttribute("aria-pressed",String(window.kortCrosshair.get()));
    measure.setAttribute("aria-pressed",String(window.kortMeasure.isOn()));
  }
  document.addEventListener("kort:tools",sync);
  cross.addEventListener("click",() => {
    if (!window.kortCrosshair.get() && window.kortMeasure.isOn()) window.kortMeasure.disable();
    window.kortCrosshair.toggle();
    sync();
  });
  measure.addEventListener("click",() => {
    if (!window.kortMeasure.isOn()) window.kortCrosshair.set(false);
    window.kortMeasure.toggle();
    sync();
  });
  btn("showIceland").addEventListener("click",window.kortGoHome);
  btn("useLocation").addEventListener("click",window.kortUseLocation);
  sync();
})();
