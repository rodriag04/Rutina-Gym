import { useState } from 'preact/hooks';
import { compartir, copiar } from '../lib/exportar';
import { IcoCompartir, IcoCopiar } from './Iconos';

/** WhatsApp + Copiar. Dentro de Claude no hay menú de compartir: se abre WhatsApp con un enlace normal. */
export function BotonesCompartir({ texto, copiarPrimero }: { texto: string; copiarPrimero?: string }) {
  const [copiado, setCopiado] = useState(false);
  const wa = __CLAUDE__ ? (
    <a class={`btn ${copiarPrimero ? '' : 'btn-prim'}`} href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener"><IcoCompartir size={18} /> WhatsApp</a>
  ) : (
    <button class={`btn ${copiarPrimero ? '' : 'btn-prim'}`} onClick={() => compartir(texto)}><IcoCompartir size={18} /> {copiarPrimero ? 'Compartir' : 'WhatsApp'}</button>
  );
  const cp = (
    <button class={`btn ${copiarPrimero ? 'btn-prim' : ''}`} onClick={async () => setCopiado(await copiar(texto))}><IcoCopiar size={18} /> {copiado ? 'Copiado' : copiarPrimero ?? 'Copiar'}</button>
  );
  return <div class="fila-btns">{copiarPrimero ? [cp, wa] : [wa, cp]}</div>;
}
