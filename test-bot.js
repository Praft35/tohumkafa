// Geliştirme botu: http://localhost:5178/?test sayfasında await import('/test-bot.js')
window.__hold = true; window.errs = []; addEventListener('error', (e) => errs.push(e.message + ' @' + e.lineno)); addEventListener('unhandledrejection', (e) => errs.push('' + e.reason));
window.botLog = [];
const seen = (x) => { const s = botLog; if (JSON.stringify(s[s.length - 1]) !== JSON.stringify(x)) s.push(x); };
// acc: isabet, lag: hedef değiştirince tepki süresi (sn), turn: dönüş hızı, smart: saksıyı kollar
window.bot = (secs, { acc = 1, god = false, turn = 0.16, lag = 0, smart = true, dodge = 0.6, stop = () => false, pick = null } = {}) => {
  const g = __g, G = g.G, p = g.p, W = g.world, n0 = performance.now(), V = p.dir.constructor; G.noWalk = true; let maxMs = 0, cur = null, react = 0, hold = 0, dmg = 0, i = 0, sum = 0;
  for (; i < secs * 60; i++) {
    if (performance.now() - n0 > (window.lim || 14000)) break;
    if (G.mode === 'card') { for (let k = 0; k < 30; k++) g.tick(1 / 60); const n = document.querySelectorAll('.card').length; if (document.getElementById('pazar')?.hidden === false) { const n0 = g.G.akce | 0, al = []; for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) { const x = g.stall[k], a = g.G.akce; g.buy(k); if (g.G.akce < a) al.push(x.name); } botLog.push(['pazar', n0, al.join()]); (window.PZ ||= []).push([n0, al.length]); g.leaveShop(); continue; } seen(['kart', document.getElementById('ptitle').textContent.slice(0, 14)]); g.choose(pick ? pick(n) : i % n); }
    if (G.mode === 'win') { botLog.push(['WIN', G.t | 0]); document.getElementById('go').click(); continue; }
    if (G.mode !== 'play' && G.mode !== 'dying') break; if (god) G.hp = Math.max(G.hp, 3);
    const wp = g.eff(G.slots[G.w]); let b = null, m = 28, close = 99; for (const e of g.en.list) { if (['dead', 'launched', 'rise'].includes(e.st) || !e.head || g.en.blocks(e, e.hw.clone().sub(g.cam.position).normalize())) continue; let d = e.hw.distanceTo(g.cam.position); close = Math.min(close, d); if (e.boss) d *= 0.6; if (d < m) { m = d; b = e; } }
    if (b !== cur) { cur = b; react = lag; hold = 0; } react -= 1 / 60; g.mouse = false;
    if (b) {
      const to = b.hw.clone().sub(g.cam.position).normalize(), s = to.dot(p.dir); p.pitch += (Math.asin(s) - p.pitch) * turn * 1.2; const f = to.addScaledVector(p.dir, -s).normalize(); p.fwd.lerp(f, turn).addScaledVector(p.dir, -p.fwd.dot(p.dir)).normalize();
      const on = p.fwd.dot(f) > 0.9995 - (1 - acc) * 0.02, goodDrop = !smart || wp.flame || W.aimOk || m < 6 || G.king || !W.open().length || hold > 1.1; if (on) hold += 1 / 60; g.mouse = react <= 0 && on && goodDrop && (!wp.melee || m < wp.reach + 0.3) && (!wp.hose || m < 15) && (!wp.flame || m < wp.range) && (wp.hose || wp.flame || i % 4 < 2) && (acc >= 1 || Math.random() < 0.5 + acc * 0.5);
    }
    g.mouse2 = !!(wp.melee && b && m > 5 && m < 13 && p.fwd.dot(b.dir.clone().addScaledVector(p.dir, -b.dir.dot(p.dir)).normalize()) > 0.97);
    // En yakın boş saksıya sokul, kalabalıktan geri çekil
    const goal = W.open().length ? W.nearestPlot(p.dir).dir : null, toG = goal && goal.clone().addScaledVector(p.dir, -goal.dot(p.dir)).normalize(), dg = goal ? W.dist(goal) : 0, r = new V().crossVectors(p.fwd, p.dir);
    g.keys.KeyW = g.keys.KeyS = g.keys.KeyA = g.keys.KeyD = false;
    if (wp.melee && b && m < 14) { g.keys.KeyW = m > 2.6; g.keys.KeyS = m < 1.7; g.keys[(i % 120) < 60 ? 'KeyA' : 'KeyD'] = m < 6; } else if (wp.flame && b && close > 3.5 && !(toG && dg > 5)) { g.keys.KeyW = m > 6.5; g.keys[(i % 120) < 60 ? 'KeyA' : 'KeyD'] = m < 8; } else if (close < (wp.flame ? 3.5 : 6)) { g.keys.KeyS = true; g.keys[(i % 180) < 90 ? 'KeyA' : 'KeyD'] = true; } else if (toG && dg > (wp.flame ? 5 : 9)) { const x = toG.dot(r), y = toG.dot(p.fwd); g.keys.KeyW = y > 0.3; g.keys.KeyS = y < -0.3; g.keys.KeyD = x > 0.3; g.keys.KeyA = x < -0.3; } else g.keys[(i % 240) < 120 ? 'KeyA' : 'KeyD'] = true;
    if (g.planet.colliders.some((c) => p.dir.dot(c.dir) > Math.cos((c.r + 1) / g.planet.R))) { g.keys.KeyA = true; g.keys.KeyD = false; }
    if (i % 6 === 0 && Math.random() < dodge && (g.en.orbs.some((o) => o.pos.distanceTo(G.center) < 4) || g.en.list.some((e) => e.st === 'wind' && e.bw.distanceTo(G.center) < 3) || g.en.waves.some((w) => Math.abs(W.dist(w.dir) - w.arc) < 2.2 && (p.jumpBuf = 0.13)))) { g.dash(); if (Math.random() < 0.3) p.jumpBuf = 0.13; }
    if (G.ready && !G.nova && !window.noNova) g.nova();
    const s0 = G.stage, h0 = G.hp + G.armor, k0 = !!G.king, t0 = performance.now(); g.tick(1 / 60); const el = performance.now() - t0; sum += el; maxMs = Math.max(maxMs, el); if (G.hp + G.armor < h0) dmg++;
    if (k0 !== !!G.king) botLog.push([G.king ? 'patron ' + G.king.type : 'patron bitti', G.t | 0]);
    if (G.stage !== s0) botLog.push(['stage', G.stage, G.t | 0, 'hs' + G.hs, 'lv' + G.lvl, 'R' + g.planet.R]); if (stop()) break;
  }
  g.mouse = false; g.render();
  return { ms: (performance.now() - n0) | 0, avgMs: +(sum / Math.max(1, i)).toFixed(2), maxMs: +maxMs.toFixed(1), mode: G.mode, t: G.t | 0, stageT: G.stageT | 0, stage: G.stage, biome: G.biome.id, hp: `${G.hp}/${G.maxHp}+${G.armor}`, dmg, kills: G.kills, hs: G.hs, lvl: G.lvl, plots: W.plots.map((q) => q.done || q.seeds.length).join(), n: g.en.list.length, king: G.king && [G.king.type, G.king.hat, G.king.headHp], slots: G.slots, run: G.run, taken: G.taken, log: botLog.slice(-26), errs };
};
