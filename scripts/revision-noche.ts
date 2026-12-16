/*
  Revisión nocturna (la usa la tarea programada de cada noche).
  1. Exporta la base del artifact a una carpeta: sesiones.json (lista de docs) y app.json ({ clave: valor }).
     Vale cualquier forma: el doc tal cual ({ v }), { data: { v } } o el valor directo.
  2. npx vite-node scripts/revision-noche.ts <carpeta>
     → "NADA: …" si no hay sesión nueva sin revisar; si no, el encargo y el contexto para revisarla.
  3. Escribe la respuesta (JSON) en un archivo y valida:
     npx vite-node scripts/revision-noche.ts <carpeta> --validar <respuesta.txt>
     → el documento { "v": revisión } listo para guardar en app/revision.
*/
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ESCALONES_POR_DEFECTO, Escalera } from '../src/lib/cargas';
import { AJUSTES_POR_DEFECTO } from '../src/lib/estado';
import { PROMPT_REVISION, REGLAS_FIJAS, contextoRevision, leerRevision } from '../src/lib/revision';
import type { Ajustes, Revision, Sesion } from '../src/lib/tipos';
import { PERFIL } from '../src/data/rutina';

const [dir, modo, archivo] = process.argv.slice(2);
if (!dir) throw new Error('Uso: revision-noche.ts <carpeta> [--validar <respuesta.txt>]');
const leer = (f: string) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : undefined);
const valor = (x: unknown): unknown => {
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if ('v' in o) return o.v;
    if (o.data && typeof o.data === 'object' && 'v' in (o.data as object)) return (o.data as Record<string, unknown>).v;
  }
  return x;
};

const brutas = leer('sesiones.json');
const lista: unknown[] = Array.isArray(brutas) ? brutas : Object.values(brutas ?? {});
const sesiones = lista.map(valor).filter((s): s is Sesion => !!s && typeof s === 'object' && 'ex' in (s as object) && 'fecha' in (s as object));
const app = (leer('app.json') ?? {}) as Record<string, unknown>;
const ajustes: Ajustes = { ...AJUSTES_POR_DEFECTO, ...((valor(app.ajustes) as Partial<Ajustes>) ?? {}) };
const revision = (valor(app.revision) as Revision | null) ?? null;
const notas = (valor(app.notasEjercicio) as Record<string, string>) ?? {};

const ultima = [...sesiones].sort((a, b) => a.guardado.localeCompare(b.guardado)).at(-1);
if (!ultima) {
  console.log('NADA: no hay sesiones.');
  process.exit(0);
}

if (modo === '--validar') {
  const r = leerRevision(readFileSync(archivo, 'utf8'), ultima, 'noche');
  console.log(JSON.stringify({ v: r }, null, 2));
  process.exit(0);
}

const horas = (Date.now() - Date.parse(ultima.guardado)) / 36e5;
if (revision?.sesion === ultima.id || (revision && revision.creada > ultima.guardado)) {
  console.log(`NADA: la última sesión (${ultima.fecha}, ${ultima.id}) ya tiene revisión (${revision.autor}).`);
  process.exit(0);
}
if (horas > 72) {
  console.log(`NADA: la última sesión es de hace ${Math.round(horas)} h (${ultima.fecha}); no se revisa tan tarde.`);
  process.exit(0);
}

const escalera = (c: keyof typeof ESCALONES_POR_DEFECTO) => new Escalera(ajustes.escalones?.[c] ?? PERFIL.escalones?.[c] ?? ESCALONES_POR_DEFECTO[c]);
const pc = [...((valor(app.medidas) as { fecha: string; peso?: number }[]) ?? [])].filter((m) => m.peso).sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1)?.peso ?? ajustes.pesoCorporal;
const ctx = contextoRevision(ultima, sesiones, { gym: ultima.gym ?? ajustes.gymPorDefecto, pesoCorporal: pc, descarga: false, escalera: (e) => escalera(e.carga) });
const fijas = Object.entries(notas).filter(([id, t]) => t && ultima.ex[id]).map(([id, t]) => `${id}: ${t}`);
console.log(`REVISAR: ${ultima.id}\n`);
console.log([PROMPT_REVISION, REGLAS_FIJAS, fijas.length ? `Correcciones fijas por ejercicio:\n${fijas.join('\n')}` : '', ctx].filter(Boolean).join('\n\n'));
