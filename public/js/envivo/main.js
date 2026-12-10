/**
 * Controlador principal de la pantalla TV alterna /envivo:
 * - Recibe actualizaciones instantáneas vía SSE (/api/envivo/stream) + respaldo polling cada 4s
 * - Mantiene el título dinámico tipo slideshow sin reiniciarlo en cada voto
 */
import { apiFetch } from '../shared/api.js';
import { mountCtaSlideshow } from '../shared/slideshow.js';
import { renderEnvivoScreen } from './liveView.js';

const POLL_MS = 4000;

const stageEl = document.getElementById('envivo-stage');
const ctaPhraseEl = document.getElementById('envivo-cta-phrase');
const modePillEl = document.getElementById('envivo-mode-pill');
const liveStatusEl = document.getElementById('live-status');
const statConectadosEl = document.getElementById('stat-conectados');
const statTotalEl = document.getElementById('stat-total');
const statJugadoresEl = document.getElementById('stat-jugadores');
const statPadresEl = document.getElementById('stat-padres');
const statNivelEl = document.getElementById('stat-nivel');
const joinUrlEl = document.getElementById('join-url');
const lastSyncEl = document.getElementById('last-sync');
const btnFullscreen = document.getElementById('btn-fullscreen');

let lastKey = '';
let sseSource = null;
let sseErrors = 0;

function resolvePublicJoinUrl(lanBaseUrl) {
  const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const base = isLocalHost && lanBaseUrl ? lanBaseUrl : window.location.origin;
  return `${base}/encuesta`;
}

function updateChrome(tvState) {
  const { modo, sala, resumen, actualizadoEn } = tvState;
  joinUrlEl.textContent = resolvePublicJoinUrl(resumen?.lanBaseUrl);
  modePillEl.textContent = modo === 'envivo' ? '🎙️ MODO EN VIVO' : '⏸ MODO EN VIVO INACTIVO';
  modePillEl.className = `badge ${modo === 'envivo' ? 'badge-lime' : 'badge-orange'}`;

  statConectadosEl.textContent = String(sala?.conectados || 0);
  statTotalEl.textContent = String(resumen?.participantes?.total || 0);
  statJugadoresEl.textContent = String(resumen?.participantes?.jugadores || 0);
  statPadresEl.textContent = String(resumen?.participantes?.padres || 0);
  statNivelEl.textContent =
    resumen?.participantes?.total > 0 ? `${resumen.global.puntajePonderado}%` : '0%';

  const time = new Date(actualizadoEn || Date.now()).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  lastSyncEl.textContent = `Sync ${time}`;
}

function applyTvState(tvState) {
  updateChrome(tvState);

  const key = JSON.stringify([
    tvState.modo,
    tvState.estado,
    tvState.preguntaActual?.preguntaId,
    tvState.preguntaActual?.opciones?.map((o) => o.texto),
    tvState.sala?.conectados,
    tvState.sala?.respondieronActual,
    tvState.resumen?.participantes?.total,
    tvState.resumen?.global?.puntajePonderado,
    tvState.resumen?.atributos?.map((a) => [a.porcentaje, a.peso]),
  ]);

  if (key !== lastKey || !stageEl.innerHTML.trim()) {
    lastKey = key;
    renderEnvivoScreen(stageEl, tvState);
  }
}

async function fetchTvState() {
  try {
    const data = await apiFetch('/api/envivo/tv');
    liveStatusEl.textContent = 'EN VIVO';
    applyTvState(data);
    // Si el stream SSE se había cerrado por desconexión temporal, reconectarlo al volver el servidor
    if (!sseSource) connectSSE();
  } catch {
    liveStatusEl.textContent = 'Reconectando...';
  }
}

function connectSSE() {
  if (typeof EventSource === 'undefined' || sseSource) return;
  sseErrors = 0;
  sseSource = new EventSource('/api/envivo/stream');
  sseSource.addEventListener('live-update', (event) => {
    try {
      sseErrors = 0;
      const data = JSON.parse(event.data);
      liveStatusEl.textContent = 'EN VIVO';
      applyTvState(data);
    } catch {
      // Ignorar error de parseo
    }
  });
  sseSource.onerror = () => {
    sseErrors += 1;
    liveStatusEl.textContent = 'Sync 4s';
    if (sseErrors >= 2 && sseSource) {
      sseSource.close();
      sseSource = null;
    }
  };
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

async function init() {
  joinUrlEl.textContent = `${window.location.origin}/encuesta`;
  mountCtaSlideshow(ctaPhraseEl, undefined, 3600);

  btnFullscreen.addEventListener('click', toggleFullscreen);
  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'f') toggleFullscreen();
  });

  await fetchTvState();
  connectSSE();
  setInterval(fetchTvState, POLL_MS);
}

init();
