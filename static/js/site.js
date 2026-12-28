(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const C = { zs: "#9a9a9a", fh: "#f47230", u: "#00b894", ours: "#257de0", src: "#191919" };
  const V = window.VIDEOS || { episodes: [] };

  /* ---------------- video panels ---------------- */
  const PANELS = [
    { k: "SRC", name: "Source view", c: C.src },
    { k: "ZS", name: "Zero-shot", c: C.zs },
    { k: "U", name: "Uniform mix", c: C.u },
    { k: "OURS", name: "Ours", c: C.ours },
  ];
  function panel(ep, p) {
    const v = ep.videos[p.k]; if (!v) return null;
    const d = document.createElement("div"); d.className = "vpanel";
    d.innerHTML = `<div class="vhead" style="--c:${p.c}"><span>${p.name}</span><span class="badge ${v.success ? "ok" : "fail"}">${v.success ? "success" : "fail"}</span></div>
      <video src="static/videos/${v.file}" muted loop playsinline autoplay preload="auto"></video><span class="speed">2&times;</span>`;
    return d;
  }
  function syncPlay(container) {
    const vids = $$("video", container); let ready = 0;
    vids.forEach(v => { v.pause(); v.currentTime = 0; v.addEventListener("canplay", function h() { v.removeEventListener("canplay", h); if (++ready === vids.length) vids.forEach(x => x.play().catch(() => {})); }); v.load(); });
  }
  // teaser: first episode, source / zero-shot / ours
  const teaser = $("#teaser");
  if (teaser && V.episodes.length) {
    const ep = V.episodes.find(e => e.id === V.teaser) || V.episodes[0];
    [PANELS[0], PANELS[1], PANELS[3]].forEach(p => { const d = panel(ep, p); if (d) { if (p.k === "SRC") $(".vhead span", d).textContent = "Before: training camera"; if (p.k === "ZS") $(".vhead span", d).textContent = "Camera moved: zero-shot"; if (p.k === "OURS") $(".vhead span", d).textContent = "Camera moved: ours"; teaser.appendChild(d); } });
    const cap = document.createElement("p"); cap.className = "muted small center"; cap.style.gridColumn = "1 / -1"; cap.style.margin = "0";
    cap.textContent = `“${ep.task}” (${ep.cell})`; teaser.appendChild(cap);
    syncPlay(teaser);
  }
  // rollouts by task
  const seg = $("#ro-tasks"), grid = $("#ro-grid");
  function showEp(i) {
    const ep = V.episodes[i]; grid.innerHTML = "";
    PANELS.forEach(p => { const d = panel(ep, p); if (d) grid.appendChild(d); });
    $$("button", seg).forEach((b, j) => b.classList.toggle("on", i === j));
    $("#ro-note").textContent = `“${ep.task}” · ${ep.cell} · init state ${ep.ep}. Source view = source policy with the training camera; the other three use the moved camera.`;
    syncPlay(grid);
  }
  if (seg) {
    V.episodes.forEach((ep, i) => { const b = document.createElement("button"); b.textContent = ep.short; b.title = `${ep.task} (${ep.cell})`; b.onclick = () => showEp(i); seg.appendChild(b); });
    if (V.episodes.length) showEp(0);
  }

  /* ---------------- method stages ---------------- */
  const sf = $("#stagefig"), cards = $(".stage-cards");
  function focusStage(s) {
    const same = sf.classList.contains("focus") && $(".stage.on", sf) && $(".stage.on", sf).dataset.s === s;
    [sf, cards].forEach(x => x.classList.toggle("focus", !same));
    $$(".stage", sf).forEach(b => b.classList.toggle("on", !same && b.dataset.s === s));
    $$(".stage-card", cards).forEach(b => b.classList.toggle("on", !same && b.dataset.s === s));
  }
  $$(".stage, .stage-card").forEach(b => b.addEventListener("click", () => focusStage(b.dataset.s)));

  /* ---------------- explorer ---------------- */
  const E = window.EXPLORER;
  if (E) {
    const TYPES = { fixed_high: "Fixed · high", fixed_low: "Fixed · low", actreplay_high: "Replay · high", actreplay_low: "Replay · low" };
    const SER = [["zero-shot", C.zs], ["uniform mix", C.u], ["ours", C.ours]];
    let ty = "fixed_high", t = 0, timer = null;
    const segT = $("#ex-types"), sl = $("#ex-slider"), svg = $("#ex-svg");
    Object.keys(TYPES).forEach(k => { const b = document.createElement("button"); b.textContent = TYPES[k]; b.onclick = () => { ty = k; t = 0; draw(); }; b.dataset.k = k; segT.appendChild(b); });
    $("#ex-legend").innerHTML = SER.map(([n, c]) => `<span style="--c:${c}">${n}</span>`).join("") + `<span class="dash" style="--c:#8a8d93">two random source frames = 1</span>`;
    const W = 900, H = 200, PL = 38, PR = 10, PT = 10, PB = 24; let YMAX = 2.5;
    const X = (i, n) => PL + (W - PL - PR) * i / Math.max(n - 1, 1), Y = v => PT + (H - PT - PB) * (1 - Math.min(v, YMAX) / YMAX);
    function plot() {
      const D = E.types[ty], n = D.n; svg.innerHTML = "";
      YMAX = Math.max(2, Math.ceil(2 * Math.max(...Object.values(D.dist).flat())) / 2);
      [0, 1, 2, 3, 4].filter(v => v <= YMAX).forEach(v => { el("line", { x1: PL, x2: W - PR, y1: Y(v), y2: Y(v), class: "grid" }, svg); el("text", { x: PL - 6, y: Y(v) + 4, "text-anchor": "end" }, svg).textContent = v; });
      el("line", { x1: PL, x2: W - PR, y1: Y(1), y2: Y(1), stroke: "#8a8d93", "stroke-dasharray": "5 4", "stroke-width": 1.2 }, svg);
      SER.forEach(([k, c]) => { el("polyline", { points: D.dist[k].map((v, i) => `${X(i, n)},${Y(v)}`).join(" "), fill: "none", stroke: c, "stroke-width": 2.2, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" }, svg); });
      el("text", { x: W - PR, y: H - 6, "text-anchor": "end" }, svg).textContent = "program step →";
      const cur = el("line", { id: "ex-cur", x1: X(t, n), x2: X(t, n), y1: PT, y2: H - PB, stroke: "#1d1d1f", "stroke-width": 1, "vector-effect": "non-scaling-stroke" }, svg);
      SER.forEach(([k, c]) => el("circle", { class: "ex-dot", "data-k": k, cx: X(t, n), cy: Y(D.dist[k][t]), r: 4.5, fill: c, stroke: "#fff", "stroke-width": 1.5 }, svg));
      return cur;
    }
    function frame() {
      const D = E.types[ty], n = D.n;
      ["src", "tgt"].forEach(k => { const s = $(`#ex-${k}`); s.style.backgroundImage = `url(${fsrc(ty, k)})`; s.style.backgroundPosition = `${(t % 8) / 7 * 100}% ${Math.floor(t / 8) / 7 * 100}%`; });
      $("#ex-t").textContent = `t = ${t * E.step}`;
      const a = D.action[t]; $("#ex-act").innerHTML = `a<sub>t</sub> = (${a.slice(0, 3).map(x => (x >= 0 ? "+" : "") + x.toFixed(2)).join(", ")})<br>gripper ${a[3] > 0 ? "closed" : "open"}`;
      sl.value = t;
      const cur = $("#ex-cur"); if (cur) { cur.setAttribute("x1", X(t, n)); cur.setAttribute("x2", X(t, n)); }
      $$(".ex-dot", svg).forEach(d => { d.setAttribute("cx", X(t, n)); d.setAttribute("cy", Y(D.dist[d.dataset.k][t])); });
    }
    const fsrc = (ty, k) => `static/img/explorer_${ty}_${k}.jpg`, pre = {};  // 8 x 8 grid of 448 px frames per sequence
    function preload(ty) { if (pre[ty]) return; pre[ty] = ["src", "tgt"].map(k => { const im = new Image(); im.src = fsrc(ty, k); return im; }); }
    function draw() { preload(ty); $$("button", segT).forEach(b => b.classList.toggle("on", b.dataset.k === ty)); sl.max = E.types[ty].n - 1; plot(); frame(); }
    sl.addEventListener("input", () => { t = +sl.value; frame(); });
    svg.addEventListener("click", ev => { const r = svg.getBoundingClientRect(), n = E.types[ty].n; const x = (ev.clientX - r.left) / r.width * W; t = Math.max(0, Math.min(n - 1, Math.round((x - PL) / (W - PL - PR) * (n - 1)))); frame(); });
    $("#ex-play").addEventListener("click", function () {
      if (timer) { clearInterval(timer); timer = null; this.innerHTML = "&#9654;"; return; }
      this.innerHTML = "&#10074;&#10074;"; timer = setInterval(() => { t = (t + 1) % E.types[ty].n; frame(); }, 160);
    });
    const ep6 = V.episodes.find(e => e.id === "viewL_t6_e0"); if (ep6) $("#ex-task").textContent = ep6.task;
    draw();
  }

  /* ---------------- bar charts ---------------- */
  function bars(svgSel, legendSel, groups, series, opts) {
    const svg = $(svgSel); if (!svg) return;
    const [W, H] = svg.getAttribute("viewBox").split(" ").slice(2).map(Number);
    const PL = 40, PR = 8, PT = 26, PB = 34, ymax = opts.ymax || 100;
    const gw = (W - PL - PR) / groups.length, bw = Math.min(26, (gw - 26) / series.length);
    const Y = v => PT + (H - PT - PB) * (1 - v / ymax);
    for (let v = 0; v <= ymax; v += 20) { el("line", { x1: PL, x2: W - PR, y1: Y(v), y2: Y(v), class: "grid" }, svg); el("text", { x: PL - 6, y: Y(v) + 4, "text-anchor": "end" }, svg).textContent = v; }
    el("text", { x: 4, y: 12 }, svg).textContent = opts.ylabel || "success (%)";
    const defs = el("defs", {}, svg);
    series.forEach((s, j) => { if (s.hatch) { const p = el("pattern", { id: `h${svgSel.slice(1)}${j}`, width: 5, height: 5, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs); el("rect", { width: 5, height: 5, fill: "#fff" }, p); el("line", { x1: 0, y1: 0, x2: 0, y2: 5, stroke: s.c, "stroke-width": 2 }, p); } });
    groups.forEach((g, i) => {
      const x0 = PL + gw * i + (gw - bw * series.length - 2 * (series.length - 1)) / 2;
      series.forEach((s, j) => {
        const v = g.v[j], x = x0 + j * (bw + 2);
        const r = el("rect", { x, y: Y(v), width: bw, height: Y(0) - Y(v), rx: 3, fill: s.hatch ? `url(#h${svgSel.slice(1)}${j})` : s.c, stroke: s.hatch ? s.c : "none", "stroke-width": s.hatch ? 1.2 : 0 }, svg);
        const tt = el("title", {}, r); tt.textContent = `${g.name} · ${s.n}: ${v.toFixed(1)}%`;
        if (s.label) el("text", { x: x + bw / 2, y: Y(v) - 5, "text-anchor": "middle", class: "val" }, svg).textContent = v.toFixed(0);
      });
      el("text", { x: PL + gw * i + gw / 2, y: H - 12, "text-anchor": "middle" }, svg).textContent = g.name;
      if (g.ref != null) { el("line", { x1: PL + gw * i + 8, x2: PL + gw * (i + 1) - 8, y1: Y(g.ref), y2: Y(g.ref), stroke: C.src, "stroke-width": 1.4, "stroke-dasharray": "5 3" }, svg); }
    });
    el("line", { x1: PL, x2: W - PR, y1: Y(0), y2: Y(0), class: "axis" }, svg);
    $(legendSel).innerHTML = series.map(s => `<span class="${s.hatch ? "hatch" : ""}" style="--c:${s.c}">${s.n}</span>`).join("") + (opts.refName ? `<span class="dash" style="--c:${C.src}">${opts.refName}</span>` : "");
  }
  bars("#rob-svg", "#rob-legend",
    [{ name: "Goal · View-L", v: [45.8, 57.5, 57.5, 54.8, 43.0] }, { name: "Goal · Medium", v: [44.5, 61.0, 61.3, 59.0, 47.8] }, { name: "Spatial · View-L", v: [76.0, 77.8, 76.3, 76.8, 56.5] }],
    [{ n: "no alignment (uniform mix, same frames)", c: C.u }, { n: "perfect pairs", c: "#1f5fae", label: true }, { n: "exact replay", c: C.ours }, { n: "noisy replay", c: "#7fb1ec", label: true }, { n: "shuffled pairs", c: C.ours, hatch: true, label: true }],
    { ymax: 100 });
  bars("#base-svg", "#base-legend",
    [{ name: "Goal · View-L", v: [45.8, 49.0, 53.3, 64.5, 60.0] }, { name: "Goal · Medium", v: [44.5, 53.3, 57.8, 56.3, 62.5] }, { name: "Spatial · View-L", v: [76.0, 67.8, 67.8, 64.0, 77.3] }],
    [{ n: "no alignment", c: C.u }, { n: "adversarial, unpaired (tuned)", c: "#8a63c9" }, { n: "MMD, unpaired", c: "#c99a1e" }, { n: "InfoNCE, paired", c: "#7fb1ec" }, { n: "PPA (ours)", c: C.ours, label: true }],
    { ymax: 100 });
  bars("#probe-svg", "#probe-legend",
    [{ name: "Goal · View-L", v: [30.8, 44.2], ref: 80 }, { name: "Goal · Medium", v: [27.5, 43.0], ref: 80 }, { name: "Spatial · View-L", v: [79.8, 62.8], ref: 73.5 }],
    [{ n: "single fixed probe (ProBE-style)", c: C.fh, label: true }, { n: "uniform 4-type mix", c: C.u, label: true }],
    { ymax: 100, refName: "source view, no shift" });

  /* ---------------- lightbox / copy ---------------- */
  const lb = $("#lightbox");
  $$(".zoomable img").forEach(im => im.addEventListener("click", () => { $("img", lb).src = im.src; lb.classList.add("on"); }));
  lb.addEventListener("click", () => lb.classList.remove("on"));
  document.addEventListener("keydown", e => { if (e.key === "Escape") lb.classList.remove("on"); });
  $("#copybib").addEventListener("click", function () { navigator.clipboard.writeText($("#bibtex").textContent).then(() => { this.textContent = "Copied"; setTimeout(() => this.textContent = "Copy", 1400); }).catch(() => { this.textContent = "Select the text to copy"; }); });
})();
