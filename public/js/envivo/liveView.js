/**
 * Renderizado de la pantalla TV /envivo (Modo Interactivo tipo Kahoot):
 * - Bloque superior: los 2 personajes (Alimentación Élite vs Desinformación Nutricional)
 *   con sus atributos de ganancia y pérdida en tiempo real.
 * - Bloque inferior:
 *   * En pregunta_activa: muestra la 1 pregunta en curso con sus 4 opciones A/B/C/D (sin revelar la correcta)
 *   * En esperando: invita a escanear el QR / esperar la siguiente pregunta del presentador
 *   * En finalizada: muestra el Ranking de Atributos + Mensaje Nutricional final
 */
import { escapeHtml } from '../shared/api.js';
import { attributeIconSvg } from '../shared/rugbyIcons.js';
import { renderCorrectAthleteSvg, renderIncorrectAthleteSvg } from '../presentacion/characterSvg.js';
import { renderCharacterAttributeBars, renderRankingRows } from '../presentacion/charts.js';

const LETTERS = ['A', 'B', 'C', 'D'];

function renderBottomLiveSlot(tvState) {
  const { modo, estado, preguntaActual, numeroPregunta, totalSecuencia, sala, resumen } = tvState;
  const { global, ranking, participantes } = resumen;
  const hasData = participantes.total > 0;

  if (estado === 'pregunta_activa' && preguntaActual) {
    const seqBadge = numeroPregunta
      ? `Pregunta ${numeroPregunta} de ${totalSecuencia}`
      : 'Pregunta en vivo';
    const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const base = isLocalHost && resumen?.lanBaseUrl ? resumen.lanBaseUrl : window.location.origin;
    const encuestaUrl = `${base}/encuesta`;

    return `
      <section class="card envivo-question-panel animate-slide-up">
        <div class="live-q-head">
          <div class="live-q-badges">
            <span class="badge badge-lime">● RESPONDAN EN ${escapeHtml(encuestaUrl)}</span>
            <span class="badge badge-sky">
              ${attributeIconSvg(preguntaActual.atributo, 15)} ${escapeHtml(preguntaActual.atributo)}
            </span>
            <span class="badge badge-orange">${escapeHtml(seqBadge)}</span>
          </div>
          <span class="live-vote-pill">
            ✅ ${sala.respondieronActual} ${sala.respondieronActual === 1 ? 'voto recibido' : 'votos recibidos'}
          </span>
        </div>

        <h2 class="live-q-prompt">${escapeHtml(preguntaActual.texto)}</h2>

        <div class="live-options-grid">
          ${preguntaActual.opciones
            .map(
              (opt, idx) => `
            <div class="live-option-tile">
              <span class="live-option-letter letter-${idx}">${LETTERS[idx] || idx + 1}</span>
              <span class="live-option-text">${escapeHtml(opt.texto)}</span>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `;
  }

  if (estado === 'finalizada') {
    const tipsToShow =
      global.consejosPrioritarios.length > 0
        ? global.consejosPrioritarios.slice(0, 2)
        : [
            {
              color: '#84CC16',
              consejo: hasData
                ? '¡Excelente charla! Sostengan buenos carbohidratos, proteínas variadas, agua constante y 8-9 horas de sueño.'
                : 'Charla finalizada.',
            },
          ];

    return `
      <section class="card panel-ranking animate-slide-up">
        <div class="panel-head">
          <h2>🏆 Ranking Final de Atributos</h2>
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
    `;
  }

  // Estado 'esperando'
  const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const base = isLocalHost && resumen?.lanBaseUrl ? resumen.lanBaseUrl : window.location.origin;
  const url = `${base}/encuesta`;
  return `
    <section class="card envivo-question-panel">
      <div class="live-waiting-box">
        ${
          modo !== 'envivo'
            ? `<span class="badge badge-orange">⚠️ Modo En Vivo desactivado en /admin</span>`
            : `<span class="badge badge-lime">🎙️ SALA ABIERTA • ESPERANDO AL PRESENTADOR</span>`
        }
        <h2>📱 Escaneá el QR o ingresá a ${escapeHtml(url)}</h2>
        <p>
          ${
            modo !== 'envivo'
              ? 'Activá el interruptor "Modo En Vivo (Kahoot)" desde /admin para sincronizar preguntas con el público.'
              : 'Cuando el presentador lance la próxima pregunta, aparecerá aquí y en todos los teléfonos conectados al mismo tiempo.'
          }
        </p>
        <div class="live-vote-pill">
          👥 ${sala.conectados} ${sala.conectados === 1 ? 'persona conectada en sala' : 'personas conectadas en sala'}
        </div>
      </div>
    </section>
  `;
}

export function renderEnvivoScreen(stageEl, tvState) {
  if (!tvState || !tvState.resumen) {
    stageEl.innerHTML = `<div class="card empty-stage">Conectando sala en vivo...</div>`;
    return;
  }

  const { resumen } = tvState;
  const { participantes, global, atributos } = resumen;
  const hasData = participantes.total > 0;
  const correctPct = hasData ? global.puntajePonderado : 0;
  const incorrectPct = hasData ? Math.max(0, 100 - global.puntajePonderado) : 0;

  stageEl.innerHTML = `
    <div class="portada-grid">
      <section class="card panel-characters">
        <div class="panel-head">
          <div class="panel-title-wrap">
            <h2>⚡ Impacto de la Alimentación en la Cancha</h2>
            <span class="tier-chip tier-${global.nivel}">${escapeHtml(global.tituloNivel)}</span>
          </div>
        </div>

        <div class="dual-athletes-grid">
          <div class="athlete-card athlete-correct">
            <div class="athlete-card-head">
              <span class="badge badge-lime">✓ Alimentación Élite</span>
              <strong class="athlete-pct pct-correct">${hasData ? `${correctPct}%` : '—'}</strong>
            </div>

            <div class="athlete-svg-wrap">
              ${renderCorrectAthleteSvg(resumen)}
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

          <div class="athlete-card athlete-incorrect">
            <div class="athlete-card-head">
              <span class="badge badge-orange">✕ Desinformación Nutricional</span>
              <strong class="athlete-pct pct-incorrect">${hasData ? `${incorrectPct}%` : '—'}</strong>
            </div>

            <div class="athlete-svg-wrap">
              ${renderIncorrectAthleteSvg(resumen)}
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

      ${renderBottomLiveSlot(tvState)}
    </div>
  `;
}
