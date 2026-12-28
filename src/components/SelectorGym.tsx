import { ajustes, sesiones } from '../lib/estado';
import { fechaCorta } from '../lib/formato';
import { ordenarSesiones } from '../lib/progresion';
import { Hoja } from './Hoja';
import { IcoCheck } from './Iconos';

export function SelectorGym({ gym, onElegir, onCerrar }: { gym: string; onElegir: (id: string) => void; onCerrar: () => void }) {
  const orden = ordenarSesiones(sesiones.value);
  return (
    <Hoja titulo="¿Dónde entrenas hoy?" onCerrar={onCerrar}>
      <div class="gyms">
        {ajustes.value.gimnasios.map((g) => {
          const suyas = orden.filter((s) => s.gym === g.id);
          return (
            <button key={g.id} class={`gym-op ${g.id === gym ? 'activo' : ''}`} aria-pressed={g.id === gym} onClick={() => onElegir(g.id)}>
              <span>
                <strong>{g.nombre}</strong>
                <span>{suyas.length ? `${suyas.length} sesiones · última ${fechaCorta(suyas.at(-1)!.fecha)}` : 'Sin sesiones'}</span>
                {g.nota && <span>{g.nota}</span>}
              </span>
              {g.id === gym && <IcoCheck size={20} />}
            </button>
          );
        })}
      </div>
      <p class="nota-pie">Cada gimnasio lleva sus pesos y su historial en poleas y máquinas. Al volver a otro, la app recupera lo último que hiciste allí. La próxima sesión empieza en el gimnasio de la anterior.</p>
    </Hoja>
  );
}
