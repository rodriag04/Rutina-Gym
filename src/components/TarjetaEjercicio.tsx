import { useState } from 'preact/hooks';
import { PERFIL } from '../data/rutina';
import { textoSeries } from '../lib/analisis';
import { conPesoCorporal } from '../lib/cargas';
import { nombreGym, sustitutoHabitual, type Borrador } from '../lib/estado';
import { fechaCorta, kg as fkg, mmss, pesoTxt } from '../lib/formato';
import type { PlanHoy } from '../lib/plan';
import { ajusteVivo, calentamientoGenerico, e1rm, repsCon, resolverAlt, type Plan } from '../lib/progresion';
import { NOMBRE_MARCA } from '../lib/revision';
import { ir } from '../lib/ruta';
import type { Marca, Serie } from '../lib/tipos';
import { ANIMACIONES } from './animaciones';
import { Animacion } from './Animacion';
import { IcoBaja, IcoCambio, IcoChat, IcoCheck, IcoDcha, IcoIgual, IcoLapiz, IcoMas, IcoMenos, IcoSube, IcoX } from './Iconos';
import { MapaMuscular } from './MapaMuscular';

export interface Fila { kg: number; reps: number; hecha?: Serie; alt?: string }

/** Lo que toca (o lo hecho) en una serie, con el peso que hayas elegido y lo que ya has sacado hoy. */
export function fila(p: PlanHoy, b: Borrador | null, i: number, pc: number): Fila {
  const { ex, plan } = p;
  const id = ex.id;
  const hecha = b?.ex[id]?.[i] ?? undefined;
  if (hecha) return { kg: hecha.kg, reps: hecha.reps, hecha };
  const base = plan.series[Math.min(i, plan.series.length - 1)] ?? { kg: 0, reps: ex.max };
  let { kg, reps } = base.alt ? resolverAlt(base, b?.ex[id]?.[0]?.reps) : base;
  const alt = base.alt && b?.ex[id]?.[0] == null ? `Si la 1.ª no llega a 8: ${fkg(base.alt.kg)} kg × ${base.alt.reps}` : undefined;
  const elegido = b?.pesos[id]?.[i];
  if (elegido != null && Math.abs(elegido - kg) > 0.01) {
    const carga = (k: number) => (conPesoCorporal(ex.carga) ? pc + k : k);
    // Con series ya hechas hoy, lo de hoy manda sobre el plan.
    const lista = b?.ex[id] ?? [];
    let j = Math.min(i, lista.length) - 1;
    while (j >= 0 && !lista[j]) j--;
    const s = j >= 0 ? lista[j]! : null;
    const rm = s && s.kg > 0 ? e1rm(carga(s.kg), s.reps) * 0.965 ** (i - j) : e1rm(carga(kg), reps);
    if (kg > 0 || conPesoCorporal(ex.carga) || s) reps = Math.max(1, Math.min(ex.max + 3, Math.floor(repsCon(rm, carga(elegido)) + 1e-6)));
    kg = elegido;
  }
  return { kg, reps, alt };
}

/** "27,5 kg × 8/8/7/6" o "agujero 7 × 15/15/12". Con pesos distintos: "27,5 × 8 · 25 × 10/9". */
export function resumenPlan(p: PlanHoy, filas?: Fila[]): string {
  const { plan, ex, unidad } = p;
  if (!filas && plan.decision === 'nuevo') return unidad === 'num' ? 'Elige agujero' : 'Elige peso';
  const l = filas ?? plan.series;
  if (l.some((x) => x.kg <= 0) && !conPesoCorporal(ex.carga)) return unidad === 'num' ? 'Elige agujero' : 'Elige peso';
  const grupos: { kg: number; reps: number[] }[] = [];
  for (const s of l) {
    const g = grupos.at(-1);
    if (g && Math.abs(g.kg - s.kg) < 0.01) g.reps.push(s.reps);
    else grupos.push({ kg: s.kg, reps: [s.reps] });
  }
  const peso = (k: number) => (conPesoCorporal(ex.carga) && k === 0 ? (ex.carga === 'lastre' ? 'Tu peso' : 'Sin peso') : grupos.length > 1 && unidad === 'kg' ? fkg(k) : pesoTxt(k, unidad));
  return grupos.map((g) => `${peso(g.kg)} × ${g.reps.join('/')}`).join(' · ');
}

export interface Acciones {
  marcar(p: PlanHoy, i: number, f: Fila): void;
  setReps(id: string, i: number, delta: number): void;
  setDrop(id: string, i: number, drop: Serie['drop'] | null): void;
  abrirPeso(p: PlanHoy, i: number, kg: number): void;
  aplicarPeso(p: PlanHoy, i: number, kg: number): void;
  setSustituto(id: string, valor: string | null): void;
  quitarMarca(id: string, m: Marca): void;
  cambiarSeries(id: string, delta: number): void;
  contar(id: string): void;
}

const rutaFicha = (p: PlanHoy) => ir({ v: 'ejercicio', id: p.tipo === 'variante' ? p.principal.variante!.id : p.principal.id });
const rirTexto = (rir: string) => (PERFIL.sencillo ? `te sobran ${rir}` : `RIR ${rir}`);

/** Figura, músculos, qué toca y por qué, y los dos botones: variante y contar a Claude. */
export function InfoEjercicio({ p, etq, b, gym, planV, nota, descarga, hechas, compacta, acc }: {
  p: PlanHoy;
  etq: string;
  b: Borrador | null;
  gym: string;
  planV?: PlanHoy;
  nota?: string;
  descarga: boolean;
  hechas: number;
  /** En superserie: figura al lado del texto. */
  compacta?: boolean;
  acc: Acciones;
}) {
  const { ex, principal, plan, tipo } = p;
  const id = principal.id;
  const v = principal.variante;
  const marcas = b?.marcas?.[id] ?? [];
  const calent = plan.calentamiento ?? (ex.calentar && !descarga && plan.series[0]?.kg > 0 && p.unidad === 'kg' ? calentamientoGenerico(plan.series[0].kg, p.esc) : undefined);
  const conFigura = !!ANIMACIONES[ex.anim];
  const fig = conFigura ? <Animacion anim={ex.anim} tempo={ex.tempo} compacta /> : null;
  const mapa = <MapaMuscular p={ex.musculos.p} s={ex.musculos.s} compacto />;
  return (
    <div class="info">
      <button class="info-cab" onClick={() => rutaFicha(p)}>
        <span class="ej-num num">{etq}</span>
        <span class="info-tit">
          <span class="info-nombre">{ex.nombre}</span>
          {tipo !== 'rutina' && <span class="info-sub">{tipo === 'variante' ? 'Variante de' : 'En lugar de'} {principal.corto}{b?.sustituto?.[id] && b.sustituto[id] === sustitutoHabitual(id, gym) ? `. En ${nombreGym(gym, true)} lo haces así` : ''}</span>}
          {tipo === 'rutina' && <span class="info-foco">{ex.foco}</span>}
        </span>
        <IcoDcha size={18} />
      </button>
      <div class={compacta ? 'cuerpo cuerpo-doble' : 'cuerpo'}>
        <div class={`visual ${conFigura ? '' : 'visual-sola'}`}>
          {fig}
          <button class="visual-mapa" onClick={() => rutaFicha(p)} aria-label={`Ficha de ${ex.corto}`}>{mapa}</button>
        </div>
        <div class="porque">
          <p class="info-meta num">
            <span>{descarga ? Math.ceil(ex.series / 2) : ex.series} × {ex.min}-{ex.max}{ex.porLado ? ' por lado' : ''}</span>
            <span>{rirTexto(ex.rir)}</span>
            <span>{mmss(ex.descanso)}</span>
            {ex.carga === 'lastre' && <span>kg = lastre</span>}
            {ex.carga === 'barra' && <span>kg = barra + discos</span>}
            {ex.carga === 'corporal' && <span>kg = disco</span>}
            {tipo === 'variante' && v?.kgNota && <span>{v.kgNota}</span>}
          </p>
          <Decision plan={plan} gym={gym} />
        </div>
      </div>
      {tipo === 'variante' && <p class="info-tecnica">{ex.tecnica}</p>}
      {marcas.length > 0 && (
        <div class="chips">
          {marcas.map((m) => (
            <button key={m} class="chip chip-marca" onClick={() => acc.quitarMarca(id, m)} aria-label={`Quitar: ${NOMBRE_MARCA[m]}`}>{NOMBRE_MARCA[m]} <IcoX size={14} /></button>
          ))}
        </div>
      )}
      {calent && calent.length > 0 && <p class="info-calent">Calienta sin apuntar: <span class="num">{calent.map((c) => `${fkg(c.kg)}×${c.reps}`).join(' · ')}</span></p>}
      {nota && tipo === 'rutina' && <p class="info-nota"><IcoLapiz size={16} /> <span>{nota}</span></p>}
      {b?.exNotas[id] && <p class="info-nota"><IcoLapiz size={16} /> <span>Hoy: {b.exNotas[id]}</span></p>}
      <div class="info-acc">
        {v && hechas === 0 && tipo !== 'libre' && planV && (
          <button class="btn btn-acc" onClick={() => acc.setSustituto(id, tipo === 'variante' ? null : v.id)}>
            <IcoCambio size={18} />
            <span>
              {tipo === 'variante' ? 'Volver a' : 'Variante'}
              <small>{tipo === 'variante' ? principal.corto : v.corto}</small>
            </span>
          </button>
        )}
        {tipo === 'libre' && hechas === 0 && (
          <button class="btn btn-acc" onClick={() => acc.setSustituto(id, null)}><IcoCambio size={18} /><span>Volver a<small>{principal.corto}</small></span></button>
        )}
        <button class="btn btn-acc" onClick={() => acc.contar(id)}>
          {__CLAUDE__ ? <IcoChat size={18} /> : <IcoLapiz size={18} />}
          <span>
            {__CLAUDE__ ? 'Contar a Claude' : 'Algo ha cambiado'}
            {!compacta && <small>{principal.ayuda && tipo === 'rutina' ? 'sin ayuda, molestia…' : 'ocupada, molestia…'}</small>}
          </span>
        </button>
      </div>
    </div>
  );
}

function Decision({ plan, gym }: { plan: Plan; gym: string }) {
  const Ico = plan.decision === 'subir' ? IcoSube : plan.decision === 'bajar' ? IcoBaja : IcoIgual;
  const txt = { subir: 'Sube', bajar: 'Baja', mantener: 'Mantén', nuevo: 'Primera vez', descarga: PERFIL.sencillo ? 'Semana suave' : 'Descarga', estimado: 'Calculado' }[plan.decision];
  const motivo = plan.decision === 'nuevo' && PERFIL.sencillo
    ? 'Toca el peso y elige uno con el que hagas las repeticiones y te sobren 2. La próxima vez la app te dice cuál poner.'
    : plan.motivo;
  return (
    <div class={`decision decision-${plan.decision}`}>
      <p><span class="decision-tag"><Ico size={14} /> {txt}</span> {motivo}</p>
      {plan.ref && (
        <p class="decision-ref num">
          {plan.fuente ? `${plan.fuente} · ` : ''}{plan.ref.inicial ? 'Notas' : 'Último'} · {fechaCorta(plan.ref.fecha)}{plan.otroGym && plan.ref.gym ? ` (${nombreGym(plan.ref.gym, true)})` : ''}: {textoSeries(plan.ref.series, plan.unidad)}
        </p>
      )}
      {plan.otroGym && <p class="decision-ref">Aún no lo has hecho en {nombreGym(gym, true)}: si la 1.ª serie no cuadra, cambia el peso y la app aprende.</p>}
    </div>
  );
}

/** Una serie: peso (se toca para cambiarlo), reps y el botón de hecha. */
export function FilaSerie({ p, f, i, etq, ultima, acc }: { p: PlanHoy; f: Fila; i: number; etq: string; /** Última serie hecha: solo ahí se ofrece la bajada. */ ultima: boolean; acc: Acciones }) {
  const { ex, unidad, esc } = p;
  const id = ex.id;
  const corporal = conPesoCorporal(ex.carga);
  const drop = f.hecha?.drop;
  const bajar = (k: number) => (unidad === 'num' ? Math.max(1, k - 1) : esc.anterior(k));
  return (
    <div class={`serie ${f.hecha ? 'hecha' : ''}`} role="listitem">
      <span class="serie-n num">{etq}</span>
      <button class="serie-kg" onClick={() => acc.abrirPeso(p, i, f.kg)} aria-label={`Peso de la serie ${etq}`}>
        {f.kg > 0 || corporal ? (
          <>
            <span class="num grande">{corporal && f.kg === 0 ? (ex.carga === 'lastre' ? 'Peso' : 'Sin') : fkg(f.kg)}</span>
            <span class="ud">{corporal && f.kg === 0 ? (ex.carga === 'lastre' ? 'corporal' : 'peso') : unidad === 'num' ? 'agujero' : 'kg'}</span>
          </>
        ) : (
          <span class="serie-elegir">{unidad === 'num' ? 'Elegir agujero' : 'Elegir peso'}</span>
        )}
      </button>
      {f.hecha ? (
        <span class="serie-reps">
          <button class="paso" onClick={() => acc.setReps(id, i, -1)} aria-label="Una rep menos"><IcoMenos size={18} /></button>
          <span class="num grande">{f.reps}</span>
          <button class="paso" onClick={() => acc.setReps(id, i, 1)} aria-label="Una rep más"><IcoMas size={18} /></button>
        </span>
      ) : (
        <span class="serie-obj"><span class="num grande">{f.reps}</span><span class="ud">reps</span></span>
      )}
      <button class="serie-ok" onClick={() => acc.marcar(p, i, f)} aria-label={f.hecha ? 'Deshacer serie' : `Serie hecha: ${pesoTxt(f.kg, unidad)} × ${f.reps}`}>
        <IcoCheck size={24} />
      </button>
      {f.alt && <span class="serie-alt">{f.alt}</span>}
      {f.hecha && ultima && ex.rirMin < 2 && !drop && (
        <button class="serie-drop-add" onClick={() => acc.setDrop(id, i, { kg: bajar(f.kg), reps: 4 })}>Añadir bajada</button>
      )}
      {drop && (
        <span class="serie-drop">
          <span>Bajada</span>
          <button class="paso" onClick={() => acc.setDrop(id, i, { ...drop, kg: bajar(drop.kg) })} aria-label="Menos peso en la bajada"><IcoMenos size={16} /></button>
          <span class="num">{unidad === 'num' ? `ag. ${fkg(drop.kg)}` : `${fkg(drop.kg)} kg`}</span>
          <button class="paso" onClick={() => acc.setDrop(id, i, { ...drop, kg: unidad === 'num' ? drop.kg + 1 : esc.siguiente(drop.kg) })} aria-label="Más peso en la bajada"><IcoMas size={16} /></button>
          <button class="paso" onClick={() => acc.setDrop(id, i, { ...drop, reps: Math.max(1, drop.reps - 1) })} aria-label="Menos reps en la bajada"><IcoMenos size={16} /></button>
          <span class="num">×{drop.reps}</span>
          <button class="paso" onClick={() => acc.setDrop(id, i, { ...drop, reps: drop.reps + 1 })} aria-label="Más reps en la bajada"><IcoMas size={16} /></button>
          <button class="paso" onClick={() => acc.setDrop(id, i, null)} aria-label="Quitar bajada"><IcoX size={16} /></button>
        </span>
      )}
    </div>
  );
}

/** Con lo que acaba de salir, propone otro peso para las series que quedan. */
export function PropuestaViva({ p, b, n, pc, descarga, acc, etq }: { p: PlanHoy; b: Borrador | null; n: number; pc: number; descarga: boolean; acc: Acciones; etq?: string }) {
  const [vista, setVista] = useState('');
  const lista = (b?.ex[p.ex.id] ?? []) as (Serie | null)[];
  const hechas = lista.filter((x): x is Serie => !!x);
  const sig = Array.from({ length: n }, (_, i) => i).find((i) => !lista[i]);
  if (!hechas.length || sig == null || descarga || PERFIL.sencillo || b?.editando) return null;
  const clave = `${p.ex.id}-${hechas.length}-${hechas.at(-1)!.kg}-${hechas.at(-1)!.reps}`;
  const f = fila(p, b, sig, pc);
  // En el press inclinado la 2.ª ya baja sola: solo se propone bajar más, no subir.
  const quedan = Array.from({ length: n }, (_, i) => i).filter((i) => !lista[i]).length;
  const a = ajusteVivo(p.ex, hechas, f.kg, p.esc, pc, p.unidad, quedan);
  if (!a || vista === clave || (a.sube && p.ex.esquema === 'topset')) return null;
  return (
    <div class="viva" role="status">
      <p>{etq ? `${etq}. ` : ''}{a.motivo}</p>
      <div class="fila-btns">
        <button class="btn btn-prim" onClick={() => acc.aplicarPeso(p, sig, a.kg)}>{a.sube ? 'Subir' : 'Bajar'} a {pesoTxt(a.kg, p.unidad)}</button>
        <button class="btn" onClick={() => setVista(clave)}>Seguir igual</button>
      </div>
    </div>
  );
}
