import { useEffect, useMemo, useState } from 'react';
import { Doc } from './model';
import { explain, ExStep } from './explain';
import { RichText, Tex } from '../ui/Math';

export function useExplain(doc: Doc, on: boolean) { return useMemo<ExStep[]>(() => (on ? explain(doc) : []), [doc, on]); }
export function ExplainPanel({ steps, step, setStep, onClose }: { steps: ExStep[]; step: number; setStep: (n: number) => void; onClose: () => void }) {
  const [reveal, setReveal] = useState(true); useEffect(() => { setReveal(true); }, [step]);
  const s = steps[Math.min(step, steps.length - 1)]; if (!s) return null;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <button onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} className="rounded-md border border-line px-3 py-1 text-sm disabled:opacity-30 hover:border-accent" aria-label="Paso anterior">← Anterior</button>
        <button onClick={() => setStep(Math.min(steps.length - 1, step + 1))} disabled={step >= steps.length - 1} className="rounded-md bg-accent px-3 py-1 text-sm font-medium text-[#06101f] disabled:opacity-30" aria-label="Paso siguiente">Siguiente →</button>
        <div className="mx-2 flex flex-1 items-center gap-1" role="tablist" aria-label="Pasos">{steps.map((_, i) => <button key={i} role="tab" aria-selected={i === step} onClick={() => setStep(i)} aria-label={`Paso ${i + 1}`} className={`h-2 flex-1 rounded-full ${i === step ? 'bg-accent' : i < step ? 'bg-accent/40' : 'bg-line'}`} />)}</div>
        <span className="font-mono text-xs text-mute">{step + 1}/{steps.length}</span>
        <button onClick={onClose} className="rounded-md px-2 py-1 text-sm text-mute hover:text-ink" aria-label="Cerrar explicación">✕</button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <h3 className="mb-2 text-base font-semibold">{s.title}</h3>
        {s.body.map((b, i) => <p key={i} className="mb-1.5 text-sm text-ink/90"><RichText text={b} /></p>)}
        {s.tex && s.tex.map((t, i) => <div key={i} className="my-1 overflow-x-auto rounded-md bg-panel2 px-3 py-1.5"><Tex tex={t} block /></div>)}
        {s.highlight.length > 0 && <p className="mt-2 text-xs text-mute">Los componentes implicados en este paso están resaltados en el esquema.</p>}
      </div>
    </div>
  );
}
