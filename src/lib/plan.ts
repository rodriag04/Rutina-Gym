/*
  Lo que toca en un ejercicio, en un solo sitio: el de la rutina, su variante u otro escrito a mano,
  en el gimnasio donde estés y con la unidad de esa máquina (kg o agujeros).
  Lo usan Entrenar, la ficha, el chat y la revisión.
*/
import { ejercicio, type DiaId, type Ejercicio } from '../data/rutina';
import { AGUJEROS, Escalera, conUsados } from './cargas';
import { escalones, pesoCorporal, revision, sesiones as sesionesApp, unidadMaquina } from './estado';
import { fatigaEnDia, fatigaEnSesion } from './fatiga';
import { ordenarSesiones, planificar, unidadDe, type ContextoPlan, type Plan } from './progresion';
import { ajusteVigente, aplicarAjuste } from './revision';
import type { Sesion, Unidad } from './tipos';
import { claveMaquina, comoLibre, comoVariante, esVariante, planLibre, planVariante } from './variantes';

export type TipoHoy = 'rutina' | 'variante' | 'libre';
export interface PlanHoy {
  principal: Ejercicio;
  /** El ejercicio tal y como se hace hoy. */
  ex: Ejercicio;
  tipo: TipoHoy;
  plan: Plan;
  unidad: Unidad;
  clave: string;
  esc: Escalera;
}

export const tipoHoy = (id: string, sustituto?: string): TipoHoy => (!sustituto ? 'rutina' : esVariante(id, sustituto) ? 'variante' : 'libre');
export function ejercicioHoy(id: string, sustituto?: string): Ejercicio {
  const ex = ejercicio(id)!;
  const t = tipoHoy(id, sustituto);
  return t === 'variante' ? comoVariante(ex) : t === 'libre' ? comoLibre(ex, sustituto!) : ex;
}

/** Pesos que has puesto de verdad en esa máquina de ese gimnasio (los de un solo día viejo no valen: podían ser a ojo). */
function usados(clave: string, gym: string | null, carga: Ejercicio['carga'], lista: Sesion[]): number[] {
  if (!gym) return [];
  const suelta = carga === 'mancuerna';
  const porSesion: number[][] = [];
  for (const s of ordenarSesiones(lista)) {
    if (s.gym !== gym) continue;
    const l: number[] = [];
    for (const [id, series] of Object.entries(s.ex)) {
      if (!ejercicio(id) || unidadDe(s, id) === 'num') continue;
      const sus = s.sustituto?.[id];
      const vale = suelta ? ejercicioHoy(id, sus).carga === 'mancuerna' : claveMaquina(id, sus) === clave;
      if (vale) for (const x of series) l.push(x.kg, ...(x.drop ? [x.drop.kg] : []));
    }
    if (l.length) porSesion.push([...new Set(l)]);
  }
  const veces = new Map<number, number>();
  porSesion.forEach((l, i) => l.forEach((k) => veces.set(k, (veces.get(k) ?? 0) + (i >= porSesion.length - 2 ? 2 : 1))));
  return [...veces].filter(([, n]) => n >= 2).map(([k]) => k);
}

/** Pesos que existen en una máquina de un gimnasio: los del gimnasio más los que ya has usado en ella. */
export function escaleraMaquina(ex: Pick<Ejercicio, 'carga'>, clave: string, gym: string | null, u: Unidad = 'kg', lista = sesionesApp.value): Escalera {
  if (u === 'num') return new Escalera(AGUJEROS);
  const base = escalones(ex.carga, gym);
  if (ex.carga === 'corporal' || ex.carga === 'lastre') return new Escalera(base);
  return new Escalera(conUsados(base, usados(clave, gym, ex.carga, lista), ex.carga !== 'mancuerna'));
}

export interface OpcionesPlan {
  gym: string | null;
  dia: DiaId;
  descarga?: boolean;
  sustituto?: string;
  unidad?: Unidad;
  sinAyuda?: boolean;
  /** Sesiones con las que calcular (por defecto, todas). */
  sesiones?: Sesion[];
  /** Sin el ajuste de la revisión: lo que dice el motor. */
  sinRevision?: boolean;
}

export function planHoy(id: string, o: OpcionesPlan): PlanHoy {
  const principal = ejercicio(id)!;
  const tipo = tipoHoy(id, o.sustituto);
  const ex = ejercicioHoy(id, o.sustituto);
  const clave = claveMaquina(id, o.sustituto);
  const unidad = o.unidad ?? unidadMaquina(clave, o.gym);
  const lista = o.sesiones ?? sesionesApp.value;
  const pc = pesoCorporal.value;
  const esc = escaleraMaquina(ex, clave, o.gym, unidad, lista);
  const ctx: ContextoPlan = {
    sesiones: lista,
    gym: o.gym,
    escalera: esc,
    pesoCorporal: pc,
    descarga: !!o.descarga,
    fatiga: fatigaEnSesion,
    fatigaHoy: fatigaEnDia(id, o.dia),
    unidad,
    sinAyuda: o.sinAyuda
  };
  let plan: Plan;
  if (tipo === 'variante') {
    // La fuente puede ser otro ejercicio: sus pesos salen de su propia máquina.
    plan = planVariante(principal, { ...ctx, escaleraDe: (e) => (e.nombre === ex.nombre ? esc : escaleraMaquina(e, e.id, o.gym, 'kg', lista)) });
  } else if (tipo === 'libre') plan = planLibre(principal, o.sustituto!, ctx);
  else {
    plan = planificar(ex, ctx);
    // La revisión del entrenador manda la próxima vez (después vuelve a mandar el motor).
    const a = o.sinRevision || o.sinAyuda || o.descarga ? undefined : ajusteVigente(id, revision.value, lista, { gym: o.gym, unidad });
    if (a) plan = aplicarAjuste(plan, ex, esc.tiene(a.kg) ? a : { ...a, kg: esc.ajustar(a.kg) }, pc);
  }
  return { principal, ex, tipo, plan: unidad === 'num' ? { ...plan, unidad } : plan, unidad, clave, esc };
}

/** Plan de la próxima vez para cada ejercicio de una sesión guardada (para revisarla). */
export const planSiguiente = (s: Sesion, todas: Sesion[]) => (id: string, sustituto?: string) =>
  planHoy(id, { gym: s.gym, dia: ejercicio(id)!.dia, sustituto, unidad: unidadDe(s, id), sesiones: todas, sinRevision: true });
