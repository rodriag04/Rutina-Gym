import type { DiaId } from '../data/rutina';

/** num = la máquina no pone kg: se apunta el agujero (o número de placa) del pasador. */
export type Unidad = 'kg' | 'num';
/** Lo que cambió ese día en un ejercicio y el motor tiene que saber. */
export type Marca = 'sin-ayuda' | 'cansado' | 'molestia' | 'ocupada';

export interface Serie {
  kg: number;
  reps: number;
  drop?: { kg: number; reps: number };
  calentamiento?: boolean;
}

export interface Sesion {
  id: string;
  fecha: string; // YYYY-MM-DD
  dia: DiaId;
  gym: string | null; // null = sin confirmar
  gymConfirmado?: boolean;
  notas: string;
  ex: Record<string, Serie[]>;
  /** Ejercicio que se hizo en lugar del previsto (no cuenta para la progresión). */
  sustituto?: Record<string, string>;
  guardado: string;
  origen?: 'importado' | 'app';
  sensacion?: { energia?: number; molestias?: string[] };
  exNotas?: Record<string, string>;
  descarga?: boolean;
  duracionMin?: number;
  /** Ejercicios apuntados por agujeros: el "kg" de sus series es el número del pasador. */
  unidades?: Record<string, 'num'>;
  /** Qué pasó en cada ejercicio (sin ayuda, sin fuerzas, molestia…). */
  marcas?: Record<string, Marca[]>;
}

export interface Gimnasio {
  id: string;
  nombre: string;
  corto?: string;
  /** Pesos que existen en este gimnasio (los que falten salen de los escalones generales). */
  escalones?: Record<string, number[]>;
  /** Máquinas que no ponen kg (claves de ejercicio, variante o texto libre; ver claveMaquina). */
  sinKg?: string[];
  /** Una línea para acordarse de cómo son los pesos aquí. */
  nota?: string;
}

export interface EntradaDiario {
  id: string;
  fecha: string;
  tipo: 'sensacion' | 'correccion' | 'molestia';
  texto: string;
  revisada?: boolean;
}

export interface Medida {
  fecha: string;
  peso?: number;
  brazo?: number;
  cintura?: number;
}

export interface Ajustes {
  gimnasios: Gimnasio[];
  gymPorDefecto: string;
  pesoCorporal: number;
  sonido: boolean;
  pantallaEncendida: boolean;
  descarga: boolean;
  escalones: Record<string, number[]>;
  ultimaCopia?: string;
  /** Gimnasios de la app que has quitado (para que no vuelvan). */
  gimnasiosQuitados?: string[];
}

/** Cambio de peso que pide la revisión para la próxima vez de un ejercicio. */
export interface AjustePeso {
  kg: number;
  reps?: number[];
  motivo: string;
  /** Gimnasio para el que se puso: en poleas y máquinas no vale en otro. */
  gym?: string | null;
  unidad?: Unidad;
}

/** Revisión del entrenador tras un día: un texto corto y, si hace falta, ajustes de peso. */
export interface Revision {
  /** Fecha de la sesión revisada. */
  fecha: string;
  sesion?: string;
  texto: string;
  ajustes?: Record<string, AjustePeso>;
  /** app = al guardar; noche = revisión programada; chat = pedido en el chat. */
  autor: 'app' | 'noche' | 'chat';
  /** ISO: los ajustes valen hasta que el ejercicio se vuelve a hacer después de esta hora. */
  creada: string;
}
