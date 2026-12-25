import { CATEGORIES, DEFS } from './library';
import { lab, useLab } from './store';

export function Palette({ allowed }: { allowed?: string[] }) {
  const { placing } = useLab();
  return (
    <aside className="flex w-36 shrink-0 flex-col lg:w-52 overflow-y-auto border-r border-line bg-panel p-2" aria-label="Biblioteca de componentes">
      {CATEGORIES.map((cat) => (
        (!allowed || DEFS.some((d) => d.category === cat && allowed.includes(d.kind))) && <div key={cat} className="mb-3">
          <h3 className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-mute">{cat}</h3>
          <div className="grid grid-cols-1 gap-1.5 lg:grid-cols-2">
            {DEFS.filter((d) => d.category === cat && (!allowed || allowed.includes(d.kind))).map((d) => (
              <button key={d.kind} draggable onDragStart={(e) => { e.dataTransfer.setData('text/kind', d.kind); e.dataTransfer.effectAllowed = 'copy'; }}
                onClick={() => lab.setPlacing(placing === d.kind ? null : d.kind)} title={`${d.name} — clic para colocar, o arrástralo al lienzo`}
                className={`flex flex-col items-center gap-0.5 rounded-md border px-1 py-1.5 text-[11px] leading-tight transition-colors ${placing === d.kind ? 'border-accent bg-accentSoft' : 'border-line hover:border-mute'}`}>
                <svg viewBox="-64 -44 128 88" width="64" height="44" style={{ color: 'var(--ink)' }} aria-hidden="true"><g transform={d.kind === 'scope' ? 'scale(.8)' : d.kind === 'npn' || d.kind === 'pnp' ? 'scale(.9)' : ''}>{d.symbol(d.defaults)}</g></svg>
                <span className="text-center">{d.name}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </aside>
  );
}
