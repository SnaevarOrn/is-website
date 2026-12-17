"use strict";
(() => {
  const panel = document.getElementById("kortPanel");
  if (!window.kortMap || !panel) return;
  const launcher = document.getElementById("openLayers");
  const status = document.getElementById("mapLayerStatus");
  const styleButtons = Array.from(panel.querySelectorAll("[data-style]"));
  const overlays = Array.from(panel.querySelectorAll("[data-addon]"));
  const wrecks = panel.querySelector("[data-wrecks]");
  const pressed = (b,on) => b.setAttribute("aria-pressed",String(!!on));
  function sync(){
    for (const b of styleButtons) pressed(b,window.kortStyles.getCurrent()===b.dataset.style);
    for (const b of overlays) pressed(b,window.kortAddons.isOn(b.dataset.addon));
    pressed(wrecks,window.kortModes.getCurrent()==="wrecks");
  }
  launcher.addEventListener("click",() => {status.textContent="";sync();panel.showModal();});
  document.getElementById("kortPanelClose").addEventListener("click",() => panel.close());
  panel.addEventListener("click",e => {if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();}});
  for (const b of styleButtons) b.addEventListener("click",async () => {
    if (b.getAttribute("aria-pressed")==="true") return;
    for (const other of styleButtons) other.disabled = true;
    status.textContent = "Skipti um grunnkort…";
    try {
      const result = await window.kortStyles.set(b.dataset.style);
      status.textContent = result===b.dataset.style ? "Grunnkort uppfært." : "Ekki tókst að skipta um grunnkort.";
      window.kortAddons.refresh();
    } catch {status.textContent = "Ekki tókst að skipta um grunnkort.";}
    finally {for(const other of styleButtons) other.disabled = false;sync();}
  });
  wrecks.addEventListener("click",async () => {
    wrecks.disabled=true;
    const id=window.kortModes.getCurrent()==="wrecks" ? "default" : "wrecks";
    status.textContent=id==="wrecks" ? "Hleð skipsflökum…" : "";
    try {
      await window.kortModes.setMode(id);
      if(window.kortModes.getCurrent()===id){panel.close();if(id==="wrecks")window.kortNotify("Veldu merki á kortinu til að skoða skipsflak.");}
      else status.textContent="Ekki tókst að hlaða skipsflökum.";
    } catch {status.textContent="Ekki tókst að hlaða skipsflökum.";}
    finally {wrecks.disabled=false;sync();}
  });
  for (const b of overlays) b.addEventListener("click",() => {
    window.kortAddons.toggle(b.dataset.addon);
    const on = window.kortAddons.isOn(b.dataset.addon);
    pressed(b,on);
    status.textContent = on ? "Lag virkt. Færðu kortið nær ef engin merki sjást." : "Lag falið.";
  });
})();
