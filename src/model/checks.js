// Automatische Prüfungen: Passt alles? Reichen Laufwege und Abstände?
import { NORM, RULES, recommendedWorktopHeight } from '../data/standards.js';
import { fmtLen } from './format.js';

const EPS = 0.001;

function grade(value, rule) {
  if (value + EPS < rule.min) return 'bad';
  if (rule.ideal != null && value + EPS < rule.ideal) return 'warn';
  return 'ok';
}

// --- kleine 2D-Geometrie für Abstände zwischen Grundriss-Vielecken ---
function segClosest(p, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2));
  return [a[0] + dx * t, a[1] + dz * t];
}
function inPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
/** kürzester Abstand zweier Vielecke {d, p (auf A), q (auf B)} */
function polyDist(A, B) {
  for (const p of A) if (inPoly(p, B)) return { d: 0, p, q: p };
  for (const q of B) if (inPoly(q, A)) return { d: 0, p: q, q };
  let best = { d: Infinity, p: A[0], q: B[0] };
  const test = (P1, P2, swap) => {
    for (const p of P1) {
      for (let i = 0; i < P2.length; i++) {
        const c = segClosest(p, P2[i], P2[(i + 1) % P2.length]);
        const d = Math.hypot(p[0] - c[0], p[1] - c[1]);
        if (d < best.d) best = swap ? { d, p: c, q: p } : { d, p, q: c };
      }
    }
  };
  test(A, B, false);
  test(B, A, true);
  return best;
}

export function computeChecks(L, opts = {}) {
  const { R, P } = L;
  const items = [];
  const zones = [];
  const add = (c) => items.push(c);
  const run = (id) => L.runs.find((r) => r.id === id);
  const back = run('back');
  const left = run('left');
  const pen = run('pen');
  const fridge = L.items.find((i) => i.type === 'fridge');
  const yTop = P.worktopHeight + 0.015;

  // ---------------- Messungen ----------------
  for (const is of R.issues) {
    add({ group: 'Messungen', status: is.severity === 'bad' ? 'bad' : is.severity, title: is.title, detail: is.text, focus: is.focus });
  }

  // ---------------- Passt es? ----------------
  const over = [...L.runs, ...L.uppers].filter((r) => r.overflow > 0.0005);
  if (over.length) {
    for (const r of over) {
      add({
        group: 'Passt es?', status: 'bad',
        title: `${r.label}: ${fmtLen(r.overflow)} zu lang`,
        detail: 'Die geplanten Schränke passen nicht in den verfügbaren Platz. Module schmaler machen oder Raummaße prüfen.',
        focus: r.id,
      });
    }
  } else {
    add({
      group: 'Passt es?', status: 'ok',
      title: 'Alle Schrankzeilen passen in den Raum',
      detail: L.runs.map((r) => `${r.label}: ${fmtLen(r.modules.reduce((s, m) => s + m.w, 0))}`).join(' · '),
    });
  }

  // ---------------- Laufwege & Abstände ----------------
  if (back && pen) {
    const z0 = back.depth;
    const x = Math.min(R.W - 0.2, (NORM.baseDepth + pen.length) / 2 + 0.1);
    // Küchenkante der Halbinsel an dieser Stelle (auch bei schräger Halbinsel)
    const aK = (x - pen.origin[0] - pen.n[0] * pen.depth) / pen.u[0];
    const z1 = pen.point(aK, pen.depth)[1];
    const v = z1 - z0;
    add({
      group: 'Laufwege', status: grade(v, RULES.walkway), value: v,
      title: `Fensterzeile ↔ Halbinsel: ${fmtLen(v)}`,
      detail: `Empfohlen mind. ${fmtLen(RULES.walkway.min)}, ideal ${fmtLen(RULES.walkway.ideal)} (zwei Personen, offene Spülmaschine).`,
      dim: { a: [x, yTop, z0], b: [x, yTop, z1] },
    });
  }
  if (left && fridge) {
    const zc = (fridge.z0 + fridge.z1) / 2;
    const leftMod = left.modules.find((m) => {
      const a = left.origin[1] + m.s0;
      const b = left.origin[1] + m.s1;
      return zc >= a && zc <= b;
    });
    const x0 = left.depth;
    const v = fridge.x0 - x0;
    const isTall = leftMod?.type === 'tall';
    add({
      group: 'Laufwege', status: grade(v, RULES.walkway), value: v,
      title: `${isTall ? 'Backofen-Hochschrank' : 'Linke Zeile'} ↔ Kühlschrank: ${fmtLen(v)}`,
      detail: `Gemessen an der Kühlschrankfront. Hängt von der Tiefe der Aussparung ab (angenommen ${fmtLen(R.right.niche.depth)}).`,
      dim: { a: [x0, isTall ? 1.0 : yTop, zc], b: [fridge.x0, isTall ? 1.0 : yTop, zc] },
    });
  }
  if (pen) {
    // engste Stelle zwischen Halbinsel-Ende (Platte/Schränke) und rechter Wand bzw. Heizkörper
    const rad = R.right.radiator;
    const pts = [];
    for (const wt of L.worktops.filter((w) => w.runId === pen.id)) pts.push(...wt.poly);
    for (const m of pen.modules) pts.push(...m.corners);
    let best = null;
    for (const [px, pz] of pts) {
      if (pz > R.DR) continue; // vor dem Wandende (Esszimmer) ist Platz
      const onRad = R.right.rest.len > 0.15 && pz >= rad.z0 - 0.02 && pz <= rad.z1 + 0.02;
      const xObs = onRad ? R.W - rad.depth : R.W;
      const gap = xObs - px;
      if (!best || gap < best.v) best = { v: gap, px, pz, xObs, onRad };
    }
    if (best) {
      const v = best.v;
      add({
        group: 'Laufwege', status: grade(v, RULES.passage), value: v,
        title: `Durchgang neben der Halbinsel: ${fmtLen(v)}`,
        detail: `Engste Stelle zwischen Halbinsel und ${best.onRad ? 'Heizkörper' : 'rechter Wand'}. Empfohlen mind. ${fmtLen(RULES.passage.min)}, besser ${fmtLen(RULES.passage.ideal)}. Heute sind es vorne ca. ${fmtLen(R.values.entrancePassage)}. Halbinsel-Länge und -Lage unter „Planung“ einstellbar.`,
        dim: { a: [best.px, 0.03, best.pz], b: [best.xObs, 0.03, best.pz] },
      });
    }
  }

  // ---------------- Kochfeld ----------------
  for (const r of L.runs) {
    r.modules.forEach((m, idx) => {
      if (!m.hob) return;
      const hobW = m.hob.w;
      const ac = (m.s0 + m.s1) / 2;
      const h0 = ac - hobW / 2;
      const h1 = ac + hobW / 2;
      const bLine = r.depth - 0.05 - m.hob.d / 2;
      const sides = [];
      // Richtung Zeilenanfang
      {
        let a = h0;
        let i = idx - 1;
        let boundary = 'end';
        let reach = m.s0;
        while (i >= 0 && r.modules[i].type !== 'tall') { reach = r.modules[i].s0; i--; }
        if (i >= 0) boundary = 'tall';
        let v = a - reach;
        let label = 'links';
        if (boundary === 'end' && r.continuesAtStart) { v += NORM.baseDepth; boundary = 'corner'; }
        let a0 = boundary === 'corner' ? reach - NORM.baseDepth : reach;
        if (boundary === 'corner' && r.id === 'pen') {
          // bis zur linken Wand entlang der Kochfeld-Mittellinie (alles Arbeitsplatte)
          a0 = (0 - r.origin[0] - r.n[0] * bLine) / r.u[0];
          v = a - a0;
        }
        sides.push({ v, boundary, a0, a1: a, label });
      }
      // Richtung Zeilenende
      {
        let i = idx + 1;
        let reach = m.s1;
        while (i < r.modules.length && r.modules[i].type !== 'tall') { reach = r.modules[i].s1; i++; }
        const boundary = i < r.modules.length ? 'tall' : 'end';
        sides.push({ v: reach - h1, boundary, a0: h1, a1: reach, label: 'rechts' });
      }
      for (const s of sides) {
        const rule = s.boundary === 'tall' ? RULES.hobToTall : RULES.hobSide;
        const what = s.boundary === 'tall' ? 'Kochfeld ↔ Hochschrank' : s.boundary === 'corner' ? 'Abstellfläche zur Ecke' : (r.freeEnd ? 'Abstellfläche zum freien Ende' : 'Abstellfläche');
        const p0 = r.point(s.a0, bLine);
        const p1 = r.point(s.a1, bLine);
        add({
          group: 'Kochfeld', status: grade(s.v, rule), value: s.v,
          title: `${what}: ${fmtLen(s.v)}`,
          detail: s.boundary === 'tall'
            ? `Seitlich vom Kochfeld zum Hochschrank sollten mind. ${fmtLen(RULES.hobToTall.ideal)} frei sein (Hitze, Platz für Topfgriffe).`
            : r.freeEnd && s.label === 'rechts'
              ? `Neben dem Kochfeld sollten mind. ${fmtLen(RULES.hobSide.ideal)} Abstellfläche sein – am freien Ende der Halbinsel stehen sonst Topfstiele in den Durchgang.`
              : `Neben dem Kochfeld sollten mind. ${fmtLen(RULES.hobSide.ideal)} Abstellfläche sein.`,
          dim: { a: [p0[0], P.worktopHeight + 0.012, p0[1]], b: [p1[0], P.worktopHeight + 0.012, p1[1]] },
        });
      }
    });
  }

  // ---------------- Kochfeld ↔ Hochschrank über Eck / Spüle ↔ Kochfeld ----------------
  const basins = L.worktops.flatMap((w) => w.holes);
  for (const r of L.runs) {
    for (const m of r.modules) {
      if (!m.hob) continue;
      const ac = (m.s0 + m.s1) / 2;
      const b1 = r.depth - 0.05;
      const b0 = b1 - m.hob.d;
      const hobPoly = [r.point(ac - m.hob.w / 2, b0), r.point(ac + m.hob.w / 2, b0), r.point(ac + m.hob.w / 2, b1), r.point(ac - m.hob.w / 2, b1)];
      // Hochschränke in anderen Zeilen
      let bestTall = null;
      for (const r2 of L.runs) {
        if (r2 === r) continue;
        for (const t of r2.modules) {
          if (t.type !== 'tall') continue;
          const dd = polyDist(hobPoly, t.corners);
          if (!bestTall || dd.d < bestTall.d) bestTall = dd;
        }
      }
      if (bestTall && bestTall.d < 0.8) {
        add({
          group: 'Kochfeld', status: grade(bestTall.d, RULES.hobToTall), value: bestTall.d,
          title: `Kochfeld ↔ Hochschrank über Eck: ${fmtLen(bestTall.d)}`,
          detail: `Der Hochschrank steht schräg neben der Kochstelle. Empfohlen mind. ${fmtLen(RULES.hobToTall.ideal)} Abstand (Hitze/Dampf an der Schrankseite, Ellbogen, Topfstiele). Abhilfe: Halbinsel länger und Kochfeld weiter nach rechts, oder Hochschrank eine Position nach hinten (wie Entwurf B).`,
          dim: { a: [bestTall.p[0], P.worktopHeight + 0.012, bestTall.p[1]], b: [bestTall.q[0], P.worktopHeight + 0.012, bestTall.q[1]] },
        });
      }
      // Spüle ↔ Kochfeld
      let bestSink = null;
      for (const h of basins) {
        const dd = polyDist(hobPoly, h);
        if (!bestSink || dd.d < bestSink.d) bestSink = dd;
      }
      if (bestSink) {
        add({
          group: 'Kochfeld', status: grade(bestSink.d, RULES.sinkHob), value: bestSink.d,
          title: `Spüle ↔ Kochfeld: ${fmtLen(bestSink.d)}`,
          detail: `Zwischen Spüle und Kochfeld liegt die wichtigste Arbeitsfläche (Schnippeln). Empfohlen mind. ${fmtLen(RULES.sinkHob.min)}, besser ${fmtLen(RULES.sinkHob.ideal)} und mehr.`,
          dim: { a: [bestSink.p[0], P.worktopHeight + 0.012, bestSink.p[1]], b: [bestSink.q[0], P.worktopHeight + 0.012, bestSink.q[1]] },
        });
      }
    }
  }

  // ---------------- Arbeitsfläche ----------------
  let best = { v: 0, label: '' };
  for (const r of L.runs) {
    let cur = 0;
    let touchesStart = true;
    const flush = () => {
      const v = cur + (touchesStart && r.continuesAtStart ? NORM.baseDepth : 0);
      if (v > best.v) best = { v, label: r.label };
    };
    for (const m of r.modules) {
      const blocked = m.type === 'tall' || m.type === 'sink' || !!m.hob || m.type === 'gap';
      if (blocked) {
        flush();
        cur = 0;
        touchesStart = false;
      } else cur += m.w;
    }
    flush();
  }
  add({
    group: 'Arbeitsfläche', status: grade(best.v, RULES.prep), value: best.v,
    title: `Längste freie Arbeitsfläche: ${fmtLen(best.v)}`,
    detail: `${best.label} (ohne Spüle/Kochfeld, inkl. Ecke). Empfohlen mind. ${fmtLen(RULES.prep.min)}, ideal ${fmtLen(RULES.prep.ideal)} am Stück.`,
  });
  if (L.uppers.length && L.id !== 'bestand') {
    const g = P.upperGap;
    const ok = g >= RULES.upperGap.min - EPS && g <= RULES.upperGap.max + EPS;
    add({
      group: 'Arbeitsfläche', status: ok ? 'ok' : 'warn', value: g,
      title: `Arbeitsplatte → Oberschrank: ${fmtLen(g)}`,
      detail: `Üblich ${fmtLen(RULES.upperGap.min)}–${fmtLen(RULES.upperGap.max)}. Unterkante Oberschränke bei ${fmtLen(P.upperBottom)} über dem Boden.`,
    });
  }

  // ---------------- Spüle & Fenster ----------------
  if (back) {
    const sink = back.modules.find((m) => m.type === 'sink');
    if (sink) {
      const sc = (sink.s0 + sink.s1) / 2 + (sink.basinOffset || 0);
      const under = sc > R.win.x0 && sc < R.win.x1;
      if (under) {
        const clear = R.win.y0 - P.worktopHeight;
        const need = NORM.faucetHeight + 0.05;
        add({
          group: 'Spüle & Fenster', status: clear + EPS >= need ? 'ok' : clear >= 0.25 ? 'warn' : 'bad', value: clear,
          title: `Platz für die Armatur unterm Fenster: ${fmtLen(clear)}`,
          detail: `Fenster-Unterkante (${fmtLen(R.win.y0)}) minus Arbeitshöhe. Normale Armaturen sind ca. ${fmtLen(NORM.faucetHeight)} hoch – passt${clear + EPS >= need ? '' : ' nur mit flacher bzw. umlegbarer Armatur'}.`,
        });
        const off = sc - R.win.cx;
        add({
          group: 'Spüle & Fenster', status: Math.abs(off) <= 0.12 ? 'ok' : 'info', value: off,
          title: Math.abs(off) <= 0.12 ? 'Spüle sitzt mittig unter dem Fenster' : `Spüle ${fmtLen(Math.abs(off))} ${off > 0 ? 'rechts' : 'links'} der Fenstermitte`,
          detail: 'Fensterposition ist wegen der Messdifferenz noch unsicher (± 10 cm).',
        });
      }
    }
    const upBack = L.uppers.find((u) => u.id === 'up-back');
    if (upBack) {
      const end = upBack.modules.at(-1)?.s1 ?? 0;
      const gap = R.win.x0 - end;
      add({
        group: 'Spüle & Fenster', status: gap >= 0.02 ? 'info' : 'bad', value: gap,
        title: `Oberschrank links vom Fenster: ${fmtLen(end)} breit, ${fmtLen(gap)} Luft zur Laibung`,
        detail: 'Öffnet das Fenster nach innen (Dreh-Kipp), muss der Flügel am Schrank vorbeischwenken – bitte prüfen, wo die Scharniere sitzen.',
      });
    }
  }

  // ---------------- Geräte ----------------
  if (fridge) {
    const air = R.values.nicheWidth - NORM.fridgeWidth;
    add({
      group: 'Geräte', status: air >= 0.01 ? 'ok' : air >= 0 ? 'warn' : 'bad', value: air,
      title: `Kühlschrank-Aussparung ${fmtLen(R.values.nicheWidth)}: ${fmtLen(Math.max(0, air))} Luft`,
      detail: 'Standgerät max. 59,5 cm breit wählen. In der Nische öffnet die Tür oft nur ca. 90° – Modell mit Nischen-/Null-Grad-Scharnier wählen, damit die Schubladen herausgehen.',
      focus: 'nische',
    });
    zones.push({
      type: 'arc', cx: fridge.x0, cz: fridge.z0, r: fridge.z1 - fridge.z0, a0: Math.PI / 2, a1: Math.PI, y: 0.006,
      color: '#2563eb', label: 'Kühlschranktür',
    });
  }
  for (const r of L.runs) {
    for (const m of r.modules) {
      if (m.type === 'dishwasher') {
        const p0 = r.point(m.s0 + 0.01, r.depth);
        const p1 = r.point(m.s1 - 0.01, r.depth + NORM.dishwasherDoor);
        const sw = { minX: Math.min(p0[0], p1[0]), maxX: Math.max(p0[0], p1[0]), minZ: Math.min(p0[1], p1[1]), maxZ: Math.max(p0[1], p1[1]) };
        zones.push({ type: 'rect', ...sw, y: 0.006, color: '#2563eb', label: 'Spülmaschinentür offen' });
        if (fridge && L.id !== 'bestand') {
          const zOverlap = sw.maxZ > fridge.z0 && sw.minZ < fridge.z1;
          const xGap = fridge.x0 - sw.maxX;
          if (zOverlap) {
            const status = xGap < 0 ? 'bad' : xGap < RULES.frontDoorSweep.min - EPS ? 'warn' : 'ok';
            const zc = (Math.max(sw.minZ, fridge.z0) + Math.min(sw.maxZ, fridge.z1)) / 2;
            add({
              group: 'Geräte', status, value: xGap,
              title: xGap < 0 ? 'Offene Spülmaschinentür stößt an den Kühlschrank!' : `Spülmaschinentür ↔ Kühlschrank: ${fmtLen(xGap)}`,
              detail: `Hängt davon ab, wie tief die Kühlschrank-Aussparung ist (angenommen ${fmtLen(R.right.niche.depth)}). Ist sie flacher, ragt der Kühlschrank weiter vor.`,
              dim: { a: [sw.maxX, 0.2, zc], b: [fridge.x0, 0.2, zc] },
              focus: 'nische',
            });
          }
        }
      }
      if (m.type === 'tall' && m.config === 'oven') {
        const ob = NORM.ovenBottomTall;
        const p0 = r.point(m.s0 + 0.02, r.depth);
        const p1 = r.point(m.s1 - 0.02, r.depth + 0.5);
        zones.push({ type: 'rect', minX: Math.min(p0[0], p1[0]), maxX: Math.max(p0[0], p1[0]), minZ: Math.min(p0[1], p1[1]), maxZ: Math.max(p0[1], p1[1]), y: ob, color: '#ea580c', label: 'Backofentür offen' });
        add({
          group: 'Ergonomie', status: 'ok', value: ob,
          title: `Backofen auf Greifhöhe: Unterkante ${fmtLen(ob)}`,
          detail: `Backofenmitte bei ca. ${fmtLen(ob + 0.3)} – ungefähr Ellenbogenhöhe. Kein Bücken beim Herausnehmen von Blechen.`,
        });
      }
      if (m.hob && m.fronts === 'oven') {
        const p0 = r.point(m.s0 + 0.02, r.depth);
        const p1 = r.point(m.s1 - 0.02, r.depth + 0.5);
        zones.push({ type: 'rect', minX: Math.min(p0[0], p1[0]), maxX: Math.max(p0[0], p1[0]), minZ: Math.min(p0[1], p1[1]), maxZ: Math.max(p0[1], p1[1]), y: 0.25, color: '#ea580c', label: 'Backofentür offen' });
        if (L.id !== 'bestand') {
          add({
            group: 'Geräte', status: 'warn',
            title: 'Backofen unter dem Kochfeldabzug',
            detail: 'Nur mit Kochfeld-Modellen möglich, die das ausdrücklich erlauben (Lüfter/Kanal braucht Platz). Ergonomisch: Backofen ganz unten → Bücken.',
          });
        }
      }
    }
  }

  // ---------------- Theke ----------------
  if (pen && L.items.some((i) => i.type === 'stool')) {
    const ov = pen.overhang;
    add({
      group: 'Theke', status: ov + EPS >= RULES.knee.ideal ? 'ok' : ov + EPS >= RULES.knee.min ? 'warn' : 'bad', value: ov,
      title: `Knieraum an der Theke: ${fmtLen(ov)}`,
      detail: `Überstand der Arbeitsplatte Richtung Esszimmer. Für Hocker an einer ${fmtLen(P.worktopHeight)} hohen Theke empfohlen ${fmtLen(RULES.knee.min)}–${fmtLen(RULES.knee.ideal)}+.`,
    });
  }

  // ---------------- Ergonomie (Körpergröße) ----------------
  const hs = (opts.bodyHeights || []).filter((h) => h > 1.2 && h < 2.2);
  if (hs.length && L.id !== 'bestand') {
    const recs = hs.map(recommendedWorktopHeight);
    const lo = Math.min(...recs.map((r) => r.lo));
    const hi = Math.max(...recs.map((r) => r.hi));
    const mid = recs.reduce((s, r) => s + r.mid, 0) / recs.length;
    const v = P.worktopHeight;
    const inAll = recs.every((r) => v >= r.lo - 0.02 && v <= r.hi + 0.02);
    add({
      group: 'Ergonomie', status: inAll ? 'ok' : 'warn', value: v,
      title: `Arbeitshöhe ${fmtLen(v)} – empfohlen ${fmtLen(lo)}–${fmtLen(hi)}`,
      detail: `Faustregel: Körpergröße ÷ 2 + 5…10 cm. Mittelwert für euch: ${fmtLen(mid)}.`,
    });
  }

  // ---------------- Offene Punkte ----------------
  add({
    group: 'Offene Punkte', status: 'info',
    title: 'Speisekammertür: Aufschlagrichtung unbekannt',
    detail: 'Im Modell öffnet sie in die Speisekammer. Öffnet sie in die Küche, braucht sie ca. 90 cm Schwenkbereich.',
    focus: 'rechts',
  });

  // Status-Zusammenfassung
  const count = { ok: 0, warn: 0, bad: 0, info: 0 };
  for (const it of items) count[it.status] = (count[it.status] || 0) + 1;
  return { items, zones, count };
}
