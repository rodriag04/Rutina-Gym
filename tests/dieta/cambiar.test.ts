import { beforeEach, describe, expect, test } from 'vitest';
import { RECETA, RECETAS } from '../../dieta/src/data/recetas';
import { listaCompra } from '../../dieta/src/lib/compra';
import { cambiarIngrediente, cambiarPlato, eleccionDe, hoy, registros, semanas } from '../../dieta/src/lib/estado';
import { cfgDia, configPorDefecto, generarSemana } from '../../dieta/src/lib/generador';
import { aplicarCambios, equivalente, opcionesIngrediente } from '../../dieta/src/lib/intercambios';
import { macroReceta } from '../../dieta/src/lib/nutricion';
import { opcionesComida, ordenar } from '../../dieta/src/lib/opciones';
import { calcularDia, OBJETIVOS } from '../../dieta/src/lib/plan';
import type { Registro, Semana } from '../../dieta/src/lib/tipos';

const LUNES = '2026-12-07';
const MIERCOLES = '2026-12-09';
let sem: Semana;

beforeEach(() => {
  sem = generarSemana(configPorDefecto(LUNES), OBJETIVOS, 3);
  semanas.value = { [sem.id]: sem };
  registros.value = [];
  hoy.value = MIERCOLES;
});

const dia = () => {
  const s = semanas.value[LUNES];
  const i = s.config.dias.findIndex((d) => d.fecha === MIERCOLES);
  const cfg = cfgDia(s.config, i);
  return calcularDia(MIERCOLES, cfg, s.menu[MIERCOLES], registros.value, OBJETIVOS);
};

describe('intercambios', () => {
  test('pollo por pavo: mismos gramos de proteína y el título cambia', () => {
    const g = equivalente('pollo', 'pavo', 180, 'prot');
    expect(Math.round((g * 24) / 100)).toBe(Math.round((180 * 23) / 100));
    const r = aplicarCambios(RECETA['pasta-pollo'], { pollo: 'pavo' });
    expect(r.titulo).toBe('Pasta con pavo y tomate');
    expect(r.familia).toBe('pavo');
    expect(r.ing.find((i) => i.rol === 'prot')!.a).toBe('pavo');
    expect(Math.abs(macroReceta(r).p - macroReceta(RECETA['pasta-pollo']).p)).toBeLessThan(3);
  });
  test('patata por arroz mantiene los hidratos; las legumbres solo entre ellas', () => {
    const r = aplicarCambios(RECETA['pollo-patata'], { patata: 'arroz' });
    expect(r.titulo).toBe('Pollo en airfryer con arroz');
    const hc = (x: typeof r) => x.ing.filter((i) => i.rol === 'hc').reduce((t, i) => t + i.g * (i.a === 'arroz' ? 0.272 : 0.175), 0);
    expect(Math.abs(hc(r) - hc(RECETA['pollo-patata']))).toBeLessThan(1);
    const garbanzos = RECETA['garbanzos-atun'].ing.find((i) => i.a === 'garbanzos')!;
    expect(opcionesIngrediente(garbanzos)).toEqual(['lentejas']);
  });
  test('el día y la compra usan el ingrediente nuevo', () => {
    cambiarPlato(MIERCOLES, 'comida', 'pollo-cuscus');
    const comida = eleccionDe(MIERCOLES, 'comida')!;
    const prot = RECETA[comida.receta].ing.find((i) => i.rol === 'prot' && opcionesIngrediente(i).length)!;
    const nuevo = 'pavo';
    cambiarIngrediente(MIERCOLES, 'comida', prot.a, nuevo);
    const c = dia().comidas.find((x) => x.hueco.slot === 'comida')!;
    expect(c.porciones.some((p) => p.a === nuevo)).toBe(true);
    expect(c.cambios).toEqual({ [prot.a]: nuevo });
    const ids = listaCompra(semanas.value[LUNES], OBJETIVOS).grupos.flatMap((g) => g.lineas.map((x) => x.id));
    expect(ids).toContain(nuevo);
    // Deshacer el cambio deja el plato como estaba.
    cambiarIngrediente(MIERCOLES, 'comida', prot.a, null);
    expect(eleccionDe(MIERCOLES, 'comida')!.cambios).toBeUndefined();
  });
});

describe('ajuste del día', () => {
  test('si te pasas, quita postre y aceite antes que la proteína y el día vuelve al objetivo', () => {
    const base = dia();
    const reg: Registro = { fecha: MIERCOLES, slot: 'comida', estado: 'otro', macro: { kcal: 1300, p: 50, c: 130, g: 55 }, hora: '15:00' };
    registros.value = [reg];
    const d = dia();
    expect(Math.abs(d.total.kcal - d.objetivo.kcal)).toBeLessThan(200);
    expect(d.total.p).toBeGreaterThan(d.objetivo.p - 20);
    const cena = d.comidas.find((x) => x.hueco.slot === 'cena')!;
    expect(cena.macro.kcal).toBeLessThan(base.comidas.find((x) => x.hueco.slot === 'cena')!.macro.kcal);
    expect(cena.recorte).toBe(true);
    expect(cena.porciones.some((p) => p.a === 'yogur' && p.rol === 'extra')).toBe(false);
  });
  test('cambiar de plato recalcula el resto del día', () => {
    const antes = dia();
    cambiarPlato(MIERCOLES, 'comida', 'ternera-patata');
    const d = dia();
    expect(d.comidas.find((x) => x.hueco.slot === 'comida')!.receta!.id).toBe('ternera-patata');
    expect(Math.abs(d.total.kcal - d.objetivo.kcal)).toBeLessThan(120);
    // Pasarse algo de proteína no es problema; quedarse corto sí.
    expect(d.total.p).toBeGreaterThan(d.objetivo.p - 10);
    expect(antes.comidas.find((x) => x.hueco.slot === 'comida')!.receta!.id).not.toBe('ternera-patata');
  });
});

describe('opciones para cambiar', () => {
  test('muchas opciones, sin el plato actual, ordenadas y con lo que cambia el resto', () => {
    const { actual, opciones } = opcionesComida(MIERCOLES, 'comida');
    expect(opciones.length).toBeGreaterThan(25);
    expect(opciones.some((o) => o.r.id === actual!.receta!.id)).toBe(false);
    const orden = ordenar(opciones, 'para-ti');
    for (let k = 1; k < orden.length; k++) expect(orden[k - 1].puntos).toBeGreaterThanOrEqual(orden[k].puntos);
    expect(ordenar(opciones, 'rapidas').every((o) => o.r.min <= 10)).toBe(true);
    const prot = ordenar(opciones, 'proteina');
    expect(prot[0].comida.macro.p).toBeGreaterThanOrEqual(prot[prot.length - 1].comida.macro.p);
    expect(opciones.every((o) => Math.abs(o.dia.total.kcal - o.dia.objetivo.kcal) < 250)).toBe(true);
  });
  test('avisa si repites la proteína de otra comida del día', () => {
    const cena = calcularDia(MIERCOLES, cfgDia(sem.config, 2), sem.menu[MIERCOLES], [], OBJETIVOS).comidas.find((x) => x.hueco.slot === 'cena')!;
    const { opciones } = opcionesComida(MIERCOLES, 'comida');
    const misma = opciones.find((o) => o.r.familia === cena.receta!.familia && ['pollo', 'pavo', 'cerdo', 'ternera', 'salmon', 'lubina', 'merluza'].includes(o.r.familia));
    if (misma) expect(misma.marcas.some((m) => m.t.startsWith('Repites'))).toBe(true);
  });
  test('en clase, el desayuno recomendado se lleva hecho (bocadillo o wrap)', () => {
    const { opciones } = opcionesComida(MIERCOLES, 'desayuno');
    const top = ordenar(opciones, 'para-ti').slice(0, 5);
    expect(top.every((o) => (o.r.etiquetas ?? []).includes('bocadillo'))).toBe(true);
  });
});

describe('recetas nuevas: criterio de nutricionista', () => {
  const nuevas = ['porridge', 'tortitas-avena', 'bol-queso-batido', 'boc-atun', 'wrap-pollo', 'garbanzos-atun', 'lentejas-pollo', 'merluza-patata', 'gambas-arroz', 'pollo-cuscus', 'pasta-pollo', 'ternera-patata', 'wraps-pollo', 'tortilla-patata', 'pavo-arroz', 'patata-rellena', 'tortitas-pavo', 'batido-avena', 'queso-batido-nueces'];
  test.each(nuevas)('%s: proteína suficiente y kcal razonables', (id) => {
    const r = RECETA[id];
    expect(r, id).toBeTruthy();
    const m = macroReceta(r);
    const principal = r.slots.includes('comida') || r.slots.includes('cena');
    expect(m.p).toBeGreaterThanOrEqual(principal ? 45 : 25);
    expect(m.kcal).toBeGreaterThan(principal ? 500 : 250);
    expect(m.kcal).toBeLessThan(principal ? 900 : 550);
    // Grasa moderada: que no se coma las kcal que necesitan los hidratos.
    expect(m.g).toBeLessThan(principal ? 30 : 22);
  });
  test('hay al menos 25 platos para comida o cena', () => {
    expect(RECETAS.filter((r) => r.slots.includes('comida') || r.slots.includes('cena')).length).toBeGreaterThanOrEqual(25);
  });
});
