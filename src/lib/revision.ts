/*
  Revisión del entrenador al terminar cada día.
  - Al guardar una sesión (versión de Claude), Claude la revisa: notas, molestias, sensaciones y el plan
    que la app ha calculado para la próxima vez. Escribe 2-4 frases y, solo si hace falta, ajustes de peso.
  - Cada noche, una tarea programada repite la revisión si la del móvil no llegó a hacerse.
  - Un ajuste vale para la próxima vez que hagas ese ejercicio; después manda otra vez el motor.
*/
import { PERFIL, ejercicio, type Ejercicio } from '../data/rutina';
import { conPesoCorporal } from './cargas';
import { fechaLarga, kg as fkg, pesoTxt } from './formato';
import type { PlanHoy } from './plan';
import { e1rm, limpias, pesoLibre, repsCon, sesionesDe, unidadDe, type Plan } from './progresion';
import type { AjustePeso, Marca, Revision, Serie, Sesion, Unidad } from './tipos';

/** Ajuste que aún vale: el ejercicio no se ha vuelto a guardar desde que se escribió la revisión. */
export function ajusteVigente(exId: string, r: Revision | null, sesiones: Sesion[], hoy?: { gym: string | null; unidad: Unidad }): AjustePeso | undefined {
  const a = r?.ajustes?.[exId];
  if (!a || !(a.kg >= 0)) return undefined;
  if (hoy) {
    // Kg y agujeros no se mezclan, y en máquinas el ajuste es del gimnasio donde se puso.
    if ((a.unidad ?? 'kg') !== hoy.unidad) return undefined;
    const ex = ejercicio(exId);
    if (a.gym && a.gym !== hoy.gym && (hoy.unidad === 'num' || (ex && !pesoLibre(ex.carga)))) return undefined;
  }
  const ultima = sesionesDe(exId, sesiones)[0];
  if (ultima && ultima.guardado > r!.creada) return undefined;
  return a;
}

/** Plan con el peso de la revisión. Las reps salen del propio plan (Epley) si la revisión no las da. */
export function aplicarAjuste(plan: Plan, ex: Ejercicio, a: AjustePeso, pesoCorporal: number): Plan {
  if (plan.decision === 'descarga' || !plan.series.length) return plan;
  const carga = (k: number) => (conPesoCorporal(ex.carga) ? pesoCorporal + k : k);
  const delta = a.kg - plan.series[0].kg;
  if (Math.abs(delta) < 0.01 && !a.reps?.length) return { ...plan, ajustado: a.motivo };
  const series = plan.series.map((s, i) => {
    // Serie pesada + ligeras (press inclinado): el ajuste es de la pesada; las ligeras solo cambian si quedan por encima.
    if (ex.esquema === 'topset' && i > 0) {
      const kg = Math.min(s.kg, a.kg);
      return kg === s.kg ? s : { kg, reps: Math.max(ex.min, Math.min(ex.max, Math.floor(repsCon(e1rm(s.kg, s.reps), kg) + 1e-6))), alt: s.alt && s.alt.kg < kg ? s.alt : undefined };
    }
    const kg = Math.max(0, Math.round((s.kg + delta) * 100) / 100);
    const reps = a.reps?.length
      ? a.reps[Math.min(i, a.reps.length - 1)]
      : plan.decision === 'nuevo'
        ? s.reps
        : Math.max(1, Math.min(ex.max + 3, Math.floor(repsCon(e1rm(carga(s.kg), s.reps), carga(kg)) + 1e-6)));
    return { kg, reps, alt: s.alt ? { ...s.alt, kg: Math.max(0, s.alt.kg + delta) } : undefined };
  });
  return {
    ...plan,
    series,
    decision: delta > 0.01 ? 'subir' : delta < -0.01 ? 'bajar' : plan.decision === 'nuevo' ? 'estimado' : plan.decision,
    motivo: `Revisión: ${a.motivo}`,
    ajustado: a.motivo
  };
}

export const NOMBRE_MARCA: Record<Marca, string> = {
  'sin-ayuda': 'Sin ayuda',
  cansado: 'Sin fuerzas',
  molestia: 'Molestia',
  ocupada: 'Máquina ocupada'
};

const txt = (l: Serie[], u: Unidad = 'kg') => (u === 'num' ? 'agujero ' : '') + l.map((x) => `${fkg(x.kg)}×${x.reps}${x.drop ? `+${fkg(x.drop.kg)}×${x.drop.reps}` : ''}`).join(', ');

/** Lo que Claude necesita para revisar una sesión recién guardada. */
export function contextoRevision(s: Sesion, todas: Sesion[], planDe: (id: string, sustituto?: string) => Pick<PlanHoy, 'ex' | 'plan' | 'esc'>): string {
  const l: string[] = [];
  l.push(`SESIÓN: ${fechaLarga(s.fecha)} · día ${s.dia} · gimnasio ${s.gym ?? 'sin confirmar'}${s.descarga ? ' · descarga' : ''}${s.duracionMin ? ` · ${s.duracionMin} min` : ''}`);
  if (s.sensacion?.energia) l.push(`Energía: ${['', 'floja', 'normal', 'buena', 'muy buena'][s.sensacion.energia]}`);
  if (s.sensacion?.molestias?.length) l.push(`Molestias: ${s.sensacion.molestias.join(', ')}`);
  if (s.notas) l.push(`Notas: ${s.notas}`);
  const marcas = (x: Sesion, id: string) => (x.marcas?.[id]?.length ? ` · marcado: ${x.marcas[id].map((m) => NOMBRE_MARCA[m].toLowerCase()).join(', ')}` : '');
  for (const [id, series] of Object.entries(s.ex)) {
    const principal = ejercicio(id);
    if (!principal || !series.length) continue;
    const sus = s.sustituto?.[id];
    const { ex, plan, esc } = planDe(id, sus);
    const prev = todas
      .filter((x) => x.id !== s.id && x.ex[id]?.length && x.sustituto?.[id] === sus)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .slice(0, 3);
    const u = unidadDe(s, id);
    const w = limpias(series, ex)[0]?.kg ?? series[0].kg;
    l.push('');
    l.push(`${ex.nombre} (${id}${sus ? `, en lugar de ${principal.corto}` : ''}) · ${ex.series}×${ex.min}-${ex.max} · RIR ${ex.rir} · carga ${ex.carga}${u === 'num' ? ' · la máquina NO pone kg: los números son agujeros del pasador' : ''}`);
    l.push(`  Hoy: ${txt(series, u)}${marcas(s, id)}${s.exNotas?.[id] ? ` · nota: ${s.exNotas[id]}` : ''}`);
    for (const p of prev) l.push(`  ${p.fecha}${p.gym && p.gym !== s.gym ? ` (${p.gym}: ${pesoLibre(ex.carga) ? 'otro gimnasio' : 'no comparable'})` : ''}: ${txt(p.ex[id], unidadDe(p, id))}${marcas(p, id)}`);
    l.push(`  Plan de la app para la próxima vez: ${plan.decision === 'nuevo' ? 'elegir peso' : plan.series.map((x) => `${pesoTxt(x.kg, u)}×${x.reps}`).join(', ')} (${plan.decision}: ${plan.motivo})`);
    l.push(`  Escalones cerca: ${esc.alrededor(w, 3).map(fkg).join(', ')}`);
  }
  return l.join('\n');
}

export const REGLAS_FIJAS =
  'Reglas fijas (no las cambies ni propongas cambiarlas sin que lo pida): el press inclinado con mancuernas y el jalón al pecho se quedan siempre; press de banca solo en máquina y plano; nada de sentadillas, peso muerto ni hiperextensiones (bisagra de cadera vetada); muñeca izquierda regular, con muñequera va bien. La alimentación va en su otra app (Comidas): aquí no.';

export const PROMPT_REVISION = `Eres el entrenador de ${PERFIL.nombre}. Objetivo: hipertrofia, prioridad brazos. Acaba de guardar la sesión de abajo.
Revísala como un entrenador con experiencia y responde SOLO con un JSON, sin texto alrededor:
{"texto": "2-4 frases cortas en español de España, al grano: qué fue bien, qué vigilar y qué cambias para la próxima y por qué", "ajustes": [{"id": "lun-2", "kg": 47.5, "reps": [8, 8, 7, 6], "motivo": "una frase"}]}
Reglas:
- La app ya calcula el peso de la próxima vez con su motor (te paso su plan). Pon un ajuste SOLO si las notas, molestias, energía o algo de los datos dice algo que el motor no sabe (dolor, máquina distinta, sin compañero, técnica, cansancio raro) o si su plan es claramente malo. Si no, "ajustes": [].
- Cada gimnasio tiene sus pesos. Un ajuste vale para el MISMO gimnasio de hoy: no lo pongas pensando en otro.
- Si una máquina va por agujeros, "kg" en el ajuste es el número del agujero.
- Los ejercicios marcados "sin ayuda", "sin fuerzas" o "molestia" ya no bajan el peso del próximo día: no hace falta ajuste por eso.
- Los kg de un ajuste tienen que estar en sus escalones. "reps" es opcional (una por serie).
- En los ejercicios hechos "en lugar de" otro no pongas ajuste: esos los lleva el motor aparte.
- No cambies ejercicios ni la rutina. Nada de lenguaje de anuncio. Datos concretos antes que adjetivos.`;

/** Saca el JSON de la respuesta y lo valida contra la sesión. */
export function leerRevision(texto: string, s: Sesion, autor: Revision['autor'], ahora = new Date().toISOString()): Revision {
  const a = texto.indexOf('{');
  const b = texto.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('La revisión no trae JSON');
  const o = JSON.parse(texto.slice(a, b + 1)) as { texto?: unknown; ajustes?: unknown };
  if (typeof o.texto !== 'string' || !o.texto.trim()) throw new Error('La revisión no trae texto');
  const ajustes: Record<string, AjustePeso> = {};
  for (const x of Array.isArray(o.ajustes) ? o.ajustes : []) {
    const id = String((x as { id?: unknown }).id ?? '');
    const kg = Number((x as { kg?: unknown }).kg);
    const ex = ejercicio(id);
    if (!ex || ex.retirado || !Number.isFinite(kg) || kg < 0 || kg > 400) continue;
    if (s.sustituto?.[id]) continue; // se hizo otro ejercicio: ese peso no es del de la rutina
    const reps = (x as { reps?: unknown }).reps;
    const r = Array.isArray(reps) ? reps.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 50) : undefined;
    const u = unidadDe(s, id);
    ajustes[id] = { kg, reps: r?.length ? r : undefined, gym: s.gym, ...(u === 'num' ? { unidad: u } : {}), motivo: String((x as { motivo?: unknown }).motivo ?? 'ajuste de la revisión').slice(0, 200) };
  }
  return { fecha: s.fecha, sesion: s.id, texto: o.texto.trim().slice(0, 700), ajustes: Object.keys(ajustes).length ? ajustes : undefined, autor, creada: ahora };
}
