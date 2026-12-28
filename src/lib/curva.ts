// Curvas de fuerza de un ejercicio: una por gimnasio en poleas y máquinas, una sola en mancuernas y barras.
import type { Punto } from '../components/Grafica';
import { gymHoy, nombreGym, sesiones } from './estado';
import { diasEntre, kg as fkg, pesoTxt } from './formato';
import { ejercicioHoy, tipoHoy } from './plan';
import { e1rm, limpias, pesoLibre, rendimiento, seComparan, sesionesDe, unidadDe } from './progresion';
import type { Sesion, Unidad } from './tipos';
import { sesionesLibre, sesionesVariante } from './variantes';
import { ejercicio } from '../data/rutina';

export interface Curva {
  clave: string;
  nombre: string;
  unidad: Unidad;
  puntos: Punto[];
  /** Mejor serie de la última sesión: "27,5×10". */
  ultima: string;
}

/** Sesiones de un ejercicio tal como se hizo (rutina, variante u otro), más reciente primero. */
export function historial(id: string, sustituto?: string): Sesion[] {
  const t = tipoHoy(id, sustituto);
  const l = t === 'rutina' ? sesionesDe(id, sesiones.value) : t === 'variante' ? sesionesVariante(ejercicio(id)!, sesiones.value) : sesionesLibre(id, sustituto!, sesiones.value);
  return [...l].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.guardado.localeCompare(a.guardado));
}

export function curvas(id: string, pc: number, sustituto?: string): Curva[] {
  const ex = ejercicioHoy(id, sustituto);
  const libre = pesoLibre(ex.carga);
  const grupos = new Map<string, Sesion[]>();
  for (const s of historial(id, sustituto).reverse()) {
    if (!s.ex[id]?.length) continue;
    const u = unidadDe(s, id);
    let k = `${s.gym ?? '?'}|${u}`;
    if (libre && u === 'kg') {
      // Se juntan todos los gimnasios salvo que ese día se apuntara de otra forma (p. ej. solo el disco de un lado).
      const prev = grupos.get('todos')?.at(-1);
      if (!prev || seComparan(ex, s, prev)) k = 'todos';
    }
    grupos.set(k, [...(grupos.get(k) ?? []), s]);
  }
  const hoy = gymHoy();
  return [...grupos]
    .map(([clave, ss]) => {
      const [gym, u] = clave === 'todos' ? ['', 'kg'] : clave.split('|');
      const puntos = ss
        .map((s) => {
          const c = limpias(s.ex[id], ex);
          const mejor = c.reduce((m, x) => (e1rm(x.kg, x.reps) > e1rm(m.kg, m.reps) ? x : m), c[0]);
          return { fecha: s.fecha, valor: Math.round(rendimiento(s.ex[id], ex, pc) * 10) / 10, etiqueta: mejor ? `${u === 'num' ? 'ag. ' : ''}${fkg(mejor.kg)}×${mejor.reps}` : '' };
        })
        .filter((p) => p.valor > 0);
      return { clave, nombre: clave === 'todos' ? 'Todos los gimnasios' : nombreGym(gym === '?' ? null : gym, true), unidad: u as Unidad, puntos, ultima: puntos.at(-1)?.etiqueta ?? '' };
    })
    .filter((c) => c.puntos.length)
    .sort((a, b) => Number(b.clave.startsWith(`${hoy}|`)) - Number(a.clave.startsWith(`${hoy}|`)) || b.puntos.length - a.puntos.length);
}

/** La curva que se enseña en listas: la más reciente en la que ya hay línea. */
export function curvaPrincipal(id: string, pc: number): Curva | undefined {
  const l = curvas(id, pc);
  const fin = (c: Curva) => c.puntos.at(-1)!.fecha;
  const orden = [...l].sort((a, b) => fin(b).localeCompare(fin(a)));
  const nueva = orden[0];
  if (!nueva) return undefined;
  // Con dos puntos ya hay línea; si la más larga es de hace más de un mes, mejor el dato reciente.
  const larga = orden.find((c) => c.puntos.length >= 2);
  return larga && diasEntre(fin(larga), fin(nueva)) <= 31 ? larga : nueva;
}

export const valorTxt = (n: number, u: Unidad) => (u === 'num' ? `${fkg(n)} ag.` : pesoTxt(n));
