import { useMemo, useState } from 'react';
import { FORMULAS } from '../content/formulas';
import { TOPICS } from '../content/topics';
import { Panel, H1 } from '../ui/Bits';
import { Tex, RichText } from '../ui/Math';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function Formulary({ initial }: { initial?: string }) {
  const [q, setQ] = useState(''); const [topic, setTopic] = useState(0); const [sel, setSel] = useState(initial ?? FORMULAS[0].id);
  const list = useMemo(() => { const n = norm(q.trim()); return FORMULAS.filter((f) => (!topic || f.topic === topic) && (!n || norm([f.name, f.when, f.tex, ...f.vars.map((v) => v.meaning + ' ' + v.sym + ' ' + v.unit)].join(' ')).includes(n))); }, [q, topic]);
  const f = FORMULAS.find((x) => x.id === sel) ?? list[0];
  return (
    <div className="mx-auto max-w-6xl">
      <H1 sub="Todas las fórmulas de los ocho temas, con la nomenclatura de tus apuntes.">Formulario</H1>
      <div className="mb-4 flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar: «potencia», «τ», «resonancia», «Thévenin»…" aria-label="Buscar fórmulas" className="min-w-[260px] flex-1 rounded-md border border-line bg-panel px-3 py-2 outline-none focus:border-accent" />
        <select value={topic} onChange={(e) => setTopic(+e.target.value)} aria-label="Filtrar por tema" className="rounded-md border border-line bg-panel px-3 py-2"><option value={0}>Todos los temas</option>{TOPICS.map((t) => <option key={t.n} value={t.n}>Tema {t.n} · {t.title}</option>)}</select>
      </div>
      <div className="grid gap-4 md:grid-cols-5">
        <Panel className="max-h-[70vh] overflow-y-auto p-2 md:col-span-2">
          {list.length === 0 && <p className="p-3 text-mute">Sin resultados para «{q}».</p>}
          {TOPICS.filter((t) => list.some((x) => x.topic === t.n)).map((t) => (
            <div key={t.n} className="mb-2"><p className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-mute">Tema {t.n} · {t.title}</p>
              {list.filter((x) => x.topic === t.n).map((x) => <button key={x.id} onClick={() => setSel(x.id)} className={`block w-full rounded-md px-2 py-1.5 text-left text-sm ${sel === x.id ? 'bg-accentSoft text-ink' : 'text-mute hover:bg-panel2 hover:text-ink'}`}>{x.name}</button>)}</div>))}
        </Panel>
        {f && <Panel className="p-5 md:col-span-3">
          <p className="font-mono text-xs text-accent">TEMA {f.topic}</p><h2 className="text-lg font-semibold">{f.name}</h2>
          <div className="my-3 rounded-md bg-panel2 p-4 text-lg"><Tex tex={f.tex} block /></div>
          <table className="w-full text-sm"><thead className="text-left text-xs text-mute"><tr><th>Variable</th><th>Significado</th><th className="text-right">Unidad</th></tr></thead>
            <tbody>{f.vars.map((v) => <tr key={v.sym} className="border-t border-line"><td className="py-1"><Tex tex={v.sym} /></td><td>{v.meaning}</td><td className="text-right font-mono text-volt">{v.unit}</td></tr>)}</tbody></table>
          <p className="mt-3 text-sm"><b>Cuándo se usa: </b><span className="text-mute"><RichText text={f.when} /></span></p>
          {f.example && <div className="mt-4 rounded-md border border-line p-3"><p className="text-xs font-semibold uppercase tracking-wider text-mute">Ejemplo resuelto</p><p className="mt-1">{f.example.statement}</p>{f.example.steps.map((s, i) => <Tex key={i} tex={s.tex!} block />)}</div>}
        </Panel>}
      </div>
    </div>
  );
}
