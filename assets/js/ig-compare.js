"use strict";
const $ = id => document.getElementById(id);
const sides = ["following", "followers"];
const compare = $("compare");
const results = $("results");
const pending = new Set();
const explicitEmpty = new Set();
let output = "";

function parseName(value) {
  if (typeof value !== "string") return null;
  const line = value.trim();
  const profile = line.match(/^https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:_u\/)?([a-z0-9._]+)\/?(?:[?#][^\s]*)?$/i);
  if (profile && /^(?:p|reel|reels|stories|explore|accounts|direct|tv|about)$/i.test(profile[1])) return null;
  const name = (profile ? profile[1] : line.replace(/^@/, "")).toLowerCase();
  return /^(?=[a-z0-9._]{1,30}$)(?=.*[a-z0-9_])[a-z0-9._]+$/.test(name) ? name : null;
}

function parseText(text) {
  const names = new Set();
  let skipped = 0;
  for (const entry of text.split(/[\r\n,;\t]+/)) {
    if (!entry.trim()) continue;
    const name = parseName(entry);
    if (name) names.add(name);
    else skipped++;
  }
  return { names, skipped };
}

function parseExport(data, side) {
  const rowKey = side === "following" ? "relationships_following" : "relationships_followers";
  const rows = side === "followers" && Array.isArray(data) ? data : data?.[rowKey];
  if (!Array.isArray(rows)) throw new Error("unexpected file");
  const names = new Set();
  for (const row of rows) {
    const entries = row?.string_list_data;
    if (!Array.isArray(entries) || !entries.length) throw new Error("unexpected entry");
    for (const item of entries) {
      const name = parseName(item?.value) || parseName(item?.href) || parseName(row.title);
      if (!name) throw new Error("missing username");
      names.add(name);
    }
  }
  return names;
}

function current(side) {
  return parseText($(side).value);
}

function clearResult() {
  output = "";
  results.hidden = true;
  $("result-list").textContent = "";
  $("result-summary").textContent = "";
  $("copy-status").hidden = true;
}

function notice(side, text) {
  const el = $(side + "-notice");
  el.textContent = text;
  el.hidden = !text;
}

function ready(side, parsed) {
  return parsed.names.size > 0 || explicitEmpty.has(side);
}

function refresh() {
  const lists = sides.map(side => {
    const parsed = current(side);
    $(side + "-count").textContent = parsed.names.size + " notendanöfn";
    return parsed;
  });
  const full = sides.every((side, i) => ready(side, lists[i]));
  compare.disabled = !!pending.size || !full;
  $("clear").disabled = !!pending.size || (!explicitEmpty.size && sides.every(side => !$(side).value && $(side + "-notice").hidden));
  $("swap").disabled = !!pending.size || !full;
  $("ready").textContent = pending.size ? "Les skrár…" : full
    ? "Báðir listar tilbúnir til samanburðar."
    : "Settu inn báða listana til að bera saman.";
}

for (const side of sides) {
  $(side).addEventListener("input", () => {
    explicitEmpty.delete(side);
    const {skipped} = current(side);
    notice(side, skipped ? "Ógildum færslum sleppt: " + skipped + ". Settu eitt notandanafn eða eina prófílslóð í hverja línu." : "");
    clearResult();
    refresh();
  });
  $(side + "-file").addEventListener("change", async event => {
    const files = [...event.target.files];
    event.target.value = "";
    if (!files.length || pending.has(side)) return;
    pending.add(side);
    $(side).readOnly = true;
    $(side + "-file").disabled = true;
    clearResult();
    refresh();
    try {
      const names = new Set();
      for (const file of files) {
        if (file.size > 20 * 1024 * 1024) throw new Error("too large");
        const parsed = parseExport(JSON.parse((await file.text()).replace(/^\uFEFF/, "")), side);
        for (const name of parsed) names.add(name);
      }
      $(side).value = [...names].join("\n");
      explicitEmpty.delete(side);
      if (!names.size) explicitEmpty.add(side);
      notice(side, names.size ? "" : "Skráin var lesin og listinn er tómur.");
    } catch {
      notice(side, "Gat ekki lesið skrána. Veldu rétta JSON-skrá úr afþjöppuðum Instagram-útflutningi (hámark 20 MB á skrá). Fyrri listi er óbreyttur.");
    } finally {
      pending.delete(side);
      $(side).readOnly = false;
      $(side + "-file").disabled = false;
      refresh();
    }
  });
}

compare.addEventListener("click", () => {
  if (compare.disabled) return;
  const following = current("following").names;
  const followers = current("followers").names;
  const missing = [...following].filter(name => !followers.has(name));
  output = missing.map(name => "@" + name).join("\n");
  $("result-summary").textContent = !following.size
    ? "Þú fylgir engum samkvæmt listanum."
    : missing.length ? missing.length + " af " + following.size + " fylgja þér ekki til baka samkvæmt listunum."
    : "Allir sem þú fylgir fylgja þér líka samkvæmt listunum.";
  $("result-list").textContent = output;
  $("result-list").hidden = !output;
  $("result-actions").hidden = !output;
  $("copy-status").hidden = true;
  results.hidden = false;
  $("result-heading").focus();
});

$("swap").addEventListener("click", () => {
  const temp = $("following").value;
  $("following").value = $("followers").value;
  $("followers").value = temp;
  const leftEmpty = explicitEmpty.has("following");
  const rightEmpty = explicitEmpty.has("followers");
  explicitEmpty.clear();
  if (leftEmpty) explicitEmpty.add("followers");
  if (rightEmpty) explicitEmpty.add("following");
  for (const side of sides) {
    const skipped = current(side).skipped;
    notice(side, explicitEmpty.has(side) ? "Skráin var lesin og listinn er tómur." : skipped ? "Ógildum færslum sleppt: " + skipped + "." : "");
  }
  clearResult();
  refresh();
});

$("clear").addEventListener("click", () => {
  for (const side of sides) {
    $(side).value = "";
    notice(side, "");
  }
  explicitEmpty.clear();
  clearResult();
  refresh();
  $("following").focus();
});

$("copy").addEventListener("click", async () => {
  if (!output) return;
  const captured = output;
  let message;
  try {
    await navigator.clipboard.writeText(captured);
    message = "Listinn afritaður.";
  } catch {
    message = "Ekki tókst að afrita sjálfkrafa. Veldu textann eða sæktu textaskrána.";
  }
  if (captured !== output || results.hidden) return;
  $("copy-status").textContent = message;
  $("copy-status").hidden = false;
});

$("download").addEventListener("click", () => {
  if (!output) return;
  const url = URL.createObjectURL(new Blob([output], {type: "text/plain;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "fylgja-ekki-til-baka.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// Remove only the two keys saved by the previous version; never read them.
try {
  localStorage.removeItem("igCompare.following");
  localStorage.removeItem("igCompare.followers");
} catch {
  // Restricted storage does not prevent comparison.
}
refresh();
