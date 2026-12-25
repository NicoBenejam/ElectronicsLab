import { Doc, Part, connectivity, absTerminals } from './model';
import { terminalsOf } from './library';
import { Netlist } from './netlist';
import { runSim, seenResistance, SimOk, Mode } from './sim';
import { buildNetlist } from './netlist';
import { fmt } from './eng';
import { NumAnswer } from '../exercises/types';
import { measure } from './measure';

export interface TaskCtx { doc: Doc; nl: Netlist; sim: SimOk | null; simError?: string }
export interface CheckItem { ok: boolean; text: string }
export interface Task {
  id: string; title: string; statement: string; allowed: string[]; mode: Mode; par: number; points: number; conditions: string[]; answers?: NumAnswer[];
  check: (c: TaskCtx) => CheckItem[]; explanation: string; hint: string;
}
export interface TaskResult { ok: boolean; items: CheckItem[]; score: number }

const parts = (d: Doc, ...k: string[]) => d.parts.filter((p) => k.includes(p.kind));
const near = (x: number, v: number, tol: number) => Math.abs(x - v) <= tol * Math.abs(v);
/** Dos componentes en serie: comparten un nudo al que sólo llegan ellos dos */
export function isSeries(d: Doc, a: Part, b: Part): boolean {
  const c = connectivity(d, terminalsOf); const ta = absTerminals(a, terminalsOf), tb = absTerminals(b, terminalsOf);
  const all = d.parts.flatMap((p) => absTerminals(p, terminalsOf)); // sólo cuentan terminales de componentes, no los extremos de cable
  return ta.some((x) => tb.some((y) => { const n = c.netOf(x); return n !== undefined && n === c.netOf(y) && all.filter((t) => c.netOf(t) === n).length === 2; }));
}
export function isParallel(d: Doc, a: Part, b: Part): boolean {
  const c = connectivity(d, terminalsOf); const [a0, a1] = absTerminals(a, terminalsOf), [b0, b1] = absTerminals(b, terminalsOf);
  const n = (p: { x: number; y: number }) => c.netOf(p); return (n(a0) === n(b0) && n(a1) === n(b1)) || (n(a0) === n(b1) && n(a1) === n(b0));
}
export function evaluate(task: Task, doc: Doc): TaskResult {
  const nl = buildNetlist(doc); let sim: SimOk | null = null, simError: string | undefined;
  if (doc.parts.length) { const s = runSim(doc, task.mode); if (s.ok) sim = s; else simError = s.error; }
  const items = task.check({ doc, nl, sim, simError }); const ok = items.length > 0 && items.every((i) => i.ok);
  const bonus = ok && doc.parts.filter((p) => p.kind !== 'gnd').length <= task.par ? 25 : 0;
  return { ok, items, score: ok ? task.points + bonus : 0 };
}
const need = (ok: boolean, text: string): CheckItem => ({ ok, text });
const simItem = (c: TaskCtx): CheckItem => need(!!c.sim, c.sim ? 'El circuito se simula correctamente.' : `El circuito no se puede simular: ${c.simError ?? 'está vacío'}`);
const resist = (c: TaskCtx) => c.nl.circuit.components.filter((e) => e.type === 'R' && !c.nl.meters.some((m) => m.id === e.id));

export const TASKS: Task[] = [
  { id: 'serie', title: 'Circuito serie de 12 V', points: 100, par: 4, mode: 'dc', allowed: ['vdc', 'r', 'gnd', 'vm', 'am'], conditions: ['Fuente de 12 V', 'Resistencias de 1 kΩ y 2 kΩ en serie'],
    statement: 'Construye un circuito con una fuente de 12 V y dos resistencias de 1 kΩ y 2 kΩ conectadas en serie. Simúlalo y anota la intensidad y las caídas de tensión.',
    answers: [{ label: 'I', unit: 'A', value: 4e-3 }, { label: 'V (1 kΩ)', unit: 'V', value: 4 }, { label: 'V (2 kΩ)', unit: 'V', value: 8 }],
    hint: 'Pon la fuente, las dos resistencias en lazo y una tierra. La corriente es $V/(R_1+R_2)$.', explanation: 'En serie comparten la corriente $I=12/3000=4$ mA y la tensión se reparte: 4 V y 8 V (divisor de tensión).',
    check: (c) => { const v = parts(c.doc, 'vdc'), rs = parts(c.doc, 'r'); const r1 = rs.find((p) => +p.props.R === 1000), r2 = rs.find((p) => +p.props.R === 2000);
      return [need(v.length === 1 && Math.abs(+v[0].props.V * (String(v[0].props.pol) === '-1' ? -1 : 1)) === 12, 'Hay una fuente de tensión de 12 V.'), need(!!r1 && !!r2, 'Hay una resistencia de 1 kΩ y otra de 2 kΩ.'), need(!!r1 && !!r2 && isSeries(c.doc, r1, r2), 'Las dos resistencias están en serie (comparten un nudo sin derivaciones).'), simItem(c),
        need(!!c.sim && !!r1 && Math.abs(c.sim.dc!.comps[r1.id].i) > 3.9e-3 && Math.abs(c.sim.dc!.comps[r1.id].i) < 4.1e-3, 'Por el circuito circulan 4 mA (el lazo está cerrado y la tierra puesta).')]; } },
  { id: 'divisor', title: 'Divisor de 12 V a 5 V', points: 100, par: 4, mode: 'dc', allowed: ['vdc', 'r', 'gnd', 'vm'], conditions: ['Alimentación de 12 V', 'Salida de 5 V (±2 %)'],
    statement: 'Con una fuente de 12 V, construye un divisor de tensión formado por dos resistencias en serie que dé 5 V en una de ellas.', hint: '$V_{out}=V_{in}R_2/(R_1+R_2)$: necesitas $R_2/(R_1+R_2)=5/12$. Por ejemplo R₂ = 5 kΩ y R₁ = 7 kΩ.',
    explanation: 'Divisor de tensión: $V_{out}=12\\cdot R_2/(R_1+R_2)$. Con R₂ = 5k y R₁ = 7k sale exactamente 5 V.',
    check: (c) => { const v = parts(c.doc, 'vdc'), rs = parts(c.doc, 'r'); const ok12 = v.length === 1 && Math.abs(+v[0].props.V) === 12;
      const out = c.sim && rs.find((p) => near(Math.abs(c.sim!.dc!.comps[p.id].v), 5, 0.02)); const ser = rs.length >= 2 && rs.some((a, i) => rs.slice(i + 1).some((b) => isSeries(c.doc, a, b)));
      return [need(ok12, 'La fuente es de 12 V.'), need(rs.length >= 2, 'Hay al menos dos resistencias.'), need(ser, 'Hay dos resistencias en serie.'), simItem(c), need(!!out, `Una resistencia tiene 5 V ±2 % entre sus extremos${c.sim ? ` (tensiones actuales: ${rs.map((p) => fmt(Math.abs(c.sim!.dc!.comps[p.id].v), 'V')).join(', ')})` : ''}.`)]; } },
  { id: 'rc-tau', title: 'RC con régimen permanente en 10 ms', points: 120, par: 4, mode: 'dc', allowed: ['vdc', 'r', 'c', 'gnd', 'vm'], conditions: ['Fuente DC + R + C', '5τ = 10 ms (±10 %)'],
    statement: 'Diseña un circuito RC (fuente continua, una resistencia y un condensador) cuyo condensador alcance el régimen permanente (5τ) en 10 ms.', hint: '$5\\tau=10$ ms ⇒ $\\tau=2$ ms. Por ejemplo R = 2 kΩ y C = 1 µF.', explanation: '$\\tau=RC=2$ ms, y el régimen permanente se alcanza en $5\\tau=10$ ms. Con R = 2 kΩ y C = 1 µF (o R = 1 kΩ y C = 2 µF…).',
    check: (c) => { const cs = parts(c.doc, 'c', 'cpol'); let tau = NaN; if (c.sim && cs.length) { const e = c.nl.circuit.components.find((x) => x.id === cs[0].id)!; const R = seenResistance(c.nl.circuit, e.n[0], e.n[1], [e.id]); tau = R * Number(e.p.C); }
      return [need(parts(c.doc, 'vdc').length >= 1, 'Hay una fuente de tensión continua.'), need(cs.length === 1, 'Hay un condensador.'), need(parts(c.doc, 'r').length >= 1, 'Hay una resistencia.'), simItem(c), need(isFinite(tau) && near(5 * tau, 10e-3, 0.1), `5τ está entre 9 y 11 ms${isFinite(tau) ? ` (ahora 5τ = ${fmt(5 * tau, 's')})` : ''}.`)]; } },
  { id: 'diodo-on', title: 'Haz conducir un diodo', points: 80, par: 4, mode: 'dc', allowed: ['vdc', 'r', 'd', 'dreal', 'gnd'], conditions: ['Diodo en conducción', 'I > 1 mA'],
    statement: 'Construye un circuito con una fuente, una resistencia y un diodo de modo que el diodo conduzca más de 1 mA.', hint: 'El ánodo debe estar a mayor potencial que el cátodo: la corriente entra por el ánodo. Si no conduce, gira el diodo (R).', explanation: 'En polarización directa (+ al ánodo) y con tensión mayor que $V_\\gamma$, el diodo conduce y la resistencia limita la corriente.',
    check: (c) => { const d = parts(c.doc, 'd', 'dreal'); const x = c.sim && d[0] ? c.sim.dc!.comps[d[0].id] : null; return [need(d.length >= 1, 'Hay un diodo.'), need(parts(c.doc, 'r').length >= 1, 'Hay una resistencia que limita la corriente.'), simItem(c), need(!!x && x.state === 'on', 'El diodo está en estado CONDUCE.'), need(!!x && x.i > 1e-3, `La corriente del diodo supera 1 mA${x ? ` (ahora ${fmt(x.i, 'A')})` : ''}.`)]; } },
  { id: 'bjt-activa', title: 'BJT en zona activa', points: 140, par: 6, mode: 'dc', allowed: ['vdc', 'r', 'npn', 'gnd', 'am', 'vm'], conditions: ['Transistor NPN en zona activa', '0,5 mA ≤ I_C ≤ 5 mA', 'V_CE > 1 V'],
    statement: 'Polariza un transistor NPN en zona activa: usa una fuente de V_CC, una resistencia de colector y otra de base.', hint: 'Colector a V_CC a través de R_C; base a V_CC a través de R_B (≈ 100 kΩ–500 kΩ); emisor a tierra.', explanation: 'En activa $I_C=\\beta I_B$ y $V_{CE}>V_{CEsat}$. Con V_CC = 5 V, R_B = 430 kΩ y R_C = 1 kΩ: I_B = 10 µA, I_C = 1 mA y V_CE = 4 V.',
    check: (c) => { const q = parts(c.doc, 'npn')[0]; const x = c.sim && q ? c.sim.dc!.comps[q.id] : null; return [need(!!q, 'Hay un transistor NPN.'), need(parts(c.doc, 'r').length >= 2, 'Hay al menos dos resistencias (colector y base).'), simItem(c), need(!!x && x.state === 'active', `El transistor está en zona ACTIVA${x ? ` (ahora: ${x.state})` : ''}.`), need(!!x && x.i >= 0.5e-3 && x.i <= 5e-3, 'I_C está entre 0,5 y 5 mA.'), need(!!x && x.v > 1, 'V_CE > 1 V.')]; } },
  // ---------- retos extra
  { id: 'r10ma', title: 'Exactamente 10 mA', points: 80, par: 3, mode: 'dc', allowed: ['vdc', 'r', 'gnd', 'am'], conditions: ['10 mA por una resistencia (±2 %)'], statement: 'Consigue que por una resistencia circulen exactamente 10 mA.', hint: '$R=V/I$. Con 5 V necesitas 500 Ω; con 12 V, 1,2 kΩ.', explanation: 'Con la ley de Ohm $I=V/R$: elige R = V/10 mA.',
    check: (c) => { const rs = parts(c.doc, 'r'); const ok = c.sim && rs.some((p) => near(Math.abs(c.sim!.dc!.comps[p.id].i), 10e-3, 0.02)); return [need(parts(c.doc, 'vdc').length >= 1 && rs.length >= 1, 'Hay una fuente y una resistencia.'), simItem(c), need(!!ok, `Una resistencia tiene 10 mA ±2 %${c.sim && rs[0] ? ` (ahora ${fmt(Math.abs(c.sim.dc!.comps[rs[0].id].i), 'A')})` : ''}.`)]; } },
  { id: 'led-ok', title: 'LED encendido sin quemarlo', points: 90, par: 4, mode: 'dc', allowed: ['vdc', 'r', 'led', 'gnd'], conditions: ['LED ENCENDIDO', '5 mA ≤ I ≤ 25 mA'], statement: 'Enciende un LED con una corriente segura: entre 5 y 25 mA.', hint: '$R=(V_s-V_\\gamma)/I$. Con 5 V y Vγ = 2 V, 220 Ω dan 13,6 mA.', explanation: 'La resistencia limitadora fija la corriente: $I=(V_s-V_\\gamma)/R$. Sin ella el LED se destruye.',
    check: (c) => { const l = parts(c.doc, 'led')[0]; const x = c.sim && l ? c.sim.dc!.comps[l.id] : null; return [need(!!l, 'Hay un LED.'), need(parts(c.doc, 'r').length >= 1, 'Hay una resistencia limitadora.'), simItem(c), need(!!x && x.state === 'on', 'El LED está encendido.'), need(!!x && x.i >= 5e-3 && x.i <= 25e-3, `Corriente entre 5 y 25 mA${x ? ` (ahora ${fmt(x.i, 'A')})` : ''}.`)]; } },
  { id: 'rl-tau', title: 'RL con τ = 1 ms', points: 120, par: 4, mode: 'dc', allowed: ['vdc', 'r', 'l', 'gnd'], conditions: ['τ = L/R = 1 ms (±10 %)'], statement: 'Diseña un circuito RL con una constante de tiempo de 1 ms.', hint: '$\\tau=L/R$: con R = 100 Ω, L = 100 mH.', explanation: '$\\tau=L/R_{th}$. Con L = 100 mH y R = 100 Ω, τ = 1 ms.',
    check: (c) => { const ls = parts(c.doc, 'l'); let tau = NaN; if (c.sim && ls.length) { const e = c.nl.circuit.components.find((x) => x.id === ls[0].id)!; const R = seenResistance(c.nl.circuit, e.n[0], e.n[1], [e.id]); tau = Number(e.p.L) / R; } return [need(ls.length === 1, 'Hay un inductor.'), need(parts(c.doc, 'r').length >= 1 && parts(c.doc, 'vdc').length >= 1, 'Hay una fuente y una resistencia.'), simItem(c), need(isFinite(tau) && near(tau, 1e-3, 0.1), `τ ≈ 1 ms${isFinite(tau) ? ` (ahora ${fmt(tau, 's')})` : ''}.`)]; } },
  { id: 'bjt-sat', title: 'BJT en saturación', points: 140, par: 6, mode: 'dc', allowed: ['vdc', 'r', 'npn', 'gnd'], conditions: ['Transistor en SATURACIÓN', 'V_CE ≈ 0,2 V'], statement: 'Haz que un transistor NPN trabaje en saturación (como interruptor cerrado).', hint: 'Necesitas $I_B>I_{Csat}/\\beta$. Con V_CC = 5 V y R_C = 1 kΩ, R_B = 47 kΩ.', explanation: 'En saturación $\\beta I_B>I_{Csat}$: el transistor no puede dar tanta corriente y $V_{CE}=V_{CEsat}=0{,}2$ V.',
    check: (c) => { const q = parts(c.doc, 'npn')[0]; const x = c.sim && q ? c.sim.dc!.comps[q.id] : null; return [need(!!q, 'Hay un transistor NPN.'), simItem(c), need(!!x && x.state === 'sat', `El transistor está SATURADO${x ? ` (ahora: ${x.state})` : ''}.`), need(!!x && Math.abs(x.v - 0.2) < 0.05, 'V_CE ≈ 0,2 V.')]; } },
  { id: 'zener-reg', title: 'Regulador Zener de 5,1 V', points: 130, par: 5, mode: 'dc', allowed: ['vdc', 'r', 'zener', 'gnd'], conditions: ['Alimentación 12 V', 'Zener en ruptura', 'Carga a 5,1 V'], statement: 'Con una fuente de 12 V, regula 5,1 V sobre una resistencia de carga usando un Zener y una resistencia serie.', hint: 'R_s en serie con la fuente; el Zener (cátodo hacia arriba) y la carga en paralelo entre el nudo y tierra.', explanation: 'El Zener en ruptura fija $V_z$; la resistencia serie absorbe $V_i-V_z$ y fija $I_R$. Debe cumplirse $I_R>I_L$ para que $I_Z>0$.',
    check: (c) => { const z = parts(c.doc, 'zener')[0]; const x = c.sim && z ? c.sim.dc!.comps[z.id] : null; const rs = parts(c.doc, 'r'); const load = c.sim && rs.some((p) => near(Math.abs(c.sim!.dc!.comps[p.id].v), 5.1, 0.02)); return [need(!!z, 'Hay un diodo Zener.'), need(rs.length >= 2, 'Hay resistencia serie y resistencia de carga.'), simItem(c), need(!!x && x.state === 'zener', 'El Zener está en ruptura (regulando).'), need(!!load, 'Una resistencia (la carga) tiene 5,1 V ±2 %.')]; } },
  { id: 'res-1k', title: 'RLC resonante a 1 kHz', points: 160, par: 5, mode: 'ac', allowed: ['vac', 'r', 'l', 'c', 'gnd'], conditions: ['RLC con f₀ = 1 kHz (±5 %)', 'Fuente a la frecuencia de resonancia'], statement: 'Diseña un circuito RLC serie que esté en resonancia a 1 kHz, con la fuente AC ajustada a esa frecuencia.', hint: '$f_0=1/(2\\pi\\sqrt{LC})$. Por ejemplo L = 25,3 mH y C = 1 µF; fija la frecuencia de la fuente en 1000 Hz.', explanation: 'En resonancia $X_L=X_C$ y la corriente está en fase con la tensión. Para 1 kHz: $LC=1/(2\\pi f)^2=2{,}53\\cdot10^{-8}$.',
    check: (c) => { const l = parts(c.doc, 'l')[0], cc = parts(c.doc, 'c', 'cpol')[0], v = parts(c.doc, 'vac', 'gen')[0]; const f0 = l && cc ? 1 / (2 * Math.PI * Math.sqrt(+l.props.L * +cc.props.C)) : NaN; let phi = NaN;
      if (c.sim?.ac && v) { const sc = c.sim.ac.comps[v.id]; const iph = sc.phaseDeg.i + 180; phi = ((sc.phaseDeg.v - iph + 540) % 360) - 180; }
      return [need(!!l && !!cc && !!v && parts(c.doc, 'r').length >= 1, 'Hay fuente AC, R, L y C.'), need(isFinite(f0) && near(f0, 1000, 0.05), `f₀ de L y C está en 1 kHz ±5 %${isFinite(f0) ? ` (ahora ${fmt(f0, 'Hz')})` : ''}.`), need(!!v && near(+v.props.freq, 1000, 0.05), 'La fuente trabaja a ≈ 1 kHz.'), simItem(c), need(isFinite(phi) && Math.abs(phi) < 3, `Desfase ≈ 0° (en resonancia)${isFinite(phi) ? `: ahora ${phi.toFixed(1)}°` : ''}.`)]; } },
  { id: 'rect-filtro', title: 'Rectificador con rizado < 1 V', points: 160, par: 5, mode: 'tran', allowed: ['vac', 'dreal', 'r', 'c', 'gnd'], conditions: ['Rectificador de media onda con filtro', 'Rizado < 1 V', 'Pico > 8 V'], statement: 'Con una fuente senoidal de 10 V de pico y 50 Hz, construye un rectificador de media onda con filtro de condensador cuyo rizado sea menor de 1 V.', hint: 'Rizado ≈ $I\\,T/C$. Con 1 kΩ de carga (≈ 9 mA) y T = 20 ms, C ≥ 220 µF.', explanation: 'El condensador se carga en el pico y se descarga por la carga durante el resto del ciclo: $\\Delta V\\approx I\\,T/C$. Hace falta C grande.',
    check: (c) => { const d = parts(c.doc, 'dreal', 'd'); const rs = parts(c.doc, 'r'); let rip = NaN, pk = NaN; if (c.sim?.tran && rs.length) { const best = rs.map((p) => c.sim!.tran!.comps[p.id].v); const t = c.sim.tran.t; const m = measure(t.slice(Math.floor(t.length * 0.5)), best[0].slice(Math.floor(t.length * 0.5))); rip = Math.max(...best[0].slice(Math.floor(t.length * 0.5))) - Math.min(...best[0].slice(Math.floor(t.length * 0.5))); pk = m.vmax; }
      return [need(d.length >= 1 && parts(c.doc, 'vac').length >= 1, 'Hay fuente AC y diodo.'), need(parts(c.doc, 'c', 'cpol').length >= 1 && rs.length >= 1, 'Hay condensador de filtro y resistencia de carga.'), simItem(c), need(isFinite(pk) && pk > 8, `El pico de salida supera 8 V${isFinite(pk) ? ` (ahora ${fmt(pk, 'V')})` : ''}.`), need(isFinite(rip) && rip < 1, `El rizado es menor de 1 V${isFinite(rip) ? ` (ahora ${fmt(rip, 'V')})` : ''}.`)]; } },
];
export const taskById = (id: string) => TASKS.find((t) => t.id === id);
export const CHALLENGES = ['r10ma', 'diodo-on', 'led-ok', 'divisor', 'rc-tau', 'rl-tau', 'bjt-activa', 'bjt-sat', 'zener-reg', 'res-1k', 'rect-filtro'];
