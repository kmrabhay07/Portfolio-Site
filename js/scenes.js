/* One small animated drawing per project. Each gets (ctx, w, h, seconds, colors). */
window.projectScenes = (() => {
  const TAU = Math.PI * 2;
  const ease = (x) => x * x * (3 - 2 * x);

  /* OmniSpace: a floor plan whose furniture glides between layouts */
  const layouts = [
    { sofa: [0.1, 0.62, 0.24, 0.12], table: [0.17, 0.46, 0.1, 0.09], bed: [0.66, 0.14, 0.2, 0.26], desk: [0.6, 0.78, 0.22, 0.08], rug: [0.09, 0.4, 0.26, 0.2] },
    { sofa: [0.1, 0.14, 0.1, 0.28], table: [0.26, 0.22, 0.1, 0.12], bed: [0.62, 0.2, 0.26, 0.2], desk: [0.8, 0.62, 0.08, 0.24], rug: [0.22, 0.17, 0.2, 0.22] },
    { sofa: [0.22, 0.76, 0.24, 0.11], table: [0.29, 0.6, 0.1, 0.08], bed: [0.7, 0.12, 0.18, 0.28], desk: [0.6, 0.62, 0.22, 0.08], rug: [0.2, 0.55, 0.28, 0.17] },
  ];
  const studio = (g, w, h, t, c) => {
    const s = Math.min(w, h * 1.45) * 0.68, W = s, H = s / 1.45, X = (w - W) / 2, Y = (h - H) / 2 - h * 0.05;
    const n = Math.floor(t / 3.4), k = ease(Math.min(1, (t % 3.4) / 1.3));
    const a = layouts[n % 3], b = layouts[(n + 1) % 3];
    const box = (name, fill, r = 8) => {
      const q = a[name].map((v, i) => v + (b[name][i] - v) * k);
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(X + q[0] * W, Y + q[1] * H, q[2] * W, q[3] * H, r);
      g.fill();
    };
    g.globalAlpha = 0.28; box("rug", c.sun, 14); g.globalAlpha = 1;
    box("sofa", c.accent, 12); box("table", c.sun, 40); box("bed", c.aqua, 12); box("desk", c.sky, 5);
    g.strokeStyle = c.ink; g.lineWidth = 5; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath();
    g.moveTo(X + W * 0.4, Y + H); g.lineTo(X, Y + H); g.lineTo(X, Y); g.lineTo(X + W, Y); g.lineTo(X + W, Y + H); g.lineTo(X + W * 0.52, Y + H);
    g.moveTo(X + W * 0.52, Y); g.lineTo(X + W * 0.52, Y + H * 0.3);
    g.moveTo(X + W * 0.52, Y + H * 0.5); g.lineTo(X + W * 0.52, Y + H * 0.54); g.lineTo(X + W, Y + H * 0.54);
    g.stroke();
    g.lineWidth = 1.5; g.globalAlpha = 0.5;
    g.beginPath(); g.moveTo(X + W * 0.4, Y + H); g.arc(X + W * 0.4, Y + H, W * 0.12, 0, -Math.PI / 2, true); g.stroke();
    g.beginPath(); g.arc(X + W * 0.52, Y + H * 0.3, H * 0.2, Math.PI / 2, Math.PI); g.stroke();
    g.globalAlpha = 1;
  };

  /* IMEI engine: events stream in, pass one validator, fan out to partitions */
  const stream = (g, w, h, t, c) => {
    const cx = w * 0.5, cy = h * 0.5, lanes = 5, gap = h * 0.17;
    const y = (lane, u) => cy + (lane - 2) * gap * ease(Math.min(1, Math.abs(u - 0.5) * 2.4));
    g.lineWidth = 1.5; g.strokeStyle = c.line;
    for (let l = 0; l < lanes; l++) {
      g.beginPath();
      for (let i = 0; i <= 60; i++) g.lineTo((i / 60) * w, y(l, i / 60));
      g.stroke();
    }
    for (let i = 0; i < 70; i++) {
      const u = (i * 0.618 + t * (0.1 + (i % 5) * 0.012)) % 1;
      const lane = u < 0.5 ? i % lanes : (i * 3 + 1) % lanes;
      const px = u * w, py = y(lane, u) + Math.sin(t * 2 + i) * 3;
      g.fillStyle = u < 0.5 ? c.sky : i % 9 === 0 ? c.accent : c.aqua;
      g.beginPath(); g.ellipse(px, py, 9, 5, 0, 0, TAU); g.fill();
    }
    const r = Math.min(w, h) * 0.13;
    g.fillStyle = c.surface; g.strokeStyle = c.sun; g.lineWidth = 5;
    g.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * TAU, q = r + Math.sin(a * 3 + t * 2.4) * r * 0.07 + Math.sin(a * 5 - t * 1.7) * r * 0.04;
      g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
    }
    g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = c.ink; g.lineCap = g.lineJoin = "round";
    g.beginPath(); g.moveTo(cx - r * 0.36, cy); g.lineTo(cx - r * 0.08, cy + r * 0.28); g.lineTo(cx + r * 0.4, cy - r * 0.28); g.stroke();
  };

  /* Diabetes predictor: a random forest where samples run down to a vote */
  const forest = (g, w, h, t, c) => {
    const trees = 3, depth = 3, m = w * 0.1, tw = (w - m * 2) / trees, top = h * 0.16, lh = h * 0.19;
    const node = (tr, d, i) => [m + tw * tr + (tw * (i + 0.5)) / 2 ** d + Math.sin(t * 0.9 + d + tr * 2) * d * 2.2, top + d * lh];
    for (let tr = 0; tr < trees; tr++) {
      const round = Math.floor(t / 2.6 + tr * 0.33), p = (t / 2.6 + tr * 0.33) % 1;
      const path = [0];
      for (let d = 1; d <= depth; d++) path.push(path[d - 1] * 2 + ((round * 7 + tr * 3 + d * 5) % 3 > 0 ? 1 : 0));
      for (let d = 0; d < depth; d++) for (let i = 0; i < 2 ** d; i++) for (const k of [0, 1]) {
        const [x1, y1] = node(tr, d, i), [x2, y2] = node(tr, d + 1, i * 2 + k);
        const lit = path[d] === i && path[d + 1] === i * 2 + k && p * (depth + 1) > d + 0.5;
        g.strokeStyle = lit ? c.aqua : c.line; g.lineWidth = lit ? 5 : 2;
        g.beginPath(); g.moveTo(x1, y1); g.bezierCurveTo(x1, y1 + lh * 0.55, x2, y2 - lh * 0.55, x2, y2); g.stroke();
      }
      for (let d = 0; d <= depth; d++) for (let i = 0; i < 2 ** d; i++) {
        const [x, y] = node(tr, d, i), lit = path[d] === i && p * (depth + 1) > d;
        g.fillStyle = lit ? (d === depth ? (i % 2 ? c.accent : c.sun) : c.aqua) : c.muted;
        g.globalAlpha = lit ? 1 : 0.45;
        g.beginPath(); g.arc(x, y, (lit ? 1.35 : 1) * (9 - d * 1.5), 0, TAU); g.fill();
        g.globalAlpha = 1;
      }
    }
  };

  /* Jarvis: a voice orb that swells with speech */
  const voice = (g, w, h, t, c) => {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.24;
    const talk = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3) * Math.sin(t * 0.7 + 1));
    [[c.sky, 1.5, 0.3], [c.aqua, 1.25, 0.45], [c.accent, 1, 1]].forEach(([col, k, alpha], j) => {
      g.fillStyle = col; g.globalAlpha = alpha;
      g.beginPath();
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * TAU;
        const q = R * k * (1 + talk * (0.11 * Math.sin(a * 3 + t * (1.6 + j * 0.4)) + 0.07 * Math.sin(a * 5 - t * 2.3 + j) + 0.04 * Math.sin(a * 8 + t * 3)));
        g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
      }
      g.fill();
    });
    g.globalAlpha = 1;
    g.strokeStyle = c.surface; g.lineWidth = Math.max(4, R * 0.08); g.lineCap = "round";
    for (let i = -3; i <= 3; i++) {
      const b = R * (0.1 + 0.5 * talk * Math.abs(Math.sin(t * 4 + i * 1.3)) * (1 - Math.abs(i) / 5));
      g.beginPath(); g.moveTo(cx + i * R * 0.19, cy - b); g.lineTo(cx + i * R * 0.19, cy + b); g.stroke();
    }
  };

  return { studio, stream, forest, voice };
})();
