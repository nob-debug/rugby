/**
 * Módulo de la pestaña "Modo En Vivo (Kahoot)" en /admin:
 * - Interruptor principal: Modo Libre vs Modo En Vivo (sincronizado con locutor)
 * - Consola del presentador: Iniciar, Anterior, Siguiente, Pausar y Finalizar (mostrar Ranking)
 * - Secuencia armada de 6 preguntas (1 por atributo) con opción de sortear nueva
 * - Salto directo a cualquiera de las 18 preguntas del banco
 * - Contador en tiempo real de conectados y votos de la pregunta activa
 */
import { apiFetch, escapeHtml, showToast } from '../shared/api.js';
import { attributeIconSvg } from '../shared/rugbyIcons.js';

export function createEnvivoTab({ container, onModeChanged }) {
  let state = null;
  let pollTimer = null;

  function stopRealtime() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function startRealtime() {
    stopRealtime();
    pollTimer = setInterval(refreshSilent, 2500);
  }

  async function refreshSilent() {
    try {
      const next = await apiFetch('/api/admin/envivo');
      const changed = JSON.stringify(next) !== JSON.stringify(state);
      state = next;
      onModeChanged?.(state.modo);
      if (changed) render();
    } catch {
      // Ignorar errores transitorios de polling
    }
  }

  async function load() {
    container.innerHTML = `<div class="card empty-state">Cargando consola de Modo En Vivo...</div>`;
    state = await apiFetch('/api/admin/envivo');
    onModeChanged?.(state.modo);
    render();
    startRealtime();
  }

  function getEstadoLabel(estado) {
    if (estado === 'pregunta_activa') return '🟢 Pregunta en pantalla';
    if (estado === 'finalizada') return '🏁 Finalizada (Ranking en TV)';
    return '⏳ En espera (sala abierta)';
  }

  function render() {
    if (!state) return;
    const isLive = state.modo === 'envivo';
    const isLast = state.indiceActual >= state.totalSecuencia - 1;
    const hasActive = state.estado === 'pregunta_activa' && Boolean(state.preguntaActual);

    container.innerHTML = `
      <!-- INTERRUPTOR PRINCIPAL DE MODO -->
      <section class="card live-switch-card ${isLive ? 'is-live-on' : ''}">
        <div class="live-switch-info">
          <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
            <h2>🎙️ Modo de Encuesta</h2>
            <span class="badge ${isLive ? 'badge-lime' : 'badge-sky'}">
              ${isLive ? 'EN VIVO (Tipo Kahoot)' : 'MODO LIBRE (Autónomo)'}
            </span>
          </div>
          <p class="live-switch-desc">
            ${
              isLive
                ? '<strong>Activo:</strong> Quienes escaneen el QR en <code>/encuesta</code> quedan sincronizados bajo la misma pregunta que lances desde aquí, mientras los personajes reaccionan en <code>/envivo</code>.'
                : '<strong>Activo:</strong> Cada participante responde 6 preguntas a su propio ritmo en <code>/encuesta</code> y los resultados se ven en <code>/presentacion</code>.'
            }
          </p>
        </div>

        <div class="live-switch-actions">
          <label class="mode-switch" title="Cambiar entre Modo Libre y Modo En Vivo">
            <input type="checkbox" id="toggle-live-mode" ${isLive ? 'checked' : ''} />
            <span class="mode-switch-slider"></span>
            <span class="mode-switch-text">${isLive ? 'En Vivo ON' : 'En Vivo OFF'}</span>
          </label>
          <a href="/envivo" target="_blank" rel="noopener" class="btn btn-orange btn-sm">
            📺 Abrir pantalla /envivo
          </a>
          <a href="/julio" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">
            📱 Control remoto Julio (/julio)
          </a>
        </div>
      </section>

      <!-- CONSOLA DEL LOCUTOR -->
      <section class="card live-console-card">
        <div class="live-console-head">
          <div>
            <h2>🎛️ Control del Presentador</h2>
            <p style="font-size:0.86rem; color:var(--text-secondary); font-weight:700;">
              Usá estos botones desde tu celular o compu mientras guiás la charla.
            </p>
          </div>
          <div class="live-telemetry">
            <span class="badge badge-sky">${getEstadoLabel(state.estado)}</span>
            <span class="badge badge-lime">👥 Conectados: ${state.sala.conectados}</span>
            <span class="badge badge-orange">✅ Votos pregunta actual: ${state.sala.respondieronActual}</span>
          </div>
        </div>

        <div class="active-question-banner ${hasActive ? 'is-on' : ''}">
          ${
            hasActive
              ? `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                  <span class="badge badge-lime">
                    ${attributeIconSvg(state.preguntaActual.atributo, 15)} ${escapeHtml(state.preguntaActual.atributo)}
                  </span>
                  <span style="font-size:0.82rem; font-weight:800; color:var(--sky-700);">
                    ${state.indiceActual >= 0 && state.indiceActual < state.totalSecuencia ? `Pregunta ${state.indiceActual + 1} de ${state.totalSecuencia}` : 'Pregunta lanzada del banco'}
                  </span>
                </div>
                <p class="active-q-text">${escapeHtml(state.preguntaActual.texto)}</p>
              `
              : `<p style="font-weight:800; color:var(--text-muted);">
                  ${
                    state.estado === 'finalizada'
                      ? 'Charla finalizada: la pantalla /envivo muestra el Ranking de Atributos y el Mensaje Nutricional.'
                      : 'Sin pregunta activa todavía. Presioná "Iniciar Pregunta 1" o elegí cualquiera de la lista.'
                  }
                </p>`
          }
        </div>

        <div class="presenter-controls-grid">
          <button type="button" class="btn btn-primary js-live-action" data-accion="iniciar">
            ▶ ${hasActive ? 'Reiniciar desde P1' : 'Iniciar Pregunta 1'}
          </button>
          <button type="button" class="btn btn-secondary js-live-action" data-accion="anterior" ${!hasActive || state.indiceActual <= 0 ? 'disabled' : ''}>
            ◀ Anterior
          </button>
          <button type="button" class="btn btn-orange js-live-action" data-accion="siguiente" ${!hasActive ? 'disabled' : ''}>
            ${isLast ? '🏁 Siguiente (Finalizar)' : '⏭ Siguiente pregunta'}
          </button>
          <button type="button" class="btn btn-ghost js-live-action" data-accion="pausar" ${state.estado === 'esperando' ? 'disabled' : ''}>
            ⏸ Pausar (espera)
          </button>
          <button type="button" class="btn btn-secondary js-live-action" data-accion="finalizar" ${state.estado === 'finalizada' ? 'disabled' : ''}>
            🏆 Mostrar Ranking Final
          </button>
        </div>
      </section>

      <!-- SECUENCIA ARMADA DE 6 PREGUNTAS (1 POR ATRIBUTO) -->
      <section class="card live-sequence-card">
        <div class="toolbar">
          <div>
            <h2>📋 Secuencia Armada (6 preguntas • 1 por atributo)</h2>
            <p style="font-size:0.86rem; color:var(--text-muted); font-weight:700;">
              El botón "Siguiente pregunta" avanza en este orden, o podés lanzar cualquiera directo.
            </p>
          </div>
          <button type="button" id="btn-shuffle-seq" class="btn btn-secondary btn-sm">
            🎲 Sortear nueva secuencia de 6
          </button>
        </div>

        <div class="sequence-list">
          ${state.secuencia
            .map(
              (item) => `
            <div class="sequence-row ${item.esActual ? 'is-current-seq' : ''}">
              <span class="seq-num">#${item.indice + 1}</span>
              <div class="seq-body">
                <div style="display:flex; align-items:center; gap:0.45rem; flex-wrap:wrap;">
                  <span class="badge badge-sky">
                    ${attributeIconSvg(item.atributo, 14)} ${escapeHtml(item.atributo)}
                  </span>
                  ${item.esActual ? '<span class="badge badge-lime">● EN PANTALLA</span>' : ''}
                </div>
                <p class="seq-text">${escapeHtml(item.texto)}</p>
              </div>
              <button
                type="button"
                class="btn ${item.esActual ? 'btn-ghost' : 'btn-primary'} btn-sm js-launch-seq"
                data-indice="${item.indice}"
              >
                ${item.esActual ? 'Relanzar' : 'Lanzar'}
              </button>
            </div>
          `
            )
            .join('')}
        </div>
      </section>

      <!-- SALTO LIBRE A CUALQUIERA DE LAS 18 PREGUNTAS -->
      <section class="card live-jump-card">
        <div class="toolbar">
          <div>
            <h2>⚡ Saltar a cualquier pregunta del banco (${state.bancoPreguntas.length})</h2>
            <p style="font-size:0.86rem; color:var(--text-muted); font-weight:700;">
              ¿Surgió un tema específico en la charla? Elegí cualquier pregunta y lanzala al instante.
            </p>
          </div>
        </div>

        <div class="jump-bar">
          <select id="select-jump-question" class="admin-select" style="flex:1; min-width:240px;">
            ${state.bancoPreguntas
              .map(
                (q) => `
              <option value="${q.id}" ${q.esActual ? 'selected' : ''}>
                [${escapeHtml(q.atributo)}] ${escapeHtml(q.texto.slice(0, 110))}${q.texto.length > 110 ? '…' : ''}${q.activa ? '' : ' (Inactiva)'}
              </option>
            `
              )
              .join('')}
          </select>
          <button type="button" id="btn-jump-launch" class="btn btn-orange btn-sm">
            ⚡ Lanzar esta pregunta ahora
          </button>
        </div>
      </section>
    `;

    bindEvents();
  }

  function bindEvents() {
    container.querySelector('#toggle-live-mode')?.addEventListener('change', async (e) => {
      const nextMode = e.target.checked ? 'envivo' : 'libre';
      try {
        state = await apiFetch('/api/admin/envivo/modo', {
          method: 'PUT',
          body: { modo: nextMode },
        });
        onModeChanged?.(state.modo);
        showToast(
          nextMode === 'envivo'
            ? 'Modo En Vivo (Kahoot) ACTIVADO. Abrí /envivo en la TV.'
            : 'Modo Libre ACTIVADO.',
          'success'
        );
        render();
      } catch (err) {
        showToast(err.message, 'error');
        e.target.checked = !e.target.checked;
      }
    });

    container.querySelectorAll('.js-live-action').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const accion = btn.dataset.accion;
        btn.disabled = true;
        try {
          state = await apiFetch('/api/admin/envivo/control', {
            method: 'POST',
            body: { accion },
          });
          onModeChanged?.(state.modo);
          render();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
        }
      });
    });

    container.querySelectorAll('.js-launch-seq').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const indice = Number(btn.dataset.indice);
        try {
          state = await apiFetch('/api/admin/envivo/control', {
            method: 'POST',
            body: { accion: 'saltar', indice },
          });
          onModeChanged?.(state.modo);
          showToast(`Pregunta #${indice + 1} enviada a /envivo y teléfonos`, 'success');
          render();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelector('#btn-shuffle-seq')?.addEventListener('click', async () => {
      try {
        state = await apiFetch('/api/admin/envivo/secuencia', {
          method: 'POST',
          body: { accion: 'sortear' },
        });
        showToast('Nueva secuencia de 6 preguntas sorteada', 'success');
        render();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    container.querySelector('#btn-jump-launch')?.addEventListener('click', async () => {
      const preguntaId = Number(container.querySelector('#select-jump-question').value);
      try {
        state = await apiFetch('/api/admin/envivo/control', {
          method: 'POST',
          body: { accion: 'saltar', preguntaId },
        });
        onModeChanged?.(state.modo);
        showToast('Pregunta lanzada en vivo a todos los teléfonos', 'success');
        render();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  return { load, stopRealtime };
}
