import { Section, Route } from './router';
import { Icon, Logo } from '../ui/Icons';
export const NAV: { id: Section; label: string }[] = [
  { id: 'inicio', label: 'Inicio' }, { id: 'aprender', label: 'Aprender' }, { id: 'laboratorio', label: 'Laboratorio de circuitos' }, { id: 'ejercicios', label: 'Ejercicios' },
  { id: 'retos', label: 'Retos' }, { id: 'examenes', label: 'Exámenes' }, { id: 'formulario', label: 'Formulario' }, { id: 'progreso', label: 'Progreso' },
];
export function Sidebar({ route }: { route: Route }) {
  return (
    <nav aria-label="Secciones" className="flex w-16 shrink-0 flex-col border-r border-line bg-panel lg:w-60">
      <a href="#/inicio" className="flex h-14 items-center gap-2.5 border-b border-line px-4 lg:px-5"><Logo /><span className="hidden font-semibold tracking-tight lg:inline">Electronics Lab</span></a>
      <ul className="flex-1 space-y-0.5 p-2">
        {NAV.map((n) => {
          const active = route.section === n.id;
          return (
            <li key={n.id}>
              <a href={`#/${n.id}`} title={n.label} aria-current={active ? 'page' : undefined}
                className={`group flex items-center gap-3 rounded-md px-3 py-2 transition-colors ${active ? 'bg-accentSoft text-ink shadow-[inset_2px_0_0_var(--accent)]' : 'text-mute hover:bg-panel2 hover:text-ink'}`}>
                <span className={active ? 'text-accent' : ''}><Icon name={n.id} /></span><span className="hidden truncate lg:inline">{n.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
      <p className="hidden p-4 text-xs text-mute lg:block">Electrónica Básica · La Salle URL</p>
    </nav>
  );
}
