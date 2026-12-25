const P: Record<string, string> = {
  inicio: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  aprender: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h13',
  laboratorio: 'M3 12h4l2-5 3 10 3-8 2 3h4',
  ejercicios: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h9',
  retos: 'M12 3l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 16.6 6.7 19.5l1.1-6L3.4 9.3l6-.8z',
  examenes: 'M8 3h8l4 4v14H4V3zM8 11h8M8 15h8M8 7h4',
  formulario: 'M5 5h14M5 12h14M5 19h9M17 17l4 4M21 17l-4 4',
  progreso: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
};
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name] ?? ''} /></svg>;
}
export const Logo = () => (
  <svg width="26" height="26" viewBox="0 0 32 32" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 16h6l2-6 4 12 4-12 2 6h10" /></svg>
);
