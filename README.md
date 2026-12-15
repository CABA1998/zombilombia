# Zombilombia y el jardín furioso

Juego de jefes para navegador, inventado por mi hijo (5 años) y programado por mí, su papá.
Es el primero de los minijuegos de [carlosb.dev](https://carlosb.dev).

Un zombi con una **pistola de cerebros** recorre el vecindario. En cada jardín vive un jefe
planta. Al vencerlo gana monedas y se abre el jardín siguiente. Con las monedas compra
poderes en la **Tienda**. Al vencer a los 5 jefes del Mundo 1 se abre el camino al Mundo 2.

## Cómo jugar

Abre `index.html` en el navegador (doble clic). No necesita instalar nada.

| Acción            | Teclado            | Celular              |
|-------------------|--------------------|----------------------|
| Caminar en mapa   | flechas            | tocar a dónde ir     |
| Entrar a un lugar | Espacio            | tocar el lugar       |
| Caminar (pelea)   | ← → (o A D)        | joystick a los lados |
| Saltar            | ↑ (o W, K)         | joystick hacia arriba |
| Agacharse         | ↓ (o S)            | joystick hacia abajo |
| Disparar          | Espacio (o J, X)   | botón 🧠              |
| Volver al mapa    | —                  | botón 🏠              |
| Volver a Juegos   | —                  | botón 🎮 (en carlosb.dev) |
| Sonido            | M                  | botón 🔊              |

En el celular o la tablet, el joystick aparece donde se pone el dedo en la mitad izquierda de la
pantalla; a la derecha queda solo el botón de disparar.

En carlosb.dev el juego se abre desde la página de minijuegos, donde cada niño elige su perfil (apodo
y avatar, dentro de una familia con código y PIN de los papás). Ahí el progreso es de cada niño y se
guarda también en la nube. Abierto por fuera (doble clic en `index.html`), el progreso se guarda solo
en ese navegador y en la pantalla de inicio está "Borrar partida" para empezar de cero.

## Mundo 1: El Vecindario

| Jardín | Jefe                     | Ataques (fase 2 = cuando se enoja)                                         |
|--------|--------------------------|----------------------------------------------------------------------------|
| 1      | El Gran Lanzaguisantes   | guisantes que ruedan, que caen y directos · fase 2: guisantes de fuego     |
| 2      | El Girasol               | láseres de sol y rayitos · fase 2: girasol gigante que rebota y se encoge  |
| 3      | La Cebolla Llorona       | lágrimas de ácido · fase 2: salta encima del zombi y pierde capas          |
| 4      | Doña Bumerania           | bumeranes de hoja (bajos: salta, altos: agáchate) · fase 2: remolino, tres seguidos y bumerán gigante |
| 5      | Las Cerezas Kabum        | bombas con círculo rojo, bombas que ruedan, huesitos · fase 2: cuentan 3-2-1 y explotan (ola de fuego) |

Al vencer a las Cerezas Kabum se abre el camino al Mundo 2.

## Tienda de poderes

| Poder             | Precio   | Qué hace                                                        |
|-------------------|----------|-----------------------------------------------------------------|
| Corazón extra     | 3, 5, 8  | +1 corazón (hasta 3)                                            |
| Cerebros rápidos  | 5        | dispara más rápido                                              |
| Cerebro doble     | 8        | dispara 2 cerebros                                              |
| Cerebro gigante   | 10       | cerebros más grandes y fuertes                                  |
| Tapa de basura    | 8        | para un golpe; vuelve a los 12 segundos                         |
| Tenis saltarines  | 9        | doble salto en el aire                                          |
| Vendas de momia   | 10       | con 1 corazón se envuelve y recupera 2 (una vez por pelea)      |

Dificultad: sube jardín por jardín. Cada jardín de `js/worlds.js` tiene `hp` (vida del jefe) y `pace`
(velocidad de sus ataques): 0.8 / 0.85 / 0.9 / 2.0 / 2.6 de vida y 0.85 a 1.0 de velocidad, porque para los
últimos jefes el zombi ya tiene poderes de ataque. El zombi empieza con 6 corazones (`EASY` en `js/fight.js`). Desde el
jardín 4 los cerebros atraviesan los ataques del jefe (no los rompen): hay que esquivarlos.
Se ajustó con las estadísticas de partidas reales.

## Archivos

```
index.html              página, botones táctiles, orden de los scripts
style.css
js/config.js            dirección de la API (vacía = sin registros)
js/core.js              pantalla, controles, sonido, dibujos compartidos, guardado, escenas
js/net.js               registros anónimos en la base de datos
js/worlds.js            mundos y jardines  ← aquí se registra cada jefe nuevo
js/fight.js             la pelea (sirve para cualquier jefe)
js/bosses/*.js          un archivo por jefe
js/map.js               mapa del vecindario
js/shop.js              tienda de poderes  ← aquí están los poderes y precios
js/main.js              pantalla de inicio
server/                 API de los minijuegos (AWS Lambda + MongoDB Atlas): familias, perfiles,
                        progreso por niño y registros; con su script de despliegue
```

### Agregar un jefe nuevo

1. Copiar `js/bosses/lanzaguisantes.js` como `js/bosses/<nombre>.js` y cambiar su nombre,
   ataques y dibujo. Debe registrarse con `Z.bosses.<nombre> = { name, icon, create }`.
2. En `js/worlds.js`, poner `boss: '<nombre>'` en su jardín.
3. Agregar `<script src="js/bosses/<nombre>.js"></script>` en `index.html`.

## Registros (base de datos)

Cada dispositivo recibe un código anónimo al azar (no se guarda ningún dato personal). El juego
manda a la API:

- `session`: cuándo se abre el juego
- `fight_start` / `fight_end`: jefe, resultado (`win`, `lose`, `quit`), segundos, golpes recibidos,
  vida que le quedó al jefe
- `buy`: poderes comprados
- una copia del progreso

Con eso se ve qué jefe es muy difícil o muy fácil (`GET <api>/stats`).

### Desplegar la API

1. En [MongoDB Atlas](https://cloud.mongodb.com): crear un clúster gratis (M0), un usuario de base
   de datos, y en *Network Access* permitir `0.0.0.0/0` (Lambda no tiene IP fija). Copiar el
   connection string `mongodb+srv://...`.
2. Con Docker Desktop encendido y un perfil de AWS con permisos de IAM y Lambda:

   ```powershell
   aws sso login --profile <perfil>
   .\server\deploy.ps1 -AwsProfile <perfil>
   ```

   El script pide el connection string sin mostrarlo, crea la función `zombilombia-api` con su
   URL pública y escribe esa URL en `js/config.js`.

Todas las rutas son relativas, así que el juego funciona dentro de una subcarpeta de otra página
(en carlosb.dev vive en `games/zombilombia/`).
