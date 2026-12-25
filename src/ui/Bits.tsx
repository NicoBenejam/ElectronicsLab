import { ReactNode } from 'react';
export const Panel = ({ children, className = '' }: { children: ReactNode; className?: string }) => <section className={`rounded-lg border border-line bg-panel ${className}`}>{children}</section>;
export const H1 = ({ children, sub }: { children: ReactNode; sub?: string }) => (
  <header className="mb-6"><h1 className="text-2xl font-semibold tracking-tight">{children}</h1>{sub && <p className="mt-1 text-mute">{sub}</p>}</header>);
export function Bar({ value, className = '' }: { value: number; className?: string }) {
  return <div className={`h-1.5 w-full overflow-hidden rounded-full bg-line ${className}`} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.round(value * 100)}%` }} /></div>;
}
export const Pending = ({ title, phase, children }: { title: string; phase: string; children?: ReactNode }) => (
  <Panel className="p-8"><p className="text-sm uppercase tracking-wider text-mute">{phase}</p><h2 className="mt-1 text-xl font-semibold">{title}</h2>{children && <div className="mt-3 text-mute">{children}</div>}</Panel>);
