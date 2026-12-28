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

  /* ---------------- try it: move the camera ---------------- */
  const WG = window.WIDGET;
  if (WG && $("#try")) {
    const ORDER = ["source", "viewL", "vmedium", "vsmall", "vleft", "vright", "vleftback", "vrightback"];
    const scene = $("#scene"), ssvg = $("#scene-svg"), list = $("#cam-list"), stage = $("#try-stage"), btn = $("#try-btn"), bar = $("#try-bar");
    const PROBE_MS = 8000, ADAPT_MS = 2600;
    let cam = "vmedium", step = 1, task = 6, timer = null, raf = 0, shown = false;
    const src = WG.cams.source.pos, blue = "#257de0";
    const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    const fmtR = v => v == null ? "running" : v.toFixed(1) + "%";
    const vid = (label, color, file, ok) => `<div class="vpanel"><div class="vhead" style="--c:${color}"><span>${label}</span>` +
      (ok == null ? "" : `<span class="badge ${ok ? "ok" : "fail"}">${ok ? "success" : "fail"}</span>`) + `</div>` +
      `<video src="static/widget/${file}" muted playsinline loop preload="auto"></video></div>`;
    const pend = (label, color, msg) => `<div class="vpanel pend"><div class="vhead" style="--c:${color}"><span>${label}</span></div><div class="pend-in">${msg}</div></div>`;
    const roll = (label, color, k, msg) => WG.outcomes[k] !== undefined ? vid(label, color, `${k}.mp4`, WG.outcomes[k]) : pend(label, color, msg);

    // scene: frustum cones + markers
    const G = {};
    ORDER.forEach(k => {
      const c = WG.cams[k], col = k === "source" ? "#191919" : blue, g = el("g", { class: "fr" + (k === "source" ? " src" : "") }, ssvg), f = c.frustum;
      el("polygon", { points: f.map(p => p.join(",")).join(" "), fill: col, "fill-opacity": 0, stroke: col, "stroke-width": 1.6, "vector-effect": "non-scaling-stroke" }, g);
      f.forEach(p => el("line", { x1: c.xy[0], y1: c.xy[1], x2: p[0], y2: p[1], stroke: col, "stroke-width": 1.6, "vector-effect": "non-scaling-stroke" }, g));
      G[k] = g;
      const b = document.createElement("button");
      b.className = "cam-dot" + (k === "source" ? " src" : "") + (c.xy[1] < 14 ? " below" : ""); b.style.left = c.xy[0] + "%"; b.style.top = c.xy[1] + "%"; b.dataset.k = k;
      b.setAttribute("aria-label", c.name); b.innerHTML = `<span class="tip">${c.name}</span>`; b.onclick = () => pick(k); scene.appendChild(b);
      const lb = document.createElement("button"); lb.textContent = c.name; lb.className = k === "source" ? "src" : ""; lb.dataset.k = k;
      lb.onclick = () => pick(k); list.appendChild(lb);
    });
    const sel = $("#try-task");
    WG.tasks.forEach(([t, name]) => { const o = document.createElement("option"); o.value = t; o.textContent = name; sel.appendChild(o); });
    sel.value = task; sel.onchange = () => { task = +sel.value; if (step !== 2) render(); };
    const K = (c, m) => `${c}_t${task}_${m}`;

    function clock(frac, adapt) {
      $("#ck-frames").textContent = Math.round(frac * WG.frames_per_view).toLocaleString("en-US");
      $("#ck-time").textContent = fmtT(frac * WG.frames_per_view / WG.hz);
      $("#ck-adapt").textContent = adapt;
    }
    function rates() {
      const st = WG.stats[cam] || {}, rows = [["Training camera", WG.stats.source.zs, C.src]];
      if (cam !== "source") { rows.push(["Moved, zero-shot", st.zs, C.zs]); if (step === 3 && shown) rows.push(["Uniform probe mix", st.u, C.u], ["Ours (+ PPA)", st.ours, C.ours]); }
      $("#rates-name").textContent = cam === "source" ? "Training camera" : WG.cams[cam].name + " camera";
      $("#rates-n").textContent = cam !== "source" && step === 3 && shown ? `(20 episodes per task; adapted rows averaged over ${st.seeds} training seeds)` : "(20 episodes per task)";
      $("#try-rates").innerHTML = rows.map(([n, v, c]) => `<div class="rate ${v == null ? "pending" : ""}"><span>${n}</span><div class="track">` +
        `<div class="fill" style="width:${v == null ? 0 : v}%;background:${c}"></div></div><b>${fmtR(v)}</b></div>`).join("");
    }
    function play() { $$("video", stage).forEach(v => { v.currentTime = 0; const p = v.play(); if (p) p.catch(() => {}); }); }
    function stop() { clearInterval(timer); cancelAnimationFrame(raf); timer = null; bar.hidden = true; live(false); }
    function live(on) {  // the "what this camera sees" box shows the robot probing, live, from the new camera
      const v = $("#sees-vid"), im = $("#sees-img");
      if (on && WG.probe_video[cam]) { v.src = `static/widget/probe_tgt_${cam}.mp4`; v.hidden = false; im.hidden = true; $("#sees-live").hidden = false;
        v.currentTime = 0; const p = v.play(); if (p) p.catch(() => {}); }
      else { v.pause(); v.hidden = true; im.hidden = false; $("#sees-live").hidden = true; }
    }
    function chrome() {
      $$("#try-steps li").forEach(li => { const k = +li.dataset.k; li.classList.toggle("on", cam !== "source" && k === step); li.classList.toggle("done", cam !== "source" && k < step); });
      $$("button", list).forEach(b => b.classList.toggle("on", b.dataset.k === cam));
      $$(".cam-dot", scene).forEach(b => b.classList.toggle("on", b.dataset.k === cam));
      ORDER.forEach(k => G[k].classList.toggle("on", k === cam));
      const c = WG.cams[cam], d = Math.hypot(c.pos[0] - src[0], c.pos[1] - src[1], c.pos[2] - src[2]);
      $("#sees-img").src = `static/img/camview_${cam}.jpg`; $("#sees-img").alt = `View from the ${c.name} camera`;
      $("#try-name").textContent = c.name + (c.desc ? `: ${c.desc}` : "");
      $("#try-dist").textContent = cam === "source" ? "The demonstrations were recorded from here." : `${Math.round(d * 100)} cm from the training camera`;
    }
    function render() {
      shown = false; stop(); chrome(); rates();
      const z = (WG.stats[cam] || {}).zs, msg = $("#try-msg");
      if (cam === "source") {
        stage.className = "try-stage n1"; $("#stage-title").textContent = "Trained policy, training camera";
        stage.innerHTML = roll("Training camera", C.src, K("source", "SRC"), "Video still rendering.");
        msg.innerHTML = `This is the camera the demonstrations were recorded with. Pick a <b style="color:${blue}">blue</b> camera to move it.`;
        btn.textContent = "Pick a new camera position"; btn.disabled = true; clock(0, "–"); play(); return;
      }
      btn.disabled = false;
      if (step === 1) {
        stage.className = "try-stage n2"; $("#stage-title").textContent = "Step 1: the camera moved";
        stage.innerHTML = roll("Before: training camera", C.src, K("source", "SRC"), "Video still rendering.") +
          roll(`After: ${WG.cams[cam].name}, zero-shot`, C.zs, K(cam, "ZS"), "Video still rendering.");
        msg.innerHTML = `Same policy and task; only the camera moved. Success drops from <b>${WG.stats.source.zs}%</b> to <b>${fmtR(z)}</b>.`;
        btn.textContent = "Run probing →"; clock(0, "–"); play();
      } else if (step === 2) {
        stage.className = "try-stage n1 wide"; $("#stage-title").textContent = "Step 2: probing (no demonstrations, no rewards)";
        stage.innerHTML = WG.probe_video[cam]
          ? `<div class="vpanel probe"><div class="ptags"><span>Recorded before the move (training camera)</span><span>Replayed after the move (${WG.cams[cam].name})</span></div>` +
            `<video src="static/widget/probe_${cam}.mp4" muted playsinline loop preload="auto"></video><span class="probe-tag" id="probe-tag"></span><span class="pair-tag" id="pair-tag"></span></div>`
          : pend("Probing", blue, "Probe video still rendering.");
        msg.innerHTML = `The robot replays the scripted probe program it ran before the move. Each new frame (right) is paired with the frame recorded at the same program step before the move (left): <b>pairs for free</b>.`;
        btn.textContent = "Skip to adaptation →"; play(); live(true);
        const v = $("video", stage), t0 = performance.now();
        const tick = () => {
          const f = Math.min(1, (performance.now() - t0) / PROBE_MS); clock(f, "–");
          if (v && v.duration) { const q = (v.currentTime / v.duration) % 1; $("#probe-tag").textContent = WG.probes[Math.min(3, Math.floor(q * 4))];
            $("#pair-tag").textContent = `pair ${Math.round(f * WG.frames_per_view).toLocaleString("en-US")}`; }
          if (f < 1) raf = requestAnimationFrame(tick); else { btn.textContent = "Adapt & run →"; }
        };
        raf = requestAnimationFrame(tick);
      } else {
        stage.className = "try-stage n1"; stage.innerHTML = ""; msg.textContent = ""; $("#stage-title").textContent = "Step 3: adapting the policy";
        bar.hidden = false; btn.disabled = true; btn.textContent = "Adapting…"; clock(1, "…");
        const t0 = performance.now(), fill = $(".try-bar-in", bar), lab = $("span", bar);
        timer = setInterval(() => {
          const f = Math.min(1, (performance.now() - t0) / ADAPT_MS); fill.style.width = (f * 100) + "%";
          lab.textContent = `inverse dynamics + rehearsal + PPA: step ${Math.round(f * WG.adapt_steps).toLocaleString("en-US")} / ${WG.adapt_steps.toLocaleString("en-US")}`;
          if (f >= 1) { stop(); result(); }
        }, 40);
      }
    }
    function result() {
      const st = WG.stats[cam]; shown = true;
      chrome(); rates(); clock(1, "≈3 min"); $("#stage-title").textContent = "Step 3: the adapted policy runs the task";
      stage.className = "try-stage n3";
      stage.innerHTML = roll("Zero-shot", C.zs, K(cam, "ZS"), "Video still rendering.") +
        roll("Uniform probe mix", C.u, K(cam, "U"), "This camera's run is still training; check back soon.") +
        roll("Ours (+ PPA)", C.ours, K(cam, "OURS"), "This camera's run is still training; check back soon.");
      $("#try-msg").innerHTML = `All three use the same policy and the same probe frames; only the adaptation differs. Uniform mix: <b>${fmtR(st.u)}</b>; ours: <b>${fmtR(st.ours)}</b>.`;
      btn.disabled = false; btn.textContent = "↺ Start over"; play();
    }
    btn.addEventListener("click", () => { if (step === 2) stop(); step = step >= 3 ? 1 : step + 1; render(); });
    function pick(k) { cam = k; step = 1; render(); }
    render();
  }

  /* ---------------- lightbox / copy ---------------- */
  const lb = $("#lightbox");
  $$(".zoomable img").forEach(im => im.addEventListener("click", () => { $("img", lb).src = im.src; lb.classList.add("on"); }));
  lb.addEventListener("click", () => lb.classList.remove("on"));
  document.addEventListener("keydown", e => { if (e.key === "Escape") lb.classList.remove("on"); });
  $("#copybib").addEventListener("click", function () { navigator.clipboard.writeText($("#bibtex").textContent).then(() => { this.textContent = "Copied"; setTimeout(() => this.textContent = "Copy", 1400); }).catch(() => { this.textContent = "Select the text to copy"; }); });
})();
