/* BTC monitor de fondo: núcleo.
 * Decide el puntaje a partir de las señales. Lo usan la página y el exportador, para que haya una sola regla.
 * No toca la página ni la red. */
const Nucleo = (() => {
  "use strict";

  // Cada señal tiene un peso (suman 100) y una regla que la enciende.
  const SENALES = [
    { id: "mvrv", peso: 25, enZona: (s) => s.mvrv < 1 },
    { id: "lth_sopr7", peso: 20, enZona: (s) => s.lth_sopr7 < 1 },
    { id: "en_perdida", peso: 15, enZona: (s) => s.en_perdida > 0.4 },
    { id: "mineros", peso: 15, enZona: (s) => s.mineros.estado !== "normal" },
    { id: "puell", peso: 15, enZona: (s) => s.puell < 0.5 },
    { id: "sth_sopr7", peso: 10, enZona: (s) => s.sth_sopr7 < 1 },
  ];
  const NIVELES = [[75, "fondo"], [50, "varias"], [25, "algunas"], [0, "lejos"]];

  // estado de cada señal: zona | fuera | sin-dato. Las que no tienen dato no cuentan en el puntaje.
  function evaluar(datos) {
    const s = (datos && datos.senales) || {};
    const provisionales = new Set((datos && datos.provisional) || []);
    const senales = SENALES.map((d) => {
      const estado = s[d.id] == null ? "sin-dato" : d.enZona(s) ? "zona" : "fuera";
      return { id: d.id, peso: d.peso, estado, provisional: provisionales.has(d.id) };
    });
    const conDato = senales.filter((x) => x.estado !== "sin-dato");
    const pesoTotal = conDato.reduce((t, x) => t + x.peso, 0);
    const pesoZona = conDato.filter((x) => x.estado === "zona").reduce((t, x) => t + x.peso, 0);
    const puntaje = pesoTotal ? Math.round((pesoZona / pesoTotal) * 100) : null;
    return {
      puntaje, senales,
      encendidas: conDato.filter((x) => x.estado === "zona").length,
      disponibles: conDato.length,
      nivel: puntaje == null ? null : NIVELES.find(([min]) => puntaje >= min)[1],
    };
  }

  // Convierte la salida del monitor privado en el archivo público. Solo pasan los campos nombrados aquí:
  // todos describen a la red completa, ninguno a una billetera.
  function desdeMonitor(m, ahora) {
    const r = (x, d) => (typeof x === "number" && isFinite(x) ? Number(x.toFixed(d)) : null);
    const rib = m.ribbons;
    const dias = Array.isArray(m.serie_sopr) ? m.serie_sopr.length : 0;
    const ESTADOS = { "capitulación": "capitulacion", "recuperación": "recuperacion", normal: "normal" };
    return {
      version: 1,
      actualizado: ahora,
      bloque: Number.isInteger(m.base) ? m.base : null,
      precio: r(m.precio, 0),
      senales: {
        mvrv: r(m.mvrv, 3),
        en_perdida: r(m.en_perdida, 3),
        sth_sopr7: r(m.sth && m.sth.sopr7, 3),
        lth_sopr7: r(m.lth && m.lth.sopr7, 3),
        mineros: rib && ESTADOS[rib.estado] && rib.sma60 > 0 ? { estado: ESTADOS[rib.estado], razon: r(rib.sma30 / rib.sma60, 4) } : null,
        puell: r(m.puell, 3),
      },
      contexto: {
        costo_promedio: r(m.realized_price, 0),
        costo_corto_plazo: r(m.sth && m.sth.rp, 0),
        costo_largo_plazo: r(m.lth && m.lth.rp, 0),
      },
      provisional: dias < 30 ? ["sth_sopr7", "lth_sopr7"] : [],
      dias_sopr: dias,
    };
  }

  // Guarda un punto por día (el último de cada día) con el puntaje y el precio.
  function conHistorial(datos, anterior, max = 730) {
    const previo = anterior && Array.isArray(anterior.historial) ? anterior.historial : [];
    const fecha = datos.actualizado.slice(0, 10);
    const validos = previo.filter((p) => p && /^\d{4}-\d{2}-\d{2}$/.test(p.fecha) && p.fecha !== fecha && Number.isFinite(p.puntaje));
    const punto = { fecha, puntaje: evaluar(datos).puntaje, precio: datos.precio };
    const historial = [...validos, punto].sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).slice(-max);
    return { ...datos, historial };
  }

  const horasDesde = (iso, ahora) => (ahora - Date.parse(iso)) / 3600000;

  // Con un precio en vivo se recalcula la señal del costo promedio, que es precio dividido por costo promedio.
  // Las demás señales dependen de recorrer la cadena y solo cambian cuando el nodo publica.
  function conPrecio(datos, precio) {
    if (!datos || !(precio >= 1000 && precio <= 10000000)) return datos;
    const costo = datos.contexto && datos.contexto.costo_promedio;
    const senales = { ...datos.senales };
    if (costo > 0 && senales.mvrv != null) senales.mvrv = Number((precio / costo).toFixed(6)); // sin redondear de más: decide de qué lado del umbral queda
    return { ...datos, precio: Math.round(precio), senales };
  }

  return { SENALES, evaluar, desdeMonitor, conHistorial, horasDesde, conPrecio };
})();
if (typeof module !== "undefined") module.exports = Nucleo;
