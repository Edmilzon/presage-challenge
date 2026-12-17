'use strict';

const {
  SmartSpectraSDK,
  ProcessingStatus,
  ValidationCode,
  breathingMetrics,
  cardioMetrics,
} = require('@smartspectra/node-sdk/renderer');
const { decodeMetrics } = require('@smartspectra/node-sdk/messages');
const { Chart } = require('chart.js/auto');

const $ = (id) => document.getElementById(id);
const els = {
  consentGate: $('consent-gate'),
  consentCheckbox: $('consent-checkbox'),
  btnConsent: $('btn-consent'),
  appMain: $('app-main'),
  preview: $('preview'),
  statusBadge: $('status-badge'),
  validation: $('validation'),
  errorBanner: $('error-banner'),
  errorCode: $('error-code'),
  errorMessage: $('error-message'),
  readoutPulse: $('readout-pulse'),
  readoutBreathing: $('readout-breathing'),
  btnStart: $('btn-start'),
  btnStop: $('btn-stop'),
};

els.consentCheckbox.addEventListener('change', () => {
  els.btnConsent.disabled = !els.consentCheckbox.checked;
});
els.btnConsent.addEventListener('click', () => {
  els.consentGate.hidden = true;
  els.appMain.hidden = false;
});

function makeChart(canvasId, yLabel) {
  const ctx = document.getElementById(canvasId).getContext('2d');
  return new Chart(ctx, {
    type: 'line',
    data: { datasets: [{ data: [], borderColor: '#5fb8e8', borderWidth: 1.5, pointRadius: 0 }] },
    options: {
      animation: false,
      parsing: false,
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: {
        x: { type: 'linear', title: { display: true, text: 'segundos', color: '#8891a7' }, ticks: { color: '#8891a7', maxTicksLimit: 8 }, grid: { color: '#242a38' } },
        y: { title: { display: !!yLabel, text: yLabel || '', color: '#8891a7' }, ticks: { color: '#8891a7' }, grid: { color: '#242a38' } },
      },
    },
  });
}

const charts = {
  pulse: makeChart('chart-pulse', 'BPM'),
  breathing: makeChart('chart-breathing', 'resp/min'),
};

const accumulated = { pulse: [], breathing: [] };
let timeOriginUs = null;

function tsToNumber(ts) {
  if (ts == null) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'bigint') return Number(ts);
  if (typeof ts.toNumber === 'function') return ts.toNumber();
  return Number(ts);
}

function appendAndRedraw(buffer, chart, newMeasurements, t0Us) {
  if (!newMeasurements || newMeasurements.length === 0) return;
  for (const m of newMeasurements) buffer.push(m);
  chart.data.datasets[0].data = buffer.map((m) => ({
    x: (tsToNumber(m.timestamp) - t0Us) / 1_000_000,
    y: m.value,
  }));
  chart.update('none');
}

function lastValue(arr) {
  return arr && arr.length ? arr[arr.length - 1].value : null;
}

function clearCharts() {
  accumulated.pulse.length = 0;
  accumulated.breathing.length = 0;
  timeOriginUs = null;
  for (const c of Object.values(charts)) {
    c.data.datasets[0].data = [];
    c.update('none');
  }
  els.readoutPulse.textContent = '—';
  els.readoutBreathing.textContent = '—';
}

function handleMetrics(metrics) {
  const firstTs = metrics.breathing?.rate?.[0]?.timestamp ?? metrics.cardio?.pulseRate?.[0]?.timestamp;
  if (timeOriginUs === null && firstTs != null) timeOriginUs = tsToNumber(firstTs);
  const t0 = timeOriginUs ?? 0;

  appendAndRedraw(accumulated.pulse, charts.pulse, metrics.cardio?.pulseRate, t0);
  appendAndRedraw(accumulated.breathing, charts.breathing, metrics.breathing?.rate, t0);

  const pr = lastValue(metrics.cardio?.pulseRate);
  if (pr != null) els.readoutPulse.textContent = pr.toFixed(0);
  const br = lastValue(metrics.breathing?.rate);
  if (br != null) els.readoutBreathing.textContent = br.toFixed(0);
}

let sdk = null;

async function buildSdk() {
  const apiKey = await window.vitalsApp.getApiKey();
  if (!apiKey) {
    throw new Error('Falta SMARTSPECTRA_API_KEY. Copia .env.example a .env y agrega tu clave.');
  }

  sdk = new SmartSpectraSDK({
    apiKey,
    requestedMetrics: [...breathingMetrics, ...cardioMetrics],
    enableAccumulatedOutput: false,
  });

  sdk.on('processingStatus', (status) => {
    const name = Object.keys(ProcessingStatus).find((k) => ProcessingStatus[k] === status) || `Status(${status})`;
    const label = name.replace(/^k/, '');
    els.statusBadge.textContent = label;
    els.statusBadge.className = `status status-${label.toLowerCase()}`;
    const running = status === ProcessingStatus.kStarting || status === ProcessingStatus.kRunning;
    els.btnStart.disabled = running || status === ProcessingStatus.kStopping;
    els.btnStop.disabled = !running;
  });

  sdk.on('validationStatus', (code, _ts, hint) => {
    const name = Object.keys(ValidationCode).find((k) => ValidationCode[k] === code) || `Code(${code})`;
    els.validation.textContent = name.replace(/^k/, '') + (hint ? ` — ${hint}` : '');
    els.validation.className = 'hint ' + (code === ValidationCode.kOk ? 'hint-ok' : 'hint-warn');
  });

  sdk.on('metrics', (buf) => {
    try {
      handleMetrics(decodeMetrics(buf));
    } catch (err) {
      console.error('No se pudo decodificar el paquete de métricas:', err);
    }
  });

  sdk.on('error', (code, message, retryable) => {
    els.errorBanner.hidden = false;
    els.errorCode.textContent = code;
    els.errorMessage.textContent = retryable ? `${message} (reintentable)` : message;
  });

  sdk.on('streamAvailable', (stream) => {
    els.preview.srcObject = stream;
    els.preview.play().catch(() => {});
  });
}

async function startMeasurement() {
  els.btnStart.disabled = true;
  els.errorBanner.hidden = true;
  clearCharts();
  try {
    if (!sdk) await buildSdk();
    await sdk.start();
  } catch (err) {
    els.errorBanner.hidden = false;
    els.errorCode.textContent = err.code ?? 'JS';
    els.errorMessage.textContent = err.message;
    els.btnStart.disabled = false;
  }
}

async function stopMeasurement() {
  els.btnStop.disabled = true;
  try {
    if (sdk) await sdk.stop();
  } catch (err) {
    console.error('stop() falló:', err);
  }
  els.preview.srcObject = null;
  if (sdk) {
    try { sdk.destroy(); } catch { /* ya destruido */ }
    sdk = null;
  }
  els.btnStart.disabled = false;
}

els.btnStart.addEventListener('click', startMeasurement);
els.btnStop.addEventListener('click', stopMeasurement);

window.addEventListener('beforeunload', () => {
  if (sdk) { try { sdk.destroy(); } catch { /* ya destruido */ } }
});
