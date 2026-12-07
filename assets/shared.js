// shared helpers for the site pages
window.DT = (function () {
  // Station ids are made from the name, so they stay the same when the data gets rebuilt.
  // they show up in #bin/<id> and ?bin=<id>. if a station is on the map twice it just gets one id
  const slug = (s) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const binId = (s) => slug(s.n) + (s.k === "mb" ? "-multibin" : "");
  function bins(stations) {
    const seen = new Map();
    for (const s of stations) { const id = binId(s); if (!seen.has(id)) seen.set(id, { ...s, id }); }
    return [...seen.values()];
  }

  // Counter for the footer, using Abacus (https://abacus.jasoncameron.dev), a free counting api.
  // only two numbers: "lookups" (item pages opened) and "scans" (qr codes scanned).
  // nothing about the visitor gets sent or stored, no cookies.
  // only runs on the real domain so testing locally doesn't mess up the numbers.
  // ns is just the counter's name at Abacus; it stays the old domain so the totals so far carry over
  const COUNTER = { base: "https://abacus.jasoncameron.dev", ns: "davistrash.wileymallgren.com" };
  const HOSTS = ["davistrash.org", "www.davistrash.org", "davistrash.wileymallgren.com"];
  const counting = HOSTS.includes(location.hostname);
  function hit(key) {
    if (!counting) return;
    fetch(`${COUNTER.base}/hit/${COUNTER.ns}/${key}`, { credentials: "omit", referrerPolicy: "no-referrer", keepalive: true }).catch(() => {});
  }
  async function get(key) {
    if (!counting) return null;
    try {
      const r = await fetch(`${COUNTER.base}/get/${COUNTER.ns}/${key}`, { credentials: "omit", referrerPolicy: "no-referrer" });
      if (r.status === 404) return 0; // counter doesn't exist until the first hit
      const j = await r.json();
      return typeof j.value === "number" ? j.value : null;
    } catch (e) { return null; }
  }

  return { binId, bins, hit, get };
})();
