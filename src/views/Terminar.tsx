import { useState } from 'preact/hooks';
import { Hoja } from '../components/Hoja';
import { BotonesCompartir } from '../components/Compartir';
import { preguntar } from '../components/Dialogo';
import { PERFIL, dia as getDia } from '../data/rutina';
import { resumenSesion, textoSeries } from '../lib/analisis';
import { revisarAlGuardar } from '../lib/asistente';
import { ajustes, guardarSesion, sesionDesde, sesiones, setBorrador, type Borrador } from '../lib/estado';
import { conGym } from '../lib/enCurso';
import { textoSesion } from '../lib/exportar';
import { ir } from '../lib/ruta';
import { mantenerPantalla } from '../lib/sonido';
import { unidadDe } from '../lib/progresion';
import type { Sesion } from '../lib/tipos';

const ENERGIA = ['Floja', 'Normal', 'Buena', 'Muy buena'];
const MOLESTIAS = PERFIL.molestias;


export function Terminar({ b, onCerrar, onGuardado }: { b: Borrador; onCerrar: () => void; onGuardado: () => void }) {
  const [guardada, setGuardada] = useState<Sesion | null>(null);
  const [guardando, setGuardando] = useState(false);
  const previa = sesionDesde(b);
  const otras = sesiones.value.filter((s) => s.id !== b.editando);
  const r = resumenSesion(previa, otras);
  const upd = (p: Partial<Borrador>) => setBorrador({ ...b, ...p });

  async function guardar() {
    // Dentro de Claude guardar tarda (va por la red): un segundo toque no debe crear otra sesión.
    if (guardando) return;
    setGuardando(true);
    const s = { ...sesionDesde(b), id: previa.id };
    if (b.editando) {
      const orig = sesiones.value.find((x) => x.id === b.editando);
      if (orig) {
        s.duracionMin = orig.duracionMin;
        s.origen = orig.origen;
      }
    }
    await guardarSesion(s);
    await setBorrador(null);
    mantenerPantalla(false);
    setGuardada(s);
    // Dentro de Claude: el entrenador revisa el día y ajusta lo que el motor no sabe (sin esperar).
    if (__CLAUDE__ && !b.editando) void revisarAlGuardar(s);
  }

  if (guardada) {
    const texto = textoSesion(guardada, sesiones.value, ajustes.value.gimnasios);
    return (
      <Hoja titulo="Sesión guardada" onCerrar={() => { onGuardado(); ir({ v: 'historial' }); }}>
        <pre class="resumen-texto">{texto}</pre>
        <BotonesCompartir texto={texto} />
        {__CLAUDE__ && !b.editando && <p class="nota-pie">Claude está revisando la sesión. Lo que diga sale arriba en Entrenar.</p>}
      </Hoja>
    );
  }

  return (
    <Hoja titulo={b.editando ? 'Guardar cambios' : `Terminar · ${getDia(b.dia).nombre}`} onCerrar={onCerrar} alta>
      <div class="resumen-cifras">
        <div><span class="num grande">{r.hechas}/{r.previstas}</span><span>series</span></div>
        <div><span class="num grande">{r.records.length}</span><span>récords</span></div>
        {previa.duracionMin && <div><span class="num grande">{previa.duracionMin}</span><span>min</span></div>}
      </div>

      {(r.sinHacer.length > 0 || r.incompletos.length > 0) && (
        <div class="aviso aviso-atencion">
          <div>
            <strong>Te dejas series</strong>
            {r.sinHacer.length > 0 && <p>Sin hacer: {r.sinHacer.map((e) => e.corto).join(', ')}.</p>}
            {r.incompletos.map((x) => <p key={x.ex.id}>{x.ex.corto}: {x.hechas} de {b.descarga ? Math.ceil(x.ex.series / 2) : x.ex.series}.</p>)}
          </div>
        </div>
      )}
      {r.records.length > 0 && (
        <div class="aviso aviso-ok">
          <div>
            <strong>Récords (1RM estimado)</strong>
            <p>{r.records.map((x) => `${x.ex.corto} ${textoSeries([x.serie], unidadDe(previa, x.ex.id))}`).join(' · ')}</p>
          </div>
        </div>
      )}
      {r.piramides.length > 0 && <p class="consejo">Pirámide en {r.piramides.map((e) => e.corto).join(', ')}: la próxima vez, un solo peso para todas.</p>}
      {r.calentamientos.length > 0 && <p class="consejo">Parece que apuntaste un calentamiento en {r.calentamientos.map((e) => e.corto).join(', ')}. No cuenta para calcular.</p>}
      {r.bajadasRir.length > 0 && <p class="consejo">{r.bajadasRir.map((e) => e.corto).join(', ')} va a 2 RIR: sin bajadas.</p>}
      {b.descarga && <p class="consejo">Sesión de semana suave: no cuenta para subir pesos.</p>}

      <label class="campo-etq">Fecha
        <input class="campo" type="date" value={b.fecha} onInput={(e) => upd({ fecha: (e.target as HTMLInputElement).value })} />
      </label>
      {ajustes.value.gimnasios.length > 1 && <div class="campo-etq">Gimnasio
        <div class="chips">
          {ajustes.value.gimnasios.map((g) => (
            <button key={g.id} class={`chip ${b.gym === g.id ? 'activo' : ''}`} onClick={() => setBorrador(conGym(b, g.id))}>{g.corto ?? g.nombre}</button>
          ))}
        </div>
      </div>}
      <div class="campo-etq">¿Qué tal?
        <div class="chips">
          {ENERGIA.map((t, i) => (
            <button key={t} class={`chip ${b.sensacion?.energia === i + 1 ? 'activo' : ''}`} onClick={() => upd({ sensacion: { ...b.sensacion, energia: b.sensacion?.energia === i + 1 ? undefined : i + 1 } })}>{t}</button>
          ))}
        </div>
      </div>
      <div class="campo-etq">Molestias
        <div class="chips">
          {MOLESTIAS.map((t) => {
            const on = b.sensacion?.molestias?.includes(t);
            const m = on ? b.sensacion!.molestias!.filter((x) => x !== t) : [...(b.sensacion?.molestias ?? []), t];
            return <button key={t} class={`chip ${on ? 'activo' : ''}`} onClick={() => upd({ sensacion: { ...b.sensacion, molestias: m } })}>{t}</button>;
          })}
        </div>
      </div>
      <label class="campo-etq">{__CLAUDE__ ? 'Notas (Claude las lee al guardar y ajusta el próximo día)' : 'Notas'}
        <textarea class="campo" rows={3} placeholder="Sin ayuda en el press, máquina ocupada, he dormido mal…" value={b.notas ?? ''} onInput={(e) => upd({ notas: (e.target as HTMLTextAreaElement).value })} />
      </label>

      <button class="btn btn-prim btn-ancho" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : b.editando ? 'Guardar cambios' : 'Guardar sesión'}</button>
      <button
        class="btn btn-texto-peligro btn-ancho"
        onClick={async () => {
          if (await preguntar(b.editando ? { titulo: '¿Descartar los cambios?', texto: 'La sesión se queda como estaba.', si: 'Descartar', peligro: true } : { titulo: '¿Descartar la sesión?', texto: 'Se pierden las series que llevas apuntadas hoy.', si: 'Descartar', peligro: true })) {
            await setBorrador(null);
            mantenerPantalla(false);
            onCerrar();
          }
        }}
      >
        {b.editando ? 'Descartar cambios' : 'Descartar sesión'}
      </button>
    </Hoja>
  );
}
