/**
 * Controlador principal de /julio (Control remoto móvil para el presentador).
 * Reutiliza la autenticación segura y la API de control en vivo de /api/admin/envivo,
 * manteniendo la interfaz 100% enfocada en avanzar, volver atrás y cambiar pregunta.
 */
import { apiFetch, showToast } from '../shared/api.js';
import {
  renderJulioLogin,
  renderJulioRemote,
  updateJulioLiveCounts,
  openQuestionPicker,
} from './ui.js';

const appEl = document.getElementById('julio-app');
const pickerEl = document.getElementById('julio-picker');

let liveState = null;
let busy = false;
let pollTimer = null;
let pickerOpen = false;

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function getMainSignature(s) {
  if (!s) return '';
  return JSON.stringify([s.modo, s.estado, s.indiceActual, s.preguntaActualId, s.totalSecuencia]);
}

function paintRemote() {
  if (!liveState) return;
  renderJulioRemote(appEl, liveState, {
    busy,
    onAction: handleControlAction,
    onOpenPicker: handleOpenPicker,
    onLogout: handleLogout,
  });
}

async function refreshLiveState() {
  try {
    const next = await apiFetch('/api/admin/envivo');
    const mainChanged = getMainSignature(next) !== getMainSignature(liveState);
    liveState = next;

    if (mainChanged && !pickerOpen) {
      paintRemote();
    } else {
      updateJulioLiveCounts(appEl, liveState);
    }
  } catch (err) {
    if (err.status === 401) {
      stopPolling();
      pickerEl.innerHTML = '';
      pickerOpen = false;
      renderJulioLogin(appEl, {
        onLogin: handleLogin,
        errorMessage: 'La sesión venció. Ingresá la clave nuevamente.',
      });
    }
  }
}

async function handleControlAction(accion) {
  if (busy) return;
  busy = true;
  paintRemote();

  try {
    liveState = await apiFetch('/api/admin/envivo/control', {
      method: 'POST',
      body: { accion },
    });
    if (accion === 'iniciar') showToast('¡Pregunta 1 en pantalla!', 'success');
    else if (accion === 'siguiente') {
      showToast(
        liveState.estado === 'finalizada' ? 'Ranking Final en pantalla' : 'Siguiente pregunta en pantalla',
        'success'
      );
    } else if (accion === 'anterior') showToast('Volviste a la pregunta anterior', 'success');
    else if (accion === 'pausar') showToast('Encuesta en pausa', 'info');
    else if (accion === 'finalizar') showToast('Ranking Final en pantalla', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    busy = false;
    paintRemote();
  }
}

function handleOpenPicker() {
  if (!liveState || busy) return;
  pickerOpen = true;
  openQuestionPicker(pickerEl, liveState, {
    onClose: () => {
      pickerOpen = false;
    },
    onPickQuestion: async ({ preguntaId, indice }) => {
      pickerOpen = false;
      busy = true;
      paintRemote();
      try {
        liveState = await apiFetch('/api/admin/envivo/control', {
          method: 'POST',
          body: { accion: 'saltar', preguntaId, indice },
        });
        showToast('Pregunta cambiada en la TV y teléfonos', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        busy = false;
        paintRemote();
      }
    },
    onShuffleSequence: async () => {
      pickerOpen = false;
      busy = true;
      paintRemote();
      try {
        liveState = await apiFetch('/api/admin/envivo/secuencia', {
          method: 'POST',
          body: { accion: 'sortear' },
        });
        showToast('Se sortearon 6 preguntas nuevas. Tocá Empezar.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        busy = false;
        paintRemote();
      }
    },
  });
}

async function handleLogout() {
  stopPolling();
  pickerEl.innerHTML = '';
  pickerOpen = false;
  await apiFetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
  renderJulioLogin(appEl, { onLogin: handleLogin });
}

async function startRemoteSession() {
  liveState = await apiFetch('/api/admin/envivo');
  paintRemote();
  stopPolling();
  pollTimer = setInterval(refreshLiveState, 2500);
}

async function handleLogin(password) {
  const btn = appEl.querySelector('#btn-julio-login');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Entrando...';
  }

  try {
    await apiFetch('/api/admin/login', {
      method: 'POST',
      body: { password },
    });
    await startRemoteSession();
  } catch (err) {
    renderJulioLogin(appEl, {
      onLogin: handleLogin,
      errorMessage: err.message,
    });
  }
}

async function init() {
  try {
    const session = await apiFetch('/api/admin/sesion');
    if (session.autenticado) {
      await startRemoteSession();
    } else {
      renderJulioLogin(appEl, { onLogin: handleLogin });
    }
  } catch (err) {
    renderJulioLogin(appEl, {
      onLogin: handleLogin,
      errorMessage: `No se pudo conectar con el servidor: ${err.message}`,
    });
  }
}

init();
