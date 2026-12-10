/**
 * Renderizado de la portada unificada de /presentacion con las 4 escenas juntas:
 * - Izquierda superior: 2 jóvenes (Respuestas Correctas vs Respuestas Incorrectas),
 *   cada uno con sus propios atributos debajo mostrando visualmente qué GANA y qué PIERDE.
 * - Derecha superior: Ranking de atributos + mensaje educativo dinámico y consejos.
 * - Fila inferior: Gráficas de % de aciertos por pregunta con pelota de rugby.
 */
import { escapeHtml } from '../shared/api.js';
import { renderCorrectAthleteSvg, renderIncorrectAthleteSvg } from './characterSvg.js';
import {
  renderCharacterAttributeBars,
  renderQuestionRugbyBars,
  renderRankingRows,
} from './charts.js';

export function renderConsolidatedPortada(stageEl, { summary, questionPage = 0, onPrevPage, onNextPage }) {
  if (!summary) {
    stageEl.innerHTML = `<div class="card empty-stage">Conectando con la cancha en vivo...</div>`;
    return;
  }

  const { participantes, global, atributos, preguntas, ranking } = summary;
  const hasData = participantes.total > 0;
  const correctPct = hasData ? global.puntajePonderado : 0;
  const incorrectPct = hasData ? Math.max(0, 100 - global.puntajePonderado) : 0;

  const { html: qBarsHtml, pageNumber, totalPages } = renderQuestionRugbyBars(preguntas, questionPage);

  const tipsToShow =
    global.consejosPrioritarios.length > 0
      ? global.consejosPrioritarios.slice(0, 2)
      : [
          {
            color: '#84CC16',
            consejo: hasData
              ? '¡Gran trabajo! Sostengan buenos carbohidratos, proteínas variadas, agua constante y 8-9 horas de sueño.'
              : 'Cuando entren las primeras respuestas aparecerán aquí los consejos nutricionales clave del grupo.',
          },
        ];

  stageEl.innerHTML = `
    <div class="portada-grid">
      <!-- COLUMNA IZQUIERDA SUPERIOR: 2 JÓVENES, CADA UNO CON SUS ATRIBUTOS ABAJO (GANA VS PIERDE) -->
      <section class="card panel-characters">
        <div class="panel-head">
          <div class="panel-title-wrap">
            <h2>⚡ Impacto de la Alimentación en la Cancha</h2>
            <span class="tier-chip tier-${global.nivel}">${escapeHtml(global.tituloNivel)}</span>
          </div>
        </div>

        <div class="dual-athletes-grid">
          <!-- JOVEN 1: ALIMENTACIÓN ÉLITE -> LO QUE GANA -->
          <div class="athlete-card athlete-correct">
            <div class="athlete-card-head">
              <span class="badge badge-lime">✓ Alimentación Élite</span>
              <strong class="athlete-pct pct-correct">${hasData ? `${correctPct}%` : '—'}</strong>
            </div>

            <div class="athlete-svg-wrap">
              ${renderCorrectAthleteSvg(summary)}
            </div>

            <div class="athlete-attrs-box attrs-gain">
              <div class="athlete-attrs-title title-gain">
                <span>▲ Lo que GANA en la cancha</span>
                <span>Aciertos</span>
              </div>
              <div class="athlete-attrs-grid">
                ${renderCharacterAttributeBars(atributos, 'gain')}
              </div>
            </div>
          </div>

          <!-- JOVEN 2: DESINFORMACIÓN NUTRICIONAL -> LO QUE PIERDE -->
          <div class="athlete-card athlete-incorrect">
            <div class="athlete-card-head">
              <span class="badge badge-orange">✕ Desinformación Nutricional</span>
              <strong class="athlete-pct pct-incorrect">${hasData ? `${incorrectPct}%` : '—'}</strong>
            </div>

            <div class="athlete-svg-wrap">
              ${renderIncorrectAthleteSvg(summary)}
            </div>

            <div class="athlete-attrs-box attrs-loss">
              <div class="athlete-attrs-title title-loss">
                <span>▼ Lo que PIERDE en la cancha</span>
                <span>Errores</span>
              </div>
              <div class="athlete-attrs-grid">
                ${renderCharacterAttributeBars(atributos, 'loss')}
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- FILA INFERIOR: RANKING DE ATRIBUTOS + MENSAJE Y CONSEJOS -->
      <section class="card panel-ranking">
        <div class="panel-head">
          <h2>🏆 Ranking de Atributos</h2>
          <span class="badge badge-sky">100% Anónimo • Grupal</span>
        </div>

        <div class="ranking-bottom-body">
          <div class="ranking-list">
            ${renderRankingRows(ranking)}
          </div>

          <div class="edu-box">
            <div class="edu-box-title">🥗 Mensaje Nutricional</div>
            <p class="edu-message">${escapeHtml(global.mensajeEducativo)}</p>
            <div class="tips-stack">
              ${tipsToShow
                .map(
                  (t) => `
                <div class="tip-pill" style="border-left-color: ${t.color};">
                  ${escapeHtml(t.consejo)}
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      </section>

      <!-- MÓDULO OCULTO: GRÁFICAS POR PREGUNTA -->
      <section class="card panel-questions hidden" aria-hidden="true">
        <div class="panel-head">
          <h2>🏉 Aciertos por Pregunta</h2>
          <div class="q-pager">
            <span class="badge badge-lime">Bloque ${pageNumber} de ${totalPages}</span>
            <button type="button" id="btn-q-prev" class="mini-nav-btn" title="Bloque anterior">◀</button>
            <button type="button" id="btn-q-next" class="mini-nav-btn" title="Siguiente bloque">▶</button>
          </div>
        </div>

        <div class="rugby-bars-grid">
          ${qBarsHtml}
        </div>
      </section>
    </div>
  `;

  stageEl.querySelector('#btn-q-prev')?.addEventListener('click', onPrevPage);
  stageEl.querySelector('#btn-q-next')?.addEventListener('click', onNextPage);
}
