/**
 * Vistas del control remoto móvil para Julio (/julio):
 * - Pantalla de ingreso simple con botón para mostrar/ocultar clave
 * - Pantalla principal limpia con estado, pregunta actual y botones gigantes
 * - Selector en pantalla completa para cambiar a otra pregunta con un toque
 */
import { escapeHtml } from '../shared/api.js';
import { attributeIconSvg, rugbyBallSvg } from '../shared/rugbyIcons.js';

export function renderJulioLogin(appEl, { onLogin, errorMessage = '' }) {
  appEl.innerHTML = `
    <section class="card julio-login-card animate-pop">
      <div style="display:grid; place-items:center;">${rugbyBallSvg(52)}</div>
      <h1>Control de Julio</h1>
      <p>Ingresá la clave para manejar las preguntas en vivo desde tu teléfono.</p>

      ${errorMessage ? `<div class="julio-error-box" role="alert">${escapeHtml(errorMessage)}</div>` : ''}

      <form id="julio-login-form" style="display:flex; flex-direction:column; gap:1rem;">
        <div class="julio-pass-wrap">
          <input
            id="julio-password"
            class="julio-input"
            type="password"
            placeholder="Clave de acceso"
            autocomplete="current-password"
            required
          />
          <button type="button" id="btn-toggle-eye" class="julio-eye-btn">Ver</button>
        </div>

        <button type="submit" id="btn-julio-login" class="btn btn-primary julio-btn-giant">
          Entrar al Control
        </button>
      </form>
    </section>
  `;

  const passInput = appEl.querySelector('#julio-password');
  const eyeBtn = appEl.querySelector('#btn-toggle-eye');
  eyeBtn.addEventListener('click', () => {
    const isHidden = passInput.type === 'password';
    passInput.type = isHidden ? 'text' : 'password';
    eyeBtn.textContent = isHidden ? 'Ocultar' : 'Ver';
  });

  appEl.querySelector('#julio-login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    onLogin(passInput.value);
  });
}

export function renderJulioRemote(appEl, state, { busy, onAction, onOpenPicker, onLogout }) {
  const hasActive = state.estado === 'pregunta_activa' && Boolean(state.preguntaActual);
  const isWaiting = state.estado === 'esperando' || (!hasActive && state.estado !== 'finalizada');
  const isFinished = state.estado === 'finalizada';
  const isLast = state.indiceActual >= state.totalSecuencia - 1;
  const canGoBack = hasActive && state.indiceActual > 0;

  const progressText = hasActive
    ? state.indiceActual >= 0 && state.indiceActual < state.totalSecuencia
      ? `${state.indiceActual + 1} de ${state.totalSecuencia}`
      : 'En vivo'
    : isFinished
    ? 'Finalizada'
    : 'En espera';

  let cardHtml = '';
  if (hasActive) {
    cardHtml = `
      <section class="card julio-question-card animate-slide-up">
        <div class="julio-q-meta">
          <span class="badge badge-sky julio-q-badge">
            ${attributeIconSvg(state.preguntaActual.atributo, 18)}
            ${escapeHtml(state.preguntaActual.atributo)}
          </span>
          <span class="badge badge-lime julio-q-badge">● EN LA TV</span>
        </div>
        <h2 class="julio-q-text">${escapeHtml(state.preguntaActual.texto)}</h2>
      </section>
    `;
  } else if (isFinished) {
    cardHtml = `
      <section class="card julio-question-card is-finished animate-pop">
        <span class="badge badge-lime julio-q-badge">🏆 FINALIZADA</span>
        <h2 class="julio-q-text">Ranking Final en pantalla</h2>
        <p class="julio-q-hint">
          La TV está mostrando los resultados finales y consejos. Si querés volver a una pregunta, tocá "Cambiar pregunta".
        </p>
      </section>
    `;
  } else {
    cardHtml = `
      <section class="card julio-question-card is-waiting animate-pop">
        <span class="badge badge-orange julio-q-badge">⏳ LISTA PARA EMPEZAR</span>
        <h2 class="julio-q-text">Esperando para iniciar</h2>
        <p class="julio-q-hint">
          Tocá el botón grande de abajo cuando quieras lanzar la Pregunta 1 en la TV y en todos los teléfonos.
        </p>
      </section>
    `;
  }

  appEl.innerHTML = `
    <header class="julio-header">
      <div class="julio-title-pill">
        <span>🎙️</span>
        <span>Control de Julio</span>
      </div>
      <button type="button" id="btn-julio-logout" class="julio-logout-btn">Salir</button>
    </header>

    <div class="julio-status-row">
      <div class="julio-stat-box">
        <span class="julio-stat-label">Pregunta</span>
        <strong id="julio-progress-val" class="julio-stat-value">${escapeHtml(progressText)}</strong>
      </div>
      <div class="julio-stat-box">
        <span class="julio-stat-label">Respuestas</span>
        <strong id="julio-votes-val" class="julio-stat-value julio-stat-votes">
          ${state.sala.respondieronActual} / ${state.sala.conectados}
        </strong>
      </div>
    </div>

    ${cardHtml}

    <div class="julio-controls">
      ${
        isWaiting || isFinished
          ? `
            <button type="button" class="btn btn-primary julio-btn-giant js-j-action" data-accion="iniciar" ${busy ? 'disabled' : ''}>
              ▶ ${isFinished ? 'VOLVER A EMPEZAR (P1)' : 'EMPEZAR (PREGUNTA 1)'}
            </button>
            <button type="button" id="btn-open-picker" class="btn btn-secondary julio-btn-giant" style="min-height:62px; font-size:1.15rem;" ${busy ? 'disabled' : ''}>
              🔄 ELEGIR OTRA PREGUNTA
            </button>
          `
          : `
            <button type="button" class="btn ${isLast ? 'btn-primary' : 'btn-orange'} julio-btn-giant js-j-action" data-accion="siguiente" ${busy ? 'disabled' : ''}>
              ${isLast ? '🏆 TERMINAR Y VER RANKING' : 'SIGUIENTE PREGUNTA ➔'}
            </button>

            <div class="julio-btn-row">
              <button type="button" class="btn btn-secondary julio-btn-medium js-j-action" data-accion="anterior" ${!canGoBack || busy ? 'disabled' : ''}>
                <span class="btn-icon">⬅</span>
                <span>Volver atrás</span>
              </button>

              <button type="button" id="btn-open-picker" class="btn btn-secondary julio-btn-medium" ${busy ? 'disabled' : ''}>
                <span class="btn-icon">🔄</span>
                <span>Cambiar pregunta</span>
              </button>
            </div>
          `
      }
    </div>

    <div class="julio-secondary-bar">
      ${
        hasActive
          ? `
            <button type="button" class="btn btn-ghost julio-btn-subtle js-j-action" data-accion="pausar" ${busy ? 'disabled' : ''}>
              ⏸ Pausar en espera
            </button>
            <button type="button" class="btn btn-ghost julio-btn-subtle js-j-action" data-accion="finalizar" ${busy ? 'disabled' : ''}>
              🏆 Ir al Ranking Final
            </button>
          `
          : ''
      }
    </div>
  `;

  appEl.querySelector('#btn-julio-logout')?.addEventListener('click', onLogout);
  appEl.querySelector('#btn-open-picker')?.addEventListener('click', onOpenPicker);
  appEl.querySelectorAll('.js-j-action').forEach((btn) => {
    btn.addEventListener('click', () => onAction(btn.dataset.accion));
  });
}

export function updateJulioLiveCounts(appEl, state) {
  const votesEl = appEl.querySelector('#julio-votes-val');
  if (votesEl) {
    votesEl.textContent = `${state.sala.respondieronActual} / ${state.sala.conectados}`;
  }
}

export function openQuestionPicker(pickerEl, state, { onPickQuestion, onShuffleSequence, onClose }) {
  let activeTab = 'secuencia'; // 'secuencia' | 'todas'

  function renderPicker() {
    const items =
      activeTab === 'secuencia'
        ? state.secuencia.map((q) => ({
            id: q.id,
            indice: q.indice,
            labelTop: `Pregunta ${q.indice + 1} • ${q.atributo}`,
            atributo: q.atributo,
            texto: q.texto,
            esActual: q.esActual,
          }))
        : state.bancoPreguntas
            .filter((q) => q.activa)
            .map((q) => ({
              id: q.id,
              indice: null,
              labelTop: q.atributo,
              atributo: q.atributo,
              texto: q.texto,
              esActual: q.esActual,
            }));

    pickerEl.innerHTML = `
      <div class="picker-backdrop" id="picker-backdrop">
        <div class="picker-sheet" role="dialog" aria-modal="true" aria-label="Cambiar pregunta">
          <div class="picker-header">
            <h2>🔄 Cambiar pregunta</h2>
            <button type="button" id="btn-close-picker" class="picker-close-btn">✕ Cerrar</button>
          </div>

          <div class="picker-tabs">
            <button type="button" class="picker-tab-btn ${activeTab === 'secuencia' ? 'is-active' : ''}" data-tab="secuencia">
              Las 6 de la charla
            </button>
            <button type="button" class="picker-tab-btn ${activeTab === 'todas' ? 'is-active' : ''}" data-tab="todas">
              Todas (${state.bancoPreguntas.filter((q) => q.activa).length})
            </button>
          </div>

          ${
            activeTab === 'secuencia'
              ? `<button type="button" id="btn-julio-shuffle" class="btn btn-secondary" style="width:100%; min-height:50px; border-radius:16px; font-size:0.98rem;">
                  🎲 Sortear otras 6 preguntas nuevas
                </button>`
              : ''
          }

          <div class="picker-list">
            ${items
              .map(
                (item) => `
              <button
                type="button"
                class="picker-item ${item.esActual ? 'is-active-q' : ''}"
                data-id="${item.id}"
                data-indice="${item.indice ?? ''}"
              >
                <div class="picker-item-top">
                  <span class="badge badge-sky">
                    ${attributeIconSvg(item.atributo, 15)} ${escapeHtml(item.labelTop)}
                  </span>
                  ${item.esActual ? '<span class="badge badge-lime">EN PANTALLA</span>' : ''}
                </div>
                <span class="picker-item-text">${escapeHtml(item.texto)}</span>
              </button>
            `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    const close = () => {
      pickerEl.innerHTML = '';
      onClose?.();
    };

    pickerEl.querySelector('#btn-close-picker')?.addEventListener('click', close);
    pickerEl.querySelector('#picker-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'picker-backdrop') close();
    });

    pickerEl.querySelectorAll('.picker-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        renderPicker();
      });
    });

    pickerEl.querySelector('#btn-julio-shuffle')?.addEventListener('click', async () => {
      close();
      await onShuffleSequence();
    });

    pickerEl.querySelectorAll('.picker-item').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const preguntaId = Number(btn.dataset.id);
        const indiceRaw = btn.dataset.indice;
        const indice = indiceRaw !== '' ? Number(indiceRaw) : undefined;
        close();
        await onPickQuestion({ preguntaId, indice });
      });
    });
  }

  renderPicker();
}
