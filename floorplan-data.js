/* 員和2號 社9（莊園街278號14樓）實測平面圖資料
 * 座標直接取自 /workspace/housing/draw_she9_measured.py（2026-12-21 v3 實測，單位 cm，y 向下）
 */
(function (root) {
  // ---------- unified coordinates (cm, y down) — same as draw_she9_measured.py ----------
  const XL = 419.0;                 // 左外牆：客廳 = 管道 = 主臥
  const XR = XL + 638;              // 右外牆
  const KB = 145.0;                 // 玄關底／客廳頂
  const LB = KB + 411;              // 客廳底
  const KY0 = KB - 145.5;           // 廚房頂：廚房深 145.5 = 廚櫃 56.5 + 走道 89（Vincent 2026-12-22 更正）
  const SHIFT = 66;
  const KY0n = KY0 + SHIFT;
  const KYb = KB + SHIFT;
  const BY0 = KB - 167;             // 陽台頂
  const BL = XR - 200, KL = BL - 306;
  const T0 = LB;
  const HL = XL + 257, HR = XL + 257 + 81;
  const DUCT = 80.0, TL = XL + DUCT, TR = HL;
  const T1B = T0 + 135, T2B = T0 + 270;
  const BB_B = T0 + 285;
  const ML = T0 + 285;
  const MB = ML + 400;
  const STEP = ML + 98;
  const BWL = XR - 287, CWL = XR - 290;
  const MR = XL + 340;
  const px = CWL + 184;
  const wy2 = LB - 30, wy1 = wy2 - 238;
  const cw1 = CWL + 31;
  const bw2 = BB_B - 41, bw1 = bw2 - 154;
  const DH = KB - 51;

  const ping = a => a / 3.3058;
  const f1 = v => (Math.round(v * 10) / 10).toString();

  const fills = [
    { x: 0,  y: 0,   w: KL,      h: KB,        c: "#f7f3ea" }, // 玄關 + 通道
    { x: XL, y: KB,  w: XR - XL, h: LB - KB,   c: "#fdf6e3" }, // 客廳
    { x: XL, y: 0,   w: KL - XL, h: KB,        c: "#fdf6e3" }, // 通道
    { x: KL, y: KY0n, w: BL - KL, h: KYb - KY0n,  c: "#eef4f7" }, // 廚房（預覽：向下移 66）
    { x: BL, y: BY0 + SHIFT, w: XR - BL, h: 167, c: "#eef4f7" }, // 預覽：陽台成個向下移 66，保持 200 × 167 長方形
    { x: XL, y: T0,  w: DUCT,    h: T2B - T0,  c: "#dddddd" }, // 管道
    { x: TL, y: T0,  w: TR - TL, h: 135,       c: "#eef4f7" }, // 廁所1
    { x: TL, y: T1B, w: TR - TL, h: 135,       c: "#eef4f7" }, // 廁所2
    { x: HL, y: T0,  w: HR - HL, h: STEP - T0, c: "#fdf6e3" }, // 走廊
    { x: BWL, y: T0, w: 287,     h: 285,       c: "#f7f3ea" }, // 臥室B
    { x: CWL, y: BB_B, w: 290,   h: MB - BB_B, c: "#f7f3ea" }, // 臥室C
    { x: XL, y: ML,  w: MR - XL, h: 400,       c: "#f7f3ea" }, // 主臥
    { x: HL, y: ML,  w: MR - HL, h: STEP - ML, c: "#f7f3ea" }, // 主臥凸位
  ];

  // walls: polylines exactly as drawn in the script
  const wallLines = [
    [[0,0],[KL,0],[KL,KY0n],[BL,KY0n],[BL,BY0 + SHIFT],[XR,BY0 + SHIFT],[XR,LB],[XL,LB],[XL,KB],[0,KB],[0,0]],
    [[KL,0],[KL,KYb]],
    [[BL,BY0 + SHIFT],[BL,KYb]],
    [[BL,KYb],[XR,KYb]],
    [[KL,KYb],[BL,KYb]],           // 廚房／客廳之間間隔牆，向下移 66（FD5 門洞 13..88 留空）
    [[XL,T0],[XL,MB],[XR,MB],[XR,T0]],
    [[XL,T0],[HL,T0]],
    [[HR,T0],[XR,T0]],
    [[TL,T1B],[TR,T1B]],
    [[XL,T2B],[HL,T2B]],
    [[TL,T0],[TL,T2B]],
    [[TR,T0],[TR,T2B]],
    [[HL,T2B],[HL,STEP]],
    [[HL,STEP],[MR,STEP]],
    [[MR,STEP],[MR,MB]],
    [[BWL,T0],[BWL,MB]],
    [[BWL,BB_B],[XR,BB_B]],
    [[HR,T0],[HR,STEP]],
    [[HR,BB_B],[MR,BB_B]],
  ];

  // openings drawn white over walls (door openings + 通道開口)
  const doors = [
    { hinge: [0, 0],          w: DH, leaf: [0, 1],  swing: [1, 0],  label: "大門 FD1", name: "大門 FD1" }, // 門洞喺玄關左牆靠上，下面留 51；向玄關內（右）開
    { hinge: [KL + 13, KYb],  w: 75, leaf: [1, 0],  swing: [0, -1], label: "FD5",      name: "廚房門 FD5" },
    { hinge: [BL, KB - 83 + SHIFT], w: 81, leaf: [0, 1], swing: [1, 0], label: "D5 81", name: "陽台門 D5" },
    { hinge: [TR, T0 + 8],    w: 67, leaf: [0, 1],  swing: [-1, 0], label: "D4 67",    name: "廁所1門 D4" },
    { hinge: [TR - 6, T2B],   w: 67, leaf: [-1, 0], swing: [0, -1], label: "D4 67",    name: "廁所2門 D4" },
    { hinge: [HL, T2B + 8],   w: 80, leaf: [0, 1],  swing: [-1, 0], label: "D3",       name: "主臥門 D3" },
    { hinge: [BWL, T0 + 6],   w: 77, leaf: [0, 1],  swing: [1, 0],  label: "D3 77",    name: "臥室B門 D3" },
    { hinge: [BWL, BB_B + 6], w: 80, leaf: [0, 1],  swing: [1, 0],  label: "D3",       name: "臥室C門 D3" },
  ];
  const openings = [
    [XL, KB - 50, XL, KB], // 通道開放落客廳
  ];
  doors.forEach(d => {
    openings.push([d.hinge[0], d.hinge[1], d.hinge[0] + d.leaf[0] * d.w, d.hinge[1] + d.leaf[1] * d.w]);
  });
  // 客廳底 → 走廊 81 開口（腳本註：走廊闊81，對正客廳底81開口；底半部線段喺 HL..HR 留空）
  openings.push([HL, LB, HR, LB]);

  const windows = [
    { x1: XR, y1: wy1, x2: XR, y2: wy2, label: "W15", lx: XR + 22, ly: (wy1 + wy2) / 2, rot: -90, note: "窗台離地 35", nx: XR + 48, ny: (wy1 + wy2) / 2 },
    { x1: XL + 58, y1: MB, x2: XL + 58 + 194, y2: MB, label: "W12　194", lx: XL + 58 + 97, ly: MB + 20, rot: 0 },
    { x1: cw1, y1: MB, x2: cw1 + 153, y2: MB, label: "W7　153", lx: cw1 + 76, ly: MB + 20, rot: 0, note: "窗台離地 35", nx: cw1 + 76, ny: MB + 46 },
    { x1: XR, y1: bw1, x2: XR, y2: bw2, label: "W7　154", lx: XR + 22, ly: (bw1 + bw2) / 2, rot: -90, note: "窗台離地 35", nx: XR + 48, ny: (bw1 + bw2) / 2 },
  ];

  // solid built-ins (columns, counter, shaft, duct) — rectangles
  const solids = [
    { x: 295, y: KB - 50, w: 124, h: 50, c: "#555", name: "玄關方柱", label: "方柱", lc: "#fff" },
    { x: KL + 92, y: KY0n, w: BL - KL - 92, h: 56.5, c: "#d9c7a7", name: "廚櫃", label: "廚櫃（木櫃）深 56.5", lc: "#222", lw: 1.2 },
    { x: BL, y: BY0 + SHIFT, w: 14, h: 84, c: "#bbb", name: "陽台凸牆", hatch: true, lw: 1 },
    { x: XR - 104, y: KYb, w: 104, h: 105, c: "#555", name: "客廳右上柱", label: "柱\n104×105", lc: "#fff" },
    { x: px, y: MB - 27, w: 105, h: 27, c: "#bbb", name: "臥室C柱", hatch: true, lw: 1.2 },
    { x: XL, y: T0, w: DUCT, h: T2B - T0, c: "none", name: "管道" },
  ];

  const outlets = [
    [XL, KB + 95, "l"],
    [XR - 104 - 45, KYb, "t"],
    [XL + 257 + 81 + 45, LB, "b"],
    [XR - 30, LB, "b"],
    [BWL + 200, T0, "t"],
    [BWL + 45, BB_B, "b"],
    [CWL, BB_B + 260, "l"],
    [XR, BB_B + 110, "r"],
    [XL, ML + 200, "l"],
    [MR, MB - 60, "r"],
  ];

  const tc = (TL + TR) / 2;
  const c_area = (290 * 400 - 105 * 27) / 1e4;
  const labels = [
    { x: 150, y: 80, t: "玄關\n深 145\n約 " + f1(XL * KB / 1e4) + "㎡", s: 15, b: true },
    { x: KL + (BL - KL) / 2 + 10, y: KY0n + 56.5 + 22, t: "廚房\n306 × 145.5\n約 " + f1((BL - KL) * 145.5 / 1e4) + "㎡", s: 14, b: true },
    { x: KL + (BL - KL) / 2 + 10, y: KYb - 22, t: "廚房門 200×75", s: 11, c: "#c0392b" },
    { x: BL + (XR - BL) / 2 + 26, y: BY0 + SHIFT + 50, t: "陽台\n200 × 167\n約 " + f1(200 * 167 / 1e4) + "㎡", s: 14, b: true },
    { x: XL + (XR - XL) / 2, y: KB + 250, t: "客廳 + 餐廳\n闊 638（257＋81＋300）× 深 345\n約 " + f1(638 * 345 / 1e4) + "㎡（" + f1(ping(638 * 345 / 1e4)) + "坪）", s: 18, b: true },
    { x: XL + DUCT / 2, y: (T0 + T2B) / 2, t: "管\n道", s: 13 },
    { x: tc + 10, y: T0 + 55, t: "廁所 1\n248 × 135\n約 " + f1(248 * 135 / 1e4) + "㎡", s: 13, b: true },
    { x: TL + 54, y: T1B + 56, t: "廁所 2\n245 × 135\n約 " + f1(245 * 135 / 1e4) + "㎡\n（主臥套房）", s: 12, b: true },
    { x: (HL + HR) / 2, y: T0 + 150, t: "走\n廊\n長\n396", s: 12 },
    { x: BWL + 150, y: T0 + 160, t: "臥室 B\n287 × 285\n約 " + f1(287 * 285 / 1e4) + "㎡（" + f1(ping(287 * 285 / 1e4)) + "坪）", s: 16, b: true },
    { x: XL + 150, y: ML + 230, t: "主臥室\n闊 340 × 深 400\n約 " + f1(340 * 400 / 1e4) + "㎡（" + f1(ping(340 * 400 / 1e4)) + "坪）", s: 16, b: true },
    { x: CWL + 150, y: BB_B + 190, t: "臥室 C\n290 × 400\n約 " + f1(c_area) + "㎡（" + f1(ping(c_area)) + "坪）", s: 16, b: true },
  ];

  // dimension annotations (顯示尺寸)
  const kx = (KL + 92 + BL) / 2 - 20;
  const dims = [
    { t: "h", a: 0, b: KL, p: KY0n - 40, l: "528" },
    { t: "v", a: KB - 51, b: KB, p: -22, l: "51" },
    { t: "v", a: 0, b: KB, p: 150, l: "145" },
    { t: "h", a: 0, b: 295, p: KB + 24, l: "295" },
    { t: "h", a: 295, b: XL, p: KB - 58, l: "124" },
    { t: "v", a: 0, b: KB - 50, p: 262, l: "94" },
    { t: "h", a: XL, b: KL, p: KB - 22, l: "104" },
    { t: "v", a: KY0n, b: KYb, p: KL - 22, l: "145.5" },
    { t: "h", a: KL, b: KL + 92, p: KY0n - 20, l: "92" },
    { t: "v", a: KY0n + 56.5, b: KYb, p: kx, l: "89" },
    { t: "h", a: KL + 13 + 75, b: BL, p: KYb + 22, l: "218" },
    { t: "h", a: KL + 13 + 75, b: XR - 104, p: KYb + 128, l: "325（FD5 右門框至柱左邊）" },
    { t: "v", a: KB, b: LB, p: XL - 30, l: "411" },
    { t: "h", a: XL, b: XL + 257, p: LB - 40, l: "257" },
    { t: "h", a: XL + 257, b: XL + 338, p: LB - 40, l: "81" },
    { t: "h", a: XL + 338, b: XR, p: LB - 40, l: "300" },
    { t: "v", a: wy1, b: wy2, p: XR + 80, l: "238" },
    { t: "v", a: T0, b: T0 + 396, p: TR - 16, l: "396" },
    { t: "v", a: T0 + 83, b: BB_B, p: BWL - 16, l: "215" },
    { t: "v", a: T0 + 83, b: BB_B, p: BWL + 24, l: "201" },
    { t: "h", a: BWL, b: XR, p: T0 + 105, l: "287" },
    { t: "v", a: T0, b: BB_B, p: XR + 90, l: "285" },
    { t: "v", a: ML, b: MB, p: XL - 30, l: "400" },
    { t: "h", a: XL + 58, b: XL + 252, p: MB + 78, l: "194" },
    { t: "h", a: CWL, b: XR, p: BB_B + 24, l: "290" },
    { t: "v", a: BB_B, b: MB, p: XR + 90, l: "400" },
    { t: "v", a: BB_B, b: MB - 27, p: XR - 40, l: "373" },
    { t: "h", a: CWL, b: px, p: MB - 70, l: "184" },
    { t: "h", a: px, b: XR, p: MB - 70, l: "105" },
    { t: "h", a: cw1, b: cw1 + 153, p: MB + 78, l: "153" },
    { t: "v", a: ML, b: STEP, p: HL + 30, l: "98" },
    { t: "h", a: HL, b: MR, p: STEP + 24, l: "93" },
  ];

  // ---- wall segments for overlap detection: wallLines minus openings ----
  function subSeg(a, b, cuts) {
    // a,b axis aligned
    const horiz = a[1] === b[1];
    const i = horiz ? 0 : 1;
    let lo = Math.min(a[i], b[i]), hi = Math.max(a[i], b[i]);
    let parts = [[lo, hi]];
    cuts.forEach(([c0, c1]) => {
      const np = [];
      parts.forEach(([p0, p1]) => {
        if (c1 <= p0 || c0 >= p1) { np.push([p0, p1]); return; }
        if (c0 > p0) np.push([p0, c0]);
        if (c1 < p1) np.push([c1, p1]);
      });
      parts = np;
    });
    return parts.map(([p0, p1]) => horiz ? [[p0, a[1]], [p1, a[1]]] : [[a[0], p0], [a[0], p1]]);
  }
  const wallSegs = [];
  wallLines.forEach(pl => {
    for (let k = 0; k < pl.length - 1; k++) {
      const a = pl[k], b = pl[k + 1];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      const horiz = a[1] === b[1];
      const cuts = [];
      openings.forEach(o => {
        const oh = o[1] === o[3];
        if (horiz && oh && o[1] === a[1]) cuts.push([Math.min(o[0], o[2]), Math.max(o[0], o[2])]);
        if (!horiz && !oh && o[0] === a[0]) cuts.push([Math.min(o[1], o[3]), Math.max(o[1], o[3])]);
      });
      subSeg(a, b, cuts).forEach(s => wallSegs.push(s));
    }
  });

  // door swing sectors (quarter circles) as polygons
  const doorSwings = doors.map(d => {
    const [hx, hy] = d.hinge;
    const a0 = Math.atan2(d.leaf[1], d.leaf[0]);
    let a1 = Math.atan2(d.swing[1], d.swing[0]);
    let dd = (a1 - a0 + Math.PI) % (2 * Math.PI) - Math.PI;
    const pts = [[hx, hy]];
    for (let k = 0; k <= 24; k++) {
      const t = a0 + dd * k / 24;
      pts.push([hx + d.w * Math.cos(t), hy + d.w * Math.sin(t)]);
    }
    return { name: d.name, pts, hinge: [hx, hy], w: d.w, a0, dd,
      open: [hx + d.swing[0] * d.w, hy + d.swing[1] * d.w],
      closed: [hx + d.leaf[0] * d.w, hy + d.leaf[1] * d.w],
      label: d.label,
      lx: hx + (d.leaf[0] + d.swing[0]) * d.w * 0.40, ly: hy + (d.leaf[1] + d.swing[1]) * d.w * 0.40 };
  });

  root.FLOORPLAN = {
    C: { XL, XR, KB, LB, KY0, BY0, BL, KL, T0, HL, HR, TL, TR, T1B, T2B, BB_B, ML, MB, STEP, BWL, CWL, MR },
    bounds: { x0: -70, y0: -70, x1: XR + 110, y1: MB + 110 },
    fills, wallLines, openings, doors, doorSwings, windows, solids, outlets, labels, dims, wallSegs,
  };
})(typeof window !== "undefined" ? window : globalThis);
