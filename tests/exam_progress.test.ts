import { describe, it, expect, beforeEach, vi } from 'vitest';
import { buildExam, examGrade } from '../src/pages/Exams';
import { progress, topicStats } from '../src/store/progress';
import { BANK } from '../src/exercises/bank';

describe('Generador de exámenes', () => {
  const cfg = { topics: [1, 2, 3, 4, 5, 6, 7, 8], levels: ['basico', 'intermedio', 'avanzado'], count: 12, minutes: 30, guided: false, calcFirst: true };
  it('respeta el nº de preguntas, los temas y la dificultad; sin ejercicios de construcción', () => {
    const qs = buildExam(cfg); expect(qs).toHaveLength(12); expect(qs.every((q) => q.ex.type !== 'build')).toBe(true);
    const q2 = buildExam({ ...cfg, topics: [4], levels: ['basico'], count: 3 }); expect(q2.every((q) => q.ex.topic === 4 && q.ex.level === 'basico')).toBe(true);
  });
  it('estilo universidad: mayoría de problemas de cálculo', () => { const qs = buildExam(cfg); expect(qs.filter((q) => q.ex.type === 'numeric').length).toBeGreaterThanOrEqual(6); });
  it('no repite ejercicios dentro del mismo examen', () => { const qs = buildExam({ ...cfg, count: 20 }); expect(new Set(qs.map((q) => q.ex.id)).size).toBe(qs.length); });
  it('nota: todo bien = 10, todo en blanco = 0, mitad = 5', () => {
    const qs = buildExam({ ...cfg, count: 6 }); const right = qs.map((q) => (q.ex.type === 'numeric' ? q.num!.answers.map((a) => String(a.value)) : q.ex.type === 'test' ? q.ex.quiz.correct : q.ex.type === 'identify' ? q.ex.correct : q.ex.type === 'error' ? q.ex.wrongIndex : null));
    expect(examGrade(qs, right).note).toBeCloseTo(10, 5); expect(examGrade(qs, qs.map(() => null)).note).toBe(0);
    const half = right.map((r, i) => (i < 3 ? r : null)); expect(examGrade(qs, half).note).toBeCloseTo(5, 5);
  });
});
describe('Progreso persistente', () => {
  beforeEach(() => { progress.reset(); localStorage.clear(); });
  it('guarda lecciones, intentos, errores frecuentes y se recupera de localStorage', () => {
    progress.completeLesson('t1-ohm', 'Ley de Ohm'); progress.recordAttempt({ id: 'ex:a', kind: 'exercise', topic: 1, ok: false, tag: 'Serie/paralelo confundidos' }); progress.recordAttempt({ id: 'ex:b', kind: 'exercise', topic: 1, ok: true });
    const s = progress.get(); expect(s.lessons['t1-ohm']).toBeTruthy(); expect(s.mistakes['Serie/paralelo confundidos']).toBe(1); expect(topicStats(s, 1, ['t1-ohm'])).toMatchObject({ attempts: 2, hit: 1, lessonsDone: 1 });
    const raw = JSON.parse(localStorage.getItem('electronics-lab:v1')!); expect(raw.lessons['t1-ohm']).toBeTruthy(); expect(raw.attempts).toHaveLength(2);
  });
  it('retos: sólo se guarda la mejor puntuación; exámenes y actividad', () => {
    progress.completeChallenge('r10ma', 100, 'x'); progress.completeChallenge('r10ma', 80, 'x'); expect(progress.get().challenges.r10ma.score).toBe(100); progress.completeChallenge('r10ma', 125, 'x'); expect(progress.get().challenges.r10ma.score).toBe(125);
    progress.recordExam({ ts: 1, grade: 7.5, topics: [1], correct: 3, total: 4, byTopic: { 1: [3, 4] } }); expect(progress.get().exams).toHaveLength(1); expect(progress.get().activity.length).toBeGreaterThan(0);
  });
  it('exportar e importar una copia; rechazar archivos no válidos', () => {
    progress.markExercise('t1-n-ohm', 'Ley de Ohm'); const txt = progress.exportJSON(); progress.reset(); expect(progress.get().exDone['t1-n-ohm']).toBeUndefined(); progress.importJSON(txt); expect(progress.get().exDone['t1-n-ohm']).toBeTruthy();
    expect(() => progress.importJSON('{"x":1}')).toThrow(); expect(() => progress.importJSON('no json')).toThrow();
  });
  it('el banco tiene ejercicios para registrar progreso en los 8 temas', () => { for (let n = 1; n <= 8; n++) expect(BANK.some((e) => e.topic === n)).toBe(true); });
});
describe('Datos guardados dañados no impiden arrancar', () => {
  it('progreso con formas inesperadas se sanea', async () => {
    localStorage.setItem('electronics-lab:v1', JSON.stringify({ lessons: 5, attempts: 'x', exams: [{ nope: 1 }], mistakes: [], exDone: null, activity: [1, { text: 'ok', ts: 1 }] }));
    vi.resetModules(); const mod = await import('../src/store/progress'); const s = mod.progress.get();
    expect(Array.isArray(s.attempts)).toBe(true); expect(s.attempts).toHaveLength(0); expect(s.exams).toHaveLength(0); expect(typeof s.lessons).toBe('object'); expect(s.activity).toHaveLength(1);
  });
  it('circuito guardado con componentes desconocidos se descarta sin romper', async () => {
    localStorage.setItem('electronics-lab:lab-doc', JSON.stringify({ parts: [{ id: 'a', kind: 'inventado', x: 0, y: 0, rot: 0, props: {} }, { id: 'b', kind: 'r', x: 1, y: 1, rot: 0, props: { ref: 'R1', R: 1 } }, null], wires: [{ id: 'w' }, null] }));
    vi.resetModules(); const mod = await import('../src/lab/store'); expect(mod.lab.get().doc.parts.map((p: { id: string }) => p.id)).toEqual(['b']); expect(mod.lab.get().doc.wires).toHaveLength(0);
  });
});
