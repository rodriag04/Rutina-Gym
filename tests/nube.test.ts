import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorGuardado } from '../src/lib/db';
import { crearNube, type DbClaude } from '../src/lib/nube';
import type { Sesion } from '../src/lib/tipos';

const ses = (id: string, reps: number, guardado = '2026-12-28T18:00:00.000Z'): Sesion => ({
  id, fecha: '2026-12-28', dia: 'ta', gym: 'cabra', notas: '', guardado, ex: { 'lun-1': [{ kg: 25, reps }] }
});

/** Base de Claude de mentira: `red` la corta y `lento` retrasa las lecturas. */
function falsa() {
  const docs = new Map<string, Record<string, unknown>>();
  const f = { docs, red: true, lento: 0 };
  const corta = () => { if (!f.red) throw new Error('sin red'); };
  const snap = (k: string, d = docs.get(k)) => ({ id: k.split('/')[1], exists: !!d, data: () => d });
  const cdb: DbClaude = {
    doc: (k) => ({
      get: async () => { corta(); const s = snap(k); await new Promise((r) => setTimeout(r, f.lento)); return s; },
      set: async (d) => { corta(); docs.set(k, d); },
      delete: async () => { corta(); docs.delete(k); }
    }),
    collection: (c) => ({
      get: async () => { corta(); const l = [...docs.keys()].filter((k) => k.startsWith(`${c}/`)).map((k) => snap(k)); await new Promise((r) => setTimeout(r, f.lento)); return { docs: l }; }
    })
  };
  return Object.assign(f, { cdb });
}

const guardado = new Map<string, string>();
beforeEach(() => {
  guardado.clear();
  errorGuardado.value = null;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => void guardado.set(k, v),
    removeItem: (k: string) => void guardado.delete(k)
  });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const espera = (ms = 30) => new Promise((r) => setTimeout(r, ms));

describe('guardar en Claude sin perder nada', () => {
  it('sin red queda en el móvil, avisa y se sube sola al volver', async () => {
    const f = falsa();
    const n = crearNube(f.cdb, [10]);
    f.red = false;
    await n.guardarSesiones([ses('a', 12)]);
    expect(f.docs.size).toBe(0);
    expect(errorGuardado.value).toMatch(/guardado en este móvil/);
    expect(guardado.get('rodrigo-pendientes')).toContain('sesiones/a');
    f.red = true;
    await espera();
    expect((f.docs.get('sesiones/a')!.v as Sesion).ex['lun-1'][0].reps).toBe(12);
    expect(guardado.has('rodrigo-pendientes')).toBe(false);
    expect(errorGuardado.value).toBeNull();
  });
  it('si cierras la app sin red, al abrirla la sesión está y se sube', async () => {
    const f = falsa();
    f.red = false;
    const n = crearNube(f.cdb, [99999]);
    await n.guardarSesiones([ses('a', 12)]);
    await n.set('borrador', { dia: 'ta' });
    f.red = true;
    const otra = crearNube(f.cdb, [10]);
    expect((await otra.sesiones()).map((s) => s.id)).toEqual(['a']);
    expect(await otra.get('borrador')).toEqual({ dia: 'ta' });
    await espera();
    expect(f.docs.has('sesiones/a')).toBe(true);
    expect(guardado.has('rodrigo-pendientes')).toBe(false);
  });
  it('si en Claude hay una versión guardada después, manda esa', async () => {
    const f = falsa();
    f.red = false;
    await crearNube(f.cdb, [99999]).guardarSesiones([ses('a', 10)]);
    f.red = true;
    f.docs.set('sesiones/a', { v: ses('a', 12, '2026-12-28T20:00:00.000Z') });
    const l = await crearNube(f.cdb, [10]).sesiones();
    expect(l).toHaveLength(1);
    expect(l[0].ex['lun-1'][0].reps).toBe(12);
  });
  it('lo que apuntas mientras sincroniza no se pisa', async () => {
    const f = falsa();
    f.docs.set('app/borrador', { v: { serie: 1 } });
    f.docs.set('sesiones/a', { v: ses('a', 10) });
    f.lento = 20;
    const n = crearNube(f.cdb, [10]);
    const [b, l] = [n.get('borrador'), n.sesiones()];
    await n.set('borrador', { serie: 2 });
    await n.guardarSesiones([ses('b', 9)]);
    await n.borrarSesion('a');
    expect(await b).toEqual({ serie: 2 });
    expect((await l).map((s) => s.id)).toEqual(['b']);
  });
  it('borrar sin red no resucita la sesión', async () => {
    const f = falsa();
    f.docs.set('sesiones/a', { v: ses('a', 10) });
    f.red = false;
    await crearNube(f.cdb, [99999]).borrarSesion('a');
    f.red = true;
    expect(await crearNube(f.cdb, [10]).sesiones()).toEqual([]);
    await espera();
    expect(f.docs.has('sesiones/a')).toBe(false);
  });
  it('solo cuenta lo último de cada documento', async () => {
    const f = falsa();
    f.red = false;
    const n = crearNube(f.cdb, [10]);
    await Promise.all([n.set('borrador', { serie: 1 }), n.set('borrador', { serie: 2 })]);
    await n.set('borrador', null);
    f.red = true;
    await espera();
    expect(f.docs.get('app/borrador')).toEqual({ v: null });
  });
});
