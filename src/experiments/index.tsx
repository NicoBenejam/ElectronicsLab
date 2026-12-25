import { ReactNode } from 'react';
/** Registro de visualizaciones y experimentos interactivos de las lecciones (se rellena en la Fase 5). */
const EXPERIMENTS: Record<string, () => ReactNode> = {};
const VISUALS: Record<string, () => ReactNode> = {};
export const hasExperiment = (id?: string) => !!id && id in EXPERIMENTS;
export const hasVisual = (id?: string) => !!id && id in VISUALS;
export const Experiment = ({ id }: { id: string }) => <>{EXPERIMENTS[id]?.()}</>;
export const Visual = ({ id }: { id: string }) => <>{VISUALS[id]?.()}</>;
export const registerExperiment = (id: string, f: () => ReactNode) => { EXPERIMENTS[id] = f; };
export const registerVisual = (id: string, f: () => ReactNode) => { VISUALS[id] = f; };
