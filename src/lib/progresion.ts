import { ejercicio, type Carga, type Ejercicio } from '../data/rutina';
import { conPesoCorporal, Escalera } from './cargas';
import { diasEntre, kg as fkg, pesoTxt } from './formato';
import type { Marca, Serie, Sesion, Unidad } from './tipos';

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
  6. Salto grande (más del 10 %): antes subes reps hasta que el siguiente peso entra en el rango (tope, 20).
  7. Máquinas sin kg: el número es el agujero del pasador. Solo se compara con el mismo gimnasio.
  8. Un día marcado (sin ayuda, sin fuerzas, molestia) no baja el peso: solo cuenta si aun así mejoraste.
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
  /** Cómo se apunta hoy esta máquina (por defecto, kg). */
  unidad?: Unidad;
  /** Hoy no hay compañero para subir las mancuernas. */
  sinAyuda?: boolean;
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
  unidad?: Unidad;
}

export const unidadDe = (s: Sesion, exId: string): Unidad => s.unidades?.[exId] ?? 'kg';
const PENALIZA: Marca[] = ['sin-ayuda', 'cansado', 'molestia'];
/** Ese día pasó algo en este ejercicio que explica un rendimiento peor. */
export const marcada = (s: Sesion, exId: string) => !!s.marcas?.[exId]?.some((m) => PENALIZA.includes(m));

export const gymCompatible = (s: Sesion, gym: string | null) => !gym || s.gym == null || s.gym === gym;
/** Mancuernas, barras y tu peso pesan lo mismo en cualquier gimnasio; poleas y máquinas no. */
export const pesoLibre = (c: Carga) => c === 'mancuerna' || c === 'barra' || c === 'lastre' || c === 'corporal';
export const comparable = (ex: Pick<Ejercicio, 'carga'>, s: Sesion, gym: string | null) => pesoLibre(ex.carga) || gymCompatible(s, gym);

/** Mismo ejercicio con otra forma de apuntar (disco por lado, barra incluida…): los pesos no casan. */
const escalaRara = (a: number, b: number) => a > 0 && b > 0 && Math.max(a, b) / Math.min(a, b) > 1.45;

/** ¿Se pueden comparar los pesos de un ejercicio entre dos sesiones? */
export function seComparan(ex: Ejercicio, a: Sesion, b: Sesion): boolean {
  if (unidadDe(a, ex.id) !== unidadDe(b, ex.id)) return false;
  if (unidadDe(a, ex.id) === 'num') return a.gym === b.gym;
  if (!comparable(ex, b, a.gym)) return false;
  if (a.gym === b.gym || conPesoCorporal(ex.carga)) return true;
  const [x, y] = [limpias(a.ex[ex.id] ?? [], ex), limpias(b.ex[ex.id] ?? [], ex)];
  return !x.length || !y.length || !escalaRara(pesoModa(x), pesoModa(y));
}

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

/** Sesiones que valen para calcular hoy (más reciente primero): sin descargas, escalas raras ni días marcados que fueron a peor. */
function utiles(ex: Ejercicio, ctx: ContextoPlan): Sesion[] {
  let l = sesionesDe(ex.id, ctx.sesiones).filter((s) => !s.descarga && limpias(s.ex[ex.id], ex).length);
  const propia = ctx.gym ? l.find((s) => s.gym === ctx.gym) : undefined;
  if (propia) l = l.filter((s) => !pesoLibre(ex.carga) || seComparan(ex, propia, s));
  const rinde = (s: Sesion) => rendimiento(s.ex[ex.id], ex, ctx.pesoCorporal);
  const buenas = l.filter((s, i) => {
    if (!marcada(s, ex.id)) return true;
    const previa = l.slice(i + 1).find((x) => !marcada(x, ex.id) && seComparan(ex, s, x));
    return !!previa && rinde(s) > rinde(previa);
  });
  return buenas.length ? buenas : l;
}

export function referencia(ex: Ejercicio, ctx: ContextoPlan): { s: Sesion; otroGym: boolean } | undefined {
  const lista = utiles(ex, ctx);
  const i = lista.findIndex((s) => comparable(ex, s, ctx.gym));
  // Una sesión sin gimnasio apuntado solo vale si no hay otra más reciente de un gimnasio conocido.
  const mismo = i >= 0 && (i === 0 || pesoLibre(ex.carga) || lista[i].gym != null) ? lista[i] : undefined;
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
  const s = ordenarSesiones(ctx.sesiones.filter((x) => x.ex[f.id]?.length && !x.sustituto?.[f.id] && unidadDe(x, f.id) === 'kg')).at(-1);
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

export function planificar(ex: Ejercicio, ctx0: ContextoPlan): Plan {
  // Agujeros y kg no se mezclan; los agujeros, solo del mismo gimnasio.
  const unidad = ctx0.unidad ?? 'kg';
  const ctx: ContextoPlan = {
    ...ctx0,
    sesiones: ctx0.sesiones.filter((s) => !s.ex[ex.id]?.length || (unidadDe(s, ex.id) === unidad && (unidad === 'kg' || s.gym === ctx0.gym)))
  };
  const normal = planNormal(ex, ctx);
  const p = ctx.sinAyuda && ex.ayuda && !ctx.descarga && normal.decision !== 'nuevo' ? planSinAyuda(ex, ctx, normal) : normal;
  return unidad === 'num' ? { ...p, unidad } : p;
}

function planNormal(ex: Ejercicio, ctx: ContextoPlan): Plan {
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
  } else if (ex.refInicial && ctx.unidad !== 'num') {
    // Registros que solo constan en notas (dominadas del 8 nov).
    refSeries = ex.refInicial.series;
    refInfo = { fecha: ex.refInicial.fecha, gym: null, series: refSeries, inicial: true };
  }

  if (!refSeries || !refSeries.length) {
    const est = ctx.unidad === 'num' ? null : estimarPrimeraVez(ex, ctx);
    if (est) return est;
    if (ctx.unidad === 'num') {
      return {
        series: Array.from({ length: ex.series }, () => ({ kg: 0, reps: Math.round((ex.min + ex.max) / 2) })),
        decision: 'nuevo',
        motivo: `Primera vez por agujeros en esta máquina. Cuenta desde arriba y elige uno con el que hagas ${ex.min}-${ex.max} dejando ${ex.rir} en recámara; la próxima vez ya calcula la app.`
      };
    }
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
  if (ex.esquema === 'topset' && ctx.unidad !== 'num') return planTopset(ex, C, base, esc, equiv, deFuera(refInfo?.gym, ctx.gym));

  // ── Series rectas: autorregulado ──
  return planRectas(ex, ctx, r?.otroGym ?? false, C, base, carga, equiv);
}

/** El registro es de otro gimnasio (los dos conocidos). */
const deFuera = (g: string | null | undefined, hoy: string | null) => !!g && !!hoy && g !== hoy;

const PESOS = [0.55, 0.3, 0.15];

/** Hasta 3 sesiones recientes comparables (mismo gimnasio en máquinas) con series válidas. */
function muestras(ex: Ejercicio, ctx: ContextoPlan, otroGym: boolean): { s?: Sesion; sets: Serie[]; f: number }[] {
  const lista = utiles(ex, ctx);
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
  const P = (k: number) => pesoTxt(k, ctx.unidad);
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
    // Si fuiste subiendo de peso, la buena es la mejor de todas y las anteriores eran de acercamiento.
    const tope = e.indexOf(Math.max(...e));
    const rampa = tope > 0 && m.sets[tope].kg > m.sets[0].kg + 0.01;
    const rm = rampa ? e[tope] : Math.max(e[0], e[1] ?? 0);
    const w = PESOS[i];
    rms.push(rm / m.f);
    suma += (w * rm) / m.f;
    pesoT += w;
    let previa = 1;
    e.forEach((v, k) => {
      let r = rampa && k < tope ? 1 : Math.max(0.7, Math.min(1.05, v / rm));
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
  // Cambio de gimnasio: si ese peso no existe aquí, el escalón de aquí en el que mejor caen las series.
  if (deFuera(ultima.s?.gym, ctx.gym) && !esc.tiene(Wlast) && !conPesoCorporal(ex.carga)) {
    for (const w of esc.alrededor(Wlast, 2).filter((x) => esc.tiene(x) && x > 0).sort((a, b) => b - a)) {
      const c = castigo(pred(w));
      if (c < mejorC - 0.3) [mejor, mejorC] = [w, c];
    }
    const reps = pred(mejor).map((r) => clamp(r, 1, ex.max));
    for (let k = 1; k < reps.length; k++) reps[k] = Math.min(reps[k], reps[k - 1]);
    return {
      ...base,
      decision: mejor > Wlast ? 'subir' : 'bajar',
      motivo: `Aquí no hay ${P(Wlast)}, el peso de tu última vez. Lo más parecido para quedarte en ${ex.min}-${ex.max} es ${P(mejor)}.`,
      bajoRango: reps.some((r) => r < ex.min),
      estimacion: { rm: Math.round(rmHoy * 10) / 10, sesiones: ms.length },
      series: reps.map((reps) => ({ kg: mejor, reps }))
    };
  }
  for (const w of cand.sort((a, b) => b - a)) {
    const c = castigo(pred(w));
    if (c < mejorC - 0.3) [mejor, mejorC] = [w, c];
  }
  const pLast = pred(Wlast);
  const sig = esc.siguiente(Wlast);
  const pSig = pred(sig);
  const salto = sig > Wlast * 1.1;
  // Con salto grande: reps con las que el siguiente peso ya entra en el mínimo (entre máximo+1 y 20).
  // Con mancuernas de hasta 6 kg el salto en % engaña (4 → 5 es 1 kg): basta con máximo+3.
  const techoSalto = conPesoCorporal(ex.carga) || (ex.carga === 'mancuerna' && Wlast <= 6) ? ex.max + 3 : clamp(Math.ceil(repsCon(e1rm(carga(sig), ex.min), carga(Wlast)) - 0.05), ex.max + 1, Math.max(20, ex.max + 3));
  // Histéresis: si con el peso de siempre aguantas, no se baja por una rep.
  if (mejor < Wlast && aguanta(pLast) && !bajoEnSesion) mejor = Wlast;
  // Hacia arriba, un escalón y solo si con él aguantas todas las series (con salto grande, todas en el rango) y:
  // o has completado el rango (todas a 1 del máximo; con salto grande, a 1 de su techo),
  // o con tu peso ya te pasas del rango y con el siguiente encajas mejor.
  const sigEntra = salto ? pSig.every((r) => r >= ex.min) : aguanta(pSig);
  const completo = salto
    ? pLast[0] >= techoSalto && pLast.every((r) => r >= techoSalto - 2)
    : pLast[0] >= ex.max && pLast.every((r) => r >= ex.max - 1);
  const teSobra = sigEntra && castigo(pSig) < castigo(pLast) - 0.3;
  if (mejor === Wlast && sig > Wlast && (completo || teSobra)) mejor = sig;

  let p = pred(mejor);
  const decision: Decision = mejor > Wlast + 0.01 ? 'subir' : mejor < Wlast - 0.01 ? 'bajar' : 'mantener';
  // Mismo peso: una rep más por serie (si no ha cambiado el orden). Si el siguiente escalón es un salto que aún no puedes, hasta su techo.
  const saltoGrande = decision === 'mantener' && salto && !sigEntra && pLast.some((r) => r >= ex.max - 1);
  const techo = saltoGrande ? techoSalto : ex.max;
  // Semanas sin tocar esta máquina (vacaciones, otro gimnasio): se retoma con lo que hiciste, sin pedir más.
  const masReciente = ordenarSesiones(ctx.sesiones).at(-1)?.fecha;
  const parada = ultima.s && masReciente ? diasEntre(ultima.s.fecha, masReciente) : 0;
  const vuelta = parada >= 15 && ctx.sesiones.some((s) => s.fecha > ultima.s!.fecha && s.gym !== ultima.s!.gym);
  const extra = decision === 'mantener' && mismoOrden && !vuelta ? 1 : 0;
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
  if (decision === 'subir') motivo = `Con ${P(Wlast)} ya te sobraban reps en todas las series. Sube a ${P(mejor)}: ${p.join('/')} reps.`;
  else if (decision === 'bajar') {
    const peor = C.reduce((m, x) => Math.min(m, x.reps), 99);
    const menor = Math.min(...C.map((x) => x.kg));
    motivo = bajoEnSesion
      ? `La última vez empezaste con ${P(Wlast)} y tuviste que bajar a ${fkg(menor)}.`
      : `Con ${P(Wlast)} las series se te caían (hasta ${peor} reps).`;
    motivo += ` Baja a ${P(mejor)}: ${p.every((r) => r >= ex.min) ? `todas entran en ${ex.min}-${ex.max}` : 'más reps buenas'} y más estímulo.`;
  } else if (techo > ex.max && p.some((r) => r >= ex.max)) motivo = `${ctx.unidad === 'num' ? `Del agujero ${fkg(Wlast)} al ${fkg(sig)}` : `De ${fkg(Wlast)} a ${P(sig)}`} hay un ${Math.round((sig / Wlast - 1) * 100)} %: aún es mucho. Sigue con ${P(Wlast)} y sube reps hasta ${techo}; entonces ${fkg(sig)} ya te entra.`;
  else if (vuelta) motivo = `${Math.round(parada / 7)} semanas sin usar esta máquina. Retoma con lo de la última vez aquí; si la 1.ª serie te sobra, la app te propone subir en la 2.ª.`;
  else motivo = bajoRango ? 'Mismo peso. Alguna serie se queda corta: descansa el tiempo completo.' : 'Mismo peso: busca una rep más en cada serie.';
  motivo += ord;
  if (new Set(C.map((x) => x.kg)).size > 1 && decision === 'mantener') motivo += ` Hoy todas con ${P(mejor)}.`;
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
  equiv: (s: Serie, k: number) => number,
  fuera: boolean
): Plan {
  const T = Math.max(...C.map((s) => s.kg));
  const s1 = C.find((s) => s.kg === T)!;
  const r1 = s1.reps;
  let Tn = T;
  let t1 = Math.min(ex.max, r1 + 1);
  let decision: Decision = 'mantener';
  let motivo = `Serie pesada: ${fkg(T)} kg. Busca ${t1} limpias en la 1.ª.`;
  if (fuera && !esc.tiene(T)) {
    // Otro gimnasio con otras mancuernas (28 ↔ 27,5): la más cercana, y la siguiente si con esa ya completas.
    const reps = (k: number) => Math.floor(repsCon(e1rm(T, r1), k) + 1e-6);
    Tn = esc.ajustar(T);
    if (reps(Tn) >= ex.max && reps(esc.siguiente(Tn)) >= ex.min) Tn = esc.siguiente(Tn);
    t1 = clamp(reps(Tn), ex.min, ex.max);
    decision = Tn > T ? 'subir' : 'bajar';
    motivo = `Aquí no hay mancuernas de ${fkg(T)}. Serie pesada con ${fkg(Tn)} kg: busca ${t1} limpias.`;
  } else if (r1 >= ex.max) {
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
  const objetivo = (i: number, k: number) => {
    const ref = C[i];
    if (!ref) return Math.max(ex.min, t1 - i);
    return clamp(equiv(ref, k) + (Math.abs(ref.kg - k) < 0.01 ? 1 : 0), 1, ex.max);
  };
  // Series ligeras: un escalón menos, o los que hagan falta para que entren en el rango (aquí hay saltos de 2,5).
  const enRango = (i: number, k: number) => objetivo(i, k) >= ex.min;
  let B2 = esc.anterior(Tn);
  for (let j = 0; j < 2 && !enRango(1, B2); j++) B2 = esc.anterior(B2);
  let B = B2;
  const resto = Array.from({ length: Math.max(0, ex.series - 2) }, (_, i) => i + 2);
  for (let j = 0; j < 2 && resto.some((i) => !enRango(i, B)); j++) B = esc.anterior(B);
  const series: SeriePlan[] = [{ kg: Tn, reps: t1 }];
  for (let i = 1; i < ex.series; i++) {
    if (i === 1 && t1 < 8 && !enRango(1, Tn)) {
      // Peso nuevo que aún no da para dos series pesadas.
      series.push({ kg: B2, reps: objetivo(1, B2) });
    } else if (i === 1) {
      series.push({ kg: Tn, reps: objetivo(1, Tn), alt: { kg: B2, reps: objetivo(1, B2), si: 'si la 1.ª no llega a 8' } });
    } else series.push({ kg: B, reps: objetivo(i, B) });
  }
  const calentamiento = [
    { kg: esc.ajustar(Tn * 0.5), reps: 10 },
    { kg: esc.ajustar(Tn * 0.7), reps: 4 },
    { kg: esc.ajustar(Tn * 0.85), reps: 2 }
  ];
  return { ...base, decision, motivo, series, calentamiento };
}

const DIAS_SIN_AYUDA = 70;
/**
  Sin compañero: un escalón menos, el mismo en todas las series, y más reps (hasta máximo+2).
  Cerca del fallo estimula igual y lo colocas tú. Aprende de tus otros días sin ayuda.
*/
function planSinAyuda(ex: Ejercicio, ctx: ContextoPlan, normal: Plan): Plan {
  const esc = ctx.escalera;
  const tope = ex.max + 2;
  const hoy = ordenarSesiones(ctx.sesiones).at(-1)?.fecha ?? '';
  const prev = sesionesDe(ex.id, ctx.sesiones).find(
    (s) => s.marcas?.[ex.id]?.includes('sin-ayuda') && !s.descarga && limpias(s.ex[ex.id], ex).length && diasEntre(s.fecha, hoy) <= DIAS_SIN_AYUDA
  );
  let W: number;
  let reps: number[];
  let ref = normal.ref;
  if (prev) {
    const C = limpias(prev.ex[ex.id], ex);
    const W0 = pesoModa(C);
    const r = C.map((s) => Math.min(tope, Math.floor(repsCon(e1rm(s.kg, s.reps), W0) + 1e-6)));
    const lleno = r.length >= ex.series && r[0] >= tope && r.every((x) => x >= ex.max);
    W = lleno ? esc.siguiente(W0) : esc.ajustar(W0);
    const igual = Math.abs(W - W0) < 0.01;
    reps = Array.from({ length: ex.series }, (_, i) => {
      const s = C[Math.min(i, C.length - 1)];
      const base = igual ? r[Math.min(i, r.length - 1)] + 1 : Math.floor(repsCon(e1rm(s.kg, s.reps), W) + 1e-6);
      return clamp(base - Math.max(0, i - C.length + 1), ex.min, tope);
    });
    ref = { fecha: prev.fecha, gym: prev.gym, series: prev.ex[ex.id] };
  } else {
    const T = Math.max(...normal.series.map((s) => s.kg));
    const s1 = normal.series.find((s) => s.kg === T)!;
    W = esc.anterior(T);
    reps = Array.from({ length: ex.series }, (_, i) => clamp(Math.floor(repsCon(e1rm(T, s1.reps) * 0.965 ** i, W) + 1e-6), ex.min, tope));
  }
  for (let k = 1; k < reps.length; k++) reps[k] = Math.min(reps[k], reps[k - 1]);
  return {
    ...normal,
    ref,
    decision: 'mantener',
    motivo: `Sin ayuda: ${fkg(W)} kg en todas, que lo colocas tú, y más reps. Cerca del fallo crece igual. Hoy no te baja el peso del próximo día con ayuda.`,
    series: reps.map((r) => ({ kg: W, reps: r })),
    calentamiento: normal.calentamiento && [
      { kg: esc.ajustar(W * 0.5), reps: 10 },
      { kg: esc.ajustar(W * 0.75), reps: 4 }
    ]
  };
}

/** Propuesta para las series que quedan según lo que acaba de salir. */
export interface AjusteVivo { kg: number; reps: number; sube: boolean; motivo: string }

/**
  Autorregulación dentro de la sesión: con la última serie hecha se estima la siguiente.
  Si se queda corta del mínimo, propone bajar; si te pasas 2 o más del máximo, subir.
*/
export function ajusteVivo(ex: Ejercicio, hechas: Serie[], kgSiguiente: number, esc: Escalera, pc: number, unidad: Unidad = 'kg', quedan = 1): AjusteVivo | null {
  const s = hechas.at(-1);
  if (!s || s.kg <= 0 || conPesoCorporal(ex.carga)) return null;
  const carga = (k: number) => (conPesoCorporal(ex.carga) ? pc + k : k);
  // Caída normal de una serie a otra: 3,5 %.
  const rm = e1rm(carga(s.kg), s.reps) * 0.965;
  const pred = (k: number) => Math.floor(repsCon(rm, carga(k)) + 1e-6);
  const p = pred(kgSiguiente);
  if (p < ex.min) {
    let k = kgSiguiente;
    // Que aguante hasta la última que queda (a 1 del mínimo como mucho), no solo la siguiente.
    const ultima = (x: number) => Math.floor(repsCon(rm * 0.965 ** Math.max(0, quedan - 1), carga(x)) + 1e-6);
    for (let i = 0; i < 4 && (pred(k) < ex.min || ultima(k) < ex.min - 1); i++) k = esc.anterior(k);
    if (k >= kgSiguiente) return null;
    const reps = clamp(pred(k), ex.min, ex.max);
    return { kg: k, reps, sube: false, motivo: `Con ${pesoTxt(kgSiguiente, unidad)} te saldrían unas ${Math.max(1, p)}. Baja a ${pesoTxt(k, unidad)} y haz ${reps}.` };
  }
  const sig = esc.siguiente(kgSiguiente);
  if (Math.abs(s.kg - kgSiguiente) < 0.01 && s.reps >= ex.max + 2 && pred(sig) >= ex.min) {
    const reps = clamp(pred(sig), ex.min, ex.max);
    return { kg: sig, reps, sube: true, motivo: `Te han salido ${s.reps}: vas sobrado. Las que quedan, con ${pesoTxt(sig, unidad)} × ${reps}.` };
  }
  return null;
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
