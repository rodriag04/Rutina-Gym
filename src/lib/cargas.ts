import type { Carga } from '../data/rutina';

const rango = (desde: number, hasta: number, paso: number) => {
  const r: number[] = [];
  for (let v = desde; v <= hasta + 1e-9; v += paso) r.push(Math.round(v * 10) / 10);
  return r;
};

// Pilas de Basic-Fit Sevilla: placas de 10 lb (~4,5 kg) con placa extra de 5 lb (~2,3 kg).
const PILA_LB = [4.5, 9, 13.5, 18, 23, 27, 32, 36, 41, 45, 50, 54.5, 59, 64, 68, 73, 77, 82, 86, 91, 95, 100, 104, 109, 113];
const conMedias = (base: number[]) =>
  [...new Set([...base, ...base.map((v) => Math.round((v + 2.3) * 2) / 2)])].sort((a, b) => a - b);

export const ESCALONES_POR_DEFECTO: Record<Carga, number[]> = {
  mancuerna: [2, 4, 6, 6.5, 8, 9, 10, 11.5, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42.5, 45, 47.5, 50],
  'polea-lb': conMedias(PILA_LB),
  'polea-kg': rango(2.5, 120, 2.5),
  barra: rango(5, 80, 2.5),
  discos: rango(10, 300, 5),
  lastre: rango(0, 40, 2.5),
  corporal: [0, 2.5, 5, 7.5, 10, 12.5, 15, 20]
};

/** Máquinas sin kg: agujeros del pasador, contando desde arriba. */
export const AGUJEROS = rango(1, 24, 1);

/** Pilas de 10 lb sin media placa, con los kg que pone la etiqueta (gimnasio de Cabra). */
export const PILA_10LB = [4.5, 9, 13.6, 18.1, 22.7, 27.2, 31.8, 36.3, 40.8, 45.4, 50, 54.5, 59, 63.6, 68, 72.6, 77.1, 81.6, 86.2, 90.7, 95.3, 99.8, 104.3, 108.9, 113.4];
export const DE_2_5 = rango(2.5, 60, 2.5);

/**
  Escalones de una máquina: los del gimnasio más los que ya has usado en ella.
  Lo usado manda: quita el escalón teórico que quede a menos de 1 kg.
*/
export function conUsados(base: number[], usados: number[], quitar = true): number[] {
  const todos = [...new Set(usados.filter((x) => x > 0))];
  // 32 apuntado donde la placa pone 31,8: es la misma placa.
  const u = todos.filter((x) => base.includes(x) || !todos.some((y) => y !== x && base.includes(y) && Math.abs(x - y) < 0.6));
  if (!u.length) return base;
  const libres = base.filter((b) => !quitar || u.includes(b) || !u.some((x) => Math.abs(x - b) < 1.05));
  return [...new Set([...libres, ...u])].sort((a, b) => a - b);
}

export const NOMBRE_CARGA: Record<Carga, string> = {
  mancuerna: 'Mancuernas',
  'polea-lb': 'Poleas y máquinas de placas (≈4,5 kg + placa de 2,3)',
  'polea-kg': 'Poleas y máquinas en kg (2,5 en 2,5)',
  barra: 'Barras (2,5 en 2,5)',
  discos: 'Máquinas de discos (5 en 5)',
  lastre: 'Lastre de dominadas',
  corporal: 'Ejercicios con tu peso (disco opcional)'
};

export class Escalera {
  constructor(private v: number[]) {}
  /** ¿Existe este peso (±0,3)? */
  tiene(kg: number): boolean { return this.v.some((x) => Math.abs(x - kg) <= 0.3); }
  /** Índice del escalón más cercano. */
  indice(kg: number): number {
    let best = 0;
    for (let i = 1; i < this.v.length; i++) if (Math.abs(this.v[i] - kg) < Math.abs(this.v[best] - kg)) best = i;
    return best;
  }
  ajustar(kg: number): number { return this.v[this.indice(kg)]; }
  /** Siguiente escalón estrictamente por encima de kg. */
  siguiente(kg: number): number { return this.v.find((x) => x > kg + 0.6) ?? kg + 2.5; }
  /** Escalón anterior estrictamente por debajo de kg. */
  anterior(kg: number): number {
    for (let i = this.v.length - 1; i >= 0; i--) if (this.v[i] < kg - 0.6) return this.v[i];
    return kg;
  }
  /** Vecinos para el selector rápido. */
  alrededor(kg: number, n = 3): number[] {
    const i = this.indice(kg);
    const lista = this.v.slice(Math.max(0, i - n), i + n + 1);
    if (!lista.some((x) => Math.abs(x - kg) < 0.01)) lista.push(kg);
    return lista.sort((a, b) => a - b);
  }
}

/** Con peso corporal: el kg apuntado es lo que se añade (lastre o disco). */
export const conPesoCorporal = (c: Carga) => c === 'lastre' || c === 'corporal';
