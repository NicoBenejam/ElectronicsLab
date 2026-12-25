# Electronics Lab

Plataforma interactiva para aprender **Electrónica Básica** (La Salle, Universitat Ramon Llull) experimentando: laboratorio de circuitos con simulador real, lecciones, ejercicios autocorregibles, retos, exámenes, formulario y seguimiento del progreso. Interfaz en español, modo oscuro, funciona **100 % en local** (sin servidores).

## Arrancar

Requiere **Node.js 20.19 o superior** (o 22.12+), por Vite 8.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 155 tests del motor, del laboratorio y del contenido
npm run build      # versión estática en dist/ (abre dist/index.html con un servidor estático)
```

## Qué hay

| Sección | Contenido |
|---|---|
| **Aprender** | 34 lecciones (8 temas) con la estructura: explicación sencilla → física → fórmulas/variables/unidades → ejemplo resuelto paso a paso → experimento interactivo → comprobación |
| **Laboratorio** | Editor SVG (arrastrar, cables con conexiones reales, girar, copiar/pegar, deshacer/rehacer, zoom/desplazar) · 20 componentes · SIMULAR en CC, transitorio y CA · osciloscopio con medidas · fasores · curvas características con recta de carga y punto Q · **EXPLICAR CIRCUITO** paso a paso |
| **Ejercicios** | 70+ ejercicios en 3 niveles: problemas numéricos con valores aleatorios, test, identificar símbolos, detectar errores, interpretar gráficas y construir en el laboratorio. Pistas, y la solución sólo tras intentarlo |
| **Retos** | 11 retos con comprobación automática por el simulador, puntuación, bono por pocos componentes y desbloqueo progresivo |
| **Exámenes** | Generador (temas, dificultad, nº preguntas, tiempo, modo sin pistas), corrección automática, nota, temas dominados/por repasar y recomendaciones |
| **Formulario** | 55 fórmulas con nomenclatura de los apuntes, buscador y ejemplo resuelto |
| **Progreso** | Todo en `localStorage`; exportar/importar copia de seguridad |

## Arquitectura

```
src/engine/      Motor de simulación (sin dependencias de UI): MNA complejo, DC con estados de diodos/Zener/BJT,
                 transitorio trapezoidal, fasores. Errores explicados (SingularCircuitError), nunca resultados inventados.
src/lab/         Editor y laboratorio: modelo y conectividad, biblioteca de componentes, netlist → motor,
                 osciloscopio, fasores, curvas, explicador, tareas y retos.
src/content/     Temario, lecciones y formulario.
src/exercises/   Banco de ejercicios, corrección y vista de preguntas.
src/store/       Progreso persistente.
tests/           Motor (frente a los ejemplos de los apuntes y del examen de enero 2026), laboratorio, contenido, ejercicios, exámenes.
```

## Modelos usados (los de los apuntes)

- **Diodo:** lineal a trozos: ideal; real con tensión de codo V_γ y R_f; Zener con V_z y r_z; LED con V_γ.
- **BJT:** lineal por zonas: corte, activa (I_C = β·I_B, V_BE ≈ 0,7 V) y saturación (V_CEsat ≈ 0,2 V). NPN y PNP.
- **Condensador/inductor:** DC permanente (abierto/cortocircuito), transitorio por integración trapezoidal y fasores en CA.

## Límites conocidos

- El análisis fasorial (CA) sólo admite elementos lineales y una única frecuencia; con diodos o transistores avisa y propone el modo transitorio.
- No hay modelos de pequeña señal (híbrido en π) ni análisis de frecuencia con diodos/BJT.
- Los temas 3, 4, 6, 7 y 8 se han redactado a partir del temario y de las diapositivas; conviene contrastar con tus apuntes detalles como tablas de colores y SMD, o convenios concretos de tu profesor, y ajustar `src/content/` si difieren.
