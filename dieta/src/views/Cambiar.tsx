import { useEffect, useMemo, useState } from 'preact/hooks';
import { Hoja } from '../components/Hoja';
import { ICambiar, ILapiz } from '../components/Iconos';
import { ImagenPlato } from '../components/Imagen';
import { RECETA } from '../data/recetas';
import { cambiarIngrediente, cambiarPlato, eleccionDe, fijarEleccion, horas, objetivos, registros, semanas } from '../lib/estado';
import { resumenCantidades } from '../lib/explicar';
import { nombreSlot } from '../lib/horario';
import { COCCION, equivalente, opcionesIngrediente } from '../lib/intercambios';
import { alimento, paso } from '../lib/nutricion';
import { FILTROS, opcionesComida, ordenar, pasaFiltro, type Filtro, type Opcion } from '../lib/opciones';
import type { Slot } from '../lib/tipos';
import { abrir, avisar, cerrarTodo, fmt } from '../lib/ui';

type Pestana = 'platos' | 'ingredientes';

const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const nombreCorto = (a: string) => {
  const x = alimento(a);
  return x.corto ?? x.nombre;
};

export function Cambiar({ fecha, slot, tab }: { fecha: string; slot: Slot; tab?: Pestana }) {
  const [pestana, setPestana] = useState<Pestana>(tab ?? 'platos');
  const [filtro, setFiltro] = useState<Filtro>('para-ti');
  const [buscar, setBuscar] = useState('');
  // Primero las 8 de arriba (lo que se ve), el resto en el siguiente fotograma: la hoja abre sin esperar.
  const [todas, setTodas] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setTimeout(() => setTodas(true), 0));
    return () => cancelAnimationFrame(id);
  }, []);
  const datos = useMemo(() => opcionesComida(fecha, slot), [fecha, slot, semanas.value, registros.value, objetivos.value, horas.value]);
  const { actual, opciones } = datos;
  const filtros = useMemo(() => FILTROS.filter((f) => f.id === 'para-ti' || opciones.some((o) => pasaFiltro(o, f.id))), [opciones]);
  const lista = useMemo(() => {
    const q = sinTildes(buscar.trim());
    const base = ordenar(opciones, q ? 'para-ti' : filtro);
    return q ? base.filter((o) => sinTildes(`${o.r.titulo} ${o.r.sub}`).includes(q)) : base;
  }, [opciones, filtro, buscar]);

  const elegir = (o: Opcion) => {
    const prev = eleccionDe(fecha, slot);
    cambiarPlato(fecha, slot, o.r.id);
    cerrarTodo();
    avisar(
      [
        `${nombreSlot(slot)}: ${o.r.titulo} (${fmt(o.comida.macro.kcal)} kcal, ${fmt(o.comida.macro.p)} g de proteína).`,
        ...(o.resto.length ? ['Resto del día reajustado:', ...o.resto.map((x) => `${nombreSlot(x.slot)}: ${fmt(x.antes)} → ${fmt(x.despues)} kcal`)] : ['El resto del día no cambia.'])
      ],
      () => fijarEleccion(fecha, slot, prev),
      7000
    );
  };

  const titulo = actual?.receta?.titulo;
  return (
    <Hoja titulo={`Cambiar ${nombreSlot(slot).toLowerCase()}`}>
      {actual && (
        <div class="cambiar-ahora">
          <span class="etiqueta">{actual.hueco.etiqueta} · ahora</span>
          <b>{titulo ?? 'Libre'}</b>
          <span class="num muted">
            {fmt(actual.macro.kcal)} kcal · {fmt(actual.macro.p)} g de proteína
          </span>
        </div>
      )}

      <div class="segmentado" style="margin-top:12px">
        <button class={pestana === 'platos' ? 'on' : ''} onClick={() => setPestana('platos')}>
          Otro plato <span class="num muted">{opciones.length}</span>
        </button>
        <button class={pestana === 'ingredientes' ? 'on' : ''} onClick={() => setPestana('ingredientes')} disabled={!actual?.receta}>
          Ingredientes
        </button>
        <button onClick={() => abrir({ t: 'registrar', fecha, slot })}>
          <ILapiz /> Otra cosa
        </button>
      </div>

      {pestana === 'platos' ? (
        <>
          <input
            class="campo buscar"
            type="search"
            value={buscar}
            placeholder="Buscar: pollo, arroz, rápido…"
            aria-label="Buscar plato"
            onInput={(e) => setBuscar((e.target as HTMLInputElement).value)}
          />
          {!buscar && (
            <div class="filtros" role="tablist" aria-label="Filtrar platos">
              {filtros.map((f) => (
                <button key={f.id} class={`chip${filtro === f.id ? ' on' : ''}`} role="tab" aria-selected={filtro === f.id} onClick={() => setFiltro(f.id)}>
                  {f.t}
                </button>
              ))}
            </div>
          )}
          <p class="nota-cambiar">Cantidades ya ajustadas a lo que te queda hoy. Al elegir, el resto del día se recalcula solo.</p>
          <div class="opciones">
            {lista.length === 0 && <div class="vacio">Nada con ese nombre. Prueba con otra palabra.</div>}
            {(todas ? lista : lista.slice(0, 8)).map((o, k) => (
              <Fila key={o.r.id} o={o} destacada={!buscar && filtro === 'para-ti' && k < 3 && o.puntos >= 2} onElegir={() => elegir(o)} />
            ))}
          </div>
        </>
      ) : (
        <Ingredientes fecha={fecha} slot={slot} />
      )}
    </Hoja>
  );
}

function Fila({ o, destacada, onElegir }: { o: Opcion; destacada: boolean; onElegir: () => void }) {
  const m = o.comida.macro;
  return (
    <button class={`opcion${destacada ? ' destacada' : ''}`} onClick={onElegir}>
      <div class="miniatura">
        <ImagenPlato receta={o.r.id} />
      </div>
      <div class="opcion-texto">
        {destacada && <span class="opcion-reco">Recomendado</span>}
        <b>{o.r.titulo}</b>
        <span class="opcion-cant">{resumenCantidades(o.comida.porciones)}</span>
        {o.marcas.length > 0 && (
          <span class="marcas">
            {o.marcas.slice(0, 3).map((x) => (
              <i class={x.tipo}>{x.t}</i>
            ))}
          </span>
        )}
        {o.resto.length > 0 && (
          <span class="opcion-resto">
            {o.resto.map((x) => `${nombreSlot(x.slot)} ${fmt(x.antes)}→${fmt(x.despues)}`).join(' · ')} kcal
          </span>
        )}
      </div>
      <div class="opcion-k num">
        <b>{fmt(m.kcal)}</b>
        <span>kcal</span>
        <b class="p">{fmt(m.p)} g</b>
      </div>
    </button>
  );
}

function Ingredientes({ fecha, slot }: { fecha: string; slot: Slot }) {
  const e = eleccionDe(fecha, slot);
  const base = e ? RECETA[e.receta] : undefined;
  const { actual } = useMemo(() => opcionesComida(fecha, slot), [fecha, slot, semanas.value, registros.value, objetivos.value, horas.value]);
  if (!e || !base || !actual) return <div class="vacio">Este hueco no tiene plato.</div>;
  const cambiables = base.ing.filter((i) => opcionesIngrediente(i).length > 0);
  if (!cambiables.length) return <div class="vacio">Este plato no tiene ingredientes que se puedan cambiar. Prueba con otro plato.</div>;

  const cambiar = (de: string, a: string | null) => {
    const prev = e;
    cambiarIngrediente(fecha, slot, de, a);
    const nuevo = a ?? de;
    avisar(
      [`${nombreCorto(de)} → ${nombreCorto(nuevo)}${COCCION[nuevo] ? `: ${COCCION[nuevo]}.` : '.'}`, 'Misma proteína o hidratos; el resto del día se recalcula.'],
      () => fijarEleccion(fecha, slot, prev),
      7000
    );
  };

  return (
    <div class="ingredientes-cambio">
      {cambiables.map((i) => {
        const ahora = e.cambios?.[i.a] ?? i.a;
        const rol = i.rol as 'prot' | 'hc';
        const porcion = actual.porciones.find((p) => p.a === ahora);
        const g = porcion?.g ?? i.g;
        const grasaAhora = (alimento(ahora).g * g) / 100;
        return (
          <div class="tarjeta ingrediente-cambio" key={i.a}>
            <div class="fila entre">
              <div>
                <div class="etiqueta">{rol === 'prot' ? 'Proteína' : 'Hidrato'}</div>
                <b>
                  {alimento(ahora).nombre} · <span class="num">{fmt(g)} g</span>
                </b>
                {ahora !== i.a && <div class="muted" style="font-size:13px">En vez de {nombreCorto(i.a)}</div>}
              </div>
              {ahora !== i.a && (
                <button class="chip" onClick={() => cambiar(i.a, null)}>
                  <ICambiar /> Volver a {nombreCorto(i.a)}
                </button>
              )}
            </div>
            <div class="filtros envolver" style="margin-top:10px">
              {opcionesIngrediente(i)
                .filter((a) => a !== ahora)
                .map((a) => {
                  const s = paso(a);
                  const ga = Math.max(s, Math.round(equivalente(ahora, a, g, rol) / s) * s);
                  const masGrasa = (alimento(a).g * ga) / 100 - grasaAhora;
                  return (
                    <button class="chip" key={a} onClick={() => cambiar(i.a, a === i.a ? null : a)}>
                      {nombreCorto(a)} <span class="num muted">{fmt(ga)} g</span>
                      {masGrasa > 8 && <span class="mas-grasa">+{fmt(masGrasa)} g grasa</span>}
                    </button>
                  );
                })}
            </div>
          </div>
        );
      })}
      <p class="nota-cambiar">Se cambia con los mismos gramos de proteína (o de hidratos) y luego se cuadra el día. Los pasos de la receta siguen valiendo; la cocción del nuevo te sale al cambiarlo.</p>
    </div>
  );
}
