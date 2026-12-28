// Cambios sobre la sesión en curso que se hacen desde varios sitios (tarjeta, hoja de "Contar a Claude").
import { dia as getDia } from '../data/rutina';
import { setBorrador, setSinKg, sustitutoHabitual, unidadBorrador, type Borrador } from './estado';
import type { Marca, Unidad } from './tipos';
import { claveMaquina } from './variantes';

const sin = <T,>(o: Record<string, T> | undefined, id: string): Record<string, T> => {
  const { [id]: _, ...r } = o ?? {};
  return r;
};

/** Variante o ejercicio hecho en su lugar (null = el de la rutina). Reinicia los pesos elegidos. */
export function conSustituto(b: Borrador, id: string, valor: string | null): Borrador {
  const sus = sin(b.sustituto, id);
  if (valor) sus[id] = valor;
  return { ...b, sustituto: Object.keys(sus).length ? sus : undefined, pesos: sin(b.pesos, id), extra: sin(b.extra, id), unidades: b.unidades ? sin(b.unidades, id) : undefined };
}

export function conMarca(b: Borrador, id: string, m: Marca, poner?: boolean): Borrador {
  const l = b.marcas?.[id] ?? [];
  const esta = l.includes(m);
  const nueva = poner ?? !esta;
  const marcas = sin(b.marcas, id);
  const r = nueva ? [...l.filter((x) => x !== m), m] : l.filter((x) => x !== m);
  if (r.length) marcas[id] = r;
  // "Sin ayuda" trae otro plan: fuera los pesos elegidos a mano.
  return { ...b, marcas, pesos: m === 'sin-ayuda' ? sin(b.pesos, id) : b.pesos };
}

/** Cambiar de gimnasio: los pesos elegidos a mano eran de otras máquinas. */
export function conGym(b: Borrador, gym: string): Borrador {
  if (b.gym === gym) return b;
  if (b.editando) return { ...b, gym };
  // Los cambios habituales de cada gimnasio (en Cabra, la prensa es de discos), solo en lo que aún no has empezado.
  const sus = { ...b.sustituto };
  const unidades: Record<string, Unidad> = {};
  for (const id of getDia(b.dia).bloques.flat()) {
    if (b.ex[id]?.some(Boolean)) {
      // Lo ya apuntado con pesos que no pueden ser agujeros (59, 22,7) sigue en kg.
      if (b.ex[id].some((s) => s && (s.kg > 24 || !Number.isInteger(s.kg)))) unidades[id] = 'kg';
      continue;
    }
    if (sus[id] && sus[id] === sustitutoHabitual(id, b.gym)) delete sus[id];
    const h = sustitutoHabitual(id, gym);
    if (h && !sus[id]) sus[id] = h;
  }
  return { ...b, gym, pesos: {}, unidades: Object.keys(unidades).length ? unidades : undefined, sustituto: Object.keys(sus).length ? sus : undefined };
}

/** Esa máquina, en ese gimnasio, se apunta por agujeros o en kg desde ahora. */
export async function fijarUnidad(b: Borrador, id: string, u: Unidad) {
  if (unidadBorrador(b, id) === u) return;
  await setSinKg(claveMaquina(id, b.sustituto?.[id]), b.gym, u === 'num');
  await setBorrador({ ...b, pesos: sin(b.pesos, id), unidades: b.editando ? { ...b.unidades, [id]: u } : b.unidades ? sin(b.unidades, id) : undefined });
}
