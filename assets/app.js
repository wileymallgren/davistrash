(function () {
  "use strict";

  const DATA = window.BIN_DATA;
  const C = window.DT_CONTENT;
  const BINS = window.DT.bins(DATA.stations);
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // strip the "(e.g. ...)" part the guide puts in some item names
  const shortName = (n) => n.replace(/\s*\(e\.g\.[^)]*\)/, "");
  // long station names overflow the map label
  const shortStation = (n) => (n.length > 28 ? n.slice(0, 26).trim() + "…" : n);

  // On the map, "cr" stations have compost and recycling together, "mb" are multi-bins
  const KINDS = {
    compost: {
      label: "Compost",
      station: "cr",
      sub: "Food scraps and #7 PLA compostable cups and containers",
      nearest: "Nearest compost bin",
    },
    recycle: {
      label: "Recycling",
      station: "cr",
      sub: "Bottles, cans, glass, paper and #1–6 plastic containers",
      nearest: "Nearest recycling bin",
    },
    multibin: {
      label: "Batteries and e-waste",
      station: "mb",
      sub: "Small batteries, phones, CDs and DVDs, small electronics, boxed toner",
      nearest: "Nearest multi-bin",
    },
  };
  const STATION_LABEL = { cr: "Compost and recycling station", mb: "Multi-bin for batteries and e-waste" };
  const VERDICT = {
    compost: { title: "Compost bin", line: "Food scraps and compostable items go in a compost bin." },
    recycle: { title: "Recycling bin", line: "This goes in a recycling bin." },
    multibin: { title: "Multi-bin", line: "Drop this at a campus multi-bin. They take small batteries and electronics." },
    landfill: { title: "Trash", line: "This goes in the landfill bin." },
    special: { title: "Special handling", line: "This doesn't go in a campus bin. The steps are below." },
  };

  const ICON = {
    arrow: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    back: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>',
    nav: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>',
    ext: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    reduce: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M8 16H3v5"/></svg>',
    locate: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/></svg>',
  };

  // Where the person is.
  // origin.source is "qr" (from the code they scanned), "gps", or "pick" (chose a building from the list)
  let origin = null;
  const params = new URLSearchParams(location.search);

  // trash can codes are ?qr=can. it's the same code on every can, so it has no location in it.
  // older printed codes have ?at=lat,lng instead, and those still work
  const canParam = params.get("qr") === "can";
  const atParam = params.get("at");
  if (atParam) {
    const [lat, lng] = atParam.split(",").map(Number);
    if (isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      origin = { lat, lng, source: "qr" };
    }
  }
  // codes on a compost/recycling/multi-bin station also have ?bin=<id>
  const binParam = params.get("bin");
  const qrBin = binParam && BINS.find((b) => b.id === binParam);
  if (qrBin && !origin) origin = { lat: qrBin.lat, lng: qrBin.lng, source: "qr" };
  const fromQR = () => origin && origin.source === "qr";
  // scanned a code on a trash can (not on a bin station)
  const atCan = canParam || (!!atParam && !binParam);
  if (atParam || binParam || canParam) window.DT.hit("scans");

  // distance stuff
  const R = 6371000; // earth radius in meters
  const rad = (d) => (d * Math.PI) / 180;
  function dist(a, b) {
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  // paths go around buildings, so I guessed walking is about 1.3x the straight line, at 80 m/min
  const walkMin = (m) => Math.max(1, Math.round((m * 1.3) / 80));
  function feet(m) {
    const ft = m * 3.28084;
    if (ft < 1000) return `${Math.round(ft / 10) * 10} ft`;
    return `${(ft / 5280).toFixed(1)} mi`;
  }

  function nearest(kind, from, n = 3) {
    const seen = new Set();
    return DATA.stations
      .filter((s) => s.k === kind)
      .map((s) => ({ ...s, d: dist(from, s) }))
      .sort((a, b) => a.d - b.d)
      .filter((s) => {
        // some stations are on the map twice, just keep the closer one
        if (seen.has(s.n)) return false;
        seen.add(s.n);
        return true;
      })
      .slice(0, n);
  }

  function mapsUrl(to) {
    const p = new URLSearchParams({ api: "1", destination: `${to.lat},${to.lng}`, travelmode: "walking" });
    // with gps, leave origin off so google maps uses their live location
    if (origin && origin.source !== "gps") p.set("origin", `${origin.lat},${origin.lng}`);
    return `https://www.google.com/maps/dir/?${p}`;
  }

  // Maps (leaflet + openstreetmap tiles).
  // each map element only gets one leaflet map, after that we just clear and redraw the markers
  const maps = new Map();
  function mountMap(el, opts) {
    // leaflet is from a cdn, if it didn't load just hide the map
    if (!window.L) { el.closest(".map-card, .hero-map").hidden = true; return; }
    let m = maps.get(el);
    if (!m) {
      const map = L.map(el, {
        scrollWheelZoom: false,
        dragging: !L.Browser.mobile, // so one finger scrolls the page on phones. pinch zoom still works
        zoomSnap: 0.25,
      });
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      }).addTo(map);
      m = { map, layer: L.layerGroup().addTo(map) };
      maps.set(el, m);
    }
    const { map, layer } = m;
    map.invalidateSize(); // needed if the view was hidden last time it drew
    layer.clearLayers();
    const ll = (p) => [p.lat, p.lng];

    for (const s of opts.stations) {
      if (s === opts.target) continue;
      L.circleMarker(ll(s), { radius: opts.dot || 5, weight: 1.5, fillOpacity: 1, className: `st st-${s.k}${s.faint ? " faint" : ""}` })
        .bindPopup(`<strong>${esc(s.n)}</strong><br>${STATION_LABEL[s.k]}<br><a href="#bin/${window.DT.binId(s)}">What goes in it</a>`)
        .addTo(layer);
    }
    if (opts.target && opts.you) {
      L.polyline([ll(opts.you), ll(opts.target)], { weight: 3, dashArray: "1 8", lineCap: "round", className: `route t-${opts.kind}`, interactive: false }).addTo(layer);
    }
    if (opts.target) {
      L.circleMarker(ll(opts.target), { radius: 9, weight: 3, fillOpacity: 1, className: `target t-${opts.kind}` })
        .bindTooltip(esc(shortStation(opts.target.n)), { permanent: true, direction: "top", offset: [0, -10], className: "map-label strong" })
        .addTo(layer);
    }
    if (opts.you) {
      L.circleMarker(ll(opts.you), { radius: 7, weight: 3, fillOpacity: 1, className: "you", interactive: false })
        .bindTooltip("You", { permanent: true, direction: "bottom", offset: [0, 10], className: "map-label" })
        .addTo(layer);
    }
    map.fitBounds(L.latLngBounds(opts.fit.map(ll)), { padding: [32, 32], maxZoom: opts.maxZoom || 17 });
  }

  // Routing. Everything is one page, the hash decides which section shows
  const views = ["home", "find", "result", "search", "item", "bin", "why"];
  function show(name) {
    for (const v of views) $(`#view-${v}`).hidden = v !== name;
    // highlight the nav link for this page (result and bin count as "find", item counts as "search")
    const section = { result: "find", bin: "find", item: "search" }[name] || name;
    document.querySelectorAll("[data-nav]").forEach((a) => {
      if (a.dataset.nav === section) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    // restart the fade-in animation
    const el = $(`#view-${name}`);
    el.classList.remove("enter");
    void el.offsetWidth;
    el.classList.add("enter");
  }

  function route(first) {
    const h = decodeURIComponent(location.hash.replace(/^#/, "").split("?")[0]);
    const [view, arg] = h.split("/");
    if (view === "find" && arg && KINDS[arg]) renderResult(arg);
    else if (view === "find") renderFind();
    else if (view === "search") renderSearch();
    else if (view === "item" && arg) renderItem(arg);
    else if (view === "bin" && arg) renderBin(arg);
    else if (view === "why") { show("why"); document.title = "Why this exists · Davis Trash"; }
    else if (binParam) renderBin(binParam); // scanned a bin station code
    else if (atCan) renderFind(); // scanned a trash can code
    else renderHome();
    window.scrollTo(0, 0);
    // move focus to the new heading so screen readers know the page changed.
    // not on first load though, and not on search since that focuses the input
    if (first !== true && view !== "search") {
      const h1 = $("#app > section:not([hidden]) h1");
      if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
    }
  }

  // Home
  function renderHome() {
    show("home");
    const cr = DATA.stations.filter((s) => s.k === "cr").length;
    const mb = DATA.stations.filter((s) => s.k === "mb").length;
    $("#home-legend").innerHTML =
      `<span><i class="dot" style="--c:var(--compost)"></i><span class="mono">${cr}</span> compost and recycling stations</span>` +
      `<span><i class="dot" style="--c:var(--multibin)"></i><span class="mono">${mb}</span> multi-bins for batteries and e-waste</span>`;
    mountMap($("#home-map"), { fit: DATA.stations, stations: DATA.stations, dot: 5 });
  }

  function chip(v) {
    return `<span class="chip k-${v}"><span class="lid"></span>${VERDICT[v].title}</span>`;
  }

  // the "easy to get wrong" list on bin pages
  function mistakesList() {
    return C.MISTAKES.map((id) => DATA.items.find((i) => i.id === id)).filter(Boolean).map((i) =>
      `<li><a href="#item/${i.id}"><span class="nm">${esc(shortName(i.name))}</span>${chip(i.v)}</a></li>`).join("");
  }

  // one line about why the bin matters, plus the source link
  function climateNote(kind, itemId) {
    const c = (itemId && C.ITEM_CLIMATE[itemId]) || C.CLIMATE[kind];
    if (!c) return "";
    return `<p class="climate">${esc(c.text)} <a href="${esc(c.src.url)}" target="_blank" rel="noopener">Source: ${esc(c.src.label)}</a></p>`;
  }

  // Find (pick which kind of bin)
  function renderFind() {
    show("find");
    $("#find-here").hidden = !atCan;
    $("#choices").innerHTML = Object.entries(KINDS).map(([k, v]) =>
      `<a class="choice k-${k}" href="#find/${k}">
        <span><strong>${v.label}</strong><span class="sub">${v.sub}</span></span>
        ${ICON.arrow}
      </a>`).join("");

    // if they scanned a code, zoom in on the stations around them instead of showing all of campus
    const opts = { fit: DATA.stations, stations: DATA.stations, dot: 6 };
    if (fromQR()) {
      opts.fit = nearest("cr", origin, 4).concat(nearest("mb", origin, 2), [origin]);
      opts.you = origin;
    }
    mountMap($("#find-map"), opts);
    $("#find-map-meta").textContent = "Green: compost and recycling stations. Amber: multi-bins.";
  }

  // Result (nearest bin of one kind)
  let locating = false;
  function renderResult(kind) {
    show("result");
    const K = KINDS[kind];
    const body = $("#result-body");
    const head = `<a class="back" href="#find">${ICON.back}Bins</a>`;
    body.className = `result k-${kind}`;

    // don't know where they are yet, so ask for location (or let them pick a building)
    if (!origin) {
      $("#result-map-card").hidden = true;
      const buildings = [...new Map(DATA.stations.map((s) => [s.n, s])).values()].sort((a, b) => a.n.localeCompare(b.n));
      body.innerHTML = `${head}
        <div class="result-label"><span class="lid"></span>${K.nearest}</div>
        <h1 class="result-name">Where are you?</h1>
        <div class="status" id="locate-status"><span class="spin"></span>Finding your location</div>
        <div id="locate-fallback" hidden>
          <p class="walk-note" id="locate-msg"></p>
          <button class="btn btn-secondary retry" id="locate-retry">${ICON.locate}Try my location again</button>
          <div class="field">
            <label for="near-pick">Or pick the building you're next to</label>
            <select class="select" id="near-pick">
              <option value="">Choose a building</option>
              ${buildings.map((s) => `<option value="${s.lat},${s.lng}">${esc(s.n)}</option>`).join("")}
            </select>
          </div>
        </div>`;
      $("#near-pick").addEventListener("change", (e) => {
        if (!e.target.value) return;
        const [lat, lng] = e.target.value.split(",").map(Number);
        origin = { lat, lng, source: "pick" };
        renderResult(kind);
      });
      $("#locate-retry").addEventListener("click", () => locate(kind));
      locate(kind);
      return;
    }

    const list = nearest(K.station, origin, 3);
    const t = list[0];
    const fromNote = { qr: qrBin ? "from this bin station" : "from this trash can", pick: "from the building you picked", gps: "from where you are" }[origin.source];
    const offCampus = t.d > 5000;
    const others = list.slice(1).map((s) =>
      `<li><a href="${mapsUrl(s)}" target="_blank" rel="noopener"><span class="nm">${esc(s.n)}</span><span class="meta">${walkMin(s.d)} min</span>${ICON.ext}</a></li>`).join("");

    body.innerHTML = `${head}
      <div class="result-label"><span class="lid"></span>${K.nearest}</div>
      <h1 class="result-name">${esc(t.n)}</h1>
      <div class="walk"><span class="min">${walkMin(t.d)}</span><span class="unit">min walk</span></div>
      <p class="walk-note">About <span class="mono">${feet(t.d * 1.3)}</span> ${fromNote}</p>
      ${offCampus ? `<div class="note">You look like you're off campus. These bins are on the UC Davis campus.</div>` : ""}
      <div class="actions">
        <a class="btn btn-primary" href="${mapsUrl(t)}" target="_blank" rel="noopener">${ICON.nav}Open in Google Maps</a>
        ${t.u ? `<a class="btn btn-secondary" href="${esc(t.u)}" target="_blank" rel="noopener">Building bin map</a>` : ""}
      </div>
      ${kindNote(kind)}
      ${others ? `<div class="nearby"><h3>Also close</h3><ul>${others}</ul></div>` : ""}`;

    $("#result-map-card").hidden = false;
    $("#result-map").setAttribute("aria-label", `Map from your spot to ${t.n}`);
    // the rest of the stations of this kind are drawn faded in the background
    const faded = DATA.stations.filter((s) => s.k === K.station && !list.some((x) => x.n === s.n)).map((s) => ({ ...s, faint: true }));
    mountMap($("#result-map"), {
      fit: [origin, ...list],
      stations: [...faded, ...list.slice(1)],
      target: t,
      you: origin,
      kind,
      dot: 6,
      maxZoom: 18,
    });
  }

  function kindNote(kind) {
    if (kind === "multibin") {
      return `<div class="note"><strong>Multi-bins take</strong> small batteries, cell phones, CDs and DVDs, small electronics, and toner cartridges sealed in a box. <a href="#item/battery">Battery details</a></div>`;
    }
    if (kind === "compost") {
      return `<div class="note">Composting is only at a limited number of spots on campus. The guide says to compost when a bin is nearby, and otherwise use the landfill bin.</div>`;
    }
    if (kind === "recycle") {
      return `<div class="note">These are the recycling stations on the campus sustainability map. The guide says any bottle and can or mixed recycling bin on campus works, so a closer one counts too.</div>`;
    }
    return "";
  }

  function locate(kind) {
    const status = $("#locate-status"), fallback = $("#locate-fallback");
    const fail = (msg) => {
      locating = false;
      if (status) status.hidden = true;
      if (fallback) { fallback.hidden = false; $("#locate-msg").textContent = msg; }
    };
    if (!("geolocation" in navigator)) return fail("This browser can't share its location.");
    if (locating) return;
    locating = true;
    if (status) status.hidden = false;
    if (fallback) fallback.hidden = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        locating = false;
        origin = { lat: pos.coords.latitude, lng: pos.coords.longitude, source: "gps" };
        // they might have left the page while waiting
        if (location.hash === `#find/${kind}`) renderResult(kind);
      },
      (err) => fail(err.code === 1 ? "Location is turned off for this site." : "Couldn't get your location."),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  }

  // Search
  // lowercase, drop apostrophes and punctuation. keeps # so "#5 plastic" still works
  const norm = (s) => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9#]+/g, " ").trim();
  const INDEX = DATA.items.map((i) => ({ i, name: norm(i.name), words: norm(i.name).split(" "), aliases: i.a.map(norm) }));

  // edit distance, only used for catching typos so it gives up early on very different lengths
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    const d = Array.from({ length: a.length + 1 }, (_, k) => [k]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let k = 1; k <= a.length; k++) {
      for (let j = 1; j <= b.length; j++) {
        d[k][j] = Math.min(d[k - 1][j] + 1, d[k][j - 1] + 1, d[k - 1][j - 1] + (a[k - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return d[a.length][b.length];
  }

  // Scores every item against the query and returns the top 12.
  // name matches beat alias matches, and typo matches are scored lowest.
  // `via` is the alias that matched so the results can show why something came up
  function search(q) {
    q = norm(q);
    if (!q) return [];
    // rough plurals: batteries -> battery, boxes -> box, cans -> can
    const variants = [q];
    if (q.endsWith("ies")) variants.push(q.slice(0, -3) + "y");
    if (q.endsWith("es")) variants.push(q.slice(0, -2));
    if (q.endsWith("s")) variants.push(q.slice(0, -1));

    const scored = [];
    for (const e of INDEX) {
      let best = 0, via = null;
      for (const v of variants) {
        if (e.name === v) best = Math.max(best, 100);
        else if (e.name.startsWith(v)) best = Math.max(best, 90);
        else if (e.words.some((w) => w.startsWith(v))) best = Math.max(best, 80);
        else if (e.name.includes(v)) best = Math.max(best, 70);

        for (const a of e.aliases) {
          let s = 0;
          if (a === v) s = 85;
          else if (a.startsWith(v)) s = 65;
          else if (a.split(" ").some((w) => w.startsWith(v))) s = 60;
          else if (v.length > 3 && a.includes(v)) s = 50;
          if (s > best) { best = s; via = a; }
        }

        // multi word query where every word shows up somewhere
        const toks = v.split(" ");
        if (!best && toks.length > 1) {
          const hay = e.name + " " + e.aliases.join(" ");
          if (toks.every((t) => hay.includes(t))) best = 45;
        }

        // typos (1 letter off, or 2 for longer words)
        if (!best && v.length >= 4) {
          const cands = e.words.concat(...e.aliases.map((a) => a.split(" ")));
          if (cands.some((w) => w.length >= 4 && lev(v, w) <= (v.length > 6 ? 2 : 1))) best = 30;
        }
      }
      if (best) scored.push({ e, best, via: best < 70 || via ? via : null });
    }
    return scored.sort((a, b) => b.best - a.best || a.e.name.localeCompare(b.e.name)).slice(0, 12);
  }

  // if the whole phrase matched nothing, search each word separately and show those as close matches
  function searchLoose(q) {
    const words = norm(q).split(" ").filter((w) => w.length >= 3);
    if (words.length < 2) return [];
    const seen = new Map();
    for (const w of words) {
      for (const r of search(w)) {
        if (!seen.has(r.e) || seen.get(r.e).best < r.best) seen.set(r.e, r);
      }
    }
    return [...seen.values()].sort((a, b) => b.best - a.best).slice(0, 6);
  }

  let activeIdx = -1, lastResults = [];

  function renderSearch() {
    show("search");
    const q = $("#q");
    const hashParams = new URLSearchParams(location.hash.split("?")[1] || "");
    if (hashParams.get("q") && !q.value) q.value = hashParams.get("q");
    runSearch();
    // don't pop the keyboard up on phones unless there's nothing typed yet
    if (!matchMedia("(pointer: coarse)").matches || !q.value) setTimeout(() => q.focus({ preventScroll: true }), 50);
  }

  function runSearch() {
    const val = $("#q").value;
    $("#q-clear").hidden = !val;
    lastResults = search(val);
    let loose = false;
    if (!lastResults.length && val.trim()) {
      lastResults = searchLoose(val);
      loose = lastResults.length > 0;
    }
    activeIdx = -1;
    // each result shows the reduce tip under the name, so it's there even before they click
    $("#results").innerHTML = lastResults.map(({ e, via }) => {
      const tip = C.REDUCE[e.i.id];
      return `<li><a href="#item/${e.i.id}">
        <span class="res-text">
          <span class="nm">${esc(shortName(e.i.name))}</span>
          ${via ? `<span class="alias">${esc(via)}</span>` : ""}
          ${tip ? `<span class="tip">${ICON.reduce}${esc(tip)}</span>` : ""}
        </span>
        ${chip(e.i.v)}
      </a></li>`;
    }).join("");

    const empty = $("#search-empty");
    if (!val.trim()) {
      empty.innerHTML = "";
    } else if (loose) {
      empty.innerHTML = `<p class="muted">No exact match for “${esc(val.trim())}”. These are the closest entries in the guide.</p>`;
    } else if (!lastResults.length) {
      empty.innerHTML = `<p>“${esc(val.trim())}” isn't in the UC Davis Recycle A–Z guide.</p>
        <p class="muted">Try a broader word, like paper or plastic, or email <a href="mailto:recycling@ucdavis.edu">recycling@ucdavis.edu</a> to ask.</p>`;
    } else {
      empty.innerHTML = "";
    }
  }

  // send a search box somewhere else on the site over to the search page
  function goSearch(form) {
    const v = form.q.value.trim();
    $("#q").value = v;
    location.hash = "search" + (v ? "?q=" + encodeURIComponent(v) : "");
  }

  // Suggestions dropdown for the smaller search boxes (home, find page, bin page).
  // as you type it shows the top few matches. arrow keys + enter or a tap opens one,
  // enter with nothing picked goes to the full search page.
  // showTips puts the reduce tip under each suggestion (used on the home page reduce box)
  function suggest(form, showTips) {
    const input = form.q;
    const list = document.createElement("ul");
    list.className = "suggest" + (showTips ? " suggest-tips" : "");
    list.id = form.id + "-list";
    list.setAttribute("role", "listbox");
    list.hidden = true;
    form.append(list);
    // combobox attributes so screen readers announce the suggestions
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", list.id);
    input.setAttribute("aria-expanded", "false");

    let picks = [], active = -1;
    const open = (id) => { close(); location.hash = `item/${id}`; };
    function close() {
      list.hidden = true;
      active = -1;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }
    function highlight(k) {
      active = k;
      [...list.children].forEach((li, j) => li.setAttribute("aria-selected", j === k));
      input.setAttribute("aria-activedescendant", list.children[k].id);
    }

    input.addEventListener("input", () => {
      picks = search(input.value).slice(0, 6);
      if (!picks.length) {
        // on the reduce box, say so instead of silently showing nothing
        if (!showTips || !input.value.trim()) return close();
        list.innerHTML = `<li class="none" role="option" aria-disabled="true">No match yet. Try a simpler word, like bottle, bag or paper.</li>`;
        list.hidden = false;
        input.setAttribute("aria-expanded", "true");
        return;
      }
      list.innerHTML = picks.map(({ e }, k) => {
        const tip = showTips && C.REDUCE[e.i.id];
        return `<li id="${list.id}-${k}" role="option" aria-selected="false" data-id="${e.i.id}">
          <span class="res-text">
            <span class="nm">${esc(shortName(e.i.name))}</span>
            ${tip ? `<span class="tip">${ICON.reduce}${esc(tip)}</span>` : ""}
          </span>
          ${showTips ? "" : chip(e.i.v)}
        </li>`;
      }).join("");
      list.hidden = false;
      active = -1;
      input.setAttribute("aria-expanded", "true");
    });
    input.addEventListener("keydown", (e) => {
      if (list.hidden) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        highlight((active + step + picks.length) % picks.length);
      } else if (e.key === "Escape") {
        close();
      }
    });
    // mousedown instead of click, because click fires after the input's blur has already closed the list
    list.addEventListener("mousedown", (e) => {
      const li = e.target.closest("li");
      if (!li || !li.dataset.id) return;
      e.preventDefault();
      open(li.dataset.id);
    });
    input.addEventListener("blur", close);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (active >= 0) open(picks[active].e.i.id);
      else if (showTips && picks.length) open(picks[0].e.i.id); // reduce box: Enter opens the top match
      else { close(); goSearch(form); }
    });
  }

  // Types example items into a search box's placeholder, one letter at a time, then deletes them
  // and moves to the next. It pauses while the box has text (and while it's focused, unless
  // keepWhileFocused is set for boxes that get focused on their own), and stays still for
  // people who've turned on reduced motion.
  function typePlaceholder(input, words, keepWhileFocused) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let w = 0, n = 0, deleting = false;
    const tick = () => {
      if ((!keepWhileFocused && document.activeElement === input) || input.value) return setTimeout(tick, 500);
      const word = words[w];
      n += deleting ? -1 : 1;
      input.placeholder = word.slice(0, n);
      let wait = deleting ? 40 : 90;
      if (!deleting && n === word.length) { deleting = true; wait = 1600; } // hold the full word
      else if (deleting && n === 0) { deleting = false; w = (w + 1) % words.length; wait = 300; }
      setTimeout(tick, wait);
    };
    // tapping the box mid-word shows the whole example instead of half of it
    if (!keepWhileFocused) input.addEventListener("focus", () => {
      input.placeholder = words[w];
      n = words[w].length; deleting = true;
    });
    // start empty so the first word types in
    input.placeholder = "";
    setTimeout(tick, 600);
  }

  // Item page
  function renderItem(id) {
    const item = DATA.items.find((i) => i.id === id);
    show("item");
    const body = $("#item-body");
    if (!item) {
      body.innerHTML = `<h1 class="h-page">Not in the guide</h1><p class="empty"><a href="#search">Search again</a></p>`;
      return;
    }
    document.title = `${shortName(item.name)} · Davis Trash`;
    window.DT.hit("lookups");

    const V = VERDICT[item.v];
    // if they're standing at a trash can and it's trash, tell them they're already good
    const line = item.v === "landfill" && atCan ? "The trash can you're at is the right one." : V.line;
    const tip = C.REDUCE[item.id];

    // the bin answer and the reduce tip get equal space at the top. the full guide text goes underneath.
    // item.davis and item.health are html straight from the guide (see scripts/build_data.py)
    body.innerHTML = `
      <h1 class="h-page item-title">${esc(shortName(item.name))}</h1>
      <div class="answer${tip ? "" : " answer-1"}">
        <section class="verdict k-${item.v}">
          <span class="lid"></span>
          <p class="answer-label">Where it goes</p>
          <h2>${V.title}</h2>
          <p>${line}</p>
          ${KINDS[item.v] ? `<a class="btn btn-primary btn-block" href="#find/${item.v}">${ICON.nav}${KINDS[item.v].nearest}</a>` : ""}
          ${climateNote(item.v, item.id)}
        </section>
        ${tip ? `<section class="reduce-card">
          <p class="answer-label">${ICON.reduce}How to reduce it</p>
          <p class="reduce-tip">${esc(tip)}</p>
          <p class="reduce-why">The EPA ranks reducing and reusing above recycling, since waste that's never made doesn't have to be hauled away. <a href="https://www.epa.gov/smm/sustainable-materials-management-non-hazardous-materials-and-waste-management-hierarchy" target="_blank" rel="noopener">Source: EPA</a></p>
        </section>` : ""}
      </div>
      <div class="guide">
        <h2>From the guide, Davis campus</h2>
        ${item.davis || "<p>The guide has no Davis campus entry for this item.</p>"}
        ${item.health ? `<details><summary>UC Davis Health, Sacramento</summary>${item.health}</details>` : ""}
        <p class="src">From the <a href="https://sustainability.ucdavis.edu/how/recycle-a-z" target="_blank" rel="noopener">UC Davis Recycle A–Z guide</a>. Check there if anything looks out of date.</p>
      </div>`;
  }

  // Bin page: what one station takes. you get here from the station's qr code (?bin=<id>) or #bin/<id>

  // the guide has a ton of recycling entries, so these everyday ones go first and the rest get collapsed
  const BIN_TOP = {
    recycle: ["bottle-food-beverage", "aluminum-can", "glass-food-beverage", "paper", "plastic-container-1-2", "plastic-container-3-7", "red-solo-cup", "aluminum-foil"],
  };

  function binCard(k) {
    const li = (i) => `<li><a href="#item/${i.id}">${esc(shortName(i.name))}</a></li>`;
    const top = BIN_TOP[k] || [];
    const rank = (i) => (top.indexOf(i.id) + 1) || 99;
    const list = DATA.items.filter((i) => i.v === k).sort((a, b) => rank(a) - rank(b));
    const shown = top.length ? list.slice(0, top.length) : list;
    const rest = list.slice(shown.length);
    return `<article class="bin-card k-${k}">
      <header><span class="lid"></span><h2>${KINDS[k].label}</h2></header>
      <p class="sub">${KINDS[k].sub}</p>
      <ul>${shown.map(li).join("")}</ul>
      ${rest.length ? `<details class="more-items"><summary>${rest.length} more ${KINDS[k].label.toLowerCase()} items</summary><ul>${rest.map(li).join("")}</ul></details>` : ""}
      ${climateNote(k)}
    </article>`;
  }

  function renderBin(id) {
    show("bin");
    const b = BINS.find((x) => x.id === id);
    const body = $("#bin-body");
    if (!b) {
      // probably an old code for a station that got removed from the map
      body.innerHTML = `<h1 class="h-page">This bin isn't on the campus map anymore</h1>
        <p class="empty"><a href="#find">${origin ? "Find the nearest bins from here" : "Find a bin"}</a> or <a href="#search">look up an item</a>.</p>`;
      return;
    }
    document.title = `${b.n} · Davis Trash`;
    const kinds = b.k === "mb" ? ["multibin"] : ["compost", "recycle"];
    body.innerHTML = `
      <div class="here">${kinds.map((k) => `<span class="lid k-${k}"></span>`).join("")}${STATION_LABEL[b.k]}</div>
      <h1 class="h-page">${esc(b.n)}</h1>
      <form class="search bin-search" id="bin-search" role="search">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input type="search" name="q" placeholder="Not listed? Look up an item" aria-label="Look up an item" autocomplete="off">
      </form>
      <div class="bins bins-${kinds.length}">${kinds.map(binCard).join("")}</div>
      <section class="bin-more">
        <h2 class="h-sec">Easy to get wrong</h2>
        <ul class="mistakes">${mistakesList()}</ul>
      </section>
      <div class="actions"><a class="btn btn-secondary" href="#find">Other bins near here</a></div>`;
    suggest($("#bin-search"));
  }

  // Event listeners
  $("#q").addEventListener("input", () => {
    runSearch();
    // keep the query in the url so back/refresh works, without adding a history entry per keystroke
    const v = $("#q").value.trim();
    history.replaceState(null, "", location.pathname + location.search + "#search" + (v ? "?q=" + encodeURIComponent(v) : ""));
  });
  // arrow keys move through the results, enter opens the highlighted one (or the first)
  $("#q").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const links = [...document.querySelectorAll("#results a")];
    if (!links.length) return;
    e.preventDefault();
    activeIdx = (activeIdx + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
    links.forEach((l, k) => l.classList.toggle("active", k === activeIdx));
    links[activeIdx].scrollIntoView({ block: "nearest" });
  });
  $("#search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const pick = lastResults[Math.max(0, activeIdx)];
    if (pick) location.hash = `item/${pick.e.i.id}`;
  });
  $("#q-clear").addEventListener("click", () => { $("#q").value = ""; runSearch(); $("#q").focus(); });
  suggest($("#find-search"));
  suggest($("#reduce-search"), true);
  const examples = ["chip bag", "water bottle", "food scraps", "plastic bag", "solo cup", "batteries", "takeout container", "foil"];
  typePlaceholder($("#reduce-q"), examples);
  // the search page focuses its box as soon as it opens, so keep typing while it's focused
  typePlaceholder($("#q"), ["coffee cup", ...examples], true);

  // skip link: just move focus. changing the hash would mess with the routing
  $(".skip").addEventListener("click", (e) => { e.preventDefault(); $("#app").focus(); });

  // the logo normally goes home, but if they came from a qr code send them back to that bin/can
  // so they don't lose their location
  $("[data-home]").addEventListener("click", (e) => {
    e.preventDefault();
    if (qrBin) location.hash = `bin/${qrBin.id}`;
    else if (atCan) location.hash = "find";
    else { history.pushState(null, "", location.pathname); route(); }
  });

  // date the guide was last copied, for the footer
  if (DATA.updated) {
    const d = new Date(DATA.updated + "T12:00:00"); // noon so timezones can't push it to the wrong day
    $("#updated").textContent = `, copied ${isNaN(d) ? DATA.updated : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
  }

  // lookup/scan totals in the footer (the counter is in shared.js)
  Promise.all([window.DT.get("lookups"), window.DT.get("scans")]).then(([l, s]) => {
    if (l == null || s == null) return;
    const n = (x) => `<span class="mono">${x.toLocaleString("en-US")}</span>`;
    $("#impact").innerHTML = `So far: ${n(l)} item lookups and ${n(s)} bin code scans. Anonymous totals, no cookies.`;
    $("#impact").hidden = false;
  });

  window.addEventListener("hashchange", () => {
    document.title = "Davis Trash";
    route();
  });
  route(true);
})();
