import { Quiz, Step } from '../content/types';
import { Doc } from '../lab/model';
export type Level = 'basico' | 'intermedio' | 'avanzado';
export const LEVELS: { id: Level; label: string }[] = [{ id: 'basico', label: 'Básico' }, { id: 'intermedio', label: 'Intermedio' }, { id: 'avanzado', label: 'Avanzado' }];
export interface NumAnswer { label: string; unit: string; value: number; tol?: number }
export interface Wrong { idx: number; value: number; why: string; tag: string }
export interface Chart { series: { pts: [number, number][]; color: string }[]; xu: string; yu: string; vlines?: { x: number; label: string }[] }
export interface NumProblem { statement: string; answers: NumAnswer[]; steps: Step[]; hint: string; wrong?: Wrong[]; figure?: Doc; chart?: Chart }
export type Rnd = () => number;
interface Base { id: string; topic: number; level: Level; title: string; tag: string }
export type Exercise = Base & (
  | { type: 'test'; quiz: Quiz }
  | { type: 'numeric'; gen: (r: Rnd) => NumProblem }
  | { type: 'identify'; symbol: string; options: string[]; correct: number; explanation: string }
  | { type: 'error'; statement: string; steps: string[]; wrongIndex: number; explanation: string; fix: string }
  | { type: 'build'; taskId: string });
export const TYPE_LABEL: Record<string, string> = { test: 'Test', numeric: 'Problema', identify: 'Identificar', error: 'Detectar el error', build: 'Construir en el laboratorio' };
export const mulberry = (seed: number): Rnd => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
