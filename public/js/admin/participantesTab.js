/**
 * Módulo de la pestaña "Participantes" en /admin:
 * - Listado de personas que completaron el test: nombre, fecha, tipo, puntaje y las 6 preguntas con sus respuestas
 * - Buscador por nombre, filtro por tipo y botón de exportar a CSV
 */
import { apiFetch, escapeHtml } from '../shared/api.js';

function formatDateTime(isoOrSqlite) {
  if (!isoOrSqlite) return '-';
  const normalized = isoOrSqlite.includes('T') ? isoOrSqlite : `${isoOrSqlite.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoOrSqlite;
  return date.toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function createParticipantesTab({ container }) {
  let search = '';
  let tipo = '';
  let expandedIds = new Set();
  let lastData = null;

  async function load() {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (tipo) params.set('tipo', tipo);

    const query = params.toString() ? `?${params.toString()}` : '';
    lastData = await apiFetch(`/api/admin/participantes${query}`);
    render();
  }

  function render() {
    if (!lastData) return;
    const { participantes, resumen } = lastData;

    const exportParams = new URLSearchParams();
    if (search.trim()) exportParams.set('q', search.trim());
    if (tipo) exportParams.set('tipo', tipo);
    const exportUrl = `/api/admin/exportar-csv${exportParams.toString() ? `?${exportParams.toString()}` : ''}`;

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-label">Total Completados</span>
          <span class="kpi-value">${resumen.total}</span>
          <span class="kpi-sub">Encuestas finalizadas</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Jugadores/as</span>
          <span class="kpi-value">${resumen.jugadores}</span>
          <span class="kpi-sub">Adolescentes participantes</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Padres / Madres</span>
          <span class="kpi-value">${resumen.padres}</span>
          <span class="kpi-sub">Familias acompañando</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-label">Promedio de Acierto</span>
          <span class="kpi-value">${resumen.promedioPorcentaje}%</span>
          <span class="kpi-sub">Sobre el filtro actual</span>
        </div>
      </div>

      <div class="card" style="padding: 1rem 1.15rem;">
        <div class="toolbar">
          <div class="toolbar-group">
            <input
              id="filter-search"
              class="admin-input"
              type="search"
              placeholder="Buscar por nombre o apodo..."
              value="${escapeHtml(search)}"
            />
            <select id="filter-tipo" class="admin-select">
              <option value="" ${tipo === '' ? 'selected' : ''}>Todos los perfiles</option>
              <option value="jugador" ${tipo === 'jugador' ? 'selected' : ''}>Solo Jugadores/as</option>
              <option value="padre" ${tipo === 'padre' ? 'selected' : ''}>Solo Padres / Madres</option>
            </select>
            <button type="button" id="btn-apply-filter" class="btn btn-secondary btn-sm">Filtrar</button>
          </div>

          <div class="toolbar-group">
            <button type="button" id="btn-refresh-part" class="btn btn-ghost btn-sm">↻ Actualizar</button>
            <a href="${exportUrl}" class="btn btn-primary btn-sm" download>📥 Exportar CSV</a>
          </div>
        </div>
      </div>

      <div class="participants-list">
        ${
          participantes.length === 0
            ? `<div class="card empty-state">Todavía no hay participantes registrados con este filtro.</div>`
            : participantes
                .map((p) => {
                  const isOpen = expandedIds.has(p.id);
                  const scoreClass =
                    p.porcentaje >= 75 ? 'score-high' : p.porcentaje >= 45 ? 'score-mid' : 'score-low';

                  return `
                  <article class="card participant-card">
                    <div class="participant-summary js-toggle-participant" data-id="${escapeHtml(p.id)}">
                      <div class="participant-info">
                        <span class="participant-name">${escapeHtml(p.nombre)}</span>
                        <span class="badge ${p.tipo === 'jugador' ? 'badge-lime' : 'badge-sky'}">
                          ${p.tipo === 'jugador' ? '🏉 Jugador/a' : '📣 Padre/Madre'}
                        </span>
                        <span class="participant-date">🕒 ${escapeHtml(formatDateTime(p.completed_at || p.created_at))}</span>
                      </div>

                      <div class="participant-score">
                        <span class="score-pill ${scoreClass}">
                          ${p.puntaje}/${p.total_preguntas} (${p.porcentaje}%)
                        </span>
                        <button type="button" class="btn btn-ghost btn-sm">
                          ${isOpen ? 'Ocultar respuestas ▲' : 'Ver 6 preguntas ▼'}
                        </button>
                      </div>
                    </div>

                    ${
                      isOpen
                        ? `<div class="participant-answers">
                            ${p.respuestas
                              .map(
                                (r) => `
                              <div class="answer-item ${r.esCorrecta ? 'is-right' : 'is-wrong'}">
                                <div style="display:flex; justify-content:space-between; gap:0.5rem;">
                                  <strong>#${r.orden} • ${escapeHtml(r.atributo)}</strong>
                                  <strong>${r.esCorrecta ? '✓ Correcta' : '✕ Incorrecta'}</strong>
                                </div>
                                <div class="answer-q-text">${escapeHtml(r.texto)}</div>
                                <div>
                                  <strong>Eligió:</strong> ${escapeHtml(r.textoElegido)}
                                </div>
                                ${
                                  !r.esCorrecta
                                    ? `<div style="color: var(--green-700);">
                                        <strong>Correcta:</strong> ${escapeHtml(r.textoCorrecto)}
                                      </div>`
                                    : ''
                                }
                              </div>
                            `
                              )
                              .join('')}
                          </div>`
                        : ''
                    }
                  </article>
                `;
                })
                .join('')
        }
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const searchInput = container.querySelector('#filter-search');
    const tipoSelect = container.querySelector('#filter-tipo');

    const applyFilter = () => {
      search = searchInput.value;
      tipo = tipoSelect.value;
      load();
    };

    container.querySelector('#btn-apply-filter')?.addEventListener('click', applyFilter);
    container.querySelector('#btn-refresh-part')?.addEventListener('click', load);
    tipoSelect?.addEventListener('change', applyFilter);
    searchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyFilter();
    });

    container.querySelectorAll('.js-toggle-participant').forEach((row) => {
      row.addEventListener('click', () => {
        const id = row.dataset.id;
        if (expandedIds.has(id)) expandedIds.delete(id);
        else expandedIds.add(id);
        render();
      });
    });
  }

  return { load };
}
