import { DIAS, PERFIL, dia as getDia, ejercicio, type DiaId, type Ejercicio } from '../data/rutina';
import { diaSugerido, textoSeries } from './analisis';
import {
  ajustes,
  borrador,
  descargaActiva,
  diario,
  guardarSesion,
  gymHoy,
  nombreGym,
  setSinKg,
  unidadBorrador,
  borrarSesion,
  medidas,
  notasEjercicio,
  nuevoBorrador,
  revisando,
  revision,
  seriesHechas,
  sesiones,
  setAjustes,
  setBorrador,
  setDiario,
  setMedidas,
  setNota,
  setRevision,
  type Borrador
} from './estado';
import { NOMBRE_MARCA, PROMPT_REVISION, REGLAS_FIJAS, ajusteVigente, contextoRevision, leerRevision } from './revision';
import { db } from './db';
import { informeClaude } from './exportar';
import { fechaLarga, hoyISO, kg as fkg, pesoTxt, uid } from './formato';
import { capacidad } from './nube';
import { planHoy, planSiguiente, type PlanHoy } from './plan';
import { ordenarSesiones, unidadDe } from './progresion';
import type { Ajustes, EntradaDiario, Marca, Medida, Revision, Serie, Sesion, Unidad } from './tipos';
import { claveMaquina, nombreSustituto, sesionesVariante } from './variantes';

// El entrenador dentro de la app (solo en la versión de Claude): Claude recibe el estado de la
// app en el mensaje y puede cambiarla con funciones de la página (capacidad `sample`).

export interface Turno {
  role: 'user' | 'assistant';
  content: string;
}
export interface Herramienta {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  execute(input: Record<string, unknown>): unknown;
}
export type Sample = ((
  input: string | Turno[],
  opts?: { onText?: (u: { text: string }) => void; signal?: AbortSignal; tools?: Herramienta[]; images?: Blob[]; cache?: boolean }
) => Promise<{ text: string; truncated: boolean }>) & {
  limits(): Promise<{ images?: unknown; tools?: unknown }>;
};
export interface ErrorSample {
  code: string;
  message: string;
  text?: string;
  reason?: string;
}

export const usarSample = () => capacidad<Sample>('sample');

const ahoraHora = () => new Date().toTimeString().slice(0, 5);
const seriesTxt = (l: { kg: number; reps: number }[], u: Unidad = 'kg') => (u === 'num' ? 'agujero ' : '') + l.map((s) => `${fkg(s.kg)}×${s.reps}`).join(' · ');

/** Plan de hoy de un ejercicio, como se vaya a hacer (rutina, variante u otra cosa). */
function planDe(ex: Ejercicio, b: Borrador | null, sustituto = b?.sustituto?.[ex.id]): PlanHoy {
  return planHoy(ex.id, {
    sesiones: sesiones.value.filter((s) => s.id !== b?.editando && (!b || s.fecha <= b.fecha)),
    gym: b?.gym ?? gymHoy(),
    dia: b && enDia(b.dia, ex.id) ? b.dia : ex.dia,
    descarga: b?.descarga ?? descargaActiva(),
    sustituto,
    unidad: b && sustituto === b.sustituto?.[ex.id] ? unidadBorrador(b, ex.id) : undefined,
    sinAyuda: b?.marcas?.[ex.id]?.includes('sin-ayuda')
  });
}

/** Una línea por ejercicio: qué toca, qué lleva apuntado y qué ha marcado. */
export function lineaEjercicio(id: string, b: Borrador | null): string {
  const { principal, plan, ex, tipo, unidad } = planDe(ejercicio(id)!, b);
  const hechas = (b?.ex[id] ?? []).filter((x): x is Serie => !!x);
  const partes = [
    `- ${id} · ${ex.nombre}${tipo === 'variante' ? ` (variante de ${principal.corto})` : tipo === 'libre' ? ` [en lugar de ${principal.corto}]` : ''}`,
    `toca ${plan.decision === 'nuevo' ? `elegir ${unidad === 'num' ? 'agujero' : 'peso'}, ${ex.min}-${ex.max} reps` : seriesTxt(plan.series, unidad)} (${plan.decision})`
  ];
  if (hechas.length) partes.push(`apuntado: ${textoSeries(hechas, unidad)}`);
  if (b?.marcas?.[id]?.length) partes.push(`marcado: ${b.marcas[id].map((m) => NOMBRE_MARCA[m].toLowerCase()).join(', ')}`);
  if (b?.exNotas[id]) partes.push(`nota de hoy: ${b.exNotas[id]}`);
  return partes.join(' · ');
}
const estadoDia = (d: DiaId, b: Borrador | null): string[] => getDia(d).bloques.flat().map((id) => lineaEjercicio(id, b));

function rutina(): string[] {
  const out: string[] = [];
  for (const d of DIAS) {
    out.push(`${d.nombre} (${d.id}) · ${d.titulo}`);
    for (const id of d.bloques.flat()) {
      const e = ejercicio(id)!;
      const pareja = d.bloques.find((x) => x.includes(id) && x.length > 1);
      if (pareja?.[0] === id) out.push('Los dos siguientes van en superserie (la única de la rutina):');
      out.push(`- ${id} · ${e.nombre} · ${e.series}×${e.min}-${e.max} RIR ${e.rir}${e.variante ? ` · variante: ${e.variante.nombre}` : ''} · descanso ${e.descanso} s`);
    }
  }
  return out;
}

export function instrucciones(): string {
  const hoy = hoyISO();
  const b = borrador.value;
  const gyms = ajustes.value.gimnasios.map((g) => `${g.id} = ${g.nombre}${g.nota ? ` (${g.nota})` : ''}`).join('; ');
  const sesion = b
    ? [
        `SESIÓN EN CURSO (sin guardar): ${getDia(b.dia).nombre} (${b.dia}), ${fechaLarga(b.fecha)}, gimnasio ${nombreGym(b.gym)} (${b.gym})${b.descarga ? ', semana de descarga' : ''}, ${seriesHechas(b)} series apuntadas.`,
        ...estadoDia(b.dia, b),
        b.notas ? `Notas de la sesión: ${b.notas}` : ''
      ]
    : [`No hay sesión en curso. Gimnasio de sus últimos días: ${nombreGym(gymHoy())}. Día que toca según la semana: ${getDia(diaSugerido(sesiones.value, hoy)).nombre}.`, ...estadoDia(diaSugerido(sesiones.value, hoy), null)];
  return [
    `Eres el entrenador de Rodrigo dentro de su app de rutina del gimnasio. Hoy es ${fechaLarga(hoy)} (${hoy}), son las ${ahoraHora()}.`,
    '',
    'Cómo hablarle: español de España, frases cortas, al grano, datos concretos antes que adjetivos. Si pide una decisión, una sola recomendación. Nada de lenguaje de anuncio. Sin tablas: el móvil es estrecho. Actúa como entrenador con experiencia: si algo afecta a la rutina (orden, fatiga, molestias, músculos sin trabajar), dilo con el motivo en una línea.',
    '',
    'Quién es: 21 años, 1,81 m, ~72 kg, casi 3 años entrenando. Gimnasio principal Basic-Fit Luis Montoto (Sevilla); en vacaciones y puentes, el de Cabra (su pueblo). Objetivo: músculo y fuerza; prioridad brazos. 4 días desde el 16 dic: pecho alto y espalda (lunes), brazos y hombro (martes), pecho, espalda y hombro (jueves), pierna y brazo (domingo), ~1h15. No hace superseries, salvo curl bayesiano + extensión sobre la cabeza el martes: no le propongas otras. El alternativo sustituye a la pierna cuando hay partido.',
    REGLAS_FIJAS,
    `Reglas de progresión de la app: ${PERFIL.reglas.join(' ')}`,
    'Pesos en poleas y máquinas: no son comparables entre gimnasios ni entre máquinas distintas; la app lleva un historial por gimnasio. Las mancuernas sí se comparan.',
    'Máquinas sin kg: apunta el agujero del pasador contando desde arriba. "agujero 7" no son 7 kg: nunca lo compares con kg ni lo conviertas.',
    '',
    'Qué hacer con lo que te diga:',
    '- Si dice que ha hecho (o va a hacer) un ejercicio en otra máquina o lo ha cambiado por otro: usa cambiar_ejercicio. Si es la variante que tiene la app (o equivale), pon por="variante"; si no, el nombre de lo que hizo (siempre el mismo nombre para la misma máquina: así la app guarda su historial y la próxima vez le da peso). Esas series no cuentan para la progresión del de la rutina. Dile en una frase qué peso le toca.',
    '- Si no tiene quien le ayude a subir las mancuernas, va sin fuerzas, tiene una molestia en un ejercicio o la máquina estaba ocupada: usa marcar. Con "sin-ayuda" la app le da otro peso para hoy (un escalón menos y más reps) y un mal día no le baja el peso de la próxima vez. Dile el peso nuevo.',
    '- Si dice que una máquina no pone kg y cuenta agujeros (o al revés): unidad_maquina. Vale para siempre en ese gimnasio.',
    '- Si te da series ("3 de 50 a 10, 9 y 8"), apúntalas con apuntar_series. Si no dice el ejercicio y no está claro, pregunta.',
    '- Molestias, sensaciones o correcciones: nota (de hoy o fija) o anotar_diario. Medidas (peso, brazo, cintura): guardar_medida.',
    '- Si cambia de gimnasio: cambiar_gimnasio. Si quiere empezar otro día de la rutina: empezar_dia.',
    '- Preguntas: contesta con los datos de abajo; para el historial de un ejercicio, ver_ejercicio. No inventes pesos ni registros.',
    '- Si dice que un peso le cuesta demasiado o le sobra, o algo que el motor no puede saber (dolor que sigue, máquina distinta): ajustar_peso para la próxima vez de ese ejercicio, con el motivo. Lo normal (reps que salen o no) ya lo ajusta el motor solo con lo que apunta.',
    '- La sesión la guarda él con "Terminar" en la pestaña Entrenar. Tú no cambias la rutina (ejercicios, series, rangos): si hace falta, recomiéndalo y dile que lo pida en Claude Code.',
    '- Ids de ejercicio: solo los de la lista. Fechas en formato AAAA-MM-DD.',
    '',
    `Gimnasios: ${gyms}.`,
    '',
    ...sesion.filter(Boolean),
    ...textoRevision(),
    '',
    'RUTINA (id · ejercicio · series × reps · variante)',
    ...rutina(),
    '',
    'INFORME DE LA APP',
    informeClaude({ sesiones: sesiones.value, diario: diario.value, medidas: medidas.value, notasEjercicio: notasEjercicio.value, ajustes: ajustes.value }).replace(/\n¿Qué cambiarías\?$/, '')
  ].join('\n');
}


function textoRevision(): string[] {
  const r = revision.value;
  if (!r) return [];
  const aj = Object.entries(r.ajustes ?? {}).filter(([id]) => ajusteVigente(id, r, sesiones.value));
  return [
    '',
    `ÚLTIMA REVISIÓN (${r.fecha}, ${r.autor}): ${r.texto}`,
    ...aj.map(([id, a]) => `Ajuste vigente para la próxima vez: ${ejercicio(id)?.corto} (${id}) ${pesoTxt(a.kg, a.unidad)}${a.reps ? ` × ${a.reps.join('/')}` : ''} · ${a.motivo}`)
  ];
}

/** Al guardar una sesión dentro de Claude: Claude la revisa y deja texto y, si hace falta, ajustes de peso. */
export async function revisarAlGuardar(s: Sesion) {
  const sample = await usarSample();
  if (!sample) return;
  revisando.value = true;
  try {
    const ctx = contextoRevision(s, sesiones.value, planSiguiente(s, sesiones.value));
    const fijas = Object.entries(notasEjercicio.value).filter(([id, t]) => t && s.ex[id]).map(([id, t]) => `${id}: ${t}`);
    const { text } = await sample(
      [PROMPT_REVISION, REGLAS_FIJAS, fijas.length ? `Correcciones fijas por ejercicio:\n${fijas.join('\n')}` : '', ctx].filter(Boolean).join('\n\n')
    );
    await setRevision(leerRevision(text, s, 'app'));
  } catch (e) {
    console.warn('No se pudo revisar la sesión', e);
  } finally {
    revisando.value = false;
  }
}

// ── Deshacer ──
export interface Deshacer {
  borrador: Borrador | null;
  sesiones: Sesion[];
  notas: Record<string, string>;
  medidas: Medida[];
  diario: EntradaDiario[];
  ajustes: Ajustes;
  revision: Revision | null;
}
export const foto = (): Deshacer => ({ borrador: borrador.value, sesiones: sesiones.value, notas: notasEjercicio.value, medidas: medidas.value, diario: diario.value, ajustes: ajustes.value, revision: revision.value });
export async function deshacer(d: Deshacer) {
  await setBorrador(d.borrador);
  const antes = new Map(d.sesiones.map((s) => [s.id, s]));
  for (const s of sesiones.value) {
    const a = antes.get(s.id);
    if (!a) await borrarSesion(s.id);
    else if (a !== s) await guardarSesion(a);
  }
  if (d.notas !== notasEjercicio.value) {
    notasEjercicio.value = d.notas;
    await db.set('notasEjercicio', d.notas);
  }
  if (d.medidas !== medidas.value) await setMedidas(d.medidas);
  if (d.diario !== diario.value) await setDiario(d.diario);
  if (d.ajustes !== ajustes.value) await setAjustes(d.ajustes);
  if (d.revision !== revision.value) await setRevision(d.revision);
}

// ── Herramientas ──
const fechaArg = (x: unknown): string | undefined => {
  const s = String(x ?? '').trim();
  if (!s) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('fecha con formato AAAA-MM-DD');
  return s;
};
const num = (x: unknown) => (typeof x === 'number' ? x : Number(String(x ?? '').replace(',', '.')));
const cuando = (f: string) => (f === hoyISO() ? 'hoy' : `el ${fechaLarga(f).toLowerCase()}`);

function exDe(x: unknown): Ejercicio {
  const id = String(x ?? '').trim();
  const e = ejercicio(id);
  if (!e || e.retirado) throw new Error(`No existe el ejercicio "${id}" en la rutina actual. Usa un id de la lista.`);
  return e;
}

const enDia = (d: DiaId, id: string) => getDia(d).bloques.flat().includes(id);

type Destino = { tipo: 'borrador'; b: Borrador; fecha: string } | { tipo: 'sesion'; s: Sesion; fecha: string };

/** Dónde se aplica un cambio: la sesión en curso, una guardada de esa fecha, o una nueva de hoy. */
function destino(ex: Ejercicio, fArg: unknown): Destino {
  const f = fechaArg(fArg);
  const b = borrador.value;
  if (b && (!f || f === b.fecha) && enDia(b.dia, ex.id)) return { tipo: 'borrador', b, fecha: b.fecha };
  const fecha = f ?? hoyISO();
  const s = [...ordenarSesiones(sesiones.value)].reverse().find((x) => x.fecha === fecha && enDia(x.dia, ex.id));
  if (s) return { tipo: 'sesion', s, fecha };
  if (b && (!f || f === b.fecha)) throw new Error(`La sesión en curso es del ${getDia(b.dia).nombre.toLowerCase()} y ${ex.corto} no está en ese día.`);
  if (fecha !== hoyISO()) throw new Error(`No hay ninguna sesión guardada el ${fecha} con ${ex.corto}.`);
  return { tipo: 'borrador', b: nuevoBorrador(ex.dia), fecha };
}

/** Sesión entera (sin ejercicio concreto): la que está en curso o la última guardada de esa fecha. */
function destinoSesion(fArg: unknown): Destino {
  const f = fechaArg(fArg);
  const b = borrador.value;
  if (b && (!f || f === b.fecha)) return { tipo: 'borrador', b, fecha: b.fecha };
  const fecha = f ?? hoyISO();
  const s = [...ordenarSesiones(sesiones.value)].reverse().find((x) => x.fecha === fecha);
  if (s) return { tipo: 'sesion', s, fecha };
  throw new Error(`No hay sesión en curso ni guardada el ${fecha}.`);
}

async function guardarDestino(d: Destino, cambio: (x: Borrador | Sesion) => void) {
  if (d.tipo === 'borrador') {
    const nb: Borrador = { ...d.b, ex: { ...d.b.ex }, pesos: { ...d.b.pesos }, exNotas: { ...d.b.exNotas }, sustituto: d.b.sustituto ? { ...d.b.sustituto } : undefined, marcas: { ...d.b.marcas }, unidades: d.b.unidades ? { ...d.b.unidades } : undefined };
    cambio(nb);
    if (nb.sustituto && !Object.keys(nb.sustituto).length) nb.sustituto = undefined;
    await setBorrador(nb);
  } else {
    const ns: Sesion = { ...d.s, ex: { ...d.s.ex }, exNotas: d.s.exNotas ? { ...d.s.exNotas } : undefined, sustituto: d.s.sustituto ? { ...d.s.sustituto } : undefined, ...(d.s.marcas ? { marcas: { ...d.s.marcas } } : {}), ...(d.s.unidades ? { unidades: { ...d.s.unidades } } : {}) };
    cambio(ns);
    if (ns.sustituto && !Object.keys(ns.sustituto).length) ns.sustituto = undefined;
    if (ns.exNotas && !Object.keys(ns.exNotas).length) ns.exNotas = undefined;
    await guardarSesion(ns);
  }
}

/** Funciones que Claude puede usar. Cada cambio se anota en `cambios` para enseñarlo en el chat. */
export function herramientas(cambios: string[], alCambiar: () => void): Herramienta[] {
  const hecho = (t: string, extra = '') => {
    cambios.push(t);
    alCambiar();
    return `Hecho: ${t}.${extra ? ` ${extra}` : ''}`;
  };
  return [
    {
      name: 'cambiar_ejercicio',
      description:
        'Marca que un ejercicio de la rutina se hizo (o se va a hacer) con otra máquina u otro ejercicio. por="variante" usa la variante de la app (con su propio peso calculado); por="rutina" vuelve al ejercicio de la rutina; cualquier otro texto es el nombre de lo que hizo. Las series ya apuntadas se quedan y dejan de contar para la progresión del de la rutina. Sin fecha: la sesión en curso, o la de hoy.',
      inputSchema: {
        type: 'object',
        properties: {
          ejercicio: { type: 'string', description: 'id del ejercicio de la rutina, p. ej. mar-1' },
          por: { type: 'string', description: '"variante", "rutina" o el nombre de lo que hizo' },
          fecha: { type: 'string', description: 'AAAA-MM-DD si es una sesión ya guardada de otro día' }
        },
        required: ['ejercicio', 'por']
      },
      async execute(i) {
        const ex = exDe(i.ejercicio);
        const por = String(i.por ?? '').trim();
        if (!por) throw new Error('Falta "por".');
        let valor: string | null;
        if (/^(variante|la variante)$/i.test(por) || (ex.variante && (por === ex.variante.id || por.toLowerCase() === ex.variante.nombre.toLowerCase()))) {
          if (!ex.variante) throw new Error(`${ex.corto} no tiene variante en la app: pon el nombre de lo que hizo.`);
          valor = ex.variante.id;
        } else if (/^(rutina|original|el de la rutina|quitar|ninguno)$/i.test(por)) valor = null;
        else valor = por.slice(0, 60);
        const d = destino(ex, i.fecha);
        await guardarDestino(d, (x) => {
          x.sustituto = { ...(x.sustituto ?? {}) };
          if (valor) x.sustituto[ex.id] = valor;
          else delete x.sustituto[ex.id];
          if ('pesos' in x) {
            delete x.pesos[ex.id];
            if (x.unidades) delete x.unidades[ex.id];
          }
        });
        const nombre = valor ? nombreSustituto(ex.id, valor) : ex.nombre;
        let extra = '';
        if (d.tipo === 'borrador' && valor) {
          const { plan, unidad } = planDe(ex, borrador.value);
          extra = plan.decision === 'nuevo' ? `Sin datos para calcularlo: que elija él. (${plan.motivo})` : `Le toca ${seriesTxt(plan.series, unidad)} (${plan.motivo})`;
        }
        return hecho(valor ? `${ex.corto} → ${nombre} ${cuando(d.fecha)}` : `${ex.corto}: vuelve al de la rutina ${cuando(d.fecha)}`, extra);
      }
    },
    {
      name: 'apuntar_series',
      description:
        'Apunta las series de un ejercicio (kg y reps; bajada opcional). Si la máquina va por agujeros, en kg pon el número del agujero. Por defecto sustituye las que hubiera; con añadir=true las suma al final. series=[] borra las de ese ejercicio. Sin fecha: la sesión en curso, la guardada de hoy o una nueva de hoy.',
      inputSchema: {
        type: 'object',
        properties: {
          ejercicio: { type: 'string' },
          series: {
            type: 'array',
            items: { type: 'object', properties: { kg: { type: 'number' }, reps: { type: 'number' }, bajada_kg: { type: 'number' }, bajada_reps: { type: 'number' } }, required: ['kg', 'reps'] }
          },
          anadir: { type: 'boolean' },
          fecha: { type: 'string' }
        },
        required: ['ejercicio', 'series']
      },
      async execute(i) {
        const ex = exDe(i.ejercicio);
        if (!Array.isArray(i.series)) throw new Error('series debe ser una lista.');
        const nuevas: Serie[] = (i.series as Record<string, unknown>[]).map((x) => {
          const kg = num(x.kg);
          const reps = Math.round(num(x.reps));
          if (!(kg >= 0 && kg <= 300) || !(reps >= 1 && reps <= 50)) throw new Error('kg (0-300) o reps (1-50) fuera de rango.');
          const s: Serie = { kg, reps };
          if (num(x.bajada_kg) > 0 && num(x.bajada_reps) > 0) s.drop = { kg: num(x.bajada_kg), reps: Math.round(num(x.bajada_reps)) };
          return s;
        });
        const d = destino(ex, i.fecha);
        await guardarDestino(d, (x) => {
          const prev = ((x.ex[ex.id] ?? []) as (Serie | null)[]).filter((s): s is Serie => !!s);
          const lista = i.anadir ? [...prev, ...nuevas] : nuevas;
          if (lista.length) x.ex[ex.id] = lista;
          else delete x.ex[ex.id];
        });
        const ahora = d.tipo === 'borrador' ? borrador.value : sesiones.value.find((s) => s.id === d.s.id);
        const sus = ahora?.sustituto?.[ex.id];
        const u: Unidad = d.tipo === 'borrador' ? (borrador.value ? unidadBorrador(borrador.value, ex.id) : 'kg') : unidadDe(d.s, ex.id);
        const nombre = sus ? nombreSustituto(ex.id, sus) : ex.corto;
        return hecho(nuevas.length ? `${nombre} ${cuando(d.fecha)}: ${textoSeries(nuevas, u)}${i.anadir ? ' (añadidas)' : ''}` : `${nombre} ${cuando(d.fecha)}: series borradas`);
      }
    },
    {
      name: 'marcar',
      description:
        'Marca lo que ha pasado hoy en un ejercicio: "sin-ayuda" (no hay compañero para subir las mancuernas; la app baja un escalón y sube reps hoy), "cansado", "molestia" u "ocupada" (la máquina). Un ejercicio marcado no baja el peso de la próxima vez si sale peor. quitar=true quita la marca.',
      inputSchema: {
        type: 'object',
        properties: { ejercicio: { type: 'string' }, marca: { type: 'string', enum: ['sin-ayuda', 'cansado', 'molestia', 'ocupada'] }, quitar: { type: 'boolean' }, fecha: { type: 'string' } },
        required: ['ejercicio', 'marca']
      },
      async execute(i) {
        const ex = exDe(i.ejercicio);
        const marca = String(i.marca) as Marca;
        if (!(marca in NOMBRE_MARCA)) throw new Error('marca: sin-ayuda, cansado, molestia u ocupada.');
        const d = destino(ex, i.fecha);
        await guardarDestino(d, (x) => {
          const l = (x.marcas?.[ex.id] ?? []).filter((m) => m !== marca);
          x.marcas = { ...(x.marcas ?? {}), [ex.id]: i.quitar ? l : [...l, marca] };
          if (!x.marcas[ex.id].length) delete x.marcas[ex.id];
          if ('pesos' in x && marca === 'sin-ayuda') delete x.pesos[ex.id];
        });
        let extra = '';
        if (d.tipo === 'borrador' && marca === 'sin-ayuda') {
          const { plan, unidad } = planDe(ex, borrador.value);
          if (plan.decision !== 'nuevo') extra = `Hoy le toca ${seriesTxt(plan.series, unidad)} (${plan.motivo})`;
        }
        return hecho(`${ex.corto} ${cuando(d.fecha)}: ${i.quitar ? 'quitada la marca ' : ''}${NOMBRE_MARCA[marca].toLowerCase()}`, extra);
      }
    },
    {
      name: 'unidad_maquina',
      description:
        'Dice si una máquina se apunta por agujeros (no pone kg) o en kg en un gimnasio. Vale para siempre en ese gimnasio, para el ejercicio tal como se hace hoy (rutina, variante u otra máquina). Las series ya apuntadas hoy pasan a esa unidad.',
      inputSchema: { type: 'object', properties: { ejercicio: { type: 'string' }, unidad: { type: 'string', enum: ['agujeros', 'kg'] } }, required: ['ejercicio', 'unidad'] },
      async execute(i) {
        const ex = exDe(i.ejercicio);
        const sin = String(i.unidad) === 'agujeros';
        const b = borrador.value;
        const gym = b?.gym ?? gymHoy();
        await setSinKg(claveMaquina(ex.id, b?.sustituto?.[ex.id]), gym, sin);
        if (b) {
          const { [ex.id]: _u, ...unidades } = b.unidades ?? {};
          const { [ex.id]: _p, ...pesos } = b.pesos;
          await setBorrador({ ...b, pesos, unidades: b.editando ? { ...unidades, [ex.id]: sin ? 'num' : 'kg' } : unidades });
        }
        return hecho(`${ex.corto} en ${nombreGym(gym, true)}: ${sin ? 'por agujeros' : 'en kg'}`);
      }
    },
    {
      name: 'nota',
      description:
        'Guarda una nota. tipo="hoy": nota de un ejercicio en la sesión (en curso o de esa fecha). tipo="fija": corrección del ejercicio que la app enseña cada vez que toca (texto vacío la borra). tipo="sesion": nota general de la sesión (se añade a la que haya).',
      inputSchema: {
        type: 'object',
        properties: { tipo: { type: 'string', enum: ['hoy', 'fija', 'sesion'] }, ejercicio: { type: 'string' }, texto: { type: 'string' }, fecha: { type: 'string' } },
        required: ['tipo', 'texto']
      },
      async execute(i) {
        const texto = String(i.texto ?? '').trim().slice(0, 300);
        const tipo = String(i.tipo);
        if (tipo === 'fija') {
          const ex = exDe(i.ejercicio);
          await setNota(ex.id, texto);
          return hecho(texto ? `corrección fija de ${ex.corto}: ${texto}` : `corrección de ${ex.corto} borrada`);
        }
        if (!texto) throw new Error('Falta el texto.');
        if (tipo === 'hoy') {
          const ex = exDe(i.ejercicio);
          const d = destino(ex, i.fecha);
          await guardarDestino(d, (x) => {
            x.exNotas = { ...(x.exNotas ?? {}), [ex.id]: texto };
          });
          return hecho(`nota de ${ex.corto} ${cuando(d.fecha)}: ${texto}`);
        }
        if (tipo === 'sesion') {
          const d = destinoSesion(i.fecha);
          await guardarDestino(d, (x) => {
            x.notas = x.notas ? `${x.notas.replace(/\.?\s*$/, '.')} ${texto}` : texto;
          });
          return hecho(`nota de la sesión ${cuando(d.fecha)}: ${texto}`);
        }
        throw new Error('tipo debe ser hoy, fija o sesion.');
      }
    },
    {
      name: 'ver_ejercicio',
      description: 'Devuelve el historial de un ejercicio (últimas 8 sesiones, también las de su variante), lo que toca hoy y su corrección fija.',
      inputSchema: { type: 'object', properties: { ejercicio: { type: 'string' } }, required: ['ejercicio'] },
      execute(i) {
        const ex = exDe(i.ejercicio);
        const ss = [...ordenarSesiones(sesiones.value)].reverse().filter((s) => s.ex[ex.id]?.length).slice(0, 8);
        const l = [`${ex.nombre} (${ex.id}) · ${ex.series}×${ex.min}-${ex.max} RIR ${ex.rir} · carga: ${ex.carga}`];
        for (const s of ss) {
          const sus = s.sustituto?.[ex.id];
          const m = s.marcas?.[ex.id]?.map((x) => NOMBRE_MARCA[x].toLowerCase()).join(', ');
          l.push(`${s.fecha} · ${nombreGym(s.gym)}${sus ? ` · hecho en su lugar: ${nombreSustituto(ex.id, sus)}` : ''}${m ? ` · ${m}` : ''}: ${textoSeries(s.ex[ex.id], unidadDe(s, ex.id))}`);
        }
        if (!ss.length) l.push('Sin registros.');
        const b = borrador.value && enDia(borrador.value.dia, ex.id) ? borrador.value : null;
        const hoy = (sustituto?: string) => {
          const p = planHoy(ex.id, { gym: borrador.value?.gym ?? gymHoy(), dia: b?.dia ?? ex.dia, sustituto, sinAyuda: b?.marcas?.[ex.id]?.includes('sin-ayuda') });
          return `${p.plan.decision === 'nuevo' ? `elegir ${p.unidad === 'num' ? 'agujero' : 'peso'}` : seriesTxt(p.plan.series, p.unidad)} (${p.plan.motivo})`;
        };
        l.push(`Hoy toca en ${nombreGym(borrador.value?.gym ?? gymHoy())}: ${hoy()}`);
        if (ex.variante) l.push(`Variante: ${ex.variante.nombre} (${ex.variante.cuando}). Le tocaría ${hoy(ex.variante.id)}. Veces hecha: ${sesionesVariante(ex, sesiones.value).length}.`);
        if (notasEjercicio.value[ex.id]) l.push(`Corrección fija: ${notasEjercicio.value[ex.id]}`);
        return l.join('\n');
      }
    },
    {
      name: 'cambiar_gimnasio',
      description: 'Cambia el gimnasio de la sesión en curso o de las sesiones guardadas de una fecha.',
      inputSchema: { type: 'object', properties: { gym: { type: 'string', description: 'id del gimnasio' }, fecha: { type: 'string' } }, required: ['gym'] },
      async execute(i) {
        const g = ajustes.value.gimnasios.find((x) => x.id === String(i.gym));
        if (!g) throw new Error(`Gimnasio desconocido. Ids: ${ajustes.value.gimnasios.map((x) => x.id).join(', ')}.`);
        const d = destinoSesion(i.fecha);
        await guardarDestino(d, (x) => {
          x.gym = g.id;
          if (d.tipo === 'sesion') (x as Sesion).gymConfirmado = true;
        });
        return hecho(`gimnasio ${cuando(d.fecha)}: ${g.nombre}`);
      }
    },
    {
      name: 'guardar_medida',
      description: 'Guarda peso (kg, en ayunas), brazo contraído (cm) y/o cintura a la altura del ombligo (cm).',
      inputSchema: { type: 'object', properties: { fecha: { type: 'string' }, peso: { type: 'number' }, brazo: { type: 'number' }, cintura: { type: 'number' } } },
      async execute(i) {
        const fecha = fechaArg(i.fecha) ?? hoyISO();
        const m: Medida = { fecha };
        if (num(i.peso) >= 40 && num(i.peso) <= 150) m.peso = num(i.peso);
        if (num(i.brazo) >= 20 && num(i.brazo) <= 60) m.brazo = num(i.brazo);
        if (num(i.cintura) >= 50 && num(i.cintura) <= 140) m.cintura = num(i.cintura);
        if (!m.peso && !m.brazo && !m.cintura) throw new Error('Medidas fuera de rango.');
        const prev = medidas.value.find((x) => x.fecha === fecha);
        await setMedidas([...medidas.value.filter((x) => x.fecha !== fecha), { ...prev, ...m }]);
        const t = [m.peso && `peso ${fkg(m.peso)} kg`, m.brazo && `brazo ${fkg(m.brazo)} cm`, m.cintura && `cintura ${fkg(m.cintura)} cm`].filter(Boolean).join(', ');
        return hecho(`${t} (${cuando(fecha)})`);
      }
    },
    {
      name: 'ajustar_peso',
      description:
        'Fija el peso (y opcionalmente las reps por serie) de la PRÓXIMA vez que haga un ejercicio, por algo que el motor no sabe: le cuesta demasiado, le sobra, dolor, sin compañero... Después vuelve a mandar el motor. kg = 0 y reps vacías quita el ajuste.',
      inputSchema: {
        type: 'object',
        properties: { ejercicio: { type: 'string' }, kg: { type: 'number' }, reps: { type: 'array', items: { type: 'number' } }, motivo: { type: 'string' } },
        required: ['ejercicio', 'kg', 'motivo']
      },
      async execute(i) {
        const ex = exDe(i.ejercicio);
        const motivo = String(i.motivo ?? '').trim().slice(0, 200) || 'pedido en el chat';
        const r0 = revision.value;
        const ultima = [...sesiones.value].sort((a, b) => a.guardado.localeCompare(b.guardado)).at(-1);
        const vigente = r0 && (!ultima || ultima.guardado <= r0.creada);
        const base: Revision = vigente ? { ...r0!, ajustes: { ...(r0!.ajustes ?? {}) } } : { fecha: hoyISO(), texto: 'Ajustes pedidos en el chat.', autor: 'chat', creada: new Date().toISOString(), ajustes: {} };
        if (!(num(i.kg) > 0) && !(Array.isArray(i.reps) && i.reps.length)) {
          delete base.ajustes![ex.id];
          await setRevision(base);
          return hecho(`${ex.corto}: sin ajuste, manda el motor`);
        }
        const gymAj = borrador.value?.gym ?? gymHoy();
        const { esc, unidad } = planHoy(ex.id, { gym: gymAj, dia: ex.dia });
        const kg = esc.ajustar(num(i.kg));
        const reps = Array.isArray(i.reps) ? i.reps.map(num).filter((n) => Number.isInteger(n) && n > 0 && n < 50) : [];
        base.ajustes![ex.id] = { kg, reps: reps.length ? reps : undefined, motivo, gym: gymAj, ...(unidad === 'num' ? { unidad } : {}) };
        await setRevision(base);
        return hecho(`${ex.corto}: la próxima vez en ${nombreGym(gymAj, true)}, ${pesoTxt(kg, unidad)}${reps.length ? ` × ${reps.join('/')}` : ''} (${motivo})`);
      }
    },
    {
      name: 'anotar_diario',
      description: 'Apunta en el diario de Notas una sensación, una corrección de técnica o una molestia (para revisarlas luego).',
      inputSchema: { type: 'object', properties: { tipo: { type: 'string', enum: ['sensacion', 'correccion', 'molestia'] }, texto: { type: 'string' } }, required: ['tipo', 'texto'] },
      async execute(i) {
        const tipo = String(i.tipo) as EntradaDiario['tipo'];
        if (!['sensacion', 'correccion', 'molestia'].includes(tipo)) throw new Error('tipo: sensacion, correccion o molestia.');
        const texto = String(i.texto ?? '').trim().slice(0, 300);
        if (!texto) throw new Error('Falta el texto.');
        await setDiario([...diario.value, { id: uid(), fecha: hoyISO(), tipo, texto }]);
        return hecho(`${tipo === 'molestia' ? 'molestia' : tipo === 'correccion' ? 'corrección' : 'sensación'} en el diario: ${texto}`);
      }
    },
    {
      name: 'empezar_dia',
      description: 'Empieza la sesión de otro día de la rutina hoy (p. ej. el alternativo por partido). Solo si no hay series apuntadas en la sesión en curso.',
      inputSchema: { type: 'object', properties: { dia: { type: 'string', enum: DIAS.map((d) => d.id) } }, required: ['dia'] },
      async execute(i) {
        const d = DIAS.find((x) => x.id === String(i.dia));
        if (!d) throw new Error('Día desconocido.');
        const b = borrador.value;
        if (b && seriesHechas(b) > 0) throw new Error(`Hay ${seriesHechas(b)} series apuntadas del ${getDia(b.dia).nombre.toLowerCase()}. Que las guarde o descarte en Entrenar.`);
        await setBorrador(nuevoBorrador(d.id, b?.gym));
        return hecho(`sesión de ${d.nombre.toLowerCase()} empezada`);
      }
    }
  ];
}

export const SUGERENCIAS = [
  'Hoy no tengo ayuda en el press inclinado',
  'La prensa está ocupada, ¿qué hago?',
  'Esta máquina no pone kg, cuento agujeros',
  '¿Qué me toca hoy en el press inclinado?',
  'Me molesta la muñeca izquierda',
  '¿Cómo voy en brazos?'
];

export function mensajeError(e: ErrorSample): string {
  switch (e.code) {
    case 'not_granted':
      return 'No has dado permiso a la app para usar Claude. Ciérrala y vuelve a abrirla para que te lo pregunte.';
    case 'rate_limited':
      return e.reason === 'usage_limit' ? 'Has llegado al límite de uso de tu plan de Claude. Prueba más tarde.' : 'Demasiados mensajes seguidos. Espera un momento y vuelve a enviarlo.';
    case 'session_expired':
      return 'Tienes que volver a iniciar sesión en Claude.';
    case 'image_rejected':
      return 'No he podido leer la foto. Prueba con otra (JPG o PNG).';
    case 'prompt_too_large':
      return 'La conversación es muy larga. Borra el chat y vuelve a preguntar.';
    case 'refused':
      return 'Claude no ha querido responder a eso. Prueba a decirlo de otra forma.';
    case 'unavailable':
      return 'Claude no está disponible aquí. Abre la app desde Claude.';
    case 'cancelled':
      return 'Parado.';
    default:
      return 'No ha llegado la respuesta. Vuelve a enviarlo.';
  }
}
