import { useSyncExternalStore } from 'react';

export interface Attempt { id: string; kind: 'exercise' | 'exam' | 'challenge'; topic: number; ok: boolean; ts: number; tag?: string }
export interface ExamRecord { ts: number; grade: number; topics: number[]; correct: number; total: number; byTopic: Record<number, [number, number]> }
export interface ProgressState {
  lessons: Record<string, number>;          // id -> timestamp completada
  exDone: Record<string, number>;           // ejercicios resueltos (id -> timestamp)
  attempts: Attempt[];
  challenges: Record<string, { score: number; ts: number }>;
  exams: ExamRecord[];
  mistakes: Record<string, number>;         // etiqueta de error frecuente -> nº
  activity: { ts: number; text: string; href?: string }[];
}
const KEY = 'electronics-lab:v1';
const empty = (): ProgressState => ({ lessons: {}, exDone: {}, attempts: [], challenges: {}, exams: [], mistakes: {}, activity: [] });
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** Lee los datos guardados validando su forma: unos datos dañados o antiguos nunca deben impedir el arranque */
function load(): ProgressState {
  const d = empty();
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return d; const j = JSON.parse(raw); if (!isObj(j)) return d;
    if (isObj(j.lessons)) d.lessons = j.lessons as ProgressState['lessons']; if (isObj(j.exDone)) d.exDone = j.exDone as ProgressState['exDone'];
    if (isObj(j.challenges)) d.challenges = j.challenges as ProgressState['challenges']; if (isObj(j.mistakes)) d.mistakes = j.mistakes as ProgressState['mistakes'];
    if (Array.isArray(j.attempts)) d.attempts = j.attempts.filter((a) => isObj(a) && typeof a.topic === 'number') as unknown as Attempt[];
    if (Array.isArray(j.exams)) d.exams = j.exams.filter((e) => isObj(e) && typeof e.grade === 'number') as unknown as ExamRecord[];
    if (Array.isArray(j.activity)) d.activity = j.activity.filter((a) => isObj(a) && typeof a.text === 'string') as ProgressState['activity'];
  } catch { /* almacenamiento no disponible o JSON dañado */ }
  return d;
}
let state: ProgressState = load();
const subs = new Set<() => void>();
function commit(next: ProgressState) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sin persistencia */ }
  subs.forEach((f) => f());
}
const log = (s: ProgressState, text: string, href?: string) => ({ ...s, activity: [{ ts: Date.now(), text, href }, ...s.activity].slice(0, 30) });

export const progress = {
  get: () => state,
  subscribe: (f: () => void) => { subs.add(f); return () => subs.delete(f); },
  completeLesson(id: string, title: string) { if (!state.lessons[id]) commit(log({ ...state, lessons: { ...state.lessons, [id]: Date.now() } }, `Lección completada: ${title}`, `#/aprender/${id}`)); },
  markExercise(id: string, title: string) { if (!state.exDone[id]) commit(log({ ...state, exDone: { ...state.exDone, [id]: Date.now() } }, `Ejercicio resuelto: ${title}`, `#/ejercicios/${id}`)); },
  recordAttempt(a: Omit<Attempt, 'ts'>, label?: string) {
    let s: ProgressState = { ...state, attempts: [...state.attempts, { ...a, ts: Date.now() }].slice(-2000) };
    if (!a.ok && a.tag) s = { ...s, mistakes: { ...s.mistakes, [a.tag]: (s.mistakes[a.tag] ?? 0) + 1 } };
    commit(label ? log(s, label) : s);
  },
  completeChallenge(id: string, score: number, title: string) {
    const prev = state.challenges[id]; if (prev && prev.score >= score) return;
    commit(log({ ...state, challenges: { ...state.challenges, [id]: { score, ts: Date.now() } } }, `Reto superado: ${title} (${score} pts)`, '#/retos'));
  },
  recordExam(e: ExamRecord) { commit(log({ ...state, exams: [...state.exams, e] }, `Examen realizado: ${e.grade.toFixed(1)}/10`, '#/examenes')); },
  reset() { commit(empty()); },
  exportJSON: () => JSON.stringify(state, null, 2),
  importJSON(txt: string) { const d = JSON.parse(txt); if (typeof d !== 'object' || !d || !('lessons' in d)) throw new Error('Archivo no válido'); { const keep = JSON.stringify(d); localStorage.setItem(KEY, keep); state = load(); subs.forEach((f) => f()); } },
};
export function useProgress(): ProgressState { return useSyncExternalStore(progress.subscribe, progress.get); }

export function topicStats(s: ProgressState, topic: number, lessonIds: string[]) {
  const done = lessonIds.filter((l) => s.lessons[l]).length;
  const at = s.attempts.filter((a) => a.topic === topic);
  return { lessonsDone: done, lessonsTotal: lessonIds.length, attempts: at.length, hit: at.filter((a) => a.ok).length };
}
