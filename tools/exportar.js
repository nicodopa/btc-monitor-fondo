// Convierte la salida del monitor (JSON por la entrada estándar) en datos.json, el archivo que lee la página.
// Uso: <comando que entrega las métricas> | node tools/exportar.js
const fs = require("fs"), path = require("path");
const N = require("../src/nucleo.js");
const destino = path.join(__dirname, "..", "datos.json");

let m;
try { m = JSON.parse(fs.readFileSync(0, "utf8")); } catch (e) { console.error("La entrada no es JSON válido: no se toca datos.json"); process.exit(1); }
const nuevo = N.desdeMonitor(m, new Date().toISOString().replace(/\.\d+Z$/, "Z"));
const lectura = N.evaluar(nuevo);
if (lectura.puntaje == null || !nuevo.precio || !nuevo.bloque) { console.error("Faltan datos esenciales: no se toca datos.json"); process.exit(1); }

let anterior = null;
try { anterior = JSON.parse(fs.readFileSync(destino, "utf8")); } catch (e) { /* primera vez */ }
if (anterior && anterior.bloque > nuevo.bloque) { console.error("El monitor entregó un bloque más antiguo que el publicado: no se toca datos.json"); process.exit(1); }

fs.writeFileSync(destino, JSON.stringify(N.conHistorial(nuevo, anterior), null, 1) + "\n");
console.log(`datos.json: puntaje ${lectura.puntaje}, ${lectura.encendidas} de ${lectura.disponibles} señales, bloque ${nuevo.bloque}`);
