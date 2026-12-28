import { computed, effect, signal } from '@preact/signals';
import { dia as getDia, ejercicio, EJERCICIOS, PERFIL, type DiaId } from '../data/rutina';
import { AGUJEROS, ESCALONES_POR_DEFECTO, Escalera } from './cargas';
import { semanaSuave } from './analisis';
import { db, errorGuardado, pedirPersistencia } from './db';
import { diasEntre, hoyISO, uid } from './formato';
import { ordenarSesiones, unidadDe } from './progresion';
import { claveMaquina, esVariante } from './variantes';
import type { Carga } from '../data/rutina';
import type { Ajustes, EntradaDiario, Gimnasio, Marca, Medida, Revision, Serie, Sesion, Unidad } from './tipos';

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

/** Ajustes guardados + lo que la app haya añadido después (gimnasios nuevos, sus pesos y máquinas sin kg). */
export function completarAjustes(guardados?: Partial<Ajustes> | null): Ajustes {
  const a: Ajustes = { ...AJUSTES_POR_DEFECTO, ...(guardados ?? {}) };
  const quitados = new Set(a.gimnasiosQuitados ?? []);
  const mios = new Map(a.gimnasios.map((g) => [g.id, g]));
  const delPerfil = PERFIL.gimnasios.filter((g) => !quitados.has(g.id)).map((g) => ({ ...g, ...(mios.get(g.id) ?? {}) }));
  const ids = new Set(PERFIL.gimnasios.map((g) => g.id));
  a.gimnasios = [...delPerfil, ...a.gimnasios.filter((g) => !ids.has(g.id))];
  return a;
}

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
  /** Unidad fijada a mano (sesiones que se editan); si no, manda la del gimnasio. */
  unidades?: Record<string, Unidad>;
  marcas?: Record<string, Marca[]>;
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
  /** Ejercicio desde el que se escribió. */
  ej?: string;
}

export const cargado = signal(false);
export const chat = signal<MensajeChat[]>([]);
export const sesiones = signal<Sesion[]>([]);
/** Sesiones borradas (se pueden recuperar en Ajustes). */
export const papelera = signal<(Sesion & { borrada: string })[]>([]);
interface CopiaAuto { turno: 'a' | 'b'; fecha: string; sesiones: number; series: number; partes: number }
interface Meta { importado?: string; copia?: CopiaAuto; anterior?: CopiaAuto }
export const meta = signal<Meta>({});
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
/** Dentro de Claude, no se han podido leer los datos al abrir (y no hay copia en el móvil). */
export const falloInicio = signal(false);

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

export const gimnasio = (id: string | null | undefined): Gimnasio | undefined => ajustes.value.gimnasios.find((g) => g.id === id);
export const nombreGym = (id: string | null | undefined, corto = false): string => {
  const g = gimnasio(id);
  return g ? (corto && g.corto) || g.nombre : 'sin confirmar';
};
/** Pesos generales de un tipo de carga en un gimnasio. Los de una máquina concreta, en plan.ts (escaleraMaquina). */
export const escalones = (c: Carga, gym?: string | null): number[] =>
  gimnasio(gym)?.escalones?.[c] ?? ajustes.value.escalones[c] ?? PERFIL.escalones?.[c] ?? ESCALONES_POR_DEFECTO[c];
export const escalera = (c: Carga, gym?: string | null, u: Unidad = 'kg') => new Escalera(u === 'num' ? AGUJEROS : escalones(c, gym));
/** ¿Esa máquina se apunta por agujeros en ese gimnasio? */
export const unidadMaquina = (clave: string, gym: string | null | undefined): Unidad => (gimnasio(gym)?.sinKg?.includes(clave) ? 'num' : 'kg');
export async function setSinKg(clave: string, gym: string, sin: boolean) {
  await setAjustes({
    gimnasios: ajustes.value.gimnasios.map((g) => {
      if (g.id !== gym) return g;
      const l = (g.sinKg ?? []).filter((x) => x !== clave);
      return { ...g, sinKg: sin ? [...l, clave] : l };
    })
  });
}

const DIAS_GYM = 21;
/** Gimnasio de hoy: el de la última sesión si es reciente; si no, el de por defecto. */
export function gymHoy(): string {
  const u = ordenarSesiones(sesiones.value).at(-1);
  if (u?.gym && gimnasio(u.gym) && diasEntre(u.fecha, hoyISO()) <= DIAS_GYM) return u.gym;
  return ajustes.value.gymPorDefecto;
}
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

let siguiendo = false;
/** La copia del móvil sigue cada cambio. */
function seguirCopia() {
  if (siguiendo) return;
  siguiendo = true;
  effect(() => {
    for (const sig of Object.values(COPIA)) void sig.value;
    guardarCopia();
  });
}

export async function iniciar() {
  pedirPersistencia();
  // Dentro de Claude cada lectura va por la red: se enseña ya la última copia y se sincroniza detrás.
  const copia = db.nube ? leerCopia() : null;
  if (copia?.sesiones) {
    for (const [k, sig] of Object.entries(COPIA)) if (copia[k as keyof Copia] !== undefined) (sig as { value: unknown }).value = copia[k as keyof Copia];
    sincronizando.value = true;
    cargado.value = true;
    // Si Claude no responde, se sigue con la copia. Lo que apuntes queda pendiente (nube.ts) y se sube solo.
    for (let i = 0; ; i++) {
      try {
        return await leerTodo();
      } catch (e) {
        console.warn('Sin respuesta de Claude', e);
        sincronizando.value = false;
        errorGuardado.value = 'Sin conexión con Claude: ves la última copia. Puedes apuntar, se sube solo al volver.';
        seguirCopia();
        await new Promise((r) => setTimeout(r, Math.min(60000, 10000 * (i + 1))));
      }
    }
  }
  await leerTodo();
}

async function leerTodo() {
  // Todas las lecturas en una sola tanda: dentro de Claude cada una va por la red.
  const resto = Promise.all([
    db.get<Ajustes>('ajustes'),
    db.get<EntradaDiario[]>('diario'),
    db.get<Medida[]>('medidas'),
    db.get<Record<string, string>>('notasEjercicio'),
    db.get<Borrador>('borrador'),
    db.nube ? db.get<MensajeChat[]>('chat') : Promise.resolve(undefined),
    db.get<Revision>('revision'),
    db.get<(Sesion & { borrada: string })[]>('papelera')
  ]);
  resto.catch(() => {}); // si falla, lo dice el await de abajo
  let [lista, m] = await Promise.all([db.sesiones(), db.get<Meta>('meta')]);
  if (!m?.importado) {
    // Primer arranque: importa el historial completo y lo verifica.
    const existentes = new Set(lista.map((s) => s.id));
    const nuevas = HISTORIAL_ORIGINAL.filter((s) => !existentes.has(s.id));
    await db.guardarSesiones(nuevas);
    lista = await db.sesiones();
    m = { ...m, importado: new Date().toISOString() };
    await db.set('meta', m);
  }
  meta.value = m;
  if (HISTORIAL_ORIGINAL.length) {
    const ids = new Set(HISTORIAL_ORIGINAL.map((s) => s.id));
    const imp = lista.filter((s) => ids.has(s.id));
    verificacion.value = { sesiones: imp.length, series: contarSeries(imp) };
  }

  sesiones.value = lista;
  const [aj, di, me, no, bo, ch, re, pa] = await resto;
  ajustes.value = completarAjustes(aj);
  diario.value = di ?? [];
  medidas.value = me ?? PERFIL.medidasIniciales;
  notasEjercicio.value = no ?? notasIniciales();
  borrador.value = bo ?? null;
  if (db.nube) chat.value = ch ?? [];
  revision.value = re ?? null;
  papelera.value = pa ?? [];
  cargado.value = true;
  sincronizando.value = false;
  if (db.nube) {
    seguirCopia();
    void copiaSemanal();
  }
}

const POR_PARTE = 80;
/** Copia automática en la nube cada 7 días, en dos turnos: siempre queda una anterior entera. */
export async function copiaSemanal(ahora = false) {
  const lista = sesiones.value;
  const u = meta.value.copia;
  if (!db.nube || !lista.length) return;
  if (!ahora && u && diasEntre(u.fecha.slice(0, 10), hoyISO()) < 7) return;
  // Si faltan sesiones que no has borrado tú, no se pisa la copia buena.
  if (u && lista.length < u.sesiones - papelera.value.length) return;
  const turno = u?.turno === 'a' ? 'b' : 'a';
  const partes = Math.ceil(lista.length / POR_PARTE);
  const orden = ordenarSesiones(lista);
  for (let i = 0; i < partes; i++) await db.set(`copias/auto-${turno}-${i}`, orden.slice(i * POR_PARTE, (i + 1) * POR_PARTE));
  await db.set(`copias/auto-${turno}-app`, { ajustes: ajustes.value, diario: diario.value, medidas: medidas.value, notasEjercicio: notasEjercicio.value });
  meta.value = { ...meta.value, copia: { turno, fecha: new Date().toISOString(), sesiones: lista.length, series: contarSeries(lista), partes }, anterior: u };
  await db.set('meta', meta.value);
}

/** Vuelve a poner las sesiones que estén en las copias automáticas y falten en la app. Devuelve cuántas. */
export async function recuperarDeCopias(): Promise<number> {
  const fuera = new Set([...sesiones.value.map((s) => s.id), ...papelera.value.map((s) => s.id)]);
  const faltan = new Map<string, Sesion>();
  for (const c of [meta.value.copia, meta.value.anterior]) {
    if (!c) continue;
    for (let i = 0; i < c.partes; i++) {
      for (const s of (await db.get<Sesion[]>(`copias/auto-${c.turno}-${i}`)) ?? []) if (!fuera.has(s.id) && !faltan.has(s.id)) faltan.set(s.id, s);
    }
  }
  const l = [...faltan.values()];
  if (l.length) {
    await db.guardarSesiones(l);
    sesiones.value = [...sesiones.value, ...l];
  }
  return l.length;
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
  const s = sesiones.value.find((x) => x.id === id);
  if (s) {
    // Primero a la papelera: si algo falla a medias, la sesión sigue en algún sitio.
    papelera.value = [{ ...s, borrada: new Date().toISOString() }, ...papelera.value.filter((x) => x.id !== id)].slice(0, 30);
    await db.set('papelera', papelera.value);
  }
  await db.borrarSesion(id);
  sesiones.value = sesiones.value.filter((x) => x.id !== id);
}
export async function recuperarSesion(id: string) {
  const p = papelera.value.find((x) => x.id === id);
  if (!p) return;
  const { borrada: _b, ...s } = p;
  await guardarSesion(s);
  papelera.value = papelera.value.filter((x) => x.id !== id);
  await db.set('papelera', papelera.value);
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

/**
  En un gimnasio donde un ejercicio de la rutina nunca lo has hecho y siempre lo cambias por lo mismo
  (en Cabra la prensa es de discos), ese día ya sale cambiado. En el de por defecto manda la rutina.
*/
export function sustitutoHabitual(id: string, gym: string): string | undefined {
  if (gym === ajustes.value.gymPorDefecto) return undefined;
  const aqui = ordenarSesiones(sesiones.value).filter((s) => s.gym === gym && s.ex[id]?.length);
  if (!aqui.length || aqui.some((s) => !s.sustituto?.[id] || s.marcas?.[id]?.includes('ocupada'))) return undefined;
  const u = aqui.at(-1)!.sustituto![id];
  return esVariante(id, u) ? ejercicio(id)!.variante!.id : u;
}
export function sustitutosHabituales(dia: DiaId, gym: string): Record<string, string> | undefined {
  const l = getDia(dia).bloques.flat().map((id) => [id, sustitutoHabitual(id, gym)] as const).filter((x): x is readonly [string, string] => !!x[1]);
  return l.length ? Object.fromEntries(l) : undefined;
}

export function nuevoBorrador(dia: DiaId, donde?: string): Borrador {
  const gym = donde ?? gymHoy();
  return {
    id: `${hoyISO()}-${dia}-${uid().slice(0, 4)}`,
    dia,
    fecha: hoyISO(),
    gym,
    sustituto: sustitutosHabituales(dia, gym),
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
    descarga: s.descarga,
    unidades: Object.fromEntries(Object.keys(s.ex).map((id) => [id, unidadDe(s, id)])),
    marcas: s.marcas ? { ...s.marcas } : undefined
  };
}

/** Cómo se apunta hoy un ejercicio: kg o agujeros. */
export const unidadBorrador = (b: Borrador, id: string): Unidad => b.unidades?.[id] ?? unidadMaquina(claveMaquina(id, b.sustituto?.[id]), b.gym);

/** La sesión que se guarda a partir de la que está en curso (id fijo: guardar dos veces no duplica). */
export function sesionDesde(b: Borrador): Sesion {
  const ex: Sesion['ex'] = {};
  for (const [id, l] of Object.entries(b.ex)) {
    const ok = l.filter((x): x is NonNullable<typeof x> => !!x);
    if (ok.length) ex[id] = ok;
  }
  const exNotas = Object.fromEntries(Object.entries(b.exNotas).filter(([, v]) => v.trim()));
  const sustituto = Object.fromEntries(Object.entries(b.sustituto ?? {}).filter(([id, v]) => v && ex[id]?.length));
  const unidades = Object.fromEntries(Object.keys(ex).filter((id) => unidadBorrador(b, id) === 'num').map((id) => [id, 'num' as const]));
  const marcas = Object.fromEntries(Object.entries(b.marcas ?? {}).filter(([, m]) => m.length));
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
    ...(Object.keys(unidades).length ? { unidades } : {}),
    ...(Object.keys(marcas).length ? { marcas } : {}),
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
  if (datos.ajustes) await setAjustes(completarAjustes(datos.ajustes));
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
