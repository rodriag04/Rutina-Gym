import type { ComponentChildren } from 'preact';
import { IcoAbajo } from './Iconos';

/** Tarjeta que se abre al tocar: título y, debajo, qué hay dentro. */
export function Plegable({ titulo, sub, abierta, children }: { titulo: string; sub?: string; abierta?: boolean; children: ComponentChildren }) {
  return (
    <details class="tarjeta plegable" open={abierta}>
      <summary>
        <span class="plegable-txt"><h2 class="tarjeta-tit">{titulo}</h2>{sub && <span>{sub}</span>}</span>
        <IcoAbajo size={18} />
      </summary>
      <div class="plegable-cuerpo">{children}</div>
    </details>
  );
}

/** Lo mismo, dentro de una tarjeta o de una hoja: una línea con un dato a la derecha. */
export function SubPlegable({ titulo, dato, children }: { titulo: string; dato?: string; children: ComponentChildren }) {
  return (
    <details class="plegable sub">
      <summary><strong>{titulo}</strong>{dato && <span class="plegable-dato">{dato}</span>}<IcoAbajo size={18} /></summary>
      <div class="plegable-cuerpo">{children}</div>
    </details>
  );
}
