import { computed, effect, signal } from '@preact/signals';
import { EJERCICIOS, PERFIL, type DiaId } from '../data/rutina';
import { ESCALONES_POR_DEFECTO, Escalera } from './cargas';
import { semanaSuave } from './analisis';
import { db, pedirPersistencia } from './db';
import { hoyISO, uid } from './formato';
import type { Carga } from '../data/rutina';
import type { Ajustes, EntradaDiario, Medida, Revision, Serie, Sesion } from './tipos';

export const HISTORIAL_ORIGINAL: Sesion[] = PERFIL.historial;

export const AJUSTES_POR_DEFECTO: Ajustes = {
  gimnasios: PERFIL.gimnasios,
  gymPorDefecto: PERFIL.gymPorDefecto,
  pesoCorporal: PERFIL.pesoCorporal,
  sonido: true,
  pantallaEncendida: true,
  descarga: false,
  escalones: { ...ESCALONES_POR_DEFECTO, ...PERFIL.escalones }
};

/** Sesión en curso (se guarda en cada toque por si iOS cierra la app). */
export interface Borrador {
  dia: DiaId;
  fecha: string;
  gym: string;
  inicio: string;
  ex: Record<string, (Serie | null)[]>;
  /** Peso elegido por serie pendiente (antes de marcarla). */
  pesos: Record<string, number[]>;
  extra: Record<string, number>;
  exNotas: Record<string, string>;
  descanso?: { hasta: number; total: number; exId: string; texto: string };
  /** Id de la sesión guardada que se está editando. */
  editando?: string;
  /** Id fijo de la sesión nueva: si se guarda dos veces (doble toque, otra pestaña), se sobrescribe en vez de duplicarse. */
  id?: string;
  /** Ejercicio → variante (su id) o lo que hiciste en su lugar (texto). */
  sustituto?: Record<string, string>;
  notas?: string;
  sensacion?: { energia?: number; molestias?: string[] };
  descarga?: boolean;
}

/** Mensaje del chat con Claude (solo en la versión de Claude). */
export interface MensajeChat {
  rol: 'yo' | 'claude';
  texto: string;
  hora: string;
  fecha: string;
  error?: boolean;
  /** Cambios que hizo Claude en la app al responder. */
  cambios?: string[];
  foto?: boolean;
}

export const cargado = signal(false);
export const chat = signal<MensajeChat[]>([]);
export const sesiones = signal<Sesion[]>([]);
export const ajustes = signal<Ajustes>(AJUSTES_POR_DEFECTO);
export const diario = signal<EntradaDiario[]>([]);
export const medidas = signal<Medida[]>([]);
export const notasEjercicio = signal<Record<string, string>>({});
export const borrador = signal<Borrador | null>(null);
/** Día de rutina que se ve en Entrenar (para el color de la pestaña activa). */
export const diaEnPantalla = signal<DiaId | null>(null);
export const verificacion = signal<{ sesiones: number; series: number } | null>(null);
/** Revisión del entrenador tras cada día (la escribe Claude al guardar y cada noche). */
export const revision = signal<Revision | null>(null);
/** Dentro de Claude: se pinta la copia local mientras llegan los datos de la nube; hasta entonces no se toca. */
export const sincronizando = signal(false);
/** Claude está revisando la sesión que acabas de guardar. */
export const revisando = signal(false);

const CLAVE_COPIA = `${PERFIL.id}-copia-local`;
const COPIA = { sesiones, ajustes, diario, medidas, notasEjercicio, borrador, chat, revision } as const;
type Copia = Partial<Record<keyof typeof COPIA, unknown>>;
function leerCopia(): Copia | null {
  try {
    const t = localStorage.getItem(CLAVE_COPIA);
    return t ? (JSON.parse(t) as Copia) : null;
  } catch {
    return null;
  }
}
let copiaT: ReturnType<typeof setTimeout> | undefined;
function guardarCopia() {
  clearTimeout(copiaT);
  copiaT = setTimeout(() => {
    try {
      const o: Copia = {};
      for (const [k, sig] of Object.entries(COPIA)) o[k as keyof Copia] = (sig as { value: unknown }).value;
      localStorage.setItem(CLAVE_COPIA, JSON.stringify(o));
    } catch {
      /* sin espacio o bloqueado: la nube manda */
    }
  }, 600);
}

export const escalera = (c: Carga) => new Escalera(ajustes.value.escalones[c] ?? PERFIL.escalones?.[c] ?? ESCALONES_POR_DEFECTO[c]);
export const pesoCorporal = computed(() => {
  const conPeso = [...medidas.value].filter((m) => m.peso).sort((a, b) => a.fecha.localeCompare(b.fecha));
  return conPeso.at(-1)?.peso ?? ajustes.value.pesoCorporal;
});

export const contarSeries = (ss: Sesion[]) => ss.reduce((a, s) => a + Object.values(s.ex).reduce((b, x) => b + x.length, 0), 0);

/** Notas iniciales de corrección (del contexto) para cada ejercicio. */
function notasIniciales(): Record<string, string> {
  const o: Record<string, string> = {};
  for (const e of EJERCICIOS) if (e.notaInicial) o[e.id] = e.notaInicial;
  return o;
}

export async function iniciar() {
  pedirPersistencia();
  // Dentro de Claude cada lectura va por la red: se enseña ya la última copia y se sincroniza detrás.
  const copia = db.nube ? leerCopia() : null;
  if (copia?.sesiones) {
    for (const [k, sig] of Object.entries(COPIA)) if (copia[k as keyof Copia] !== undefined) (sig as { value: unknown }).value = copia[k as keyof Copia];
    sincronizando.value = true;
    cargado.value = true;
  }
  // Todas las lecturas en una sola tanda: dentro de Claude cada una va por la red.
  const resto = Promise.all([
    db.get<Ajustes>('ajustes'),
    db.get<EntradaDiario[]>('diario'),
    db.get<Medida[]>('medidas'),
    db.get<Record<string, string>>('notasEjercicio'),
    db.get<Borrador>('borrador'),
    db.nube ? db.get<MensajeChat[]>('chat') : Promise.resolve(undefined),
    db.get<Revision>('revision')
  ]);
  let [lista, meta] = await Promise.all([db.sesiones(), db.get<{ importado?: string }>('meta')]);
  if (!meta?.importado) {
    // Primer arranque: importa el historial completo y lo verifica.
    const existentes = new Set(lista.map((s) => s.id));
    const nuevas = HISTORIAL_ORIGINAL.filter((s) => !existentes.has(s.id));
    await db.guardarSesiones(nuevas);
    lista = await db.sesiones();
    await db.set('meta', { importado: new Date().toISOString() });
  }
  if (HISTORIAL_ORIGINAL.length) {
    const ids = new Set(HISTORIAL_ORIGINAL.map((s) => s.id));
    const imp = lista.filter((s) => ids.has(s.id));
    verificacion.value = { sesiones: imp.length, series: contarSeries(imp) };
  }

  sesiones.value = lista;
  const [aj, di, me, no, bo, ch, re] = await resto;
  ajustes.value = { ...AJUSTES_POR_DEFECTO, ...(aj ?? {}) };
  diario.value = di ?? [];
  medidas.value = me ?? PERFIL.medidasIniciales;
  notasEjercicio.value = no ?? notasIniciales();
  borrador.value = bo ?? null;
  if (db.nube) chat.value = ch ?? [];
  revision.value = re ?? null;
  cargado.value = true;
  sincronizando.value = false;
  if (db.nube) {
    // La copia local sigue cada cambio.
    effect(() => {
      for (const sig of Object.values(COPIA)) void sig.value;
      guardarCopia();
    });
  }
}

export async function setRevision(r: Revision | null) {
  revision.value = r;
  await db.set('revision', r);
}

export async function guardarSesion(s: Sesion) {
  await db.guardarSesiones([s]);
  sesiones.value = [...sesiones.value.filter((x) => x.id !== s.id), s];
}
export async function borrarSesion(id: string) {
  await db.borrarSesion(id);
  sesiones.value = sesiones.value.filter((x) => x.id !== id);
}
export async function setAjustes(p: Partial<Ajustes>) {
  ajustes.value = { ...ajustes.value, ...p };
  await db.set('ajustes', ajustes.value);
}
export async function setDiario(l: EntradaDiario[]) {
  diario.value = l;
  await db.set('diario', l);
}
export async function setMedidas(l: Medida[]) {
  medidas.value = l;
  await db.set('medidas', l);
}
export async function setNota(exId: string, texto: string) {
  notasEjercicio.value = { ...notasEjercicio.value, [exId]: texto };
  await db.set('notasEjercicio', notasEjercicio.value);
}
export async function setChat(l: MensajeChat[]) {
  chat.value = l.slice(-80);
  await db.set('chat', chat.value);
}
export async function setBorrador(b: Borrador | null) {
  borrador.value = b;
  await db.set('borrador', b);
}

export function nuevoBorrador(dia: DiaId, gym?: string): Borrador {
  return {
    id: `${hoyISO()}-${dia}-${uid().slice(0, 4)}`,
    dia,
    fecha: hoyISO(),
    gym: gym ?? ajustes.value.gymPorDefecto,
    inicio: new Date().toISOString(),
    ex: {},
    pesos: {},
    extra: {},
    exNotas: {},
    descarga: descargaActiva()
  };
}

/** Descarga manual (Ajustes) o semana suave fija del perfil. */
export function descargaActiva(): boolean {
  return ajustes.value.descarga || (!!PERFIL.descargaCada && semanaSuave(sesiones.value, hoyISO(), PERFIL.descargaCada));
}

/** Abre una sesión guardada para editarla con la misma pantalla de entrenar. */
export function borradorDesde(s: Sesion): Borrador {
  return {
    dia: s.dia,
    fecha: s.fecha,
    gym: s.gym ?? ajustes.value.gymPorDefecto,
    inicio: s.guardado,
    ex: Object.fromEntries(Object.entries(s.ex).map(([k, v]) => [k, v.map((x) => ({ ...x }))])),
    pesos: {},
    extra: {},
    exNotas: { ...(s.exNotas ?? {}) },
    editando: s.id,
    sustituto: s.sustituto ? { ...s.sustituto } : undefined,
    notas: s.notas,
    sensacion: s.sensacion,
    descarga: s.descarga
  };
}

/** La sesión que se guarda a partir de la que está en curso (id fijo: guardar dos veces no duplica). */
export function sesionDesde(b: Borrador): Sesion {
  const ex: Sesion['ex'] = {};
  for (const [id, l] of Object.entries(b.ex)) {
    const ok = l.filter((x): x is NonNullable<typeof x> => !!x);
    if (ok.length) ex[id] = ok;
  }
  const exNotas = Object.fromEntries(Object.entries(b.exNotas).filter(([, v]) => v.trim()));
  const sustituto = Object.fromEntries(Object.entries(b.sustituto ?? {}).filter(([id, v]) => v && ex[id]?.length));
  const dur = Math.round((Date.now() - new Date(b.inicio).getTime()) / 60000);
  return {
    id: b.editando ?? b.id ?? `${b.fecha}-${b.dia}-${uid().slice(0, 4)}`,
    fecha: b.fecha,
    dia: b.dia,
    gym: b.gym,
    gymConfirmado: true,
    notas: b.notas ?? '',
    ex,
    exNotas: Object.keys(exNotas).length ? exNotas : undefined,
    sustituto: Object.keys(sustituto).length ? sustituto : undefined,
    sensacion: b.sensacion,
    descarga: b.descarga || undefined,
    guardado: new Date().toISOString(),
    origen: 'app',
    duracionMin: b.editando ? undefined : dur > 0 && dur < 240 ? dur : undefined
  };
}

export const seriesHechas = (b: Borrador | null) =>
  b ? Object.values(b.ex).reduce((a, l) => a + l.filter(Boolean).length, 0) : 0;

/** Importa una copia (JSON exportado). Combina por id: lo de la copia gana. */
export async function importarCopia(datos: {
  sesiones?: Sesion[];
  diario?: EntradaDiario[];
  medidas?: Medida[];
  notasEjercicio?: Record<string, string>;
  ajustes?: Ajustes;
}) {
  if (datos.sesiones?.length) await db.guardarSesiones(datos.sesiones);
  sesiones.value = await db.sesiones();
  if (datos.diario) {
    const m = new Map(diario.value.map((d) => [d.id, d]));
    datos.diario.forEach((d) => m.set(d.id, d));
    await setDiario([...m.values()]);
  }
  if (datos.medidas) {
    const m = new Map(medidas.value.map((d) => [d.fecha, d]));
    datos.medidas.forEach((d) => m.set(d.fecha, d));
    await setMedidas([...m.values()]);
  }
  if (datos.notasEjercicio) {
    notasEjercicio.value = { ...notasEjercicio.value, ...datos.notasEjercicio };
    await db.set('notasEjercicio', notasEjercicio.value);
  }
  if (datos.ajustes) await setAjustes(datos.ajustes);
}

export async function restaurarOriginal() {
  await db.guardarSesiones(HISTORIAL_ORIGINAL);
  sesiones.value = await db.sesiones();
  const ids = new Set(HISTORIAL_ORIGINAL.map((s) => s.id));
  const imp = sesiones.value.filter((s) => ids.has(s.id));
  verificacion.value = { sesiones: imp.length, series: contarSeries(imp) };
}

export async function borrarTodo() {
  await db.borrarTodo();
  location.reload();
}
