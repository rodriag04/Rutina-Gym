import { signal } from '@preact/signals';
import { Hoja } from './Hoja';

// Pregunta de sí o no dentro de la app: en el visor de Claude, confirm() no funciona.
interface Pregunta { titulo: string; texto?: string; si: string; no?: string; peligro?: boolean; ok: (v: boolean) => void }
const abierta = signal<Pregunta | null>(null);

export const preguntar = (p: Omit<Pregunta, 'ok'>): Promise<boolean> =>
  new Promise((ok) => {
    abierta.value?.ok(false);
    abierta.value = { ...p, ok };
  });

export function Dialogo() {
  const p = abierta.value;
  if (!p) return null;
  const fin = (v: boolean) => {
    abierta.value = null;
    p.ok(v);
  };
  return (
    <Hoja titulo={p.titulo} onCerrar={() => fin(false)}>
      {p.texto && <p class="parrafo">{p.texto}</p>}
      <div class="fila-btns">
        <button class="btn" onClick={() => fin(false)}>{p.no ?? 'Cancelar'}</button>
        <button class={`btn ${p.peligro ? 'btn-peligro' : 'btn-prim'}`} onClick={() => fin(true)}>{p.si}</button>
      </div>
    </Hoja>
  );
}
