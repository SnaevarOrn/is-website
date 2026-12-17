(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const text = value => typeof value === "string" && value.trim() ? value.trim().slice(0,768) : null;
  const missing = "Ekki tiltækt";
  const allowedMask = /^(?:\d{1,3}(?:\.\d{1,3}){2}\.xxx|[a-f\d]{1,4}(?::[a-f\d]{1,4}){2}::\/48)$/i;
  let json = "";
  function browser(ua) {
    if (!ua) return null;
    for(const [re,name] of [[/Edg(?:e|A|iOS)?\//,"Microsoft Edge"],[/OPR\/|Opera|OPT\//,"Opera"],[/SamsungBrowser\//,"Samsung Internet"],[/FxiOS\/|Firefox\//,"Firefox"],[/CriOS\/|Chrome\//,"Chrome"],[/Version\/.*Safari\//,"Safari"]]) {
      if (re.test(ua)) return name;
    }
    return "Óþekktur vafri";
  }
  function countryName(code) {
    if (!code) return null;
    if (code === "IS") return "Ísland";
    try {
      if (Intl.DisplayNames.supportedLocalesOf(["is"]).length) return new Intl.DisplayNames(["is"],{type:"region"}).of(code);
    } catch {}
    return code;
  }
  function render(req) {
    const ip = text(req.ipMasked);
    const country = text(req.country);
    const data = {
      ipMasked:ip && allowedMask.test(ip) ? ip : null,
      country:country && /^[A-Z]{2}$/.test(country) && country!=="XX" ? country : null,
      city:text(req.city), region:text(req.region), timezone:text(req.timezone),
      isp:text(req.isp), asn:Number.isSafeInteger(req.asn) ? req.asn : null,
      userAgent:text(req.userAgent), acceptLanguage:text(req.acceptLanguage)
    };
    $("ip").textContent = data.ipMasked || missing;
    $("country").textContent = countryName(data.country) || missing;
    $("browser").textContent = browser(data.userAgent) || missing;
    const info = [
      ["Borg (IP-áætlun)", data.city], ["Svæði (IP-áætlun)",data.region],
      ["Tímabelti (IP-áætlun)",data.timezone],["Rekstraraðili nets",data.isp],
      ["Netnúmer (ASN)",data.asn],["Tungumál vafra",data.acceptLanguage]
    ];
    const rows=info.filter(([,val])=>val!==null);
    $("extra").replaceChildren(...(rows.length?rows:[["Viðbótarupplýsingar",missing]]).map(([label,val])=>{
      const row=document.createElement("div"), term=document.createElement("dt"), description=document.createElement("dd");
      term.textContent=label;description.textContent=val;row.append(term,description);return row;
    }));
    json=JSON.stringify(Object.fromEntries(Object.entries(data).filter(([,v])=>v!==null)),null,2);
    $("json").textContent=json;
    $("overview").hidden=false;
    $("details").hidden=false;
  }
  async function load() {
    $("refresh").disabled=true;
    $("overview").hidden=true;
    $("details").hidden=true;
    $("status").textContent="Sæki upplýsingar …";
    $("copyStatus").textContent="";
    json="";
    try {
      const res=await fetch("/api/whoami",{cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",headers:{accept:"application/json"}});
      if(!res.ok) throw new Error();
      const data=await res.json();
      if(!data?.ok||!data.request||typeof data.request!=="object") throw new Error();
      render(data.request);
      $("status").textContent="";
    } catch {
      $("status").textContent="Náði ekki að sækja upplýsingarnar. Prófaðu að endurhlaða.";
    } finally { $("refresh").disabled=false; }
  }
  $("refresh").addEventListener("click",load);
  $("copy").addEventListener("click",async ()=>{
    if(!json)return;
    try {
      await navigator.clipboard.writeText(json);
      $("copyStatus").textContent="Afritað.";
    } catch {
      const range=document.createRange();range.selectNodeContents($("json"));
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
      $("copyStatus").textContent="Textinn er valinn. Afritaðu hann í vafranum.";
    }
  });
  load();
})();
