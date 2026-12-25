import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative, extname } from 'node:path';

const ROOT = resolve(__dirname, '..');
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'tests'))];
const EXT = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json']; // orden de resolución de Vite
const real = new Set(files.map((f) => relative(ROOT, f)));
const ci = new Map<string, string[]>(); for (const f of real) { const k = f.toLowerCase(); ci.set(k, [...(ci.get(k) ?? []), f]); }

/** Resuelve un import relativo como lo haría Vite, sobre un sistema de archivos sensible o insensible a mayúsculas */
function resolveImport(from: string, spec: string, insensitive: boolean): string | undefined {
  const base = relative(ROOT, resolve(dirname(join(ROOT, from)), spec)); const has = (p: string) => (insensitive ? (ci.get(p.toLowerCase()) ?? [])[0] : real.has(p) ? p : undefined);
  if (extname(base) && has(base)) return has(base);
  for (const e of EXT) { const r = has(base + e); if (r) return r; }
  for (const e of EXT) { const r = has(join(base, 'index' + e)); if (r) return r; }
  return undefined;
}
describe('Importaciones seguras en Windows y macOS (sistemas de archivos sin distinción de mayúsculas)', () => {
  const sources = files.filter((f) => /\.(ts|tsx)$/.test(f));
  it('ningún directorio tiene dos archivos que se diferencien sólo en mayúsculas o extensión de nombre', () => {
    const clashes = [...ci.entries()].filter(([, v]) => v.length > 1).map(([k]) => k); expect(clashes).toEqual([]);
    const stems = new Map<string, string[]>(); for (const f of real) { const k = join(dirname(f), (f.split('/').pop() ?? '').replace(/\.[^.]+$/, '')).toLowerCase(); stems.set(k, [...(stems.get(k) ?? []), f]); }
    expect([...stems.values()].filter((v) => v.length > 1)).toEqual([]);
  });
  it.each(sources.map((f) => [relative(ROOT, f)]))('%s: todos sus imports resuelven al mismo archivo con o sin distinción de mayúsculas', (file) => {
    const src = readFileSync(join(ROOT, file), 'utf8'); const specs = [...src.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
    for (const s of specs) { if (/\.(css|json)$/.test(s)) continue; const a = resolveImport(file, s, false), b = resolveImport(file, s, true); expect(a, `${file} → ${s}: no existe con esa mayúscula`).toBeDefined(); expect(b, `${file} → ${s}: en Windows/macOS resolvería a otro archivo`).toBe(a); }
  });
});
