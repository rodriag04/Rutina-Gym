import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { PERFIL } from '../data/rutina';
import { textoSeries } from '../lib/analisis';
import { conPesoCorporal } from '../lib/cargas';
import { nombreGym, type Borrador } from '../lib/estado';
import { fechaCorta, kg as fkg, mmss, pesoTxt } from '../lib/formato';
import type { PlanHoy } from '../lib/plan';
import { ajusteVivo, calentamientoGenerico, e1rm, limpias, repsCon, resolverAlt } from '../lib/progresion';
import { NOMBRE_MARCA } from '../lib/revision';
import { ir } from '../lib/ruta';
import type { Marca, Serie } from '../lib/tipos';
import { ANIMACIONES } from './animaciones';
import { Animacion } from './Animacion';
import { IcoAbajo, IcoBaja, IcoCambio, IcoCheck, IcoDcha, IcoMas, IcoMenos, IcoSube, IcoX } from './Iconos';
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
  quitarMarca(id: string, m: Marca): void;
  contar(id: string): void;
}

/** Lo que toca con el ejercicio plegado: "4 series · 27,5 kg". */
export function resumenCorto(p: PlanHoy, filas: Fila[]): string {
  const n = `${filas.length} ${filas.length === 1 ? 'serie' : 'series'}`;
  if (filas.some((x) => x.kg <= 0) && !conPesoCorporal(p.ex.carga)) return `${n} · elige ${p.unidad === 'num' ? 'agujero' : 'peso'}`;
  const pesos = [...new Set(filas.map((x) => x.kg))];
  if (pesos.length === 1 && pesos[0] === 0) return `${n} · ${p.ex.carga === 'lastre' ? 'tu peso' : 'sin peso'}`;
  return `${n} · ${p.unidad === 'num' ? `agujero ${pesos.map(fkg).join(' / ')}` : `${pesos.map(fkg).join(' / ')} kg`}`;
}

/** Qué hacer hoy con el peso, en una frase. El porqué completo está en Detalles. */
export function fraseHoy(p: PlanHoy, gym: string): string {
  const { plan, ex, unidad } = p;
  const toca = plan.series[0]?.kg ?? 0;
  if (plan.decision === 'nuevo')
    return PERFIL.sencillo
      ? 'Toca el peso y elige uno con el que hagas las repeticiones y te sobren 2. La próxima vez la app te dice cuál poner.'
      : `Primera vez. Elige un ${unidad === 'num' ? 'agujero' : 'peso'} con el que hagas de ${ex.min} a ${ex.max} reps.`;
  if (plan.decision === 'descarga') return 'Semana suave: el mismo peso y la mitad de series.';
  if (plan.ajustado) return `Peso puesto por Claude: ${plan.ajustado}`;
  if (plan.decision === 'estimado') return 'Primera vez: el peso está calculado. Si no cuadra, tócalo y cámbialo.';
  if (plan.otroGym) return `Primera vez en ${nombreGym(gym, true)}. Si la 1.ª serie no cuadra, toca el peso y cámbialo.`;
  const antes = plan.ref && !plan.ref.inicial && !plan.fuente ? limpias(plan.ref.series, ex) : [];
  const iguales = antes.length > 0 && antes.every((x) => Math.abs(x.kg - antes[0].kg) < 0.01);
  const pico = Math.max(0, ...antes.map((x) => x.kg));
  if (plan.decision === 'subir') return pico > 0 && toca > pico ? `Hoy subes. La última vez, ${pesoTxt(pico, unidad)}.` : 'Hoy subes de peso.';
  if (plan.decision === 'bajar') return pico > toca ? `Hoy bajas: con ${pesoTxt(pico, unidad)} te quedaste corto.` : 'Hoy bajas un poco el peso.';
  if (iguales || ex.esquema === 'topset') {
    const n = Math.min(antes.length, plan.series.length);
    const suma = (l: { reps: number }[]) => l.slice(0, n).reduce((a, x) => a + x.reps, 0);
    return Math.abs((antes[0]?.kg ?? toca) - toca) > 0.01 ? 'Hoy cambias un poco el peso.' : suma(plan.series) > suma(antes) ? 'Mismo peso que la última vez y alguna rep más.' : 'Igual que la última vez.';
  }
  if (toca === 0) return plan.ref ? 'Con tu peso, como la última vez.' : 'Con tu peso.';
  return `Hoy, todas las series con ${pesoTxt(toca, unidad)}.`;
}

const rutaFicha = (p: PlanHoy) => ir({ v: 'ejercicio', id: p.tipo === 'variante' ? p.principal.variante!.id : p.principal.id });

/** Nombre, figura y una frase con lo que toca. Lo demás está en Detalles. */
export function InfoEjercicio({ p, etq, b, gym, descarga, hechas, compacta, acc, children }: {
  p: PlanHoy;
  etq: string;
  b: Borrador | null;
  gym: string;
  descarga: boolean;
  hechas: number;
  /** En superserie: figura al lado del texto. */
  compacta?: boolean;
  acc: Acciones;
  children?: ComponentChildren;
}) {
  const { ex, principal, plan, tipo } = p;
  const id = principal.id;
  const marcas = b?.marcas?.[id] ?? [];
  const calent = plan.calentamiento ?? (ex.calentar && !descarga && plan.series[0]?.kg > 0 && p.unidad === 'kg' ? calentamientoGenerico(plan.series[0].kg, p.esc) : undefined);
  const conFigura = !!ANIMACIONES[ex.anim];
  return (
    <div class="info">
      <button class="info-cab" onClick={() => rutaFicha(p)}>
        <span class="ej-num num">{etq}</span>
        <span class="info-tit">
          <span class="info-nombre">{ex.nombre}</span>
          <span class="info-foco">{tipo === 'rutina' ? ex.foco : `${tipo === 'variante' ? 'Variante de' : 'En lugar de'} ${principal.corto}`}</span>
        </span>
        <IcoDcha size={18} />
      </button>
      <div class={compacta ? 'cuerpo cuerpo-doble' : 'cuerpo'}>
        <div class={`visual ${conFigura ? '' : 'visual-sola'}`}>
          {conFigura && <Animacion anim={ex.anim} tempo={ex.tempo} compacta />}
          {!(compacta && conFigura) && <button class="visual-mapa" onClick={() => rutaFicha(p)} aria-label={`Ficha de ${ex.corto}`}><MapaMuscular p={ex.musculos.p} s={ex.musculos.s} compacto /></button>}
        </div>
        <div class="porque">
          <p class={`frase frase-${plan.decision}`}>
            {plan.decision === 'subir' && <IcoSube size={16} />}
            {plan.decision === 'bajar' && <IcoBaja size={16} />}
            <span>{fraseHoy(p, gym)}</span>
          </p>
          {calent && calent.length > 0 && hechas === 0 && <p class="info-calent">Antes calienta: <span class="num">{calent.map((c) => `${fkg(c.kg)} kg × ${c.reps}`).join(', ')}</span></p>}
          {marcas.length > 0 && (
            <div class="chips">
              {marcas.map((m) => (
                <button key={m} class="chip chip-marca" onClick={() => acc.quitarMarca(id, m)} aria-label={`Quitar: ${NOMBRE_MARCA[m]}`}>{NOMBRE_MARCA[m]} <IcoX size={14} /></button>
              ))}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

/** El RIR en palabras. */
const margen = (rir: string) => (rir === '0-1' ? 'Llega al fallo o quédate a una rep.' : rir === '1' ? 'Para cuando te quede 1 rep.' : `Para cuando te queden ${rir.replace('-', ' o ')} reps.`);

/** Los dos botones de cada ejercicio: qué significa y cambiar algo. */
export function PieEjercicio({ p, b, nota, n, luego, acc }: { p: PlanHoy; b: Borrador | null; nota?: string; /** Series de hoy. */ n: number; /** En superserie: el que va enseguida, sin descanso. */ luego?: string; acc: Acciones }) {
  const [abierto, setAbierto] = useState(false);
  const { ex, principal, plan, tipo } = p;
  const id = principal.id;
  const kgNota = ex.carga === 'lastre' ? 'kg = lastre (0 es tu peso)' : ex.carga === 'barra' ? 'kg = barra + discos' : ex.carga === 'corporal' ? 'kg = disco' : tipo === 'variante' ? principal.variante!.kgNota : undefined;
  return (
    <>
      <div class="info-acc">
        <button class="btn btn-acc" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
          <span class={`giro ${abierto ? 'giro-abierto' : ''}`}><IcoAbajo size={16} /></span> {PERFIL.sencillo ? 'Cómo se hace' : 'Detalles'}
        </button>
        <button class="btn btn-acc" onClick={() => acc.contar(id)}><IcoCambio size={18} /> Cambiar algo</button>
      </div>
      {abierto && (
        <dl class="detalles">
          <div><dt>Objetivo</dt><dd>{n} series de {ex.min} a {ex.max} reps{ex.porLado ? ' por lado' : ''}. {PERFIL.sencillo ? `Te tienen que sobrar ${ex.rir}.` : margen(ex.rir)} {luego ? `Sin descansar, pasa a ${luego}.` : `Descansa ${mmss(ex.descanso)}.`}</dd></div>
          <div><dt>Técnica</dt><dd>{ex.tecnica}</dd></div>
          {nota && tipo === 'rutina' && <div><dt>Tu nota</dt><dd>{nota}</dd></div>}
          {b?.exNotas[id] && <div><dt>Nota de hoy</dt><dd>{b.exNotas[id]}</dd></div>}
          {plan.ref && (
            <div><dt>{plan.fuente ? plan.fuente : 'Última vez'}</dt><dd class="num">{fechaCorta(plan.ref.fecha)}{plan.otroGym && plan.ref.gym ? ` (${nombreGym(plan.ref.gym, true)})` : ''}: {textoSeries(plan.ref.series, plan.unidad)}</dd></div>
          )}
          {plan.decision !== 'nuevo' && <div><dt>Por qué este peso</dt><dd>{plan.motivo}</dd></div>}
          {kgNota && <div><dt>Qué kg apunto</dt><dd>{kgNota}.</dd></div>}
          <button class="btn-texto" onClick={() => rutaFicha(p)}>Ver vídeo, músculos y progreso</button>
        </dl>
      )}
    </>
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
          f.kg === 0 ? <span class="serie-tupeso">{ex.carga === 'lastre' ? 'Tu peso' : 'Sin peso'}</span> : (
            <>
              <span class="num grande">{fkg(f.kg)}</span>
              <span class="ud">{unidad === 'num' ? 'agujero' : 'kg'}</span>
            </>
          )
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
