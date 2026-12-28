import { describe, expect, it } from 'vitest';
import historial from '../datos/sesiones.json';
import { DIAS, EJERCICIOS, dia, duracionEstimada, ejercicio, equivalente } from '../src/data/rutina';
import { ESCALONES_POR_DEFECTO, Escalera } from '../src/lib/cargas';
import { resumenSesion } from '../src/lib/analisis';
import { fatigaEnDia, fatigaEnSesion, solape } from '../src/lib/fatiga';
import { planificar, type ContextoPlan } from '../src/lib/progresion';
import type { Serie, Sesion } from '../src/lib/tipos';

const ex = (id: string) => ejercicio(id)!;
const ses = (fecha: string, diaId: string, ej: Record<string, [number, number][]>): Sesion => ({
  id: `${fecha}-${diaId}`, fecha, dia: diaId, gym: 'montoto', notas: '', guardado: `${fecha}T19:00:00Z`,
  ex: Object.fromEntries(Object.entries(ej).map(([k, v]) => [k, v.map(([kg, reps]): Serie => ({ kg, reps }))]))
});
const ctx = (id: string, sesiones: Sesion[], extra: Partial<ContextoPlan> = {}): ContextoPlan => ({
  sesiones, gym: 'montoto', escalera: new Escalera(ESCALONES_POR_DEFECTO[ex(id).carga]), pesoCorporal: 72, descarga: false, ...extra
});

describe('rutina del 16 dic', () => {
  it('4 días + alternativo activos; los antiguos solo para el historial', () => {
    expect(DIAS.map((d) => d.id)).toEqual(['ta', 'br', 'tb', 'pi', 'alt']);
    expect(dia('lun').titulo).toBe('Pecho · hombro · tríceps');
    expect(['lun', 'mar', 'jue', 'dom'].map(equivalente)).toEqual(['ta', 'tb', 'br', 'pi']);
  });
  it('cada ejercicio activo está en un solo día activo y en el día que dice su ficha', () => {
    const vistos = new Map<string, string>();
    for (const d of DIAS) for (const id of d.bloques.flat()) {
      expect(vistos.has(id), id).toBe(false);
      vistos.set(id, d.id);
      expect(ex(id).dia, id).toBe(d.id);
    }
    for (const e of EJERCICIOS.filter((x) => !x.retirado)) expect(vistos.has(e.id), e.id).toBe(true);
  });
  it('reglas fijas: press inclinado abre el torso A, jalón se queda, sin press francés', () => {
    expect(dia('ta').bloques[0]).toEqual(['lun-1']);
    expect(dia('ta').bloques.flat()).toContain('mar-1');
    expect(EJERCICIOS.some((e) => !e.retirado && /franc/i.test(e.nombre))).toBe(false);
    expect(dia('tb').bloques[0]).toEqual(['lun-2']);
  });
  it('press militar abre el día de brazos y sale del alternativo', () => {
    expect(dia('br').bloques[0]).toEqual(['alt-3']);
    expect(dia('alt').bloques.flat()).not.toContain('alt-3');
  });
  it('press militar sin registros: peso estimado del press inclinado, a 2 RIR', () => {
    const s = ses('2026-12-15', 'ta', { 'lun-1': [[26, 10], [26, 9], [26, 9], [26, 8]] });
    const p = planificar(ex('alt-3'), ctx('alt-3', [s], { fatigaHoy: fatigaEnDia('alt-3', 'br') }));
    expect(p.decision).toBe('estimado');
    expect(p.series.map((x) => x.kg)).toEqual([18, 18, 18]);
    expect(p.series.map((x) => x.reps)).toEqual([10, 9, 8]);
    expect(planificar(ex('alt-3'), ctx('alt-3', [])).decision).toBe('nuevo');
  });
  it('una sola superserie: bayesiano + extensión sobre la cabeza, el martes', () => {
    expect(DIAS.flatMap((d) => d.bloques.filter((b) => b.length > 1).map((b) => [d.id, ...b]))).toEqual([['br', 'jue-3a', 'jue-3b']]);
    // Los demás descansan de verdad: al menos 1 min.
    for (const d of DIAS) for (const id of d.bloques.filter((b) => b.length === 1).flat()) expect(ex(id).descanso, id).toBeGreaterThanOrEqual(60);
  });
  it('trasnuca el jueves; la polea alta sale y sigue en el historial', () => {
    expect(dia('tb').bloques.flat()).toContain('lun-5');
    expect(ex('lun-6').retirado).toBeTruthy();
    const s = ses('2026-12-23', 'tb', { 'lun-2': [[50, 9], [50, 9], [50, 8], [50, 8]], 'lun-6': [[32, 12], [32, 11], [32, 10]] });
    const r = resumenSesion(s, [s]);
    expect(r.hechas).toBe(7);
    // Ese día la trasnuca aún no tocaba: no sale como "sin hacer".
    expect(r.sinHacer.map((e) => e.id)).not.toContain('lun-5');
  });
  it('ningún día pasa de 1 h 15', () => {
    for (const d of DIAS) expect(duracionEstimada(d.id), d.id).toBeLessThanOrEqual(75);
  });
  it('los ids del historial siguen existiendo', () => {
    for (const s of historial as unknown as Sesion[]) for (const id of Object.keys(s.ex)) expect(ejercicio(id), id).toBeTruthy();
  });
});

describe('cansancio por orden', () => {
  it('solape: mismo músculo 1, secundario 0,5, nada 0', () => {
    expect(solape(ex('lun-1'), ex('lun-2'))).toBe(1);
    expect(solape(ex('lun-1'), ex('lun-5'))).toBe(0.5);
    expect(solape(ex('jue-1'), ex('jue-2'))).toBe(0);
  });
  it('el press plano llega fresco al torso B y cansado al lunes antiguo', () => {
    expect(fatigaEnDia('lun-2', 'tb')).toBe(1);
    expect(fatigaEnDia('lun-2', 'lun')).toBeLessThan(0.95);
  });
  it('la pareja de superserie no cansa', () => {
    // Solo cuenta el press militar previo (3 series, tríceps secundario), no el predicador de su pareja.
    expect(fatigaEnDia('jue-2', 'br')).toBeCloseTo(1 - 0.015 * 1.5, 4);
    const s = ses('2026-12-10', 'jue', { 'jue-1': [[38.5, 10], [38.5, 9]], 'jue-2': [[70.5, 8], [70.5, 8]] });
    expect(fatigaEnSesion('jue-2', s)).toBe(1);
  });
});

describe('orden guardado', () => {
  it('la base de Claude devuelve los ejercicios por orden alfabético: el cansancio sale del orden del día', () => {
    const x3 = (kg: number): [number, number][] => [[kg, 10], [kg, 10], [kg, 10]];
    const alfabetico = ses('2026-12-23', 'tb', { 'lun-2': x3(50), 'mar-3': x3(50), 'mar-4': x3(45), 'mar-5': x3(12) });
    // El curl inclinado va segundo, antes de la espalda: llega fresco.
    expect(fatigaEnSesion('mar-5', alfabetico)).toBe(1);
    expect(fatigaEnSesion('mar-3', alfabetico)).toBeLessThan(1);
  });
});

describe('motor autorregulado', () => {
  it('bajar el peso a mitad de sesión → hoy empieza con el peso que aguantas', () => {
    const s = ses('2026-12-15', 'lun', { 'lun-1': [[26, 10], [26, 9], [26, 9], [26, 8]], 'lun-2': [[52, 4], [47.5, 7], [45, 8]] });
    const p = planificar(ex('lun-2'), ctx('lun-2', [s], { fatiga: fatigaEnSesion, fatigaHoy: fatigaEnDia('lun-2', 'tb') }));
    expect(p.decision).toBe('bajar');
    expect(p.series[0].kg).toBeLessThan(52);
    expect(p.series.every((x) => x.reps >= 6)).toBe(true);
  });
  it('un mal día suelto no baja el peso; dos seguidos, sí', () => {
    const bien = (f: string) => ses(f, 'mar', { 'mar-2': [[59, 12], [59, 11], [59, 11]] });
    const mal = (f: string) => ses(f, 'mar', { 'mar-2': [[59, 8], [59, 7], [59, 6]] });
    const uno = planificar(ex('mar-2'), ctx('mar-2', [bien('2026-12-01'), bien('2026-12-04'), mal('2026-12-08')]));
    expect(uno.series[0].kg).toBe(59);
    const dos = planificar(ex('mar-2'), ctx('mar-2', [bien('2026-12-01'), mal('2026-12-04'), mal('2026-12-08')]));
    expect(dos.decision).toBe('bajar');
  });
  it('salto grande (martillo 10 → 11,5): antes sube reps hasta 15; con 15/15/14 sube', () => {
    const a = planificar(ex('mar-6'), ctx('mar-6', [ses('2026-12-14', 'br', { 'mar-6': [[10, 13], [10, 12], [10, 12]] })]));
    expect(a.decision).toBe('mantener');
    expect(a.series[0]).toEqual({ kg: 10, reps: 14 });
    const b = planificar(ex('mar-6'), ctx('mar-6', [ses('2026-12-14', 'br', { 'mar-6': [[10, 15], [10, 15], [10, 14]] })]));
    expect(b.decision).toBe('subir');
    expect(b.series[0].kg).toBe(11.5);
  });
  it('más fresco por el orden: solo se cuenta la mitad y no suma la rep extra', () => {
    const x4 = (kg: number, r: number): [number, number][] => [[kg, r], [kg, r], [kg, r], [kg, r]];
    const s = ses('2026-12-14', 'mar', { 'mar-1': x4(68, 8), 'mar-2': x4(59, 10), 'mar-3': x4(52, 11), 'mar-4': x4(45, 12), 'mar-5': [[12, 11], [12, 9], [12, 8]] });
    const p = planificar(ex('mar-5'), ctx('mar-5', [s], { fatiga: fatigaEnSesion, fatigaHoy: fatigaEnDia('mar-5', 'tb') }));
    expect(p.series[0].kg).toBe(12);
    expect(p.series[0].reps).toBeLessThanOrEqual(13);
    expect(p.motivo).toMatch(/más fresco/);
  });
  it('con el mismo peso nunca pide más de 2 reps sobre la última vez', () => {
    const s = [ses('2026-12-01', 'jue', { 'jue-4a': [[10, 15], [10, 15], [10, 14], [10, 14]] }), ses('2026-12-10', 'jue', { 'jue-4a': [[10, 12], [10, 11], [10, 11], [10, 10]] })];
    const p = planificar(ex('jue-4a'), ctx('jue-4a', s));
    p.series.forEach((x, k) => expect(x.reps).toBeLessThanOrEqual(s[1].ex['jue-4a'][k].reps + 2));
  });
});
