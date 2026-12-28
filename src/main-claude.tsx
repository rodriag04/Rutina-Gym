import { render } from 'preact';
import './styles/base.css';
import './styles/figuras.css';
import './styles/app.css';
import { App } from './app';
import { falloInicio, iniciar } from './lib/estado';
import { conectarNube } from './lib/nube';

// Dentro de Claude: sin service worker; datos en la base de datos del artifact;
// las fuentes llegan de Google Fonts (las pone la página).
async function arrancar() {
  falloInicio.value = false;
  try {
    if ((await conectarNube()) === 'fallo') throw new Error('Claude no da la base de datos');
    await iniciar();
  } catch (e) {
    console.warn('No se han podido leer los datos', e);
    falloInicio.value = true;
  }
}

render(<App reintentar={arrancar} />, document.getElementById('app')!);
void arrancar();
