import historial from '../../../datos/sesiones.json';
import type { Sesion } from '../../lib/tipos';
import type { Dia, Ejercicio, Perfil, Variante } from '../../data/tipos';
import { DE_2_5, PILA_10LB } from '../../lib/cargas';

const E = (e: Ejercicio) => e;

const ejercicios: Ejercicio[] = [
  // ───────── LUNES ─────────
  E({
    id: 'lun-1', dia: 'ta', nombre: 'Press inclinado con mancuernas', corto: 'Press inclinado',
    series: 4, min: 6, max: 10, rir: '1-2', rirMin: 1, descanso: 180, carga: 'mancuerna', esquema: 'topset', calentar: true, ayuda: true,
    musculos: { p: ['pec-clav'], s: ['delt-ant', 'pec-est', 'tri-lateral', 'tri-medial'] },
    foco: 'Pecho superior · porción clavicular',
    paraTi: 'Tu ejercicio ancla. El pecho alto es lo que más se nota con camiseta.',
    tecnica: 'Banco a 30°, escápulas juntas y abajo; baja hasta la altura del pecho alto y empuja hacia arriba y un poco hacia dentro.',
    claves: ['Codos a 45-60° del cuerpo, no abiertos en cruz.', 'Muñeca recta encima del codo (muñequera en la izquierda).', 'Pies firmes y glúteo pegado al banco.'],
    error: 'Subir el banco a 45° o más: pasa a ser un press de hombro.',
    tempo: { sube: 1, baja: 2 }, anim: 'press-inclinado', busqueda: 'press inclinado con mancuernas técnica',
    notaInicial: 'Subo las mancuernas con las rodillas; si puedo, me ayuda un compañero. Solo cuentan reps limpias.'
  }),
  E({
    id: 'lun-2', dia: 'tb', nombre: 'Press plano en máquina', corto: 'Press plano máquina',
    series: 4, min: 6, max: 10, rir: '1-2', rirMin: 1, descanso: 150, carga: 'polea-lb', calentar: true,
    musculos: { p: ['pec-est'], s: ['pec-clav', 'delt-ant', 'tri-lateral', 'tri-medial'] },
    foco: 'Pecho medio · porción esternal',
    paraTi: 'Pecho con carga alta y sin depender del equilibrio. Ahora abre el jueves: llegas fresco y no detrás del press inclinado.',
    tecnica: 'Asas a la altura del pezón; pecho arriba y empuja sin despegar la espalda del respaldo.',
    claves: ['Escápulas atrás todo el recorrido: no adelantes los hombros al final.', 'Baja hasta notar el pecho estirado, sin rebotar.'],
    error: 'Asiento demasiado bajo: el empuje se va a los hombros.',
    tempo: { sube: 1, baja: 2 }, anim: 'press-maquina', busqueda: 'press pecho máquina sentado técnica'
  }),
  E({
    id: 'lun-3', dia: 'ta', nombre: 'Aperturas en máquina', corto: 'Aperturas',
    series: 3, min: 12, max: 15, rir: '0-1', rirMin: 0, descanso: 90, carga: 'polea-lb',
    musculos: { p: ['pec-est', 'pec-clav'], s: ['delt-ant'] },
    foco: 'Pecho completo · en estiramiento',
    paraTi: 'Pecho sin tríceps: completa el pecho del lunes sin gastar el brazo que entrenas al día siguiente.',
    tecnica: 'Codos un poco flexionados y fijos; abre hasta notar el pecho estirado y cierra apretando, como si abrazaras un árbol.',
    claves: ['El codo no se dobla ni se estira durante la serie.', 'Pausa de 1 s con las manos juntas.'],
    error: 'Abrir demasiado atrás y cargar la parte delantera del hombro.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'aperturas', busqueda: 'aperturas pec deck máquina técnica'
  }),
  E({
    id: 'lun-4', dia: 'ta', nombre: 'Elevaciones laterales con mancuerna', corto: 'Laterales mancuerna',
    series: 4, min: 12, max: 15, rir: '0-1', rirMin: 0, descanso: 75, carga: 'mancuerna',
    musculos: { p: ['delt-lat'], s: ['trap-sup', 'delt-ant'] },
    foco: 'Hombro · deltoides lateral',
    paraTi: 'Anchura de hombros. Con la polea del jueves suman 8 series a la semana.',
    tecnica: 'Torso un poco inclinado hacia delante; sube con los codos por delante de las manos hasta la altura del hombro y baja en 2 s.',
    claves: ['Piensa en llevar las mancuernas lejos, hacia los lados.', 'Sin balanceo: si necesitas impulso, pesa demasiado.'],
    error: 'Encoger los hombros: trabaja el trapecio en vez del deltoides.',
    tempo: { sube: 1, baja: 2 }, anim: 'laterales', busqueda: 'elevaciones laterales mancuerna técnica'
  }),
  E({
    id: 'lun-5', dia: 'tb', nombre: 'Extensión trasnuca en polea con cuerda', corto: 'Trasnuca cuerda',
    series: 3, min: 10, max: 15, rir: '1', rirMin: 1, descanso: 90, carga: 'polea-lb',
    musculos: { p: ['tri-largo'], s: ['tri-lateral', 'tri-medial'] },
    foco: 'Tríceps · cabeza larga',
    paraTi: 'Segunda vez en la semana para la cabeza larga, la mayor del tríceps. Tras la espalda llega fresca y usas la misma polea que en el pullover.',
    tecnica: 'De espaldas a la polea y un pie adelantado; codos junto a la cabeza apuntando al frente, estira hasta bloquear y vuelve hasta notar el estiramiento.',
    claves: ['Los codos no se abren ni bajan: solo se mueve el antebrazo.', 'Abre la cuerda al final para apretar.'],
    error: 'Mover los hombros y convertirlo en un pullover.',
    tempo: { sube: 1, baja: 2 }, anim: 'trasnuca', busqueda: 'extensión tríceps polea cuerda por encima de la cabeza',
    cambio: 'Del martes al jueves (28 dic)', desde: '2026-12-28'
  }),
  E({
    id: 'lun-6', dia: 'lun', nombre: 'Extensión de tríceps en polea alta', corto: 'Polea alta tríceps',
    series: 3, min: 10, max: 15, rir: '1', rirMin: 1, descanso: 90, carga: 'polea-lb',
    musculos: { p: ['tri-lateral', 'tri-medial'], s: ['tri-largo'] },
    foco: 'Tríceps · cabezas lateral y medial',
    paraTi: 'La herradura del tríceps: la parte que se ve de lado.',
    tecnica: 'Codos pegados al costado y quietos; empuja hasta estirar del todo y sube hasta 90° sin adelantar los codos.',
    claves: ['Torso un poco inclinado hacia delante y hombros abajo.', 'Bloquea 1 s abajo.'],
    error: 'Echar el peso del cuerpo encima y despegar los codos.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'pushdown', busqueda: 'extensión tríceps polea alta técnica',
    retirado: { fecha: '2026-12-28', motivo: 'Casi igual que la extensión con barra V del domingo. Su sitio del jueves es para la trasnuca con cuerda.' }
  }),

  // ───────── MARTES ─────────
  E({
    id: 'mar-1', dia: 'ta', nombre: 'Jalón al pecho agarre ancho', corto: 'Jalón ancho',
    series: 4, min: 6, max: 10, rir: '1-2', rirMin: 1, descanso: 150, carga: 'polea-lb', calentar: true,
    musculos: { p: ['dorsal', 'redondo'], s: ['bic-larga', 'bic-corta', 'braquial', 'trap-inf', 'delt-post'] },
    foco: 'Espalda · dorsal ancho y redondo mayor',
    paraTi: 'Anchura de espalda (la V). Fijo en tu rutina.',
    tecnica: 'Agarre algo más ancho que los hombros; saca pecho y baja la barra a la parte alta del pecho llevando los codos hacia los bolsillos.',
    claves: ['Primero bajan las escápulas, luego tiran los brazos.', 'Torso apenas inclinado (10-15°), sin balanceo.'],
    error: 'Bajar la barra tras la nuca o tirar solo con los bíceps.',
    tempo: { sube: 1, baja: 2 }, anim: 'jalon', busqueda: 'jalón al pecho agarre ancho técnica'
  }),
  E({
    id: 'mar-2', dia: 'ta', nombre: 'Remo en polea baja con agarre estrecho', corto: 'Remo polea V',
    series: 3, min: 8, max: 12, rir: '1-2', rirMin: 1, descanso: 120, carga: 'polea-lb',
    musculos: { p: ['dorsal', 'trap-medio'], s: ['redondo', 'delt-post', 'bic-larga', 'braquial', 'lumbar'] },
    foco: 'Espalda · dorsal y espalda media',
    paraTi: 'Grosor de espalda. Agarre estrecho y codos pegados: más dorsal.',
    tecnica: 'Espalda recta y pecho arriba; tira del agarre hacia el ombligo con los codos rozando el cuerpo y aguanta 1 s.',
    claves: ['El torso se queda casi vertical: no te eches atrás para tirar.', 'Estira los brazos del todo al volver.'],
    error: 'Balancear el tronco y tirar con la zona lumbar.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'remo-polea', busqueda: 'remo polea baja agarre estrecho técnica',
    notaInicial: 'Si la polea está ocupada: la máquina del ejercicio 3 con las asas verticales.'
  }),
  E({
    id: 'mar-3', dia: 'tb', nombre: 'Remo en máquina con apoyo en el pecho, agarre abierto', corto: 'Remo máquina abierto',
    series: 3, min: 8, max: 12, rir: '1-2', rirMin: 1, descanso: 120, carga: 'polea-lb',
    musculos: { p: ['trap-medio', 'delt-post'], s: ['dorsal', 'infraespinoso', 'braquial'] },
    foco: 'Espalda media · romboides, trapecio medio y hombro posterior',
    paraTi: 'Espalda alta y hombro posterior sin cargar la zona lumbar.',
    tecnica: 'Pecho pegado al apoyo; tira con los codos abiertos a unos 60-70° y junta las escápulas al final.',
    claves: ['El pecho no se despega del apoyo.', 'Pausa de 1 s con las escápulas juntas.'],
    error: 'Encoger los hombros hacia las orejas al tirar.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'remo-maquina', busqueda: 'remo máquina apoyo pecho agarre abierto'
  }),
  E({
    id: 'mar-4', dia: 'tb', nombre: 'Pullover en polea alta', corto: 'Pullover polea',
    series: 3, min: 12, max: 15, rir: '1', rirMin: 1, descanso: 90, carga: 'polea-lb',
    musculos: { p: ['dorsal'], s: ['redondo', 'tri-largo'] },
    foco: 'Espalda · dorsal en estiramiento',
    paraTi: 'Dorsal sin bíceps: termina la espalda aunque los brazos ya estén cansados.',
    tecnica: 'De pie, cadera un poco atrás y brazos casi rectos; lleva la barra o la cuerda desde arriba hasta los muslos en arco.',
    claves: ['Los codos se quedan igual de doblados todo el rato.', 'Arriba, deja que el dorsal se estire del todo.'],
    error: 'Doblar los codos: se convierte en una extensión de tríceps.',
    tempo: { sube: 1, baja: 2 }, anim: 'pullover', busqueda: 'pullover polea alta dorsal técnica'
  }),
  E({
    id: 'mar-5', dia: 'tb', nombre: 'Curl en banco inclinado con mancuernas', corto: 'Curl inclinado',
    series: 3, min: 8, max: 12, rir: '2', rirMin: 2, descanso: 90, carga: 'mancuerna',
    musculos: { p: ['bic-larga'], s: ['bic-corta', 'braquial'] },
    foco: 'Bíceps · cabeza larga',
    paraTi: 'Brazo por detrás del cuerpo: la cabeza larga trabaja estirada. Es la que hace el pico.',
    tecnica: 'Banco a 45-60°, espalda apoyada y brazos colgando; sube girando la palma hacia arriba sin adelantar el codo.',
    claves: ['El codo apunta al suelo todo el recorrido.', 'Baja hasta estirar del todo.', 'Para con 2 reps en recámara: sin bajadas.'],
    error: 'Despegar la cabeza y los hombros del banco para subir.',
    tempo: { sube: 1, baja: 2 }, anim: 'curl-inclinado', busqueda: 'curl inclinado con mancuernas técnica'
  }),
  E({
    id: 'mar-6', dia: 'br', nombre: 'Curl martillo', corto: 'Curl martillo',
    series: 3, min: 8, max: 12, rir: '2', rirMin: 2, descanso: 90, carga: 'mancuerna',
    musculos: { p: ['braquial', 'braquiorradial'], s: ['bic-larga'] },
    foco: 'Brazo · braquial y braquiorradial',
    paraTi: 'Grosor del brazo visto de lado y antebrazo.',
    tecnica: 'De pie, palmas mirándose; sube sin mover el codo y baja en 2 s.',
    claves: ['Codos pegados al costado.', 'Para con 2 reps en recámara: sin bajadas.'],
    error: 'Balancear el tronco en las últimas reps.',
    tempo: { sube: 1, baja: 2 }, anim: 'curl-martillo', busqueda: 'curl martillo mancuernas técnica'
  }),
  E({
    id: 'mar-7', dia: 'mar', nombre: 'Face pull en polea con cuerda', corto: 'Face pull',
    series: 3, min: 12, max: 15, rir: '1', rirMin: 1, descanso: 75, carga: 'polea-lb',
    musculos: { p: ['delt-post', 'trap-medio'], s: ['infraespinoso', 'trap-inf'] },
    foco: 'Hombro posterior y manguito rotador',
    paraTi: 'Retirado: su trabajo lo hacen los pájaros del jueves y el remo abierto.',
    tecnica: 'Polea a la altura de la cara; tira de la cuerda hacia la frente separando las manos y con los codos altos.',
    claves: ['Codos a la altura de los hombros.', 'Al final, los nudillos miran atrás.'],
    error: 'Tirar con la espalda baja echándose atrás.',
    tempo: { sube: 1, baja: 2 }, anim: 'face-pull', busqueda: 'face pull polea cuerda técnica',
    retirado: { fecha: '2026-11-17', motivo: 'Sin hacer ninguno de los 4 martes. Su volumen pasa a los pájaros del jueves (4 series).' }
  }),

  // ───────── JUEVES ─────────
  E({
    id: 'jue-1', dia: 'br', nombre: 'Curl predicador con barra Z', corto: 'Predicador Z',
    series: 4, min: 8, max: 12, rir: '1', rirMin: 1, descanso: 90, carga: 'barra', calentar: true,
    musculos: { p: ['bic-corta'], s: ['braquial', 'bic-larga'] },
    foco: 'Bíceps · cabeza corta',
    paraTi: 'Primero del día de brazo: bíceps fresco y con la máxima carga de la semana.',
    tecnica: 'Axila pegada al borde del banco; baja hasta casi estirar el brazo controlando y sube sin despegar el codo.',
    claves: ['Agarre en la parte ancha de la barra Z.', 'Abajo, sin rebotar: es donde más fácil se lesiona el bíceps.'],
    error: 'Levantar los codos del apoyo para acabar la rep.',
    tempo: { sube: 1, baja: 2 }, anim: 'predicador', busqueda: 'curl predicador barra z técnica',
    notaInicial: 'Muñequera en la izquierda.'
  }),
  E({
    id: 'jue-2', dia: 'br', nombre: 'Fondos en máquina para tríceps', corto: 'Fondos máquina',
    series: 4, min: 6, max: 10, rir: '1', rirMin: 1, descanso: 120, carga: 'polea-lb',
    musculos: { p: ['tri-lateral', 'tri-medial'], s: ['tri-largo', 'pec-est', 'delt-ant'] },
    foco: 'Tríceps · cabezas lateral y medial',
    paraTi: 'El ejercicio de tríceps con más carga de la semana.',
    tecnica: 'Torso recto y codos pegados apuntando atrás; empuja hasta estirar y sube hasta 90° de codo.',
    claves: ['Hombros abajo, lejos de las orejas.', 'Torso vertical: si te inclinas, trabaja más el pecho.'],
    error: 'Recorrido corto: no llegar a 90° de codo.',
    tempo: { sube: 1, baja: 2 }, anim: 'fondos', busqueda: 'fondos máquina tríceps sentado técnica'
  }),
  E({
    id: 'jue-3a', dia: 'br', nombre: 'Curl bayesiano en polea', corto: 'Curl bayesiano',
    series: 4, min: 10, max: 15, rir: '1', rirMin: 1, descanso: 30, carga: 'polea-kg',
    musculos: { p: ['bic-larga'], s: ['bic-corta', 'braquial'] },
    foco: 'Bíceps · cabeza larga',
    paraTi: 'Bíceps estirado y con tensión constante en todo el recorrido.',
    tecnica: 'De espaldas a la polea baja y un paso adelante; el brazo queda por detrás del cuerpo y subes sin adelantar el codo.',
    claves: ['Un brazo cada vez; empieza por el izquierdo.', 'Deja que la polea estire el bíceps abajo.'],
    error: 'Adelantar el codo al subir: se pierde el estiramiento.',
    tempo: { sube: 1, baja: 2 }, anim: 'bayesiano', busqueda: 'curl bayesiano polea técnica'
  }),
  E({
    id: 'jue-3b', dia: 'br', nombre: 'Extensión de tríceps a un brazo por encima de la cabeza', corto: 'Extensión sobre cabeza',
    series: 4, min: 10, max: 15, rir: '1', rirMin: 1, descanso: 90, carga: 'polea-kg',
    musculos: { p: ['tri-largo'], s: ['tri-lateral', 'tri-medial'] },
    foco: 'Tríceps · cabeza larga',
    paraTi: 'Cabeza larga estirada y un brazo cada vez: la parte que más volumen da al brazo y sin que el fuerte tape al flojo.',
    tecnica: 'De espaldas a la polea baja, codo junto a la cabeza apuntando arriba; estira el brazo y baja la mano por detrás de la cabeza.',
    claves: ['El codo no se abre hacia fuera.', 'Abajo, estiramiento completo.'],
    error: 'Mover el hombro en vez del codo.',
    tempo: { sube: 1, baja: 2 }, anim: 'extension-cabeza', busqueda: 'extensión tríceps polea un brazo por encima de la cabeza',
    notaInicial: 'El 3 y el 12 nov lo hice a dos manos con cuerda.'
  }),
  E({
    id: 'jue-4a', dia: 'tb', nombre: 'Elevaciones laterales en polea', corto: 'Laterales polea',
    series: 4, min: 12, max: 15, rir: '0-1', rirMin: 0, descanso: 60, carga: 'polea-kg',
    musculos: { p: ['delt-lat'], s: ['trap-sup'] },
    foco: 'Hombro · deltoides lateral',
    paraTi: 'Tensión abajo del todo, donde la mancuerna no da nada.',
    tecnica: 'Polea baja con el cable por delante del cuerpo; sube el brazo hacia el lado hasta la altura del hombro y baja en 2 s.',
    claves: ['Inclínate un poco hacia el lado contrario.', 'Codo un poco flexionado y fijo.'],
    error: 'Subir por encima del hombro y encoger.',
    tempo: { sube: 1, baja: 2 }, anim: 'laterales-polea', busqueda: 'elevación lateral polea un brazo técnica'
  }),
  E({
    id: 'jue-4b', dia: 'tb', nombre: 'Aperturas invertidas en máquina (pájaros)', corto: 'Pájaros',
    series: 4, min: 12, max: 15, rir: '0-1', rirMin: 0, descanso: 60, carga: 'polea-kg',
    musculos: { p: ['delt-post'], s: ['trap-medio', 'infraespinoso'] },
    foco: 'Hombro · deltoides posterior',
    paraTi: 'Hombro de atrás: con el lateral, completa el hombro redondo. Ahora 4 series (recoge las del face pull).',
    tecnica: 'Pecho contra el respaldo y brazos a la altura del hombro; abre en arco hacia atrás sin juntar las escápulas.',
    claves: ['Agarre neutro y codos un poco flexionados.', 'Piensa en empujar hacia los lados, no en apretar la espalda.'],
    error: 'Juntar las escápulas: trabaja la espalda en vez del hombro.',
    tempo: { sube: 1, baja: 2 }, anim: 'pajaros', busqueda: 'aperturas invertidas máquina deltoides posterior',
    cambio: '3 → 4 series (17 nov)', desde: '2026-11-17'
  }),
  E({
    id: 'jue-5', dia: 'jue', nombre: 'Curl femoral sentado (jueves)', corto: 'Femoral jueves',
    series: 3, min: 10, max: 12, rir: '1', rirMin: 1, descanso: 90, carga: 'polea-lb',
    musculos: { p: ['isq-semi', 'isq-bf'], s: ['gemelo'] },
    foco: 'Isquiotibiales',
    paraTi: 'Retirado: el domingo ya lleva 4 series de femoral.',
    tecnica: 'Rodilla alineada con el eje de la máquina; dobla hasta el máximo y vuelve controlando.',
    claves: ['Torso inclinado hacia delante.'],
    error: 'Levantar la cadera del asiento.',
    tempo: { sube: 1, baja: 2 }, anim: 'femoral', busqueda: 'curl femoral sentado técnica',
    retirado: { fecha: '2026-11-17', motivo: 'Sin hacer ningún jueves (0 de 3). El domingo ya lleva 4 series de femoral y el jueves queda solo para brazo y hombro.' }
  }),

  // ───────── DOMINGO ─────────
  E({
    id: 'dom-1a', dia: 'pi', nombre: 'Curl en polea baja con barra Z', corto: 'Curl polea Z',
    series: 3, min: 10, max: 15, rir: '1', rirMin: 1, descanso: 75, carga: 'polea-lb',
    musculos: { p: ['bic-corta', 'bic-larga'], s: ['braquial', 'braquiorradial'] },
    foco: 'Bíceps · las dos cabezas',
    paraTi: 'Tercera sesión de bíceps de la semana, con tensión constante.',
    tecnica: 'De pie cerca de la polea y codos pegados al costado; sube hasta el pecho y baja en 2 s.',
    claves: ['Los codos no se adelantan al subir.', 'Muñequera en la izquierda si molesta.'],
    error: 'Echar el cuerpo atrás para acabar la rep.',
    tempo: { sube: 1, baja: 2 }, anim: 'curl-polea', busqueda: 'curl bíceps polea baja barra z'
  }),
  E({
    id: 'dom-1b', dia: 'pi', nombre: 'Extensión de tríceps en polea alta con barra en V', corto: 'Extensión barra V',
    series: 3, min: 12, max: 15, rir: '2', rirMin: 2, descanso: 75, carga: 'polea-lb',
    musculos: { p: ['tri-lateral', 'tri-medial'], s: ['tri-largo'] },
    foco: 'Tríceps · cabezas lateral y medial',
    paraTi: 'A 2 RIR y nunca al fallo: mañana es lunes de press.',
    tecnica: 'Codos pegados al costado; empuja hasta estirar y sube controlando hasta 90°.',
    claves: ['Para con 2 reps en recámara.', 'Muñecas rectas.'],
    error: 'Ir al fallo: el lunes lo notas en el press.',
    tempo: { sube: 1, baja: 2 }, anim: 'pushdown', busqueda: 'extensión tríceps polea barra v'
  }),
  E({
    id: 'dom-2', dia: 'pi', nombre: 'Prensa de piernas', corto: 'Prensa',
    series: 4, min: 8, max: 12, rir: '1-2', rirMin: 1, descanso: 120, carga: 'polea-lb', calentar: true,
    musculos: { p: ['cuad-vl', 'cuad-vm', 'cuad-rf', 'gluteo-mayor'], s: ['aductores', 'isq-semi'] },
    foco: 'Cuádriceps y glúteo mayor',
    paraTi: 'La base de la pierna sin sentadilla ni peso muerto.',
    tecnica: 'Pies a la anchura de los hombros en el centro de la plataforma; baja hasta 90° o algo más sin despegar la cadera del respaldo.',
    claves: ['Rodillas en la línea de los pies.', 'No bloquees las rodillas arriba.'],
    error: 'Bajar tanto que la zona lumbar se despega del respaldo.',
    tempo: { sube: 1, baja: 2 }, anim: 'prensa', busqueda: 'prensa de piernas técnica'
  }),
  E({
    id: 'dom-6a', dia: 'pi', nombre: 'Gemelos en la prensa', corto: 'Gemelos prensa',
    series: 3, min: 10, max: 15, rir: '1', rirMin: 1, descanso: 60, carga: 'polea-lb',
    musculos: { p: ['gemelo'], s: ['soleo'] },
    foco: 'Gemelo · gastrocnemio',
    paraTi: 'Al acabar las 4 series de prensa, en la misma máquina: no esperas otra y no se quedan para el final.',
    tecnica: 'Rodillas estiradas sin bloquear y solo la punta del pie en el borde de la plataforma; baja el talón del todo, pausa 1 s y empuja con los dedos.',
    claves: ['Pausa de 1 s abajo: quita el rebote del tendón.', 'Rango completo antes que más peso.'],
    error: 'Medias repeticiones rápidas.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'gemelos', busqueda: 'gemelos en prensa técnica',
    cambio: '3 series seguidas al acabar la prensa (28 dic)', desde: '2026-12-28'
  }),
  E({
    id: 'dom-3', dia: 'pi', nombre: 'Curl femoral sentado', corto: 'Femoral sentado',
    series: 4, min: 10, max: 12, rir: '1', rirMin: 1, descanso: 90, carga: 'polea-lb',
    musculos: { p: ['isq-semi', 'isq-bf'], s: ['gemelo'] },
    foco: 'Isquiotibiales · internos y externos',
    paraTi: 'Los isquios de la semana: con la prensa, la pierna queda compensada.',
    tecnica: 'Rodilla alineada con el eje de la máquina y rodillo sobre el tobillo; dobla al máximo y vuelve sin dejar caer el peso.',
    claves: ['Torso inclinado hacia delante: estira más el isquio.', 'Pausa de 1 s con la rodilla doblada.'],
    error: 'Levantar la cadera del asiento.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'femoral', busqueda: 'curl femoral sentado técnica'
  }),
  E({
    id: 'dom-4', dia: 'pi', nombre: 'Extensión de cuádriceps', corto: 'Extensión cuádriceps',
    series: 3, min: 12, max: 15, rir: '0-1', rirMin: 0, descanso: 90, carga: 'polea-lb',
    musculos: { p: ['cuad-rf', 'cuad-vl', 'cuad-vm'], s: [] },
    foco: 'Cuádriceps · recto femoral y vastos',
    paraTi: 'Cuádriceps aislado y sin carga en la espalda.',
    tecnica: 'Rodilla en el eje de la máquina; estira del todo, aprieta 1 s y baja en 2 s.',
    claves: ['Agárrate a las asas y no despegues el glúteo.', 'Respaldo un poco atrás: el recto femoral trabaja más.'],
    error: 'Lanzar el peso con impulso.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'extension-cuadriceps', busqueda: 'extensión de cuádriceps máquina técnica'
  }),
  E({
    id: 'dom-5', dia: 'pi', nombre: 'Aductores en máquina (cerrar piernas)', corto: 'Aductores',
    series: 2, min: 10, max: 15, rir: '1', rirMin: 1, descanso: 60, carga: 'polea-lb',
    musculos: { p: ['aductores'], s: [] },
    foco: 'Aductores · cara interna del muslo',
    paraTi: 'Muslo por dentro. Sustituye al hip thrust (tu decisión del 1 nov).',
    tecnica: 'Espalda apoyada; abre lo que permita la cadera sin dolor y cierra hasta juntar las almohadillas.',
    claves: ['Baja en 2 s: el estiramiento es lo que más trabaja.', 'Si es la misma máquina que la de abductores, cambia el modo y sigue.'],
    error: 'Soltar el peso de golpe al abrir.',
    tempo: { sube: 1, baja: 2 }, anim: 'aductores', busqueda: 'máquina aductores técnica'
  }),
  E({
    id: 'dom-6b', dia: 'pi', nombre: 'Abductores en máquina (abrir piernas)', corto: 'Abductores',
    series: 2, min: 12, max: 15, rir: '0-1', rirMin: 0, descanso: 60, carga: 'polea-lb',
    musculos: { p: ['gluteo-medio'], s: ['gluteo-mayor'] },
    foco: 'Glúteo medio',
    paraTi: 'Glúteo por el lado. Sustituye al crunch (tu decisión del 1 nov).',
    tecnica: 'Torso un poco inclinado hacia delante; abre las rodillas hasta el tope y vuelve sin que choquen las placas.',
    claves: ['Inclinado hacia delante trabaja más el glúteo.', 'Pausa de 1 s abierto.'],
    error: 'Rebotar con las placas en cada rep.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'abductores', busqueda: 'máquina abductores glúteo medio técnica'
  }),

  // ───────── ALTERNATIVO ─────────
  E({
    id: 'alt-1', dia: 'alt', nombre: 'Dominadas', corto: 'Dominadas',
    series: 4, min: 6, max: 10, rir: '1-2', rirMin: 1, descanso: 150, carga: 'lastre',
    musculos: { p: ['dorsal', 'redondo'], s: ['bic-corta', 'bic-larga', 'braquial', 'trap-inf'] },
    foco: 'Espalda · dorsal ancho y redondo mayor',
    paraTi: 'El mejor tirón con tu peso. El kg es el lastre (0 = solo tu peso).',
    tecnica: 'Agarre prono algo más ancho que los hombros; empieza colgado con las escápulas abajo y sube hasta pasar la barbilla.',
    claves: ['Baja hasta estirar los brazos del todo.', 'Sin balanceo ni patadas.'],
    error: 'Medias repeticiones arriba.',
    tempo: { sube: 1, baja: 2 }, anim: 'dominadas', busqueda: 'dominadas técnica correcta',
    referencia: '8 nov: 8, 6 y 7 con tu peso.',
    refInicial: { fecha: '2026-11-08', series: [{ kg: 0, reps: 8 }, { kg: 0, reps: 6 }, { kg: 0, reps: 7 }] }
  }),
  E({
    id: 'alt-2', dia: 'alt', nombre: 'Remo en polea baja con barra, agarre supino', corto: 'Remo supino polea',
    series: 4, min: 6, max: 10, rir: '1-2', rirMin: 1, descanso: 120, carga: 'polea-lb',
    musculos: { p: ['dorsal', 'trap-medio'], s: ['bic-corta', 'bic-larga', 'braquial', 'delt-post'] },
    foco: 'Espalda · dorsal y espalda media (+ bíceps)',
    paraTi: 'Mismo tirón con palmas arriba que el remo con barra, sin aguantar la bisagra de cadera con carga.',
    tecnica: 'Sentado y palmas hacia arriba; tira de la barra hacia el ombligo con los codos pegados y aguanta 1 s.',
    claves: ['Torso casi vertical y quieto.', 'Estira los brazos del todo al volver.'],
    error: 'Balancear el tronco.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'remo-polea', busqueda: 'remo polea baja agarre supino barra',
    cambio: 'Antes: remo con barra agarre supino, de pie e inclinado (bisagra con carga, la tienes vetada).'
  }),
  E({
    id: 'alt-3', dia: 'br', nombre: 'Press militar con mancuernas sentado', corto: 'Press militar',
    series: 3, min: 8, max: 12, rir: '2', rirMin: 2, descanso: 120, carga: 'mancuerna', ayuda: true,
    estimarDe: { id: 'lun-1', factor: 0.75 },
    musculos: { p: ['delt-ant'], s: ['delt-lat', 'tri-lateral', 'tri-medial', 'trap-sup'] },
    foco: 'Hombro · deltoides anterior y lateral',
    paraTi: 'Abre el día de brazos con el hombro fresco. A 2 RIR, sin llegar al fallo: así el tríceps llega casi entero a los fondos.',
    tecnica: 'Respaldo casi vertical y mancuernas a la altura de las orejas; empuja hacia arriba sin chocarlas.',
    claves: ['Codos un poco por delante del cuerpo.', 'Sin arquear la zona lumbar.'],
    error: 'Bajar solo hasta la frente: recorrido a medias.',
    tempo: { sube: 1, baja: 2 }, anim: 'press-militar', busqueda: 'press militar mancuernas sentado técnica'
  }),
  E({
    id: 'alt-4a', dia: 'alt', nombre: 'Curl alterno con mancuernas de pie', corto: 'Curl alterno',
    series: 3, min: 8, max: 12, rir: '2', rirMin: 2, descanso: 75, carga: 'mancuerna',
    musculos: { p: ['bic-corta', 'bic-larga'], s: ['braquial'] },
    foco: 'Bíceps · las dos cabezas',
    paraTi: 'Bíceps con giro de muñeca: trabaja su otra función, la supinación.',
    tecnica: 'De pie, sube una mancuerna girando la palma hacia arriba y baja en 2 s antes de subir la otra.',
    claves: ['Codo quieto junto al costado.', 'Gira el meñique hacia arriba al final.'],
    error: 'Balancear el cuerpo.',
    tempo: { sube: 1, baja: 2 }, anim: 'curl-de-pie', busqueda: 'curl alterno mancuernas supinación'
  }),
  E({
    id: 'alt-4b', dia: 'alt', nombre: 'Extensión de tríceps en polea alta con cuerda', corto: 'Polea cuerda',
    series: 3, min: 10, max: 15, rir: '2', rirMin: 2, descanso: 75, carga: 'polea-lb',
    musculos: { p: ['tri-lateral', 'tri-medial'], s: ['tri-largo'] },
    foco: 'Tríceps · cabezas lateral y medial',
    paraTi: 'En lugar del press francés, que no haces. Con la cuerda abres al final y aprietas la herradura.',
    tecnica: 'Codos pegados al costado y quietos; empuja hacia abajo, abre la cuerda al final y sube hasta 90° sin adelantar los codos.',
    claves: ['Torso un poco inclinado hacia delante.', 'Pausa de 1 s abajo con la cuerda abierta.'],
    error: 'Despegar los codos y empujar con el peso del cuerpo.',
    tempo: { sube: 1, baja: 2, pausa: 1 }, anim: 'pushdown', busqueda: 'extensión tríceps polea alta cuerda técnica'
  })
];

// ───────── VARIANTES ─────────
// Una por ejercicio: mismos músculos, otra máquina. Respeta tus vetos (sin sentadilla, peso muerto
// ni bisagra; press plano solo en máquina). El peso de la 1.ª vez sale de la fuente con el factor.
const TEC_FONDOS = 'Torso recto y codos pegados apuntando atrás; empuja hasta estirar y sube hasta 90° de codo.';
const TEC_TRASNUCA = 'De espaldas a la polea y un pie adelantado; codos junto a la cabeza apuntando al frente, estira hasta bloquear y vuelve hasta notar el estiramiento.';
const TEC_VERTICALES = 'Pecho pegado al apoyo y asas verticales; tira con los codos rozando el cuerpo hacia la cadera y aguanta 1 s.';

const variantes: Record<string, Omit<Variante, 'id'>> = {
  'lun-1': { anim: 'press-inclinado-maquina', nombre: 'Press inclinado en máquina', corto: 'Press inclinado máquina', carga: 'polea-lb', factor: 1.9,
    cuando: 'Si no hay banco libre o nadie te ayuda a subir las mancuernas.',
    tecnica: 'Respaldo inclinado y asas a la altura del pecho alto; escápulas juntas y empuja hacia arriba sin despegar la espalda.',
    claves: ['Asiento a una altura en la que las asas queden bajo la clavícula.', 'Codos a 45-60° del torso, no abiertos del todo.'] },
  'lun-2': { anim: 'press-convergente', nombre: 'Press plano en máquina convergente', corto: 'Press convergente', carga: 'polea-lb', factor: 1,
    cuando: 'Si la máquina de siempre está ocupada. Sigue siendo press plano en máquina.',
    tecnica: 'Asas a la altura del pezón; pecho arriba, escápulas atrás y empuja juntando un poco las manos al final.',
    claves: ['Pies firmes y espalda pegada al respaldo.', 'Baja hasta notar el pecho estirado, sin que el hombro se vaya delante.'],
    kgNota: 'si es de discos, apunta los discos que cargas' },
  'lun-3': { anim: 'cruce-poleas', nombre: 'Cruce de poleas de pie', corto: 'Cruce de poleas', carga: 'polea-lb', factor: 0.28,
    cuando: 'Si la máquina de aperturas está ocupada.',
    tecnica: 'Poleas a la altura del hombro y un paso adelante; codos algo flexionados y fijos, junta las manos delante del pecho en arco.',
    claves: ['El movimiento sale del hombro: los codos no cambian de ángulo.', 'Aguanta 1 s con las manos juntas.'],
    kgNota: 'kg = cada polea' },
  'lun-4': { nombre: 'Elevaciones laterales en polea', corto: 'Laterales polea', carga: 'polea-kg', fuente: 'jue-4a',
    cuando: 'Si no hay mancuernas libres. Es la del jueves.',
    tecnica: 'Polea baja con el cable por delante del cuerpo; sube el brazo hacia el lado hasta la altura del hombro y baja en 2 s.' },
  'lun-5': { anim: 'extension-mancuerna', nombre: 'Extensión sobre la cabeza con mancuerna, a dos manos', corto: 'Extensión mancuerna', carga: 'mancuerna', factor: 0.6,
    cuando: 'Si la polea está ocupada.',
    tecnica: 'Sentado con respaldo y una mancuerna con las dos manos; bájala por detrás de la cabeza con los codos al frente y estira hasta arriba.',
    claves: ['Mancuerna en vertical, sujeta por el disco de arriba con las dos manos.', 'Costillas abajo: no arquees la espalda.'] },
  'lun-6': { nombre: 'Fondos en máquina para tríceps', corto: 'Fondos máquina', carga: 'polea-lb', fuente: 'jue-2',
    cuando: 'Si la polea alta está ocupada. Es la del jueves.', tecnica: TEC_FONDOS },

  'mar-1': { nombre: 'Dominadas', corto: 'Dominadas', carga: 'lastre', fuente: 'alt-1',
    cuando: 'Si el jalón está ocupado. Mismo músculo con tu peso.',
    tecnica: 'Agarre prono algo más ancho que los hombros; empieza colgado con las escápulas abajo y sube hasta pasar la barbilla.',
    kgNota: 'kg = lastre (0 = tu peso)' },
  'mar-2': { anim: 'remo-maquina-vertical', nombre: 'Remo en máquina con apoyo en el pecho, asas verticales', corto: 'Remo máquina verticales', carga: 'polea-lb', factor: 0.85,
    cuando: 'Si la polea baja está ocupada (tu decisión del 27 oct).', tecnica: TEC_VERTICALES,
    claves: ['El pecho no se despega del apoyo.', 'Piensa en llevar los codos al bolsillo.'] },
  'mar-3': { anim: 'remo-polea-abierto', nombre: 'Remo en polea baja con barra larga, agarre abierto', corto: 'Remo polea abierto', carga: 'polea-lb', factor: 1,
    cuando: 'Si la máquina de remo está ocupada.',
    tecnica: 'Sentado y torso casi vertical; tira de la barra hacia el pecho bajo con los codos abiertos a 60-70° y junta las escápulas.',
    claves: ['Codos a la altura del pecho, no pegados.', 'Junta las escápulas 1 s antes de volver.'] },
  'mar-4': { anim: 'pullover-mancuerna', nombre: 'Pullover con mancuerna en banco', corto: 'Pullover mancuerna', carga: 'mancuerna', factor: 0.45,
    cuando: 'Si la polea alta está ocupada.',
    tecnica: 'Tumbado en banco plano con la mancuerna sobre el pecho; bájala por detrás de la cabeza con los codos casi rectos hasta estirar el dorsal y vuelve.',
    claves: ['Baja solo hasta donde no se arquee la espalda.', 'Codos con la misma flexión todo el rato.'] },
  'mar-5': { nombre: 'Curl bayesiano en polea', corto: 'Curl bayesiano', carga: 'polea-kg', fuente: 'jue-3a', porLado: true,
    cuando: 'Si no hay banco inclinado libre. Mismo bíceps estirado.',
    tecnica: 'De espaldas a la polea baja y un paso adelante; el brazo queda por detrás del cuerpo y subes sin adelantar el codo.' },
  'mar-6': { anim: 'martillo-polea', nombre: 'Curl martillo en polea con cuerda', corto: 'Martillo polea', carga: 'polea-lb', factor: 2.3,
    cuando: 'Si no hay mancuernas libres.',
    tecnica: 'Polea baja con cuerda y palmas mirándose; sube sin mover los codos y baja en 2 s.',
    claves: ['Codos quietos a los lados.', 'Palmas enfrentadas hasta arriba.'] },

  'jue-1': { anim: 'predicador-maquina', nombre: 'Curl predicador en máquina', corto: 'Predicador máquina', carga: 'polea-lb', factor: 1,
    cuando: 'Si el banco predicador está ocupado.',
    tecnica: 'Axilas pegadas al apoyo; baja hasta casi estirar el brazo controlando y sube sin despegar los codos.',
    claves: ['Asiento a la altura en la que la axila toca el borde.', 'No sueltes abajo: los últimos grados, despacio.'] },
  'jue-2': { nombre: 'Extensión de tríceps en polea alta con barra en V', corto: 'Extensión barra V', carga: 'polea-lb', fuente: 'dom-1b',
    cuando: 'Si la máquina de fondos está ocupada (como el 3 nov).',
    tecnica: 'Codos pegados al costado y quietos; empuja hasta estirar del todo y sube controlando hasta 90°.' },
  'jue-3a': { nombre: 'Curl en banco inclinado con mancuernas', corto: 'Curl inclinado', carga: 'mancuerna', fuente: 'mar-5',
    cuando: 'Si la polea está ocupada. Es el del martes.',
    tecnica: 'Banco a 45-60°, espalda apoyada y brazos colgando; sube girando la palma hacia arriba sin adelantar el codo.' },
  'jue-3b': { nombre: 'Extensión trasnuca en polea con cuerda', corto: 'Trasnuca cuerda', carga: 'polea-lb', fuente: 'lun-5',
    cuando: 'Si la polea del jueves está ocupada. Es la del lunes, a dos manos.', tecnica: TEC_TRASNUCA },
  'jue-4a': { nombre: 'Elevaciones laterales con mancuerna', corto: 'Laterales mancuerna', carga: 'mancuerna', fuente: 'lun-4',
    cuando: 'Si la polea está ocupada. Es la del lunes.',
    tecnica: 'Torso un poco inclinado hacia delante; sube con los codos por delante de las manos hasta la altura del hombro y baja en 2 s.' },
  'jue-4b': { anim: 'pajaros-mancuerna', nombre: 'Pájaros con mancuernas, pecho apoyado en banco inclinado', corto: 'Pájaros mancuerna', carga: 'mancuerna', factor: 0.16,
    cuando: 'Si la máquina está ocupada.',
    tecnica: 'Pecho contra un banco a 30-45° y brazos colgando; abre en arco hasta la altura del hombro con los codos un poco flexionados.',
    claves: ['Abre hacia los lados, no hacia atrás.', 'Poco peso: si das tirones, sobra.'] },

  'dom-1a': { anim: 'curl-barra', nombre: 'Curl con barra Z de pie', corto: 'Curl barra Z', carga: 'barra', fuente: 'jue-1',
    cuando: 'Si la polea está ocupada.',
    tecnica: 'De pie y agarre en la parte ancha de la barra Z; sube con los codos pegados al costado y baja en 2 s.',
    claves: ['Codos pegados y quietos.', 'Sin balancear la espalda.'] },
  'dom-1b': { nombre: 'Fondos en máquina para tríceps', corto: 'Fondos máquina', carga: 'polea-lb', fuente: 'jue-2',
    cuando: 'Si la polea alta está ocupada. Es la del jueves, aquí a 2 RIR.', tecnica: TEC_FONDOS },
  'dom-2': { anim: 'prensa-discos', nombre: 'Prensa inclinada de discos (45°)', corto: 'Prensa 45°', carga: 'discos', factor: 1.3,
    alias: ['prensa de piernas de discos', 'prensa de discos'],
    cuando: 'Si la prensa de siempre está ocupada.',
    tecnica: 'Pies a la anchura de los hombros en el centro de la plataforma; baja hasta 90° sin despegar la cadera y empuja sin bloquear las rodillas.',
    claves: ['La cadera no se despega del asiento.', 'Apunta solo los discos, sin el carro.'],
    kgNota: 'kg = discos que cargas, sin el carro' },
  'dom-6a': { anim: 'gemelos-pie', nombre: 'Gemelos de pie en máquina', corto: 'Gemelos de pie', carga: 'polea-lb', factor: 0.9,
    cuando: 'Si haces la prensa en otra máquina o está ocupada.',
    tecnica: 'Hombros bajo las almohadillas y la punta del pie en el borde; baja el talón del todo, pausa 1 s y sube con los dedos.',
    claves: ['Rodillas casi rectas y quietas.', 'Abajo, 1 s de estiramiento.'] },
  'dom-3': { anim: 'femoral-tumbado', nombre: 'Curl femoral tumbado', corto: 'Femoral tumbado', carga: 'polea-lb', factor: 0.75,
    cuando: 'Si la máquina de sentado está ocupada.',
    tecnica: 'Tumbado boca abajo con la rodilla justo fuera del banco; dobla hasta el máximo sin levantar la cadera y baja en 2 s.',
    claves: ['Cadera pegada al banco.', 'Baja en 2-3 s.'] },
  'dom-4': { anim: 'prensa-baja', nombre: 'Prensa con los pies bajos y juntos', corto: 'Prensa pies bajos', carga: 'polea-lb', fuente: 'dom-2', factor: 0.8,
    cuando: 'Si la máquina de extensión está ocupada. Pies bajos = más cuádriceps.',
    tecnica: 'Pies juntos en la parte baja de la plataforma; baja hasta donde la cadera no se despegue y empuja sin bloquear las rodillas.',
    claves: ['Pies juntos y abajo, talón apoyado.', 'Baja hasta donde la cadera no se despegue.'] },
  'dom-5': { anim: 'aductor-polea', nombre: 'Aductores en polea baja con tobillera', corto: 'Aductores polea', carga: 'polea-kg', factor: 0.3, porLado: true,
    cuando: 'Si la máquina está ocupada.',
    tecnica: 'De lado a la polea con la tobillera en la pierna de dentro; cruza la pierna por delante de la otra y vuelve despacio.',
    claves: ['Agárrate a la torre para no perder el equilibrio.', 'El tronco no se mueve.'] },
  'dom-6b': { anim: 'abductor-polea', nombre: 'Abducción en polea baja con tobillera', corto: 'Abducción polea', carga: 'polea-kg', factor: 0.25, porLado: true,
    cuando: 'Si la máquina está ocupada.',
    tecnica: 'De lado a la polea con la tobillera en la pierna de fuera; abre la pierna hacia el lado sin inclinar el tronco y vuelve en 2 s.',
    claves: ['Punta del pie al frente, no hacia fuera.', 'Tronco recto: no te inclines.'] },

  'alt-1': { nombre: 'Jalón al pecho agarre ancho', corto: 'Jalón ancho', carga: 'polea-lb', fuente: 'mar-1',
    cuando: 'Si las dominadas no salen o la barra está ocupada.',
    tecnica: 'Agarre algo más ancho que los hombros; saca pecho y baja la barra a la parte alta del pecho llevando los codos hacia los bolsillos.' },
  'alt-2': { anim: 'remo-maquina-vertical', nombre: 'Remo en máquina con apoyo en el pecho, asas verticales', corto: 'Remo máquina verticales', carga: 'polea-lb', fuente: 'mar-2', factor: 0.85,
    cuando: 'Si la polea baja está ocupada.', tecnica: TEC_VERTICALES,
    claves: ['El pecho no se despega del apoyo.', 'Piensa en llevar los codos al bolsillo.'] },
  'alt-3': { anim: 'press-hombro-maquina', nombre: 'Press de hombro en máquina', corto: 'Press hombro máquina', carga: 'polea-lb', factor: 1.6,
    cuando: 'Si no hay mancuernas o banco libre.',
    tecnica: 'Asas a la altura de las orejas y espalda pegada al respaldo; empuja hacia arriba sin bloquear los codos.',
    claves: ['Espalda pegada al respaldo.', 'No bloquees los codos arriba.'] },
  'alt-4a': { nombre: 'Curl en polea baja con barra Z', corto: 'Curl polea Z', carga: 'polea-lb', fuente: 'dom-1a',
    cuando: 'Si no hay mancuernas libres. Es el del domingo.',
    tecnica: 'De pie cerca de la polea y codos pegados al costado; sube hasta el pecho y baja en 2 s.' },
  'alt-4b': { nombre: 'Extensión trasnuca en polea con cuerda', corto: 'Trasnuca cuerda', carga: 'polea-lb', fuente: 'lun-5',
    cuando: 'Si prefieres la cabeza larga o la polea alta está ocupada. Es la del día de brazos.', tecnica: TEC_TRASNUCA }
};
for (const e of ejercicios) {
  const v = variantes[e.id];
  if (!v || e.retirado) continue;
  // Si la variante es un ejercicio que ya está en la rutina, hereda su figura, sus músculos y sus claves.
  const f = v.fuente && !v.anim ? ejercicios.find((x) => x.id === v.fuente) : undefined;
  e.variante = { id: `${e.id}v`, ...(f ? { anim: f.anim, musculos: f.musculos, claves: f.claves } : {}), ...v };
}


const dias: Dia[] = [
  // Rutina del 16 dic: frecuencia 2 en torso y un día solo de brazo.
  // Desde el 28 dic, una sola superserie: bayesiano + extensión sobre la cabeza (martes).
  { id: 'ta', color: 'var(--lun)', nombre: 'Lunes', corto: 'Lun', titulo: 'Pecho alto y espalda', cuentaSemanal: true,
    bloques: [['lun-1'], ['mar-1'], ['lun-3'], ['mar-2'], ['lun-4']] },
  { id: 'br', color: 'var(--mar)', nombre: 'Martes', corto: 'Mar', titulo: 'Brazos y hombro', cuentaSemanal: true,
    bloques: [['alt-3'], ['jue-1'], ['jue-2'], ['jue-3a', 'jue-3b'], ['mar-6']] },
  { id: 'tb', color: 'var(--jue)', nombre: 'Jueves', corto: 'Jue', titulo: 'Pecho, espalda y hombro', cuentaSemanal: true,
    bloques: [['lun-2'], ['mar-5'], ['mar-3'], ['mar-4'], ['lun-5'], ['jue-4a'], ['jue-4b']] },
  { id: 'pi', color: 'var(--dom)', nombre: 'Domingo', corto: 'Dom', titulo: 'Pierna y brazo', cuentaSemanal: true,
    bloques: [['dom-1a'], ['dom-1b'], ['dom-2'], ['dom-6a'], ['dom-3'], ['dom-4'], ['dom-5'], ['dom-6b']] },
  { id: 'alt', color: 'var(--alt)', nombre: 'Alternativo', corto: 'Alt', titulo: 'Día de partido, sin pierna', cuentaSemanal: false,
    bloques: [['alt-1'], ['alt-2'], ['alt-4a'], ['alt-4b']] },
  // Rutina hasta el 15 dic: solo para ver el historial tal como se hizo.
  { id: 'lun', color: 'var(--lun)', nombre: 'Lunes', corto: 'Lun', titulo: 'Pecho · hombro · tríceps', cuentaSemanal: false, retirado: '2026-12-16',
    bloques: [['lun-1'], ['lun-2'], ['lun-3'], ['lun-4'], ['lun-5'], ['lun-6']] },
  { id: 'mar', color: 'var(--mar)', nombre: 'Martes', corto: 'Mar', titulo: 'Espalda · bíceps', cuentaSemanal: false, retirado: '2026-12-16',
    bloques: [['mar-1'], ['mar-2'], ['mar-3'], ['mar-4'], ['mar-5'], ['mar-6']] },
  { id: 'jue', color: 'var(--jue)', nombre: 'Jueves', corto: 'Jue', titulo: 'Brazos · hombro', cuentaSemanal: false, retirado: '2026-12-16',
    bloques: [['jue-1'], ['jue-2'], ['jue-3a', 'jue-3b'], ['jue-4a', 'jue-4b']] },
  { id: 'dom', color: 'var(--dom)', nombre: 'Domingo', corto: 'Dom', titulo: 'Pierna · brazo', cuentaSemanal: false, retirado: '2026-12-16',
    bloques: [['dom-1a', 'dom-1b'], ['dom-2', 'dom-6a'], ['dom-3'], ['dom-4'], ['dom-5', 'dom-6b']] }
];


const cambios: Perfil['cambios'] = [
  { fecha: '2026-12-28', titulo: 'Fuera las superseries, menos la del bayesiano con tríceps',
    motivo: 'Lo pediste tú: no las haces. Cada ejercicio va suelto y con su descanso entero (60-120 s). La del martes se queda.' },
  { fecha: '2026-12-28', titulo: 'Trasnuca con cuerda: del martes al jueves',
    motivo: 'No la hiciste ninguno de los 2 martes y sin superserie no cabe. El jueves sustituye a la extensión en polea alta, que es casi la misma que haces el domingo. Tríceps: de 17 a 14 series por semana.' },
  { fecha: '2026-12-28', titulo: 'Domingo: gemelos a 3 series; aductores y abductores a 2',
    motivo: 'Sueltos ocupan más. Con las 27 series de antes te ibas a 1 h 25; con 24 se queda en unos 75 min.' },
  { fecha: '2026-12-16', titulo: 'Press militar al principio del día de brazos',
    motivo: 'Lo pediste tú. El martes es el día más corto (52 → 62 min); en el lunes pasaría de 1 h 15. Va a 2 RIR y 3 series para que el tríceps llegue casi entero a los fondos; la app descuenta ese cansancio en sus pesos. Sale del alternativo.' },
  { fecha: '2026-12-16', titulo: 'Rutina nueva: torso A, brazos, torso B y pierna',
    motivo: 'Pecho, espalda y hombro 2 veces por semana y un día solo de brazo. El brazo ya no llega cansado de pecho o espalda (tu nota: llegabas muy fatigado al tríceps del lunes).' },
  { fecha: '2026-12-16', titulo: 'Press plano en máquina: primero del jueves y a 4 series',
    motivo: 'Iba a la baja (15 dic: 47,5×7 y 45×8) porque llegabas tras 4 series de press inclinado. Fresco rinde más y el pecho pasa de 10 a 11 series.' },
  { fecha: '2026-12-16', titulo: 'Día de brazos en superseries bíceps + tríceps',
    motivo: '11 series de cada uno en unos 50 min. Alternar músculos opuestos no te quita reps y ahorra descansos. Bayesiano y extensión sobre la cabeza, a 4 series.' },
  { fecha: '2026-12-16', titulo: 'Curl inclinado tras el press; extensión en polea tras la espalda',
    motivo: 'Bíceps después de pecho y tríceps después de espalda: cada uno llega sin el cansancio de su día.' },
  { fecha: '2026-12-16', titulo: 'Alternativo: fuera el press francés',
    motivo: 'No lo haces. En su lugar, extensión en polea alta con cuerda (o trasnuca con cuerda como variante).' },
  { fecha: '2026-12-16', titulo: 'Pesos autorregulados',
    motivo: 'El peso sale de tus 3 últimas sesiones y del orden del día, no solo de la última. Si una serie se te cae del rango, baja; si te sobran reps en todas, sube un escalón.' },
  { fecha: '2026-11-17', titulo: 'Fuera el face pull del martes; pájaros del jueves a 4 series',
    motivo: 'No lo hiciste ninguno de los 4 martes. Los pájaros van en superserie con 4 series de laterales: la 4.ª no añade tiempo.' },
  { fecha: '2026-11-17', titulo: 'Fuera el curl femoral del jueves',
    motivo: '0 de 3 jueves. El domingo ya lleva 4 series de femoral y el jueves queda solo para brazo y hombro (~10 min menos).' },
  { fecha: '2026-11-17', titulo: 'Gemelos a la prensa, justo después de cada serie',
    motivo: 'Nunca los apuntaste al final del domingo. En la prensa no esperas máquina y no se quedan para el final.' },
  { fecha: '2026-11-17', titulo: 'Aductores y abductores en superserie',
    motivo: 'Se saltaron el 8 nov. Juntos ahorran unos 5 min; suelen ser la misma máquina con dos modos.' },
  { fecha: '2026-11-17', titulo: 'Alternativo: remo con barra de pie → remo en polea baja supino',
    motivo: 'El remo de pie aguanta la bisagra de cadera con carga, que tienes vetada. Mismo músculo, sentado.' },
  { fecha: '2026-11-17', titulo: 'Sin bajadas en los ejercicios a 2 RIR',
    motivo: 'En martillo y curl inclinado acababas con bajadas. La app ya no las ofrece en los ejercicios a 2 RIR.' },
  { fecha: '2026-11-17', titulo: 'Subidas de peso con control de salto',
    motivo: 'Si el siguiente peso es un salto grande (p. ej. 10 → 12 kg en martillo), primero subes reps hasta 3 por encima del rango. Así no vuelves a quedarte en 6 con bajada.' }
];

export const perfil: Perfil = {
  id: 'rodrigo',
  nombre: 'Rodrigo',
  ejercicios,
  dias,
  ordenSemana: ['ta', 'br', 'tb', 'pi'],
  // El alternativo cuenta como pierna; los días de la rutina anterior, como su equivalente nuevo.
  equivalencias: { alt: 'pi', lun: 'ta', mar: 'tb', jue: 'br', dom: 'pi' },
  cambios,
  reglas: [
    'Un solo peso para todas las series. Las series por debajo del 75 % del peso máximo cuentan como calentamiento y las reps de las bajadas no cuentan.',
    'El peso sale de tus 3 últimas sesiones comparables (55/30/15 %), no solo de la última: un mal día no hunde el plan; dos seguidos, sí lo bajan.',
    'Cada ejercicio aprende cuánto pierdes de una serie a la siguiente y elige el peso con el que todas caen en el rango, con 1 rep de margen en la última. Quedarse corto pesa el doble que pasarse.',
    'Orden: −1,5 % por cada serie previa que cansa el mismo músculo (la mitad si es secundario), hasta −15 %. Si cambia el orden, el peso se corrige.',
    'Subes como mucho un escalón por sesión. Si con tu peso todo entra en el rango, mismo peso y una rep más por serie. Si el siguiente escalón es un salto grande (más del 10 %), antes subes reps hasta que ese peso ya entre en el rango (como mucho 20).',
    'Press inclinado: 1.ª serie pesada; la 2.ª igual si la 1.ª llega a 8; las demás, un escalón menos o los que hagan falta para quedarse en 6-10. La 1.ª sube al hacer 10 limpias.',
    'Sin ayuda en el press: un escalón menos, el mismo peso en todas y hasta 12 reps. Ese día no baja el peso del próximo.',
    'Sin fuerzas o molestia: si ese día sale peor, no cuenta para bajar peso.',
    'Cada gimnasio lleva sus pesos y su historial en poleas y máquinas. Mancuernas, barras y peso corporal valen en cualquiera. Si un peso no existe en ese gimnasio, busca el más parecido que deje las series en el rango.',
    'Máquinas sin kg: se apuntan por agujeros, contando desde arriba. Suben de agujero con las mismas reglas.',
    'Durante la sesión, si una serie se queda corta o te sobran reps, la app propone el peso de las siguientes.',
    'Descarga: si en 2 sesiones seguidas bajas en 2 o más ejercicios. Si dos lunes seguidos bajas en el press inclinado, avisa para quitar el tríceps del domingo.'
  ],

  historial: historial as unknown as Sesion[],
  verificacion: { sesiones: 13, series: 244 },
  gimnasios: [
    { id: 'montoto', nombre: 'Basic-Fit Luis Montoto', corto: 'Montoto',
      // Las poleas "en kg" son la misma pila de 10 lb con media placa (tus registros: 9, 11,5, 14, 16,5, 18, 20,5, 23).
      escalones: { 'polea-kg': [4.5, 7, 9, 11.5, 14, 16.5, 18, 20.5, 23, 25, 27, 29.5, 32, 34.5, 36, 38.5, 41, 43.5, 45, 47.5, 50, 52.5, 54.5, 57, 59, 61.5, 64] },
      nota: 'Poleas y máquinas de 4,5 en 4,5 kg con media placa.' },
    { id: 'cabra', nombre: 'Gimnasio de Cabra', corto: 'Cabra',
      // De tus sesiones del 4 al 28 dic.
      escalones: { mancuerna: DE_2_5, 'polea-lb': PILA_10LB, 'polea-kg': PILA_10LB },
      sinKg: ['lun-2', 'lun-3', 'mar-3'],
      nota: 'Mancuernas de 2,5 en 2,5. Poleas de 4,5 en 4,5 kg. Press plano, aperturas y remo en máquina: por agujeros.' },
    { id: 'sevilla', nombre: 'Basic-Fit Sevilla (el otro)', corto: 'Sevilla' },
    { id: 'otro', nombre: 'Otro gimnasio', corto: 'Otro' }
  ],
  gymPorDefecto: 'montoto',
  pesoCorporal: 72,
  pesosIniciales: { mancuerna: 10, 'polea-lb': 32, 'polea-kg': 20, barra: 20 },
  medidasIniciales: [{ fecha: '2026-10-01', peso: 72 }],
  revisionMedidas: '2026-11-26',
  textoMedidas: 'Tocaban el 26 nov. Brazo contraído, cintura a la altura del ombligo, peso en ayunas.',
  molestias: ['Muñeca izq.', 'Hombro', 'Codo', 'Lumbar', 'Rodilla'],
  destacado: { id: 'lun-1', sub: 'Estancado en 26 kg desde febrero hasta el 9 nov' },
  grupo: { titulo: 'Brazos', ids: ['jue-1', 'mar-5', 'jue-3a', 'mar-6', 'dom-1a', 'jue-2', 'lun-5', 'jue-3b', 'lun-6', 'dom-1b'] },
  informe: 'Rodrigo, 1,81 m. Objetivo: músculo y fuerza, prioridad brazos. Rutina: torso A (lun), brazos (mar), torso B (jue), pierna + brazo (dom).',
  reglaLunes: true
};
