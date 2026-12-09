import { RECETAS } from '../data/recetas';
import { sumarDias } from './fechas';
import { cfgDia } from './generador';
import { calcularDia, type ComidaDia, type DiaCalculado } from './plan';
import { horas, objetivos, registros, semanaDe } from './estado';
import { nombreSlot } from './horario';
import type { Familia, Receta, Slot } from './tipos';

// Opciones para cambiar una comida: cada plato posible con lo que te tocaría hoy, cómo queda
// el resto del día y una puntuación de nutricionista deportivo (proteína por comida, momento del
// entreno, que el día cuadre y no repetir proteína).

export interface Marca {
  t: string;
  tipo: 'bien' | 'aviso' | 'info';
}

export interface Opcion {
  r: Receta;
  comida: ComidaDia;
  dia: DiaCalculado;
  puntos: number;
  marcas: Marca[];
  /** Otras comidas que cambian (kcal antes → después). */
  resto: { slot: Slot; antes: number; despues: number }[];
}

export type Filtro = 'para-ti' | 'rapidas' | 'sin-fuego' | 'airfryer' | 'proteina' | 'ligeras' | 'despensa' | 'pollo-pavo' | 'carne' | 'pescado' | 'huevo-lacteo';

export const FILTROS: { id: Filtro; t: string }[] = [
  { id: 'para-ti', t: 'Para ti' },
  { id: 'rapidas', t: 'Rápidas' },
  { id: 'sin-fuego', t: 'Sin cocinar' },
  { id: 'proteina', t: 'Más proteína' },
  { id: 'ligeras', t: 'Ligeras' },
  { id: 'airfryer', t: 'Airfryer' },
  { id: 'despensa', t: 'De despensa' },
  { id: 'pollo-pavo', t: 'Pollo y pavo' },
  { id: 'carne', t: 'Ternera y cerdo' },
  { id: 'pescado', t: 'Pescado' },
  { id: 'huevo-lacteo', t: 'Huevo y lácteos' }
];

const PESCADO: Familia[] = ['salmon', 'lubina', 'merluza', 'marisco', 'atun'];
const NOMBRE_FAMILIA: Partial<Record<Familia, string>> = {
  pollo: 'pollo',
  pavo: 'pavo',
  cerdo: 'cerdo',
  ternera: 'ternera',
  salmon: 'salmón',
  lubina: 'lubina',
  merluza: 'merluza',
  marisco: 'marisco',
  atun: 'atún',
  huevo: 'huevo',
  jamon: 'jamón',
  'lomo-emb': 'lomo'
};
const CUENTAN: Slot[] = ['desayuno', 'comida', 'cena'];

export const sinFuego = (r: Receta) => (r.etiquetas ?? []).some((e) => e === 'nevera' || e === 'bocadillo' || e === 'batido') || r.min <= 3;

export function pasaFiltro(o: Opcion, f: Filtro): boolean {
  const r = o.r;
  const et = r.etiquetas ?? [];
  switch (f) {
    case 'rapidas':
      return r.min <= 10;
    case 'sin-fuego':
      return sinFuego(r);
    case 'airfryer':
      return !!r.airfryer || et.includes('airfryer');
    case 'despensa':
      return et.includes('despensa');
    case 'pollo-pavo':
      return r.familia === 'pollo' || r.familia === 'pavo';
    case 'carne':
      return r.familia === 'ternera' || r.familia === 'cerdo' || r.familia === 'lomo-emb' || r.familia === 'jamon';
    case 'pescado':
      return PESCADO.includes(r.familia);
    case 'huevo-lacteo':
      return r.familia === 'huevo' || r.familia === 'lacteo';
    default:
      return true;
  }
}

export function ordenar(ops: Opcion[], f: Filtro): Opcion[] {
  const v = ops.filter((o) => pasaFiltro(o, f));
  if (f === 'proteina') return v.sort((a, b) => b.comida.macro.p - a.comida.macro.p);
  if (f === 'ligeras') return v.sort((a, b) => a.comida.macro.kcal - b.comida.macro.kcal);
  return v.sort((a, b) => b.puntos - a.puntos);
}

/** Todas las opciones para un hueco de un día, de mejor a peor para hoy. */
export function opcionesComida(fecha: string, slot: Slot): { actual?: ComidaDia; dia?: DiaCalculado; opciones: Opcion[] } {
  const sem = semanaDe(fecha);
  if (!sem) return { opciones: [] };
  const i = sem.config.dias.findIndex((d) => d.fecha === fecha);
  if (i < 0) return { opciones: [] };
  const cfg = cfgDia(sem.config, i);
  const menu = sem.menu[fecha] ?? [];
  const regs = registros.value;
  const dia = calcularDia(fecha, cfg, menu, regs, objetivos.value, horas.value);
  const actual = dia.comidas.find((c) => c.hueco.slot === slot);
  if (!actual) return { dia, opciones: [] };
  const hueco = actual.hueco;
  const actualId = menu.find((e) => e.slot === slot)?.receta;
  const otras = menu.filter((e) => e.slot !== slot);
  const vecinos = new Set([...(sem.menu[sumarDias(fecha, -1)] ?? []), ...(sem.menu[sumarDias(fecha, 1)] ?? [])].map((e) => e.receta));
  const familiasHoy = new Map<Familia, Slot>();
  for (const c of dia.comidas) if (c.hueco.slot !== slot && CUENTAN.includes(c.hueco.slot) && c.receta && !c.registro) familiasHoy.set(c.receta.familia, c.hueco.slot);
  const pescadoHoy = [...familiasHoy.keys()].some((f) => PESCADO.includes(f) && f !== 'atun');
  const antes = new Map(dia.comidas.map((c) => [c.hueco.slot, c.macro.kcal]));
  const lunesSinCompra = i === 0 && (slot === 'desayuno' || slot === 'comida' || slot === 'pre');

  const opciones: Opcion[] = [];
  for (const r of RECETAS) {
    if (!r.slots.includes(slot) || r.id === actualId || r.id === 'taper-mama') continue;
    const et = r.etiquetas ?? [];
    if (hueco.noBatido && et.includes('batido')) continue;
    const d = calcularDia(fecha, cfg, [...otras, { slot, receta: r.id }], regs, objetivos.value, horas.value);
    const comida = d.comidas.find((c) => c.hueco.slot === slot)!;
    const m = comida.macro;
    const marcas: Marca[] = [];
    let puntos = 0;

    // Proteína por comida: 0,4 g/kg (≈30 g) en cada toma reparte mejor la síntesis de músculo.
    if (slot !== 'pre') {
      if (m.p >= 30) {
        puntos += 2;
        marcas.push({ t: `${Math.round(m.p)} g de proteína`, tipo: 'bien' });
      } else if (m.p < 22) {
        puntos -= 2;
        marcas.push({ t: `Solo ${Math.round(m.p)} g de proteína`, tipo: 'aviso' });
      }
    }
    // Momento del entreno.
    if (hueco.gym === 'post') {
      if (m.c >= 60) {
        puntos += 1.5;
        marcas.push({ t: 'Ideal post-entreno', tipo: 'bien' });
      }
    } else if (hueco.gym === 'pre') {
      if (m.g <= 20 && m.c >= 35) {
        puntos += 1.5;
        marcas.push({ t: 'Ligera para entrenar', tipo: 'bien' });
      } else if (m.g > 28) {
        puntos -= 1;
        marcas.push({ t: 'Pesada antes del gym', tipo: 'aviso' });
      }
    } else if (slot === 'cena' && !cfg.gym && m.c <= 60) puntos += 0.5;
    // Variedad: no repetir proteína en el día ni plato de ayer o mañana.
    if (CUENTAN.includes(slot) && familiasHoy.has(r.familia)) {
      puntos -= 2;
      marcas.push({ t: `Repites ${NOMBRE_FAMILIA[r.familia] ?? r.familia} (${nombreSlot(familiasHoy.get(r.familia)!).toLowerCase()})`, tipo: 'aviso' });
    } else if (pescadoHoy && PESCADO.includes(r.familia) && r.familia !== 'atun') {
      puntos -= 1;
      marcas.push({ t: 'Ya hay pescado hoy', tipo: 'aviso' });
    }
    if (vecinos.has(r.id)) {
      puntos -= 1;
      marcas.push({ t: 'También ayer o mañana', tipo: 'aviso' });
    }
    // Desayuno: en clase solo vale algo que se lleve hecho.
    if (slot === 'desayuno' && !cfg.desayunoCasa && !et.includes('bocadillo')) {
      // En clase no se puede cocinar: siempre detrás de lo que se lleva hecho.
      puntos -= 6;
      marcas.push({ t: 'Para desayunar en casa', tipo: 'aviso' });
    }
    if (lunesSinCompra && r.ing.some((x) => ['pollo', 'pavo', 'ternera', 'cinta', 'solomillo', 'picada', 'salmon', 'lubina'].includes(x.a))) {
      puntos -= 1;
      marcas.push({ t: 'Necesita la compra', tipo: 'aviso' });
    }
    // Que el día cuadre.
    const dk = Math.abs(d.total.kcal - d.objetivo.kcal);
    puntos += dk <= 80 ? 1 : -dk / 150;
    if (d.objetivo.p - d.total.p > 15) {
      puntos -= 1;
      marcas.push({ t: 'El día se queda corto de proteína', tipo: 'aviso' });
    }
    if (comida.recorte) marcas.push({ t: 'Sin postre para cuadrar', tipo: 'info' });
    if (r.min <= 10) {
      puntos += 0.3;
      marcas.push({ t: `${r.min} min`, tipo: 'info' });
    }

    const resto: Opcion['resto'] = [];
    for (const c of d.comidas) {
      if (c.hueco.slot === slot || c.registro || c.hueco.libre || !c.receta) continue;
      const a = antes.get(c.hueco.slot) ?? 0;
      if (Math.abs(c.macro.kcal - a) >= 20) resto.push({ slot: c.hueco.slot, antes: a, despues: c.macro.kcal });
    }
    opciones.push({ r, comida, dia: d, puntos, marcas, resto });
  }
  return { actual, dia, opciones };
}
