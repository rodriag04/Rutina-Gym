// Conversación con Claude: una sola, se use desde la pestaña Claude o desde un ejercicio de Entrenar.
import { signal } from '@preact/signals';
import { ejercicio } from '../data/rutina';
import { foto, herramientas, instrucciones, lineaEjercicio, mensajeError, usarSample, type Deshacer, type ErrorSample, type Sample, type Turno } from './asistente';
import { borrador, chat, setChat, type MensajeChat } from './estado';
import { hoyISO } from './formato';

const MAX_TURNOS = 14;
const hora = () => new Date().toTimeString().slice(0, 5);

/** undefined = conectando · null = no disponible aquí. */
export const conexion = signal<Sample | null | undefined>(undefined);
export const limites = signal({ images: false, tools: false });
export const enviando = signal(false);
export const parcial = signal('');
export const vivos = signal<string[]>([]);
export const deshacerPorMensaje = new Map<number, Deshacer>();
let ctl: AbortController | null = null;
let conectando: Promise<void> | null = null;

export function conectar(): Promise<void> {
  if (!__CLAUDE__) return Promise.resolve();
  conectando ??= usarSample().then(async (s) => {
    // Es una función: la señal la guarda sin ejecutarla.
    conexion.value = s;
    const l = s ? await s.limits().catch(() => null) : null;
    limites.value = { images: !!l?.images, tools: !!l?.tools };
    if (!s) conectando = null;
  });
  return conectando;
}

function construirTurnos(historial: MensajeChat[]): Turno[] {
  const recientes = historial.filter((m) => !m.error || m.rol === 'yo').slice(-MAX_TURNOS);
  while (recientes.length && recientes[0].rol !== 'yo') recientes.shift();
  const turnos: Turno[] = [{ role: 'user', content: instrucciones() }, { role: 'assistant', content: 'Entendido. Te leo.' }];
  recientes.forEach((m, i) => {
    const sobre = m.ej && ejercicio(m.ej) ? `[Sobre ${ejercicio(m.ej)!.nombre} (${m.ej}), lo escribe desde ese ejercicio en Entrenar${i === recientes.length - 1 ? `. Ahora mismo: ${lineaEjercicio(m.ej, borrador.value)}` : ''}]\n` : '';
    const extra = m.foto ? '\n[Adjunta una foto]' : '';
    const hechos = m.cambios?.length ? `\n(Cambios hechos en la app: ${m.cambios.join('; ')})` : '';
    turnos.push({ role: m.rol === 'yo' ? 'user' : 'assistant', content: `${sobre}${m.texto || '(foto)'}${extra}${hechos}` });
  });
  return turnos;
}

export interface Imagen { blob: Blob; url: string }

/** Manda un mensaje. `ej`: ejercicio desde el que se escribe. Devuelve la respuesta. */
export async function enviar(t: string, img: Imagen | null = null, ej?: string): Promise<MensajeChat | null> {
  const msg = t.trim();
  if (enviando.value || (!msg && !img)) return null;
  enviando.value = true;
  parcial.value = '';
  vivos.value = [];
  const cambios: string[] = [];
  let antes: Deshacer | null = null;
  let respuesta: MensajeChat;
  try {
    await conectar();
    await setChat([...chat.value, { rol: 'yo', texto: msg, hora: hora(), fecha: hoyISO(), foto: img ? true : undefined, ej }]);
    antes = foto();
    const s = conexion.value;
    if (!s) throw { code: 'unavailable', message: '' } satisfies ErrorSample;
    ctl = new AbortController();
    const r = await s(construirTurnos(chat.value), {
      tools: limites.value.tools ? herramientas(cambios, () => (vivos.value = [...cambios])) : undefined,
      images: img ? [img.blob] : undefined,
      cache: false,
      signal: ctl.signal,
      onText: ({ text }) => (parcial.value = text)
    });
    respuesta = { rol: 'claude', texto: r.text + (r.truncated ? '\n\n(Respuesta cortada: pregunta por partes.)' : ''), hora: hora(), fecha: hoyISO(), ej };
  } catch (e) {
    const err = e as ErrorSample;
    respuesta = { rol: 'claude', texto: [err.text, mensajeError(err)].filter(Boolean).join('\n\n'), hora: hora(), fecha: hoyISO(), error: true, ej };
  }
  if (cambios.length) respuesta.cambios = cambios;
  await setChat([...chat.value, respuesta]);
  if (cambios.length && antes) deshacerPorMensaje.set(chat.value.length - 1, antes);
  enviando.value = false;
  parcial.value = '';
  vivos.value = [];
  ctl = null;
  return respuesta;
}
export const parar = () => ctl?.abort();

/** Reduce la foto antes de mandarla. */
export async function comprimir(f: File, lado = 1600): Promise<Imagen> {
  let blob: Blob = f;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    blob = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b ?? f), 'image/jpeg', 0.85));
  } catch {
    /* se manda tal cual */
  }
  return { blob, url: URL.createObjectURL(blob) };
}
