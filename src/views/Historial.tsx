import { BotonesCompartir } from '../components/Compartir';
import { preguntar } from '../components/Dialogo';
import { IcoAtras, IcoDcha, IcoLapiz, IcoPapelera } from '../components/Iconos';
import { dia as getDia, ejercicio } from '../data/rutina';
import { comparar, huecos, idsSesion, resumenSesion, textoSeries } from '../lib/analisis';
import { ajustes, borradorDesde, borrador, borrarSesion, nombreGym, sesiones, setBorrador } from '../lib/estado';
import { textoSesion } from '../lib/exportar';
import { fechaCorta, fechaLarga, hoyISO, lunesDe, sumarDias } from '../lib/formato';
import { ordenarSesiones, unidadDe } from '../lib/progresion';
import { NOMBRE_MARCA } from '../lib/revision';
import { ir, volver } from '../lib/ruta';
import { esVariante, nombreSustituto } from '../lib/variantes';
import type { Sesion } from '../lib/tipos';


export function Historial() {
  const lista = ordenarSesiones(sesiones.value).reverse();
  const hs = huecos(sesiones.value, hoyISO());
  const semanas = new Map<string, Sesion[]>();
  for (const s of lista) {
    const l = lunesDe(s.fecha);
    semanas.set(l, [...(semanas.get(l) ?? []), s]);
  }
  const varios = ajustes.value.gimnasios.length > 1;

  return (
    <div class="vista">
      <header class="cab"><h1 class="vista-titulo">Historial</h1><p class="dia-meta">{lista.length} sesiones{lista.length ? '. Toca una para verla o corregirla.' : ''}</p></header>

      {[...semanas.entries()].map(([lunes, ss]) => {
        const h = hs.find((x) => x.semana === lunes);
        return (
          <section key={lunes} class="semana">
            <h2 class="semana-tit">
              {fechaCorta(lunes)} – {fechaCorta(sumarDias(lunes, 6))}
              {h && <span class="semana-falta">Falta: {h.faltan.map((d) => getDia(d).nombre.toLowerCase()).join(', ')}</span>}
            </h2>
            {ss.map((s) => {
              const r = resumenSesion(s, sesiones.value);
              return (
                <button key={s.id} class="sesion-fila" style={{ '--dia': getDia(s.dia).color }} onClick={() => ir({ v: 'sesion', id: s.id })}>
                  <span class="sesion-barra" />
                  <span class="sesion-txt">
                    <strong>{fechaLarga(s.fecha)} · {getDia(s.dia).titulo}</strong>
                    <span>
                      {r.hechas} {r.hechas === 1 ? 'serie' : 'series'}{s.duracionMin ? ` · ${s.duracionMin} min` : ''}{varios ? ` · ${nombreGym(s.gym, true)}` : ''}{s.descarga ? ' · suave' : ''}
                      {r.records.length > 0 && <b> · {r.records.length} récord{r.records.length > 1 ? 's' : ''}</b>}
                    </span>
                  </span>
                  <IcoDcha size={18} />
                </button>
              );
            })}
          </section>
        );
      })}
      {lista.length === 0 && <p class="vacio">Todavía no hay sesiones. Aparecerán aquí al guardar la primera.</p>}
      <button class="btn btn-ancho" onClick={() => ir({ v: 'entrenar' })}>Apuntar un día pasado</button>
      <p class="nota-pie centro">Apúntalo en Entrenar y cambia la fecha al terminar.</p>
    </div>
  );
}

export function DetalleSesion({ id }: { id: string }) {
  const s = sesiones.value.find((x) => x.id === id);
  if (!s) return <div class="vista"><p class="vacio">Sesión no encontrada.</p><button class="btn" onClick={() => ir({ v: 'historial' })}>Volver</button></div>;
  const d = getDia(s.dia);
  const cmp = comparar(s, sesiones.value);
  const r = resumenSesion(s, sesiones.value);
  const texto = textoSesion(s, sesiones.value, ajustes.value.gimnasios);
  const ids = idsSesion(s);

  return (
    <div class="vista" style={{ '--dia': d.color }}>
      <header class="cab-sub">
        <button class="btn-icono" onClick={() => volver({ v: 'historial' })} aria-label="Volver"><IcoAtras /></button>
        <span class="cab-sub-tit">{d.nombre}</span>
      </header>
      <h1 class="ficha-titulo">{fechaLarga(s.fecha)}</h1>
      <p class="ficha-foco">
        {d.titulo} · {s.gym ? nombreGym(s.gym) : 'gimnasio sin confirmar'}
        {s.duracionMin ? ` · ${s.duracionMin} min` : ''}{s.descarga ? ' · descarga' : ''}
      </p>
      <section class="tarjeta">
        {ids.map((exId, i) => {
          const ex = ejercicio(exId);
          const series = s.ex[exId];
          const c = cmp.get(exId);
          const sus = s.sustituto?.[exId];
          return (
            <div key={exId} class="det-fila">
              <span class="ej-num num">{i + 1}</span>
              <div class="det-txt">
                <button class="det-nombre" onClick={() => ir({ v: 'ejercicio', id: esVariante(exId, sus) ? ex!.variante!.id : exId })}>{sus ? nombreSustituto(exId, sus) : ex?.nombre ?? exId}</button>
                <span class="num">{series?.length ? textoSeries(series, unidadDe(s, exId)) : 'Sin hacer'}</span>
                {s.marcas?.[exId]?.length ? <span class="det-nota">{s.marcas[exId].map((m) => NOMBRE_MARCA[m]).join(' · ')}</span> : null}
                {sus && <span class="det-nota">{esVariante(exId, sus) ? 'Variante de' : 'En lugar de'} {ex?.corto ?? exId}</span>}
                {s.exNotas?.[exId] && <span class="det-nota">{s.exNotas[exId]}</span>}
              </div>
              {c != null && <span class={`det-cmp ${c > 0.02 ? 'sube' : c < -0.02 ? 'baja' : ''}`}>{c > 0.02 ? '↑' : c < -0.02 ? '↓' : '='} {Math.abs(Math.round(c * 100))}%</span>}
            </div>
          );
        })}
        <p class="nota-pie">↑ y ↓: más o menos fuerza que la vez anterior en ese gimnasio. {r.hechas} de {r.previstas} series.</p>
      </section>
      {(s.notas || s.sensacion) && (
        <section class="tarjeta">
          <h2 class="tarjeta-tit">Notas</h2>
          {s.sensacion?.energia && <p>Energía: {['', 'floja', 'normal', 'buena', 'muy buena'][s.sensacion.energia]}</p>}
          {s.sensacion?.molestias?.length ? <p>Molestias: {s.sensacion.molestias.join(', ')}</p> : null}
          {s.notas && <p class="parrafo">{s.notas}</p>}
        </section>
      )}
      <BotonesCompartir texto={texto} />
      <div class="fila-btns">
        <button
          class="btn"
          onClick={async () => {
            if (borrador.value && !(await preguntar({ titulo: 'Tienes una sesión en curso', texto: 'Para editar esta hay que descartarla: se pierden las series apuntadas hoy.', si: 'Descartar y editar', peligro: true }))) return;
            setBorrador(borradorDesde(s));
            ir({ v: 'entrenar' });
          }}
        >
          <IcoLapiz size={18} /> Editar
        </button>
        <button
          class="btn btn-texto-peligro"
          onClick={async () => {
            if (await preguntar({ titulo: `¿Borrar la sesión del ${fechaCorta(s.fecha)}?`, texto: 'Va a la papelera. La puedes recuperar en Ajustes.', si: 'Borrar', peligro: true })) {
              await borrarSesion(s.id);
              ir({ v: 'historial' });
            }
          }}
        >
          <IcoPapelera size={18} /> Borrar
        </button>
      </div>
    </div>
  );
}
