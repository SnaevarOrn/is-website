// Public, read-only view of a small set of request metadata.
function maskIp(value) {
  if (typeof value !== "string") return null;
  const ip = value.trim();
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)) {
    const parts = ip.split(".").map(Number);
    return parts.every(n => n <= 255) ? parts.slice(0, 3).join(".") + ".xxx" : null;
  }
  if (!ip.includes(":") || !/^[0-9a-f:.]+$/i.test(ip)) return null;
  try {
    const host = new URL("http://[" + ip + "]/").hostname.slice(1,-1);
    const [prefix, suffix] = host.split("::");
    const left = prefix ? prefix.split(":") : [];
    const right = suffix ? suffix.split(":") : [];
    const pieces = suffix !== undefined
      ? [...left, ...Array(8-left.length-right.length).fill("0"), ...right] : left;
    if (pieces.length !== 8) return null;
    // Preserve useful IPv4 masking for mapped addresses.
    if (pieces.slice(0,5).every(x=>x==="0") && pieces[5]==="ffff") {
      const a=parseInt(pieces[6],16), b=parseInt(pieces[7],16);
      return [a>>8,a&255,b>>8].join(".")+".xxx";
    }
    return pieces.slice(0,3).join(":")+"::/48";
  } catch { return null; }
}
const clean = value => typeof value === "string" ? value.trim().slice(0, 768) || null : null;
export async function onRequestGet({request}) {
  const h = request.headers, cf = request.cf || {};
  const rawCountry = clean(cf.country) || clean(h.get("CF-IPCountry"));
  const country = rawCountry && /^[A-Z]{2}$/.test(rawCountry) && rawCountry !== "XX" ? rawCountry : null;
  return new Response(JSON.stringify({
    ok:true,
    request:{
      ipMasked:maskIp(h.get("CF-Connecting-IP")),
      country,
      city:clean(cf.city),
      region:clean(cf.region),
      timezone:clean(cf.timezone),
      asn:Number.isSafeInteger(cf.asn) && cf.asn > 0 ? cf.asn : null,
      isp:clean(cf.asOrganization),
      userAgent:clean(h.get("User-Agent")),
      acceptLanguage:clean(h.get("Accept-Language"))
    }
  }),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"private, no-store","x-content-type-options":"nosniff"}});
}
