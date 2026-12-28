import type { VNode } from 'preact';
import { desde, type Articulaciones, type ArticulacionesF, type P, type PoseFrente, type PoseLado } from './figura';

export type Resalte = 'brazo-del' | 'brazo-tras' | 'antebrazo' | 'pecho' | 'espalda' | 'hombro' | 'muslo-del' | 'muslo-tras' | 'gemelo' | 'gluteo' | 'abdomen';
export type ResalteF = 'hombro' | 'pecho' | 'dorsal' | 'aductor' | 'aductor-i' | 'gluteo-lado' | 'gluteo-i' | 'abdomen';

export interface DefLado {
  vista: 'lado';
  A: PoseLado;
  B: PoseLado;
  musculo: Resalte[];
  fondo?: (j: Articulaciones) => VNode;
  /** Entre el cuerpo y el brazo cercano (apoyos del brazo). */
  medio?: (j: Articulaciones) => VNode;
  frente?: (j: Articulaciones) => VNode;
  /** Un solo brazo (ejercicios unilaterales). */
  unBrazo?: boolean;
}
export interface DefFrente {
  vista: 'frente';
  sinSuelo?: boolean;
  A: PoseFrente;
  B: PoseFrente;
  musculo: ResalteF[];
  espalda?: boolean;
  fondo?: (j: ArticulacionesF) => VNode;
  frente?: (j: ArticulacionesF) => VNode;
}
export type DefAnim = DefLado | DefFrente;

const SUELO = 177;

// ── Piezas de equipo ──
const Suelo = () => <line class="eq-suelo" x1="8" y1={SUELO + 1.5} x2="232" y2={SUELO + 1.5} />;
const Pad = ({ a, b, w = 7 }: { a: P; b: P; w?: number }) => <line class="eq" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke-width={w} />;
const Pata = ({ x, y }: { x: number; y: number }) => <line class="eq-fino" x1={x} y1={y} x2={x} y2={SUELO} />;
const Cable = ({ de, a }: { de: P; a: P }) => (
  <g>
    <line class="cable" x1={de[0]} y1={de[1]} x2={a[0]} y2={a[1]} />
    <circle class="eq" cx={de[0]} cy={de[1]} r="4" />
  </g>
);
const Torre = ({ x, y = 12 }: { x: number; y?: number }) => <rect class="eq-suave" x={x - 7} y={y} width="14" height={SUELO - y} rx="3" />;
const Disco = ({ m, r = 6.5 }: { m: P; r?: number }) => (
  <g>
    <circle class="eq" cx={m[0]} cy={m[1]} r={r} />
    <circle class="eq-hueco" cx={m[0]} cy={m[1]} r={r * 0.35} />
  </g>
);
const Mancuerna = ({ m, ang }: { m: P; ang: number }) => {
  // Mancuerna de perfil (agarre neutro): barra perpendicular al antebrazo.
  const a = desde(m, ang + 90, 8);
  const b = desde(m, ang - 90, 8);
  return (
    <g>
      <line class="eq" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke-width="3" />
      <line class="eq" x1={desde(a, ang + 90, 2)[0]} y1={desde(a, ang + 90, 2)[1]} x2={desde(a, ang - 90, 3)[0]} y2={desde(a, ang - 90, 3)[1]} stroke-width="9" />
      <line class="eq" x1={desde(b, ang - 90, 2)[0]} y1={desde(b, ang - 90, 2)[1]} x2={desde(b, ang + 90, 3)[0]} y2={desde(b, ang + 90, 3)[1]} stroke-width="9" />
    </g>
  );
};
const Asa = ({ m }: { m: P }) => <circle class="eq" cx={m[0]} cy={m[1]} r="3.5" />;
const Palanca = ({ de, a, w = 5 }: { de: P; a: P; w?: number }) => (
  <g>
    <line class="eq" x1={de[0]} y1={de[1]} x2={a[0]} y2={a[1]} stroke-width={w} />
    <circle class="eq" cx={de[0]} cy={de[1]} r="4.5" />
  </g>
);
const Rodillo = ({ m }: { m: P }) => <circle class="eq" cx={m[0]} cy={m[1]} r="6" />;
const Asiento = ({ x1, x2, y }: { x1: number; x2: number; y: number }) => (
  <g>
    <Pad a={[x1, y]} b={[x2, y]} />
    <Pata x={(x1 + x2) / 2} y={y} />
  </g>
);

const Prensa = () => (
  <g>
    <Pad a={[78, 150]} b={[28, 122]} w={8} />
    <line class="eq-suave-l" x1="112" y1="124" x2="210" y2="42" />
    <Pata x={60} y={146} />
  </g>
);

// Piernas de pie (normal y adelantada)
const DE_PIE = { m: 90, t: 90, p: 0 } as const;

// ── Definiciones ──
const curlDePie = (extra: Partial<DefLado> = {}): DefLado => ({
  vista: 'lado',
  A: { cadera: [116, 96], tronco: -90, brazo: { h: 92, c: 86 }, pierna: DE_PIE },
  B: { cadera: [116, 96], tronco: -90, brazo: { h: 96, c: -62 }, pierna: DE_PIE },
  musculo: ['brazo-del'],
  ...extra
});

export const ANIMACIONES: Record<string, DefAnim> = {
  'press-inclinado': {
    vista: 'lado',
    A: { cadera: [146, 128], tronco: -150, cabeza: -6, brazo: { codo: [100, 124], mano: [108, 98] }, pierna: { m: 15, t: 90, p: 0 } },
    B: { cadera: [146, 128], tronco: -150, cabeza: -6, brazo: { codo: [108, 77], mano: [112, 50] }, pierna: { m: 15, t: 90, p: 0 } },
    musculo: ['pecho', 'hombro'],
    fondo: () => (
      <g>
        <Pad a={[154, 139]} b={[80, 96]} />
        <Pad a={[150, 139]} b={[186, 139]} />
        <Pata x={170} y={139} />
        <Pata x={98} y={106} />
      </g>
    ),
    frente: (j) => <Disco m={j.mano} r={6.5} />
  },
  'press-maquina': {
    vista: 'lado',
    A: { cadera: [104, 128], tronco: -95, brazo: { codo: [76, 88], mano: [101, 84] }, pierna: { m: 5, t: 92, p: 0 } },
    B: { cadera: [104, 128], tronco: -95, brazo: { codo: [128, 82], mano: [155, 82] }, pierna: { m: 5, t: 92, p: 0 } },
    musculo: ['pecho', 'hombro'],
    fondo: (j) => (
      <g>
        <Pad a={[88, 136]} b={[82, 62]} w={8} />
        <Asiento x1={84} x2={124} y={137} />
        <Palanca de={[164, 12]} a={j.mano} w={4} />
      </g>
    ),
    frente: (j) => <Asa m={j.mano} />
  },
  aperturas: {
    vista: 'frente',
    A: { cx: 120, cadera: 126, bi: { codo: [72, 70], mano: [48, 72] }, sentado: { abre: 8 } },
    B: { cx: 120, cadera: 126, bi: { codo: [94, 76], mano: [113, 80] }, sentado: { abre: 8 } },
    musculo: ['pecho'],
    fondo: () => (
      <g>
        <rect class="eq-suave" x="96" y="44" width="48" height="96" rx="6" />
        <line class="eq-fino" x1="40" y1="30" x2="200" y2="30" />
      </g>
    ),
    frente: (j) => (
      <g>
        <Pad a={[j.manoI[0], j.manoI[1] - 9]} b={[j.manoI[0], j.manoI[1] + 9]} w={5} />
        <Pad a={[j.manoD[0], j.manoD[1] - 9]} b={[j.manoD[0], j.manoD[1] + 9]} w={5} />
      </g>
    )
  },
  laterales: {
    vista: 'frente',
    A: { cx: 120, cadera: 100, bi: { a: 10, c: 16 } },
    B: { cx: 120, cadera: 100, bi: { a: 84, c: 92 } },
    musculo: ['hombro'],
    frente: (j) => (
      <g>
        <Disco m={j.manoI} r={5.5} />
        <Disco m={j.manoD} r={5.5} />
      </g>
    )
  },
  'laterales-polea': {
    vista: 'frente',
    A: { cx: 120, cadera: 100, bi: { a: 70, c: 84 }, bd: { a: -12, c: -24 } },
    B: { cx: 120, cadera: 100, bi: { a: 70, c: 84 }, bd: { a: 84, c: 90 } },
    musculo: ['hombro'],
    fondo: () => <Torre x={40} />,
    frente: (j) => (
      <g>
        <Cable de={[44, 170]} a={j.manoD} />
        <Asa m={j.manoD} />
        <Asa m={j.manoI} />
      </g>
    )
  },
  trasnuca: {
    vista: 'lado',
    A: { cadera: [122, 98], tronco: -68, cabeza: 8, brazo: { h: -52, c: -238 }, pierna: { m: 72, t: 96, p: 0 }, pierna2: { m: 112, t: 100, p: 0 } },
    B: { cadera: [122, 98], tronco: -68, cabeza: 8, brazo: { h: -46, c: -40 }, pierna: { m: 72, t: 96, p: 0 }, pierna2: { m: 112, t: 100, p: 0 } },
    musculo: ['brazo-tras'],
    fondo: () => <Torre x={30} />,
    frente: (j) => (
      <g>
        <Cable de={[34, 54]} a={j.mano} />
        <Asa m={j.mano} />
      </g>
    )
  },
  pushdown: {
    vista: 'lado',
    A: { cadera: [112, 96], tronco: -82, brazo: { h: 96, c: -22 }, pierna: { m: 86, t: 94, p: 0 }, pierna2: { m: 98, t: 92, p: 0 } },
    B: { cadera: [112, 96], tronco: -82, brazo: { h: 94, c: 88 }, pierna: { m: 86, t: 94, p: 0 }, pierna2: { m: 98, t: 92, p: 0 } },
    musculo: ['brazo-tras'],
    fondo: () => <Torre x={192} />,
    frente: (j) => (
      <g>
        <Cable de={[188, 22]} a={j.mano} />
        <Asa m={j.mano} />
      </g>
    )
  },
  jalon: {
    vista: 'frente',
    A: { cx: 120, cadera: 124, bi: { mano: [78, 22], flex: 1 }, sentado: { abre: 6 } },
    B: { cx: 120, cadera: 124, bi: { mano: [84, 72], flex: 1 }, sentado: { abre: 6 } },
    musculo: ['dorsal'],
    fondo: (j) => (
      <g>
        <line class="eq-fino" x1="120" y1="4" x2="120" y2={j.manoI[1]} />
        <circle class="eq" cx="120" cy="6" r="4" />
        <Pad a={[92, 140]} b={[148, 140]} />
        <Pata x={120} y={140} />
      </g>
    ),
    frente: (j) => (
      <g>
        <Pad a={[j.manoI[0] - 12, j.manoI[1] + 2]} b={[j.manoD[0] + 12, j.manoD[1] + 2]} w={4} />
        <Pad a={[96, 128]} b={[144, 128]} w={6} />
      </g>
    )
  },
  'remo-polea': {
    vista: 'lado',
    A: { cadera: [78, 142], tronco: -84, brazo: { mano: [134, 108], flex: 1 }, pierna: { pie: [146, 152], flex: -1, p: -78 } },
    B: { cadera: [78, 142], tronco: -92, brazo: { mano: [96, 116], flex: 1 }, pierna: { pie: [146, 152], flex: -1, p: -78 } },
    musculo: ['espalda', 'brazo-del'],
    fondo: () => (
      <g>
        <Pad a={[52, 150]} b={[112, 150]} />
        <Pata x={60} y={150} />
        <Pata x={104} y={150} />
        <rect class="eq-suave" x="150" y="128" width="14" height="49" rx="3" />
      </g>
    ),
    frente: (j) => (
      <g>
        <Cable de={[164, 120]} a={j.mano} />
        <Asa m={j.mano} />
      </g>
    )
  },
  'remo-maquina': {
    vista: 'lado',
    A: { cadera: [90, 128], tronco: -62, brazo: { mano: [158, 104], flex: 1 }, pierna: { m: 15, t: 92, p: 0 } },
    B: { cadera: [90, 128], tronco: -62, brazo: { mano: [128, 100], flex: 1 }, pierna: { m: 15, t: 92, p: 0 } },
    musculo: ['espalda', 'hombro'],
    fondo: () => (
      <g>
        <Asiento x1={66} x2={104} y={138} />
        <line class="eq-fino" x1="122" y1="112" x2="122" y2={SUELO} />
      </g>
    ),
    medio: () => <Pad a={[112, 118]} b={[124, 97]} w={9} />,
    frente: (j) => (
      <g>
        <Palanca de={[172, 36]} a={j.mano} w={4} />
        <Asa m={j.mano} />
      </g>
    )
  },
  pullover: {
    vista: 'lado',
    A: { cadera: [108, 96], tronco: -74, brazo: { h: -58, c: -48 }, pierna: DE_PIE },
    B: { cadera: [108, 96], tronco: -74, brazo: { h: 96, c: 104 }, pierna: DE_PIE },
    musculo: ['espalda'],
    fondo: () => <Torre x={200} />,
    frente: (j) => (
      <g>
        <Cable de={[196, 16]} a={j.mano} />
        <Asa m={j.mano} />
      </g>
    )
  },
  'curl-inclinado': {
    vista: 'lado',
    A: { cadera: [112, 134], tronco: -122, cabeza: 6, brazo: { h: 92, c: 88 }, pierna: { m: 6, t: 86, p: 0 } },
    B: { cadera: [112, 134], tronco: -122, cabeza: 6, brazo: { h: 96, c: -50 }, pierna: { m: 6, t: 86, p: 0 } },
    musculo: ['brazo-del'],
    fondo: () => (
      <g>
        <Pad a={[102, 141]} b={[70, 88]} w={8} />
        <Pad a={[100, 144]} b={[146, 144]} />
        <Pata x={128} y={144} />
        <Pata x={90} y={120} />
      </g>
    ),
    frente: (j) => <Disco m={j.mano} r={6} />
  },
  'curl-martillo': curlDePie({ frente: (j) => <Mancuerna m={j.mano} ang={j.angAntebrazo} /> }),
  'curl-de-pie': curlDePie({
    A: { cadera: [116, 96], tronco: -90, brazo: { h: 92, c: 86 }, brazo2: { h: 92, c: 88 }, pierna: DE_PIE },
    B: { cadera: [116, 96], tronco: -90, brazo: { h: 96, c: -62 }, brazo2: { h: 92, c: 88 }, pierna: DE_PIE },
    frente: (j) => <Disco m={j.mano} r={6} />
  }),
  'curl-polea': curlDePie({
    fondo: () => <Torre x={196} />,
    frente: (j) => (
      <g>
        <Cable de={[192, 168]} a={j.mano} />
        <Asa m={j.mano} />
      </g>
    )
  }),
  'face-pull': {
    vista: 'lado',
    A: { cadera: [104, 96], tronco: -94, brazo: { mano: [158, 40], flex: 1 }, pierna: { m: 84, t: 92, p: 0 }, pierna2: { m: 100, t: 92, p: 0 } },
    B: { cadera: [104, 96], tronco: -94, brazo: { mano: [124, 34], flex: -1 }, pierna: { m: 84, t: 92, p: 0 }, pierna2: { m: 100, t: 92, p: 0 } },
    musculo: ['hombro', 'espalda'],
    fondo: () => <Torre x={200} />,
    frente: (j) => (
      <g>
        <Cable de={[196, 38]} a={j.mano} />
        <Asa m={j.mano} />
      </g>
    )
  },
  predicador: {
    vista: 'lado',
    A: { cadera: [92, 132], tronco: -80, brazo: { h: 52, c: 62 }, pierna: { m: 8, t: 88, p: 0 } },
    B: { cadera: [92, 132], tronco: -80, brazo: { h: 52, c: -78 }, pierna: { m: 8, t: 88, p: 0 } },
    musculo: ['brazo-del'],
    fondo: () => <Asiento x1={74} x2={110} y={142} />,
    medio: (j) => {
      const a = desde(j.hombro, 52 + 90, 0);
      const pa = desde(desde(a, 142, 9), 52, 6);
      const pb = desde(desde(j.codo, 142, 9), 52, 8);
      return (
        <g>
          <Pad a={pa} b={pb} w={11} />
          <line class="eq-fino" x1={pb[0] - 4} y1={pb[1]} x2={pb[0] - 4} y2={SUELO} />
        </g>
      );
    },
    frente: (j) => <Disco m={j.mano} r={6} />
  },
  fondos: {
    vista: 'lado',
    A: { cadera: [108, 128], tronco: -90, brazo: { mano: [116, 100], flex: 1 }, pierna: { m: 4, t: 92, p: 0 } },
    B: { cadera: [108, 128], tronco: -90, brazo: { mano: [112, 128], flex: 1 }, pierna: { m: 4, t: 92, p: 0 } },
    musculo: ['brazo-tras'],
    fondo: () => (
      <g>
        <Pad a={[92, 136]} b={[88, 64]} w={8} />
        <Asiento x1={88} x2={126} y={137} />
      </g>
    ),
    frente: (j) => (
      <g>
        <Pad a={[j.mano[0] - 2, j.mano[1] - 7]} b={[j.mano[0] + 3, j.mano[1] + 7]} w={5} />
        <line class="eq-fino" x1={j.mano[0] + 3} y1={j.mano[1] + 7} x2={j.mano[0] + 30} y2={j.mano[1] + 18} />
      </g>
    )
  },
  bayesiano: {
    vista: 'lado',
    A: { cadera: [126, 96], tronco: -86, brazo: { h: 104, c: 108 }, pierna: { m: 76, t: 96, p: 0 }, pierna2: { m: 108, t: 98, p: 0 } },
    B: { cadera: [126, 96], tronco: -86, brazo: { h: 104, c: -46 }, pierna: { m: 76, t: 96, p: 0 }, pierna2: { m: 108, t: 98, p: 0 } },
    musculo: ['brazo-del'],
    unBrazo: true,
    fondo: () => <Torre x={30} />,
    frente: (j) => (
      <g>
        <Cable de={[34, 166]} a={j.mano} />
        <Asa m={j.mano} />
      </g>
    )
  },
  'extension-cabeza': {
    vista: 'lado',
    A: { cadera: [126, 96], tronco: -86, brazo: { h: -96, c: -256 }, pierna: { m: 78, t: 94, p: 0 }, pierna2: { m: 106, t: 96, p: 0 } },
    B: { cadera: [126, 96], tronco: -86, brazo: { h: -96, c: -92 }, pierna: { m: 78, t: 94, p: 0 }, pierna2: { m: 106, t: 96, p: 0 } },
    musculo: ['brazo-tras'],
    unBrazo: true,
    fondo: () => <Torre x={30} />,
    frente: (j) => (
      <g>
        <Cable de={[34, 166]} a={j.mano} />
        <Asa m={j.mano} />
      </g>
    )
  },
  pajaros: {
    vista: 'frente',
    espalda: true,
    A: { cx: 120, cadera: 126, bi: { codo: [96, 78], mano: [114, 82] }, sentado: { abre: 8 } },
    B: { cx: 120, cadera: 126, bi: { codo: [72, 72], mano: [46, 74] }, sentado: { abre: 8 } },
    musculo: ['hombro'],
    fondo: () => <line class="eq-fino" x1="40" y1="30" x2="200" y2="30" />,
    frente: (j) => (
      <g>
        <Pad a={[j.manoI[0], j.manoI[1] - 9]} b={[j.manoI[0], j.manoI[1] + 9]} w={5} />
        <Pad a={[j.manoD[0], j.manoD[1] - 9]} b={[j.manoD[0], j.manoD[1] + 9]} w={5} />
      </g>
    )
  },
  femoral: {
    vista: 'lado',
    A: { cadera: [96, 120], tronco: -74, brazo: { h: 84, c: 40 }, pierna: { m: 0, t: -4, p: -70 } },
    B: { cadera: [96, 120], tronco: -74, brazo: { h: 84, c: 40 }, pierna: { m: 0, t: 104, p: -10 } },
    musculo: ['muslo-tras'],
    fondo: () => (
      <g>
        <Asiento x1={72} x2={130} y={130} />
        <Pad a={[78, 128]} b={[66, 70]} w={8} />
      </g>
    ),
    frente: (j) => (
      <g>
        <Pad a={[116, 110]} b={[142, 110]} w={6} />
        <Palanca de={[136, 120]} a={desde(j.tobillo, j.angPierna + 90, 7)} w={4} />
        <Rodillo m={desde(j.tobillo, j.angPierna + 90, 7)} />
      </g>
    )
  },
  'extension-cuadriceps': {
    vista: 'lado',
    A: { cadera: [96, 120], tronco: -98, brazo: { h: 84, c: 40 }, pierna: { m: 0, t: 92, p: 0 } },
    B: { cadera: [96, 120], tronco: -98, brazo: { h: 84, c: 40 }, pierna: { m: 0, t: -6, p: -86 } },
    musculo: ['muslo-del'],
    fondo: () => (
      <g>
        <Asiento x1={70} x2={136} y={130} />
        <Pad a={[74, 128]} b={[68, 66]} w={8} />
      </g>
    ),
    frente: (j) => (
      <g>
        <Palanca de={[136, 124]} a={desde(j.tobillo, j.angPierna - 90, 7)} w={4} />
        <Rodillo m={desde(j.tobillo, j.angPierna - 90, 7)} />
      </g>
    )
  },
  prensa: {
    vista: 'lado',
    A: { cadera: [70, 140], tronco: -150, cabeza: 10, brazo: { h: 70, c: 20 }, pierna: { pie: [106, 104], flex: -1, p: -130 } },
    B: { cadera: [70, 140], tronco: -150, cabeza: 10, brazo: { h: 70, c: 20 }, pierna: { pie: [126, 87], flex: -1, p: -130 } },
    musculo: ['muslo-del', 'gluteo'],
    fondo: () => <Prensa />,
    frente: (j) => {
      const c = desde([(j.tobillo[0] + j.punta[0]) / 2, (j.tobillo[1] + j.punta[1]) / 2], -40, 5);
      return <Pad a={desde(c, -130, 18)} b={desde(c, 50, 16)} w={6} />;
    }
  },
  gemelos: {
    vista: 'lado',
    A: { cadera: [70, 140], tronco: -150, cabeza: 10, brazo: { h: 70, c: 20 }, pierna: { m: -38, t: -40, p: -158 } },
    B: { cadera: [70, 140], tronco: -150, cabeza: 10, brazo: { h: 70, c: 20 }, pierna: { m: -38, t: -40, p: -78 } },
    musculo: ['gemelo'],
    fondo: () => <Prensa />,
    frente: (j) => {
      const c = desde(j.punta, -40, 3);
      return <Pad a={desde(c, 50, 3)} b={desde(c, -130, 28)} w={6} />;
    }
  },
  aductores: {
    vista: 'frente',
    A: { cx: 120, cadera: 120, bi: { a: 26, c: 12 }, sentado: { abre: 34 } },
    B: { cx: 120, cadera: 120, bi: { a: 26, c: 12 }, sentado: { abre: 2 } },
    musculo: ['aductor'],
    fondo: () => <rect class="eq-suave" x="96" y="40" width="48" height="92" rx="6" />,
    frente: (j) => (
      <g>
        <Pad a={[j.rodillaI[0] + 6, j.rodillaI[1] - 4]} b={[j.rodillaI[0] + 6, j.rodillaI[1] + 18]} w={6} />
        <Pad a={[j.rodillaD[0] - 6, j.rodillaD[1] - 4]} b={[j.rodillaD[0] - 6, j.rodillaD[1] + 18]} w={6} />
      </g>
    )
  },
  abductores: {
    vista: 'frente',
    A: { cx: 120, cadera: 120, bi: { a: 26, c: 12 }, sentado: { abre: 2 } },
    B: { cx: 120, cadera: 120, bi: { a: 26, c: 12 }, sentado: { abre: 34 } },
    musculo: ['gluteo-lado'],
    fondo: () => <rect class="eq-suave" x="96" y="40" width="48" height="92" rx="6" />,
    frente: (j) => (
      <g>
        <Pad a={[j.rodillaI[0] - 7, j.rodillaI[1] - 4]} b={[j.rodillaI[0] - 7, j.rodillaI[1] + 18]} w={6} />
        <Pad a={[j.rodillaD[0] + 7, j.rodillaD[1] - 4]} b={[j.rodillaD[0] + 7, j.rodillaD[1] + 18]} w={6} />
      </g>
    )
  },
  dominadas: {
    vista: 'frente',
    sinSuelo: true,
    A: { cx: 120, cadera: 106, bi: { mano: [80, 0], flex: 1 }, colgado: true },
    B: { cx: 120, cadera: 70, bi: { mano: [80, 0], flex: 1 }, colgado: true },
    musculo: ['dorsal'],
    fondo: () => <line class="eq" x1="40" y1="-2" x2="200" y2="-2" stroke-width="5" />
  },
  'press-militar': {
    vista: 'lado',
    A: { cadera: [104, 130], tronco: -90, brazo: { codo: [96, 96], mano: [100, 70] }, pierna: { m: 4, t: 92, p: 0 } },
    B: { cadera: [104, 130], tronco: -90, brazo: { codo: [106, 50], mano: [108, 22] }, pierna: { m: 4, t: 92, p: 0 } },
    musculo: ['hombro'],
    fondo: () => (
      <g>
        <Pad a={[90, 138]} b={[86, 60]} w={8} />
        <Asiento x1={86} x2={126} y={139} />
      </g>
    ),
    frente: (j) => <Disco m={j.mano} r={6} />
  },
  crunch: {
    vista: 'lado',
    A: { cadera: [124, 166], tronco: 180, cabeza: 0, brazo: { h: -8, c: -6 }, pierna: { m: -52, t: 58, p: 0 } },
    B: { cadera: [124, 166], tronco: 212, cabeza: -14, brazo: { h: -18, c: -16 }, pierna: { m: -52, t: 58, p: 0 } },
    musculo: ['abdomen'],
    fondo: () => <Pad a={[36, 176]} b={[196, 176]} w={4} />
  },
  hack: {
    vista: 'lado',
    A: { cadera: [140, 120], tronco: -112, cabeza: 8, brazo: { h: 70, c: -84 }, pierna: { pie: [160, 166], flex: 1, p: -12 } },
    B: { cadera: [130, 94], tronco: -112, cabeza: 8, brazo: { h: 70, c: -84 }, pierna: { pie: [160, 166], flex: 1, p: -12 } },
    musculo: ['muslo-del', 'gluteo'],
    fondo: (j) => (
      <g>
        <line class="eq-suave-l" x1="152" y1="150" x2="92" y2="0" />
        <Pad a={desde(desde(j.cadera, 158, 11), 68, 8)} b={desde(desde(j.hombro, 158, 11), -112, 8)} w={8} />
        <Pad a={[146, 172]} b={[184, 162]} w={6} />
      </g>
    )
  },
  rumano: {
    vista: 'lado',
    A: { cadera: [100, 100], tronco: -14, cabeza: -10, brazo: { h: 92, c: 90 }, pierna: { pie: [116, 174], flex: -1, p: 0 } },
    B: { cadera: [114, 96], tronco: -90, cabeza: 0, brazo: { h: 92, c: 90 }, pierna: { pie: [116, 174], flex: -1, p: 0 } },
    musculo: ['muslo-tras', 'gluteo'],
    frente: (j) => <Disco m={j.mano} r={6} />
  },
  hiperextension: {
    vista: 'lado',
    A: { cadera: [122, 92], tronco: 78, cabeza: -18, brazo: { h: 238, c: 93 }, pierna: { m: 135, t: 135, p: 100 } },
    B: { cadera: [122, 92], tronco: -42, cabeza: 0, brazo: { h: 118, c: -27 }, pierna: { m: 135, t: 135, p: 100 } },
    musculo: ['gluteo', 'muslo-tras'],
    fondo: () => (
      <g>
        <Pad a={[123, 108]} b={[138, 93]} w={10} />
        <line class="eq-fino" x1="131" y1="101" x2="131" y2={SUELO} />
        <line class="eq-fino" x1="131" y1="150" x2="64" y2="160" />
        <Pad a={[58, 160]} b={[70, 146]} w={6} />
        <line class="eq-fino" x1="64" y1="153" x2="64" y2={SUELO} />
      </g>
    )
  },
  'remo-mancuerna': {
    vista: 'lado',
    A: { cadera: [100, 98], tronco: -4, cabeza: -6, brazo: { h: 90, c: 90 }, brazo2: { mano: [154, 140], flex: 1 }, pierna: { pie: [104, 174], flex: -1, p: 0 }, pierna2: { m: 90, t: 180, p: 180 } },
    B: { cadera: [100, 98], tronco: -4, cabeza: -6, brazo: { h: 196, c: 92 }, brazo2: { mano: [154, 140], flex: 1 }, pierna: { pie: [104, 174], flex: -1, p: 0 }, pierna2: { m: 90, t: 180, p: 180 } },
    musculo: ['espalda'],
    fondo: () => (
      <g>
        <Pad a={[52, 145]} b={[168, 145]} />
        <Pata x={62} y={145} />
        <Pata x={158} y={145} />
      </g>
    ),
    frente: (j) => <Disco m={j.mano} r={6} />
  },
  'gemelos-pie': {
    vista: 'lado',
    A: { cadera: [115.9, 94.9], tronco: -90, brazo: { h: 106, c: -64 }, pierna: { m: 90, t: 90, p: -22 } },
    B: { cadera: [117.8, 82], tronco: -90, brazo: { h: 106, c: -64 }, pierna: { m: 90, t: 90, p: 38 } },
    musculo: ['gemelo'],
    fondo: (j) => (
      <g>
        <rect class="eq-suave" x="74" y="8" width="14" height={SUELO - 8} rx="3" />
        <line class="eq-fino" x1="88" y1={j.hombro[1] - 8} x2={j.hombro[0] - 6} y2={j.hombro[1] - 8} />
        <rect class="eq" x="118" y="171" width="34" height="6" rx="2" />
      </g>
    ),
    frente: (j) => <Pad a={[j.hombro[0] - 10, j.hombro[1] - 8]} b={[j.hombro[0] + 10, j.hombro[1] - 8]} w={8} />
  },
  'femoral-tumbado': {
    vista: 'lado',
    A: { cadera: [110, 128], tronco: 0, cabeza: -8, brazo: { h: 100, c: 50 }, pierna: { m: 180, t: 180, p: 100 } },
    B: { cadera: [110, 128], tronco: 0, cabeza: -8, brazo: { h: 100, c: 50 }, pierna: { m: 180, t: 296, p: 216 } },
    musculo: ['muslo-tras'],
    fondo: () => (
      <g>
        <Pad a={[64, 141]} b={[190, 141]} />
        <Pata x={80} y={141} />
        <Pata x={176} y={141} />
      </g>
    ),
    frente: (j) => (
      <g>
        <Palanca de={[j.rodilla[0], j.rodilla[1] - 10]} a={desde(j.tobillo, j.angPierna + 90, 7)} w={4} />
        <Rodillo m={desde(j.tobillo, j.angPierna + 90, 7)} />
      </g>
    )
  },
  woodchop: {
    vista: 'frente',
    A: { cx: 124, cadera: 132, bi: { mano: [92, 52], flex: 1 }, bd: { mano: [98, 50], flex: -1 }, arrodillado: true },
    B: { cx: 124, cadera: 132, bi: { mano: [144, 124], flex: 1 }, bd: { mano: [150, 122], flex: -1 }, arrodillado: true },
    musculo: ['abdomen'],
    fondo: () => (
      <g>
        <Torre x={34} />
        <Pad a={[96, 176]} b={[152, 176]} w={5} />
      </g>
    ),
    frente: (j) => (
      <g>
        <Cable de={[40, 22]} a={[(j.manoI[0] + j.manoD[0]) / 2, (j.manoI[1] + j.manoD[1]) / 2]} />
        <Asa m={[(j.manoI[0] + j.manoD[0]) / 2, (j.manoI[1] + j.manoD[1]) / 2]} />
      </g>
    )
  },
  'press-hombro-maquina': {
    vista: 'lado',
    A: { cadera: [104, 130], tronco: -90, brazo: { codo: [96, 96], mano: [100, 70] }, pierna: { m: 4, t: 92, p: 0 } },
    B: { cadera: [104, 130], tronco: -90, brazo: { codo: [106, 50], mano: [108, 22] }, pierna: { m: 4, t: 92, p: 0 } },
    musculo: ['hombro'],
    fondo: (j) => (
      <g>
        <Pad a={[90, 138]} b={[86, 60]} w={8} />
        <Asiento x1={86} x2={126} y={139} />
        <Palanca de={[70, 112]} a={j.mano} w={4} />
      </g>
    ),
    frente: (j) => <Asa m={j.mano} />
  },
  'press-frances': {
    vista: 'lado',
    A: { cadera: [150, 128], tronco: 180, cabeza: 0, brazo: { h: -102, c: -232 }, pierna: { m: 10, t: 96, p: 0 } },
    B: { cadera: [150, 128], tronco: 180, cabeza: 0, brazo: { h: -100, c: -96 }, pierna: { m: 10, t: 96, p: 0 } },
    musculo: ['brazo-tras'],
    fondo: () => (
      <g>
        <Pad a={[52, 138]} b={[160, 138]} />
        <Pata x={64} y={138} />
        <Pata x={150} y={138} />
      </g>
    ),
    frente: (j) => <Disco m={j.mano} r={7} />
  },

  // ── Variantes ──
  'press-inclinado-maquina': {
    vista: 'lado',
    A: { cadera: [112, 130], tronco: -114, cabeza: 4, brazo: { codo: [84, 112], mano: [102, 93] }, pierna: { m: 4, t: 92, p: 0 } },
    B: { cadera: [112, 130], tronco: -114, cabeza: 4, brazo: { codo: [112, 64], mano: [130, 45] }, pierna: { m: 4, t: 92, p: 0 } },
    musculo: ['pecho', 'hombro'],
    fondo: (j) => (
      <g>
        <Pad a={[101, 140]} b={[73, 74]} w={8} />
        <Asiento x1={100} x2={136} y={139} />
        <Palanca de={[182, 14]} a={j.mano} w={4} />
        <line class="eq-fino" x1="182" y1="14" x2="182" y2={SUELO} />
      </g>
    ),
    frente: (j) => <Asa m={j.mano} />
  },
  'press-convergente': {
    vista: 'lado',
    A: { cadera: [104, 128], tronco: -95, brazo: { codo: [76, 88], mano: [101, 84] }, pierna: { m: 5, t: 92, p: 0 } },
    B: { cadera: [104, 128], tronco: -95, brazo: { codo: [128, 82], mano: [155, 82] }, pierna: { m: 5, t: 92, p: 0 } },
    musculo: ['pecho', 'hombro'],
    fondo: (j) => {
      const pivote: P = [70, 14];
      const m: P = [(pivote[0] + j.mano[0]) / 2, (pivote[1] + j.mano[1]) / 2];
      return (
        <g>
          <Pad a={[88, 136]} b={[82, 62]} w={8} />
          <Asiento x1={84} x2={124} y={137} />
          <line class="eq-fino" x1="66" y1="14" x2="66" y2={SUELO} />
          <Palanca de={pivote} a={j.mano} w={4} />
          <Disco m={m} r={11} />
        </g>
      );
    },
    frente: (j) => <Asa m={j.mano} />
  },
  'cruce-poleas': {
    vista: 'frente',
    A: { cx: 120, cadera: 95, bi: { codo: [74, 53], mano: [49, 48] } },
    B: { cx: 120, cadera: 95, bi: { codo: [88, 69], mano: [113, 66] } },
    musculo: ['pecho'],
    fondo: () => (
      <g>
        <Torre x={16} />
        <Torre x={224} />
      </g>
    ),
    frente: (j) => (
      <g>
        <Cable de={[22, 48]} a={j.manoI} />
        <Cable de={[218, 48]} a={j.manoD} />
        <Asa m={j.manoI} />
        <Asa m={j.manoD} />
      </g>
    )
  },
  'extension-mancuerna': {
    vista: 'lado',
    A: { cadera: [104, 130], tronco: -92, cabeza: 4, brazo: { h: -82, c: -236 }, pierna: { m: 4, t: 92, p: 0 } },
    B: { cadera: [104, 130], tronco: -92, cabeza: 4, brazo: { h: -84, c: -90 }, pierna: { m: 4, t: 92, p: 0 } },
    musculo: ['brazo-tras'],
    fondo: () => (
      <g>
        <Pad a={[92, 138]} b={[89, 92]} w={8} />
        <Asiento x1={86} x2={126} y={139} />
      </g>
    ),
    frente: (j) => <Mancuerna m={desde(j.mano, j.angAntebrazo, 3)} ang={j.angAntebrazo + 90} />
  },
  'pushdown-un-brazo': {
    vista: 'lado',
    unBrazo: true,
    A: { cadera: [112, 96], tronco: -84, brazo: { h: 94, c: -22 }, pierna: { m: 86, t: 94, p: 0 }, pierna2: { m: 98, t: 92, p: 0 } },
    B: { cadera: [112, 96], tronco: -84, brazo: { h: 92, c: 88 }, pierna: { m: 86, t: 94, p: 0 }, pierna2: { m: 98, t: 92, p: 0 } },
    musculo: ['brazo-tras'],
    fondo: () => <Torre x={192} />,
    frente: (j) => (
      <g>
        <Cable de={[188, 22]} a={j.mano} />
        <Asa m={j.mano} />
      </g>
    )
  },
  'remo-maquina-vertical': {
    vista: 'lado',
    A: { cadera: [90, 128], tronco: -72, brazo: { mano: [152, 100], flex: 1 }, pierna: { m: 15, t: 92, p: 0 } },
    B: { cadera: [90, 128], tronco: -72, brazo: { codo: [82, 104], mano: [107, 110] }, pierna: { m: 15, t: 92, p: 0 } },
    musculo: ['espalda', 'brazo-del'],
    fondo: () => (
      <g>
        <Asiento x1={66} x2={104} y={138} />
        <line class="eq-fino" x1="120" y1="112" x2="120" y2={SUELO} />
      </g>
    ),
    medio: () => <Pad a={[113, 118]} b={[120, 92]} w={9} />,
    frente: (j) => (
      <g>
        <Palanca de={[178, 30]} a={j.mano} w={4} />
        <Pad a={[j.mano[0], j.mano[1] - 7]} b={[j.mano[0], j.mano[1] + 7]} w={5} />
      </g>
    )
  },
  'remo-polea-abierto': {
    vista: 'lado',
    A: { cadera: [78, 142], tronco: -84, brazo: { codo: [106, 92], mano: [132, 96] }, pierna: { pie: [146, 152], flex: -1, p: -78 } },
    B: { cadera: [78, 142], tronco: -94, brazo: { codo: [60, 100], mano: [90, 104] }, pierna: { pie: [146, 152], flex: -1, p: -78 } },
    musculo: ['espalda', 'hombro'],
    fondo: () => (
      <g>
        <Pad a={[52, 150]} b={[112, 150]} />
        <Pata x={60} y={150} />
        <Pata x={104} y={150} />
        <rect class="eq-suave" x="150" y="128" width="14" height="49" rx="3" />
      </g>
    ),
    frente: (j) => (
      <g>
        <Cable de={[164, 112]} a={j.mano} />
        <circle class="eq" cx={j.mano[0]} cy={j.mano[1]} r="5" />
      </g>
    )
  },
  'pullover-mancuerna': {
    vista: 'lado',
    A: { cadera: [150, 128], tronco: 180, cabeza: 0, brazo: { h: -168, c: -160 }, pierna: { m: 10, t: 96, p: 0 } },
    B: { cadera: [150, 128], tronco: 180, cabeza: 0, brazo: { h: -86, c: -92 }, pierna: { m: 10, t: 96, p: 0 } },
    musculo: ['espalda', 'pecho'],
    fondo: () => (
      <g>
        <Pad a={[66, 138]} b={[160, 138]} />
        <Pata x={78} y={138} />
        <Pata x={150} y={138} />
      </g>
    ),
    frente: (j) => <Mancuerna m={desde(j.mano, j.angAntebrazo, 3)} ang={j.angAntebrazo + 90} />
  },
  'martillo-polea': curlDePie({
    musculo: ['brazo-del', 'antebrazo'],
    fondo: () => <Torre x={196} />,
    frente: (j) => {
      const a = desde(j.mano, j.angAntebrazo + 90, 8);
      const b = desde(j.mano, j.angAntebrazo - 90, 8);
      return (
        <g>
          <Cable de={[192, 168]} a={a} />
          <line class="eq" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke-width="4" />
        </g>
      );
    }
  }),
  'curl-barra': curlDePie({ frente: (j) => <Disco m={j.mano} r={11} /> }),
  'predicador-maquina': {
    vista: 'lado',
    A: { cadera: [92, 132], tronco: -80, brazo: { h: 52, c: 58 }, pierna: { m: 8, t: 88, p: 0 } },
    B: { cadera: [92, 132], tronco: -80, brazo: { h: 52, c: -78 }, pierna: { m: 8, t: 88, p: 0 } },
    musculo: ['brazo-del'],
    fondo: () => (
      <g>
        <Asiento x1={74} x2={110} y={142} />
        <Torre x={186} y={70} />
      </g>
    ),
    medio: (j) => {
      const pa = desde(desde(j.hombro, 142, 9), 52, 6);
      const pb = desde(desde(j.codo, 142, 9), 52, 8);
      return (
        <g>
          <Pad a={pa} b={pb} w={11} />
          <line class="eq-fino" x1={pb[0] - 4} y1={pb[1]} x2={pb[0] - 4} y2={SUELO} />
        </g>
      );
    },
    frente: (j) => (
      <g>
        <line class="eq-fino" x1={j.codo[0]} y1={j.codo[1] + 5} x2="186" y2={j.codo[1] + 5} />
        <Palanca de={[j.codo[0], j.codo[1] + 5]} a={desde(j.mano, j.angAntebrazo + 90, 6)} w={4} />
        <Asa m={j.mano} />
      </g>
    )
  },
  'pajaros-mancuerna': {
    vista: 'lado',
    A: { cadera: [92, 116], tronco: -36, cabeza: -6, brazo: { codo: [132, 115], mano: [133, 141] }, pierna: { pie: [84, 174], flex: -1, p: 0 } },
    B: { cadera: [92, 116], tronco: -36, cabeza: -6, brazo: { codo: [116, 70], mano: [98, 53] }, pierna: { pie: [84, 174], flex: -1, p: 0 } },
    musculo: ['hombro', 'espalda'],
    fondo: () => (
      <g>
        <Pad a={[96, 134]} b={[146, 98]} w={8} />
        <Pata x={120} y={118} />
        <line class="eq-fino" x1="92" y1={SUELO} x2="150" y2={SUELO} />
      </g>
    ),
    frente: (j) => <Disco m={j.mano} r={6} />
  },
  'prensa-discos': {
    vista: 'lado',
    A: { cadera: [70, 140], tronco: -150, cabeza: 10, brazo: { h: 70, c: 20 }, pierna: { pie: [106, 104], flex: -1, p: -130 } },
    B: { cadera: [70, 140], tronco: -150, cabeza: 10, brazo: { h: 70, c: 20 }, pierna: { pie: [126, 87], flex: -1, p: -130 } },
    musculo: ['muslo-del', 'gluteo'],
    fondo: () => (
      <g>
        <Prensa />
        <line class="eq-suave-l" x1="112" y1="146" x2="222" y2="54" />
        <Pata x={214} y={62} />
      </g>
    ),
    frente: (j) => {
      const c = desde([(j.tobillo[0] + j.punta[0]) / 2, (j.tobillo[1] + j.punta[1]) / 2], -40, 5);
      const e = desde(c, -40, 22);
      return (
        <g>
          <Pad a={c} b={e} w={5} />
          <Pad a={desde(c, -130, 18)} b={desde(c, 50, 16)} w={6} />
          <Disco m={e} r={15} />
        </g>
      );
    }
  },
  'prensa-baja': {
    vista: 'lado',
    A: { cadera: [70, 140], tronco: -150, cabeza: 10, brazo: { h: 70, c: 20 }, pierna: { pie: [113, 113], flex: -1, p: -130 } },
    B: { cadera: [70, 140], tronco: -150, cabeza: 10, brazo: { h: 70, c: 20 }, pierna: { pie: [134, 96], flex: -1, p: -130 } },
    musculo: ['muslo-del'],
    fondo: () => <Prensa />,
    frente: (j) => {
      const c = desde([(j.tobillo[0] + j.punta[0]) / 2, (j.tobillo[1] + j.punta[1]) / 2], -40, 5);
      return <Pad a={desde(c, -130, 30)} b={desde(c, 50, 7)} w={6} />;
    }
  },
  'aductor-polea': {
    vista: 'frente',
    A: { cx: 124, cadera: 94, bi: { a: 58, c: 96 }, bd: { codo: [165, 66], mano: [142, 86] }, piernas: { i: 26, d: 2 } },
    B: { cx: 124, cadera: 94, bi: { a: 58, c: 96 }, bd: { codo: [165, 66], mano: [142, 86] }, piernas: { i: -16, d: 2 } },
    musculo: ['aductor-i'],
    fondo: () => <Torre x={40} />,
    frente: (j) => (
      <g>
        <Cable de={[44, 168]} a={[j.pieI[0], j.pieI[1] - 6]} />
        <Pad a={[j.pieI[0] - 5, j.pieI[1] - 6]} b={[j.pieI[0] + 5, j.pieI[1] - 6]} w={6} />
      </g>
    )
  },
  'abductor-polea': {
    vista: 'frente',
    A: { cx: 124, cadera: 94, bi: { codo: [83, 66], mano: [106, 86] }, bd: { a: 58, c: 96 }, piernas: { i: -8, d: 2 } },
    B: { cx: 124, cadera: 94, bi: { codo: [83, 66], mano: [106, 86] }, bd: { a: 58, c: 96 }, piernas: { i: 32, d: 2 } },
    musculo: ['gluteo-i'],
    fondo: () => <Torre x={208} />,
    frente: (j) => (
      <g>
        <Cable de={[204, 168]} a={[j.pieI[0], j.pieI[1] - 6]} />
        <Pad a={[j.pieI[0] - 5, j.pieI[1] - 6]} b={[j.pieI[0] + 5, j.pieI[1] - 6]} w={6} />
      </g>
    )
  }
};

export { SUELO, Suelo };
