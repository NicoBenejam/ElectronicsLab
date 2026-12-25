import katex from 'katex';
import { useMemo } from 'react';
export function Tex({ tex, block = false }: { tex: string; block?: boolean }) {
  const html = useMemo(() => katex.renderToString(tex, { displayMode: block, throwOnError: false, strict: false }), [tex, block]);
  return <span className={block ? 'block my-2 overflow-x-auto' : ''} dangerouslySetInnerHTML={{ __html: html }} />;
}
/** Texto con fórmulas en línea entre $...$ y **negrita** */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\$[^$]+\$|\*\*[^*]+\*\*)/g);
  return <>{parts.map((p, i) => p.startsWith('$') && p.endsWith('$') ? <Tex key={i} tex={p.slice(1, -1)} />
    : p.startsWith('**') && p.endsWith('**') ? <strong key={i} className="font-semibold text-ink">{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>)}</>;
}
