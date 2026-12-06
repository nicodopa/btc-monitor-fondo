// Pruebas del puntaje y del exportador. Correr: node pruebas/nucleo.test.js
const N = require("../src/nucleo.js");
let ok = 0, mal = 0;
function igual(nombre, a, b) {
  if (JSON.stringify(a) === JSON.stringify(b)) ok++;
  else { mal++; console.log(`FALLA  ${nombre}\n   obtuve:   ${JSON.stringify(a)}\n   esperaba: ${JSON.stringify(b)}`); }
}
const senales = (c = {}) => ({ senales: { mvrv: 1.8, en_perdida: 0.1, sth_sopr7: 1.02, lth_sopr7: 1.9, mineros: { estado: "normal", razon: 1.03 }, puell: 1.2, ...c } });
const estados = (l) => Object.fromEntries(l.senales.map((x) => [x.id, x.estado]));

igual("los pesos suman 100", N.SENALES.reduce((t, s) => t + s.peso, 0), 100);
let l = N.evaluar(senales());
igual("todo apagado", [l.puntaje, l.encendidas, l.disponibles, l.nivel], [0, 0, 6, "lejos"]);
l = N.evaluar(senales({ mvrv: 0.9, en_perdida: 0.58, sth_sopr7: 0.97, lth_sopr7: 0.76, mineros: { estado: "capitulacion", razon: 0.97 }, puell: 0.4 }));
igual("todo encendido", [l.puntaje, l.encendidas, l.nivel], [100, 6, "fondo"]);
igual("solo el costo promedio", N.evaluar(senales({ mvrv: 0.99 })).puntaje, 25);
igual("solo largo plazo", N.evaluar(senales({ lth_sopr7: 0.99 })).puntaje, 20);
igual("solo corto plazo", [N.evaluar(senales({ sth_sopr7: 0.99 })).puntaje, N.evaluar(senales({ sth_sopr7: 0.99 })).nivel], [10, "lejos"]);
igual("recuperación de mineros cuenta", N.evaluar(senales({ mineros: { estado: "recuperacion", razon: 1.01 } })).puntaje, 15);
igual("los umbrales son estrictos", estados(N.evaluar(senales({ mvrv: 1, en_perdida: 0.4, puell: 0.5, sth_sopr7: 1, lth_sopr7: 1 }))),
  { mvrv: "fuera", lth_sopr7: "fuera", en_perdida: "fuera", mineros: "fuera", puell: "fuera", sth_sopr7: "fuera" });
igual("niveles", [senales({ mvrv: 0.9 }), senales({ mvrv: 0.9, puell: 0.4, sth_sopr7: 0.9 }), senales({ mvrv: 0.9, lth_sopr7: 0.9, en_perdida: 0.5, mineros: { estado: "capitulacion", razon: 0.9 } })].map((x) => [N.evaluar(x).puntaje, N.evaluar(x).nivel]),
  [[25, "algunas"], [50, "varias"], [75, "fondo"]]);
l = N.evaluar(senales({ mvrv: 0.9, puell: null, mineros: null }));
igual("señal sin dato no cuenta: 25 de 70", [l.puntaje, l.disponibles, estados(l).puell, estados(l).mineros], [36, 4, "sin-dato", "sin-dato"]);
igual("sin ninguna señal no hay puntaje", [N.evaluar({ senales: {} }).puntaje, N.evaluar(null).nivel], [null, null]);
igual("provisional", N.evaluar({ ...senales(), provisional: ["lth_sopr7"] }).senales.filter((x) => x.provisional).map((x) => x.id), ["lth_sopr7"]);

// exportador: solo salen los campos de la lista, redondeados
const monitor = {
  base: 979015, precio: 46693.72, oferta: 20121694.84, realized_price: 52143.333, mvrv: 0.89548, nupl: -0.1167, en_perdida: 0.57892, en_ganancia: 0.42,
  sth: { oferta: 4381174, rp: 67547.009, mvrv: 0.69, sopr7: 0.97088, sopr1: 0.918 }, lth: { oferta: 15740519, rp: 47855.914, mvrv: 0.97, sopr7: 0.76234, sopr1: 0.77 },
  serie_sopr: Array.from({ length: 18 }, (_, i) => ["2026-11-" + (10 + i), 0.97, 0.8]),
  ribbons: { sma30: 9.848e20, sma60: 1.0167e21, hashps: 9.4e20, estado: "capitulación", cruce_hace_dias: 13 }, puell: 0.58075,
  cuantico: { p2pk: 1701068 }, zonas: { mvrv: true }, en_zona: 6, billetera: { zpub: "NO DEBE SALIR", saldo: 1 },
};
const d = N.desdeMonitor(monitor, "2026-12-06T13:00:00Z");
igual("campos publicados", Object.keys(d), ["version", "actualizado", "bloque", "precio", "senales", "contexto", "provisional", "dias_sopr"]);
igual("señales publicadas", d.senales, { mvrv: 0.895, en_perdida: 0.579, sth_sopr7: 0.971, lth_sopr7: 0.762, mineros: { estado: "capitulacion", razon: 0.9686 }, puell: 0.581 });
igual("contexto", d.contexto, { costo_promedio: 52143, costo_corto_plazo: 67547, costo_largo_plazo: 47856 });
igual("nada privado en la salida", /zpub|billetera|NO DEBE SALIR|oferta|cuantico/.test(JSON.stringify(d)), false);
igual("provisional con pocos días", [d.provisional, d.dias_sopr], [["sth_sopr7", "lth_sopr7"], 18]);
igual("definitivo con 30 días", N.desdeMonitor({ ...monitor, serie_sopr: Array(30).fill(0) }, "x").provisional, []);
igual("puntaje del ejemplo", N.evaluar(d).puntaje, 85);
const roto = N.desdeMonitor({ base: 1, precio: "46000", mvrv: NaN, sth: null, ribbons: { estado: "raro", sma30: 1, sma60: 1 } }, "x");
igual("entradas rotas quedan sin dato", [roto.precio, roto.senales.mvrv, roto.senales.sth_sopr7, roto.senales.mineros], [null, null, null, null]);

// historial: un punto por día
let h = N.conHistorial(d, null);
igual("primer punto", h.historial, [{ fecha: "2026-12-06", puntaje: 85, precio: 46694 }]);
h = N.conHistorial({ ...d, actualizado: "2026-12-06T22:00:00Z", precio: 47000 }, h);
igual("mismo día: se reemplaza", h.historial, [{ fecha: "2026-12-06", puntaje: 85, precio: 47000 }]);
h = N.conHistorial({ ...d, actualizado: "2026-12-07T01:00:00Z" }, { historial: [...h.historial, { fecha: "basura" }, null] });
igual("día nuevo y limpieza", h.historial.map((p) => p.fecha), ["2026-12-06", "2026-12-07"]);
igual("tope del historial", N.conHistorial(d, { historial: Array.from({ length: 800 }, (_, i) => ({ fecha: `2024-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`, puntaje: 1, precio: 1 })) }, 5).historial.length, 5);
igual("horas desde", N.horasDesde("2026-12-06T10:00:00Z", Date.parse("2026-12-06T13:30:00Z")), 3.5);

// precio en vivo: mueve el precio y la señal del costo promedio, nada más
const vivo = N.conPrecio(d, 53000.4);
igual("precio en vivo", [vivo.precio, vivo.senales.mvrv, vivo.senales.puell, vivo.senales.en_perdida], [53000, 1.016443, 0.581, 0.579]);
igual("cruzar el costo promedio apaga esa señal", [N.evaluar(d).puntaje, N.evaluar(vivo).puntaje, N.evaluar(N.conPrecio(d, 52142)).puntaje], [85, 60, 85]);
igual("el original no cambia", [d.precio, d.senales.mvrv], [46694, 0.895]);
igual("precios absurdos se ignoran", [N.conPrecio(d, 0), N.conPrecio(d, NaN), N.conPrecio(d, 5), N.conPrecio(d, 1e9)].every((x) => x === d), true);
igual("sin costo promedio solo cambia el precio", [N.conPrecio({ ...d, contexto: {} }, 50000).precio, N.conPrecio({ ...d, contexto: {} }, 50000).senales.mvrv], [50000, 0.895]);

console.log(`${ok} correctas, ${mal} fallas`);
process.exit(mal ? 1 : 0);
