import { ReactNode } from 'react';
import { Pt, Props } from './model';
import { fmt } from './eng';

export interface Field { key: string; label: string; unit?: string; type?: 'num' | 'select'; options?: { v: string; label: string }[]; hint?: string }
export interface Def {
  kind: string; name: string; category: 'Básicos' | 'Pasivos' | 'Semiconductores' | 'Instrumentación'; prefix: string;
  terminals: Pt[]; termNames: string[]; fields: Field[]; defaults: Props;
  symbol: (p: Props, st?: SymState) => ReactNode; valueLabel?: (p: Props) => string;
}
/** Estado visual que la simulación puede aportar al símbolo */
export interface SymState { current?: number; on?: boolean; region?: string; charge?: number; energized?: boolean }
const S = { stroke: 'currentColor', strokeWidth: 2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const lead = (a: number, b: number) => <path d={`M${a} 0H${b}`} {...S} />;
const two: Pt[] = [{ x: -2, y: 0 }, { x: 2, y: 0 }];
const ab = ['a', 'b'];

export const DEFS: Def[] = [
  { kind: 'gnd', name: 'Tierra (GND)', category: 'Básicos', prefix: 'GND', terminals: [{ x: 0, y: 0 }], termNames: ['GND'], fields: [], defaults: {},
    symbol: () => <g {...S}><path d="M0 0V10M-14 10H14M-9 16H9M-4 22H4" /></g> },
  { kind: 'r', name: 'Resistencia', category: 'Básicos', prefix: 'R', terminals: two, termNames: ab,
    fields: [{ key: 'R', label: 'Resistencia', unit: 'Ω' }, { key: 'tol', label: 'Tolerancia', unit: '%' }, { key: 'P', label: 'Potencia nominal', unit: 'W' }, { key: 'Vmax', label: 'Tensión máxima', unit: 'V' }],
    defaults: { R: 1000, tol: 5, P: 0.25, Vmax: 250 }, valueLabel: (p) => fmt(+p.R, 'Ω'),
    symbol: () => <g>{lead(-40, -26)}<path d="M-26 0L-22-8L-14 8L-6-8L2 8L10-8L18 8L22 0" {...S} />{lead(22, 40)}</g> },
  { kind: 'vdc', name: 'Fuente de tensión DC', category: 'Básicos', prefix: 'V', terminals: two, termNames: ['+', '−'],
    fields: [{ key: 'V', label: 'Tensión', unit: 'V' }, { key: 'pol', label: 'Polaridad', type: 'select', options: [{ v: '1', label: '+ a la izquierda' }, { v: '-1', label: '+ a la derecha (invertida)' }] }],
    defaults: { V: 5, pol: '1' }, valueLabel: (p) => fmt(+p.V, 'V'),
    symbol: (p) => { const f = String(p.pol) === '-1' ? -1 : 1; return <g>{lead(-40, -4 * f)}{lead(4 * f, 40)}<path d={`M${-4 * f} -14V14M${4 * f} -7V7`} {...S} /><text x={-14 * f} y={-8} fontSize="11" fill="currentColor" textAnchor="middle">+</text></g>; } },
  { kind: 'idc', name: 'Fuente de corriente DC', category: 'Básicos', prefix: 'I', terminals: two, termNames: ['a', 'b'],
    fields: [{ key: 'I', label: 'Corriente', unit: 'A' }, { key: 'pol', label: 'Sentido', type: 'select', options: [{ v: '1', label: 'de izquierda a derecha' }, { v: '-1', label: 'de derecha a izquierda' }] }],
    defaults: { I: 0.001, pol: '1' }, valueLabel: (p) => fmt(+p.I, 'A'),
    symbol: (p) => { const f = String(p.pol) === '-1' ? -1 : 1; return <g>{lead(-40, -14)}{lead(14, 40)}<circle r="14" {...S} /><path d={`M${-8 * f} 0H${8 * f}M${3 * f} -5L${8 * f} 0L${3 * f} 5`} {...S} /></g>; } },
  { kind: 'vac', name: 'Fuente de tensión AC', category: 'Básicos', prefix: 'VS', terminals: two, termNames: ['+', '−'],
    fields: [{ key: 'amp', label: 'Amplitud (pico)', unit: 'V' }, { key: 'freq', label: 'Frecuencia', unit: 'Hz' }, { key: 'phase', label: 'Fase', unit: '°' }, { key: 'offset', label: 'Offset DC', unit: 'V' },
      { key: 'wave', label: 'Señal', type: 'select', options: [{ v: 'sin', label: 'Sinusoidal' }, { v: 'square', label: 'Cuadrada' }] }],
    defaults: { amp: 5, freq: 1000, phase: 0, offset: 0, wave: 'sin' }, valueLabel: (p) => `${fmt(+p.amp, 'V')} · ${fmt(+p.freq, 'Hz')}`,
    symbol: () => <g>{lead(-40, -14)}{lead(14, 40)}<circle r="14" {...S} /><path d="M-8 0C-5-8-1-8 0 0S5 8 8 0" {...S} /></g> },
  { kind: 'gen', name: 'Generador de señales', category: 'Instrumentación', prefix: 'GS', terminals: two, termNames: ['+', '−'],
    fields: [{ key: 'amp', label: 'Amplitud (pico)', unit: 'V' }, { key: 'freq', label: 'Frecuencia', unit: 'Hz' }, { key: 'phase', label: 'Fase', unit: '°' }, { key: 'offset', label: 'Offset DC', unit: 'V' },
      { key: 'wave', label: 'Señal', type: 'select', options: [{ v: 'sin', label: 'Sinusoidal' }, { v: 'square', label: 'Cuadrada' }] }, { key: 'duty', label: 'Ciclo de trabajo (cuadrada)', unit: '0–1' }],
    defaults: { amp: 1, freq: 1000, phase: 0, offset: 0, wave: 'sin', duty: 0.5 }, valueLabel: (p) => `${fmt(+p.amp, 'V')} · ${fmt(+p.freq, 'Hz')}`,
    symbol: () => <g>{lead(-40, -18)}{lead(18, 40)}<rect x="-18" y="-14" width="36" height="28" rx="3" {...S} /><path d="M-11 4Q-6-8-1 0T9-3" {...S} /></g> },
  { kind: 'sw', name: 'Interruptor', category: 'Básicos', prefix: 'SW', terminals: two, termNames: ab,
    fields: [{ key: 'closed', label: 'Estado', type: 'select', options: [{ v: '1', label: 'Cerrado' }, { v: '0', label: 'Abierto' }, { v: 't', label: 'Temporizado (transitorio)' }] }, { key: 'tOn', label: 'Cierra en t =', unit: 's' }, { key: 'tOff', label: 'Abre en t =', unit: 's' }],
    defaults: { closed: '1', tOn: 0, tOff: 1e9 }, valueLabel: (p) => (String(p.closed) === '1' ? 'cerrado' : String(p.closed) === 't' ? 'temporizado' : 'abierto'),
    symbol: (p) => <g>{lead(-40, -14)}{lead(14, 40)}<circle cx="-14" r="2.5" fill="currentColor" /><circle cx="14" r="2.5" fill="currentColor" /><path d={String(p.closed) === '1' ? 'M-14 0L14 0' : 'M-14 0L10 -14'} {...S} /></g> },
  { kind: 'c', name: 'Condensador', category: 'Pasivos', prefix: 'C', terminals: two, termNames: ab,
    fields: [{ key: 'C', label: 'Capacidad', unit: 'F' }, { key: 'Vr', label: 'Tensión nominal', unit: 'V' }, { key: 'v0', label: 'Tensión inicial (carga)', unit: 'V' }],
    defaults: { C: 1e-6, Vr: 50, v0: 0 }, valueLabel: (p) => fmt(+p.C, 'F'),
    symbol: (_p, st) => <g>{lead(-40, -5)}{lead(5, 40)}<path d="M-5 -14V14M5 -14V14" {...S} />{st?.charge !== undefined && <rect x="-4" y={14 - 28 * Math.min(1, Math.max(0, st.charge))} width="8" height={28 * Math.min(1, Math.max(0, st.charge))} fill="var(--volt)" opacity=".55" stroke="none" />}</g> },
  { kind: 'cpol', name: 'Condensador polarizado', category: 'Pasivos', prefix: 'C', terminals: two, termNames: ['+', '−'],
    fields: [{ key: 'C', label: 'Capacidad', unit: 'F' }, { key: 'Vr', label: 'Tensión nominal', unit: 'V' }, { key: 'v0', label: 'Tensión inicial (carga)', unit: 'V' }],
    defaults: { C: 1e-5, Vr: 25, v0: 0 }, valueLabel: (p) => fmt(+p.C, 'F'),
    symbol: () => <g>{lead(-40, -5)}{lead(7, 40)}<path d="M-5 -14V14" {...S} /><path d="M10 -14Q4 0 10 14" {...S} /><text x="-16" y="-10" fontSize="12" fill="currentColor" textAnchor="middle">+</text></g> },
  { kind: 'l', name: 'Inductor', category: 'Pasivos', prefix: 'L', terminals: two, termNames: ab,
    fields: [{ key: 'L', label: 'Inductancia', unit: 'H' }, { key: 'i0', label: 'Corriente inicial', unit: 'A' }],
    defaults: { L: 0.01, i0: 0 }, valueLabel: (p) => fmt(+p.L, 'H'),
    symbol: (_p, st) => <g>{lead(-40, -24)}{(st?.charge ?? 0) > 0.01 && <g stroke="var(--volt)" strokeWidth="1.6" fill="none" opacity={0.25 + 0.75 * (st?.charge ?? 0)}><path d="M-22 -9Q0 -30 22 -9" /><path d="M-22 9Q0 30 22 9" /><path d="M-16 -9Q0 -22 16 -9" opacity=".6" /><path d="M-16 9Q0 22 16 9" opacity=".6" /></g>}<path d="M-24 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0" {...S} />{lead(24, 40)}</g> },
  { kind: 'd', name: 'Diodo ideal', category: 'Semiconductores', prefix: 'D', terminals: two, termNames: ['A', 'K'], fields: [], defaults: { Vg: 0, Rf: 0 },
    symbol: (_p, st) => <g>{lead(-40, -8)}{lead(10, 40)}<path d="M-8 -12V12L10 0Z" {...S} fill={st?.on ? 'var(--amp)' : 'none'} fillOpacity=".35" /><path d="M10 -12V12" {...S} /></g> },
  { kind: 'dreal', name: 'Diodo real', category: 'Semiconductores', prefix: 'D', terminals: two, termNames: ['A', 'K'],
    fields: [{ key: 'Vg', label: 'Tensión de codo Vγ', unit: 'V' }, { key: 'Rf', label: 'Resistencia directa Rf', unit: 'Ω' }, { key: 'Rr', label: 'Resistencia inversa Rr', unit: 'Ω' }],
    defaults: { Vg: 0.7, Rf: 0, Rr: 1e9 }, valueLabel: (p) => `Vγ=${fmt(+p.Vg, 'V')}`,
    symbol: (_p, st) => <g>{lead(-40, -8)}{lead(10, 40)}<path d="M-8 -12V12L10 0Z" {...S} fill={st?.on ? 'var(--amp)' : 'none'} fillOpacity=".35" /><path d="M10 -12V12" {...S} /></g> },
  { kind: 'zener', name: 'Diodo Zener', category: 'Semiconductores', prefix: 'DZ', terminals: two, termNames: ['A', 'K'],
    fields: [{ key: 'Vz', label: 'Tensión Zener Vz', unit: 'V' }, { key: 'rz', label: 'Resistencia Zener rz', unit: 'Ω' }, { key: 'Vg', label: 'Vγ (directa)', unit: 'V' }, { key: 'Rf', label: 'Rf (directa)', unit: 'Ω' }],
    defaults: { Vz: 5.1, rz: 0, Vg: 0.7, Rf: 0, Rr: 1e9 }, valueLabel: (p) => `Vz=${fmt(+p.Vz, 'V')}`,
    symbol: (_p, st) => <g>{lead(-40, -8)}{lead(10, 40)}<path d="M-8 -12V12L10 0Z" {...S} fill={st?.on ? 'var(--amp)' : 'none'} fillOpacity=".35" /><path d="M6 -16L10 -12V12L14 16" {...S} /></g> },
  { kind: 'led', name: 'LED', category: 'Semiconductores', prefix: 'LED', terminals: two, termNames: ['A', 'K'],
    fields: [{ key: 'Vg', label: 'Tensión directa Vγ', unit: 'V' }, { key: 'Rf', label: 'Resistencia directa Rf', unit: 'Ω' }, { key: 'color', label: 'Color', type: 'select', options: [{ v: 'red', label: 'Rojo' }, { v: 'green', label: 'Verde' }, { v: 'blue', label: 'Azul' }, { v: 'amber', label: 'Ámbar' }] }],
    defaults: { Vg: 2, Rf: 0, Rr: 1e9, color: 'red' }, valueLabel: (p) => `Vγ=${fmt(+p.Vg, 'V')}`,
    symbol: (p, st) => { const col = ({ red: '#ff5a5a', green: '#4cc38a', blue: '#5aa2ff', amber: '#f2b04a' } as Record<string, string>)[String(p.color)] ?? '#ff5a5a'; const glow = st?.on ? Math.min(1, 0.35 + Math.abs(st.current ?? 0) * 40) : 0;
      return <g>{lead(-40, -8)}{lead(10, 40)}<path d="M-8 -12V12L10 0Z" {...S} fill={col} fillOpacity={glow} /><path d="M10 -12V12" {...S} />{st?.on && <circle cx="-2" cy="0" r="22" fill={col} opacity={glow * 0.25} stroke="none" />}<path d="M2 -16L10 -26M7 -14L15 -24" {...S} strokeWidth={1.4} /></g>; } },
  ...(['npn', 'pnp'] as const).map((pol): Def => ({ kind: pol, name: `Transistor ${pol.toUpperCase()}`, category: 'Semiconductores', prefix: 'Q', terminals: [{ x: 1, y: -2 }, { x: -2, y: 0 }, { x: 1, y: 2 }], termNames: ['C', 'B', 'E'],
    fields: [{ key: 'beta', label: 'Ganancia β', unit: '' }, { key: 'Vbe', label: 'VBE (conducción)', unit: 'V' }, { key: 'Vbesat', label: 'VBE en saturación', unit: 'V' }, { key: 'Vcesat', label: 'VCE de saturación', unit: 'V' }],
    defaults: { pol, beta: 100, Vbe: 0.7, Vbesat: 0.8, Vcesat: 0.2 }, valueLabel: (p) => `β=${p.beta}`,
    symbol: (_p, st) => <g><circle cx="4" r="30" {...S} strokeWidth={1.2} opacity=".5" fill={st?.region === 'sat' ? 'var(--amp)' : st?.region === 'active' ? 'var(--accent)' : 'none'} fillOpacity=".12" />{lead(-40, -10)}<path d="M-10 -18V18M-10 -8L20 -26V-40M-10 8L20 26V40" {...S} />
      {pol === 'npn' ? <path d="M12 21L20 26L14 33" {...S} /> : <path d="M-4 9.5L-8 18L1 16" {...S} />}</g> })),
  { kind: 'vm', name: 'Voltímetro', category: 'Instrumentación', prefix: 'VM', terminals: two, termNames: ['+', '−'], fields: [{ key: 'Rin', label: 'Resistencia interna', unit: 'Ω' }], defaults: { Rin: 1e7 },
    symbol: () => <g>{lead(-40, -16)}{lead(16, 40)}<circle r="16" {...S} /><text y="5" fontSize="15" fontWeight="600" textAnchor="middle" fill="currentColor">V</text></g> },
  { kind: 'am', name: 'Amperímetro', category: 'Instrumentación', prefix: 'AM', terminals: two, termNames: ['+', '−'], fields: [], defaults: {},
    symbol: () => <g>{lead(-40, -16)}{lead(16, 40)}<circle r="16" {...S} /><text y="5" fontSize="15" fontWeight="600" textAnchor="middle" fill="currentColor">A</text></g> },
  { kind: 'om', name: 'Óhmetro', category: 'Instrumentación', prefix: 'OM', terminals: two, termNames: ab, fields: [], defaults: {},
    symbol: () => <g>{lead(-40, -16)}{lead(16, 40)}<circle r="16" {...S} /><text y="5" fontSize="15" fontWeight="600" textAnchor="middle" fill="currentColor">Ω</text></g> },
  { kind: 'scope', name: 'Osciloscopio', category: 'Instrumentación', prefix: 'OSC', terminals: [{ x: -3, y: -1 }, { x: -3, y: 1 }], termNames: ['CH1', 'CH2'],
    fields: [{ key: 'tdiv', label: 'Base de tiempos', unit: 's/div' }, { key: 'vdiv1', label: 'CH1 voltios/div', unit: 'V' }, { key: 'vdiv2', label: 'CH2 voltios/div', unit: 'V' }],
    defaults: { tdiv: 0.0005, vdiv1: 1, vdiv2: 1 },
    symbol: () => <g><path d="M-60 -20H-40M-60 20H-40" {...S} /><rect x="-40" y="-34" width="80" height="68" rx="5" {...S} /><rect x="-32" y="-26" width="64" height="40" rx="2" fill="#07210f" stroke="currentColor" strokeWidth="1" /><path d="M-30 -6Q-22-24-14-6T2-6T18-6T30-6" fill="none" stroke="#7CFC9A" strokeWidth="1.5" /><circle cx="-18" cy="24" r="3" {...S} strokeWidth={1.2} /><circle cx="0" cy="24" r="3" {...S} strokeWidth={1.2} /></g> },
];
export const DEF = new Map(DEFS.map((d) => [d.kind, d]));
export const terminalsOf = (kind: string): Pt[] => DEF.get(kind)?.terminals ?? [];
export const CATEGORIES = ['Básicos', 'Pasivos', 'Semiconductores', 'Instrumentación'] as const;
