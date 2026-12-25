import { TopicDef } from './types';
const L = (id: string, title: string) => ({ id, title });
export const TOPICS: TopicDef[] = [
  { n: 1, id: 't1', title: 'Introducción a la corriente continua', blurb: 'Carga, corriente, tensión, ley de Ohm, asociaciones, fuentes y potencia.', lessons: [
    L('t1-carga', 'Carga eléctrica y ley de Coulomb'), L('t1-corriente', 'Intensidad de corriente'), L('t1-ohm', 'Tensión, resistencia y ley de Ohm'),
    L('t1-asociaciones', 'Resistencias en serie y en paralelo'), L('t1-fuentes', 'Fuentes de tensión y de corriente'), L('t1-divisores', 'Divisores de tensión y de corriente'), L('t1-potencia', 'Potencia y energía (efecto Joule)')] },
  { n: 2, id: 't2', title: 'Teoremas de análisis de circuitos lineales', blurb: 'Superposición, Kirchhoff, mallas, nudos, Thévenin y Norton.', lessons: [
    L('t2-lineales', 'Circuitos lineales y superposición'), L('t2-mallas', 'Leyes de Kirchhoff: mallas'), L('t2-nudos', 'Leyes de Kirchhoff: nudos'), L('t2-thevenin', 'Equivalentes de Thévenin y Norton')] },
  { n: 3, id: 't3', title: 'Resistores', blurb: 'Código de colores, SMD, tolerancia, potencia nominal y no linealidades.', lessons: [
    L('t3-tipos', 'Resistores lineales y no lineales'), L('t3-codigo', 'Código de colores y SMD'), L('t3-limites', 'Tolerancia, potencia y tensión máxima')] },
  { n: 4, id: 't4', title: 'Condensadores', blurb: 'Capacidad, dieléctricos, carga y descarga, constante de tiempo.', lessons: [
    L('t4-capacidad', 'Capacidad y dieléctricos'), L('t4-asociaciones', 'Asociación y energía almacenada'), L('t4-rc', 'Carga y descarga: circuitos RC')] },
  { n: 5, id: 't5', title: 'Inductores', blurb: 'Campo magnético, autoinducción, energía, circuitos RL.', lessons: [
    L('t5-inductancia', 'Inductancia y ley de Faraday'), L('t5-asociaciones', 'Asociación de inductores'), L('t5-rl', 'Régimen transitorio: circuitos RL')] },
  { n: 6, id: 't6', title: 'Introducción a la corriente alterna', blurb: 'Señales, valor eficaz, fasores, impedancia, potencia y resonancia.', lessons: [
    L('t6-senales', 'Señales periódicas, valor medio y eficaz'), L('t6-fasores', 'Fasores e impedancia'), L('t6-rlc', 'Circuitos R, L, C y RLC'), L('t6-potencia', 'Potencia en alterna'), L('t6-resonancia', 'Resonancia')] },
  { n: 7, id: 't7', title: 'Diodo de unión', blurb: 'Semiconductores, unión PN, modelos del diodo y aplicaciones.', lessons: [
    L('t7-semiconductores', 'Semiconductores y unión PN'), L('t7-modelos', 'Modelos del diodo'), L('t7-circuitos', 'Análisis de circuitos con diodos'), L('t7-tipos', 'Zener, LED y otros diodos')] },
  { n: 8, id: 't8', title: 'Transistor de unión bipolar (BJT)', blurb: 'Zonas de trabajo, polarización, punto Q, interruptor y amplificador.', lessons: [
    L('t8-funcionamiento', 'Funcionamiento del BJT'), L('t8-zonas', 'Corte, activa y saturación'), L('t8-polarizacion', 'Polarización y punto de trabajo Q'), L('t8-interruptor', 'El BJT como interruptor'), L('t8-amplificador', 'El BJT como amplificador')] },
];
export const lessonIds = (topic: number) => TOPICS[topic - 1].lessons.map((l) => l.id);
export const allLessonIds = () => TOPICS.flatMap((t) => t.lessons.map((l) => l.id));
export const findLesson = (id: string) => { for (const t of TOPICS) { const i = t.lessons.findIndex((l) => l.id === id); if (i >= 0) return { topic: t, index: i, meta: t.lessons[i] }; } return null; };
