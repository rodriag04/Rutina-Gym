/*
  Cansancio por orden: un ejercicio rinde menos si antes has hecho series que cansan el mismo músculo.
  - Mismo músculo principal (press inclinado → press plano): cada serie previa cuenta 1.
  - Músculo secundario de uno = principal del otro (press → tríceps, remo → bíceps): cuenta 0,5.
  - Factor = 1 − 1,5 % por serie equivalente, como mucho −15 %.
  Solo importa cuando cambia el orden: si un ejercicio va siempre en el mismo sitio, el factor se anula.
*/
import { MUSCULOS, type MusculoId } from '../data/musculos';
import { dia as getDia, ejercicio, type DiaId, type Ejercicio } from '../data/rutina';
import type { Sesion } from './tipos';

/** Músculo "entero" de cada porción: las cabezas del tríceps y del pecho se cansan juntas; las del deltoides no. */
function musculo(m: MusculoId): string {
  const g = MUSCULOS[m]?.grupo ?? m;
  if (g === 'hombro') return m; // anterior, lateral y posterior trabajan casi por separado
  if (g === 'espalda') return m === 'dorsal' || m === 'redondo' ? 'dorsal' : m;
  return g;
}

const prin = (e: Ejercicio) => new Set(e.musculos.p.map(musculo));
const sec = (e: Ejercicio) => new Set(e.musculos.s.map(musculo));
const corta = (a: Set<string>, b: Set<string>) => [...a].some((x) => b.has(x));

/** Cuánto cansa una serie de `prev` al ejercicio `ex` (0, 0,5 o 1). */
export function solape(prev: Ejercicio, ex: Ejercicio): number {
  if (prev.id === ex.id) return 0;
  if (corta(prin(prev), prin(ex))) return 1;
  if (corta(sec(prev), prin(ex)) || corta(prin(prev), sec(ex))) return 0.5;
  return 0;
}

export const factorFatiga = (n: number) => 1 - 0.015 * Math.min(n, 10);

/** Factor con el que llegas a `exId` hoy, según el orden del día y sus series previstas. */
export function fatigaEnDia(exId: string, diaId: DiaId): number {
  const ex = ejercicio(exId);
  if (!ex) return 1;
  let n = 0;
  for (const b of getDia(diaId).bloques) {
    if (b.includes(exId)) break; // la pareja de superserie no cansa el mismo músculo
    for (const id of b) {
      const p = ejercicio(id);
      if (p) n += solape(p, ex) * p.series;
    }
  }
  return factorFatiga(n);
}

/** Factor con el que llegaste a `exId` en una sesión pasada: orden del día y series reales apuntadas. */
export function fatigaEnSesion(exId: string, s: Sesion): number {
  const ex = ejercicio(exId);
  if (!ex) return 1;
  // El orden sale del día, no de las claves guardadas: la base de datos de Claude las devuelve por orden alfabético.
  const delDia = getDia(s.dia).bloques.flat().filter((id) => s.ex[id]);
  const orden = [...delDia, ...Object.keys(s.ex).filter((id) => !delDia.includes(id))];
  const i = orden.indexOf(exId);
  if (i <= 0) return 1;
  // La pareja de superserie no cuenta (igual que en fatigaEnDia).
  const pareja = getDia(s.dia).bloques.find((b) => b.includes(exId)) ?? [];
  let n = 0;
  for (const id of orden.slice(0, i)) {
    if (pareja.includes(id)) continue;
    const p = ejercicio(id);
    if (p) n += solape(p, ex) * (s.ex[id]?.filter((x) => !x.calentamiento && x.reps > 0).length ?? 0);
  }
  return factorFatiga(n);
}
