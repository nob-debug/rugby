/**
 * Módulo de la pestaña "Banco de Preguntas" en /admin:
 * - 18 preguntas agrupadas por atributo (Energía, Fuerza, Velocidad, Resistencia, Recuperación, Concentración)
 * - Alerta visual si algún atributo tiene menos de 1 pregunta activa
 * - Estadísticas por pregunta: veces sorteada y % de acierto
 * - Editor completo (texto, 4 opciones, correcta en verde con estrella/check, peso %, atributo, activa)
 * - Vista previa móvil de cómo ve cada pregunta el jugador/padre
 */
import { apiFetch, escapeHtml, showToast } from '../shared/api.js';
import { attributeIconSvg, rugbyBallSvg } from '../shared/rugbyIcons.js';

const OPTION_KEYS = ['a', 'b', 'c', 'd'];

export function createPreguntasTab({ container, modalContainer, attributes, onChanged }) {
  let dashboardData = null;

  async function load() {
    container.innerHTML = `<div class="card empty-state">Cargando banco de preguntas...</div>`;
    dashboardData = await apiFetch('/api/admin/preguntas');
    render();
  }

  function render() {
    if (!dashboardData) return;
    const { grupos, alertas, resumen } = dashboardData;

    container.innerHTML = `
      ${
        alertas.length > 0
          ? `<div class="alerts-stack">
              ${alertas
                .map(
                  (a) => `
                <div class="alert-banner" role="alert">
                  <span>⚠️</span>
                  <span>${escapeHtml(a.mensaje)}</span>
                </div>
              `
                )
                .join('')}
            </div>`
          : ''
      }

      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">Banco de Preguntas</span>
          <span class="kpi-value">${resumen.totalPreguntas}</span>
          <span class="kpi-sub">${resumen.totalActivas} activas para sorteo</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Atributos del Personaje</span>
          <span class="kpi-value">${grupos.length}</span>
          <span class="kpi-sub">Se sortea 1 pregunta por atributo</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Suma de Pesos</span>
          <span class="kpi-value">${resumen.sumaPesosAtributos}%</span>
          <span class="kpi-sub">Ponderación automática normalizada</span>
        </div>
      </div>

      <div class="toolbar">
        <p style="color: var(--text-secondary); font-weight: 700;">
          Editá texto, opciones, respuesta correcta (verde ★), porcentaje de peso y estado activo de cada pregunta.
        </p>
        <div class="toolbar-group">
          <button type="button" id="btn-refresh-preguntas" class="btn btn-secondary btn-sm">Actualizar estadísticas</button>
          <button type="button" id="btn-new-pregunta" class="btn btn-primary btn-sm">+ Nueva pregunta</button>
        </div>
      </div>

      ${grupos
        .map(
          (g) => `
        <section class="card attr-group">
          <div class="attr-group-header">
            <div class="attr-group-title">
              ${attributeIconSvg(g.atributo, 24)}
              <div>
                <h2>${escapeHtml(g.atributo)}</h2>
                <small style="color: var(--text-muted); font-weight: 700;">${escapeHtml(g.shortDesc)}</small>
              </div>
            </div>
            <div class="attr-group-meta">
              <span class="badge ${g.alertaSinActivas ? 'badge-orange' : 'badge-lime'}">
                ${g.activasCount} / ${g.totalCount} activas
              </span>
              <span class="badge badge-sky">Peso promedio: ${g.pesoPromedio}%</span>
            </div>
          </div>

          <div class="questions-grid">
            ${g.preguntas
              .map((q) => {
                const aciertoLabel =
                  q.porcentaje_acierto === null ? 'Sin datos' : `${q.porcentaje_acierto}% acierto`;
                return `
                <article class="question-card ${q.activa ? '' : 'is-inactive'}" data-id="${q.id}">
                  <div class="q-card-top">
                    <label class="toggle-label">
                      <input type="checkbox" class="js-toggle-active" data-id="${q.id}" ${q.activa ? 'checked' : ''} />
                      <span>${q.activa ? 'Activa' : 'Inactiva'}</span>
                    </label>
                    <span class="badge badge-orange">Peso: ${q.peso}%</span>
                  </div>

                  <div class="q-stats-row">
                    <span class="stat-chip">🎲 Sorteada: ${q.veces_sorteada} veces</span>
                    <span class="stat-chip">🎯 ${aciertoLabel}</span>
                  </div>

                  <p class="q-text">${escapeHtml(q.texto)}</p>

                  <ul class="q-options-preview">
                    ${OPTION_KEYS.map((key) => {
                      const isCorrect = q.opcion_correcta === key;
                      return `
                        <li class="${isCorrect ? 'is-correct' : ''}">
                          <span class="${isCorrect ? 'correct-star' : ''}">
                            ${isCorrect ? '★ ✓' : `${key.toUpperCase()}.`}
                          </span>
                          <span>${escapeHtml(q[`opcion_${key}`])}</span>
                        </li>
                      `;
                    }).join('')}
                  </ul>

                  <div class="q-card-actions">
                    <button type="button" class="btn btn-ghost btn-sm js-preview-q" data-id="${q.id}">
                      👁 Vista previa
                    </button>
                    <button type="button" class="btn btn-secondary btn-sm js-edit-q" data-id="${q.id}">
                      ✏️ Editar
                    </button>
                  </div>
                </article>
              `;
              })
              .join('')}
          </div>
        </section>
      `
        )
        .join('')}
    `;

    bindEvents();
  }

  function findQuestionById(id) {
    for (const g of dashboardData.grupos) {
      const found = g.preguntas.find((q) => q.id === id);
      if (found) return found;
    }
    return null;
  }

  function bindEvents() {
    container.querySelector('#btn-refresh-preguntas')?.addEventListener('click', load);
    container.querySelector('#btn-new-pregunta')?.addEventListener('click', () => openEditorModal(null));

    container.querySelectorAll('.js-toggle-active').forEach((checkbox) => {
      checkbox.addEventListener('change', async (e) => {
        const id = Number(e.target.dataset.id);
        const activa = e.target.checked;
        try {
          await apiFetch(`/api/admin/preguntas/${id}/activa`, {
            method: 'PATCH',
            body: { activa },
          });
          showToast(activa ? 'Pregunta activada' : 'Pregunta desactivada', 'success');
          await load();
          onChanged?.();
        } catch (err) {
          showToast(err.message, 'error');
          e.target.checked = !activa;
        }
      });
    });

    container.querySelectorAll('.js-edit-q').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = findQuestionById(Number(btn.dataset.id));
        if (q) openEditorModal(q);
      });
    });

    container.querySelectorAll('.js-preview-q').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = findQuestionById(Number(btn.dataset.id));
        if (q) openPreviewModal(q);
      });
    });
  }

  function openPreviewModal(question) {
    const letters = ['A', 'B', 'C', 'D'];
    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="preview-backdrop">
        <div class="card modal-dialog animate-pop" role="dialog" aria-modal="true" aria-label="Vista previa">
          <div class="modal-header">
            <h2>👁 Vista previa en celular</h2>
            <button type="button" class="modal-close" id="close-modal">✕</button>
          </div>
          <p style="font-size: 0.9rem; color: var(--text-secondary); font-weight: 700;">
            Así ven la pregunta los jugadores y padres (en la encuesta real las opciones salen mezcladas y sin marcar la correcta).
          </p>

          <div class="phone-preview-frame">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.65rem; font-size:0.8rem; font-weight:800; color:var(--text-muted);">
              <span>Pregunta 1 de 6</span>
              <span>${rugbyBallSvg(22)}</span>
            </div>
            <div class="badge badge-sky" style="margin-bottom:0.65rem;">
              ${attributeIconSvg(question.atributo, 15)} ${escapeHtml(question.atributo)}
            </div>
            <h3 style="font-size:1.05rem; margin-bottom:0.9rem; line-height:1.3;">
              ${escapeHtml(question.texto)}
            </h3>
            ${OPTION_KEYS.map((key, idx) => {
              const isCorrect = question.opcion_correcta === key;
              return `
                <div class="phone-preview-option ${isCorrect ? 'is-correct-hint' : ''}">
                  <span class="badge ${isCorrect ? 'badge-lime' : 'badge-sky'}">${letters[idx]}</span>
                  <span>${escapeHtml(question[`opcion_${key}`])} ${isCorrect ? ' ★' : ''}</span>
                </div>
              `;
            }).join('')}
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-primary btn-sm" id="btn-close-preview">Cerrar vista previa</button>
          </div>
        </div>
      </div>
    `;

    const close = () => {
      modalContainer.innerHTML = '';
    };
    modalContainer.querySelector('#close-modal').addEventListener('click', close);
    modalContainer.querySelector('#btn-close-preview').addEventListener('click', close);
    modalContainer.querySelector('#preview-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'preview-backdrop') close();
    });
  }

  function openEditorModal(question) {
    const isEdit = Boolean(question);
    const data = question || {
      atributo: attributes[0]?.key || 'Energía',
      texto: '',
      opcion_a: '',
      opcion_b: '',
      opcion_c: '',
      opcion_d: '',
      opcion_correcta: 'a',
      peso: 17,
      activa: true,
    };

    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="editor-backdrop">
        <div class="card modal-dialog animate-pop" role="dialog" aria-modal="true" aria-label="Editor de pregunta">
          <div class="modal-header">
            <h2>${isEdit ? '✏️ Editar pregunta' : '➕ Nueva pregunta'}</h2>
            <button type="button" class="modal-close" id="close-modal">✕</button>
          </div>

          <form id="question-editor-form" style="display:flex; flex-direction:column; gap:0.9rem;">
            <div class="editor-grid-2">
              <div style="display:flex; flex-direction:column; gap:0.35rem;">
                <label class="form-label" for="ed-atributo">Atributo del personaje</label>
                <select id="ed-atributo" class="admin-select" required>
                  ${attributes
                    .map(
                      (a) =>
                        `<option value="${escapeHtml(a.key)}" ${a.key === data.atributo ? 'selected' : ''}>${escapeHtml(a.label)}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div style="display:flex; flex-direction:column; gap:0.35rem;">
                <label class="form-label" for="ed-peso">Peso % para el personaje</label>
                <input id="ed-peso" class="admin-input" type="number" min="0" max="100" step="0.5" value="${data.peso}" required />
              </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:0.35rem;">
              <label class="form-label" for="ed-texto">Texto de la pregunta</label>
              <textarea id="ed-texto" class="admin-textarea" maxlength="350" required>${escapeHtml(data.texto)}</textarea>
            </div>

            <div style="display:flex; flex-direction:column; gap:0.5rem;">
              <span class="form-label">Opciones (marcá la respuesta correcta ★ en verde)</span>
              ${OPTION_KEYS.map((key) => {
                const isCorrect = data.opcion_correcta === key;
                return `
                  <div class="option-editor-row ${isCorrect ? 'is-correct-row' : ''}" data-key="${key}">
                    <label class="correct-radio-label">
                      <input type="radio" name="opcion_correcta" value="${key}" ${isCorrect ? 'checked' : ''} />
                      <span>${isCorrect ? '★ Correcta' : `Opción ${key.toUpperCase()}`}</span>
                    </label>
                    <input
                      type="text"
                      id="ed-opcion-${key}"
                      class="admin-input"
                      maxlength="220"
                      value="${escapeHtml(data[`opcion_${key}`])}"
                      placeholder="Texto de la opción ${key.toUpperCase()}"
                      required
                    />
                  </div>
                `;
              }).join('')}
            </div>

            <label class="toggle-label">
              <input type="checkbox" id="ed-activa" ${data.activa ? 'checked' : ''} />
              <span>Pregunta activa (disponible para el sorteo en /encuesta)</span>
            </label>

            <div class="modal-footer">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-cancel-editor">Cancelar</button>
              <button type="submit" class="btn btn-primary btn-sm" id="btn-save-editor">
                ${isEdit ? 'Guardar cambios' : 'Crear pregunta'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = () => {
      modalContainer.innerHTML = '';
    };
    modalContainer.querySelector('#close-modal').addEventListener('click', close);
    modalContainer.querySelector('#btn-cancel-editor').addEventListener('click', close);
    modalContainer.querySelector('#editor-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'editor-backdrop') close();
    });

    // Resaltar visualmente en verde la fila elegida como correcta
    modalContainer.querySelectorAll('input[name="opcion_correcta"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        const selected = radio.value;
        modalContainer.querySelectorAll('.option-editor-row').forEach((row) => {
          const isMatch = row.dataset.key === selected;
          row.classList.toggle('is-correct-row', isMatch);
          row.querySelector('.correct-radio-label span').textContent = isMatch
            ? '★ Correcta'
            : `Opción ${row.dataset.key.toUpperCase()}`;
        });
      });
    });

    modalContainer.querySelector('#question-editor-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = modalContainer.querySelector('#btn-save-editor');
      saveBtn.disabled = true;

      const payload = {
        atributo: modalContainer.querySelector('#ed-atributo').value,
        peso: Number(modalContainer.querySelector('#ed-peso').value),
        texto: modalContainer.querySelector('#ed-texto').value.trim(),
        opcion_a: modalContainer.querySelector('#ed-opcion-a').value.trim(),
        opcion_b: modalContainer.querySelector('#ed-opcion-b').value.trim(),
        opcion_c: modalContainer.querySelector('#ed-opcion-c').value.trim(),
        opcion_d: modalContainer.querySelector('#ed-opcion-d').value.trim(),
        opcion_correcta: modalContainer.querySelector('input[name="opcion_correcta"]:checked').value,
        activa: modalContainer.querySelector('#ed-activa').checked,
      };

      try {
        if (isEdit) {
          await apiFetch(`/api/admin/preguntas/${question.id}`, {
            method: 'PUT',
            body: payload,
          });
          showToast('Pregunta actualizada correctamente', 'success');
        } else {
          await apiFetch('/api/admin/preguntas', {
            method: 'POST',
            body: payload,
          });
          showToast('Pregunta creada correctamente', 'success');
        }
        close();
        await load();
        onChanged?.();
      } catch (err) {
        showToast(err.message, 'error');
        saveBtn.disabled = false;
      }
    });
  }

  return { load };
}
