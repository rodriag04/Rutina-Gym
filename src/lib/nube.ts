import { PERFIL } from '../data/rutina';
import { errorGuardado, fijarAlmacen, type Almacen } from './db';
import type { Sesion } from './tipos';

// Almacén en la nube de Claude (capacidad `db` del artifact), solo en la versión de Claude.
// - sesiones/<id>  una sesión por documento
// - app/<clave>    ajustes, medidas, notas, borrador, chat…
// - copias/<id>    copia automática semanal (dos turnos: a y b)
// Cada documento lleva el valor en `v`. Solo se escribe lo que cambia, y de uno en uno por documento.
//
// Lo que se apunta va antes a una lista de pendientes en el móvil y sale de ella cuando Claude confirma
// que lo ha guardado. Si falla la red o se cierra la app a medias, al volver se sube solo.

interface DocSnap {
  id: string;
  exists: boolean;
  data(): Record<string, unknown> | undefined;
}
interface DocRef {
  get(): Promise<DocSnap>;
  set(d: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
}
interface ColRef {
  get(): Promise<{ docs: DocSnap[] }>;
}
export interface DbClaude {
  doc(path: string): DocRef;
  collection(path: string): ColRef;
}

const MAX_ESPERA = 10000;
const MAX_ESCRIBIR = 20000;
const idDoc = (id: string) => id.replace(/[^A-Za-z0-9_\-.~:@+]/g, '_');

function conTiempo<T>(p: Promise<T>, max = MAX_ESPERA): Promise<T> {
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('Claude no responde')), max);
    p.then(
      (v) => (clearTimeout(t), ok(v)),
      (e) => (clearTimeout(t), ko(e))
    );
  });
}

interface Pendiente {
  v?: unknown;
  borrar?: true;
}
const CLAVE_PENDIENTES = `${PERFIL.id}-pendientes`;
/** Lo tuyo: sesiones, lo que llevas a medias, medidas, notas y ajustes. La revisión la escribe Claude y no va aquí. */
const SE_APUNTA = /^(sesiones\/.+|app\/(borrador|ajustes|medidas|diario|notasEjercicio|papelera))$/;
const ESPERAS = [4000, 15000, 45000];

function leerPendientes(): Map<string, Pendiente> {
  try {
    return new Map(Object.entries(JSON.parse(localStorage.getItem(CLAVE_PENDIENTES) ?? '{}') as Record<string, Pendiente>));
  } catch {
    return new Map();
  }
}

export function crearNube(cdb: DbClaude, esperas = ESPERAS): Almacen {
  const ultimo = new Map<string, string>();
  const colas = new Map<string, Promise<void>>();
  const pend = leerPendientes();
  const borrados = new Set<string>();
  let intento = 0;
  let reloj: ReturnType<typeof setTimeout> | undefined;

  const guardarPendientes = () => {
    try {
      if (pend.size) localStorage.setItem(CLAVE_PENDIENTES, JSON.stringify(Object.fromEntries(pend)));
      else localStorage.removeItem(CLAVE_PENDIENTES);
    } catch {
      /* sin espacio: queda en memoria */
    }
  };
  const apuntar = (path: string, p: Pendiente) => {
    if (!SE_APUNTA.test(path)) return;
    pend.set(path, p);
    guardarPendientes();
  };
  const hecho = (path: string) => {
    intento = 0;
    if (pend.delete(path)) guardarPendientes();
    if (!pend.size) errorGuardado.value = null;
  };
  /** Vuelve a subir todo lo que Claude no ha confirmado. */
  const subirPendientes = () => {
    clearTimeout(reloj);
    reloj = undefined;
    for (const [path, p] of [...pend]) void (p.borrar ? borrar(path) : escribir(path, p.v));
  };
  const reintentar = () => {
    if (reloj || !pend.size) return;
    reloj = setTimeout(subirPendientes, esperas[Math.min(intento++, esperas.length - 1)]);
  };
  if (typeof window !== 'undefined') window.addEventListener?.('online', subirPendientes);

  const enCola = (path: string, f: () => Promise<void>) => {
    const p = (colas.get(path) ?? Promise.resolve()).then(f).catch((e) => {
      ultimo.delete(path);
      if (pend.has(path)) {
        errorGuardado.value = 'Sin conexión con Claude. Lo apuntado está guardado en este móvil y se sube solo.';
        reintentar();
      } else errorGuardado.value = 'No se ha podido guardar en Claude. Revisa la conexión.';
      console.warn('No se pudo guardar', path, e);
    });
    colas.set(path, p);
    return p;
  };
  const escribir = (path: string, v: unknown) => {
    const json = JSON.stringify(v ?? null);
    if (ultimo.get(path) === json) return Promise.resolve();
    ultimo.set(path, json);
    borrados.delete(path);
    apuntar(path, { v: JSON.parse(json) });
    return enCola(path, async () => {
      await conTiempo(cdb.doc(path).set({ v: JSON.parse(json) }), MAX_ESCRIBIR);
      // Si mientras tanto ha cambiado, sigue pendiente lo nuevo.
      if (ultimo.get(path) === json) hecho(path);
    });
  };
  const borrar = (path: string) => {
    ultimo.delete(path);
    borrados.add(path);
    apuntar(path, { borrar: true });
    return enCola(path, async () => {
      await conTiempo(cdb.doc(path).delete(), MAX_ESCRIBIR);
      if (!ultimo.has(path)) hecho(path);
    });
  };
  /** Las claves sueltas van a app/; con barra (copias/…), a su propia colección. */
  const ruta = (clave: string) => (clave.includes('/') ? clave : `app/${clave}`);
  const leerColeccion = async (col: string) => {
    const s = await conTiempo(cdb.collection(col).get());
    return s.docs.map((d) => ({ path: `${col}/${d.id}`, v: d.data()?.v }));
  };

  return {
    nube: true,
    async sesiones() {
      const antes = new Map(ultimo);
      const xs = await leerColeccion('sesiones');
      const out: Sesion[] = [];
      for (const { path, v } of xs) {
        // Guardada o borrada mientras llegaba la lectura: vale lo de ahora.
        if (!v || borrados.has(path) || ultimo.get(path) !== antes.get(path)) continue;
        const p = pend.get(path);
        // Pendiente de subir desde este móvil: manda, salvo que en Claude haya una versión guardada después.
        if (p && !p.borrar && (v as Sesion).guardado > (p.v as Sesion).guardado) hecho(path);
        else if (p) continue;
        ultimo.set(path, JSON.stringify(v));
        out.push(v as Sesion);
      }
      const ya = new Set(out.map((s) => s.id));
      for (const [path, p] of pend) if (path.startsWith('sesiones/') && !p.borrar) out.push(p.v as Sesion), ya.add((p.v as Sesion).id);
      for (const [path, json] of ultimo) {
        if (!path.startsWith('sesiones/') || json === antes.get(path)) continue;
        const s = JSON.parse(json) as Sesion;
        if (!ya.has(s.id)) out.push(s);
      }
      if (pend.size) setTimeout(subirPendientes, 0);
      return out;
    },
    async guardarSesiones(lista) {
      await Promise.all(lista.map((s) => escribir(`sesiones/${idDoc(s.id)}`, s)));
    },
    borrarSesion: (id) => borrar(`sesiones/${idDoc(id)}`),
    async get<T>(clave: string) {
      const antes = ultimo.get(ruta(clave));
      const d = await conTiempo(cdb.doc(ruta(clave)).get());
      const p = pend.get(ruta(clave));
      if (p) return (p.v ?? undefined) as T | undefined;
      const ahora = ultimo.get(ruta(clave));
      if (ahora !== undefined && ahora !== antes) return (JSON.parse(ahora) ?? undefined) as T | undefined;
      if (!d.exists) return undefined;
      const v = d.data()?.v;
      ultimo.set(ruta(clave), JSON.stringify(v ?? null));
      return (v ?? undefined) as T | undefined;
    },
    set: (clave, valor) => escribir(ruta(clave), valor),
    async borrarTodo() {
      const [ss, app] = await Promise.all([leerColeccion('sesiones'), leerColeccion('app')]);
      await Promise.all([...ss, ...app].map((x) => borrar(x.path)));
    }
  };
}

type Usar = (nombre: string) => Promise<unknown>;

/** Capacidad de Claude, o null fuera de Claude. */
export async function capacidad<T>(nombre: string): Promise<T | null> {
  if (!__CLAUDE__) return null;
  const claude = (window as unknown as { claude?: { use?: Usar } }).claude;
  if (!claude?.use) return null;
  try {
    return ((await claude.use(nombre)) as T) ?? null;
  } catch {
    return null;
  }
}

/**
 * Dentro de Claude pasa los datos a la nube.
 * 'fuera' = no estamos en Claude; 'fallo' = sí, pero no da la base (nunca se arranca con otra vacía: parecería que faltan datos).
 */
export async function conectarNube(): Promise<'nube' | 'fuera' | 'fallo'> {
  if (!(window as unknown as { claude?: { use?: Usar } }).claude?.use) return 'fuera';
  for (let i = 0; i < 3; i++) {
    const cdb = await capacidad<DbClaude>('db');
    if (cdb) {
      fijarAlmacen(crearNube(cdb));
      return 'nube';
    }
    await new Promise((r) => setTimeout(r, 700));
  }
  return 'fallo';
}
