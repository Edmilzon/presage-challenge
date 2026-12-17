# Vitals from Camera — Presage Challenge submission

App de escritorio (Electron) que mide **pulso cardíaco** y **frecuencia respiratoria en vivo** usando solo la cámara web, con el [SmartSpectra SDK de Presage](https://presagetech.com/docs/smartspectra-sdk) (`@smartspectra/node-sdk`).

Hecho para el [Presage Challenge](https://dev.to/challenges/presage-2026-12-09) de DEV Community. Tag de submission: `#presagechallenge`.

## Señal en vivo usada

- **Pulso (BPM)** y **frecuencia respiratoria (resp/min)**, estimados por fotopletismografía remota (rPPG) a partir del video de la cámara.
- Las métricas se grafican en tiempo real y se muestran como lectura numérica actualizada.

## Consentimiento y manejo de datos

- El video de la cámara **no se graba ni se guarda en disco**.
- Los cuadros de video se procesan localmente por el SDK y se envían a la API de Presage (SmartSpectra) para calcular pulso/respiración; no hay otro servicio de IA ni almacenamiento adicional de video por parte de esta app.
- La app pide consentimiento explícito (checkbox) antes de activar la cámara — ver pantalla de consentimiento al abrir la app.
- No se hacen diagnósticos médicos ni se toman decisiones clínicas con estos datos: es una demo con fines de aprendizaje/bienestar general.
- No hay monitoreo encubierto: la cámara solo se activa al presionar "Iniciar" y se libera al presionar "Detener" o cerrar la app.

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

## Credenciales de prueba

Esta app no requiere login — solo la API key de SmartSpectra en `.env` (ver arriba).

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
