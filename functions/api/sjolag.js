const source = 'https://sjolag.is';
const allowedIds = new Set([14100,14101,14178,14109,14102,14105,14107,14108,14106,14110,14103,14104]);
const day = 86400000;
const iso = ms => new Date(ms).toISOString();
const stamp = ms => iso(ms).slice(0,19).replace('T',' ');
const number = (x, min, max) => typeof x === 'number' && x >= min && x <= max ? x : null;
const measurement = row => {
  const ms = typeof row.date === 'string' ? Date.parse(row.date) : NaN;
  return {
    date: Number.isFinite(ms) ? iso(ms) : null,
    height: number(row.waveHeight, 0, 50),
    temperature: number(row.seaTemperature, -3, 40)
  };
};
const json = (data,status=200) => Response.json(data,{status,headers:{
  'Cache-Control': status===200 ? 'public, max-age=90, s-maxage=120, stale-while-revalidate=60' : 'no-store',
  'X-Content-Type-Options': 'nosniff'
}});
export const onRequestGet = async ({request}) => {
  const query = new URL(request.url).searchParams;
  const rawId = query.get('id');
  if (rawId !== null && (!/^\d{5}$/.test(rawId) || !allowedIds.has(Number(rawId)))) return json({error:'unknown_buoy'},400);
  const end = Math.floor(Date.now() / 300000) * 300000;
  const start = end-day;
  const url = new URL(rawId ? '/api/measurements/buoys/'+rawId : '/api/buoys/measurements', source);
  if (rawId) {
    url.searchParams.set('dateFrom',stamp(start));
    url.searchParams.set('dateTo',stamp(end));
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const upstream = await fetch(url.href,{headers:{accept:"application/json"},signal:controller.signal});
    if (!upstream.ok) return json({error:'upstream_unavailable'},502);
    const fetchedHead = Date.parse(upstream.headers.get('date'));
    const fetchedAt = iso(Number.isFinite(fetchedHead) ? fetchedHead : Date.now());
    const body = await upstream.json();
    if (!Array.isArray(body?.data)) return json({error:'invalid_upstream'},502);
    if (rawId) {
      const points = body.data
        .filter(r => r?.buoyId === Number(rawId))
        .map(measurement).filter(p => p.height !== null && p.date !== null && Date.parse(p.date)>=start && Date.parse(p.date)<=end)
        .sort((a,b)=>a.date.localeCompare(b.date)).slice(0,500);
      return json({points,start:iso(start),end:iso(end),fetchedAt});
    }
    const buoys = body.data
      .filter(r => r?.type==='buoy' && allowedIds.has(r.id) && typeof r.name==='string' && /^[a-z0-9-]+$/.test(r.slug))
      .map(r=>({id:r.id,name:r.name.slice(0,100),slug:r.slug,lat:number(r.coordinates?.lat,62,68),lon:number(r.coordinates?.lon,-27,-11),...measurement(r)}));
    if (!buoys.length) return json({error:'invalid_upstream'},502);
    return json({buoys,fetchedAt});
  } catch {
    return json({error:'upstream_unavailable'},502);
  } finally { clearTimeout(timer); }
};
