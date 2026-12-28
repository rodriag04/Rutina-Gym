import { useEffect, useState } from 'preact/hooks';
import { ejercicio } from '../data/rutina';
import { comprimir, conectar, conexion, enviando, enviar, limites, parcial, vivos, type Imagen } from '../lib/charla';
import { conMarca, conSustituto, fijarUnidad } from '../lib/enCurso';
import { chat, nombreGym, sesiones, setBorrador, unidadBorrador, type Borrador } from '../lib/estado';
import { ejercicioHoy, tipoHoy } from '../lib/plan';
import { pesoLibre } from '../lib/progresion';
import { NOMBRE_MARCA } from '../lib/revision';
import type { Marca } from '../lib/tipos';
import { esVariante } from '../lib/variantes';
import { ir } from '../lib/ruta';
import { Hoja } from './Hoja';
import { IcoCamara, IcoCambio, IcoCheck, IcoEnviar, IcoX } from './Iconos';
import { TextoClaude } from './TextoClaude';

const AYUDA: Record<Marca, string> = {
  'sin-ayuda': 'Hoy: un escalón menos, el mismo peso en todas y más reps. Un día sin ayuda no te baja el peso del próximo.',
  cansado: 'Si hoy sale peor, no cuenta para bajar peso.',
  molestia: 'Si hoy sale peor, no cuenta para bajar peso. Cuéntale a Claude dónde y cuándo duele.',
  ocupada: 'Queda apuntado para la revisión.'
};
const PREGUNTAS = ['Me sobra peso', 'Me cuesta demasiado', '¿Por qué este peso?'];
const PREGUNTAS_SESION = ['Hoy voy con menos tiempo', 'Hoy voy cansado', 'Hoy juego partido', '¿Cómo voy hoy?'];

/**
  Todo lo que cambia un día, en un sitio: marcas rápidas, otra máquina, agujeros y escribirle a Claude.
  Sin `id` es de la sesión entera.
*/
export function Contar({ id, actual, onCerrar }: { id: string | null; actual: () => Borrador; onCerrar: () => void }) {
  const b = actual();
  const principal = id ? ejercicio(id)! : null;
  const sus = id ? b.sustituto?.[id] : undefined;
  const ex = id ? ejercicioHoy(id, sus) : null;
  const marcas = (id && b.marcas?.[id]) || [];
  const hechas = id ? (b.ex[id] ?? []).filter(Boolean).length : 0;
  const [otro, setOtro] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [imagen, setImagen] = useState<Imagen | null>(null);
  const [desde] = useState(chat.value.length);
  useEffect(() => void conectar(), []);

  // Lo que ya has hecho otras veces en lugar de este ejercicio, para no escribirlo de nuevo.
  const usados = id ? [...new Set(sesiones.value.map((s) => s.sustituto?.[id]).filter((x): x is string => !!x && !esVariante(id, x)))].slice(-4) : [];
  const opciones: Marca[] = [...(principal?.ayuda && tipoHoy(id!, sus) === 'rutina' ? (['sin-ayuda'] as Marca[]) : []), 'cansado', 'molestia', 'ocupada'];
  const nuevos = chat.value.slice(desde);
  const guardar = (nb: Borrador) => void setBorrador(nb);

  function mandar(t: string) {
    if (!t.trim() && !imagen) return;
    setTexto('');
    setImagen(null);
    void enviar(t, imagen, id ?? undefined);
  }

  return (
    <Hoja titulo={ex ? ex.corto : __CLAUDE__ ? 'Contar a Claude' : 'Nota de la sesión'} onCerrar={onCerrar} alta>
      {id && principal && (
        <>
          <section class="contar-sec">
            <h3>¿Qué ha pasado hoy?</h3>
            <div class="chips">
              {opciones.map((m) => (
                <button key={m} class={`chip ${marcas.includes(m) ? 'activo' : ''}`} aria-pressed={marcas.includes(m)} onClick={() => guardar(conMarca(actual(), id, m))}>
                  {marcas.includes(m) && <IcoCheck size={14} />} {NOMBRE_MARCA[m]}
                </button>
              ))}
            </div>
            {marcas.map((m) => <p key={m} class="nota-pie">{AYUDA[m]}</p>)}
          </section>

          <section class="contar-sec">
            <h3>Máquina</h3>
            {principal.variante && !hechas && (
              <button class="btn btn-ancho" onClick={() => { guardar(conSustituto(actual(), id, esVariante(id, sus) ? null : principal.variante!.id)); onCerrar(); }}>
                <IcoCambio size={18} /> {esVariante(id, sus) ? `Volver a ${principal.corto}` : `Hacer la variante: ${principal.variante.corto}`}
              </button>
            )}
            {sus && !esVariante(id, sus) && (
              <button class="btn btn-ancho" onClick={() => { guardar(conSustituto(actual(), id, null)); onCerrar(); }}>Volver a {principal.corto}</button>
            )}
            {otro == null ? (
              <button class="btn btn-ancho" onClick={() => setOtro('')}>He hecho otro ejercicio</button>
            ) : (
              <form class="contar-otro" onSubmit={(e) => { e.preventDefault(); if (otro.trim()) { guardar(conSustituto(actual(), id, otro.trim().slice(0, 60))); onCerrar(); } }}>
                <input class="campo" autoFocus placeholder="Ej.: press en banco con barra" value={otro} onInput={(e) => setOtro((e.target as HTMLInputElement).value)} />
                <button class="btn btn-prim" type="submit" disabled={!otro.trim()}>Cambiar</button>
                {usados.length > 0 && (
                  <div class="chips">{usados.map((u) => <button type="button" key={u} class="chip" onClick={() => { guardar(conSustituto(actual(), id, u)); onCerrar(); }}>{u}</button>)}</div>
                )}
                <p class="nota-pie">Usa siempre el mismo nombre: la app guarda su historial y la próxima vez te da el peso.</p>
              </form>
            )}
            {!pesoLibre(ex!.carga) && <label class="interruptor">
              <span><strong>No pone kg: cuento agujeros</strong><span>Se queda así en {nombreGym(b.gym, true)}. Cuenta desde arriba hasta el pasador.</span></span>
              <input type="checkbox" checked={unidadBorrador(b, id) === 'num'} onChange={(e) => void fijarUnidad(actual(), id, (e.target as HTMLInputElement).checked ? 'num' : 'kg')} />
            </label>}
          </section>
        </>
      )}

      {__CLAUDE__ ? (
        <section class="contar-sec">
          <h3>{id ? 'Díselo a Claude' : 'Lo que quieras'}</h3>
          {nuevos.map((m, i) => (
            <div key={i} class={`burbuja ${m.rol}${m.error ? ' error' : ''}`}>
              {m.texto && <TextoClaude t={m.texto} />}
              {m.cambios && <div class="chat-cambios">{m.cambios.map((x) => <span key={x}><IcoCheck size={14} /> {x}</span>)}</div>}
              <span class="hora">{m.hora}</span>
            </div>
          ))}
          {enviando.value && (
            <div class="burbuja claude">
              {parcial.value ? <TextoClaude t={parcial.value} /> : <p class="muted">Pensando…</p>}
              {vivos.value.length > 0 && <div class="chat-cambios">{vivos.value.map((x) => <span key={x}><IcoCheck size={14} /> {x}</span>)}</div>}
            </div>
          )}
          {conexion.value === null && <p class="nota-pie">Claude no está disponible aquí. Abre la app desde Claude.</p>}
          {!nuevos.length && !enviando.value && (
            <div class="chips">
              {(id ? PREGUNTAS : PREGUNTAS_SESION).map((t) => <button key={t} class="chip" disabled={!conexion.value} onClick={() => mandar(t)}>{t}</button>)}
            </div>
          )}
          {imagen && (
            <div class="adjunto">
              <img src={imagen.url} alt="Foto para Claude" />
              <button type="button" aria-label="Quitar foto" onClick={() => setImagen(null)}><IcoX size={12} /></button>
            </div>
          )}
          <form class="compositor-fila" onSubmit={(e) => { e.preventDefault(); mandar(texto); }}>
            {limites.value.images && (
              <label class="boton-foto" aria-label="Añadir foto">
                <IcoCamara size={20} />
                <input type="file" accept="image/*" class="oculto" onChange={async (e) => {
                  const f = (e.target as HTMLInputElement).files?.[0];
                  (e.target as HTMLInputElement).value = '';
                  if (f) setImagen(await comprimir(f));
                }} />
              </label>
            )}
            <textarea rows={1} value={texto} placeholder={id ? 'Escribe lo que pasa…' : 'Tiempo, sueño, partido, molestias…'} onInput={(e) => setTexto((e.target as HTMLTextAreaElement).value)} />
            <button type="submit" class="boton-enviar" disabled={enviando.value || !conexion.value || (!texto.trim() && !imagen)} aria-label="Enviar"><IcoEnviar size={20} /></button>
          </form>
          <button class="btn-texto" onClick={() => { onCerrar(); ir({ v: 'claude' }); }}>Ver la conversación entera</button>
        </section>
      ) : (
        <section class="contar-sec">
          <h3>Nota</h3>
          <textarea
            class="campo"
            rows={3}
            placeholder="Cómo ha ido, molestias, máquina distinta…"
            value={(id ? b.exNotas[id] : b.notas) ?? ''}
            onInput={(e) => {
              const v = (e.target as HTMLTextAreaElement).value;
              const a = actual();
              guardar(id ? { ...a, exNotas: { ...a.exNotas, [id]: v } } : { ...a, notas: v });
            }}
          />
        </section>
      )}
    </Hoja>
  );
}
