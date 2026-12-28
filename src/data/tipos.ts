import type { MusculoId } from './musculos';
import type { Gimnasio, Medida, Sesion } from '../lib/tipos';

export type DiaId = string;
export type Carga = 'mancuerna' | 'polea-lb' | 'polea-kg' | 'barra' | 'discos' | 'lastre' | 'corporal';

/**
 * Otro ejercicio que trabaja lo mismo, para cuando la máquina está ocupada o no apetece.
 * Sus series se guardan con el id del ejercicio principal y la marca `sustituto`,
 * así no ensucian la progresión del principal y cuentan igual en las series semanales.
 */
export interface Variante {
  id: string;
  nombre: string;
  corto: string;
  carga: Carga;
  /** Cuándo usarla, en una frase. */
  cuando: string;
  tecnica: string;
  /** Ejercicio de la rutina del que sale el peso la primera vez (por defecto, el principal). */
  fuente?: string;
  /** 1RM de la variante = 1RM de la fuente × factor (por defecto 1). */
  factor?: number;
  series?: number;
  min?: number;
  max?: number;
  rir?: string;
  rirMin?: number;
  porLado?: boolean;
  /** Qué significa el kg (p. ej. "kg = cada polea"). */
  kgNota?: string;
  /** Figura animada propia (por defecto, la del principal). */
  anim?: string;
  musculos?: { p: MusculoId[]; s: MusculoId[] };
  claves?: string[];
  /** Otras formas en que ya se apuntó a mano esta misma máquina. */
  alias?: string[];
}

export interface Ejercicio {
  id: string;
  nombre: string;
  corto: string;
  dia: DiaId;
  series: number;
  min: number;
  max: number;
  rir: string;
  rirMin: number;
  descanso: number; // segundos tras la serie (en superserie: tras la pareja)
  carga: Carga;
  esquema?: 'topset';
  calentar?: boolean;
  musculos: { p: MusculoId[]; s: MusculoId[] };
  foco: string;
  paraTi: string;
  tecnica: string;
  claves: string[];
  error: string;
  tempo: { sube: number; baja: number; pausa?: number };
  anim: string;
  busqueda: string;
  referencia?: string;
  /** Series de referencia cuando no hay registros (p. ej. dominadas apuntadas solo en notas). */
  refInicial?: { fecha: string; series: { kg: number; reps: number }[] };
  /** Sin registros: peso de la primera vez = 1RM de otro ejercicio tuyo × factor. */
  estimarDe?: { id: string; factor: number };
  notaInicial?: string;
  retirado?: { fecha: string; motivo: string };
  cambio?: string;
  /** Para avisos de saltos: solo cuentan sesiones desde esta fecha. */
  desde?: string;
  /** Se hace primero con un lado y luego con el otro. */
  porLado?: boolean;
  /** Hace falta un compañero para colocar el peso: la app ofrece "Sin ayuda". */
  ayuda?: boolean;
  variante?: Variante;
}

export interface Dia {
  id: DiaId;
  color: string;
  nombre: string;
  corto: string;
  titulo: string;
  bloques: string[][];
  cuentaSemanal: boolean;
  /** Día de una rutina anterior: no sale en las pestañas, solo sirve para ver el historial. */
  retirado?: string;
}

/** Todo lo que cambia de una persona a otra. Cada perfil se compila como una app aparte. */
export interface Perfil {
  id: string;
  nombre: string;
  ejercicios: Ejercicio[];
  dias: Dia[];
  /** Orden de la semana para sugerir el día y detectar huecos. */
  ordenSemana: DiaId[];
  /** Días que cuentan como otro (Rodrigo: el alternativo sustituye al domingo). */
  equivalencias?: Record<DiaId, DiaId>;
  cambios: { fecha: string; titulo: string; motivo: string }[];
  reglas: string[];
  historial: Sesion[];
  verificacion?: { sesiones: number; series: number };
  gimnasios: Gimnasio[];
  gymPorDefecto: string;
  pesoCorporal: number;
  escalones?: Partial<Record<Carga, number[]>>;
  /** Peso del que parte el selector la primera vez. */
  pesosIniciales?: Partial<Record<Carga, number>>;
  medidasIniciales: Medida[];
  revisionMedidas?: string;
  textoMedidas: string;
  molestias: string[];
  destacado: { id: string; sub: string };
  grupo: { titulo: string; ids: string[] };
  /** Cabecera del informe para Claude. */
  informe: string;
  /** Regla de Rodrigo: dos lunes bajando en los presses. */
  reglaLunes?: boolean;
  /** Semana suave fija cada N semanas (la N-ésima va con la mitad de series). */
  descargaCada?: number;
  /** Textos sin jerga (RIR → "te sobran"). */
  sencillo?: boolean;
  bienvenida?: string[];
}
