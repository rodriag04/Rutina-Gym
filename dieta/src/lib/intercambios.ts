import { alimento } from './nutricion';
import type { Familia, Ingrediente, Receta } from './tipos';

// Intercambios: cambiar un ingrediente por otro equivalente sin descuadrar el plato.
// Proteína por proteína (mismos gramos de proteína) e hidrato por hidrato (mismos gramos de hidratos),
// como en las tablas de intercambios de un dietista. Luego el plan reescala el día igual que siempre.

export interface Grupo {
  id: string;
  nombre: string;
  rol: 'prot' | 'hc';
  miembros: string[];
}

export const GRUPOS: Grupo[] = [
  { id: 'principal', nombre: 'Proteína', rol: 'prot', miembros: ['pollo', 'pavo', 'ternera', 'cinta', 'solomillo', 'salmon', 'lubina', 'merluza', 'gambas', 'atun'] },
  { id: 'fiambre', nombre: 'Fiambre', rol: 'prot', miembros: ['pavo-fiambre', 'pollo-asado', 'jamon', 'lomo-emb', 'atun'] },
  { id: 'lacteo', nombre: 'Lácteo', rol: 'prot', miembros: ['yogur', 'queso-batido'] },
  { id: 'plato', nombre: 'Hidrato', rol: 'hc', miembros: ['arroz', 'pasta', 'patata', 'gnocchi', 'cuscus'] },
  // Las legumbres tienen la mitad de hidratos por gramo: cambiadas por arroz o patata saldría un plato enorme.
  { id: 'legumbre', nombre: 'Legumbre', rol: 'hc', miembros: ['garbanzos', 'lentejas'] },
  { id: 'pan', nombre: 'Pan', rol: 'hc', miembros: ['pan', 'pita', 'tortilla', 'pan-burger'] }
];

export const FAMILIA_DE: Record<string, Familia> = {
  pollo: 'pollo',
  'pollo-asado': 'pollo',
  pavo: 'pavo',
  'pavo-fiambre': 'pavo',
  cinta: 'cerdo',
  solomillo: 'cerdo',
  picada: 'ternera',
  ternera: 'ternera',
  salmon: 'salmon',
  lubina: 'lubina',
  merluza: 'merluza',
  gambas: 'marisco',
  atun: 'atun',
  jamon: 'jamon',
  'lomo-emb': 'lomo-emb',
  huevo: 'huevo',
  claras: 'huevo',
  yogur: 'lacteo',
  'queso-batido': 'lacteo',
  whey: 'lacteo'
};

/** Cómo se cocina cada alimento cuando entra por un intercambio (los pasos de la receta son del original). */
export const COCCION: Record<string, string> = {
  pollo: 'sartén 5-6 min en tiras, o airfryer a 180 ºC 14-18 min entero',
  pavo: 'sartén 3 min por lado; se seca antes que el pollo',
  ternera: 'sartén muy caliente, 1-2 min por lado',
  cinta: 'sartén 2-3 min por lado',
  solomillo: 'airfryer a 190 ºC 15-18 min, o en medallones a la sartén 3 min por lado',
  salmon: 'airfryer a 180 ºC 10-12 min, o sartén 4 min por la piel y 2 por el otro lado',
  lubina: 'sartén 3 min por la piel y 1 por el otro lado',
  merluza: 'airfryer a 190 ºC 10-12 min, o sartén 3 min por lado (descongelada la noche antes)',
  gambas: 'sartén fuerte 3-4 min, directamente congeladas',
  atun: 'no se cocina: escúrrelo y añádelo al final',
  arroz: 'vasito: 1-2 min de micro',
  pasta: 'agua hirviendo con sal, el tiempo del paquete',
  patata: 'micro el tiempo del paquete, o en gajos a la airfryer',
  gnocchi: 'sartén 5 min hasta que se doren, o 2 min hervidos',
  cuscus: 'el mismo volumen de agua hirviendo, tapado 5 min',
  garbanzos: 'del bote: lávalos, escúrrelos y caliéntalos 2 min con lo demás',
  lentejas: 'del bote: lávalas, escúrrelas y caliéntalas 2 min con lo demás'
};

export const grupoDe = (a: string, rol?: string) => GRUPOS.find((g) => g.miembros.includes(a) && (!rol || g.rol === rol));

/** Alternativas para un ingrediente de una receta (solo los que escala el plan: proteína e hidrato). */
export function opcionesIngrediente(i: Ingrediente): string[] {
  if (i.rol !== 'prot' && i.rol !== 'hc') return [];
  const g = grupoDe(i.a, i.rol);
  return g ? g.miembros.filter((x) => x !== i.a) : [];
}

/** Gramos equivalentes: mismos gramos de proteína o de hidratos. */
export function equivalente(de: string, a: string, gramos: number, rol: 'prot' | 'hc'): number {
  const x = alimento(de);
  const y = alimento(a);
  const k = rol === 'prot' ? x.p / y.p : x.c / y.c;
  return gramos * (Number.isFinite(k) && k > 0 ? k : 1);
}

const PLURAL: Record<string, string[]> = { patata: ['patatas', 'patata'] };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Cambia el nombre del alimento en un título ("Pasta con pollo" → "Pasta con pavo"). */
function renombrar(texto: string, de: string, a: string): string {
  const x = alimento(de);
  const y = alimento(a);
  const nombres = PLURAL[de] ?? [x.corto ?? x.nombre.toLowerCase()];
  const nuevo = y.corto ?? y.nombre.toLowerCase();
  for (const n of nombres) {
    const re = new RegExp(`(^|[^\\p{L}])(${n})(?=$|[^\\p{L}])`, 'iu');
    if (re.test(texto)) return texto.replace(re, (_m, pre: string, palabra: string) => pre + (palabra[0] === palabra[0].toUpperCase() ? cap(nuevo) : nuevo));
  }
  return texto;
}

const cache = new Map<string, Receta>();

/** La receta con los intercambios del día aplicados. */
export function aplicarCambios(r: Receta, cambios?: Record<string, string>): Receta {
  if (!cambios || !Object.keys(cambios).length) return r;
  const clave = `${r.id}|${JSON.stringify(cambios)}`;
  const hecho = cache.get(clave);
  if (hecho) return hecho;
  let titulo = r.titulo;
  let sub = r.sub;
  let familia = r.familia;
  const principal = r.ing.find((i) => i.rol === 'prot');
  const ing = r.ing.map((i) => {
    const a = cambios[i.a];
    if (!a || (i.rol !== 'prot' && i.rol !== 'hc') || !grupoDe(i.a, i.rol)?.miembros.includes(a)) return i;
    const k = equivalente(i.a, a, 100, i.rol) / 100;
    titulo = renombrar(titulo, i.a, a);
    sub = renombrar(sub, i.a, a);
    if (i === principal && FAMILIA_DE[a]) familia = FAMILIA_DE[a];
    const nota = i.nota && /\d|lata|vasito|tortilla|bote/.test(i.nota) ? undefined : i.nota;
    return { ...i, a, g: i.g * k, min: i.min !== undefined ? i.min * k : undefined, max: i.max !== undefined ? i.max * k : undefined, nota };
  });
  const out: Receta = { ...r, titulo, sub, familia, ing };
  cache.set(clave, out);
  return out;
}

/** Texto corto de los cambios: "pollo → pavo, arroz → patata". */
export function textoCambios(r: Receta, cambios?: Record<string, string>): string[] {
  if (!cambios) return [];
  return r.ing
    .filter((i) => cambios[i.a] && grupoDe(i.a, i.rol)?.miembros.includes(cambios[i.a]))
    .map((i) => {
      const a = cambios[i.a];
      const x = alimento(i.a);
      const y = alimento(a);
      return `${x.corto ?? x.nombre} → ${y.corto ?? y.nombre}${COCCION[a] ? `: ${COCCION[a]}` : ''}`;
    });
}
