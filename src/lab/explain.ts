import { Circuit, Component, solveDC, solveAC, solveLinear, cx, abs, argDeg } from '../engine';
import { Doc } from './model';
import { buildNetlist, Netlist } from './netlist';
import { seenResistance } from './sim';
import { fmt } from './eng';
import { DEF } from './library';

export interface ExStep { title: string; body: string[]; tex?: string[]; highlight: string[] }
const q = (v: number, u: string) => { const [n, p] = fmt(v, u).replace('−', '-').split(' '); const pre = p.slice(0, p.length - u.length); return `${n.replace('.', '{,}')}\\,\\text{${pre === 'µ' ? '' : ''}${pre === 'µ' ? '\\mu ' : pre}${u}}`.replace('\\text{\\mu }', '\\mu\\text{').replace(/\\mu\\text\{(.*?)\}/, (_m, a) => `\\mu\\text{${a}}`); };
const tq = (v: number, u: string) => { const s = fmt(v, u).replace('−', '-'); const m = s.match(/^(-?[\d.]+)\s*(.*)$/); if (!m) return s; const pre = m[2]; return `${m[1].replace('.', '{,}')}\\,${pre.startsWith('µ') ? `\\mu\\text{${pre.slice(1)}}` : `\\text{${pre}}`}`; };
void q;
const ref = (nl: Netlist, id: string) => nl.ref[id] ?? id;
const names = (nl: Netlist, ids: string[]) => ids.map((i) => ref(nl, i)).join(', ');
const kindName = (k: string) => DEF.get(k)?.name ?? k;

/** Reducción serie/paralelo de una red de resistencias alimentada por una única fuente. Devuelve los pasos o null si no es reducible. */
function reduce(nl: Netlist, doc: Doc): ExStep[] | null {
  const comps = nl.circuit.components; const src = comps.filter((c) => c.type === 'V' || c.type === 'I'); if (src.length !== 1 || comps.some((c) => !['R', 'V', 'I'].includes(c.type))) return null;
  type E = { ids: string[]; a: string; b: string; R: number; label: string };
  let edges: E[] = comps.filter((c) => c.type === 'R').map((c) => ({ ids: [c.id], a: c.n[0], b: c.n[1], R: Number(c.p.R), label: ref(nl, c.id) }));
  const s = src[0]; const A = s.n[0], B = s.n[1]; const steps: ExStep[] = []; let k = 0;
  const deg = (n: string) => edges.filter((e) => e.a === n || e.b === n).length + (n === A || n === B ? 1 : 0);
  for (let guard = 0; guard < 40; guard++) {
    if (edges.length === 1 && ((edges[0].a === A && edges[0].b === B) || (edges[0].a === B && edges[0].b === A))) return steps.length ? steps : [];
    let done = false;
    for (let i = 0; i < edges.length && !done; i++) for (let j = i + 1; j < edges.length && !done; j++) {
      const x = edges[i], y = edges[j];
      if ((x.a === y.a && x.b === y.b) || (x.a === y.b && x.b === y.a)) { // paralelo
        const R = (x.R * y.R) / (x.R + y.R), lab = `R_{eq${++k}}`;
        steps.push({ title: `${x.label} y ${y.label} están en paralelo`, body: ['Comparten los dos mismos nudos, así que están sometidas a la **misma tensión**.'], tex: [`${lab}=${x.label}\\parallel ${y.label}=\\dfrac{${tq(x.R, '\\Omega')}\\cdot${tq(y.R, '\\Omega')}}{${tq(x.R, '\\Omega')}+${tq(y.R, '\\Omega')}}=${tq(R, '\\Omega')}`.replace(/R_(\d)/g, 'R_$1')], highlight: [...x.ids, ...y.ids] });
        edges.splice(j, 1); edges[i] = { ids: [...x.ids, ...y.ids], a: x.a, b: x.b, R, label: lab }; done = true;
      } else { // serie: nudo común de grado 2 (sin la fuente)
        const shared = [x.a, x.b].find((n) => (n === y.a || n === y.b) && n !== A && n !== B && deg(n) === 2);
        if (shared) { const R = x.R + y.R, lab = `R_{eq${++k}}`; const xo = x.a === shared ? x.b : x.a, yo = y.a === shared ? y.b : y.a;
          steps.push({ title: `${x.label} y ${y.label} están en serie`, body: ['Entre ellas no hay ninguna otra derivación: por las dos circula la **misma corriente**.'], tex: [`${lab}=${x.label}+${y.label}=${tq(x.R, '\\Omega')}+${tq(y.R, '\\Omega')}=${tq(R, '\\Omega')}`], highlight: [...x.ids, ...y.ids] });
          edges.splice(j, 1); edges[i] = { ids: [...x.ids, ...y.ids], a: xo, b: yo, R, label: lab }; done = true; }
      }
    }
    if (!done) return null;
  }
  return null;
}

/** Ecuaciones por nudos con supernudos (DC resistivo): devuelve líneas TeX numéricas y la solución */
export function nodal(nl: Pick<Netlist, 'circuit'>): { tex: string[]; vars: string[]; unknowns: string; groupsText: string[]; As: number[][]; Bs: number[]; free: string[] } | null {
  const c = nl.circuit.components; if (c.some((e) => !['R', 'V', 'I'].includes(e.type))) return null;
  const nets = [...new Set(c.flatMap((e) => e.n))].filter((n) => n !== '0');
  type Form = { co: Record<string, number>; k: number }; const pot = new Map<string, Form>(); const free: string[] = []; const parent = new Map<string, string>();
  const find = (x: string): string => (parent.get(x) === x || !parent.has(x) ? x : find(parent.get(x)!));
  for (const n of nets) parent.set(n, n);
  const vs = c.filter((e) => e.type === 'V');
  // potenciales: nudos fijados por fuentes a tierra o ligados (supernudo) por fuentes flotantes
  const known = new Map<string, number>(); known.set('0', 0);
  for (let it = 0; it < 6; it++) for (const v of vs) { const [a, b] = v.n; const E = Number(v.p.V); if (known.has(b) && !known.has(a)) known.set(a, known.get(b)! + E); if (known.has(a) && !known.has(b)) known.set(b, known.get(a)! - E); }
  const supers: Component[] = [];
  for (const v of vs) { const [a, b] = v.n; if (!(known.has(a) && known.has(b))) supers.push(v); }
  for (const v of supers) { const [a, b] = v.n; if (a !== '0' && b !== '0') parent.set(find(a), find(b)); }
  for (const n of nets) if (!known.has(n)) { const r = find(n); if (!free.includes(r)) free.push(r); }
  for (const n of nets) { if (known.has(n)) pot.set(n, { co: {}, k: known.get(n)! }); }
  for (const n of nets) if (!known.has(n)) { const r = find(n); const e = supers.find((v) => [v.n[0], v.n[1]].includes(n)); void e; pot.set(n, { co: { [r]: 1 }, k: 0 }); }
  // desplazamientos dentro de un supernudo: V_a = V_b + E
  for (let it = 0; it < 6; it++) for (const v of supers) { const [a, b] = v.n; if (a === '0' || b === '0') continue; const E = Number(v.p.V); const fa = pot.get(a), fb = pot.get(b); if (!fa || !fb) continue; if (a !== find(a) || true) { const r = find(a); if (fa.co[r] && fb.co[r] && a !== b) { if (b !== r) pot.set(b, { co: { [r]: 1 }, k: fb.k }); if (a !== r) pot.set(a, { co: { [r]: 1 }, k: 0 }); } } void E; }
  // resolver k de cada nudo del supernudo recorriendo las fuentes flotantes desde el representante
  const kmap = new Map<string, number>(); for (const r of free) kmap.set(r, 0);
  for (let it = 0; it < 6; it++) for (const v of supers) { const [a, b] = v.n; const E = Number(v.p.V); if (kmap.has(b) && !kmap.has(a) && b !== '0') kmap.set(a, kmap.get(b)! + E); if (kmap.has(a) && !kmap.has(b) && a !== '0') kmap.set(b, kmap.get(a)! - E); }
  for (const n of nets) if (!known.has(n)) pot.set(n, { co: { [find(n)]: 1 }, k: kmap.get(n) ?? 0 });
  const idx = new Map(free.map((r, i) => [r, i])); const m = free.length; if (!m) return { tex: [], vars: [], unknowns: '', groupsText: [], As: [], Bs: [], free: [] };
  const A: number[][] = Array.from({ length: m }, () => Array(m).fill(0)), bb: number[] = Array(m).fill(0);
  const P = (n: string): Form => (n === '0' ? { co: {}, k: 0 } : pot.get(n)!);
  for (const n of nets) { if (known.has(n)) continue; const row = idx.get(find(n))!; // suma de corrientes que salen de cada nudo del grupo
    for (const e of c) { if (!e.n.includes(n)) continue;
      if (e.type === 'R') { const g = 1 / Number(e.p.R), o = e.n[0] === n ? e.n[1] : e.n[0]; const Pn = P(n), Po = P(o); for (const [r, cf] of Object.entries(Pn.co)) A[row][idx.get(r)!] += g * cf; for (const [r, cf] of Object.entries(Po.co)) A[row][idx.get(r)!] -= g * cf; bb[row] -= g * (Pn.k - Po.k); }
      else if (e.type === 'I') { const I = Number(e.p.I); bb[row] += e.n[1] === n ? I : -I; } } }
  // si algún grupo tiene 2+ nudos libres, las filas de un mismo supernudo se suman (KCL del supernudo): se deja una fila por grupo
  const seen = new Set<string>(); const rows: number[] = [];
  free.forEach((r) => { if (!seen.has(r)) { seen.add(r); rows.push(idx.get(r)!); } });
  const rowsOf = (r: string) => nets.filter((n) => !known.has(n) && find(n) === r);
  const As: number[][] = [], Bs: number[] = [];
  // reconstruir ecuaciones por grupo sumando las filas de los nudos del supernudo
  const rowIndexOfNet = new Map<string, number>(); { let t = 0; for (const n of nets) if (!known.has(n)) rowIndexOfNet.set(n, t++); }
  // (las filas anteriores se indexaron por grupo; se recalculan por nudo para poder sumarlas)
  const perNet = new Map<string, { a: number[]; b: number }>();
  for (const n of nets) { if (known.has(n)) continue; const a = Array(m).fill(0); let b = 0;
    for (const e of c) { if (!e.n.includes(n)) continue;
      if (e.type === 'R') { const g = 1 / Number(e.p.R), o = e.n[0] === n ? e.n[1] : e.n[0]; const Pn = P(n), Po = P(o); for (const [r, cf] of Object.entries(Pn.co)) a[idx.get(r)!] += g * cf; for (const [r, cf] of Object.entries(Po.co)) a[idx.get(r)!] -= g * cf; b -= g * (Pn.k - Po.k); }
      else if (e.type === 'I') { const I = Number(e.p.I); b += e.n[1] === n ? I : -I; } }
    perNet.set(n, { a, b }); }
  for (const r of free) { const a = Array(m).fill(0); let b = 0; for (const n of rowsOf(r)) { const p = perNet.get(n)!; p.a.forEach((v, i) => (a[i] += v)); b += p.b; } As.push(a); Bs.push(b); }
  void A; void bb; void rows;
  const vars = free.map((r) => `V_{${r}}`);
  const tex = As.map((a, i) => { const lhs = a.map((v, j) => (Math.abs(v) < 1e-15 ? '' : `${v < 0 ? '-' : (i >= 0 && a.slice(0, j).some((x) => Math.abs(x) > 1e-15) ? '+' : '')}${tq(Math.abs(v), 'S')}\\cdot ${vars[j]}`)).filter(Boolean).join(' '); return `${lhs}=${tq(Bs[i], 'A')}`; });
  const groupsText = free.map((r) => { const g = rowsOf(r); return g.length > 1 ? `Los nudos ${g.join(' y ')} forman un **supernudo** (los une una fuente de tensión flotante): se aplica KCL al conjunto y se añade la ecuación de la fuente.` : ''; }).filter(Boolean);
  return { tex, vars, unknowns: free.join(', '), groupsText, As, Bs, free };
}

export function explain(doc: Doc, selected?: string[]): ExStep[] {
  const nl = buildNetlist(doc); const c = nl.circuit.components; const steps: ExStep[] = [];
  if (!c.length) return [{ title: 'Circuito vacío', body: ['Añade componentes y conéctalos para que pueda explicártelo.'], highlight: [] }];
  const all = doc.parts.filter((p) => p.kind !== 'gnd' && nl.ref[p.id]).map((p) => p.id);
  const kinds = [...new Set(doc.parts.map((p) => p.kind))]; const has = (...k: string[]) => k.some((x) => kinds.includes(x));
  const nonlin = has('d', 'dreal', 'zener', 'led', 'npn', 'pnp'), ac = has('vac', 'gen'), dyn = has('c', 'cpol', 'l'), timed = c.some((e) => e.type === 'SW' && Number(e.p.tOn) !== 0);
  const nets = new Set(c.flatMap((e) => e.n)); const b = c.filter((e) => !['SW'].includes(e.type) || true).length; const nodes = nets.size, meshes = b - nodes + 1;
  const count: Record<string, number> = {}; doc.parts.forEach((p) => { if (p.kind !== 'gnd') count[p.kind] = (count[p.kind] ?? 0) + 1; });
  const kindTxt = nonlin ? 'no lineal (con diodos o transistores)' : ac ? 'lineal en corriente alterna (régimen sinusoidal permanente)' : dyn ? 'lineal con elementos que almacenan energía (régimen transitorio)' : 'lineal resistivo en corriente continua';
  steps.push({ title: '1. ¿Qué tipo de circuito es?', body: [`Es un circuito **${kindTxt}**.`, `Contiene: ${Object.entries(count).map(([k, n]) => `${n} × ${kindName(k).toLowerCase()}`).join(', ')}.`, `Tiene **${nodes} nudos** (con la tierra), **${b} ramas** y por tanto **${Math.max(meshes, 0)} mallas independientes** ($M=B-N+1$).`], highlight: all });
  const srcs = doc.parts.filter((p) => ['vdc', 'idc', 'vac', 'gen'].includes(p.kind));
  const ind: string[] = [];
  const laws = ['**Ley de Ohm** en cada elemento', '**KCL** (la suma de corrientes en un nudo es 0)', '**KVL** (la suma de tensiones en una malla es 0)'];
  if (srcs.length > 1 && !nonlin) laws.push('**Superposición**, porque hay varias fuentes y el circuito es lineal'); laws.push('**Thévenin/Norton** si sólo te interesa una rama (una carga)');
  steps.push({ title: '2. Leyes y teoremas que puedes aplicar', body: laws.map((l) => '• ' + l), highlight: srcs.map((s) => s.id) }); void ind;

  if (nonlin) {
    const devs = doc.parts.filter((p) => ['d', 'dreal', 'zener', 'led', 'npn', 'pnp'].includes(p.kind));
    steps.push({ title: '3. Método: suponer, resolver y comprobar', body: ['Los diodos y transistores no son lineales, pero **a trozos** sí: cada uno tiene zonas (conduce/corte; corte/activa/saturación) donde se sustituye por un modelo lineal.', '**1)** Supón una zona para cada dispositivo. **2)** Resuelve el circuito lineal resultante. **3)** Comprueba que las condiciones de esa zona se cumplen; si no, cambia de zona y repite.'], highlight: devs.map((d) => d.id) });
    try { const r = solveDC(nl.circuit);
      for (const d of devs) { const x = r.comps[d.id]; if (!x) continue; const rf = nl.ref[d.id];
        if (d.kind === 'npn' || d.kind === 'pnp') { const e = x.extra!; const be = Number(d.props.beta), vs = Number(d.props.Vcesat);
          const body = x.state === 'active' ? [`Zona **activa**: $I_B=${tq(e.IB, 'A')}>0$ y $V_{CE}=${tq(e.VCE, 'V')}>V_{CEsat}=${tq(vs, 'V')}$ ✓.`, `Entonces $I_C=\\beta I_B=${be}\\cdot${tq(e.IB, 'A')}=${tq(e.IC, 'A')}$.`] : x.state === 'sat' ? [`Zona de **saturación**: $V_{CE}=V_{CEsat}=${tq(vs, 'V')}$ y $I_C=${tq(e.IC, 'A')}<\\beta I_B=${tq(be * e.IB, 'A')}$ ✓ (el circuito exterior limita $I_C$).`] : [`Zona de **corte**: $V_{BE}<0{,}7$ V, por tanto $I_B=I_C=0$ y $V_{CE}=${tq(e.VCE, 'V')}$ ✓.`];
          steps.push({ title: `4. ${rf}: ${x.state === 'active' ? 'zona activa' : x.state === 'sat' ? 'saturación' : 'corte'}`, body, tex: [`I_B=${tq(e.IB, 'A')},\\quad I_C=${tq(e.IC, 'A')},\\quad I_E=${tq(e.IE, 'A')},\\quad V_{CE}=${tq(e.VCE, 'V')}`], highlight: [d.id] }); }
        else { steps.push({ title: `4. ${rf}: ${x.state === 'on' ? 'conduce' : x.state === 'zener' ? 'ruptura Zener' : 'en corte'}`, body: x.state === 'on' ? [`Suponiendo el diodo ON y resolviendo, $I_D=${tq(x.i, 'A')}>0$ ✓ (y $V_D=${tq(x.v, 'V')}=V_\\gamma$), así que la hipótesis es correcta.`] : x.state === 'zener' ? [`Con $V_D<-V_z$ el Zener está en ruptura: mantiene $V_D=${tq(x.v, 'V')}$ con $I=${tq(x.i, 'A')}$.`] : [`Suponiendo el diodo OFF, $V_D=${tq(x.v, 'V')}<V_\\gamma$ ✓: no conduce y $I_D\\approx0$.`], highlight: [d.id] }); } }
      steps.push({ title: '5. Resultado y comprobación', body: [`Se necesitaron ${r.iterations} iteraciones de estado hasta que todas las hipótesis fueron consistentes.`, ...doc.parts.filter((p) => ['r'].includes(p.kind)).slice(0, 4).map((p) => `${nl.ref[p.id]}: $V=${tq(r.comps[p.id].v, 'V')}$, $I=${tq(r.comps[p.id].i, 'A')}$`)], highlight: all });
    } catch (e) { steps.push({ title: 'No se pudo resolver', body: [e instanceof Error ? e.message : String(e)], highlight: [] }); }
    return steps;
  }
  if (ac) {
    try { const src = c.find((e) => e.type === 'V' && e.p.kind === 'sin')!; const f = Number(src.p.freq), w = 2 * Math.PI * f; const a = solveAC(nl.circuit, w);
      steps.push({ title: '3. Método: fasores e impedancias', body: [`La fuente es sinusoidal de $f=${tq(f, 'Hz')}$, es decir $\\omega=2\\pi f=${tq(w, 'rad/s')}$. En régimen permanente todo el circuito oscila a esa frecuencia, así que se resuelve como si fuera continua pero con **impedancias complejas** ($V=Z\\,I$).`], highlight: [] });
      const zs = doc.parts.filter((p) => ['r', 'c', 'cpol', 'l'].includes(p.kind)); const tex = zs.map((p) => { const rf = nl.ref[p.id]; if (p.kind === 'r') return `Z_{${rf}}=R=${tq(Number(p.props.R), '\\Omega')}`; if (p.kind === 'l') return `Z_{${rf}}=j\\omega L=${tq(w * Number(p.props.L), '\\Omega')}\\cdot j`; return `Z_{${rf}}=\\dfrac{1}{j\\omega C}=-${tq(1 / (w * Number(p.props.C)), '\\Omega')}\\cdot j`; });
      steps.push({ title: '4. Impedancia de cada elemento', body: ['Resistencia: $Z=R$. Inductor: $Z=j\\omega L$. Condensador: $Z=1/(j\\omega C)$.'], tex, highlight: zs.map((p) => p.id) });
      const S = a.comps[src.id]; const Iin = { re: -S.i.re, im: -S.i.im }; const Zeq = { m: S.mag.v / abs(Iin), a: argDeg(S.v) - argDeg(Iin) };
      steps.push({ title: '5. Impedancia equivalente y corriente de la fuente', body: ['Asocia las impedancias como si fueran resistencias (serie: suma; paralelo: inversos) y obtén $Z_{eq}$ vista por la fuente.'], tex: [`Z_{eq}=${tq(Zeq.m, '\\Omega')}\\angle ${Zeq.a.toFixed(1)}^{\\circ}`, `I=\\dfrac{V}{Z_{eq}}=\\dfrac{${tq(S.mag.v, 'V')}\\angle ${argDeg(S.v).toFixed(1)}^{\\circ}}{${tq(Zeq.m, '\\Omega')}\\angle ${Zeq.a.toFixed(1)}^{\\circ}}=${tq(abs(Iin), 'A')}\\angle ${argDeg(Iin).toFixed(1)}^{\\circ}`], highlight: [src.id, ...zs.map((p) => p.id)] });
      steps.push({ title: '6. Tensión y corriente de cada elemento', body: ['Se obtienen con la ley de Ohm fasorial o con divisores. Valores de pico:'], tex: zs.map((p) => { const x = a.comps[p.id]; return `${nl.ref[p.id]}:\\ V=${tq(x.mag.v, 'V')}\\angle ${x.phaseDeg.v.toFixed(1)}^{\\circ},\\quad I=${tq(x.mag.i, 'A')}\\angle ${x.phaseDeg.i.toFixed(1)}^{\\circ}`; }), highlight: zs.map((p) => p.id) });
      const phi = Zeq.a; steps.push({ title: '7. Interpretación', body: [Math.abs(phi) < 0.5 ? 'El desfase es nulo: el circuito se comporta como **puramente resistivo** (resonancia si hay L y C).' : phi > 0 ? 'El circuito es **inductivo**: la tensión adelanta a la corriente.' : 'El circuito es **capacitivo**: la corriente adelanta a la tensión.', `Potencia activa: $P=\\tfrac12V_pI_p\\cos\\varphi=${tq(0.5 * S.mag.v * abs(Iin) * Math.cos((phi * Math.PI) / 180), 'W')}$.`], highlight: [src.id] });
    } catch (e) { steps.push({ title: 'No se pudo resolver', body: [e instanceof Error ? e.message : String(e)], highlight: [] }); }
    return steps;
  }
  if (dyn) {
    try { const dc = solveDC(nl.circuit); const els = doc.parts.filter((p) => ['c', 'cpol', 'l'].includes(p.kind)); const first = els[0]; const e = c.find((x) => x.id === first.id)!; const isC = e.type === 'C';
      steps.push({ title: '3. Método: valores inicial y final y constante de tiempo', body: ['En un circuito de **primer orden** (una resistencia equivalente y un elemento que almacena energía) toda la evolución es una exponencial. Sólo hay que conocer tres cosas: el valor **inicial**, el valor **final** y la **constante de tiempo** $\\tau$.', 'Fórmula general: $x(t)=x_i+(x_f-x_i)\\left(1-e^{-t/\\tau}\\right)$.'], highlight: [first.id] });
      const x0 = isC ? Number(e.p.v0) : Number(e.p.i0), xf = isC ? dc.comps[e.id].v : dc.comps[e.id].i; const Rth = seenResistance(nl.circuit, e.n[0], e.n[1], [e.id]); const tau = isC ? Rth * Number(e.p.C) : Number(e.p.L) / Rth;
      steps.push({ title: '4. Valor inicial y valor final', body: isC ? ['Inicial: la tensión del condensador no cambia de golpe, vale lo que valía antes ($v_0$).', 'Final: en régimen permanente el condensador es un **circuito abierto**: se resuelve el circuito con él retirado.'] : ['Inicial: la corriente del inductor no cambia de golpe ($i_0$).', 'Final: en régimen permanente el inductor es un **cortocircuito**: se resuelve el circuito con un cable en su lugar.'], tex: [isC ? `v_i=${tq(x0, 'V')},\\qquad v_f=${tq(xf, 'V')}` : `i_i=${tq(x0, 'A')},\\qquad i_f=${tq(xf, 'A')}`], highlight: [first.id] });
      steps.push({ title: '5. Constante de tiempo', body: [`$R_{th}$ es la resistencia vista desde los terminales de ${nl.ref[first.id]} con las fuentes anuladas (tensión → cortocircuito, corriente → circuito abierto).`], tex: [`R_{th}=${tq(Rth, '\\Omega')},\\qquad \\tau=${isC ? `R_{th}C` : '\\dfrac{L}{R_{th}}'}=${tq(tau, 's')}`], highlight: all });
      steps.push({ title: '6. Ecuación y duración', body: [timed ? 'Hay interruptores temporizados: el cálculo se hace por tramos, y el valor al final de cada tramo es el inicial del siguiente.' : 'Sustituyendo en la fórmula general:'], tex: [isC ? `v_C(t)=${tq(x0, 'V')}+(${tq(xf - x0, 'V')})\\left(1-e^{-t/${tq(tau, 's')}}\\right)` : `i_L(t)=${tq(x0, 'A')}+(${tq(xf - x0, 'A')})\\left(1-e^{-t/${tq(tau, 's')}}\\right)`, `t_{permanente}\\approx5\\tau=${tq(5 * tau, 's')}`], highlight: [first.id] });
      steps.push({ title: '7. Comprobación', body: ['Pulsa SIMULAR en modo **Transitorio** y compara la curva con la fórmula: en $t=\\tau$ debe alcanzar el 63,2 % del cambio total.'], highlight: [] });
    } catch (e) { steps.push({ title: 'No se pudo resolver', body: [e instanceof Error ? e.message : String(e)], highlight: [] }); }
    return steps;
  }
  // ---- DC resistivo
  const red = reduce(nl, doc); const nUnk = nodes - 1 - c.filter((e) => e.type === 'V').length; const method = red ? 'reducción serie/paralelo' : nUnk <= meshes ? 'análisis por nudos' : 'análisis por mallas';
  steps.push({ title: '3. Método más adecuado', body: [red ? 'Hay **una sola fuente** y todas las resistencias se pueden agrupar en serie y paralelo: lo más sencillo es **reducir** hasta una resistencia equivalente.' : `Por nudos hay ≈ ${Math.max(nUnk, 0)} ecuaciones y por mallas ${Math.max(meshes, 0)}. Conviene **${nUnk <= meshes ? 'nudos' : 'mallas'}** (menos ecuaciones).`, srcs.length > 1 ? 'Alternativa: **superposición** (una fuente cada vez), útil para ver la contribución de cada una.' : ''].filter(Boolean), highlight: all });
  try { const r = solveDC(nl.circuit);
    if (red) { red.forEach((s, i) => steps.push({ ...s, title: `${4 + i}. ${s.title}` }));
      const s0 = srcs[0]; const sc = c.find((e) => e.id === s0.id)!; const Vs = sc.type === 'V' ? Number(sc.p.V) : 0; const Iall = Math.abs(r.comps[s0.id].i);
      steps.push({ title: `${4 + red.length}. Corriente total`, body: sc.type === 'V' ? ['Con una sola resistencia equivalente, la ley de Ohm da la corriente que entrega la fuente.'] : ['La fuente de corriente impone la corriente total.'], tex: sc.type === 'V' ? [`I=\\dfrac{V}{R_{eq}}=\\dfrac{${tq(Vs, 'V')}}{${tq(Vs / (Iall || 1), '\\Omega')}}=${tq(Iall, 'A')}`] : [`I=${tq(Iall, 'A')}`], highlight: [s0.id] });
      steps.push({ title: `${5 + red.length}. Deshacer la reducción: calcular cada elemento`, body: ['En **serie** la corriente es la misma; en **paralelo** la tensión es la misma. Con $V=IR$ y los divisores se obtiene cada valor:'], tex: doc.parts.filter((p) => p.kind === 'r').map((p) => `${nl.ref[p.id]}:\\ V=${tq(Math.abs(r.comps[p.id].v), 'V')},\\ I=${tq(Math.abs(r.comps[p.id].i), 'A')},\\ P=${tq(r.comps[p.id].p, 'W')}`), highlight: doc.parts.filter((p) => p.kind === 'r').map((p) => p.id) });
    } else { const nd = nodal(nl);
      if (nd && nd.vars.length) { const dd = nl.circuit.components.filter((e) => e.type === 'V'); steps.push({ title: '4. Elegir la referencia y las incógnitas', body: ['Se toma la **tierra como nudo de masa (0 V)**. Los nudos unidos a masa por una fuente de tensión tienen un potencial ya conocido; el resto son las incógnitas:', `Incógnitas: ${nd.vars.map((v) => `$${v}$`).join(', ')}.`, ...nd.groupsText], highlight: dd.map((v) => v.id) });
        steps.push({ title: '5. Plantear KCL en cada nudo incógnita', body: ['Para cada nudo, la suma de las corrientes que salen es igual a la que inyectan las fuentes de corriente. Cada corriente se expresa con la ley de Ohm: $I=(V_k-V_n)/R$. Resulta un sistema lineal:'], tex: nd.tex, highlight: doc.parts.filter((p) => p.kind === 'r').map((p) => p.id) });
        steps.push({ title: '6. Resolver el sistema', body: ['Se resuelve por sustitución o por Cramer. Resultado:'], tex: nd.vars.map((v, i) => { const nName = v.slice(3, -1); return `${v}=${tq(r.nodeV[nName] ?? 0, 'V')}`; }), highlight: [] }); }
      steps.push({ title: `${nd && nd.vars.length ? 7 : 4}. Corrientes y tensiones de cada elemento`, body: ['Con los potenciales de nudo, la tensión de cada resistencia es $V=V_a-V_b$ y su corriente $I=V/R$.'], tex: doc.parts.filter((p) => ['r', 'vdc', 'idc'].includes(p.kind)).map((p) => `${nl.ref[p.id]}:\\ V=${tq(r.comps[p.id].v, 'V')},\\ I=${tq(r.comps[p.id].i, 'A')}`), highlight: all }); }
    const psum = doc.parts.filter((p) => r.comps[p.id]).reduce((s, p) => s + r.comps[p.id].p, 0); const n = steps.length + 1;
    steps.push({ title: `${n}. Comprobación`, body: ['**Balance de potencias:** la potencia que suministran las fuentes debe ser igual a la que disipan los resistores.', `Suma de potencias absorbidas (con signo) $=${tq(psum, 'W')}\\approx0$ ✓.`, `Método usado: ${method}.`], highlight: all });
  } catch (e) { steps.push({ title: 'No se pudo resolver', body: [e instanceof Error ? e.message : String(e)], highlight: [] }); }
  void cx; void selected;
  return steps;
}
