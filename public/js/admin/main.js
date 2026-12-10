/**
 * Controlador principal de /admin:
 * - Autenticación por contraseña (cookie HttpOnly verificada en servidor)
 * - Navegación entre pestañas (Banco de 18 Preguntas / Participantes)
 * - Botón de reinicio con doble confirmación y accesos rápidos a /encuesta y /presentacion
 */
import { apiFetch, showToast } from '../shared/api.js';
import { rugbyBallSvg } from '../shared/rugbyIcons.js';
import { createPreguntasTab } from './preguntasTab.js';
import { createParticipantesTab } from './participantesTab.js';
import { createEnvivoTab } from './envivoTab.js';
import { openResetModal } from './resetModal.js';

const appEl = document.getElementById('admin-app');
const modalEl = document.getElementById('admin-modal');

let attributes = [];
let activeTab = 'preguntas';
let preguntasTab = null;
let participantesTab = null;
let envivoTab = null;

function renderLogin(errorMessage = '') {
  appEl.innerHTML = `
    <div class="login-wrapper">
      <div class="card login-card animate-pop">
        <div class="login-icon">${rugbyBallSvg(38)}</div>
        <h1>Panel de Administración</h1>
        <p>Ingresá la contraseña para gestionar las 18 preguntas, pesos del personaje y participantes.</p>

        ${errorMessage ? `<div class="form-error" role="alert" style="margin-bottom: 1rem;">${errorMessage}</div>` : ''}

        <form id="admin-login-form" class="login-form">
          <label class="form-label" for="admin-password">Contraseña de administrador</label>
          <input
            id="admin-password"
            class="admin-input"
            type="password"
            placeholder="••••••••"
            autocomplete="current-password"
            required
          />
          <button type="submit" class="btn btn-primary" id="btn-login">Ingresar al panel</button>
        </form>
      </div>
    </div>
  `;

  appEl.querySelector('#admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = appEl.querySelector('#btn-login');
    const password = appEl.querySelector('#admin-password').value;
    btn.disabled = true;
    btn.textContent = 'Verificando...';

    try {
      await apiFetch('/api/admin/login', {
        method: 'POST',
        body: { password },
      });
      renderDashboard();
    } catch (err) {
      renderLogin(err.message);
    }
  });
}

function renderDashboard() {
  appEl.innerHTML = `
    <header class="admin-header">
      <div class="admin-header-inner">
        <div class="admin-brand">
          ${rugbyBallSvg(34)}
          <div>
            <h1>Admin • Nutrición Rugby</h1>
            <span>Control del banco de preguntas, pesos y participantes</span>
          </div>
        </div>

        <div class="admin-header-actions">
          <a href="/encuesta" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">📱 /encuesta</a>
          <a href="/presentacion" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">📺 /presentacion</a>
          <a href="/envivo" target="_blank" rel="noopener" class="btn btn-orange btn-sm">🎙️ /envivo</a>
          <button type="button" id="btn-reset-data" class="btn btn-danger btn-sm">🗑️ Reiniciar datos</button>
          <button type="button" id="btn-logout" class="btn btn-ghost btn-sm">Salir</button>
        </div>
      </div>
    </header>

    <main class="admin-main">
      <div class="admin-tabs" role="tablist">
        <button type="button" class="tab-btn is-active" data-tab="preguntas" role="tab">
          📋 Banco de Preguntas (18)
        </button>
        <button type="button" class="tab-btn" data-tab="envivo" role="tab" id="tab-btn-envivo">
          🎙️ Modo En Vivo (Kahoot) <span id="envivo-mode-dot" class="mode-dot hidden"></span>
        </button>
        <button type="button" class="tab-btn" data-tab="participantes" role="tab">
          👥 Participantes y Respuestas
        </button>
      </div>

      <section id="tab-content"></section>
    </main>
  `;

  const tabContent = appEl.querySelector('#tab-content');
  const modeDot = appEl.querySelector('#envivo-mode-dot');

  const updateModeDot = (modo) => {
    modeDot?.classList.toggle('hidden', modo !== 'envivo');
  };

  preguntasTab = createPreguntasTab({
    container: tabContent,
    modalContainer: modalEl,
    attributes,
  });

  participantesTab = createParticipantesTab({
    container: tabContent,
  });

  envivoTab = createEnvivoTab({
    container: tabContent,
    onModeChanged: updateModeDot,
  });

  // Consultar modo actual para mostrar indicador en la pestaña
  apiFetch('/api/admin/envivo')
    .then((d) => updateModeDot(d.modo))
    .catch(() => {});

  const switchTab = async (tab) => {
    activeTab = tab;
    envivoTab.stopRealtime();
    appEl.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === tab);
    });
    try {
      if (tab === 'preguntas') await preguntasTab.load();
      else if (tab === 'envivo') await envivoTab.load();
      else await participantesTab.load();
    } catch (err) {
      if (err.status === 401) {
        renderLogin('Tu sesión expiró. Ingresá nuevamente.');
        return;
      }
      showToast(err.message, 'error');
    }
  };

  appEl.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  appEl.querySelector('#btn-reset-data').addEventListener('click', () => {
    openResetModal({
      modalContainer: modalEl,
      onResetSuccess: () => switchTab(activeTab),
    });
  });

  appEl.querySelector('#btn-logout').addEventListener('click', async () => {
    await apiFetch('/api/admin/logout', { method: 'POST' });
    renderLogin();
  });

  switchTab('preguntas');
}

async function init() {
  try {
    const session = await apiFetch('/api/admin/sesion');
    attributes = session.atributos || [];
    if (session.autenticado) {
      renderDashboard();
    } else {
      renderLogin();
    }
  } catch (err) {
    renderLogin(`Error al conectar con el servidor: ${err.message}`);
  }
}

init();
