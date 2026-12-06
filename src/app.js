/* BTC monitor de fondo: la página. Lee datos.json y lo cuenta en simple. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  function el(tag, attrs, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") e.className = v; else if (k.startsWith("data-") || k.startsWith("aria-")) e.setAttribute(k, v); else e[k] = v;
    }
    for (const h of hijos) if (h != null) e.append(h);
    return e;
  }
  const num = (n, d = 0) => n.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
  const usd = (n) => (n == null ? "Sin dato" : "US$ " + num(n));
  const pct = (x) => num(Math.abs(x) * 100, Math.abs(x) < 0.1 ? 1 : 0) + "%";
  const lado = (v, bajo, sobre) => (v < 1 ? `${pct(1 - v)} ${bajo}` : `${pct(v - 1)} ${sobre}`);

  // ---------- qué muestra cada señal ----------
  // escala: [mínimo, máximo] de la regla; umbral: dónde empieza la zona; zonaBaja: la zona queda a la izquierda del umbral
  const FICHA = {
    mvrv: {
      nombre: "Precio bajo el promedio de compra", corto: "Promedio de compra", regla: "El precio está por debajo de lo que pagaron en promedio quienes hoy tienen bitcoin (MVRV menor que 1)",
      valor: (s) => num(s.mvrv, 2), unidad: "MVRV", escala: [0.5, 2.5], umbral: 1, zonaBaja: true, posicion: (s) => s.mvrv, limite: "Zona de fondo: menos de 1,00",
      texto: (s, c) => `El precio está ${lado(s.mvrv, "por debajo", "por encima")} de lo que pagaron en promedio quienes hoy tienen bitcoin${c.costo_promedio ? `, ${usd(c.costo_promedio)}` : ""}.`,
    },
    lth_sopr7: {
      nombre: "Venden en pérdida quienes compraron hace mucho", corto: "Largo plazo", regla: "Lo que venden quienes compraron hace más de 155 días sale por menos de lo que pagaron (SOPR de 7 días menor que 1)",
      valor: (s) => num(s.lth_sopr7, 2), unidad: "SOPR, 7 días", escala: [0.6, 1.6], umbral: 1, zonaBaja: true, posicion: (s) => s.lth_sopr7, limite: "Zona de fondo: menos de 1,00",
      texto: (s) => `El bitcoin comprado hace más de 155 días que se vendió esta semana salió, en promedio, ${lado(s.lth_sopr7, "por debajo", "por encima")} de lo que se pagó por él. Es solo lo vendido, no todo lo que tienen; por eso no coincide con el promedio de arriba. En caídas anteriores, que vendieran en pérdida apareció cerca del punto más bajo.`,
    },
    en_perdida: {
      nombre: "Bitcoin en pérdida", corto: "En pérdida", regla: "Más del 40% del bitcoin que existe vale hoy menos que cuando se movió por última vez",
      valor: (s) => num(s.en_perdida * 100, 0) + "%", unidad: "del total en circulación", escala: [0, 1], umbral: 0.4, zonaBaja: false, posicion: (s) => s.en_perdida, limite: "Zona de fondo: más de 40%",
      texto: (s) => `El ${num(s.en_perdida * 100, 0)}% del bitcoin que existe vale hoy menos que cuando se movió por última vez, que es lo más parecido a su precio de compra.`,
    },
    mineros: {
      nombre: "Mineros apagando máquinas", corto: "Mineros", regla: "El poder de cómputo de la red, promedio de 30 días, cae bajo el de 60 días, o acaba de volver a subir",
      valor: (s) => (s.mineros.razon >= 1 ? "+" : "−") + num(Math.abs(s.mineros.razon - 1) * 100, 1) + "%", unidad: "30 días contra 60", escala: [0.9, 1.1], umbral: 1, zonaBaja: true, posicion: (s) => s.mineros.razon,
      limite: "Zona de fondo: menos de 0%, o cuando acaba de volver a subir",
      texto: (s) => s.mineros.estado === "capitulacion" ? "El poder de cómputo de las máquinas que sostienen la red, en promedio de 30 días, está bajo el de 60 días: hay mineros que dejaron de ser rentables y se desconectaron."
        : s.mineros.estado === "recuperacion" ? "El poder de cómputo de las máquinas que sostienen la red volvió a crecer hace pocos días, después de una caída. Esa recuperación ha solido llegar cerca del punto más bajo."
        : "El poder de cómputo de las máquinas que sostienen la red sigue creciendo: no hay mineros desconectándose.",
    },
    puell: {
      nombre: "Ingresos de los mineros", corto: "Ingresos mineros", regla: "Los mineros ganan menos de la mitad de su promedio anual (múltiplo de Puell menor que 0,5)",
      valor: (s) => num(s.puell, 2), unidad: "Puell", escala: [0, 2.5], umbral: 0.5, zonaBaja: true, posicion: (s) => s.puell, limite: "Zona de fondo: menos de 0,50",
      texto: (s) => `Los mineros ganan hoy ${lado(s.puell, "menos", "más")} que su promedio del último año.`,
    },
    sth_sopr7: {
      nombre: "Venden en pérdida quienes compraron hace poco", corto: "Corto plazo", regla: "Lo que venden quienes compraron hace menos de 155 días sale por menos de lo que pagaron (SOPR de 7 días menor que 1)",
      valor: (s) => num(s.sth_sopr7, 2), unidad: "SOPR, 7 días", escala: [0.6, 1.6], umbral: 1, zonaBaja: true, posicion: (s) => s.sth_sopr7, limite: "Zona de fondo: menos de 1,00",
      texto: (s) => `El bitcoin comprado hace menos de 155 días que se vendió esta semana salió, en promedio, ${lado(s.sth_sopr7, "por debajo", "por encima")} de lo que se pagó por él. Esta señal se enciende seguido, también lejos de un fondo; por eso es la que menos puntos vale.`,
    },
  };
  const VEREDICTO = {
    fondo: "Casi todas las señales de fondo están encendidas",
    varias: "Varias señales de fondo están encendidas",
    algunas: "Algunas señales de fondo están encendidas",
    lejos: "Las señales de fondo están apagadas",
  };
  const ACLARACION = {
    fondo: "Hoy se cumplen casi todas las condiciones que acompañaron a los fondos anteriores. Eso ya ha durado meses otras veces, con el precio todavía bajando: es una lectura del momento, no una señal de compra.",
    varias: "Se cumple una parte importante de las condiciones de fondos anteriores, pero no todas. Es una lectura del momento, no una señal de compra.",
    algunas: "Se cumplen pocas de las condiciones de fondos anteriores. Es una lectura del momento, no una predicción.",
    lejos: "Hoy casi no se cumplen las condiciones de fondos anteriores. Eso no dice si el precio va a subir o bajar.",
  };

  // ---------- pintado ----------
  function frescura(datos) {
    const h = Nucleo.horasDesde(datos.actualizado, Date.now());
    const chip = $("frescura");
    const hace = h < 1 ? `hace ${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `hace ${Math.round(h)} h` : `hace ${Math.round(h / 24)} días`;
    chip.className = "chip " + (h > 3 ? "chip-aviso" : "chip-fuera");
    chip.replaceChildren(el("i"), h > 3 ? `Datos de ${hace}: el nodo no ha actualizado` : `Datos de ${hace}`);
  }

  let base = null;      // lo último leído de datos.json
  let vivo = null;      // { precio, fuente, t } del precio en tiempo real

  function pintar(leidos) {
    const enVivo = vivo && Date.now() - vivo.t < 90000 ? vivo : null;
    const datos = enVivo ? Nucleo.conPrecio(leidos, enVivo.precio) : leidos;
    const l = Nucleo.evaluar(datos), s = datos.senales, c = datos.contexto || {};
    if (l.puntaje == null) throw new Error("sin señales");
    frescura(datos);
    $("puntaje").textContent = String(l.puntaje);
    $("veredicto").textContent = VEREDICTO[l.nivel];
    const enZona = l.senales.filter((x) => x.estado === "zona");
    const provisionales = enZona.filter((x) => x.provisional);
    const puntosProvisionales = provisionales.reduce((t, x) => t + x.peso, 0);
    $("aclaracion").textContent = `${l.puntaje} no es una probabilidad ni una nota: es la suma de los puntos de las señales que hoy se cumplen. ${ACLARACION[l.nivel]}`
      + (provisionales.length ? ` De esos puntos, ${puntosProvisionales} vienen de ${provisionales.length === 1 ? "una señal con datos" : `${provisionales.length} señales con datos`} todavía provisionales.` : "");
    const conteo = $("conteo");
    conteo.className = "chip " + (l.encendidas ? "chip-zona" : "chip-fuera");
    conteo.replaceChildren(el("i"), `${l.encendidas} de ${l.disponibles} señales en zona`);

    // barra ponderada: cada tramo mide lo que pesa su señal
    $("pesos").replaceChildren(...l.senales.map((x) => {
      const tramo = el("div", { "data-estado": x.estado }, el("div", { class: "tramo" }), el("div", { class: "nombre" }, FICHA[x.id].corto, el("small", {}, `${x.peso} puntos`)));
      tramo.style.flex = `${x.peso} 1 0`;
      return tramo;
    }));

    const dato = (nombre, valor, nota) => el("div", {}, el("dt", { class: "rotulo" }, nombre), el("dd", { class: "figura" }, valor), nota ? el("dd", { class: "limite" }, nota) : null);
    $("tira").replaceChildren(
      dato("Precio", usd(datos.precio), enVivo ? el("span", { class: "vivo" }, el("i"), `En vivo · ${enVivo.fuente}`) : "Del último dato del nodo"),
      dato("Promedio de compra", usd(c.costo_promedio), "De quienes hoy tienen bitcoin"),
      dato("Compraron hace poco", usd(c.costo_corto_plazo), "Promedio de quienes compraron hace menos de 155 días"),
      dato("Compraron hace mucho", usd(c.costo_largo_plazo), "Promedio de quienes compraron hace más de 155 días"));

    $("senales").replaceChildren(...l.senales.map((x) => {
      const f = FICHA[x.id];
      const cab = el("div", { class: "senal-arriba" },
        el("span", { class: "chip " + (x.estado === "zona" ? "chip-zona" : "chip-fuera") }, el("i"), x.estado === "zona" ? "En zona de fondo" : x.estado === "fuera" ? "Fuera de zona" : "Sin dato"),
        el("span", { class: "rotulo" }, `Vale ${x.peso} puntos`));
      const tarjeta = el("article", { class: "cristal senal", "data-estado": x.estado }, cab, el("h3", {}, f.nombre));
      if (x.estado === "sin-dato") { tarjeta.append(el("p", {}, "Todavía no hay datos suficientes para esta señal. No cuenta en el puntaje.")); return tarjeta; }
      const [min, max] = f.escala, a = (v) => Math.min(1, Math.max(0, (v - min) / (max - min))) * 100;
      const zona = el("div", { class: "zona" }), punto = el("div", { class: "punto" });
      zona.style.left = (f.zonaBaja ? 0 : a(f.umbral)) + "%";
      zona.style.width = (f.zonaBaja ? a(f.umbral) : 100 - a(f.umbral)) + "%";
      punto.style.left = Math.min(98, Math.max(2, a(f.posicion(s)))) + "%";
      tarjeta.append(
        el("div", { class: "valor" }, el("b", {}, f.valor(s)), el("span", { class: "rotulo" }, f.unidad)),
        el("div", { class: "regla", "aria-hidden": "true" }, zona, punto),
        el("div", { class: "limite" }, f.limite),
        el("p", {}, f.texto(s, c)));
      if (x.provisional) tarjeta.append(el("p", {}, el("strong", {}, "Dato provisional. "), `Esta señal lleva ${datos.dias_sopr} días midiéndose; con menos de 30 puede moverse mucho.`));
      return tarjeta;
    }));

    $("tabla").replaceChildren(...l.senales.map((x) => el("div", {}, el("dt", {}, FICHA[x.id].nombre), el("dd", {}, FICHA[x.id].regla), el("dd", { class: "peso" }, String(x.peso)))));
  }

  function sinDatos() {
    $("frescura").className = "chip chip-aviso";
    $("frescura").replaceChildren(el("i"), "Sin datos");
    $("veredicto").textContent = "No pude leer los datos";
    $("aclaracion").textContent = "El archivo de datos no está disponible en este momento. Vuelve a cargar la página en unos minutos.";
  }

  async function cargar() {
    try {
      const r = await fetch("datos.json", { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
      if (!r.ok) throw new Error("http " + r.status);
      base = await r.json();
      pintar(base);
    } catch (e) { if (!base) sinDatos(); }
  }

  // ---------- precio en tiempo real ----------
  // Se usa la primera fuente; si no entrega nada, se pasa a la siguiente. Si ninguna responde, queda el precio del nodo.
  const FUENTES = [
    { nombre: "Coinbase", url: "wss://ws-feed.exchange.coinbase.com", pedir: { type: "subscribe", product_ids: ["BTC-USD"], channels: ["ticker"] },
      leer: (j) => (j.type === "ticker" ? Number(j.price) : null) },
    { nombre: "Kraken", url: "wss://ws.kraken.com/v2", pedir: { method: "subscribe", params: { channel: "ticker", symbol: ["BTC/USD"] } },
      leer: (j) => (j.channel === "ticker" && j.data && j.data[0] ? Number(j.data[0].last) : null) },
  ];
  let turno = 0, espera = 0, pendiente = false;
  function repintar() {
    if (pendiente || !base) return;
    pendiente = true;
    setTimeout(() => { pendiente = false; try { pintar(base); } catch (e) { /* se conserva lo anterior */ } }, 1000); // a lo más una vez por segundo
  }
  function conectar() {
    const f = FUENTES[turno];
    let ws, llego = false;
    try { ws = new WebSocket(f.url); } catch (e) { return reintentar(false); }
    const guardia = setTimeout(() => { if (!llego) ws.close(); }, 10000);
    ws.onopen = () => ws.send(JSON.stringify(f.pedir));
    ws.onmessage = (m) => {
      let p = null;
      try { p = f.leer(JSON.parse(m.data)); } catch (e) { /* mensaje que no es precio */ }
      if (!(p > 0)) return;
      llego = true; espera = 0;
      if (!vivo || Math.round(vivo.precio) !== Math.round(p) || vivo.fuente !== f.nombre) { vivo = { precio: p, fuente: f.nombre, t: Date.now() }; repintar(); } else vivo.t = Date.now();
    };
    ws.onerror = () => {};
    ws.onclose = () => { clearTimeout(guardia); reintentar(llego); };
  }
  function reintentar(habiaLlegado) {
    if (!habiaLlegado) turno = (turno + 1) % FUENTES.length;
    espera = Math.min(espera + 1, 6);
    setTimeout(conectar, 1000 * 2 ** espera);
  }

  cargar();
  conectar();
  setInterval(cargar, 10 * 60 * 1000); // las señales cambian cada hora: basta con releer cada 10 minutos
  setInterval(() => { if (base) repintar(); }, 30000); // refresca "hace X min" y quita el aviso de en vivo si el precio dejó de llegar
})();
