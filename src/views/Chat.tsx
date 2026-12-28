import { useEffect, useRef, useState } from 'preact/hooks';
import { preguntar } from '../components/Dialogo';
import { IcoCamara, IcoCheck, IcoEnviar, IcoX } from '../components/Iconos';
import { TextoClaude } from '../components/TextoClaude';
import { ejercicio } from '../data/rutina';
import { deshacer, SUGERENCIAS } from '../lib/asistente';
import { comprimir, conectar, conexion, deshacerPorMensaje, enviando, enviar, limites, parar, parcial, vivos, type Imagen } from '../lib/charla';
import { chat, setChat } from '../lib/estado';
import { fechaLarga, hoyISO } from '../lib/formato';

// Chat con Claude dentro de la app. Solo existe en la versión que vive dentro de Claude.

const RAPIDAS = ['Hoy voy con menos tiempo', 'Hoy voy cansado', 'Hoy juego partido', '¿Cómo voy en brazos?'];

export function Chat() {
  const [texto, setTexto] = useState('');
  const [imagen, setImagen] = useState<Imagen | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const sample = conexion.value;

  useEffect(() => void conectar(), []);
  useEffect(() => fin.current?.scrollIntoView({ block: 'end' }), [chat.value.length, parcial.value, vivos.value.length]);

  const mandar = (t: string, img: Imagen | null) => {
    if (enviando.value || (!t.trim() && !img)) return;
    setTexto('');
    setImagen(null);
    void enviar(t, img);
  };
  const elegirFoto = async (e: Event) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    (e.target as HTMLInputElement).value = '';
    if (f) setImagen(await comprimir(f));
  };

  const mensajes = chat.value;
  const hayHoy = mensajes.some((m) => m.fecha === hoyISO());
  return (
    <div class="vista vista-chat">
      <header class="cab-chat">
        <div>
          <h1>Claude</h1>
          <p class="cab-chat-sub">Ve tu rutina, tus pesos y la sesión de hoy. Lo que le digas lo cambia en la app.</p>
        </div>
        {mensajes.length > 0 && !enviando.value && (
          <button
            class="chip"
            onClick={async () => {
              if (!(await preguntar({ titulo: '¿Borrar la conversación?', texto: 'Se borran los mensajes. Tus sesiones y tus pesos no se tocan.', si: 'Borrar' }))) return;
              deshacerPorMensaje.clear();
              void setChat([]);
            }}
          >
            Borrar chat
          </button>
        )}
      </header>

      {sample === null && (
        <div class="tarjeta">
          <strong>Claude no está disponible aquí.</strong>
          <p class="nota-pie">El chat funciona cuando abres esta app desde Claude (la app de Claude o claude.ai).</p>
        </div>
      )}
      {sample && !limites.value.tools && <p class="banda">En esta vista Claude puede contestarte, pero no cambiar la app. Ábrela en la app de Claude o en claude.ai.</p>}

      <div class="chat">
        {mensajes.length === 0 && (
          <div class="chat-vacio">
            <p>
              Cuéntale lo que cambia: hoy no tienes ayuda, una máquina ocupada, series que no has apuntado, molestias. De un ejercicio en concreto, también desde su botón «Cambiar algo».
            </p>
            <div class="chat-sugerencias">
              {SUGERENCIAS.map((s) => (
                <button key={s} class="chip" onClick={() => mandar(s, null)} disabled={!sample}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {mensajes.map((m, i) => (
          <>
          {m.fecha !== mensajes[i - 1]?.fecha && <p class="chat-dia">{m.fecha === hoyISO() ? 'Hoy' : fechaLarga(m.fecha)}</p>}
          <div key={i} class={`burbuja ${m.rol}${m.error ? ' error' : ''}`}>
            {m.rol === 'yo' && m.ej && <p class="burbuja-foto">{ejercicio(m.ej)?.corto}</p>}
            {m.foto && <p class="burbuja-foto">Foto</p>}
            {m.texto && <TextoClaude t={m.texto} />}
            {m.cambios && (
              <div class="chat-cambios">
                {m.cambios.map((x) => (
                  <span key={x}><IcoCheck size={14} /> {x}</span>
                ))}
                {deshacerPorMensaje.has(i) && i === mensajes.length - 1 && (
                  <button
                    class="chip"
                    onClick={async () => {
                      const d = deshacerPorMensaje.get(i)!;
                      deshacerPorMensaje.delete(i);
                      await deshacer(d);
                      await setChat([...chat.value.slice(0, i), { ...m, cambios: m.cambios!.map((x) => `${x} (deshecho)`) }]);
                    }}
                  >
                    Deshacer
                  </button>
                )}
              </div>
            )}
            <span class="hora">{m.hora}</span>
          </div>
          </>
        ))}
        {enviando.value && (
          <div class="burbuja claude">
            {parcial.value ? <TextoClaude t={parcial.value} /> : <p class="muted">Pensando…</p>}
            {vivos.value.length > 0 && (
              <div class="chat-cambios">
                {vivos.value.map((x) => (
                  <span key={x}><IcoCheck size={14} /> {x}</span>
                ))}
              </div>
            )}
          </div>
        )}
        <div ref={fin} />
      </div>

      <form
        class="compositor"
        onSubmit={(e) => {
          e.preventDefault();
          mandar(texto, imagen);
        }}
      >
        {mensajes.length > 0 && !hayHoy && !imagen && !enviando.value && (
          <div class="chips-fila">
            {RAPIDAS.map((t) => <button type="button" key={t} class="chip" disabled={!sample} onClick={() => mandar(t, null)}>{t}</button>)}
          </div>
        )}
        {imagen && (
          <div class="adjunto">
            <img src={imagen.url} alt="Foto para Claude" />
            <button type="button" aria-label="Quitar foto" onClick={() => setImagen(null)}>
              <IcoX size={12} />
            </button>
          </div>
        )}
        <div class="compositor-fila">
          {limites.value.images && (
            <label class="boton-foto" aria-label="Añadir foto">
              <IcoCamara size={20} />
              <input type="file" accept="image/*" class="oculto" onChange={elegirFoto} />
            </label>
          )}
          <textarea
            rows={1}
            value={texto}
            placeholder={imagen ? '¿Qué quieres saber de la foto?' : 'Escribe a Claude…'}
            onInput={(e) => setTexto((e.target as HTMLTextAreaElement).value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) {
                e.preventDefault();
                mandar(texto, imagen);
              }
            }}
          />
          {enviando.value ? (
            <button type="button" class="boton-enviar parar" onClick={parar} aria-label="Parar">
              <span />
            </button>
          ) : (
            <button type="submit" class="boton-enviar" disabled={!sample || (!texto.trim() && !imagen)} aria-label="Enviar">
              <IcoEnviar size={20} />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
