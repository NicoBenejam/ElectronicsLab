export interface Variable { sym: string; meaning: string; unit: string }
export interface FormulaDef { id: string; topic: number; name: string; tex: string; vars: Variable[]; when: string; example?: { statement: string; steps: { text: string; tex?: string }[] } }
export interface Step { text: string; tex?: string }
export interface Quiz { question: string; options: string[]; correct: number; explanation: string; hint?: string }
/** Estructura fija de lección pedida: explicación → física → fórmulas → variables/unidades → ejemplo → visual → experimento → comprobación */
export interface Lesson {
  id: string; topic: number; title: string; summary: string;
  simple: string[];             // 1. explicación sencilla
  physics: string[];            // 2. qué ocurre físicamente
  formulas: string[];           // 3-5. ids del formulario (fórmula + variables + unidades)
  example: { statement: string; steps: Step[] };   // 6. ejemplo resuelto paso a paso
  visual?: string;              // 7. id de representación visual
  experiment?: string;          // 8. id de experimento interactivo
  check: Quiz;                  // 9. ejercicio de comprobación
}
export interface TopicDef { n: number; id: string; title: string; blurb: string; lessons: { id: string; title: string }[] }
