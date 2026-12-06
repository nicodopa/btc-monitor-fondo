# BTC monitor de fondo

¿Bitcoin está en zona de fondo? Seis mediciones de la red Bitcoin, combinadas en un puntaje de 0 a 100.

No predice el precio. Muestra cuántas de las condiciones que acompañaron a los fondos anteriores se cumplen hoy.

**Míralo aquí: https://nicodopa.github.io/btc-monitor-fondo/**

## Las señales y sus pesos

| Señal | Se enciende cuando | Puntos |
|---|---|---|
| Precio bajo el promedio de compra | El precio está por debajo de lo que pagaron en promedio quienes hoy tienen bitcoin (MVRV menor que 1) | 25 |
| Venden en pérdida quienes compraron hace mucho | Lo que venden quienes compraron hace más de 155 días sale por menos de lo que pagaron (SOPR de 7 días menor que 1) | 20 |
| Bitcoin en pérdida | Más del 40% del bitcoin que existe vale hoy menos que cuando se movió por última vez | 15 |
| Mineros apagando máquinas | El poder de cómputo de la red, promedio de 30 días, cae bajo el de 60 días, o acaba de volver a subir | 15 |
| Ingresos de los mineros | Los mineros ganan menos de la mitad de su promedio anual (Puell menor que 0,5) | 15 |
| Venden en pérdida quienes compraron hace poco | Lo que venden quienes compraron hace menos de 155 días sale por menos de lo que pagaron (SOPR de 7 días menor que 1) | 10 |

Un fondo es el punto más bajo del precio en una caída larga; solo se reconoce después. El puntaje es la suma de los puntos de las señales encendidas: no es una probabilidad. Las reglas están en `src/nucleo.js`, y las usan por igual la página y el exportador.

Una señal sin dato no cuenta: el puntaje se calcula sobre las que sí tienen.

## Qué dice y qué no

- **No es una señal de compra.** Un puntaje alto dice que hoy se cumplen las condiciones de fondos anteriores. No dice que el precio vaya a subir, ni cuándo.
- **Las señales pueden durar meses.** En 2022 varias estuvieron encendidas durante medio año mientras el precio seguía bajando.
- **Son pocos casos.** Bitcoin ha tenido un puñado de fondos de ciclo. Los umbrales salen de esa historia corta.
- **Los datos vienen de un solo nodo.** Si ese nodo se detiene, la página avisa que los datos están viejos.
- **Algunas señales son provisionales.** Las de venta en pérdida necesitan 30 días de mediciones; mientras no los tengan, la página lo indica.

## De dónde salen los datos

Un nodo Bitcoin Core propio recorre la cadena y calcula las señales. Cada hora, un exportador escribe `datos.json` y lo sube a este repositorio. La página lee ese archivo.

El precio va en vivo: la página lo recibe de Coinbase, o de Kraken si el primero no responde. Con ese precio recalcula al instante la señal del promedio de compra, que es el precio dividido por ese promedio; las demás solo cambian cuando el nodo publica. Si ninguna fuente responde, queda el precio del último dato del nodo.

- **El historial de `datos.json` es público.** Cada actualización es un commit: cualquiera puede ver qué decía la página en cada momento.
- **Solo salen datos de toda la red.** El exportador (`tools/exportar.js`) copia una lista cerrada de campos; nada de una billetera puede pasar.
- **El cálculo de las señales no está en este repositorio.** Aquí están los resultados y la regla del puntaje; el programa que recorre la cadena corre en el nodo.

## No confíes: verifica

- **Lista cerrada de conexiones.** La regla de seguridad (CSP) al inicio de `index.html` solo permite leer archivos del mismo sitio y el precio en vivo de Coinbase o Kraken. La página no habla con ningún otro servidor.
- **Código fijado.** La misma regla lleva el `sha256` del programa y del estilo.
- **Armado reproducible.** `index.html` sale de `src/` con `node tools/armar.js`, siempre idéntico. La integración continua lo comprueba en cada cambio.
- **Sin dependencias.** Todo el código está en este repositorio.

## Desarrollo

```
src/nucleo.js      regla del puntaje y filtro de lo que se publica
src/app.js         la página
src/estilo.css     estilo
src/pagina.html    plantilla
tools/armar.js     genera index.html
tools/exportar.js  convierte la salida del nodo en datos.json
datos.json         los datos publicados
pruebas/           pruebas
```

```
node pruebas/nucleo.test.js      # pruebas
node tools/armar.js              # genera index.html
python3 -m http.server 8765      # para verla en local: http://127.0.0.1:8765
```

## De la misma serie

[BTC a la vista](https://github.com/nicodopa/btc-alavista): revisa si tu bitcoin tiene la clave pública expuesta.

## Créditos y licencia

Código bajo licencia MIT. Las tipografías Unbounded y Manrope se distribuyen bajo la SIL Open Font License 1.1.

Información educativa. No es asesoría financiera.
