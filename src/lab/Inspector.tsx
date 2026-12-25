import { useEffect, useState } from 'react';
import { DEF, Field } from './library';
import { fmt, parseEng } from './eng';
import { lab, useLab } from './store';
import { Part } from './model';
import { Netlist } from './netlist';

function NumField({ part, f }: { part: Part; f: Field }) {
  const cur = part.props[f.key]; const [txt, setTxt] = useState(String(cur ?? '')); const [bad, setBad] = useState(false);
  useEffect(() => { setTxt(String(cur ?? '')); setBad(false); }, [cur, part.id]);
  const apply = () => { const v = parseEng(txt); if (isNaN(v)) { setBad(true); return; } setBad(false); if (v !== cur) lab.setProps(part.id, { [f.key]: v }); };
  return (
    <label className="block"><span className="text-xs text-mute">{f.label}</span>
      <div className={`mt-0.5 flex items-center rounded-md border bg-panel2 ${bad ? 'border-bad' : 'border-line focus-within:border-accent'}`}>
        <input value={txt} onChange={(e) => setTxt(e.target.value)} onBlur={apply} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} spellCheck={false}
          className="w-full bg-transparent px-2 py-1 font-mono text-sm outline-none" aria-invalid={bad} />
        {f.unit && <span className="pr-2 text-xs text-mute">{f.unit}</span>}
      </div>
      {bad ? <span className="text-xs text-bad">Valor no válido (ejemplos: 4k7, 10u, 2.2e-3)</span> : typeof cur === 'number' && Math.abs(cur) >= 1e-12 && f.unit ? <span className="text-xs text-mute">= {fmt(cur, f.unit)}</span> : null}
    </label>
  );
}

export function Inspector({ netlist, detail }: { netlist: Netlist; detail?: React.ReactNode }) {
  const { doc, sel } = useLab();
  const part = sel.length === 1 ? doc.parts.find((p) => p.id === sel[0]) : undefined;
  const def = part && DEF.get(part.kind);
  return (
    <aside className="w-64 shrink-0 overflow-y-auto border-l border-line bg-panel p-3" aria-label="Propiedades">
      {part && def ? (
        <div className="space-y-3">
          <div><p className="text-xs uppercase tracking-wider text-mute">{def.name}</p>
            <label className="mt-1 block"><span className="text-xs text-mute">Nombre</span>
              <input defaultValue={String(part.props.ref)} key={part.id} onBlur={(e) => e.target.value.trim() && e.target.value !== part.props.ref && lab.setProps(part.id, { ref: e.target.value.trim() })}
                className="mt-0.5 w-full rounded-md border border-line bg-panel2 px-2 py-1 text-sm outline-none focus:border-accent" /></label></div>
          {def.fields.map((f) => f.type === 'select' ? (
            <label key={f.key} className="block"><span className="text-xs text-mute">{f.label}</span>
              <select value={String(part.props[f.key])} onChange={(e) => lab.setProps(part.id, { [f.key]: e.target.value })} className="mt-0.5 w-full rounded-md border border-line bg-panel2 px-2 py-1 text-sm outline-none focus:border-accent">
                {f.options!.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}</select></label>) : <NumField key={f.key + part.id} part={part} f={f} />)}
          <div className="border-t border-line pt-2 text-xs text-mute"><p className="mb-1 font-semibold text-ink">Terminales</p>
            {def.termNames.map((t, i) => <p key={i} className="flex justify-between"><span>{t}</span><span className="font-mono">{netlist.partNodes[part.id]?.[i] === '0' ? 'GND' : netlist.partNodes[part.id]?.[i] ?? '—'}</span></p>)}</div>
          {detail}
        </div>
      ) : (
        <div className="space-y-3 text-sm text-mute">
          <p className="text-xs font-semibold uppercase tracking-wider">{sel.length > 1 ? `${sel.length} elementos seleccionados` : 'Propiedades'}</p>
          <p>{sel.length > 1 ? 'Arrástralos para moverlos, R para girar, Supr para borrar.' : 'Selecciona un componente para editar sus valores.'}</p>
          <div className="border-t border-line pt-3"><p className="mb-1 font-semibold text-ink">Atajos</p>
            <ul className="space-y-0.5 text-xs"><li><kbd>R</kbd> girar · <kbd>Supr</kbd> borrar</li><li><kbd>W</kbd> cable · <kbd>S</kbd> seleccionar · <kbd>Esc</kbd> cancelar</li>
              <li><kbd>Ctrl</kbd>+<kbd>Z</kbd>/<kbd>Y</kbd> deshacer/rehacer</li><li><kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>V</kbd> copiar/pegar</li><li>Rueda: zoom · <kbd>Espacio</kbd>+arrastrar: desplazar</li>
              <li>Doble clic en un interruptor: abrir/cerrar</li><li>Arrastra desde un terminal para tirar un cable</li></ul></div>
        </div>
      )}
    </aside>
  );
}
