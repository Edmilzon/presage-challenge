# Vitals from Camera — Presage Challenge submission

App de escritorio (Electron) que mide **pulso cardíaco** y **frecuencia respiratoria en vivo**, usando solo la cámara web, con el [SmartSpectra SDK de Presage](https://presagetech.com/docs/smartspectra-sdk) (`@smartspectra/node-sdk`).

Hecho para el [Presage Challenge](https://dev.to/challenges/presage-2026-12-09) de DEV Community. Tag de submission: `#presagechallenge`.

## What I Built

Una app de Electron para Windows/macOS/Linux que activa la cámara, calcula pulso cardíaco y frecuencia respiratoria en tiempo real por fotopletismografía remota (rPPG), y los muestra como lectura numérica en vivo y como gráfica que crece mientras dura la medición. Antes de encender la cámara, el usuario debe pasar por una pantalla de consentimiento explícito que explica qué se mide y qué pasa con los datos.

## Demo

_Pendiente: enlace al video demo (pulso/respiración moviéndose en vivo al mover la app)._

## Code

Repositorio: https://github.com/Edmilzon/presage-challenge

Instrucciones de instalación completas más abajo, en [Instalación y ejecución](#instalación-y-ejecución).

## How It Responds to Human Signals

- **Señal en vivo usada:** pulso cardíaco (BPM) y frecuencia respiratoria (resp/min), vía `@smartspectra/node-sdk` (`breathingMetrics` + `cardioMetrics`).
- **Integración del SDK:**
  - Proceso principal (`src/main.js`): crea la ventana, registra el puente IPC del SDK con `bindSmartSpectraIpc(win)` y restringe el permiso de cámara solo a video y solo a la página local (`file://`).
  - Preload (`src/preload.js`): expone el bridge del SDK (`@smartspectra/node-sdk/preload`) al proceso de renderer con `contextIsolation`/`sandbox` activados, además de un canal propio para pedir la API key por IPC.
  - Renderer (`src/renderer.js`): construye `SmartSpectraSDK`, arranca/detiene la medición, y reacciona en tiempo real a los eventos `metrics` (decodificados con `decodeMetrics`), `validationStatus` (calidad de la señal: iluminación, encuadre) y `processingStatus` (estado de la sesión), actualizando lecturas y gráficos (Chart.js) cuadro a cuadro.
- **Respuesta en tiempo real:** cada paquete de métricas actualiza inmediatamente el número de BPM/resp-min en pantalla y agrega un punto a la gráfica correspondiente; si la señal pierde calidad (mala luz, cara fuera de cuadro), el badge de validación cambia de estado para guiar al usuario a reposicionarse.

## Prize Categories

Aplica a la categoría general del Presage Challenge (uso del SDK SmartSpectra para una señal de vitals en vivo). No aplica a ninguna categoría de patrocinador adicional.

## Consent and Data Handling

- La app **no muestra la cámara ni mide nada hasta que el usuario acepta explícitamente** un checkbox de consentimiento en la primera pantalla.
- El video de la cámara **no se graba ni se guarda en disco** en ningún momento.
- Los cuadros de video se procesan por el SDK SmartSpectra y se envían a la **API de Presage** (`physiology.presagetech.com`) únicamente para calcular pulso y respiración; esta app no usa ningún otro servicio de IA ni backend propio para procesar video o métricas.
- El SDK puede enviar telemetría técnica de uso/diagnóstico a Presage como parte de su funcionamiento normal (ver términos de Presage); esta app no agrega telemetría ni analítica propia.
- **No se guardan ni comparten métricas de salud** más allá de la sesión en memoria del proceso: al cerrar la app o detener la medición, los datos en memoria se descartan.
- La cámara se activa **solo** mientras la medición está corriendo (botón "Iniciar") y se libera de inmediato al presionar "Detener" o cerrar la ventana.
- **No se hacen diagnósticos médicos ni se toman decisiones clínicas** con estos datos: es una demo de bienestar/aprendizaje, no un dispositivo médico.
- **No hay monitoreo encubierto ni sin consentimiento**: la app solo corre en primer plano, con la pantalla de consentimiento como paso obligatorio previo a cualquier acceso a cámara.

## Requisitos

- Node.js 20+ (recomendado 24 LTS).
- Windows x64, macOS Apple Silicon, o Linux x64/ARM64.
- Una API key gratuita de [physiology.presagetech.com](https://physiology.presagetech.com/).

## Instalación y ejecución

```powershell
npm install
```

Copia `.env.example` a `.env` y pega tu API key:

```powershell
Copy-Item .env.example .env
```

Edita `.env`:

```
SMARTSPECTRA_API_KEY=tu_api_key_aqui
```

Compila el bundle del renderer y arranca la app:

```powershell
npm start
```

(`npm start` corre `npm run build` automáticamente antes de abrir Electron. Usa `npm run watch` en otra terminal si vas a editar `src/renderer.js`.)

En la ventana: acepta el consentimiento → **Continuar** → **Iniciar** → acepta el permiso de cámara del sistema. En unos segundos deberían empezar a moverse las lecturas de Pulso y Respiración y sus gráficas.

## Credenciales de prueba

Esta app no requiere login — solo la API key de SmartSpectra en `.env` (ver arriba). No hay cuentas ni usuarios que crear para probarla.

## Estructura del proyecto

```
src/
  main.js      # proceso principal: ventana, permisos de cámara, IPC del SDK
  preload.js   # puente de contexto: expone el SDK y la API key al renderer
  renderer.js  # UI: consentimiento, start/stop, gráficos en vivo
public/
  index.html
  styles.css
dist/
  renderer.bundle.js  # generado por esbuild (no se versiona)
```

## Notas técnicas

- `requestedMetrics` incluye `breathingMetrics` y `cardioMetrics` (pulso, presión arterial relativa, HRV); la UI solo muestra pulso y respiración.
- La API key se guarda en `.env` (no versionado) y se lee en el proceso principal; el renderer la pide por IPC en vez de tenerla incrustada en el bundle.
- `contextIsolation: true` y `sandbox: true` en el `BrowserWindow`; el acceso a cámara se restringe a la página local (`file://`) y solo para video.
