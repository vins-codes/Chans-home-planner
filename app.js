/* 員和2號 14F 傢俱擺位規劃器 */
(function () {
  "use strict";
  const FP = window.FLOORPLAN;
  const SVGNS = "http://www.w3.org/2000/svg";
  const LS_KEY = "chans-home-planner:v1";
  const EPS = 0.05; // cm tolerance: touching edges is NOT overlap

  // ---------------- furniture catalogue (23 款 / 25 件) ----------------
  const CATALOG = [
    { id: "dining", cat: "living", name: "飯桌", w: 137, d: 78, color: "#d8b48a" },
    { id: "book4", cat: "living", name: "4尺書櫃", w: 118, d: 31, h: 180, color: "#c9a57a" },
    { id: "tvcab", cat: "living", name: "電視機櫃", w: 180, d: 42, h: 40, color: "#b9a48c" },
    { id: "lowcab", cat: "living", name: "矮櫃", w: 120, d: 41, h: 69, color: "#cdb892" },
    { id: "sofa", cat: "living", name: "疏化", w: 232, d: 96, h: 64, color: "#9fb7c9", kind: "sofa" },
    { id: "cornerbk", cat: "living", name: "轉角書櫃", w: 40, d: 28, h: 202, color: "#c9a57a" },
    { id: "turnbk", cat: "living", name: "可轉書櫃", w: 39, d: 39, color: "#c9a57a" },
    { id: "plastic5", cat: "living", name: "5桶膠櫃", w: 43, d: 34, h: 147, color: "#d6d2c8" },
    { id: "sidecab", cat: "living", name: "桌旁櫃", w: 41, d: 28, h: 66, qty: 2, color: "#cdb892" },
    { id: "coatrack", cat: "living", name: "掛衣柱", w: 45, d: 45, color: "#b0a89c", kind: "round" },
    { id: "wardrobe", cat: "master", name: "大衣櫃", w: 200, d: 66, h: 237, color: "#c2a27c" },
    { id: "dblbed", cat: "master", name: "雙人床", w: 165, d: 210, color: "#a9c3dd", kind: "bed" },
    { id: "dresser", cat: "master", name: "梳妝台", w: 50, d: 35, h: 74, color: "#d8b48a" },
    { id: "daddesk", cat: "master", name: "爸爸書枱", w: 79, d: 39, h: 77, color: "#d8b48a" },
    // L 形組合床：理解 B — 主體 207×104，伸出 60×44 貼長邊一端、向外伸 44 → 總佔地 207×148
    { id: "lbed", cat: "kids", name: "組合床 L 形", w: 207, d: 148, h: 183, shape: "L", color: "#a9c3dd",
      note: "主體 207×104（高183）＋伸出 60×44（高73）",
      rects: [ { x: 0, y: 0, w: 207, d: 104 }, { x: 147, y: 104, w: 60, d: 44 } ] },
    { id: "citrwardrobe", cat: "kids", name: "希瑜衣櫃", w: 55, d: 119, h: 199, color: "#c2a27c" },
    { id: "citrdesk1", cat: "kids", name: "希瑜書桌 1", w: 105, d: 50, color: "#d8b48a" },
    { id: "citrdesk2", cat: "kids", name: "希瑜書桌 2", w: 70, d: 50, color: "#d8b48a" },
    { id: "fridgeL", cat: "kitchen", name: "大雪櫃", w: 60, d: 70, color: "#cfd6da", dimText: "闊 60 × 深 70" },
    { id: "fridgeS", cat: "kitchen", name: "細雪櫃", w: 55, d: 62, color: "#cfd6da", dimText: "闊 55 × 深 62" },
    { id: "kcart", cat: "kitchen", name: "廚房置物車", w: 30, d: 43, qty: 2, color: "#d6d2c8" },
    { id: "washer", cat: "kitchen", name: "洗衣機", w: 60, d: 60, color: "#dfe4e6", kind: "round" },
    { id: "bin", cat: "kitchen", name: "垃圾桶", w: 33, d: 26, color: "#bfc5b8" },
  ];
  const CAT_NAMES = { living: "客廳", master: "主臥", kids: "仔女房", kitchen: "廚房", custom: "自訂" };

  // ---------------- state ----------------
  const state = {
    items: [],          // placed pieces
    custom: [],         // custom furniture defs
    selected: null,
    snap: 1,            // 固定 1cm 格線對齊
    show: { doors: true, outlets: true, dims: false, ruler: false },
    overrides: {},      // 原有傢俱的編輯內容 { id: {name,w,d,cat,color} }
    cat: "all", search: "",
    slots: [null, null, null, null, null],
    deleted: [],        // ids of deleted built-in furniture
    curSlot: -1,
    view: { x: FP.bounds.x0, y: FP.bounds.y0, w: FP.bounds.x1 - FP.bounds.x0, h: FP.bounds.y1 - FP.bounds.y0 },
    ruler: null,
  };
  let uidSeq = 1;
  const undoStack = [], redoStack = [];

  const $ = s => document.querySelector(s);
  const svg = $("#canvas");

  // ---------------- utils ----------------
  const fmt = v => { const r = Math.round(v * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  let toastTimer;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 2200);
  }
  const BASE_CATALOG = JSON.parse(JSON.stringify(CATALOG));
  function applyOverrides() {
    CATALOG.forEach((d, i) => {
      const b = BASE_CATALOG[i];
      ["name", "w", "d", "cat", "color", "dimText"].forEach(k => { if (k in b) d[k] = b[k]; else delete d[k]; });
      const o = state.overrides[d.id];
      if (o) { Object.assign(d, o); if (("w" in o) || ("d" in o)) delete d.dimText; }
    });
  }
  function defById(id) { return CATALOG.find(d => d.id === id) || state.custom.find(d => d.id === id); }
  function defOf(it) { return defById(it.defId); }
  function dimText(def) {
    if (def.shape === "L") return "207 × 104 ＋ 60 × 44（L形）";
    return def.dimText || (fmt(def.w) + " × " + fmt(def.d));
  }

  // ---------------- geometry ----------------
  // local rects (unrotated, unflipped), origin = bbox top-left
  function localRects(def, it) {
    const base = def.rects ? def.rects : [{ x: 0, y: 0, w: def.w, d: def.d }];
    return base.map(r => {
      let x = r.x;
      if (it && it.flip) x = def.w - (r.x + r.w);
      return { x, y: r.y, w: r.w, d: r.d };
    });
  }
  function localPoly(def, it) {
    if (def.shape !== "L") return [[0, 0], [def.w, 0], [def.w, def.d], [0, def.d]];
    // 預設（2026-12-21 鏡像反轉後）：伸出部分喺右邊 x 147..207
    const p = [[0, 0], [207, 0], [207, 148], [147, 148], [147, 104], [0, 104]];
    return it && it.flip ? p.map(([x, y]) => [207 - x, y]) : p;
  }
  // transform local point -> world. rot in degrees (0/90/180/270), rotation about bbox centre.
  function xform(it, def) {
    const cx = def.w / 2, cy = def.d / 2;
    const a = (it.rot || 0) * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    return ([x, y]) => {
      const dx = x - cx, dy = y - cy;
      return [it.x + cx + dx * c - dy * s, it.y + cy + dx * s + dy * c];
    };
  }
  function worldRects(it) {
    const def = defOf(it); if (!def) return [];
    const T = xform(it, def);
    return localRects(def, it).map(r => {
      const pts = [T([r.x, r.y]), T([r.x + r.w, r.y]), T([r.x + r.w, r.y + r.d]), T([r.x, r.y + r.d])];
      return polyAABB(pts);
    });
  }
  function worldPoly(it) {
    const def = defOf(it); const T = xform(it, def);
    return localPoly(def, it).map(T);
  }
  function polyAABB(pts) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  function itemAABB(it) { return polyAABB(worldPoly(it)); }
  function rectsOverlap(a, b) {
    return a.x + a.w - b.x > EPS && b.x + b.w - a.x > EPS && a.y + a.h - b.y > EPS && b.y + b.h - a.y > EPS;
  }
  function rectPoly(r) { return [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]]; }
  // Liang–Barsky: does segment p-q pass through the INTERIOR of axis-aligned rect r?
  function segHitsRectInterior(p, q, r) {
    const x0 = r.x + EPS, y0 = r.y + EPS, x1 = r.x + r.w - EPS, y1 = r.y + r.h - EPS;
    if (x1 <= x0 || y1 <= y0) return false;
    let t0 = 0, t1 = 1;
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const checks = [[-dx, p[0] - x0], [dx, x1 - p[0]], [-dy, p[1] - y0], [dy, y1 - p[1]]];
    for (const [pp, qq] of checks) {
      if (pp === 0) { if (qq < 0) return false; }
      else { const t = qq / pp; if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
    }
    if (t1 < t0) return false;
    const len = Math.hypot(dx, dy) * (t1 - t0);
    return len > EPS;
  }
  // convex polygon clipping (Sutherland–Hodgman) for rect vs polygon area
  function clipPoly(subject, clip) {
    let out = subject;
    const n = clip.length;
    // ensure clip orientation
    let area = 0; for (let i = 0; i < n; i++) { const a = clip[i], b = clip[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const cc = area < 0 ? clip.slice().reverse() : clip;
    for (let i = 0; i < n; i++) {
      const A = cc[i], B = cc[(i + 1) % n];
      const inp = out; out = [];
      if (!inp.length) break;
      const inside = p => (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0]) >= 0;
      const inter = (p, q) => {
        const r = [q[0] - p[0], q[1] - p[1]], s = [B[0] - A[0], B[1] - A[1]];
        const den = r[0] * s[1] - r[1] * s[0];
        if (Math.abs(den) < 1e-12) return p;
        const t = ((A[0] - p[0]) * s[1] - (A[1] - p[1]) * s[0]) / den;
        return [p[0] + t * r[0], p[1] + t * r[1]];
      };
      for (let j = 0; j < inp.length; j++) {
        const P = inp[j], Q = inp[(j + 1) % inp.length];
        const pi = inside(P), qi = inside(Q);
        if (pi) { out.push(P); if (!qi) out.push(inter(P, Q)); }
        else if (qi) out.push(inter(P, Q));
      }
    }
    return out;
  }
  function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; } return Math.abs(a) / 2; }
  function rectHitsPoly(r, poly) {
    const c = clipPoly(rectPoly(r), poly);
    return c.length >= 3 && polyArea(c) > 1; // > 1 cm²
  }
  function pointInPoly(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  // ---------------- overlap detection (informational only) ----------------
  function computeOverlaps() {
    const res = new Map(); // uid -> [descriptions]
    const add = (uid, msg) => { if (!res.has(uid)) res.set(uid, []); const a = res.get(uid); if (!a.includes(msg)) a.push(msg); };
    const items = state.items;
    const wr = items.map(worldRects);
    // furniture vs furniture
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      let hit = false;
      for (const a of wr[i]) for (const b of wr[j]) if (rectsOverlap(a, b)) hit = true;
      if (hit) {
        add(items[i].uid, "傢俱：" + labelOf(items[j]));
        add(items[j].uid, "傢俱：" + labelOf(items[i]));
      }
    }
    // furniture vs walls / solids / door swings
    items.forEach((it, i) => {
      const rects = wr[i];
      let wallHit = false;
      for (const r of rects) {
        for (const s of FP.wallSegs) if (segHitsRectInterior(s[0], s[1], r)) { wallHit = true; break; }
        if (wallHit) break;
      }
      if (wallHit) add(it.uid, "牆身");
      for (const so of FP.solids) {
        const sr = { x: so.x, y: so.y, w: so.w, h: so.h };
        if (rects.some(r => rectsOverlap(r, sr))) add(it.uid, so.name);
      }
      if (state.show.doors) {
        for (const ds of FP.doorSwings) if (rects.some(r => rectHitsPoly(r, ds.pts))) add(it.uid, "門軌跡：" + ds.name);
      }
    });
    return res;
  }
  function labelOf(it) {
    const def = defOf(it); if (!def) return it.name || "?";
    const same = state.items.filter(o => o.defId === it.defId);
    if ((def.qty || 1) > 1 || same.length > 1) {
      const idx = state.items.filter(o => o.defId === it.defId).indexOf(it) + 1;
      return def.name + " #" + idx;
    }
    return def.name;
  }

  // ---------------- persistence ----------------
  function snapshot() {
    return JSON.stringify({ items: state.items, custom: state.custom, deleted: state.deleted, overrides: state.overrides });
  }
  function restore(snap) {
    const o = JSON.parse(snap);
    state.items = o.items || []; state.custom = o.custom || [];
    state.deleted = Array.isArray(o.deleted) ? o.deleted : [];
    state.overrides = o.overrides || {}; applyOverrides();
    if (state.selected && !state.items.find(i => i.uid === state.selected)) state.selected = null;
  }
  function persist() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({ current: JSON.parse(snapshot()), slots: state.slots, curSlot: state.curSlot,
        snap: state.snap, show: state.show }));
      $("#autosaveNote").textContent = "已自動儲存 " + new Date().toLocaleTimeString("zh-TW", { hour12: false });
    } catch (e) { /* ignore */ }
  }
  function loadPersisted() {
    try {
      const raw = localStorage.getItem(LS_KEY); if (!raw) return;
      const o = JSON.parse(raw);
      if (o.current) { state.items = o.current.items || []; state.custom = o.current.custom || []; state.deleted = Array.isArray(o.current.deleted) ? o.current.deleted : []; state.overrides = o.current.overrides || {}; }
      applyOverrides();

      if (Array.isArray(o.slots)) state.slots = [0, 1, 2, 3, 4].map(i => o.slots[i] || null);
      if (typeof o.curSlot === "number") state.curSlot = o.curSlot;
      state.snap = 1;
      if (o.show) Object.assign(state.show, o.show);
    } catch (e) { /* ignore */ }
  }
  function pushUndo() {
    undoStack.push(snapshot()); if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
  }
  function undo() { if (!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); changed(); }
  function redo() { if (!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); changed(); }

  // ---------------- view ----------------
  let stageW = 1, stageH = 1;
  function resizeView() {
    const r = svg.getBoundingClientRect(); stageW = r.width || 1; stageH = r.height || 1;
    applyView();
  }
  function applyView() {
    // keep uniform scale: expand view to stage aspect
    const v = state.view;
    const s = Math.min(stageW / v.w, stageH / v.h); // px per cm
    const vw = stageW / s, vh = stageH / s;
    const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    svg.setAttribute("viewBox", [cx - vw / 2, cy - vh / 2, vw, vh].join(" "));
    svg.dataset.scale = s;
    $("#zoomPct").textContent = Math.round(s / fitScale() * 100) + "%";
    updateLabelScale(s);
  }
  function fitScale() {
    const bw = FP.bounds.x1 - FP.bounds.x0, bh = FP.bounds.y1 - FP.bounds.y0;
    return Math.min(stageW / bw, stageH / bh);
  }
  function fitView() {
    state.view = { x: FP.bounds.x0, y: FP.bounds.y0, w: FP.bounds.x1 - FP.bounds.x0, h: FP.bounds.y1 - FP.bounds.y0 };
    applyView();
  }
  function clientToWorld(cx, cy) {
    const pt = svg.createSVGPoint(); pt.x = cx; pt.y = cy;
    const m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 };
    const p = pt.matrixTransform(m.inverse()); return { x: p.x, y: p.y };
  }
  function scale() { return parseFloat(svg.dataset.scale) || 1; }
  function zoomAt(factor, cx, cy) {
    const v = state.view;
    const before = clientToWorld(cx, cy);
    const s = Math.min(stageW / v.w, stageH / v.h);
    const ns = clamp(s * factor, fitScale() * 0.4, fitScale() * 12);
    v.w *= s / ns; v.h *= s / ns;
    applyView();
    const after = clientToWorld(cx, cy);
    v.x += before.x - after.x; v.y += before.y - after.y;
    applyView();
  }

  // ---------------- rendering: floor plan ----------------
  let gPlan, gDims, gOutlets, gDoors, gFurn, gOverlay, gRuler;
  function buildStatic() {
    svg.innerHTML = "";
    const defs = el("defs", null, svg);
    const pat = el("pattern", { id: "dots", width: 50, height: 50, patternUnits: "userSpaceOnUse" }, defs);
    el("circle", { cx: 0, cy: 0, r: 1.6, fill: "#d6d1c7" }, pat);
    const hp = el("pattern", { id: "hatch", width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 8, stroke: "#555", "stroke-width": 1.2 }, hp);
    el("rect", { x: -5000, y: -5000, width: 10000, height: 10000, fill: "#faf9f6" }, svg);
    el("rect", { x: -5000, y: -5000, width: 10000, height: 10000, fill: "url(#dots)" }, svg);

    gPlan = el("g", { id: "plan" }, svg);
    FP.fills.forEach(f => el("rect", { x: f.x, y: f.y, width: f.w, height: f.h, fill: f.c }, gPlan));
    FP.wallLines.forEach(pl => el("polyline", { points: pl.map(p => p.join(",")).join(" "), fill: "none", stroke: "#222", "stroke-width": 3.2, "stroke-linejoin": "miter" }, gPlan));
    FP.solids.forEach(so => {
      if (so.c === "none") return;
      el("rect", { x: so.x, y: so.y, width: so.w, height: so.h, fill: so.c, stroke: "#222", "stroke-width": so.lw || 2 }, gPlan);
      if (so.hatch) el("rect", { x: so.x, y: so.y, width: so.w, height: so.h, fill: "url(#hatch)", stroke: "#555", "stroke-width": 0.8 }, gPlan);
      if (so.label) multiline(gPlan, so.x + so.w / 2, so.y + so.h / 2, so.label, 12, so.lc || "#222");
    });
    // openings (white) over walls
    FP.openings.forEach(o => el("line", { x1: o[0], y1: o[1], x2: o[2], y2: o[3], stroke: "white", "stroke-width": 5.2 }, gPlan));
    // re-stroke thin edges of solids that openings might cover? none.
    FP.windows.forEach(w => {
      el("line", { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, stroke: "#2a7fd4", "stroke-width": 7 }, gPlan);
      const t = el("text", { x: w.lx, y: w.ly, fill: "#2a7fd4", "font-size": 12, "text-anchor": "middle", "dominant-baseline": "middle" }, gPlan);
      t.textContent = w.label; if (w.rot) t.setAttribute("transform", "rotate(" + w.rot + " " + w.lx + " " + w.ly + ")");
      if (w.note) {
        const n = el("text", { x: w.nx, y: w.ny, fill: "#2a7fd4", "font-size": 10, "text-anchor": "middle", "dominant-baseline": "middle" }, gPlan);
        n.textContent = w.note; if (w.rot) n.setAttribute("transform", "rotate(" + w.rot + " " + w.nx + " " + w.ny + ")");
      }
    });
    FP.labels.forEach(l => multiline(gPlan, l.x, l.y, l.t, l.s, l.c || "#333", l.b));

    gDoors = el("g", { id: "doors" }, svg);
    FP.doorSwings.forEach(d => {
      el("line", { x1: d.hinge[0], y1: d.hinge[1], x2: d.open[0], y2: d.open[1], stroke: "#c0392b", "stroke-width": 2.2 }, gDoors);
      const a = el("path", { d: "M " + d.closed.join(" ") + " A " + d.w + " " + d.w + " 0 0 " + (d.dd > 0 ? 1 : 0) + " " + d.open.join(" "),
        fill: "rgba(192,57,43,0.05)", stroke: "#c0392b", "stroke-width": 1.3, "stroke-dasharray": "6 4" }, gDoors);
      multiline(gDoors, d.lx, d.ly, d.label, 11, "#c0392b");
    });

    gOutlets = el("g", { id: "outlets" }, svg);
    FP.outlets.forEach(([x, y, wall]) => {
      const L = 26, T = 14; let x0, y0, w, h;
      if (wall === "l") { x0 = x; y0 = y - L / 2; w = T; h = L; }
      else if (wall === "r") { x0 = x - T; y0 = y - L / 2; w = T; h = L; }
      else if (wall === "t") { x0 = x - L / 2; y0 = y; w = L; h = T; }
      else { x0 = x - L / 2; y0 = y - T; w = L; h = T; }
      el("rect", { x: x0, y: y0, width: w, height: h, fill: "white", stroke: "#222", "stroke-width": 1.4 }, gOutlets);
      if (wall === "l" || wall === "r") el("line", { x1: x0 + w / 2, y1: y0, x2: x0 + w / 2, y2: y0 + h, stroke: "#222", "stroke-width": 1 }, gOutlets);
      else el("line", { x1: x0, y1: y0 + h / 2, x2: x0 + w, y2: y0 + h / 2, stroke: "#222", "stroke-width": 1 }, gOutlets);
    });

    gDims = el("g", { id: "dims" }, svg);
    FP.dims.forEach(dm => {
      const col = "#6b6660";
      if (dm.t === "h") {
        el("line", { x1: dm.a, y1: dm.p, x2: dm.b, y2: dm.p, stroke: col, "stroke-width": 1 }, gDims);
        [dm.a, dm.b].forEach(x => el("line", { x1: x, y1: dm.p - 4, x2: x, y2: dm.p + 4, stroke: col, "stroke-width": 1 }, gDims));
        const t = el("text", { x: (dm.a + dm.b) / 2, y: dm.p - 4, fill: col, "font-size": 11, "text-anchor": "middle" }, gDims); t.textContent = dm.l;
      } else {
        el("line", { x1: dm.p, y1: dm.a, x2: dm.p, y2: dm.b, stroke: col, "stroke-width": 1 }, gDims);
        [dm.a, dm.b].forEach(y => el("line", { x1: dm.p - 4, y1: y, x2: dm.p + 4, y2: y, stroke: col, "stroke-width": 1 }, gDims));
        const t = el("text", { x: dm.p - 4, y: (dm.a + dm.b) / 2, fill: col, "font-size": 11, "text-anchor": "middle", transform: "rotate(-90 " + (dm.p - 4) + " " + (dm.a + dm.b) / 2 + ")" }, gDims); t.textContent = dm.l;
      }
    });

    gFurn = el("g", { id: "furniture" }, svg);
    gOverlay = el("g", { id: "overlay" }, svg);
    gRuler = el("g", { id: "ruler" }, svg);
  }
  function multiline(parent, x, y, text, size, color, bold) {
    const lines = String(text).split("\n");
    const t = el("text", { x, y, fill: color, "font-size": size, "text-anchor": "middle", "dominant-baseline": "middle", "font-weight": bold ? 700 : 400, "pointer-events": "none" }, parent);
    lines.forEach((ln, i) => {
      const ts = el("tspan", { x, dy: i === 0 ? (-(lines.length - 1) * 0.6) + "em" : "1.2em" }, t);
      ts.textContent = ln;
    });
    return t;
  }

  // ---------------- rendering: furniture ----------------
  let overlaps = new Map();
  function renderFurniture() {
    gFurn.innerHTML = ""; gOverlay.innerHTML = "";
    overlaps = computeOverlaps();
    state.items.forEach(it => {
      const def = defOf(it); if (!def) return;
      const bad = overlaps.has(it.uid);
      const sel = it.uid === state.selected;
      const g = el("g", { class: "furn", "data-uid": it.uid, style: "cursor:move" }, gFurn);
      const T = xform(it, def);
      const poly = localPoly(def, it).map(T);
      const stroke = bad ? "#d9362b" : (sel ? "#2f6fb3" : "#4a4a4a");
      el("polygon", { points: poly.map(p => p.join(",")).join(" "), fill: def.color || "#d8c7ad", "fill-opacity": 0.88,
        stroke, "stroke-width": bad || sel ? 3 : 1.6, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" }, g);
      if (bad) el("polygon", { points: poly.map(p => p.join(",")).join(" "), fill: "#e53935", "fill-opacity": 0.38, stroke: "none", "pointer-events": "none" }, g);
      // L divider line between main and wing
      if (def.shape === "L") {
        const a = T(it.flip ? [0, 104] : [147, 104]), b = T(it.flip ? [60, 104] : [207, 104]);
        el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "#4a6f92", "stroke-width": 1.2, "stroke-dasharray": "5 3", "pointer-events": "none" }, g);
      }
      if (def.kind === "bed") { // pillow hint
        const p1 = T([6, 6]), p2 = T([def.w - 6, 30]);
        const r = polyAABB([p1, p2, T([6, 30]), T([def.w - 6, 6])]);
        el("rect", { x: r.x, y: r.y, width: r.w, height: r.h, rx: 4, fill: "#fff", "fill-opacity": .55, stroke: "none", "pointer-events": "none" }, g);
      }
      if (def.kind === "sofa") {
        const r = polyAABB([T([0, 0]), T([def.w, 18]), T([def.w, 0]), T([0, 18])]);
        el("rect", { x: r.x, y: r.y, width: r.w, height: r.h, fill: "#000", "fill-opacity": .08, "pointer-events": "none" }, g);
      }
      if (it.locked) {
        const bb = itemAABB(it);
        const t = el("text", { x: bb.x + 4, y: bb.y + 12, "font-size": 12, "pointer-events": "none" }, g); t.textContent = "🔒";
      }
      drawLabel(g, it, def);
      if (sel) drawSelection(it, def);
    });
    renderRuler();
  }
  function drawLabel(g, it, def) {
    const bb = itemAABB(it);
    const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2;
    const swapped = (it.rot || 0) % 180 !== 0;
    const bw = swapped ? def.d : def.w, bh = swapped ? def.w : def.d;
    let lx = cx, ly = cy;
    if (def.shape === "L") { // centre label in main bed part
      const T = xform(it, def); const c = T([103.5, 52]); lx = c[0]; ly = c[1];
    }
    const name = labelOf(it);
    const sub = def.shape === "L" ? "207×104＋60×44" : fmt(def.w) + "×" + fmt(def.d);
    const fs = clamp(Math.min(bw / Math.max(name.length, 3) * 0.9, bh * 0.28), 7, 16);
    const t = el("text", { x: lx, y: ly, "text-anchor": "middle", "dominant-baseline": "middle", "font-size": fs, fill: "#1f2a33", "pointer-events": "none", "font-weight": 600 }, g);
    const a = el("tspan", { x: lx, dy: "-0.2em" }, t); a.textContent = name;
    const b = el("tspan", { x: lx, dy: "1.15em", "font-weight": 400, "font-size": fs * 0.85 }, t); b.textContent = sub;
    if (def.shape === "L") {
      const T = xform(it, def);
      const wc = T(it.flip ? [30, 126] : [177, 126]);
      const w = el("text", { x: wc[0], y: wc[1], "text-anchor": "middle", "dominant-baseline": "middle", "font-size": 9, fill: "#1f2a33", "pointer-events": "none" }, g);
      w.textContent = "60×44";
    }
  }
  function updateLabelScale() { /* SVG text scales with zoom naturally; nothing needed */ }

  // selection + clearance lines
  function drawSelection(it, def) {
    const bb = itemAABB(it);
    el("rect", { x: bb.x - 3, y: bb.y - 3, width: bb.w + 6, height: bb.h + 6, fill: "none", stroke: "#2f6fb3", "stroke-width": 1.4, "stroke-dasharray": "6 4", "vector-effect": "non-scaling-stroke", "pointer-events": "none" }, gOverlay);
    // on-canvas handles: rotate + delete (screen-sized, touch friendly ~36px)
    const hx = bb.x + bb.w + 3, hy = bb.y - 3;
    const hr = 18 / scale();
    const rcx = hx + hr * 1.1, rcy = hy - hr * 1.1;
    const mk = (cls, cx, cy, stroke, fill, glyph, gsize) => {
      const g = el("g", { class: cls, style: "cursor:pointer" }, gOverlay);
      el("circle", { cx, cy, r: hr * 1.25, fill: "transparent", stroke: "none" }, g);
      el("circle", { cx, cy, r: hr, fill, stroke, "stroke-width": 1.8, "vector-effect": "non-scaling-stroke" }, g);
      const t = el("text", { x: cx, y: cy, "text-anchor": "middle", "dominant-baseline": "central", "font-size": hr * gsize, fill: stroke, "pointer-events": "none", "font-weight": 700 }, g);
      t.textContent = glyph;
    };
    mk("rot-handle", rcx, rcy, "#2f6fb3", "#fff", "⟳", 1.25);
    mk("del-handle", rcx + hr * 2.5, rcy, "#d9362b", "#fff", "✕", 1.05);
    drawClearances(it, bb);
  }
  // nearest obstacle in each direction from bbox edges (walls, solids, other furniture)
  function drawClearances(it, bb) {
    const obsRects = [];
    FP.solids.forEach(s => obsRects.push({ x: s.x, y: s.y, w: s.w, h: s.h }));
    state.items.forEach(o => { if (o.uid !== it.uid) worldRects(o).forEach(r => obsRects.push(r)); });
    const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2;
    const dirs = [
      { name: "left", from: [bb.x, cy], d: [-1, 0] },
      { name: "right", from: [bb.x + bb.w, cy], d: [1, 0] },
      { name: "up", from: [cx, bb.y], d: [0, -1] },
      { name: "down", from: [cx, bb.y + bb.h], d: [0, 1] },
    ];
    dirs.forEach(dir => {
      let best = Infinity;
      const horiz = dir.d[0] !== 0;
      const [fx, fy] = dir.from;
      FP.wallSegs.forEach(s => {
        const [a, b] = s;
        if (horiz && a[0] === b[0]) {
          if (fy < Math.min(a[1], b[1]) - EPS || fy > Math.max(a[1], b[1]) + EPS) return;
          const dist = (a[0] - fx) * dir.d[0]; if (dist >= -EPS && dist < best) best = Math.max(dist, 0);
        } else if (!horiz && a[1] === b[1]) {
          if (fx < Math.min(a[0], b[0]) - EPS || fx > Math.max(a[0], b[0]) + EPS) return;
          const dist = (a[1] - fy) * dir.d[1]; if (dist >= -EPS && dist < best) best = Math.max(dist, 0);
        }
      });
      obsRects.forEach(r => {
        if (horiz) {
          if (fy < r.y - EPS || fy > r.y + r.h + EPS) return;
          const edge = dir.d[0] < 0 ? r.x + r.w : r.x;
          const dist = (edge - fx) * dir.d[0];
          if (dist >= -EPS && dist < best) best = Math.max(dist, 0);
          // inside an obstacle
          if (fx > r.x + EPS && fx < r.x + r.w - EPS && fy > r.y && fy < r.y + r.h) best = 0;
        } else {
          if (fx < r.x - EPS || fx > r.x + r.w + EPS) return;
          const edge = dir.d[1] < 0 ? r.y + r.h : r.y;
          const dist = (edge - fy) * dir.d[1];
          if (dist >= -EPS && dist < best) best = Math.max(dist, 0);
          if (fy > r.y + EPS && fy < r.y + r.h - EPS && fx > r.x && fx < r.x + r.w) best = 0;
        }
      });
      if (!isFinite(best) || best > 1500) return;
      const tx = fx + dir.d[0] * best, ty = fy + dir.d[1] * best;
      el("line", { x1: fx, y1: fy, x2: tx, y2: ty, stroke: "#2f6fb3", "stroke-width": 1, "stroke-dasharray": "4 3", "pointer-events": "none" }, gOverlay);
      el("circle", { cx: tx, cy: ty, r: 2.2, fill: "#2f6fb3", "pointer-events": "none" }, gOverlay);
      if (best < 1) return;
      const mx = (fx + tx) / 2, my = (fy + ty) / 2;
      const label = fmt(best);
      const fs = 11 / scale() * Math.min(1.6, Math.max(1, scale()));
      const wpx = (label.length * 6.5 + 8) / scale(), hpx = 15 / scale();
      el("rect", { x: mx - wpx / 2, y: my - hpx / 2 - (horiz ? hpx * 0.7 : 0), width: wpx, height: hpx, rx: 3 / scale(), fill: "#2f6fb3", "pointer-events": "none" }, gOverlay);
      const t = el("text", { x: mx, y: my - (horiz ? hpx * 0.7 : 0), "text-anchor": "middle", "dominant-baseline": "central", "font-size": 11 / scale(), fill: "#fff", "pointer-events": "none" }, gOverlay);
      t.textContent = label;
    });
  }
  function renderRuler() {
    gRuler.innerHTML = "";
    const out = $("#rulerOut");
    const r = state.ruler;
    if (!r) { out.hidden = true; return; }
    el("line", { x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2, stroke: "#7b3fb5", "stroke-width": 2, "vector-effect": "non-scaling-stroke", "pointer-events": "none" }, gRuler);
    [[r.x1, r.y1], [r.x2, r.y2]].forEach(([x, y]) => el("circle", { cx: x, cy: y, r: 4 / scale(), fill: "#7b3fb5", "pointer-events": "none" }, gRuler));
    const dist = Math.hypot(r.x2 - r.x1, r.y2 - r.y1);
    const t = el("text", { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 - 8 / scale(), "text-anchor": "middle", "font-size": 14 / scale(), fill: "#7b3fb5", "font-weight": 700, "pointer-events": "none",
      stroke: "#fff", "stroke-width": 3 / scale(), "paint-order": "stroke" }, gRuler);
    t.textContent = fmt(dist) + " cm";
    out.hidden = false;
    out.textContent = "量度：" + fmt(dist) + " cm（Δx " + fmt(Math.abs(r.x2 - r.x1)) + "，Δy " + fmt(Math.abs(r.y2 - r.y1)) + "）";
  }

  // ---------------- sidebar library ----------------
  function instancesOf(defId) { return state.items.filter(i => i.defId === defId); }
  function allDefs() { return CATALOG.filter(d => !state.deleted.includes(d.id)).concat(state.custom); }
  function activeCatalog() { return CATALOG.filter(d => !state.deleted.includes(d.id)); }
  function renderLib() {
    const lib = $("#lib"); lib.innerHTML = "";
    const q = state.search.trim();
    const defs = allDefs().filter(d => (state.cat === "all" || d.cat === state.cat) && (!q || d.name.includes(q)));
    defs.forEach(def => {
      const qty = def.qty || 1, placed = instancesOf(def.id).length;
      const card = document.createElement("div");
      card.className = "card" + (placed >= qty ? " done" : "");
      card.dataset.def = def.id;
      const badge = placed === 0 ? '<span class="badge no">未擺放</span>'
        : placed >= qty ? '<span class="badge yes">已擺放' + (qty > 1 ? " " + placed + "/" + qty : "") + "</span>"
        : '<span class="badge part">已擺放 ' + placed + "/" + qty + "</span>";
      const full = placed >= qty;
      card.innerHTML = '<div class="card-main"><div class="ico">' + miniIcon(def) + '</div><div class="meta"><div class="nm">' + esc(def.name) + (qty > 1 ? " ×" + qty : "") + (def.custom ? ' <span class="muted small">自訂</span>' : "") +
        '</div><div class="dm">' + esc(dimText(def)) + (def.h ? "（高 " + def.h + "）" : "") + (def.shape === "L" ? "　高 183／73" : "") + '</div></div>' +
        '<div class="side">' + badge + '<button type="button" class="add-btn" data-add="' + esc(def.id) + '"' + (full ? " disabled" : "") + ' title="放入平面圖">＋ 放入</button></div></div>' +
        '<div class="mini-acts"><button type="button" class="mini-btn" data-edit="' + esc(def.id) + '" title="編輯傢俱">✎ 編輯</button>' +
        '<button type="button" class="mini-btn" data-copy="' + esc(def.id) + '" title="複製傢俱">⧉ 複製</button>' +
        '<button type="button" class="mini-btn del" data-del="' + esc(def.id) + '" title="刪除傢俱">🗑 刪除</button></div>';
      lib.appendChild(card);
    });
    const total = activeCatalog().reduce((s, d) => s + (d.qty || 1), 0);
    $("#libCount").textContent = "（" + activeCatalog().length + "款 / " + total + "件" + (state.custom.length ? " ＋自訂 " + state.custom.length : "") + "）";
  }
  function miniIcon(def) {
    const W = 56, H = 42;
    const s = Math.min((W - 6) / def.w, (H - 6) / def.d);
    const w = def.w * s, h = def.d * s, ox = (W - w) / 2, oy = (H - h) / 2;
    let shape;
    if (def.shape === "L") {
      const pts = localPoly(def, {}).map(([x, y]) => (ox + x * s) + "," + (oy + y * s)).join(" ");
      shape = '<polygon points="' + pts + '" fill="' + def.color + '" stroke="#555" stroke-width="1.2"/>';
    } else {
      shape = '<rect x="' + ox + '" y="' + oy + '" width="' + w + '" height="' + h + '" rx="2" fill="' + (def.color || "#d8c7ad") + '" stroke="#555" stroke-width="1.2"/>';
    }
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '">' + shape + "</svg>";
  }

  // ---------------- inspector ----------------
  function renderInspector() {
    const box = $("#inspector");
    const it = state.items.find(i => i.uid === state.selected);
    let html = "";
    if (!it) {
      html = '<div class="insp-empty">喺平面圖揀一件傢俱，或者由左邊清單撳／拖一件出嚟。<br><br>傢俱可以自由擺放喺任何位置；重疊（傢俱、牆身、柱、門軌跡）只會用紅色標示，唔會阻止擺放。</div>';
    } else {
      const def = defOf(it);
      const bb = itemAABB(it);
      html += '<div class="insp-title">' + esc(labelOf(it)) + (it.locked ? " 🔒" : "") + "</div>";
      html += '<div class="muted small">' + esc(CAT_NAMES[def.cat] || "") + (def.custom ? " · 自訂" : "") + "</div>";
      html += '<div class="kv">';
      if (def.custom) {
        html += '<label>長 (cm)</label><input type="number" id="edW" min="1" step="0.5" value="' + def.w + '">';
        html += '<label>闊 (cm)</label><input type="number" id="edD" min="1" step="0.5" value="' + def.d + '">';
      } else {
        html += '<label>長 × 闊</label><div>' + esc(dimText(def)) + " cm</div>";
      }
      if (def.note) html += '<label>備註</label><div>' + esc(def.note) + "</div>";
      else if (def.h) html += '<label>高度</label><div>' + def.h + " cm</div>";
      html += '<label>位置 X, Y</label><div>' + fmt(bb.x) + ", " + fmt(bb.y) + " cm（左上角）</div>";
      html += '<label>角度</label><div>' + (it.rot || 0) + "°" + (it.flip ? " · 已水平翻轉" : "") + "</div>";
      html += '<label>佔地</label><div>' + fmt(bb.w) + " × " + fmt(bb.h) + " cm</div>";
      html += "</div>";
      html += '<div class="actions">' +
        '<button id="actRot">⟳ 旋轉 90°</button>' +
        '<button id="actFlip"' + (def.shape === "L" ? "" : "") + '>⇋ 水平翻轉</button>' +
        '<button id="actLock">' + (it.locked ? "🔓 解除鎖定" : "🔒 鎖定位置") + "</button>" +
        '<button id="actBack">↩ 放回清單</button>' +
        '<button id="actEdit">✎ 編輯傢俱</button>' +
        '<button id="actCopy">⧉ 複製傢俱</button>' +
        '<button id="actDel" class="danger">🗑 刪除傢俱</button>' +
        "</div>";
      const ov = overlaps.get(it.uid);
      if (ov && ov.length) {
        html += '<div class="status bad"><b>⚠ 有重疊</b><ul>' + ov.map(m => "<li>" + esc(m) + "</li>").join("") + '</ul><div class="note">只作提示，唔會阻止擺放。</div></div>';
      } else {
        html += '<div class="status ok"><b>✓ 無重疊</b>' + (state.show.doors ? "" : '<div class="note">門軌跡檢查已關（顯示門軌跡）</div>') + "</div>";
      }
    }
    // placed list
    if (state.items.length) {
      html += '<div class="placed-list"><h4>已擺放傢俱</h4>' + state.items.map(o =>
        '<button data-sel="' + o.uid + '" class="' + (overlaps.has(o.uid) ? "bad" : "") + '">' + (overlaps.has(o.uid) ? "🔴 " : "") + esc(labelOf(o)) + "</button>").join("") + "</div>";
    }
    box.innerHTML = html;
    const total = activeCatalog().reduce((s, d) => s + (d.qty || 1), 0);
    const placedBase = state.items.filter(i => activeCatalog().find(d => d.id === i.defId)).length;
    $("#placedCount").textContent = placedBase + " / " + total + " 件" + (state.items.length > placedBase ? "（＋自訂 " + (state.items.length - placedBase) + "）" : "");
    $("#progressBar").style.width = (placedBase / total * 100) + "%";

    if (it) {
      $("#actRot").onclick = () => rotateSel();
      $("#actFlip").onclick = () => flipSel();
      $("#actLock").onclick = () => { pushUndo(); it.locked = !it.locked; changed(); };
      $("#actBack").onclick = () => removeSel();
      $("#actDel").onclick = () => askDeleteDef(it.defId);
      $("#actCopy").onclick = () => openCopyForm(it.defId);
      $("#actEdit").onclick = () => openEditForm(it.defId);
      const ew = $("#edW"), ed = $("#edD");
      if (ew) ew.onchange = () => { const def = defOf(it); const v = parseFloat(ew.value); if (v > 0) { pushUndo(); def.w = v; changed(); } };
      if (ed) ed.onchange = () => { const def = defOf(it); const v = parseFloat(ed.value); if (v > 0) { pushUndo(); def.d = v; changed(); } };
    }
    box.querySelectorAll("[data-sel]").forEach(b => b.onclick = () => { state.selected = b.dataset.sel; renderFurniture(); renderInspector(); });
  }

  function renderSlots() {
    const bar = $("#slotBar"); bar.innerHTML = "";
    for (let i = 0; i < 5; i++) {
      const s = state.slots[i];
      const b = document.createElement("button");
      b.textContent = String(i + 1);
      b.title = "方案 " + (i + 1) + (s ? "：" + s.name + "（" + s.items.length + " 件）" : "：未儲存");
      if (s) b.classList.add("filled");
      if (state.curSlot === i) b.classList.add("cur");
      b.onclick = () => openSlots();
      bar.appendChild(b);
    }
    renderSlotList();
  }
  function renderSlotList() {
    const list = $("#slotList"); if (!list) return;
    list.innerHTML = "";
    for (let i = 0; i < 5; i++) {
      const s = state.slots[i];
      const div = document.createElement("div"); div.className = "slot";
      const info = s ? esc(new Date(s.savedAt).toLocaleString("zh-TW", { hour12: false })) + " · " + s.items.length + " 件" : "未儲存";
      div.innerHTML = '<div><div class="sname">' + esc(s ? s.name : "方案 " + (i + 1)) + (state.curSlot === i ? ' <span class="badge yes">目前</span>' : "") + '</div><div class="sinfo">' + info + "</div></div>" +
        '<div class="sbtns">' +
        '<button data-a="save">' + (s ? "覆蓋儲存" : "儲存目前擺位") + "</button>" +
        '<button data-a="load"' + (s ? "" : " disabled") + ">載入</button>" +
        '<button data-a="rename"' + (s ? "" : " disabled") + ">重新命名</button>" +
        '<button data-a="clear"' + (s ? "" : " disabled") + ">清除</button></div>";
      div.querySelector('[data-a=save]').onclick = () => {
        if (s && !confirm("用目前擺位覆蓋「" + s.name + "」？")) return;
        state.slots[i] = { name: s ? s.name : "方案 " + (i + 1), savedAt: Date.now(), items: JSON.parse(JSON.stringify(state.items)), custom: JSON.parse(JSON.stringify(state.custom)) };
        state.curSlot = i; persist(); renderSlots(); toast("已儲存到 " + state.slots[i].name);
      };
      div.querySelector('[data-a=load]').onclick = () => {
        if (!s) return;
        pushUndo();
        state.items = JSON.parse(JSON.stringify(s.items));
        // merge custom defs from slot
        (s.custom || []).forEach(c => { const ex = state.custom.find(x => x.id === c.id); if (ex) Object.assign(ex, c); else state.custom.push(JSON.parse(JSON.stringify(c))); });
        state.deleted = state.deleted.filter(id => !state.items.some(it => it.defId === id));
        state.selected = null; state.curSlot = i; changed(); updateRestoreBtn(); toast("已載入 " + s.name);
      };
      div.querySelector('[data-a=rename]').onclick = () => {
        if (!s) return; const n = prompt("方案名稱", s.name); if (n && n.trim()) { s.name = n.trim().slice(0, 20); persist(); renderSlots(); }
      };
      div.querySelector('[data-a=clear]').onclick = () => {
        if (!s || !confirm("清除「" + s.name + "」？")) return;
        state.slots[i] = null; if (state.curSlot === i) state.curSlot = -1; persist(); renderSlots();
      };
      list.appendChild(div);
    }
  }
  function openSlots() { renderSlotList(); $("#dlgSlots").showModal(); }

  // ---------------- actions ----------------
  function changed() { renderFurniture(); renderLib(); renderInspector(); persist(); updateUndoBtns(); }
  function updateUndoBtns() { $("#btnUndo").disabled = !undoStack.length; $("#btnRedo").disabled = !redoStack.length; }
  function selected() { return state.items.find(i => i.uid === state.selected); }
  function rotateSel() { const it = selected(); if (!it) return; pushUndo(); it.rot = ((it.rot || 0) + 90) % 360; changed(); }
  function flipSel() {
    const it = selected(); if (!it) return; pushUndo(); it.flip = !it.flip; changed();
    const def = defOf(it); if (def && def.shape !== "L") toast("水平翻轉：長方形外觀不變" + (def.kind ? "" : ""));
  }
  function removeSel() { const it = selected(); if (!it) return; pushUndo(); state.items = state.items.filter(o => o !== it); state.selected = null; changed(); }
  // delete from catalogue (built-in or custom) with in-app confirmation
  let pendingDelete = null;
  function askDeleteDef(defId) {
    const def = defById(defId); if (!def) return;
    pendingDelete = defId;
    const placed = instancesOf(defId).length;
    $("#confirmMsg").innerHTML = "確定要刪除「<b>" + esc(def.name) + "</b>」嗎？" +
      (placed ? "<br>呢件傢俱目前有 " + placed + " 件喺平面圖上，會一併移除。" : "") +
      (!def.custom ? '<br><span class="muted small">刪除後可以用清單底部「還原已刪除的原有傢俱」搵返。</span>' : "");
    $("#dlgConfirm").showModal();
  }
  function confirmDeleteDef() {
    const defId = pendingDelete; pendingDelete = null;
    $("#dlgConfirm").close();
    const def = defById(defId); if (!def) return;
    pushUndo();
    if (def.custom) state.custom = state.custom.filter(c => c.id !== defId);
    else if (!state.deleted.includes(defId)) state.deleted.push(defId);
    state.items = state.items.filter(i => i.defId !== defId);
    if (state.selected && !state.items.find(i => i.uid === state.selected)) state.selected = null;
    changed(); updateRestoreBtn();
    toast("已刪除「" + def.name + "」");
  }
  function updateRestoreBtn() {
    const b = $("#btnRestore"); if (!b) return;
    b.hidden = !state.deleted.length;
    b.textContent = "↺ 還原已刪除的原有傢俱（" + state.deleted.length + "）";
  }
  // copy: open the add-furniture form pre-filled; nothing is created until the user confirms
  function openCopyForm(defId) {
    const def = defById(defId); if (!def) return;
    formMode = { mode: "copy" }; setFormDimsEnabled(true); $("#formOk").textContent = "加入清單";
    const f = $("#formAdd"); f.reset();
    f.name.value = (def.name + " (複製)").slice(0, 30);
    f.w.value = def.w;
    f.h.value = def.shape === "L" ? 104 : def.d;
    f.cat.value = ["living", "master", "kids", "kitchen"].includes(def.cat) ? def.cat : "living";
    f.color.value = def.color || "#c9b79c";
    $("#addTitle").textContent = "複製傢俱";
    const note = $("#copyNote");
    if (def.shape === "L") { note.hidden = false; note.textContent = "原傢俱係 L 形（主體 207×104 ＋ 伸出 60×44，總佔地 207×148）。複製會變成普通長方形，可以自行修改尺寸。"; }
    else note.hidden = true;
    $("#dlgAdd").showModal();
    setTimeout(() => { f.name.focus(); f.name.select(); }, 50);
  }
  function nudge(dx, dy) {
    const it = selected(); if (!it || it.locked) return;
    pushUndo(); it.x += dx; it.y += dy; changed();
  }
  function viewCenter() {
    const r = svg.getBoundingClientRect();
    return clientToWorld(r.left + r.width / 2, r.top + r.height / 2);
  }
  function placeDef(defId, wx, wy) {
    const def = defById(defId); if (!def) return null;
    const qty = def.qty || 1;
    if (instancesOf(defId).length >= qty && !def.custom) { toast(def.name + " 已全部擺放（" + qty + " 件）"); return null; }
    if (def.custom && instancesOf(defId).length >= 1) { const ex = instancesOf(defId)[0]; state.selected = ex.uid; changed(); return ex; }
    if (wx == null) { const c = viewCenter(); wx = c.x; wy = c.y; }
    pushUndo();
    const it = { uid: "p" + (uidSeq++) + "_" + Date.now().toString(36), defId, x: wx - def.w / 2, y: wy - def.d / 2, rot: 0, flip: false, locked: false };
    snapItem(it);
    state.items.push(it); state.selected = it.uid; changed();
    return it;
  }
  function snapItem(it) {
    if (!state.snap) return;
    const bb = itemAABB(it);
    const sx = Math.round(bb.x / state.snap) * state.snap, sy = Math.round(bb.y / state.snap) * state.snap;
    it.x += sx - bb.x; it.y += sy - bb.y;
  }

  // ---------------- pointer interactions ----------------
  let drag = null;
  let spaceDown = false;
  const pointers = new Map();
  let pinch = null;

  svg.addEventListener("pointerdown", e => {
    svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      drag = null; return;
    }
    const w = clientToWorld(e.clientX, e.clientY);
    if (state.show.ruler && e.button === 0) {
      state.ruler = { x1: w.x, y1: w.y, x2: w.x, y2: w.y };
      drag = { type: "ruler" }; renderRuler(); return;
    }
    const handle = e.target.closest(".rot-handle");
    if (handle) { e.stopPropagation(); rotateSel(); return; }
    const del = e.target.closest(".del-handle");
    if (del) { e.stopPropagation(); removeSel(); return; }
    const fg = e.target.closest(".furn");
    const pan = e.button === 1 || e.button === 2 || spaceDown || !fg;
    if (fg && !pan) {
      const it = state.items.find(i => i.uid === fg.dataset.uid);
      state.selected = it.uid;
      renderFurniture(); renderInspector();
      if (!it.locked) {
        drag = { type: "move", it, sx: w.x, sy: w.y, ox: it.x, oy: it.y, moved: false, before: snapshot() };
      }
      return;
    }
    if (!fg) { state.selected = null; renderFurniture(); renderInspector(); }
    drag = { type: "pan", sx: e.clientX, sy: e.clientY, vx: state.view.x, vy: state.view.y };
    svg.classList.add("panning");
  });
  svg.addEventListener("pointermove", e => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      if (pinch.d > 0) zoomAt(d / pinch.d, cx, cy);
      // pan with pinch centre
      const s = scale();
      state.view.x -= (cx - pinch.cx) / s; state.view.y -= (cy - pinch.cy) / s; applyView();
      pinch = { d, cx, cy }; return;
    }
    if (!drag) return;
    if (drag.type === "pan") {
      const s = scale();
      state.view.x = drag.vx - (e.clientX - drag.sx) / s;
      state.view.y = drag.vy - (e.clientY - drag.sy) / s;
      applyView(); renderFurniture();
    } else if (drag.type === "move") {
      const w = clientToWorld(e.clientX, e.clientY);
      const dx = w.x - drag.sx, dy = w.y - drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 0.3) drag.moved = true;
      drag.it.x = drag.ox + dx; drag.it.y = drag.oy + dy;
      renderFurniture();
    } else if (drag.type === "ruler") {
      const w = clientToWorld(e.clientX, e.clientY);
      state.ruler.x2 = w.x; state.ruler.y2 = w.y; renderRuler();
    }
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!drag) return;
    if (drag.type === "move" && drag.moved) {
      undoStack.push(drag.before); redoStack.length = 0;
      snapItem(drag.it);
    }
    if (drag.type === "move") { renderFurniture(); renderInspector(); persist(); updateUndoBtns(); }
    svg.classList.remove("panning");
    drag = null;
  }
  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
  svg.addEventListener("contextmenu", e => e.preventDefault());
  svg.addEventListener("wheel", e => {
    e.preventDefault();
    zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY);
    renderFurniture();
  }, { passive: false });

  // sidebar: ONLY the dedicated "＋ 放入" button adds furniture.
  // Scrolling / swiping / tapping a card never places anything (native vertical scroll stays intact).
  let libPress = null;
  const lib = $("#lib");
  lib.addEventListener("pointerdown", e => {
    const b = e.target.closest(".add-btn");
    libPress = b ? { btn: b, top: lib.scrollTop, scrolled: false } : null;
  });
  lib.addEventListener("pointercancel", () => { libPress = null; });
  lib.addEventListener("scroll", () => { if (libPress) libPress.scrolled = true; }, { passive: true });
  lib.addEventListener("click", e => {
    const edb = e.target.closest("[data-edit]");
    if (edb) { openEditForm(edb.dataset.edit); return; }
    const cp = e.target.closest("[data-copy]");
    if (cp) { openCopyForm(cp.dataset.copy); return; }
    const dl = e.target.closest("[data-del]");
    if (dl) { askDeleteDef(dl.dataset.del); return; }
    const b = e.target.closest(".add-btn");
    if (!b || b.disabled) { libPress = null; return; }
    const p = libPress; libPress = null;
    if (p && (p.scrolled || lib.scrollTop !== p.top)) return;
    placeDef(b.dataset.add);
    if (window.innerWidth <= 980) $("#left").classList.remove("open");
  });

  // ---------------- keyboard ----------------
  window.addEventListener("keydown", e => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") return;
    if (e.code === "Space") { spaceDown = true; return; }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if (mod && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) { e.preventDefault(); redo(); return; }
    const k = e.key;
    if (k === "r" || k === "R") rotateSel();
    else if (k === "f" || k === "F") flipSel();
    else if (k === "Delete" || k === "Backspace") { e.preventDefault(); removeSel(); }
    else if (k === "Escape") { state.selected = null; if (state.ruler && !state.show.ruler) state.ruler = null; renderFurniture(); renderInspector(); }
    else if (k.startsWith("Arrow")) {
      e.preventDefault();
      const step = e.shiftKey ? 5 : 1;
      if (k === "ArrowLeft") nudge(-step, 0);
      if (k === "ArrowRight") nudge(step, 0);
      if (k === "ArrowUp") nudge(0, -step);
      if (k === "ArrowDown") nudge(0, step);
    }
  });
  window.addEventListener("keyup", e => { if (e.code === "Space") spaceDown = false; });

  // ---------------- PNG export ----------------
  function exportPNG() {
    const clone = svg.cloneNode(true);
    // drop selection overlay handles for a clean export
    const ov = clone.querySelector("#overlay"); if (ov) ov.innerHTML = "";
    const b = FP.bounds;
    const pad = 20;
    const x0 = b.x0 - pad, y0 = b.y0 - 60, w = b.x1 - b.x0 + pad * 2, h = b.y1 - b.y0 + 60 + pad + 30;
    clone.setAttribute("viewBox", [x0, y0, w, h].join(" "));
    const pxPerCm = 3;
    clone.setAttribute("width", Math.round(w * pxPerCm)); clone.setAttribute("height", Math.round(h * pxPerCm));
    clone.setAttribute("xmlns", SVGNS);
    const bg = el("rect", { x: x0, y: y0, width: w, height: h, fill: "#ffffff" });
    clone.insertBefore(bg, clone.firstChild.nextSibling ? clone.children[1] : null);
    const title = el("text", { x: x0 + 20, y: y0 + 38, "font-size": 26, "font-weight": 700, fill: "#222", "font-family": "PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif" }, clone);
    const slotName = state.curSlot >= 0 && state.slots[state.curSlot] ? "（" + state.slots[state.curSlot].name + "）" : "";
    title.textContent = "員和2號 14F 傢俱擺位" + slotName;
    const sub = el("text", { x: x0 + w - 20, y: y0 + 38, "font-size": 14, fill: "#666", "text-anchor": "end" }, clone);
    sub.textContent = "單位：cm · " + new Date().toLocaleString("zh-TW", { hour12: false });
    clone.querySelectorAll("text").forEach(t => { if (!t.getAttribute("font-family")) t.setAttribute("font-family", "PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif"); });
    const str = new XMLSerializer().serializeToString(clone);
    const url = URL.createObjectURL(new Blob([str], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = Math.round(w * pxPerCm); c.height = Math.round(h * pxPerCm);
      const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(blob => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "員和2號14F-傢俱擺位" + slotName + "-" + new Date().toISOString().slice(0, 10) + ".png";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        window.__lastPNG = { w: c.width, h: c.height, size: blob.size };
        toast("已匯出 PNG（" + c.width + "×" + c.height + "）");
      }, "image/png");
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast("匯出失敗"); };
    img.src = url;
  }

  // ---------------- JSON export / import ----------------
  function exportJSON() {
    const data = { app: "Chans-home-planner", version: 1, exportedAt: new Date().toISOString(), current: JSON.parse(snapshot()), slots: state.slots };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "員和2號-傢俱擺位備份-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    toast("已匯出 JSON 備份");
  }
  function importJSON(file) {
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const o = JSON.parse(rd.result);
        if (!o || (!o.current && !Array.isArray(o.slots))) throw new Error("格式不啱");
        if (!confirm("匯入會取代目前擺位同 5 個方案紀錄，繼續？")) return;
        pushUndo();
        if (o.current) { state.items = o.current.items || []; state.custom = o.current.custom || []; state.deleted = Array.isArray(o.current.deleted) ? o.current.deleted : []; state.overrides = o.current.overrides || {}; }
      applyOverrides();

        if (Array.isArray(o.slots)) state.slots = [0, 1, 2, 3, 4].map(i => o.slots[i] || null);
        state.selected = null; state.curSlot = -1; changed(); renderSlots(); toast("已匯入備份");
      } catch (err) { alert("匯入失敗：" + err.message); }
    };
    rd.readAsText(file);
  }

  // ---------------- edit furniture ----------------
  let formMode = { mode: "add" };
  function setFormDimsEnabled(on) {
    const f = $("#formAdd"); f.w.disabled = !on; f.h.disabled = !on;
  }
  function openEditForm(defId) {
    const def = defById(defId); if (!def) return;
    const f = $("#formAdd"); f.reset();
    formMode = { mode: "edit", id: defId };
    f.name.value = def.name;
    f.w.value = def.w;
    f.h.value = def.d;
    f.cat.value = ["living", "master", "kids", "kitchen"].includes(def.cat) ? def.cat : "living";
    f.color.value = def.color || "#c9b79c";
    $("#addTitle").textContent = "編輯傢俱";
    $("#formOk").textContent = "儲存變更";
    const note = $("#copyNote");
    if (def.shape === "L") {
      setFormDimsEnabled(false);
      note.hidden = false; note.textContent = "L 形組合床的尺寸固定（主體 207×104 ＋ 伸出 60×44），只可以修改名稱、分類同顏色。";
    } else { setFormDimsEnabled(true); note.hidden = true; }
    $("#dlgAdd").showModal();
    setTimeout(() => { f.name.focus(); f.name.select(); }, 50);
  }
  function saveEdit(defId, f, name, w, d) {
    const def = defById(defId); if (!def) return;
    pushUndo();
    const color = f.color.value || def.color || "#c9b79c";
    if (def.custom) {
      Object.assign(def, { name, cat: f.cat.value, color });
      if (w > 0) def.w = w; if (d > 0) def.d = d;
    } else {
      const o = Object.assign({}, state.overrides[defId], { name, cat: f.cat.value, color });
      if (def.shape !== "L") { if (w > 0) o.w = w; if (d > 0) o.d = d; }
      state.overrides[defId] = o;
      applyOverrides();
    }
    formMode = { mode: "add" };
    changed(); toast("已儲存「" + name + "」");
  }

  // ---------------- wiring ----------------
  function syncToggles() {
    ["doors", "dims", "ruler"].forEach(k => {
      const b = document.querySelector('.toggle[data-key="' + k + '"]');
      b.classList.toggle("on", !!state.show[k]);
    });
    gDoors.style.display = state.show.doors ? "" : "none";
    gOutlets.style.display = "";
    gDims.style.display = state.show.dims ? "" : "none";
    svg.classList.toggle("ruler", state.show.ruler);
  }
  function init() {
    loadPersisted();
    buildStatic();
    syncToggles();
    resizeView(); fitView();
    window.addEventListener("resize", () => { resizeView(); renderFurniture(); });

    document.querySelectorAll(".toggle").forEach(b => b.onclick = () => {
      const k = b.dataset.key; state.show[k] = !state.show[k];
      if (k === "ruler" && !state.show.ruler) state.ruler = null;
      syncToggles(); renderFurniture(); renderInspector(); persist();
    });
    $("#btnUndo").onclick = undo; $("#btnRedo").onclick = redo;
    $("#btnPng").onclick = exportPNG;
    $("#btnSlots").onclick = openSlots;
    $("#zoomIn").onclick = () => { const r = svg.getBoundingClientRect(); zoomAt(1.25, r.left + r.width / 2, r.top + r.height / 2); renderFurniture(); };
    $("#zoomOut").onclick = () => { const r = svg.getBoundingClientRect(); zoomAt(0.8, r.left + r.width / 2, r.top + r.height / 2); renderFurniture(); };
    $("#zoomFit").onclick = () => { fitView(); renderFurniture(); };
    $("#search").oninput = e => { state.search = e.target.value; renderLib(); };
    $("#pills").onclick = e => {
      const p = e.target.closest(".pill"); if (!p) return;
      state.cat = p.dataset.cat; document.querySelectorAll(".pill").forEach(x => x.classList.toggle("active", x === p)); renderLib();
    };
    $("#btnAdd").onclick = () => { formMode = { mode: "add" }; $("#formAdd").reset(); setFormDimsEnabled(true); $("#formOk").textContent = "加入清單"; $("#addTitle").textContent = "新增傢俱"; $("#copyNote").hidden = true; $("#dlgAdd").showModal(); };
    $("#confirmCancel").onclick = () => { pendingDelete = null; $("#dlgConfirm").close(); };
    $("#confirmOk").onclick = () => confirmDeleteDef();
    $("#btnRestore").onclick = () => { if (!state.deleted.length) return; pushUndo(); state.deleted = []; changed(); updateRestoreBtn(); toast("已還原原有傢俱"); };
    $("#formAdd").addEventListener("submit", e => {
      const f = e.target;
      if (e.submitter && e.submitter.value === "cancel") return;
      const name = f.name.value.trim(); const w = parseFloat(f.w.value), d = parseFloat(f.h.value);
      if (!name || !(w > 0) || !(d > 0)) return;
      if (formMode.mode === "edit") { saveEdit(formMode.id, f, name, w, d); return; }
      pushUndo();
      state.custom.push({ id: "custom_" + Date.now().toString(36), custom: true, cat: f.cat.value, name, w, d, color: f.color.value || "#c9b79c" });
      changed(); toast("已加入「" + name + "」");
    });
    $("#btnExport").onclick = exportJSON;
    $("#btnImport").onclick = () => $("#importFile").click();
    $("#importFile").onchange = e => { if (e.target.files[0]) importJSON(e.target.files[0]); e.target.value = ""; };
    document.querySelectorAll("[data-close-dlg]").forEach(b => b.onclick = () => b.closest("dialog").close());
    $("#btnLeft").onclick = () => { $("#left").classList.toggle("open"); $("#right").classList.remove("open"); };
    $("#btnRight").onclick = () => { $("#right").classList.toggle("open"); $("#left").classList.remove("open"); };
    document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => $("#" + b.dataset.close).classList.remove("open"));

    renderLib(); renderFurniture(); renderInspector(); renderSlots(); updateUndoBtns(); updateRestoreBtn();
  }

  // expose for testing
  window.Planner = { state, CATALOG, worldRects, worldPoly, computeOverlaps, localPoly, placeDef, FP, exportPNG, itemAABB };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
