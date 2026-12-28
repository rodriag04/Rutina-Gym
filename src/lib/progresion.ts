import { ejercicio, type Carga, type Ejercicio } from '../data/rutina';
import { conPesoCorporal, Escalera } from './cargas';
import { kg as fkg } from './formato';
import type { Serie, Sesion } from './tipos';

/*
  Motor de pesos (16 dic: autorregulado para hipertrofia).
  1. Series rectas: un solo peso. Se ignoran calentamientos (< 75 % del máximo) y bajadas.
  2. Tu fuerza de hoy sale de las 3 últimas sesiones comparables (55/30/15 %), no solo de la última:
     un mal día no descuadra el plan, y dos seguidos sí lo bajan.
  3. Cada ejercicio aprende cuánto pierdes de una serie a la siguiente.
  4. Orden: si un ejercicio va después de otros que cansan el mismo músculo, rinde menos
     (−1,5 % por serie previa, hasta −15 %). Se corrige al pasar de un orden a otro.
  5. Se elige el peso de tu escalera con el que TODAS las series caen en el rango (quedarse corto
     pesa el doble que pasarse) y la 1.ª deja algo de margen. Como mucho sube un escalón por sesión.
     Si con el peso de siempre todo entra, se mantiene y buscas una rep más por serie.
  6. Salto grande: si el siguiente escalón no deja llegar al mínimo, primero subes reps hasta máximo+3.
  Press inclinado: esquema de serie pesada (T) + series a T−2 (regla fija).
  Las reps se estiman con Epley (1RM = kg × (1 + reps/30)).
*/

export const e1rm = (kg: number, reps: number) => kg * (1 + Math.min(reps, 20) / 30);
export const repsCon = (rm: number, kg: number) => (kg <= 0 ? 0 : 30 * (rm / kg - 1));

export interface ContextoPlan {
  sesiones: Sesion[];
  gym: string | null;
  escalera: Escalera;
  pesoCorporal: number;
  descarga: boolean;
  /** Factor de cansancio (≤ 1) con el que llegaste a este ejercicio en una sesión pasada, por el orden. */
  fatiga?: (exId: string, s: Sesion) => number;
  /** Factor de cansancio con el que llegas hoy (orden del día que toca). */
  fatigaHoy?: number;
}

export interface SeriePlan {
  kg: number;
  reps: number;
  /** Alternativa condicionada (press inclinado: 2.ª serie). */
  alt?: { kg: number; reps: number; si: string };
}

export type Decision = 'subir' | 'mantener' | 'bajar' | 'nuevo' | 'descarga' | 'estimado';

export interface Plan {
  series: SeriePlan[];
  decision: Decision;
  motivo: string;
  ref?: { fecha: string; gym: string | null; series: Serie[]; inicial?: boolean };
  /** Ejercicio del que sale la referencia cuando no es este (variantes). */
  fuente?: string;
  otroGym?: boolean;
  calentamiento?: { kg: number; reps: number }[];
  /** 1RM estimado para hoy y con cuántas sesiones se ha calculado. */
  estimacion?: { rm: number; sesiones: number };
  bajoRango?: boolean;
  /** El peso viene de la revisión del entrenador (motivo). */
  ajustado?: string;
}

export const gymCompatible = (s: Sesion, gym: string | null) => !gym || s.gym == null || s.gym === gym;
/** Mancuernas, barras y tu peso pesan lo mismo en cualquier gimnasio; poleas y máquinas no. */
export const pesoLibre = (c: Carga) => c === 'mancuerna' || c === 'barra' || c === 'lastre' || c === 'corporal';
export const comparable = (ex: Pick<Ejercicio, 'carga'>, s: Sesion, gym: string | null) => pesoLibre(ex.carga) || gymCompatible(s, gym);

/** Series válidas para calcular: sin calentamientos ni series < 75 % del peso máximo. */
export function limpias(series: Serie[], ex?: Pick<Ejercicio, 'carga'>): Serie[] {
  const v = series.filter((s) => !s.calentamiento && s.reps > 0);
  if ((ex && conPesoCorporal(ex.carga)) || v.length === 0) return v;
  const max = Math.max(...v.map((s) => s.kg));
  return v.filter((s) => s.kg >= 0.75 * max);
}

export const ordenarSesiones = (ss: Sesion[]) =>
  [...ss].sort((a, b) => (a.fecha === b.fecha ? a.guardado.localeCompare(b.guardado) : a.fecha.localeCompare(b.fecha)));

/** Sesiones válidas de un ejercicio (más reciente primero). */
export function sesionesDe(exId: string, sesiones: Sesion[]): Sesion[] {
  // Copias idénticas (doble toque al guardar) cuentan una vez.
  const vistas = new Set<string>();
  return ordenarSesiones(sesiones)
    .reverse()
    .filter((s) => (s.ex[exId]?.length ?? 0) > 0 && !s.sustituto?.[exId])
    .filter((s) => {
      const k = `${s.fecha}|${JSON.stringify(s.ex[exId])}`;
      if (vistas.has(k)) return false;
      vistas.add(k);
      return true;
    });
}

export function referencia(ex: Ejercicio, ctx: ContextoPlan): { s: Sesion; otroGym: boolean } | undefined {
  const lista = sesionesDe(ex.id, ctx.sesiones).filter((s) => !s.descarga && limpias(s.ex[ex.id], ex).length);
  const mismo = lista.find((s) => comparable(ex, s, ctx.gym));
  if (mismo) return { s: mismo, otroGym: false };
  if (lista[0]) return { s: lista[0], otroGym: true };
  return undefined;
}

function pesoModa(series: Serie[]): number {
  const cuenta = new Map<number, number>();
  for (const s of series) cuenta.set(s.kg, (cuenta.get(s.kg) ?? 0) + 1);
  let mejor = series[0].kg;
  for (const [k, n] of cuenta) {
    const nm = cuenta.get(mejor)!;
    if (n > nm || (n === nm && k > mejor)) mejor = k;
  }
  return mejor;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
  Primera vez de un ejercicio con `estimarDe`: 1RM de la última sesión del otro ejercicio × factor
  × cansancio de hoy por el orden. Peso del escalón por debajo, para empezar con margen.
*/
function estimarPrimeraVez(ex: Ejercicio, ctx: ContextoPlan): Plan | null {
  const e = ex.estimarDe;
  const f = e && ejercicio(e.id);
  if (!e || !f || conPesoCorporal(f.carga) || conPesoCorporal(ex.carga)) return null;
  const s = ordenarSesiones(ctx.sesiones.filter((x) => x.ex[f.id]?.length && !x.sustituto?.[f.id])).at(-1);
  const sets = s ? limpias(s.ex[f.id], f) : [];
  if (!s || !sets.length) return null;
  const rm = Math.max(...sets.map((x) => e1rm(x.kg, x.reps))) * e.factor * (ctx.fatigaHoy ?? 1);
  const objetivo = Math.min(ex.max, ex.min + 2);
  const bruto = rm / (1 + (objetivo + ex.rirMin) / 30);
  const aj = ctx.escalera.ajustar(bruto);
  const kg = aj > bruto + 0.01 ? ctx.escalera.anterior(aj) : aj;
  const mejor = sets.reduce((a, x) => (e1rm(x.kg, x.reps) > e1rm(a.kg, a.reps) ? x : a));
  return {
    series: Array.from({ length: ex.series }, (_, i) => ({ kg, reps: clamp(objetivo - i, ex.min, ex.max) })),
    decision: 'estimado',
    fuente: f.corto,
    ref: { fecha: s.fecha, gym: s.gym, series: s.ex[f.id] },
    motivo: `Primera vez: sale de tu ${f.corto} (${fkg(mejor.kg)} × ${mejor.reps}). Si la 1.ª serie te sobra o te falta, ajusta el peso y desde la próxima calcula con lo tuyo.`
  };
}

export function planificar(ex: Ejercicio, ctx: ContextoPlan): Plan {
  const carga = (k: number) => (conPesoCorporal(ex.carga) ? ctx.pesoCorporal + k : k);
  const rmDe = (s: Serie) => e1rm(carga(s.kg), s.reps);
  /** Reps equivalentes de una serie si se hubiera hecho con otro peso. */
  const equiv = (s: Serie, k: number) => (Math.abs(s.kg - k) < 0.01 ? s.reps : Math.floor(repsCon(rmDe(s), carga(k))));

  const r = referencia(ex, ctx);
  let refSeries: Serie[] | undefined;
  let refInfo: Plan['ref'];
  if (r) {
    refSeries = limpias(r.s.ex[ex.id], ex);
    refInfo = { fecha: r.s.fecha, gym: r.s.gym, series: r.s.ex[ex.id] };
  } else if (ex.refInicial) {
    // Registros que solo constan en notas (dominadas del 8 nov).
    refSeries = ex.refInicial.series;
    refInfo = { fecha: ex.refInicial.fecha, gym: null, series: refSeries, inicial: true };
  }

  if (!refSeries || !refSeries.length) {
    const est = estimarPrimeraVez(ex, ctx);
    if (est) return est;
    return {
      series: Array.from({ length: ex.series }, () => ({ kg: 0, reps: Math.round((ex.min + ex.max) / 2) })),
      decision: 'nuevo',
      motivo: `Sin registros. Elige un peso con el que hagas ${ex.min}-${ex.max} dejando ${ex.rir} en recámara; la próxima vez ya calcula la app.`
    };
  }

  const base: Omit<Plan, 'series' | 'decision' | 'motivo'> = { ref: refInfo, otroGym: r?.otroGym };
  const esc = ctx.escalera;
  const C = refSeries;

  // ── Semana de descarga ──
  if (ctx.descarga) {
    const W = pesoModa(C);
    const n = Math.ceil(ex.series / 2);
    return {
      ...base,
      decision: 'descarga',
      motivo: 'Descarga: mismo peso, la mitad de series y 2-3 reps en recámara.',
      series: Array.from({ length: n }, (_, i) => ({ kg: W, reps: Math.max(1, equiv(C[Math.min(i, C.length - 1)], W) - 2) }))
    };
  }

  // ── Press inclinado: serie pesada + series a T−2 ──
  if (ex.esquema === 'topset') return planTopset(ex, C, base, esc, equiv);

  // ── Series rectas: autorregulado ──
  return planRectas(ex, ctx, r?.otroGym ?? false, C, base, carga, equiv);
}

const PESOS = [0.55, 0.3, 0.15];

/** Hasta 3 sesiones recientes comparables (mismo gimnasio en máquinas) con series válidas. */
function muestras(ex: Ejercicio, ctx: ContextoPlan, otroGym: boolean): { s?: Sesion; sets: Serie[]; f: number }[] {
  const lista = sesionesDe(ex.id, ctx.sesiones).filter((s) => !s.descarga && limpias(s.ex[ex.id], ex).length);
  const validas = otroGym ? lista.slice(0, 1) : lista.filter((s) => comparable(ex, s, ctx.gym));
  return validas.slice(0, 3).map((s) => ({ s, sets: limpias(s.ex[ex.id], ex), f: ctx.fatiga?.(ex.id, s) ?? 1 }));
}

function planRectas(
  ex: Ejercicio,
  ctx: ContextoPlan,
  otroGym: boolean,
  refSeries: Serie[],
  base: Omit<Plan, 'series' | 'decision' | 'motivo'>,
  carga: (k: number) => number,
  equiv: (s: Serie, k: number) => number
): Plan {
  const esc = ctx.escalera;
  const n = ex.series;
  const encontradas = muestras(ex, ctx, otroGym);
  // Sin sesiones propias (dominadas apuntadas solo en notas): la referencia inicial.
  const todas = encontradas.length ? encontradas : [{ s: undefined, sets: refSeries, f: 1 }];
  const ultima = todas[0];
  const C = ultima.sets;
  const Wlast = pesoModa(C);
  // Solo sesiones con un peso parecido (±15 %): con saltos grandes Epley falla y suele haber otra máquina o agarre.
  const ms = todas.filter((m, i) => i === 0 || Math.abs(pesoModa(m.sets) - Wlast) <= 0.15 * Math.max(1, Wlast));

  // Fuerza "en fresco" de cada sesión (mejor de las dos primeras series) y caída serie a serie.
  let suma = 0;
  let pesoT = 0;
  const caidas: { k: number; r: number; w: number }[] = [];
  const rms: number[] = [];
  const caidaUltima: number[] = [];
  ms.forEach((m, i) => {
    const e = m.sets.map((x) => e1rm(carga(x.kg), x.reps));
    const rm = Math.max(e[0], e[1] ?? 0);
    const w = PESOS[i];
    rms.push(rm / m.f);
    suma += (w * rm) / m.f;
    pesoT += w;
    let previa = 1;
    e.forEach((v, k) => {
      let r = Math.max(0.7, Math.min(1.05, v / rm));
      // Una serie que llegó al máximo del rango pudo dar más: su caída es como mucho un 3 % sobre la anterior.
      if (m.sets[k].reps >= ex.max) r = Math.max(r, previa * 0.97);
      previa = r;
      caidas.push({ k, r, w });
      if (i === 0) caidaUltima.push(r);
    });
  });
  // Si la última fue la mejor, manda la última (vas a más). Si fue peor, la media: un mal día no hunde el plan.
  // Si a mitad de sesión bajaste el peso (pesaba), la media sin premiar la última.
  const bajoEnSesion = C.some((x, k) => k > 0 && x.kg < C[0].kg - 0.01);
  const rmFresco = bajoEnSesion ? suma / pesoT : Math.max(rms[0], suma / pesoT);
  const caida: number[] = [];
  for (let k = 0; k < n; k++) {
    const xs = caidas.filter((c) => c.k === k);
    let d = xs.length ? xs.reduce((t, c) => t + c.r * c.w, 0) / xs.reduce((t, c) => t + c.w, 0) : (caida[k - 1] ?? 1) * 0.97;
    // Igual que con la fuerza: si la última vez aguantaste mejor de serie a serie, manda la última.
    if (k < caidaUltima.length) d = Math.max(d, caidaUltima[k]);
    if (k > 0) d = Math.min(d, caida[k - 1]);
    caida.push(Math.min(1, d));
  }
  // Orden: diferencias de menos del 4 % no se tocan (ruido). Más cansado: se descuenta entero; más fresco: la mitad (prudencia).
  const fRef = ultima.f;
  const fCalc = ctx.fatigaHoy ?? fRef;
  const mismoOrden = Math.abs(fCalc / fRef - 1) < 0.04;
  const fHoy = mismoOrden ? fRef : fCalc < fRef ? fCalc : fRef + (fCalc - fRef) / 2;
  const cambioOrden = Math.round((fHoy / fRef - 1) * 100);
  const rmHoy = rmFresco * fHoy;
  const pred = (W: number) => caida.map((d) => Math.max(0, Math.min(30, Math.floor(repsCon(rmHoy * d, carga(W)) + 1e-6))));
  // Quedarse corto castiga más cuanto más corto (1 rep: 1,5; 2: 4,2; 3: 7,8); pasarse, 1 por rep.
  // La última serie, mejor con 1 rep de margen sobre el mínimo.
  const castigo = (p: number[]) =>
    p.reduce((t, r) => t + 1.5 * Math.max(0, ex.min - r) ** 1.5 + Math.max(0, r - ex.max), 0) +
    0.25 * Math.max(0, ex.min + 1 - p[p.length - 1]);

  /** Aguanta: ninguna serie a más de 1 rep del mínimo (quedarse a 1 no cambia el estímulo). */
  const aguanta = (p: number[]) => p.every((r) => r >= ex.min - 1);
  // Abajo: un escalón (o hasta el peso más bajo que usaste la última vez); más solo si con ese tampoco aguantas.
  let suelo = Math.min(esc.anterior(Wlast), ...C.map((x) => x.kg));
  for (let i = 0; i < 3 && !aguanta(pred(suelo)); i++) suelo = esc.anterior(suelo);
  const cand = [...new Set([...esc.alrededor(Wlast, 4), Wlast])].filter((w) => w <= Wlast + 0.01 && w >= suelo - 0.01 && w >= 0);
  // Hacia abajo, de más pesado a más ligero: solo se baja si el castigo mejora de verdad (más de 0,3).
  let mejor = Wlast;
  let mejorC = Infinity;
  for (const w of cand.sort((a, b) => b - a)) {
    const c = castigo(pred(w));
    if (c < mejorC - 0.3) [mejor, mejorC] = [w, c];
  }
  const pLast = pred(Wlast);
  const sig = esc.siguiente(Wlast);
  const pSig = pred(sig);
  const salto = sig > Wlast * 1.1;
  // Histéresis: si con el peso de siempre aguantas, no se baja por una rep.
  if (mejor < Wlast && aguanta(pLast) && !bajoEnSesion) mejor = Wlast;
  // Hacia arriba, un escalón y solo si con él aguantas todas las series (con salto grande, todas en el rango) y:
  // o has completado el rango (todas a 1 del máximo; con salto grande, a máximo+2),
  // o con tu peso ya te pasas del rango y con el siguiente encajas mejor.
  const sigEntra = salto ? pSig.every((r) => r >= ex.min) : aguanta(pSig);
  const completo = salto
    ? pLast[0] >= ex.max + 3 && pLast.every((r) => r >= ex.max + 2)
    : pLast[0] >= ex.max && pLast.every((r) => r >= ex.max - 1);
  const teSobra = sigEntra && castigo(pSig) < castigo(pLast) - 0.3;
  if (mejor === Wlast && sig > Wlast && (completo || teSobra)) mejor = sig;

  let p = pred(mejor);
  const decision: Decision = mejor > Wlast + 0.01 ? 'subir' : mejor < Wlast - 0.01 ? 'bajar' : 'mantener';
  // Mismo peso: una rep más por serie (si no ha cambiado el orden). Si el siguiente escalón es un salto que aún no puedes, hasta máximo+3.
  const saltoGrande = decision === 'mantener' && salto && !sigEntra && pLast.some((r) => r >= ex.max - 1);
  const techo = saltoGrande ? ex.max + 3 : ex.max;
  const extra = decision === 'mantener' && mismoOrden ? 1 : 0;
  const reps = p.map((r) => Math.max(1, Math.min(decision === 'mantener' ? techo : ex.max, r + extra)));
  // Mismo peso y mismo orden: al menos lo de la última vez.
  if (decision === 'mantener' && extra) C.forEach((x, k) => k < reps.length && x.kg === Wlast && (reps[k] = Math.max(reps[k], Math.min(techo, equiv(x, Wlast)))));
  // Con el mismo peso, como mucho 2 reps más que la última vez; y una serie nunca pide más que la anterior.
  C.forEach((x, k) => k < reps.length && Math.abs(x.kg - mejor) < 0.01 && (reps[k] = Math.min(reps[k], x.reps + 2)));
  for (let k = 1; k < reps.length; k++) reps[k] = Math.min(reps[k], reps[k - 1]);
  p = reps;

  const ord = Math.abs(cambioOrden) >= 3 ? ` Hoy llegas ${cambioOrden > 0 ? 'más fresco' : 'más cansado'} que la última vez (orden de la rutina): ${cambioOrden > 0 ? '+' : ''}${cambioOrden} %.` : '';
  const bajoRango = p.some((r) => r < ex.min);
  let motivo: string;
  if (decision === 'subir') motivo = `Con ${fkg(Wlast)} kg ya te sobraban reps en todas las series. Sube a ${fkg(mejor)} kg: ${p.join('/')} reps.`;
  else if (decision === 'bajar') {
    const peor = C.reduce((m, x) => Math.min(m, x.reps), 99);
    const menor = Math.min(...C.map((x) => x.kg));
    motivo = bajoEnSesion
      ? `La última vez empezaste con ${fkg(Wlast)} kg y tuviste que bajar a ${fkg(menor)}.`
      : `Con ${fkg(Wlast)} kg las series se te caían (hasta ${peor} reps).`;
    motivo += ` Baja a ${fkg(mejor)} kg: ${p.every((r) => r >= ex.min) ? `todas entran en ${ex.min}-${ex.max}` : 'más reps buenas'} y más estímulo.`;
  } else if (techo > ex.max && p.some((r) => r >= ex.max)) motivo = `${fkg(sig)} kg aún es mucho salto. Sigue con ${fkg(Wlast)} y sube reps hasta ${techo}.`;
  else motivo = bajoRango ? 'Mismo peso. Alguna serie se queda corta: descansa el tiempo completo.' : 'Mismo peso: busca una rep más en cada serie.';
  motivo += ord;
  if (new Set(C.map((x) => x.kg)).size > 1 && decision === 'mantener') motivo += ` Hoy todas con ${fkg(mejor)} kg.`;
  return {
    ...base,
    decision,
    motivo,
    bajoRango,
    estimacion: { rm: Math.round(rmHoy * 10) / 10, sesiones: ms.length },
    series: p.map((reps) => ({ kg: mejor, reps }))
  };
}

function planTopset(
  ex: Ejercicio,
  C: Serie[],
  base: Omit<Plan, 'series' | 'decision' | 'motivo'>,
  esc: Escalera,
  equiv: (s: Serie, k: number) => number
): Plan {
  const T = Math.max(...C.map((s) => s.kg));
  const s1 = C.find((s) => s.kg === T)!;
  const r1 = s1.reps;
  let Tn = T;
  let t1 = Math.min(ex.max, r1 + 1);
  let decision: Decision = 'mantener';
  let motivo = `Serie pesada: ${fkg(T)} kg. Busca ${t1} limpias en la 1.ª.`;
  if (r1 >= ex.max) {
    Tn = esc.siguiente(T);
    t1 = clamp(Math.floor(repsCon(e1rm(T, r1), Tn)), ex.min, ex.min + 2);
    decision = 'subir';
    motivo = `${r1} limpias con ${fkg(T)}: la serie pesada sube a ${fkg(Tn)} kg.`;
  } else if (r1 <= ex.min - 3) {
    Tn = esc.anterior(T);
    t1 = clamp(Math.floor(repsCon(e1rm(T, r1), Tn)), ex.min, ex.min + 2);
    decision = 'bajar';
    motivo = `La serie pesada se quedó en ${r1}. Baja a ${fkg(Tn)} kg.`;
  }
  const B = esc.anterior(Tn);
  const objetivo = (i: number, k: number) => {
    const ref = C[i];
    if (!ref) return Math.max(ex.min, t1 - i);
    return clamp(equiv(ref, k) + (Math.abs(ref.kg - k) < 0.01 ? 1 : 0), 1, ex.max);
  };
  const series: SeriePlan[] = [{ kg: Tn, reps: t1 }];
  for (let i = 1; i < ex.series; i++) {
    if (i === 1) {
      series.push({ kg: Tn, reps: objetivo(1, Tn), alt: { kg: B, reps: objetivo(1, B), si: 'si la 1.ª no llega a 8' } });
    } else series.push({ kg: B, reps: objetivo(i, B) });
  }
  const calentamiento = [
    { kg: esc.ajustar(Tn * 0.5), reps: 10 },
    { kg: esc.ajustar(Tn * 0.7), reps: 4 },
    { kg: esc.ajustar(Tn * 0.85), reps: 2 }
  ];
  return { ...base, decision, motivo, series, calentamiento };
}

/** Ajuste en vivo del press inclinado: la 2.ª serie va con T si la 1.ª hizo 8 o más. */
export function resolverAlt(p: SeriePlan, reps1?: number): { kg: number; reps: number } {
  if (!p.alt || reps1 == null) return { kg: p.kg, reps: p.reps };
  return reps1 >= 8 ? { kg: p.kg, reps: p.reps } : { kg: p.alt.kg, reps: p.alt.reps };
}

/** Calentamiento genérico para el primer ejercicio pesado del día. */
export function calentamientoGenerico(kgTrabajo: number, esc: Escalera) {
  if (kgTrabajo <= 0) return [];
  const a = esc.ajustar(kgTrabajo * 0.5);
  const b = esc.ajustar(kgTrabajo * 0.75);
  return a === b ? [{ kg: a, reps: 8 }] : [{ kg: a, reps: 10 }, { kg: b, reps: 4 }];
}

/** Mejor 1RM estimado de una sesión para un ejercicio. */
export function rendimiento(series: Serie[] | undefined, ex: Ejercicio, pesoCorporal = 72): number {
  if (!series?.length) return 0;
  const c = limpias(series, ex);
  if (!c.length) return 0;
  return Math.max(...c.map((s) => e1rm(conPesoCorporal(ex.carga) ? pesoCorporal + s.kg : s.kg, s.reps)));
}
