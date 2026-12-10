/**
 * Controlador principal de /presentacion (portada unificada):
 * - Título dinámico tipo slideshow persistente en cabecera
 * - Actualización automática cada 5 segundos (polling) + SSE en vivo
 * - Rotación automática de bloques de preguntas dentro del panel de gráficas
 * - Barra inferior compacta con Participantes en vivo, Jugadores, Padres y Nivel del Personaje
 */
import { apiFetch } from '../shared/api.js';
import { mountCtaSlideshow } from '../shared/slideshow.js';
import { renderConsolidatedPortada } from './slides.js';

const POLL_INTERVAL_MS = 5000;
const QUESTION_PAGE_ROTATE_MS = 10000;

const stageEl = document.getElementById('pres-stage');
const ctaPhraseEl = document.getElementById('pres-cta-phrase');
const liveStatusEl = document.getElementById('live-status');
const statTotalEl = document.getElementById('stat-total');
const statJugadoresEl = document.getElementById('stat-jugadores');
const statPadresEl = document.getElementById('stat-padres');
const statNivelEl = document.getElementById('stat-nivel');
const joinUrlEl = document.getElementById('join-url');
const lastSyncEl = document.getElementById('last-sync');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnToggleAuto = document.getElementById('btn-toggle-auto');

let summary = null;
let questionPage = 0;
let autoCycleQuestions = true;
let sseSource = null;
let sseErrors = 0;

function resolvePublicJoinUrl(lanBaseUrl) {
  const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const base = isLocalHost && lanBaseUrl ? lanBaseUrl : window.location.origin;
  return `${base}/encuesta`;
}

function updateBottomMetrics(data) {
  if (!data) return;
  joinUrlEl.textContent = resolvePublicJoinUrl(data.lanBaseUrl);
  statTotalEl.textContent = String(data.participantes.total);
  statJugadoresEl.textContent = String(data.participantes.jugadores);
  statPadresEl.textContent = String(data.participantes.padres);
  statNivelEl.textContent =
    data.participantes.total > 0 ? `${data.global.puntajePonderado}%` : '0%';

  const time = new Date(data.actualizadoEn).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  lastSyncEl.textContent = `Sync ${time}`;
}

function paintPortada() {
  renderConsolidatedPortada(stageEl, {
    summary,
    questionPage,
    onPrevPage: () => {
      questionPage -= 1;
      paintPortada();
    },
    onNextPage: () => {
      questionPage += 1;
      paintPortada();
    },
  });
}

function applyNewSummary(data) {
  const prevKey = summary
    ? JSON.stringify([
        summary.participantes.total,
        summary.global.puntajePonderado,
        summary.atributos.map((a) => [a.porcentaje, a.peso]),
        summary.preguntas.map((q) => [q.id, q.totalRespuestas, q.aciertos]),
      ])
    : '';
  const nextKey = JSON.stringify([
    data.participantes.total,
    data.global.puntajePonderado,
    data.atributos.map((a) => [a.porcentaje, a.peso]),
    data.preguntas.map((q) => [q.id, q.totalRespuestas, q.aciertos]),
  ]);

  summary = data;
  updateBottomMetrics(data);

  if (prevKey !== nextKey || !stageEl.innerHTML.trim()) {
    paintPortada();
  }
}

async function fetchSummary() {
  try {
    const data = await apiFetch('/api/presentacion/resumen');
    liveStatusEl.textContent = 'EN VIVO';
    applyNewSummary(data);
    if (!sseSource) connectSSE();
  } catch {
    liveStatusEl.textContent = 'Reconectando...';
  }
}

function connectSSE() {
  if (typeof EventSource === 'undefined' || sseSource) return;
  sseErrors = 0;

  sseSource = new EventSource('/api/presentacion/stream');
  sseSource.addEventListener('update', (event) => {
    try {
      sseErrors = 0;
      const data = JSON.parse(event.data);
      liveStatusEl.textContent = 'EN VIVO';
      applyNewSummary(data);
    } catch {
      // Ignorar payload inválido
    }
  });

  sseSource.onerror = () => {
    sseErrors += 1;
    liveStatusEl.textContent = 'Sync 5s';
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

function bindControls() {
  btnFullscreen.addEventListener('click', toggleFullscreen);
  btnToggleAuto.addEventListener('click', () => {
    autoCycleQuestions = !autoCycleQuestions;
    btnToggleAuto.textContent = autoCycleQuestions ? '⏸ Pausar preguntas' : '▶ Rotar preguntas';
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      questionPage += 1;
      paintPortada();
    } else if (e.key === 'ArrowLeft') {
      questionPage -= 1;
      paintPortada();
    } else if (e.key.toLowerCase() === 'f') {
      toggleFullscreen();
    }
  });
}

async function init() {
  joinUrlEl.textContent = `${window.location.origin}/encuesta`;
  mountCtaSlideshow(ctaPhraseEl, undefined, 3600);
  bindControls();

  await fetchSummary();
  connectSSE();

  // Polling garantizado cada 5 segundos
  setInterval(fetchSummary, POLL_INTERVAL_MS);
}

init();
