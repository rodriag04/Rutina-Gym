import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Contar } from '../components/Contar';
import { Hoja } from '../components/Hoja';
import { IcoAbajo, IcoAviso, IcoChat, IcoCheck, IcoDcha, IcoLapiz, IcoLugar } from '../components/Iconos';
import { SelectorGym } from '../components/SelectorGym';
import { SelectorPeso } from '../components/SelectorPeso';
import { FilaSerie, InfoEjercicio, PropuestaViva, fila, resumenPlan, type Acciones, type Fila } from '../components/TarjetaEjercicio';
import { DIAS, PERFIL, bloqueDe, dia as getDia, duracionEstimada, ejercicio, etiquetas, type DiaId } from '../data/rutina';
import { avisos, diaSugerido, textoSeries, type Aviso } from '../lib/analisis';
import { conPesoCorporal } from '../lib/cargas';
import { conGym, conMarca, conSustituto, fijarUnidad } from '../lib/enCurso';
import {
  ajustes, borrador, cargado, descargaActiva, diaEnPantalla, medidas, nombreGym, notasEjercicio, nuevoBorrador, pesoCorporal, revisando, revision, seriesHechas, sesiones, setBorrador, unidadBorrador, type Borrador
} from '../lib/estado';
import { fechaCorta, fechaLarga, hoyISO, lunesDe, pesoTxt } from '../lib/formato';
import { planHoy, tipoHoy, type PlanHoy } from '../lib/plan';
import { mantenerPantalla, prepararAudio } from '../lib/sonido';
import type { Serie } from '../lib/tipos';
import { Terminar } from './Terminar';

export function Entrenar() {
  const guardado = borrador.value;
  const hoy = hoyISO();
  const [diaElegido, setDiaElegido] = useState<DiaId>(() => diaSugerido(sesiones.value, hoy));
  const [pesoAbierto, setPesoAbierto] = useState<{ p: PlanHoy; i: number; kg: number } | null>(null);
  const [cambioDia, setCambioDia] = useState<DiaId | null>(null);
  const [terminar, setTerminar] = useState(false);
  const [eligeGym, setEligeGym] = useState(false);
  /** Hoja "Contar a Claude": de un ejercicio, o '' para la sesión. */
  const [contar, setContar] = useState<string | null>(null);
  /** Bloque desplegado. */
  const [abierto, setAbierto] = useState<number | null>(null);
  const [gymPrevio, setGymPrevio] = useState<string | null>(null);
  // Sin sesión empezada se trabaja sobre una vacía (con los cambios habituales de ese gimnasio); se guarda al primer toque.
  const vacia = useMemo(() => nuevoBorrador(diaElegido, gymPrevio ?? undefined), [diaElegido, gymPrevio, sesiones.value, ajustes.value]);
  const b = guardado ?? vacia;
  // Al guardar, el borrador pasa a null: la hoja de "Sesión guardada" sigue con el último.
  const ultimo = useRef<Borrador | null>(null);
  if (guardado) ultimo.current = guardado;

  const diaId = b.dia;
  const d = getDia(diaId);
  const ids = d.bloques.flat();
  const gym = b.gym;
  const descarga = b.descarga ?? descargaActiva();
  const pc = pesoCorporal.value;
  const et = etiquetas(diaId);
  useEffect(() => {
    diaEnPantalla.value = diaId;
  }, [diaId]);

  const base = useMemo(
    () => sesiones.value.filter((s) => s.id !== b.editando && s.fecha <= b.fecha),
    [sesiones.value, b.editando, b.fecha]
  );
  const planes = useMemo(() => {
    const hoyM = new Map<string, PlanHoy>();
    const variante = new Map<string, PlanHoy>();
    for (const id of ids) {
      const sustituto = b.sustituto?.[id];
      const c = { gym, dia: diaId, descarga, sesiones: base, sinAyuda: b.marcas?.[id]?.includes('sin-ayuda') };
      hoyM.set(id, planHoy(id, { ...c, sustituto, unidad: unidadBorrador(b, id) }));
      const v = ejercicio(id)!.variante;
      if (v) variante.set(id, tipoHoy(id, sustituto) === 'variante' ? hoyM.get(id)! : planHoy(id, { ...c, sustituto: v.id }));
    }
    return { hoy: hoyM, variante };
  }, [base, gym, diaId, descarga, pc, ajustes.value, revision.value, b.sustituto, b.marcas, b.unidades]);

  const nSeries = (id: string) => {
    const ex = planes.hoy.get(id)!.ex;
    const n = descarga ? Math.ceil(ex.series / 2) : ex.series;
    return Math.max(n + (b.extra[id] ?? 0), b.ex[id]?.length ?? 0);
  };
  const hechasDe = (id: string) => (b.ex[id] ?? []).filter(Boolean).length;
  const completo = (bloque: string[]) => bloque.every((id) => hechasDe(id) >= nSeries(id));
  const siguienteBloque = (desde: number) => {
    const n = d.bloques.length;
    for (let k = 1; k <= n; k++) if (!completo(d.bloques[(desde + k) % n])) return (desde + k) % n;
    return null;
  };
  // Al abrir (o cambiar de día) se despliega el primer bloque sin terminar.
  useEffect(() => setAbierto(siguienteBloque(-1) ?? 0), [diaId, b.editando, cargado.value]);

  const lista = avisos(sesiones.value, hoy, { ultimaCopia: ajustes.value.ultimaCopia, medidas: medidas.value, pc }).filter((a) => a.nivel !== 'info' || a.id === 'medidas');
  const totalSeries = ids.reduce((a, id) => a + nSeries(id), 0);
  const hechas = seriesHechas(b);
  const semana = lunesDe(hoy);
  const hechosSemana = new Set(sesiones.value.filter((s) => s.fecha >= semana && s.fecha <= hoy).map((s) => s.dia));

  const actual = (): Borrador => borrador.value ?? nuevoBorrador(diaId, gym);
  const guardar = (nb: Borrador) => void setBorrador(nb);

  function abrirBloque(i: number | null) {
    setAbierto(i);
    if (i != null) requestAnimationFrame(() => document.getElementById(`bloque-${i}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }

  function aplicarPeso(p: PlanHoy, i: number, kg: number) {
    const id = p.principal.id;
    const nb = { ...actual() };
    const l = [...(nb.ex[id] ?? [])];
    const pesos = [...(nb.pesos[id] ?? [])];
    if (l[i]) l[i] = { ...l[i]!, kg };
    else pesos[i] = kg;
    // El cambio pasa a las siguientes pendientes. En el press inclinado (serie pesada + dos más ligeras), solo si queda por debajo de lo previsto.
    for (let j = i + 1; j < nSeries(id); j++) {
      if (l[j]) continue;
      if (p.ex.esquema === 'topset' && fila(p, nb, j, pc).kg <= kg) continue;
      pesos[j] = kg;
    }
    nb.ex = { ...nb.ex, [id]: l };
    nb.pesos = { ...nb.pesos, [id]: pesos };
    guardar(nb);
    setPesoAbierto(null);
  }

  const acc: Acciones = {
    marcar(p, i, f: Fila) {
      prepararAudio();
      const id = p.principal.id;
      const nb = { ...actual() };
      const l = [...(nb.ex[id] ?? [])];
      if (f.hecha) {
        l[i] = null;
        while (l.length && l[l.length - 1] == null) l.pop();
        nb.ex = { ...nb.ex, [id]: l };
        return guardar(nb);
      }
      if (f.kg <= 0 && !conPesoCorporal(p.ex.carga)) return setPesoAbierto({ p, i, kg: 0 });
      while (l.length < i) l.push(null);
      l[i] = { kg: f.kg, reps: f.reps };
      nb.ex = { ...nb.ex, [id]: l };
      // Descanso: en superserie, transición corta al siguiente ejercicio del bloque.
      const bloque = bloqueDe(id) ?? [id];
      const k = bloque.indexOf(id);
      const esA = bloque.length > 1 && k < bloque.length - 1;
      const seg = esA ? Math.min(p.ex.descanso, 30) : p.ex.descanso;
      const restantes = nSeries(id) - l.filter(Boolean).length;
      const resto = ids.slice(ids.indexOf(id) + 1).find((x) => !nb.ex[x]?.filter(Boolean).length);
      const texto = esA ? `Ahora: ${planes.hoy.get(bloque[k + 1])!.ex.corto}` : restantes > 0 ? `Quedan ${restantes} de ${p.ex.corto}` : resto ? `Siguiente: ${planes.hoy.get(resto)!.ex.corto}` : 'Último ejercicio hecho';
      nb.descanso = { hasta: Date.now() + seg * 1000, total: seg, exId: id, texto };
      guardar(nb);
      if (ajustes.value.pantallaEncendida) mantenerPantalla(true);
    },
    setReps(id, i, delta) {
      const nb = actual();
      const l = [...(nb.ex[id] ?? [])];
      const s = l[i];
      if (!s) return;
      l[i] = { ...s, reps: Math.max(0, s.reps + delta) };
      guardar({ ...nb, ex: { ...nb.ex, [id]: l } });
    },
    setDrop(id, i, drop) {
      const nb = actual();
      const l = [...(nb.ex[id] ?? [])];
      const s = l[i];
      if (!s) return;
      const n: Serie = { ...s };
      if (drop) n.drop = drop;
      else delete n.drop;
      l[i] = n;
      guardar({ ...nb, ex: { ...nb.ex, [id]: l } });
    },
    abrirPeso: (p, i, kg) => setPesoAbierto({ p, i, kg }),
    aplicarPeso,
    setSustituto: (id, valor) => guardar(conSustituto(actual(), id, valor)),
    quitarMarca: (id, m) => guardar(conMarca(actual(), id, m, false)),
    cambiarSeries(id, delta) {
      const nb = actual();
      guardar({ ...nb, extra: { ...nb.extra, [id]: (nb.extra[id] ?? 0) + delta } });
    },
    contar: (id) => setContar(id)
  };

  function elegirDia(nd: DiaId) {
    if (nd === diaId) return;
    if (guardado && seriesHechas(guardado) > 0) return setCambioDia(nd);
    if (guardado) void setBorrador(null);
    setDiaElegido(nd);
  }
  function elegirGym(g: string) {
    if (borrador.value) guardar(conGym(borrador.value, g));
    else setGymPrevio(g);
    setEligeGym(false);
  }

  const minutos = hechas ? Math.round((Date.now() - new Date(b.inicio).getTime()) / 60000) : 0;
  const sig = abierto != null ? siguienteBloque(abierto) : null;

  return (
    <div class="vista vista-entrenar" style={{ '--dia': d.color }}>
      <header class="cab">
        <div class="cab-fila">
          <span class="cab-fecha">{b.editando ? `Editando · ${fechaLarga(b.fecha)}` : fechaLarga(guardado?.fecha ?? hoy)}</span>
          {ajustes.value.gimnasios.length > 1 && (
            <button class="chip chip-gym" onClick={() => setEligeGym(true)} aria-label={`Gimnasio: ${nombreGym(gym)}. Cambiar`}>
              <IcoLugar size={16} /> {nombreGym(gym, true)} <IcoAbajo size={14} />
            </button>
          )}
        </div>
        <nav class="dias" aria-label="Día de rutina" style={{ gridTemplateColumns: `repeat(${DIAS.length}, 1fr)` }}>
          {DIAS.map((x) => (
            <button key={x.id} class={`dia-btn ${x.id === diaId ? 'activo' : ''}`} style={{ '--c': x.color }} onClick={() => elegirDia(x.id)} aria-pressed={x.id === diaId}>
              <span class="dia-disco" />
              <span>{x.corto}</span>
              {hechosSemana.has(x.id) && <span class="dia-hecho" aria-label="hecho esta semana"><IcoCheck size={12} /></span>}
            </button>
          ))}
        </nav>
        <h1 class="dia-titulo">{d.titulo}</h1>
        <p class="dia-meta">
          {ids.length} ejercicios · {totalSeries} series · ~{duracionEstimada(diaId, descarga)} min
          {!d.cuentaSemanal && ' · no cuenta en las series semanales'}
        </p>
        {descarga && <p class="banda banda-descarga">{PERFIL.sencillo ? 'Semana suave: mismos pesos, la mitad de series y sin apurar.' : 'Semana de descarga: mismos pesos, mitad de series, nada al fallo.'}</p>}
      </header>

      {PERFIL.bienvenida && sesiones.value.length === 0 && !hechas && (
        <section class="tarjeta tarjeta-accion bienvenida">
          {PERFIL.bienvenida.map((t, i) => (i === 0 ? <strong key={i}>{t}</strong> : <p key={i}>{t}</p>))}
        </section>
      )}

      {!b.editando && (
        <Novedades
          enCurso={hechas > 0}
          avisos={hechas > 0 ? [] : lista}
        />
      )}

      <div class="bloques">
        {d.bloques.map((bloque, bi) => {
          const ps = bloque.map((id) => planes.hoy.get(id)!);
          const filas = ps.map((p) => Array.from({ length: nSeries(p.principal.id) }, (_, i) => fila(p, b, i, pc)));
          const listo = completo(bloque);
          if (bi !== abierto) {
            return (
              <button key={bi} id={`bloque-${bi}`} class={`plegado ${listo ? 'plegado-listo' : ''}`} onClick={() => abrirBloque(bi)} aria-expanded={false}>
                {ps.map((p, k) => {
                  const id = p.principal.id;
                  const hs = (b.ex[id] ?? []).filter((x): x is Serie => !!x);
                  return (
                    <span key={id} class="plegado-fila">
                      <span class={`ej-num num ${hs.length >= filas[k].length ? 'ej-num-hecho' : ''}`}>{hs.length >= filas[k].length ? <IcoCheck size={18} /> : et.get(id)}</span>
                      <span class="plegado-txt">
                        <strong>{p.ex.corto}</strong>
                        <span class="num">{hs.length ? textoSeries(hs, p.unidad) : resumenPlan(p, filas[k])}</span>
                      </span>
                      <span class="puntos" aria-label={`${hs.length} de ${filas[k].length} series`}>
                        {filas[k].map((f, i) => <i key={i} class={f.hecha ? 'on' : ''} />)}
                      </span>
                    </span>
                  );
                })}
              </button>
            );
          }
          const doble = bloque.length > 1;
          const vueltas = Math.max(...filas.map((f) => f.length));
          return (
            <section key={bi} id={`bloque-${bi}`} class={`bloque ${listo ? 'bloque-listo' : ''}`}>
              {doble && (
                <p class="bloque-tit">
                  {PERFIL.sencillo ? `Por parejas: el ${et.get(bloque[0])} y enseguida el ${et.get(bloque[1])}. Descansa al acabar los dos.` : 'Superserie: uno detrás de otro y descansas al acabar los dos.'}
                </p>
              )}
              {ps.map((p) => {
                const id = p.principal.id;
                return (
                  <InfoEjercicio key={id} p={p} etq={et.get(id)!} b={b} gym={gym} planV={planes.variante.get(id)} nota={notasEjercicio.value[id]} descarga={descarga} hechas={hechasDe(id)} compacta={doble} acc={acc} />
                );
              })}
              <div class="series" role="list">
                {Array.from({ length: vueltas }, (_, i) => (
                  <div key={i} class={doble ? 'vuelta' : ''}>
                    {ps.map((p, k) => filas[k][i] && <FilaSerie key={p.principal.id} p={p} f={filas[k][i]} i={i} ultima={i === (b.ex[p.principal.id]?.length ?? 0) - 1} etq={doble ? et.get(p.principal.id)! : String(i + 1)} acc={acc} />)}
                  </div>
                ))}
              </div>
              {ps.map((p, k) => <PropuestaViva key={p.principal.id} p={p} b={b} n={filas[k].length} pc={pc} descarga={descarga} acc={acc} etq={doble ? p.ex.corto : undefined} />)}
              <div class="bloque-pie">
                {ps.map((p) => {
                  const id = p.principal.id;
                  return (
                    <span key={id}>
                      <button class="btn-texto" onClick={() => acc.cambiarSeries(id, 1)}>Añadir serie{doble ? ` al ${et.get(id)}` : ''}</button>
                      {(b.extra[id] ?? 0) > 0 && !(b.ex[id]?.length && b.ex[id].length >= nSeries(id)) && <button class="btn-texto" onClick={() => acc.cambiarSeries(id, -1)}>Quitar</button>}
                    </span>
                  );
                })}
              </div>
              {listo && (sig != null ? (
                <button class="btn btn-dia btn-ancho" onClick={() => abrirBloque(sig)}>Siguiente: {d.bloques[sig].map((id) => planes.hoy.get(id)!.ex.corto).join(' + ')} <IcoDcha size={18} /></button>
              ) : (
                <button class="btn btn-dia btn-ancho" onClick={() => setTerminar(true)}>Todo hecho: terminar</button>
              ))}
            </section>
          );
        })}
      </div>

      <div class="pie-sesion">
        <div class="pie-progreso">
          <div class="pie-barra"><span style={{ transform: `scaleX(${totalSeries ? Math.min(1, hechas / totalSeries) : 0})` }} /></div>
          <span class="num">{hechas}/{totalSeries} series{minutos > 0 && !b.editando ? ` · ${minutos} min` : ''}</span>
        </div>
        <button class="btn btn-cuadrado" onClick={() => setContar('')} aria-label={__CLAUDE__ ? 'Contar algo de la sesión a Claude' : 'Nota de la sesión'}>{__CLAUDE__ ? <IcoChat size={20} /> : <IcoLapiz size={20} />}</button>
        <button class="btn btn-prim" disabled={!hechas} onClick={() => setTerminar(true)}>
          {b.editando ? 'Guardar cambios' : 'Terminar'}
        </button>
      </div>

      {pesoAbierto && (() => {
        const id = pesoAbierto.p.principal.id;
        const p = planes.hoy.get(id)!;
        return (
          <SelectorPeso
            ex={p.ex}
            kg={p.unidad === pesoAbierto.p.unidad ? pesoAbierto.kg : 0}
            esc={p.esc}
            unidad={p.unidad}
            gym={nombreGym(gym, true)}
            onCerrar={() => setPesoAbierto(null)}
            onElegir={(kg) => aplicarPeso(p, pesoAbierto.i, kg)}
            onUnidad={(u) => void fijarUnidad(actual(), id, u)}
          />
        );
      })()}
      {contar != null && <Contar id={contar || null} actual={actual} onCerrar={() => setContar(null)} />}
      {eligeGym && <SelectorGym gym={gym} onElegir={elegirGym} onCerrar={() => setEligeGym(false)} />}
      {cambioDia && (
        <Hoja titulo="Sesión en curso" onCerrar={() => setCambioDia(null)}>
          <p class="parrafo">Llevas {hechas} {hechas === 1 ? 'serie' : 'series'} del {getDia(diaId).nombre.toLowerCase()}. Guárdala antes de pasar al {getDia(cambioDia).nombre.toLowerCase()} o se pierden.</p>
          <div class="fila-btns">
            <button class="btn" onClick={() => setCambioDia(null)}>Seguir</button>
            <button class="btn btn-prim" onClick={() => { setCambioDia(null); setTerminar(true); }}>Terminar y guardar</button>
          </div>
          <div class="fila-btns">
            <button class="btn-texto btn-texto-peligro" onClick={() => { void setBorrador(null); setDiaElegido(cambioDia); setCambioDia(null); mantenerPantalla(false); }}>
              Descartar lo apuntado y cambiar
            </button>
          </div>
        </Hoja>
      )}
      {terminar && ultimo.current && <Terminar b={guardado ?? ultimo.current} onCerrar={() => setTerminar(false)} onGuardado={() => { setTerminar(false); }} />}
    </div>
  );
}

/** Revisión del último día y avisos: una línea cada uno; se abre al tocar. Desaparecen al empezar. */
function Novedades({ enCurso, avisos: lista }: { enCurso: boolean; avisos: Aviso[] }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const r = revision.value;
  const ultima = [...sesiones.value].sort((a, b) => a.guardado.localeCompare(b.guardado)).at(-1);
  // Solo la revisión del último día guardado.
  const vale = r && !enCurso && !(ultima && r.sesion && ultima.id !== r.sesion && ultima.guardado > r.creada);
  const aj = vale ? Object.entries(r.ajustes ?? {}) : [];
  if (!revisando.value && !vale && !lista.length) return null;
  const fila = (id: string, titulo: string, sub: string | null, nivel: string, cuerpo: preact.ComponentChildren) => (
    <div key={id} class="nov">
      <button class="nov-cab" onClick={() => setAbierta(abierta === id ? null : id)} aria-expanded={abierta === id}>
        {nivel === 'claude' ? <IcoChat size={18} /> : <span class={`nov-${nivel}`}><IcoAviso size={18} /></span>}
        <span class="nov-tit"><strong>{titulo}</strong>{sub && <span>{sub}</span>}</span>
        <span class={`giro ${abierta === id ? 'giro-abierto' : ''}`}><IcoAbajo size={16} /></span>
      </button>
      {abierta === id && <div class="nov-cuerpo">{cuerpo}</div>}
    </div>
  );
  return (
    <section class="novedades" aria-label="Avisos">
      {revisando.value && <p class="nov-cargando">Claude está revisando tu sesión…</p>}
      {!revisando.value && vale && fila('revision', `Revisión del ${fechaCorta(r.fecha)}`, aj.length ? `${aj.length} ${aj.length === 1 ? 'peso ajustado' : 'pesos ajustados'}` : null, 'claude', (
        <>
          <p>{r.texto}</p>
          {aj.length > 0 && (
            <ul>
              {aj.map(([id, a]) => (
                <li key={id}>
                  <strong>{ejercicio(id)?.corto ?? id}</strong>: <span class="num">{pesoTxt(a.kg, a.unidad)}{a.reps?.length ? ` × ${a.reps.join('/')}` : ''}</span>. {a.motivo}
                </li>
              ))}
            </ul>
          )}
        </>
      ))}
      {lista.map((a) => fila(a.id, a.titulo, null, a.nivel, <p>{a.texto}</p>))}
    </section>
  );
}
