import { useRef, useState } from 'preact/hooks';
import { preguntar } from '../components/Dialogo';
import { IcoAbajo, IcoDcha, IcoDescarga, IcoPapelera, IcoSubir } from '../components/Iconos';
import { Plegable, SubPlegable } from '../components/Plegable';
import { CAMBIOS_RUTINA, conVariante, dia as getDia, ejercicio, EJERCICIOS, PERFIL, type Carga } from '../data/rutina';
import { conPesoCorporal, ESCALONES_POR_DEFECTO, NOMBRE_CARGA } from '../lib/cargas';
import {
  ajustes, borrarTodo, contarSeries, copiaSemanal, diario, escalones, guardarSesion, importarCopia, medidas, meta, notasEjercicio, papelera, recuperarDeCopias, recuperarSesion, restaurarOriginal, sesiones, setAjustes, setSinKg, verificacion
} from '../lib/estado';
import { copiaJSON, descargar, seriesCSV } from '../lib/exportar';
import { fechaCorta, hoyISO, kg as fkg, uid } from '../lib/formato';
import { ordenarSesiones } from '../lib/progresion';
import { ir } from '../lib/ruta';
import type { Gimnasio } from '../lib/tipos';

export function Ajustes({ actualizar }: { actualizar?: () => void }) {
  const a = ajustes.value;
  const [nuevoGym, setNuevoGym] = useState('');
  const [msg, setMsg] = useState('');
  const [todos, setTodos] = useState(false);
  const fichero = useRef<HTMLInputElement>(null);
  const v = verificacion.value;
  const copia = meta.value.copia;

  function exportarJSON() {
    descargar(`rutina-copia-${hoyISO()}.json`, copiaJSON({ sesiones: sesiones.value, diario: diario.value, medidas: medidas.value, notasEjercicio: notasEjercicio.value, ajustes: a }), 'application/json');
    setAjustes({ ultimaCopia: new Date().toISOString() });
  }
  async function importar(f: File) {
    try {
      const d = JSON.parse(await f.text());
      const lista = Array.isArray(d) ? d : d.sesiones;
      if (!Array.isArray(lista)) throw new Error('formato');
      await importarCopia(Array.isArray(d) ? { sesiones: d } : d);
      setMsg(`Importadas ${lista.length} sesiones y ${contarSeries(lista)} series.`);
    } catch {
      setMsg('No se pudo leer el archivo. Tiene que ser una copia JSON de esta app o datos/sesiones.json.');
    }
  }

  return (
    <div class="vista vista-ajustes">
      <header class="cab"><h1 class="vista-titulo">Ajustes</h1></header>

      <section class="tarjeta">
        <h2 class="tarjeta-tit">Al entrenar</h2>
        <label class="interruptor">
          <span><strong>Pitido al acabar el descanso</strong><span>Con el móvil en silencio no suena.</span></span>
          <input type="checkbox" checked={a.sonido} onChange={() => setAjustes({ sonido: !a.sonido })} />
        </label>
        <label class="interruptor">
          <span><strong>Pantalla encendida durante la sesión</strong><span>Para ver el descanso sin desbloquear.</span></span>
          <input type="checkbox" checked={a.pantallaEncendida} onChange={() => setAjustes({ pantallaEncendida: !a.pantallaEncendida })} />
        </label>
        <label class="interruptor">
          <span><strong>{PERFIL.sencillo ? 'Semana suave' : 'Semana de descarga'}</strong><span>{PERFIL.descargaCada ? `Mismos pesos y la mitad de series. La app la pone sola cada ${PERFIL.descargaCada} semanas; esto es para forzarla.` : 'El mismo peso y la mitad de series. Actívala cuando la app te avise.'}</span></span>
          <input type="checkbox" checked={a.descarga} onChange={() => setAjustes({ descarga: !a.descarga })} />
        </label>
        {EJERCICIOS.some((e) => !e.retirado && conPesoCorporal(e.carga)) && <label class="campo-etq">Tu peso corporal (kg), para los ejercicios sin peso
          <input class="campo num" inputMode="decimal" value={fkg(a.pesoCorporal)} onChange={(e) => {
            const n = parseFloat((e.target as HTMLInputElement).value.replace(',', '.'));
            if (n > 30 && n < 200) setAjustes({ pesoCorporal: n });
          }} />
          <span class="nota-pie">Si apuntas el peso en Medidas, se usa ese.</span>
        </label>}
      </section>

      <Plegable titulo="Gimnasios y pesos" sub={a.gimnasios.map((g) => g.corto ?? g.nombre).join(', ')}>
        {a.gimnasios.map((g) => <FichaGym key={g.id} g={g} />)}
        <form class="peso-libre" onSubmit={(e) => { e.preventDefault(); if (nuevoGym.trim()) { setAjustes({ gimnasios: [...a.gimnasios, { id: uid(), nombre: nuevoGym.trim() }] }); setNuevoGym(''); } }}>
          <input class="campo" placeholder="Añadir gimnasio" value={nuevoGym} onInput={(e) => setNuevoGym((e.target as HTMLInputElement).value)} />
          <button class="btn" type="submit">Añadir</button>
        </form>
        <p class="nota-pie">Los pesos de poleas y máquinas solo se comparan dentro del mismo gimnasio. Mancuernas y barras, entre todos.</p>
        <SinConfirmar />
        <SubPlegable titulo="Pesos que existen">
        <p class="nota-pie">Los de {a.gimnasios.length > 1 ? 'los gimnasios sin escalones propios' : 'tu gimnasio'}. La app solo propone pesos que existen y aprende los que apuntas. Separa con comas; decimales con punto.</p>
        {(Object.keys(NOMBRE_CARGA) as Carga[]).map((c) => (
          <label key={c} class="campo-etq">{NOMBRE_CARGA[c]}
            <textarea class="campo num" rows={2} value={(a.escalones[c] ?? ESCALONES_POR_DEFECTO[c]).join(', ')} onChange={(e) => {
              const l = (e.target as HTMLTextAreaElement).value.split(/[,;\s]+/).map(Number).filter((n) => Number.isFinite(n) && n >= 0).sort((x, y) => x - y);
              if (l.length >= 2) setAjustes({ escalones: { ...a.escalones, [c]: [...new Set(l)] } });
            }} />
          </label>
        ))}
        <button class="btn-texto" onClick={() => setAjustes({ escalones: { ...ESCALONES_POR_DEFECTO } })}>Volver a los de fábrica</button>
        </SubPlegable>
      </Plegable>

      <Plegable titulo="Tus datos" sub={`${sesiones.value.length} sesiones y ${contarSeries(sesiones.value)} series guardadas ${__CLAUDE__ ? 'en tu cuenta de Claude' : 'en este móvil'}`} abierta={!!msg}>
        {v && PERFIL.verificacion && (
          <p class={`verif ${v.sesiones === PERFIL.verificacion.sesiones && v.series === PERFIL.verificacion.series ? 'ok' : 'mal'}`}>
            Historial original: {v.sesiones} de {PERFIL.verificacion.sesiones} sesiones y {v.series} de {PERFIL.verificacion.series} series{v.sesiones === PERFIL.verificacion.sesiones && v.series === PERFIL.verificacion.series ? '. Completo.' : '. Revisa.'}
          </p>
        )}
        {!__CLAUDE__ && <p class="nota-pie">{a.ultimaCopia ? `Última copia: ${fechaCorta(a.ultimaCopia.slice(0, 10))}.` : 'Sin copias todavía.'}</p>}
        {__CLAUDE__ && (
          <>
            <p class="nota-pie">
              {copia ? `Copia automática: ${fechaCorta(copia.fecha.slice(0, 10))}, ${copia.sesiones} sesiones y ${copia.series} series. ` : 'Sin copia automática todavía. '}
              Se hace sola cada semana y guarda las dos últimas.
            </p>
            <div class="fila-btns">
              <button class="btn" onClick={async () => { setMsg('Copiando…'); await copiaSemanal(true); setMsg('Copia hecha.'); }}>Copiar ahora</button>
              <button class="btn" disabled={!copia} onClick={async () => { setMsg('Buscando…'); const n = await recuperarDeCopias(); setMsg(n ? `Recuperadas ${n} sesiones.` : 'No falta ninguna sesión.'); }}>Buscar sesiones perdidas</button>
            </div>
          </>
        )}
        <div class="fila-btns">
          <button class="btn btn-prim" onClick={exportarJSON}><IcoDescarga size={18} /> Copia JSON</button>
          <button class="btn" onClick={() => descargar(`rutina-series-${hoyISO()}.csv`, seriesCSV(sesiones.value, a.gimnasios), 'text/csv')}><IcoDescarga size={18} /> CSV</button>
        </div>
        <button class="btn btn-ancho" onClick={() => fichero.current?.click()}><IcoSubir size={18} /> Importar copia JSON</button>
        <input ref={fichero} type="file" accept="application/json,.json" class="oculto" onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) importar(f); }} />
        {msg && <p class="nota-pie">{msg}</p>}
        {PERFIL.historial.length > 0 && <button class="btn-texto" onClick={async () => { await restaurarOriginal(); setMsg('Historial original restaurado (no borra lo nuevo).'); }}>Volver a importar el historial original</button>}
        {papelera.value.length > 0 && (
          <div class="papelera">
            <strong>Papelera</strong>
            <p class="nota-pie">Las últimas 30 sesiones que has borrado.</p>
            {papelera.value.map((s) => (
              <div key={s.id} class="gym-fila">
                <span>{getDia(s.dia).nombre} · {fechaCorta(s.fecha)} · {contarSeries([s])} series</span>
                <button class="chip" onClick={() => void recuperarSesion(s.id)}>Recuperar</button>
              </div>
            ))}
          </div>
        )}
        <button class="btn-texto btn-texto-peligro" onClick={async () => {
          if (!(await preguntar({ titulo: '¿Borrar todos los datos?', texto: `Son ${sesiones.value.length} sesiones. Descarga antes una copia JSON.`, si: 'Borrar todo', peligro: true }))) return;
          if (await preguntar({ titulo: 'Última pregunta', texto: 'No se puede deshacer.', si: 'Sí, borrar', peligro: true })) await borrarTodo();
        }}>Borrar todos los datos</button>
      </Plegable>

      <Plegable titulo={PERFIL.id === 'rodrigo' ? 'Cambios en la rutina' : 'Cómo se ha adaptado tu tabla'} sub={CAMBIOS_RUTINA[0] && `Último: ${fechaCorta(CAMBIOS_RUTINA[0].fecha)}`}>
        {(todos ? CAMBIOS_RUTINA : CAMBIOS_RUTINA.slice(0, 4)).map((c) => (
          <div key={c.titulo} class="cambio">
            <strong>{c.titulo}</strong>
            <p>{c.motivo}</p>
            <span class="nota-pie">{fechaCorta(c.fecha)}</span>
          </div>
        ))}
        {!todos && CAMBIOS_RUTINA.length > 4 && <button class="btn-texto" onClick={() => setTodos(true)}>Ver los anteriores</button>}
      </Plegable>

      <Plegable titulo="Cómo calcula los pesos">
        <ol class="reglas">
          {PERFIL.reglas.map((r) => <li key={r}>{r}</li>)}
        </ol>
      </Plegable>

      {__CLAUDE__ && (diario.value.length > 0 || Object.values(notasEjercicio.value).some(Boolean)) && (
        <button class="tarjeta fila-ir" onClick={() => ir({ v: 'notas' })}>
          <span class="plegable-txt"><span class="tarjeta-tit">Tus notas</span><span>Lo que has apuntado de cada ejercicio</span></span>
          <IcoDcha size={18} />
        </button>
      )}

      {actualizar && (
        <section class="tarjeta">
          <button class="btn btn-ancho" onClick={actualizar}>Buscar actualización</button>
        </section>
      )}
      <p class="nota-pie centro">Rutina de {PERFIL.nombre} · v{__VERSION__} · {__CLAUDE__ ? 'los datos se guardan en tu cuenta de Claude' : 'los datos solo se guardan en este dispositivo'}</p>
    </div>
  );
}

/** Sesiones importadas sin gimnasio claro: se corrigen aquí si hace falta. */
function SinConfirmar() {
  const l = ordenarSesiones(sesiones.value).filter((s) => s.gym == null || (s.origen === 'importado' && !s.gymConfirmado)).reverse();
  if (!l.length) return null;
  return (
    <SubPlegable titulo={`${l.length} sesiones antiguas sin gimnasio seguro`}>
      <p class="nota-pie">Elige dónde fue cada una. Si no lo sabes, déjalo.</p>
      {l.map((s) => (
        <div key={s.id} class="gym-fila">
          <span>{fechaCorta(s.fecha)} · {getDia(s.dia).corto}</span>
          <div class="chips">
            {ajustes.value.gimnasios.map((g) => (
              <button key={g.id} class={`chip ${s.gym === g.id ? 'activo' : ''}`} onClick={() => guardarSesion({ ...s, gym: g.id, gymConfirmado: true })}>{g.corto ?? g.nombre}</button>
            ))}
          </div>
        </div>
      ))}
    </SubPlegable>
  );
}

const DE_GYM: Carga[] = ['mancuerna', 'polea-lb', 'polea-kg'];

/** Un gimnasio: nombre, los pesos que hay y las máquinas que se cuentan por agujeros. */
function FichaGym({ g }: { g: Gimnasio }) {
  const a = ajustes.value;
  const [abierto, setAbierto] = useState(false);
  const usos = sesiones.value.filter((s) => s.gym === g.id).length;
  const cambia = (x: Partial<Gimnasio>) => setAjustes({ gimnasios: a.gimnasios.map((y) => (y.id === g.id ? { ...y, ...x } : y)) });
  const nombreMaquina = (clave: string) => {
    const [id, libre] = clave.split('~');
    const r = conVariante(id);
    return libre ? `${libre} (en lugar de ${ejercicio(id)?.corto ?? id})` : r ? (r.esVariante ? r.principal.variante!.corto : r.principal.corto) : clave;
  };
  return (
    <div class="gym">
      <button class="gym-cab" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
        <span><strong>{g.nombre}</strong><span>{usos} sesiones{a.gymPorDefecto === g.id ? ' · por defecto' : ''}{g.sinKg?.length ? ` · ${g.sinKg.length} máquinas por agujeros` : ''}</span></span>
        <span class={`giro ${abierto ? 'giro-abierto' : ''}`}><IcoAbajo size={18} /></span>
      </button>
      {abierto && (
        <div class="gym-det">
          <label class="campo-etq">Nombre
            <input class="campo" value={g.nombre} onChange={(e) => { const n = (e.target as HTMLInputElement).value.trim(); if (n) void cambia({ nombre: n, corto: n }); }} />
          </label>
          {DE_GYM.filter((c) => EJERCICIOS.some((e) => !e.retirado && e.carga === c)).map((c) => (
            <label key={c} class="campo-etq">{NOMBRE_CARGA[c]}
              <textarea class="campo num" rows={2} value={escalones(c, g.id).join(', ')} onChange={(e) => {
                const l = (e.target as HTMLTextAreaElement).value.split(/[,;\s]+/).map(Number).filter((n) => Number.isFinite(n) && n >= 0).sort((x, y) => x - y);
                if (l.length >= 2) void cambia({ escalones: { ...g.escalones, [c]: [...new Set(l)] } });
              }} />
            </label>
          ))}
          {!!g.sinKg?.length && (
            <div class="campo-etq">Máquinas que cuentas por agujeros
              {g.sinKg.map((k) => (
                <div key={k} class="gym-fila"><span>{nombreMaquina(k)}</span><button class="chip" onClick={() => void setSinKg(k, g.id, false)}>Pasar a kg</button></div>
              ))}
            </div>
          )}
          <div class="fila-btns">
            {a.gymPorDefecto !== g.id && <button class="btn" onClick={() => setAjustes({ gymPorDefecto: g.id })}>Usar por defecto</button>}
            {usos === 0 && a.gymPorDefecto !== g.id && (
              <button class="btn" onClick={async () => {
                if (await preguntar({ titulo: `¿Quitar ${g.nombre}?`, texto: 'No tiene sesiones guardadas.', si: 'Quitar', peligro: true }))
                  await setAjustes({ gimnasios: a.gimnasios.filter((x) => x.id !== g.id), gimnasiosQuitados: [...(a.gimnasiosQuitados ?? []), g.id] });
              }}><IcoPapelera size={18} /> Quitar</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
