import { describe, expect, it } from 'vitest';
import { ejercicio } from '../src/data/rutina';
import { ESCALONES_POR_DEFECTO, Escalera } from '../src/lib/cargas';
import { planificar, sesionesDe } from '../src/lib/progresion';
import { ajusteVigente, aplicarAjuste, leerRevision } from '../src/lib/revision';
import type { Revision, Sesion } from '../src/lib/tipos';

const s1: Sesion = {
  id: '2026-12-15-lun-x', fecha: '2026-12-15', dia: 'lun', gym: 'montoto', notas: 'sin compañero', guardado: '2026-12-15T20:00:00Z',
  ex: { 'lun-2': [{ kg: 52, reps: 4 }, { kg: 47.5, reps: 7 }, { kg: 45, reps: 8 }] }
};
const plan = () => planificar(ejercicio('lun-2')!, { sesiones: [s1], gym: 'montoto', escalera: new Escalera(ESCALONES_POR_DEFECTO['polea-lb']), pesoCorporal: 72, descarga: false });

describe('revisión del entrenador', () => {
  it('lee el JSON de Claude aunque venga con texto alrededor y descarta ids raros', () => {
    const r = leerRevision('Vale:\n{"texto": "Bien.", "ajustes": [{"id": "lun-2", "kg": 50, "reps": [8, 8, 7, 6], "motivo": "fresco"}, {"id": "zzz", "kg": 5}]}', s1, 'app', '2026-12-15T21:00:00Z');
    expect(r.texto).toBe('Bien.');
    expect(Object.keys(r.ajustes!)).toEqual(['lun-2']);
    expect(r.ajustes!['lun-2'].reps).toEqual([8, 8, 7, 6]);
    expect(() => leerRevision('sin json', s1, 'app')).toThrow();
  });
  it('el ajuste vale hasta que el ejercicio se vuelve a guardar', () => {
    const r: Revision = { fecha: s1.fecha, sesion: s1.id, texto: 'x', autor: 'app', creada: '2026-12-15T21:00:00Z', ajustes: { 'lun-2': { kg: 50, motivo: 'm' } } };
    expect(ajusteVigente('lun-2', r, [s1])?.kg).toBe(50);
    const s2: Sesion = { ...s1, id: 'y', fecha: '2026-12-17', guardado: '2026-12-17T20:00:00Z' };
    expect(ajusteVigente('lun-2', r, [s1, s2])).toBeUndefined();
    expect(ajusteVigente('lun-3', r, [s1])).toBeUndefined();
  });
  it('aplicar: cambia el peso y recalcula las reps; con reps dadas, las usa', () => {
    const p = plan();
    const a = aplicarAjuste(p, ejercicio('lun-2')!, { kg: p.series[0].kg + 2.5, motivo: 'le sobra' }, 72);
    expect(a.series.every((x) => x.kg === p.series[0].kg + 2.5)).toBe(true);
    expect(a.series[0].reps).toBeLessThan(p.series[0].reps);
    expect(a.motivo).toMatch(/^Revisión: le sobra/);
    const b = aplicarAjuste(p, ejercicio('lun-2')!, { kg: 50, reps: [8, 8, 7, 6], motivo: 'm' }, 72);
    expect(b.series.map((x) => x.reps)).toEqual([8, 8, 7, 6]);
  });
  it('copias idénticas de una sesión (doble toque) cuentan una vez', () => {
    const dup = { ...s1, id: '2026-12-15-lun-y', guardado: '2026-12-15T20:00:05Z' };
    expect(sesionesDe('lun-2', [s1, dup])).toHaveLength(1);
  });
});
