import { Exercise, NumProblem, mulberry } from './types';
import { checkNumeric } from './check';
import { Step } from '../content/types';

export type Ans = string[] | number | null;
export interface QInst { ex: Exercise; seed: number; num?: NumProblem }
export interface Grade { frac: number; ok: boolean; notes: { text: string; tag?: string; good?: boolean }[]; explanation: string[]; solution?: Step[]; tag?: string }
export const makeQ = (ex: Exercise, seed = Math.floor(Math.random() * 1e9)): QInst => ({ ex, seed, num: ex.type === 'numeric' ? ex.gen(mulberry(seed)) : undefined });
export const emptyAns = (q: QInst): Ans => (q.ex.type === 'numeric' ? q.num!.answers.map(() => '') : null);
export const answered = (q: QInst, a: Ans) => (q.ex.type === 'numeric' ? Array.isArray(a) && a.some((x) => x.trim() !== '') : a !== null);

/** Corrige una respuesta. Para 'build' no aplica (se corrige en el laboratorio). */
export function grade(q: QInst, a: Ans): Grade {
  const ex = q.ex;
  if (ex.type === 'numeric') {
    const c = checkNumeric(q.num!, Array.isArray(a) ? a : []); const notes = c.notes.map((n) => ({ text: n.text, tag: n.tag }));
    return { frac: c.fraction, ok: c.allOk, notes, explanation: [], solution: q.num!.steps, tag: c.notes.find((n) => n.tag)?.tag ?? (c.allOk ? undefined : ex.tag) };
  }
  if (ex.type === 'test') { const ok = a === ex.quiz.correct; return { frac: ok ? 1 : 0, ok, notes: [], explanation: [ex.quiz.explanation], tag: ok ? undefined : ex.tag }; }
  if (ex.type === 'identify') { const ok = a === ex.correct; return { frac: ok ? 1 : 0, ok, notes: [], explanation: [ex.explanation], tag: ok ? undefined : ex.tag }; }
  if (ex.type === 'error') { const ok = a === ex.wrongIndex; return { frac: ok ? 1 : 0, ok, notes: [], explanation: [ex.explanation, ex.fix], tag: ok ? undefined : ex.tag }; }
  return { frac: 0, ok: false, notes: [], explanation: [] };
}
