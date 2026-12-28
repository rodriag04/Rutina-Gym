import { useState } from 'preact/hooks';
import { ANIMACIONES } from '../components/animaciones';
import { Animacion } from '../components/Animacion';
import { Grafica } from '../components/Grafica';
import { IcoAtras, IcoVideo } from '../components/Iconos';
import { MapaMuscular } from '../components/MapaMuscular';
import { resumenPlan } from '../components/TarjetaEjercicio';
import { GRUPOS, MUSCULOS } from '../data/musculos';
import { PERFIL, conVariante, dia as getDia, etiquetas } from '../data/rutina';
import { textoSeries } from '../lib/analisis';
import { curvas, historial } from '../lib/curva';
import { borrador, gymHoy, nombreGym, notasEjercicio, pesoCorporal, sesiones, setNota } from '../lib/estado';
import { fechaCorta, mmss } from '../lib/formato';
import { ejercicioHoy, planHoy } from '../lib/plan';
import { unidadDe } from '../lib/progresion';
import { NOMBRE_MARCA } from '../lib/revision';
import { cambiar, volver } from '../lib/ruta';
import type { Sesion } from '../lib/tipos';
import { esVariante, normalizar } from '../lib/variantes';

/** Ficha de un ejercicio o de su variante: cada uno con su figura, sus músculos, su peso y su gráfica. */
export function Ficha({ id: idRuta }: { id: string }) {
  const r = conVariante(idRuta);
  const principal = r?.principal;
  const id = principal?.id ?? idRuta;
  const [nota, setNotaLocal] = useState(notasEjercicio.value[id] ?? '');
  const [guardado, setGuardado] = useState(false);
  const [curva, setCurva] = useState(0);
  if (!r || !principal) return <div class="vista"><p class="vacio">Ejercicio no encontrado.</p></div>;
  const v = principal.variante;
  const sus = r.esVariante ? v!.id : undefined;
  const ex = ejercicioHoy(id, sus);
  const pc = pesoCorporal.value;
  const gym = borrador.value?.gym ?? gymHoy();
  const d = getDia(principal.dia);
  const plan = principal.retirado ? null : planHoy(id, { gym, dia: principal.dia, sustituto: sus });
  const cs = curvas(id, pc, sus);
  const c = cs[Math.min(curva, cs.length - 1)];
  const hist = historial(id, sus);
  const grupos = [...new Set(ex.musculos.p.map((m) => MUSCULOS[m].grupo))].map((g) => GRUPOS[g]);

  // Lo que has hecho en su lugar con otro nombre (máquinas de otros gimnasios).
  const otros = new Map<string, Sesion[]>();
  if (!sus) {
    for (const s of [...sesiones.value].sort((a, b) => b.fecha.localeCompare(a.fecha))) {
      const t = s.sustituto?.[id];
      if (t && !esVariante(id, t) && s.ex[id]?.length) otros.set(normalizar(t), [...(otros.get(normalizar(t)) ?? []), s]);
    }
  }

  return (
    <div class="vista vista-ficha" style={{ '--dia': d.color }}>
      <header class="cab-sub">
        <button class="btn-icono" onClick={() => volver()} aria-label="Volver"><IcoAtras /></button>
        <span class="cab-sub-tit">{d.nombre} · {etiquetas(principal.dia).get(id) ?? 'retirado'}</span>
      </header>

      {v && !principal.retirado && (
        <div class="segmento" role="tablist" aria-label="Ejercicio o variante">
          <button role="tab" aria-selected={!sus} class={sus ? '' : 'activo'} onClick={() => cambiar({ v: 'ejercicio', id })}><small>De la rutina</small>{principal.corto}</button>
          <button role="tab" aria-selected={!!sus} class={sus ? 'activo' : ''} onClick={() => cambiar({ v: 'ejercicio', id: v.id })}><small>Variante</small>{v.corto}</button>
        </div>
      )}

      <h1 class="ficha-titulo">{ex.nombre}</h1>
      <p class="ficha-foco">{sus ? v!.cuando : ex.foco}</p>
      {principal.retirado && <p class="banda banda-retirado">Retirado el {fechaCorta(principal.retirado.fecha)}: {principal.retirado.motivo}</p>}
      {!sus && ex.cambio && <p class="banda">Cambio: {ex.cambio}</p>}

      <section class="tarjeta tarjeta-anim">
        {ANIMACIONES[ex.anim] && <Animacion anim={ex.anim} tempo={ex.tempo} />}
        <a class="btn btn-ancho btn-video" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(ex.busqueda)}`} target="_blank" rel="noopener">
          <IcoVideo size={18} /> Ver vídeos reales
        </a>
      </section>

      {plan && (
        <section class="tarjeta">
          <h2 class="tarjeta-tit">Lo próximo en {nombreGym(gym, true)}</h2>
          <p class="toca num">{resumenPlan(plan)}</p>
          <p class="parrafo">{plan.plan.motivo}</p>
          {sus && v!.kgNota && <p class="nota-pie">{v!.kgNota}.</p>}
        </section>
      )}

      <section class="tarjeta">
        <h2 class="tarjeta-tit">Progreso</h2>
        {cs.length > 1 && (
          <div class="chips" role="tablist" aria-label="Gimnasio">
            {cs.map((x, i) => (
              <button key={x.clave} role="tab" aria-selected={x === c} class={`chip ${x === c ? 'activo' : ''}`} onClick={() => setCurva(i)}>{x.nombre}{x.unidad === 'num' ? ' · agujeros' : ''}</button>
            ))}
          </div>
        )}
        {c ? (
          <>
            <Grafica key={c.clave} puntos={c.puntos} unidad={c.unidad === 'num' ? 'ag.' : 'kg'} titulo={`Progreso de ${ex.nombre}`} />
            <p class="nota-pie">
              {c.unidad === 'num' ? 'Fuerza estimada con tu mejor serie, en agujeros del pasador.' : 'Lo que levantarías una vez (1RM estimado), con tu mejor serie de cada día.'}
              {cs.length > 1 ? ' Cada gimnasio va aparte: sus pesos no se comparan.' : ''}
            </p>
          </>
        ) : (
          <p class="vacio">{sus ? 'Aún no la has hecho. Su gráfica sale desde la primera vez.' : ex.referencia ?? 'Sin registros todavía.'}</p>
        )}
        {hist.length > 0 && <TablaHist id={id} hist={hist} />}
      </section>

      <section class="tarjeta">
        <h2 class="tarjeta-tit">Qué trabaja</h2>
        <div class="musculos">
          <MapaMuscular p={ex.musculos.p} s={ex.musculos.s} />
          <div class="musculos-lista">
            <p class="musculos-grupo">{grupos.join(' · ')}</p>
            {ex.musculos.p.map((m) => (
              <div key={m} class="musculo">
                <span class="punto punto-p" />
                <div>
                  <strong>{GRUPOS[MUSCULOS[m].grupo]} · {MUSCULOS[m].nombre}</strong>
                  <p>{MUSCULOS[m].detalle}</p>
                </div>
              </div>
            ))}
            {ex.musculos.s.length > 0 && (
              <div class="musculo">
                <span class="punto punto-s" />
                <div>
                  <strong>Ayudan</strong>
                  <p>{ex.musculos.s.map((m) => `${GRUPOS[MUSCULOS[m].grupo]} (${MUSCULOS[m].nombre.toLowerCase()})`).join(', ')}</p>
                </div>
              </div>
            )}
          </div>
        </div>
        {!sus && <p class="parati"><strong>Para ti</strong> {ex.paraTi}</p>}
      </section>

      <section class="tarjeta">
        <h2 class="tarjeta-tit">Técnica</h2>
        <p class="tecnica">{ex.tecnica}</p>
        {ex.claves.length > 0 && <ul class="claves">{ex.claves.map((x) => <li key={x}>{x}</li>)}</ul>}
        {ex.error && <p class="error"><strong>Error típico</strong> {ex.error}</p>}
        <dl class="datos num">
          <div><dt>Series</dt><dd>{ex.series} × {ex.min}-{ex.max}{ex.porLado ? ' por lado' : ''}</dd></div>
          <div><dt>{PERFIL.sencillo ? 'Te sobran' : 'RIR'}</dt><dd>{ex.rir}</dd></div>
          <div><dt>Descanso</dt><dd>{mmss(ex.descanso)}</dd></div>
          <div><dt>Tempo</dt><dd>sube {ex.tempo.sube} s · baja {ex.tempo.baja} s</dd></div>
        </dl>
      </section>

      {otros.size > 0 && (
        <section class="tarjeta">
          <h2 class="tarjeta-tit">Lo que has hecho en su lugar</h2>
          {[...otros.values()].map((l) => {
            const nombre = l[0].sustituto![id];
            const e = ejercicioHoy(id, nombre);
            return (
              <div key={nombre} class="otro">
                {ANIMACIONES[e.anim] && <div class="otro-fig"><Animacion anim={e.anim} tempo={ex.tempo} compacta /></div>}
                <div>
                  <strong>{nombre}</strong>
                  {l.slice(0, 3).map((s) => <p key={s.id} class="num">{fechaCorta(s.fecha)} · {nombreGym(s.gym, true)}: {textoSeries(s.ex[id], unidadDe(s, id))}</p>)}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {!sus && (
        <section class="tarjeta">
          <h2 class="tarjeta-tit">Tus correcciones</h2>
          <p class="nota-pie">Salen en el ejercicio cada vez que toca{__CLAUDE__ ? ' y Claude las tiene en cuenta.' : ' y van en el informe para Claude.'}</p>
          <textarea
            class="campo"
            rows={3}
            value={nota}
            placeholder="Ej.: agarre a dos manos, asiento en el 4, muñequera…"
            onInput={(e) => { setNotaLocal((e.target as HTMLTextAreaElement).value); setGuardado(false); }}
            onBlur={async () => { await setNota(id, nota.trim()); setGuardado(true); }}
          />
          {guardado && <p class="nota-pie">Guardado.</p>}
        </section>
      )}
    </div>
  );
}

function TablaHist({ id, hist }: { id: string; hist: Sesion[] }) {
  const [todo, setTodo] = useState(false);
  const l = todo ? hist : hist.slice(0, 8);
  return (
    <>
      <table class="tabla">
        <thead><tr><th>Fecha</th><th>Series</th></tr></thead>
        <tbody>
          {l.map((s) => (
            <tr key={s.id}>
              <td>{fechaCorta(s.fecha)}<span class="tabla-sub">{nombreGym(s.gym, true)}</span></td>
              <td class="num">
                {textoSeries(s.ex[id], unidadDe(s, id))}
                {(s.marcas?.[id]?.length || s.descarga) && <span class="tabla-sub">{[...(s.marcas?.[id] ?? []).map((m) => NOMBRE_MARCA[m]), ...(s.descarga ? ['Descarga'] : [])].join(' · ')}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {hist.length > 8 && <button class="btn-texto" onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `Ver las ${hist.length}`}</button>}
    </>
  );
}
