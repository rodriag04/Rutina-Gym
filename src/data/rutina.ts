// Datos de la persona: se eligen al compilar (PERFIL=rodrigo | maricarmen). Ver src/perfiles/.
import { perfil } from '@perfil';
import { duracionBloques } from './tiempo';
import type { Dia, DiaId, Ejercicio } from './tipos';

export type { Carga, Dia, DiaId, Ejercicio, Perfil, Variante } from './tipos';

export const PERFIL = perfil;
export const EJERCICIOS = perfil.ejercicios;
/** Días de la rutina vigente (pestañas, semana, avisos). */
export const DIAS = perfil.dias.filter((d) => !d.retirado);
/** Todos, también los de rutinas anteriores (para ver sesiones antiguas). */
export const TODOS_DIAS = perfil.dias;
export const ORDEN_SEMANA = perfil.ordenSemana;
export const CAMBIOS_RUTINA = perfil.cambios;

const porId = new Map(EJERCICIOS.map((e) => [e.id, e]));
export const ejercicio = (id: string): Ejercicio | undefined => porId.get(id);
/** Un ejercicio por su id o por el de su variante ("lun-3v"). */
export function conVariante(id: string): { principal: Ejercicio; esVariante: boolean } | undefined {
  const e = porId.get(id);
  if (e) return { principal: e, esVariante: false };
  const p = EJERCICIOS.find((x) => x.variante?.id === id);
  return p && { principal: p, esVariante: true };
}
export const dia = (id: DiaId): Dia => TODOS_DIAS.find((d) => d.id === id) ?? DIAS[0];
/** Día al que equivale otro (el alternativo cuenta como domingo). */
export const equivalente = (id: DiaId): DiaId => perfil.equivalencias?.[id] ?? id;

/** Ejercicios activos de un día, en orden. */
export const ejerciciosDia = (id: DiaId): Ejercicio[] => dia(id).bloques.flat().map((x) => porId.get(x)!);

/** Etiqueta de posición: 1, 2, 3a, 3b… calculada del orden real (los ids no cambian). */
export function etiquetas(id: DiaId, bloques = dia(id).bloques): Map<string, string> {
  const m = new Map<string, string>();
  bloques.forEach((b, i) => {
    b.forEach((ex, j) => m.set(ex, b.length > 1 ? `${i + 1}${'ab'[j]}` : `${i + 1}`));
  });
  return m;
}

/** Bloque (superserie o no) al que pertenece un ejercicio. */
export function bloqueDe(exId: string): string[] | undefined {
  for (const d of [...DIAS, ...TODOS_DIAS]) for (const b of d.bloques) if (b.includes(exId)) return b;
  return undefined;
}

/** Duración estimada del día en minutos. */
export const duracionEstimada = (id: DiaId, descarga = false): number =>
  duracionBloques(dia(id).bloques.map((b) => b.map((x) => porId.get(x)!)), descarga);
