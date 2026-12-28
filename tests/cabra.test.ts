import { beforeEach, describe, expect, it } from 'vitest';
import historial from '../datos/sesiones.json';
import { ejercicio } from '../src/data/rutina';
import { AGUJEROS, Escalera, PILA_10LB, conUsados } from '../src/lib/cargas';
import { curvaPrincipal, curvas } from '../src/lib/curva';
import { conGym, conMarca, conSustituto } from '../src/lib/enCurso';
import { ajustes, completarAjustes, gymHoy, nuevoBorrador, papelera, revision, sesiones, sustitutoHabitual, unidadMaquina } from '../src/lib/estado';
import { planHoy } from '../src/lib/plan';
import { ajusteVivo } from '../src/lib/progresion';
import { claveMaquina, esVariante } from '../src/lib/variantes';
import type { Marca, Serie, Sesion } from '../src/lib/tipos';

const original = historial as unknown as Sesion[];
const S = (t: string): Serie[] => t.split(' ').map((x) => { const [kg, reps] = x.split('x').map(Number); return { kg, reps }; });
const ses = (fecha: string, dia: Sesion['dia'], gym: string, ex: Record<string, string>, extra: Partial<Sesion> = {}): Sesion => ({
  id: `${fecha}-${dia}`, fecha, dia, gym, notas: '', guardado: `${fecha}T19:00:00.000Z`,
  ex: Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, S(v)])), ...extra
});
// Las sesiones reales de Cabra (lo que hace falta de cada una).
const CABRA: Sesion[] = [
  ses('2026-12-04', 'dom', 'cabra', { 'dom-1a': '36x14 36x13 36x11', 'dom-2': '80x15 100x12 110x10 110x9', 'dom-3': '50x9 41x12 41x11 41x10' },
    { sustituto: { 'dom-2': 'Prensa de piernas de discos (gimnasio del pueblo)', 'dom-3': 'dom-3v' } }),
  ses('2026-12-10', 'jue', 'montoto', { 'jue-4a': '10x13 10x12 10x12 10x12' }),
  ses('2026-12-15', 'lun', 'montoto', { 'lun-1': '26x10 26x9 26x9 26x8', 'lun-2': '52x4 47.5x7 45x8', 'lun-3': '59x14 59x13 59x12' }),
  ses('2026-12-21', 'ta', 'cabra', { 'lun-1': '27.5x10 27.5x9 26x8 25x8', 'lun-4': '10x17 10x16 10x16 10x15' }),
  ses('2026-12-22', 'br', 'cabra', { 'jue-2': '18.1x15 18.1x15 22.7x15 22.7x15' }, { sustituto: { 'jue-2': 'jue-2v' } }),
  ses('2026-12-23', 'tb', 'cabra', { 'lun-2': '9x12 9x11 9x10 9x10', 'mar-3': '10x11 10x10 10x10' }, { unidades: { 'lun-2': 'num', 'mar-3': 'num' } }),
  ses('2026-12-28', 'ta', 'cabra', { 'lun-1': '25x12 27.5x7 25x10 25x8', 'lun-3': '7x15 8x9 7x12' }, { unidades: { 'lun-3': 'num' }, marcas: { 'lun-1': ['sin-ayuda'] } })
];
const pesos = (id: string, o: Partial<Parameters<typeof planHoy>[1]> = {}) => planHoy(id, { gym: 'cabra', dia: 'ta', ...o }).plan;

beforeEach(() => {
  ajustes.value = completarAjustes(null);
  sesiones.value = [...original, ...CABRA];
  revision.value = null;
  papelera.value = [];
});

describe('gimnasio de Cabra', () => {
  it('unos ajustes viejos reciben Cabra sin perder lo tuyo', () => {
    const a = completarAjustes({ gymPorDefecto: 'montoto', gimnasios: [{ id: 'montoto', nombre: 'Mi Montoto' }, { id: 'x1', nombre: 'El de mi primo' }] });
    expect(a.gimnasios.map((g) => g.id)).toEqual(['montoto', 'cabra', 'sevilla', 'otro', 'x1']);
    expect(a.gimnasios[0].nombre).toBe('Mi Montoto');
    expect(completarAjustes({ gimnasiosQuitados: ['otro'] }).gimnasios.some((g) => g.id === 'otro')).toBe(false);
  });
  it('todo lo que propone existe en Cabra', () => {
    for (const id of ['lun-1', 'mar-1', 'mar-2', 'lun-4', 'alt-3', 'jue-3a', 'jue-3b', 'mar-5', 'mar-6', 'lun-5', 'lun-6', 'mar-4', 'jue-4a']) {
      const p = planHoy(id, { gym: 'cabra', dia: ejercicio(id)!.dia });
      if (p.plan.decision === 'nuevo') continue;
      for (const s of p.plan.series) expect(p.esc.tiene(s.kg), `${id} ${s.kg}`).toBe(true);
    }
  });
  it('press inclinado: 27,5×10 sube a 30 y las ligeras se quedan en 6-10 (saltos de 2,5)', () => {
    const p = pesos('lun-1');
    expect(p.series[0]).toEqual({ kg: 30, reps: 6 });
    expect(p.series[1].kg).toBe(27.5);
    expect(p.series.slice(2).every((s) => s.kg < 27.5)).toBe(true);
    for (const s of p.series) expect(s.reps >= 6 && s.reps <= 10).toBe(true);
  });
  it('de vuelta en Montoto no hay 27,5: pasa a 28', () => {
    const p = pesos('lun-1', { gym: 'montoto' });
    expect(p.series[0].kg).toBe(28);
    expect(p.motivo).toMatch(/no hay mancuernas de 27,5/);
  });
  it('polea sin registros en Cabra: usa la más reciente de otro gimnasio, no la que está sin confirmar', () => {
    const p = pesos('jue-4a', { dia: 'tb' });
    expect(p.ref?.fecha).toBe('2026-12-10');
    expect(p.otroGym).toBe(true);
  });
  it('si fuiste subiendo el peso, cuenta la mejor serie', () => {
    const p = pesos('jue-2', { dia: 'br', sustituto: 'jue-2v' });
    expect(p.series[0].kg).toBe(27.2);
    expect(p.series[0].reps).toBeGreaterThanOrEqual(6);
  });
  it('mancuernas de 2,5: antes de 10 → 12,5 sube reps', () => {
    const p = pesos('lun-4');
    expect(p.series[0].kg).toBe(10);
    expect(p.series[0].reps).toBeGreaterThan(15);
  });
});

describe('máquinas por agujeros', () => {
  it('Cabra: press plano, aperturas y remo en máquina', () => {
    for (const id of ['lun-2', 'lun-3', 'mar-3']) expect(unidadMaquina(id, 'cabra')).toBe('num');
    expect(unidadMaquina('lun-2', 'montoto')).toBe('kg');
  });
  it('sube de agujero en agujero y no se mezcla con los kg de Montoto', () => {
    const p = pesos('lun-2', { dia: 'tb' });
    expect(p.unidad).toBe('num');
    expect(p.series.every((s) => Number.isInteger(s.kg) && s.kg >= 9 && s.kg <= 10)).toBe(true);
    const m = pesos('lun-2', { gym: 'montoto', dia: 'tb' });
    expect(m.ref?.fecha).toBe('2026-12-15');
    expect(m.series[0].kg).toBeGreaterThan(40);
  });
  it('primera vez por agujeros: pide elegir, no inventa', () => {
    const p = pesos('mar-1', { unidad: 'num' });
    expect(p.decision).toBe('nuevo');
    expect(p.motivo).toMatch(/agujeros/);
  });
  it('la gráfica separa agujeros y kg', () => {
    const c = curvas('lun-3', 72);
    expect(c.find((x) => x.clave === 'cabra|num')?.puntos).toHaveLength(1);
    expect(c.filter((x) => x.unidad === 'kg').every((x) => !x.clave.startsWith('cabra'))).toBe(true);
    expect(curvaPrincipal('lun-1', 72)?.clave).toBe('todos');
  });
});

describe('sin ayuda y días marcados', () => {
  it('sin ayuda: un escalón menos, recto y con más reps', () => {
    const p = pesos('lun-1', { sinAyuda: true });
    expect(new Set(p.series.map((s) => s.kg))).toEqual(new Set([25]));
    expect(p.series[0].reps).toBeGreaterThan(10);
    expect(p.series[0].reps).toBeLessThanOrEqual(12);
  });
  it('un día sin ayuda no baja el peso del siguiente', () => {
    expect(pesos('lun-1').ref?.fecha).toBe('2026-12-21');
    sesiones.value = sesiones.value.map((s) => (s.id === '2026-12-28-ta' ? { ...s, marcas: undefined } : s));
    expect(pesos('lun-1').ref?.fecha).toBe('2026-12-28');
  });
  it('un día marcado que fue a más, sí cuenta', () => {
    const marcas: Record<string, Marca[]> = { 'lun-1': ['cansado'] };
    sesiones.value = [...sesiones.value, ses('2026-12-30', 'ta', 'cabra', { 'lun-1': '30x9 27.5x10 27.5x9 27.5x8' }, { marcas })];
    expect(pesos('lun-1').ref?.fecha).toBe('2026-12-30');
  });
});

describe('durante la sesión', () => {
  const esc = new Escalera(PILA_10LB);
  const ex = ejercicio('mar-1')!; // 6-10
  it('serie corta: propone bajar al peso que entra', () => {
    const a = ajusteVivo(ex, S('63.6x6'), 63.6, esc, 72)!;
    expect(a.sube).toBe(false);
    expect(a.kg).toBeLessThan(63.6);
    expect(a.reps).toBeGreaterThanOrEqual(6);
  });
  it('muy sobrado: propone subir; dentro del rango, nada', () => {
    expect(ajusteVivo(ex, S('54.5x14'), 54.5, esc, 72)).toMatchObject({ kg: 59, sube: true });
    expect(ajusteVivo(ex, S('63.6x9'), 63.6, esc, 72)).toBeNull();
  });
  it('por agujeros, de uno en uno', () => {
    expect(ajusteVivo(ejercicio('lun-3')!, S('9x9'), 9, new Escalera(AGUJEROS), 72, 'num')).toMatchObject({ kg: 8, sube: false });
  });
});

describe('cambios habituales de un gimnasio', () => {
  it('en Cabra la prensa es de discos: sale ya cambiada, con sus kg', () => {
    expect(esVariante('dom-2', 'Prensa de piernas de discos (gimnasio del pueblo)')).toBe(true);
    expect(claveMaquina('dom-2', 'Prensa de piernas de discos (gimnasio del pueblo)')).toBe('dom-2v');
    expect(sustitutoHabitual('dom-2', 'cabra')).toBe('dom-2v');
    expect(sustitutoHabitual('dom-2', 'montoto')).toBeUndefined();
    expect(sustitutoHabitual('lun-1', 'cabra')).toBeUndefined();
    expect(gymHoy()).toBe('cabra');
    expect(nuevoBorrador('pi').sustituto).toEqual({ 'dom-2': 'dom-2v', 'dom-3': 'dom-3v' });
    expect(pesos('dom-2', { dia: 'pi', sustituto: 'dom-2v' }).series[0].kg).toBe(110);
  });
  it('al cambiar de gimnasio a mitad, no toca lo ya hecho', () => {
    let b = nuevoBorrador('pi', 'cabra');
    b = { ...b, ex: { 'dom-3': S('41x12') } };
    const m = conGym(b, 'montoto');
    expect(m.sustituto).toEqual({ 'dom-3': 'dom-3v' });
    expect(m.ex['dom-3']).toHaveLength(1);
    expect(conGym(nuevoBorrador('pi', 'montoto'), 'cabra').sustituto).toMatchObject({ 'dom-2': 'dom-2v' });
  });
  it('variante y marca sobre la sesión en curso', () => {
    let b = nuevoBorrador('ta', 'cabra');
    b = conMarca({ ...b, pesos: { 'lun-1': [30] } }, 'lun-1', 'sin-ayuda');
    expect(b.marcas?.['lun-1']).toEqual(['sin-ayuda']);
    expect(b.pesos['lun-1']).toBeUndefined();
    expect(conMarca(b, 'lun-1', 'sin-ayuda').marcas).toEqual({});
    expect(conSustituto(conSustituto(b, 'lun-3', 'lun-3v'), 'lun-3', null).sustituto).toBeUndefined();
  });
});

describe('escalones', () => {
  it('32 y 31,8 son la misma placa', () => {
    const l = conUsados(PILA_10LB, [31.8, 32, 36.3]);
    expect(l).toContain(31.8);
    expect(l).not.toContain(32);
  });
  it('un peso usado que no estaba se añade', () => expect(conUsados(PILA_10LB, [20.4])).toContain(20.4));
});
