// Deck Gym — motore delle animazioni a figura (SVG, 60 fps, interpolazione con easing)
(function (DG) {
  const L = { sh: 30, th: 32, to: 40, ua: 24, fa: 22, neck: 6, head: 9, ft: 11 };
  const rad = (a) => a * Math.PI / 180;
  const v = (a, l) => [l * Math.sin(rad(a)), -l * Math.cos(rad(a))];
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const INK = '#2B2E35', BACK = '#B4B7BE', EQ = '#9C978C', EQL = '#D8D4CB';
  const f = (n) => n.toFixed(1);
  const line = (p, q, c, w, op) => `<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${op ? ` opacity="${op}"` : ''}/>`;
  const circ = (p, r, fill, extra) => `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="${fill}" ${extra || ''}/>`;

  function side(p) {
    let H, K, A;
    if (p.an === 'a') { A = p.at; K = sub(A, v(p.sh, L.sh)); H = sub(K, v(p.th, L.th)); }
    else { H = p.at; K = add(H, v(p.th, L.th)); A = add(K, v(p.sh, L.sh)); }
    const S = add(H, v(p.to, p.tl || L.to));
    const Hd = add(S, v(p.to, L.neck + L.head));
    const E = add(S, v(p.ua, L.ua)), W = add(E, v(p.fa, L.fa)), T = add(A, v(p.ft, L.ft));
    const o = { H, K, A, S, Hd, E, W, T };
    if (p.th2 != null) { o.K2 = add(H, v(p.th2, L.th)); o.A2 = add(o.K2, v(p.sh2, L.sh)); o.T2 = add(o.A2, v(90, L.ft)); }
    return o;
  }
  function mix(A, B, t) { const o = {}; for (const k in A) o[k] = Array.isArray(A[k]) ? [lerp(A[k][0], B[k][0], t), lerp(A[k][1], B[k][1], t)] : (typeof A[k] === 'number' ? lerp(A[k], B[k], t) : A[k]); return o; }
  function phase(u) {
    if (u < .12) return 0; if (u < .45) return ease((u - .12) / .33);
    if (u < .55) return 1; return 1 - ease((u - .55) / .45);
  }
  function equip(list, j, pose, t, accent) {
    let s = '';
    for (const e of list) {
      if (e === 'db') s += `<rect x="${f(j.W[0] - 7)}" y="${f(j.W[1] - 3.5)}" width="14" height="7" rx="2.5" fill="${EQ}"/>`;
      else if (e === 'bar') s += circ(j.W, 10, 'none', `stroke="${EQ}" stroke-width="3.5"`) + circ(j.W, 2.5, EQ);
      else if (e === 'bench') s += `<rect x="38" y="104" width="86" height="7" rx="3" fill="${EQL}"/>` + line([50, 111], [50, 140], EQL, 4) + line([112, 111], [112, 140], EQL, 4);
      else if (e === 'ibench') s += line(add(j.H, [-4, 7]), add(j.S, [-7, 7]), EQL, 7) + `<rect x="${f(j.H[0] - 16)}" y="${f(j.H[1] + 6)}" width="32" height="6" rx="3" fill="${EQL}"/>` + line([j.H[0], j.H[1] + 12], [j.H[0], 140], EQL, 4);
      else if (e === 'seat' || e === 'lowseat') s += `<rect x="${f(j.H[0] - 15)}" y="${f(j.H[1] + 5)}" width="32" height="6" rx="3" fill="${EQL}"/>` + line([j.H[0], j.H[1] + 11], [j.H[0], 140], EQL, 4);
      else if (e === 'back') s += line(add(j.H, [-8, 2]), add(j.S, [-9, 2]), EQL, 6);
      else if (e === 'lpseat') s += line(add(j.H, [6, 8]), add(j.S, [-6, 6]), EQL, 7) + line([j.H[0], j.H[1] + 8], [j.H[0] + 10, 140], EQL, 4);
      else if (e === 'sled') { const d = v(pose.th + 90, 16); s += line(add(j.A, d), sub(j.A, d), EQ, 6); }
      else if (e === 'pad') s += circ(add(j.A, v(pose.sh, -5)), 5, EQ);
      else if (e === 'kneepad') s += circ(add(j.K, [-2, -8]), 5, EQ);
      else if (e === 'cableT') { const top = [j.W[0], 2]; s += line(top, j.W, EQ, 1.6) + circ([j.W[0], 4], 4, EQL); }
      else if (e === 'cableF') s += line(j.W, [188, j.W[1]], EQ, 1.6) + circ([188, j.W[1]], 5, EQL) + line([188, j.W[1]], [188, 140], EQL, 3);
      else if (e === 'cableFace') s += line(j.W, [190, 44], EQ, 1.6) + circ([190, 44], 5, EQL) + line([190, 44], [190, 140], EQL, 3);
      else if (e === 'handle') s += `<rect x="${f(j.W[0] - 2)}" y="${f(j.W[1] - 6)}" width="4" height="12" rx="2" fill="${EQ}"/>`;
      else if (e === 'step') s += `<rect x="94" y="137" width="26" height="7" rx="2" fill="${EQL}"/>`;
      else if (e === 'mat') s += `<rect x="30" y="140" width="140" height="4" rx="2" fill="${EQL}"/>`;
      else if (e === 'roman') s += `<rect x="${f(j.H[0] - 10)}" y="${f(j.H[1] + 2)}" width="20" height="8" rx="4" fill="${EQ}"/>` + line([j.H[0], j.H[1] + 10], [j.H[0] - 20, 140], EQL, 4) + circ(add(j.A, [4, 3]), 4, EQ);
      else if (e === 'tread') {
        const off = -((t * 60) % 16);
        s += `<g transform="rotate(-5 100 133)"><rect x="34" y="129" width="136" height="9" rx="4.5" fill="${EQL}"/><line x1="40" y1="133.5" x2="164" y2="133.5" stroke="${EQ}" stroke-width="2" stroke-dasharray="7 9" stroke-dashoffset="${f(off)}"/>${line([164, 129], [150, 58], EQ, 5)}${line([150, 58], [128, 62], EQ, 4)}</g>`;
      }
      else if (e === 'kb') s += circ(add(j.W, [0, 5]), 6, EQ) + `<path d="M${f(j.W[0] - 4)} ${f(j.W[1] + 1)} Q${f(j.W[0])} ${f(j.W[1] - 6)} ${f(j.W[0] + 4)} ${f(j.W[1] + 1)}" fill="none" stroke="${EQ}" stroke-width="2"/>`;
      else if (e === 'pullbar') s += line([60, 28], [140, 28], EQ, 5) + line([62, 28], [62, 140], EQL, 4) + line([138, 28], [138, 140], EQL, 4);
      else if (e === 'cableHi') s += line(j.W, [160, 8], EQ, 1.6) + circ([160, 8], 5, EQL) + line([160, 8], [160, 140], EQL, 3);
      else if (e === 'strap') s += line(j.W, [178, 4], EQ, 2.2) + circ([178, 4], 3, EQ);
      else if (e === 'hipdb') s += `<rect x="${f(j.H[0] - 7)}" y="${f(j.H[1] - 10)}" width="14" height="7" rx="2.5" fill="${EQ}"/>`;
      else if (e === 'cableX') s += line([18, 8], j.WL, EQ, 1.4) + line([182, 8], j.WR, EQ, 1.4) + circ([18, 8], 5, EQL) + circ([182, 8], 5, EQL);
    }
    return s;
  }
  function figureSide(j, hi, accent, twoLegs) {
    const seg = (a, b, k, w) => line(a, b, hi === k ? accent : INK, w);
    let s = '';
    if (j.K2) s += line(j.H, j.K2, BACK, 7) + line(j.K2, j.A2, BACK, 6) + line(j.A2, j.T2, BACK, 5);
    else if (twoLegs) s += line(add(j.H, [-2, 0]), add(j.K, [-3, 0]), BACK, 7) + line(add(j.K, [-3, 0]), add(j.A, [-3, 0]), BACK, 6);
    s += line(add(j.S, [-2, 0]), add(j.E, [-3, 1]), BACK, 5) + line(add(j.E, [-3, 1]), add(j.W, [-3, 1]), BACK, 4.5);
    s += seg(j.H, j.K, 'th', 7.5) + seg(j.K, j.A, 'sh', 6.5) + line(j.A, j.T, INK, 5.5);
    s += seg(j.H, j.S, 'to', 9) + circ(j.Hd, L.head, INK);
    s += seg(j.S, j.E, 'ua', 6) + line(j.E, j.W, hi === 'fa' ? accent : INK, 5.5);
    return s;
  }
  function cycle(pose, t) {
    const T = pose.speed, run = !!pose.run, base = [100, run ? 78 : 80];
    const leg = (ph) => {
      const s = Math.sin(2 * Math.PI * ph), c = Math.cos(2 * Math.PI * ph);
      const th = 180 - (run ? 30 : 21) * s, flex = (run ? 85 : 38) * Math.max(0, c) + (run ? 12 : 4);
      return { th, sh: th + flex, ft: 90 + flex * .25 };
    };
    const ph = (t / T) % 1;
    const bob = (run ? 4 : 1.5) * Math.abs(Math.cos(2 * Math.PI * ph));
    const H = [base[0], base[1] - bob];
    const l1 = leg(ph), l2 = leg(ph + .5);
    const to = run ? 12 : 4;
    const mk = (l) => { const K = add(H, v(l.th, L.th)); const A = add(K, v(l.sh, L.sh)); return { K, A, T: add(A, v(l.ft, L.ft)) }; };
    const a = mk(l1), b = mk(l2);
    const S = add(H, v(to, L.to)), Hd = add(S, v(to, L.neck + L.head));
    const arm = (p) => { const ua = 180 + (run ? 40 : 24) * Math.sin(2 * Math.PI * p); const E = add(S, v(ua, L.ua)); return { E, W: add(E, v(ua - (run ? 95 : 25), L.fa)) }; };
    const ar1 = arm(ph + .5), ar2 = arm(ph);
    return { H, K: a.K, A: a.A, T: a.T, S, Hd, E: ar1.E, W: ar1.W, K2: b.K, A2: b.A, T2: b.T, E2: ar2.E, W2: ar2.W };
  }
  function front(pose, u, accent, t) {
    const k = pose.period ? .5 - .5 * Math.cos(2 * Math.PI * u) : phase(u);
    const a = pose.circle ? (t * 300) % 360 : lerp(pose.A.arm, pose.B.arm, k), el = lerp(pose.A.el || 0, pose.B.el || 0, k), lg = lerp(pose.A.leg || 0, pose.B.leg || 0, k);
    const sL = [86, 50], sR = [114, 50];
    const arm = (sh, dir) => { const e = [sh[0] - dir * 25 * Math.sin(rad(a)), sh[1] + 25 * Math.cos(rad(a))]; const a2 = a - el; const w = [e[0] - dir * 22 * Math.sin(rad(a2)) * (pose.A.el ? .7 : 1), e[1] + 22 * Math.cos(rad(a2))]; return { e, w }; };
    const L1 = arm(sL, 1), R1 = arm(sR, -1);
    const col = pose.hi === 'ua' ? accent : INK;
    let s = '';
    s += line([0, 141], [200, 141], EQL, 2);
    s += `<path d="M86 48 L114 48 L108 94 L92 94 Z" fill="${pose.hi === 'to' ? accent : INK}" stroke="${pose.hi === 'to' ? accent : INK}" stroke-width="6" stroke-linejoin="round"/>`;
    s += circ([100, 28], 9.5, INK) + line([100, 36], [100, 46], INK, 6);
    if (pose.seat) { s += `<rect x="70" y="92" width="60" height="8" rx="4" fill="${EQL}"/>`; const lc = pose.hi === 'th' ? accent : INK; s += line([94, 96], [86 - lg * 1.6, 116], lc, 8) + line([86 - lg * 1.6, 116], [86 - lg * 1.6, 140], INK, 6) + line([106, 96], [114 + lg * 1.6, 116], lc, 8) + line([114 + lg * 1.6, 116], [114 + lg * 1.6, 140], INK, 6); }
    else s += line([94, 94], [92 - lg, 140 - lg * .2], INK, 7) + line([106, 94], [108 + lg, 140 - lg * .2], INK, 7);
    s += line(sL, L1.e, col, 6) + line(L1.e, L1.w, INK, 5.5) + line(sR, R1.e, col, 6) + line(R1.e, R1.w, INK, 5.5);
    if (pose.eq.includes('db')) s += `<rect x="${f(L1.w[0] - 3.5)}" y="${f(L1.w[1] - 7)}" width="7" height="14" rx="2.5" fill="${EQ}"/><rect x="${f(R1.w[0] - 3.5)}" y="${f(R1.w[1] - 7)}" width="7" height="14" rx="2.5" fill="${EQ}"/>`;
    if (pose.eq.includes('cableX')) s = equip(['cableX'], { WL: L1.w, WR: R1.w }, pose, 0, accent) + s;
    return s;
  }
  DG.drawAnim = function (key, t, accent) {
    const pose = DG.POSES[key] || DG.POSES.squat;
    let body = '';
    if (pose.front) { const P = pose.period || 2.6; body = front(pose, (t % P) / P, accent, t); }
    else if (pose.cycle) {
      const j = cycle(pose, t);
      body += equip(pose.eq, j, {}, t, accent);
      body += line(j.H, j.K2, BACK, 7) + line(j.K2, j.A2, BACK, 6) + line(j.A2, j.T2, BACK, 5);
      body += line(j.S, j.E2, BACK, 5) + line(j.E2, j.W2, BACK, 4.5);
      body += line(j.H, j.K, accent, 7.5) + line(j.K, j.A, INK, 6.5) + line(j.A, j.T, INK, 5.5);
      body += line(j.H, j.S, INK, 9) + circ(j.Hd, L.head, INK) + line(j.S, j.E, INK, 6) + line(j.E, j.W, INK, 5.5);
    } else {
      const k = phase((t % 2.8) / 2.8);
      const p = mix(pose.A, pose.B, k);
      const j = side(p);
      const standing = p.an === 'a';
      if (standing) body += line([10, 141], [190, 141], EQL, 2);
      body += equip(pose.eq, j, p, t, accent);
      body += figureSide(j, pose.hi, accent, standing);
    }
    return body;
  };
  // registro delle animazioni visibili, un solo requestAnimationFrame per tutte
  const live = new Set(); let raf = 0; const t0 = performance.now();
  function loop() {
    raf = 0; if (!live.size) return;
    const t = (performance.now() - t0) / 1000;
    for (const el of live) {
      if (!el.isConnected) { live.delete(el); continue; }
      el.innerHTML = DG.drawAnim(el.dataset.anim, t, el.dataset.accent || '#E2412B');
    }
    raf = requestAnimationFrame(loop);
  }
  DG.mountAnims = function (root) {
    root.querySelectorAll('svg[data-anim]').forEach((el) => live.add(el));
    if (!raf) raf = requestAnimationFrame(loop);
  };
})(window.DG);
