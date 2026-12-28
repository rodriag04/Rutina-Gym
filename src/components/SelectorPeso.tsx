import { useState } from 'preact/hooks';
import { PERFIL, type Ejercicio } from '../data/rutina';
import { conPesoCorporal, type Escalera } from '../lib/cargas';
import { kg as fkg } from '../lib/formato';
import { pesoLibre } from '../lib/progresion';
import type { Unidad } from '../lib/tipos';
import { Hoja } from './Hoja';

export function SelectorPeso({ ex, kg, esc, unidad, gym, onElegir, onUnidad, onCerrar }: {
  ex: Ejercicio;
  kg: number;
  esc: Escalera;
  unidad: Unidad;
  /** Nombre del gimnasio. */
  gym: string;
  onElegir: (kg: number) => void;
  onUnidad: (u: Unidad) => void;
  onCerrar: () => void;
}) {
  const num = unidad === 'num';
  const ref = kg > 0 || conPesoCorporal(ex.carga) ? kg : num ? 5 : esc.ajustar(PERFIL.pesosIniciales?.[ex.carga] ?? (ex.carga === 'mancuerna' ? 10 : 30));
  const [valor, setValor] = useState('');
  const opciones = esc.alrededor(ref, 4);
  return (
    <Hoja titulo={`${num ? 'Agujero' : 'Peso'} · ${ex.corto}`} onCerrar={onCerrar}>
      <div class="pesos">
        {opciones.map((v) => (
          <button key={v} class={`peso-op num ${Math.abs(v - kg) < 0.01 ? 'activo' : ''}`} onClick={() => onElegir(v)}>{fkg(v)}</button>
        ))}
      </div>
      <form
        class="peso-libre"
        onSubmit={(e) => {
          e.preventDefault();
          const v = parseFloat(valor.replace(',', '.'));
          if (Number.isFinite(v) && v >= 0 && v < 400) onElegir(num ? Math.round(v) : Math.round(v * 10) / 10);
        }}
      >
        <label>
          {num ? 'Otro agujero' : 'Otro peso (kg)'}
          <input class="campo num" inputMode={num ? 'numeric' : 'decimal'} placeholder={fkg(ref)} value={valor} onInput={(e) => setValor((e.target as HTMLInputElement).value)} />
        </label>
        <button class="btn btn-prim" type="submit" disabled={!valor.trim()}>Usar</button>
      </form>
      <p class="nota-pie">
        {num ? 'Cuenta desde arriba hasta donde metes el pasador.' : `Pasa también a las series que te quedan. Si aquí hay un peso que no sale, escríbelo: la app lo recuerda en ${gym}.`}
      </p>
      {!pesoLibre(ex.carga) && !PERFIL.sencillo && (
        <label class="interruptor">
          <span><strong>Esta máquina no pone kg</strong><span>Cuento agujeros. Se queda así en {gym}.</span></span>
          <input type="checkbox" checked={num} onChange={() => onUnidad(num ? 'kg' : 'num')} />
        </label>
      )}
    </Hoja>
  );
}
