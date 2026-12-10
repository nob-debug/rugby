/**
 * Módulo de Modo En Vivo (tipo Kahoot) para los teléfonos en /encuesta:
 * - El usuario ingresa su nombre y perfil una sola vez
 * - Sincroniza cada 2 segundos vía polling liviano (evita saturar conexiones SSE en HTTP/1.1)
 * - Selección de opciones instantánea in-place (sin reconstruir el DOM al tocar)
 * - Al responder, suma puntos al servidor y espera sin mostrar puntaje ni errores hasta que el locutor avance
 */
import { apiFetch, escapeHtml } from '../shared/api.js';
import { rugbyBallSvg, medalSvg, attributeIconSvg } from '../shared/rugbyIcons.js';
import { renderWelcome } from './ui.js';
import { launchConfetti } from './confetti.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const POLL_MS = 2000;

export function startLiveParticipantController(rootEl, { onSwitchToLibre }) {
  let liveState = null;
  let selectedIndice = null;
  let currentQuestionId = null;
  let isSubmitting = false;
  let confettiShown = false;
  let pollTimer = null;
  let isSyncing = false;
  let connectionLost = false;

  const badgeEl = document.querySelector('.encuesta-brand .badge');
  if (badgeEl) {
    badgeEl.textContent = 'En Vivo 🎙️';
    badgeEl.className = 'badge badge-orange';
  }

  function cleanup() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function updateConnectionBanner(lost) {
    connectionLost = lost;
    const banner = rootEl.querySelector('#live-conn-warning');
    if (banner) {
      banner.classList.toggle('hidden', !lost);
    }
  }

  async function syncState() {
    if (isSyncing) return;
    isSyncing = true;

    try {
      const next = await apiFetch('/api/envivo/estado');
      updateConnectionBanner(false);

      // Si el admin cambió el interruptor de vuelta a modo libre
      if (next.modo === 'libre') {
        cleanup();
        onSwitchToLibre?.();
        return;
      }

      const prevQId = currentQuestionId;
      const nextQId = next.preguntaActual?.preguntaId || null;

      // Si cambió la pregunta activa, limpiar selección anterior
      if (nextQId !== prevQId) {
        selectedIndice = null;
        currentQuestionId = nextQId;
      }

      // No pisar el formulario de bienvenida mientras el usuario está escribiendo su nombre
      if (!next.sesion && liveState && !liveState.sesion && rootEl.querySelector('#welcome-form')) {
        liveState = next;
        return;
      }

      const prevSignature = liveState
        ? JSON.stringify([
            liveState.estado,
            liveState.preguntaActual?.preguntaId,
            liveState.yaRespondioActual,
            liveState.sesion?.sesionId,
          ])
        : '';
      const nextSignature = JSON.stringify([
        next.estado,
        next.preguntaActual?.preguntaId,
        next.yaRespondioActual,
        next.sesion?.sesionId,
      ]);

      liveState = next;
      if (prevSignature !== nextSignature) {
        render();
      }
    } catch {
      updateConnectionBanner(true);
    } finally {
      isSyncing = false;
    }
  }

  function startPolling() {
    cleanup();
    pollTimer = setInterval(syncState, POLL_MS);
  }

  async function handleJoin({ nombre, tipo }) {
    if (!nombre || nombre.length < 2) {
      renderWelcome(rootEl, {
        onStart: handleJoin,
        initialName: nombre,
        initialRole: tipo,
        errorMessage: 'Ingresá tu nombre o apodo (al menos 2 letras).',
      });
      return;
    }
    if (!tipo) {
      renderWelcome(rootEl, {
        onStart: handleJoin,
        initialName: nombre,
        initialRole: tipo,
        errorMessage: 'Elegí si sos Jugador/a o Padre/Madre.',
      });
      return;
    }

    const btn = document.getElementById('btn-start');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Conectando a la charla...';
    }

    try {
      const next = await apiFetch('/api/envivo/unirse', {
        method: 'POST',
        body: { nombre, tipo },
      });
      liveState = next;
      currentQuestionId = next.preguntaActual?.preguntaId || null;
      selectedIndice = null;
      render();
      startPolling();
    } catch (err) {
      renderWelcome(rootEl, {
        onStart: handleJoin,
        initialName: nombre,
        initialRole: tipo,
        errorMessage: err.message,
      });
    }
  }

  function applySelectionInPlace(indice) {
    selectedIndice = indice;

    rootEl.querySelectorAll('.option-btn').forEach((btn) => {
      const isSelected = Number(btn.dataset.indice) === selectedIndice;
      btn.classList.toggle('is-selected', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    const sendBtn = rootEl.querySelector('#btn-send-live');
    if (sendBtn && !isSubmitting) {
      sendBtn.disabled = false;
    }
  }

  async function handleSubmitVote() {
    if (isSubmitting || selectedIndice === null || !liveState?.preguntaActual) return;
    isSubmitting = true;

    const sendBtn = rootEl.querySelector('#btn-send-live');
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = 'Enviando jugada...';
    }

    try {
      await apiFetch('/api/envivo/responder', {
        method: 'POST',
        body: {
          sesionId: liveState.sesion?.sesionId,
          preguntaId: liveState.preguntaActual.preguntaId,
          indice: selectedIndice,
        },
      });
      isSubmitting = false;
      liveState = { ...liveState, yaRespondioActual: true };
      render();
    } catch (err) {
      isSubmitting = false;
      if (err.status === 409) {
        await syncState();
        return;
      }
      render(err.message);
    }
  }

  function render(errorMessage = '') {
    if (!liveState) return;

    // 1) Aún no ingresó su nombre y rol
    if (!liveState.sesion) {
      renderWelcome(rootEl, { onStart: handleJoin, errorMessage });
      const startBtn = document.getElementById('btn-start');
      if (startBtn) startBtn.textContent = '¡Unirme a la charla en vivo!';
      return;
    }

    const { sesion, estado, preguntaActual, numeroPregunta, totalSecuencia, yaRespondioActual } =
      liveState;

    const connWarningHtml = `
      <div id="live-conn-warning" class="form-error ${connectionLost ? '' : 'hidden'}" role="alert">
        Reconectando con el servidor... verificá que sigas en la misma red Wi-Fi.
      </div>
    `;

    // 2) Charla finalizada
    if (estado === 'finalizada') {
      rootEl.innerHTML = `
        ${connWarningHtml}
        <div class="thanks-screen animate-pop">
          <div class="thanks-badge">${medalSvg(56)}</div>
          <h2 class="thanks-title">¡Gracias por jugar, ${escapeHtml(sesion.nombre)}!</h2>
          <p class="thanks-text">
            ¡Try convertido! Todas tus respuestas ya sumaron para potenciar al equipo en vivo.
          </p>
          <div class="tv-callout">
            <strong>🏆 ¡Mirá la pantalla principal!</strong>
            <span>Ya está el Ranking Final de Atributos y los consejos nutricionales del equipo.</span>
          </div>
        </div>
      `;
      if (!confettiShown) {
        confettiShown = true;
        launchConfetti(48);
      }
      return;
    }

    // 3) Hay una pregunta activa y todavía no la respondió
    if (estado === 'pregunta_activa' && preguntaActual && !yaRespondioActual) {
      const stepLabel = numeroPregunta
        ? `Pregunta ${numeroPregunta} de ${totalSecuencia}`
        : 'Pregunta en vivo';

      rootEl.innerHTML = `
        <div class="animate-slide-up">
          ${connWarningHtml}
          <div class="progress-meta" style="margin-bottom:0.75rem;">
            <span class="badge badge-lime">🎙️ ${escapeHtml(stepLabel)}</span>
            <span style="font-size:0.85rem; color:var(--text-muted);">${escapeHtml(sesion.nombre)}</span>
          </div>

          <div class="question-attr-chip">
            ${attributeIconSvg(preguntaActual.atributo, 18)}
            <span>Atributo: ${escapeHtml(preguntaActual.atributo)}</span>
          </div>

          <h2 class="question-text">${escapeHtml(preguntaActual.texto)}</h2>

          ${errorMessage ? `<div class="form-error" role="alert">${escapeHtml(errorMessage)}</div>` : ''}

          <div class="options-list" role="radiogroup" aria-label="Opciones de respuesta">
            ${preguntaActual.opciones
              .map(
                (opt, idx) => `
              <button
                type="button"
                class="option-btn ${selectedIndice === opt.indice ? 'is-selected' : ''}"
                data-indice="${opt.indice}"
                aria-pressed="${selectedIndice === opt.indice ? 'true' : 'false'}"
              >
                <span class="option-letter">${LETTERS[idx] || idx + 1}</span>
                <span>${escapeHtml(opt.texto)}</span>
              </button>
            `
              )
              .join('')}
          </div>

          <button
            type="button"
            id="btn-send-live"
            class="btn btn-orange start-btn"
            ${selectedIndice === null || isSubmitting ? 'disabled' : ''}
          >
            ${isSubmitting ? 'Enviando jugada...' : '¡Enviar respuesta en vivo!'}
          </button>
        </div>
      `;

      rootEl.querySelectorAll('.option-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          applySelectionInPlace(Number(btn.dataset.indice));
        });
      });

      rootEl.querySelector('#btn-send-live')?.addEventListener('click', handleSubmitVote);
      return;
    }

    // 4) Ya respondió la pregunta actual -> esperar a que el locutor pase a la siguiente
    if (estado === 'pregunta_activa' && yaRespondioActual) {
      rootEl.innerHTML = `
        ${connWarningHtml}
        <div class="thanks-screen animate-pop">
          <div class="thanks-badge">${rugbyBallSvg(48)}</div>
          <h2 class="thanks-title">¡Jugada enviada, ${escapeHtml(sesion.nombre)}!</h2>
          <p class="thanks-text">
            Tu voto ya se sumó a los personajes en la pantalla principal.
          </p>
          <div class="tv-callout">
            <strong>👀 No cierres esta ventana</strong>
            <span>Cuando el presentador pase a la siguiente pregunta, aparecerá acá automáticamente.</span>
          </div>
        </div>
      `;
      return;
    }

    // 5) Estado 'esperando' (unido, aguardando que el presentador lance la pregunta)
    rootEl.innerHTML = `
      ${connWarningHtml}
      <div class="thanks-screen animate-pop">
        <div class="welcome-emblem" style="animation: floatGentle 2.8s ease-in-out infinite;">
          ${rugbyBallSvg(46)}
        </div>
        <h2 class="thanks-title">¡Ya estás en la cancha, ${escapeHtml(sesion.nombre)}!</h2>
        <p class="thanks-text">
          Preparate para responder en vivo junto al presentador.
        </p>
        <div class="tv-callout">
          <strong>🎙️ Esperando la próxima pregunta...</strong>
          <span>Dejá el teléfono abierto: la pregunta aparecerá automáticamente apenas el locutor la habilite.</span>
        </div>
      </div>
    `;
  }

  async function initLive() {
    await syncState();
    startPolling();
  }

  initLive();
  return { cleanup };
}
