import { useEffect, useState } from 'preact/hooks';
import { ejercicio } from '../data/rutina';
import { comprimir, conectar, conexion, enviando, enviar, limites, parcial, vivos, type Imagen } from '../lib/charla';
import { conMarca, conSustituto } from '../lib/enCurso';
import { chat, sesiones, setBorrador, type Borrador } from '../lib/estado';
import { ejercicioHoy, planHoy } from '../lib/plan';
import { NOMBRE_MARCA } from '../lib/revision';
import type { Marca } from '../lib/tipos';
import { esVariante } from '../lib/variantes';
import { ir } from '../lib/ruta';
import { Hoja } from './Hoja';
import { ANIMACIONES } from './animaciones';
import { Animacion } from './Animacion';
import { IcoCamara, IcoCambio, IcoCheck, IcoDcha, IcoEnviar, IcoMas, IcoMenos, IcoX } from './Iconos';
import { resumenPlan } from './TarjetaEjercicio';
import { TextoClaude } from './TextoClaude';

const AYUDA: Record<Marca, string> = {
  'sin-ayuda': 'Hoy: un escalón menos, el mismo peso en todas y más reps. Un día sin ayuda no te baja el peso del próximo.',
  cansado: 'Si hoy sale peor, no cuenta para bajar peso.',
  molestia: 'Si hoy sale peor, no cuenta para bajar peso. Cuéntale a Claude dónde y cuándo duele.',
  ocupada: 'Queda apuntado para la revisión.'
};
const PREGUNTAS = ['Me sobra peso', 'Me cuesta demasiado', '¿Por qué este peso?'];

/**
  Todo lo que cambia hoy en un ejercicio, en un sitio: qué ha pasado, otra máquina, más o menos series y escribirle a Claude.
*/
export function Contar({ id, actual, n, onCerrar }: { id: string; actual: () => Borrador; /** Series de hoy. */ n: number; onCerrar: () => void }) {
  const b = actual();
  const principal = ejercicio(id)!;
  const v = principal.variante;
  const sus = b.sustituto?.[id];
  const esV = esVariante(id, sus);
  const ex = ejercicioHoy(id, sus);
  const marcas = b.marcas?.[id] ?? [];
  const hechas = (b.ex[id] ?? []).filter(Boolean).length;
  const planV = v && !esV && !hechas ? planHoy(id, { gym: b.gym, dia: b.dia, sustituto: v.id, descarga: b.descarga }) : null;
  const [otro, setOtro] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [imagen, setImagen] = useState<Imagen | null>(null);
  const [desde] = useState(chat.value.length);
  useEffect(() => void conectar(), []);

  // Lo que ya has hecho otras veces en lugar de este ejercicio, para no escribirlo de nuevo.
  const usados = [...new Set(sesiones.value.map((s) => s.sustituto?.[id]).filter((x): x is string => !!x && !esVariante(id, x)))].slice(-4);
  const opciones: Marca[] = [...(principal.ayuda && !sus ? (['sin-ayuda'] as Marca[]) : []), 'cansado', 'molestia', 'ocupada'];
  const nuevos = chat.value.slice(desde);
  const guardar = (nb: Borrador) => void setBorrador(nb);

  const masSeries = (d: number) => { const a = actual(); guardar({ ...a, extra: { ...a.extra, [id]: (a.extra[id] ?? 0) + d } }); };

  function mandar(t: string) {
    if (!t.trim() && !imagen) return;
    setTexto('');
    setImagen(null);
    void enviar(t, imagen, id);
  }

  return (
    <Hoja titulo={ex.corto} onCerrar={onCerrar} alta>
      <section class="contar-sec">
        <h3>¿Qué ha pasado?</h3>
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
        <h3>{hechas ? 'He hecho otro ejercicio' : 'Hacer otro ejercicio'}</h3>
        {planV && (
          <button class="cambio-op" onClick={() => { guardar(conSustituto(actual(), id, v!.id)); onCerrar(); }}>
            {ANIMACIONES[planV.ex.anim] && <span class="cambio-fig"><Animacion anim={planV.ex.anim} tempo={planV.ex.tempo} compacta /></span>}
            <span class="cambio-txt"><strong>{planV.ex.nombre}</strong><span class="num">{resumenPlan(planV)}</span></span>
            <IcoDcha size={18} />
          </button>
        )}
        {sus && !hechas && (
          <button class="btn btn-ancho" onClick={() => { guardar(conSustituto(actual(), id, null)); onCerrar(); }}><IcoCambio size={18} /> Volver a {principal.corto}</button>
        )}
        {otro == null ? (
          <button class="btn btn-ancho" onClick={() => setOtro('')}>{planV ? 'Es otro distinto' : 'Escribir cuál'}</button>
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
      </section>

      <section class="contar-sec">
        <div class="fila-esp">
          <h3>Series de hoy</h3>
          <span class="cuantas">
            <button class="paso" aria-label="Una serie menos" disabled={n <= Math.max(1, b.ex[id]?.length ?? 0)} onClick={() => masSeries(-1)}><IcoMenos size={18} /></button>
            <span class="num grande">{n}</span>
            <button class="paso" aria-label="Una serie más" disabled={n >= 10} onClick={() => masSeries(1)}><IcoMas size={18} /></button>
          </span>
        </div>
      </section>

      {__CLAUDE__ ? (
        <section class="contar-sec">
          <h3>Contárselo a Claude</h3>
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
              {PREGUNTAS.map((t) => <button key={t} class="chip" disabled={!conexion.value} onClick={() => mandar(t)}>{t}</button>)}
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
            <textarea rows={1} value={texto} placeholder="Escribe lo que pasa…" onInput={(e) => setTexto((e.target as HTMLTextAreaElement).value)} />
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
            value={b.exNotas[id] ?? ''}
            onInput={(e) => {
              const v = (e.target as HTMLTextAreaElement).value;
              const a = actual();
              guardar({ ...a, exNotas: { ...a.exNotas, [id]: v } });
            }}
          />
        </section>
      )}
    </Hoja>
  );
}
