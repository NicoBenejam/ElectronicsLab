import { useEffect, useState } from 'react';
export type Section = 'inicio' | 'aprender' | 'laboratorio' | 'ejercicios' | 'retos' | 'examenes' | 'formulario' | 'progreso';
export interface Route { section: Section; parts: string[] }
const SECTIONS: Section[] = ['inicio', 'aprender', 'laboratorio', 'ejercicios', 'retos', 'examenes', 'formulario', 'progreso'];
export function parse(hash: string): Route {
  const [first, ...rest] = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { section: (SECTIONS as string[]).includes(first) ? (first as Section) : 'inicio', parts: rest };
}
export function useRoute(): Route {
  const [r, setR] = useState(() => parse(location.hash));
  useEffect(() => { const f = () => setR(parse(location.hash)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r;
}
export const go = (path: string) => { location.hash = path; };
