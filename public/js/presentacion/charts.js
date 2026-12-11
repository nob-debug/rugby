/**
 * Gráficas compactas y divertidas para la portada unificada de /presentacion:
 * - Barras individuales por personaje: qué GANA (respuestas correctas) y qué PIERDE (respuestas incorrectas)
 * - Barras horizontales con ícono de pelota de rugby (grid compacto 3x2) por pregunta
 * - Ranking de atributos con medallas
 */
import { escapeHtml } from '../shared/api.js';
import { rugbyBallSvg, attributeIconSvg, medalSvg } from '../shared/rugbyIcons.js';

/**
 * Renderiza las 6 barras de atributos debajo de cada personaje:
 * - mode = 'gain' (izquierda, respuestas correctas): muestra % de acierto ganado por atributo
 * - mode = 'loss' (derecha, respuestas incorrectas): muestra % de error / pérdida por atributo
 */
export function renderCharacterAttributeBars(atributos, mode = 'gain') {
  const isGain = mode === 'gain';

  return atributos
    .map((a) => {
      const hasData = a.totalRespuestas > 0;
      const pct = !hasData ? 0 : isGain ? a.porcentaje : Math.max(0, 100 - a.porcentaje);
      const isZero = !hasData || pct === 0;

      const fillStyle = isZero
        ? 'width: 0%;'
        : isGain
        ? `width: ${Math.max(pct, 6)}%; background: linear-gradient(90deg, ${a.color}, #84cc16);`
        : `width: ${Math.max(pct, 6)}%; background: linear-gradient(90deg, #fb923c, #ef4444);`;

      const pillClass = isZero
        ? 'mini-pill-zero'
        : isGain
        ? 'badge-lime'
        : 'badge-loss';

      const valueLabel = !hasData ? '—' : isGain ? `+${pct}%` : `-${pct}%`;
      const ratioLabel = hasData
        ? isGain
          ? `${a.aciertos}/${a.totalRespuestas}`
          : `${a.totalRespuestas - a.aciertos}/${a.totalRespuestas}`
        : `Peso ${a.peso}%`;

      return `
        <div class="arcade-bar-row ${isZero ? 'is-zero' : 'is-active-bar'}">
          <div class="arcade-bar-head">
            <span class="arcade-bar-name">
              ${attributeIconSvg(a.key, 15)}
              <span>${escapeHtml(a.label)}</span>
              <small class="weight-mini">(${ratioLabel})</small>
            </span>
            <span class="mini-pill ${pillClass}">${valueLabel}</span>
          </div>
          <div class="arcade-track">
            <div class="arcade-fill" style="${fillStyle}"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

export function renderQuestionRugbyBars(preguntas, pageIndex = 0) {
  const sorted = [...preguntas].sort((a, b) => {
    if (b.totalRespuestas !== a.totalRespuestas) return b.totalRespuestas - a.totalRespuestas;
    return a.id - b.id;
  });

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = ((pageIndex % totalPages) + totalPages) % totalPages;
  const slice = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const cardsHtml = slice
    .map((q) => {
      const pct = q.totalRespuestas > 0 ? q.porcentaje : 0;
      const barColor =
        q.totalRespuestas === 0
          ? '#cbd5e1'
          : pct >= 75
          ? 'linear-gradient(90deg, #84cc16, #22c55e)'
          : pct >= 45
          ? 'linear-gradient(90deg, #38bdf8, #0ea5e9)'
          : 'linear-gradient(90deg, #fb923c, #f97316)';

      return `
        <article class="rugby-q-bar-card">
          <div class="rugby-q-meta">
            <span class="q-attr-tag">
              ${attributeIconSvg(q.atributo, 13)} ${escapeHtml(q.atributo)}
            </span>
            <span class="q-resp-count">
              ${q.totalRespuestas} resp. • <strong>${q.totalRespuestas > 0 ? `${pct}%` : '—'}</strong>
            </span>
          </div>

          <p class="rugby-q-text" title="${escapeHtml(q.texto)}">${escapeHtml(q.texto)}</p>

          <div class="rugby-track">
            <div class="rugby-fill" style="width: ${pct}%; background: ${barColor};"></div>
            <div class="rugby-ball-marker" style="left: ${Math.max(5, pct)}%;">
              ${rugbyBallSvg(20)}
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  return {
    html: cardsHtml,
    pageNumber: safePage + 1,
    totalPages,
  };
}

export function renderRankingRows(ranking) {
  return ranking
    .map((a, idx) => {
      const pos = idx + 1;
      const medal =
        pos === 1
          ? medalSvg(22, '#F59E0B')
          : pos === 2
          ? medalSvg(20, '#94A3B8')
          : pos === 3
          ? medalSvg(20, '#FB923C')
          : `<span class="rank-num">#${pos}</span>`;

      return `
        <div class="rank-row rank-${pos}">
          <div class="rank-pos">${medal}</div>
          <div class="rank-mid">
            <div class="rank-mid-head">
              <strong class="rank-label">
                ${attributeIconSvg(a.key, 15)} ${escapeHtml(a.label)}
              </strong>
              <span class="rank-sub">${a.aciertos}/${a.totalRespuestas} • Peso ${a.peso}%</span>
            </div>
            <div class="arcade-track arcade-track-sm">
              <div class="arcade-fill" style="width: ${a.totalRespuestas > 0 ? Math.max(a.porcentaje, 4) : 0}%; background: ${a.color};"></div>
            </div>
          </div>
          <div class="rank-pct">${a.totalRespuestas > 0 ? `${a.porcentaje}%` : '—'}</div>
        </div>
      `;
    })
    .join('');
}

/**
 * Cinta de noticias continua (estilo noticiero deportivo) con el mensaje educativo
 * y los consejos nutricionales del grupo en loop infinito sin saltos.
 */
export function renderNutritionTicker(global, hasData) {
  const items = [];
  if (global?.mensajeEducativo) {
    items.push(global.mensajeEducativo);
  }

  if (global?.consejosPrioritarios?.length > 0) {
    for (const c of global.consejosPrioritarios) {
      items.push(c.consejo);
    }
  } else if (hasData) {
    items.push(
      '¡Gran trabajo! Sostengan buenos carbohidratos, proteínas variadas, agua constante y 8-9 horas de sueño.'
    );
  } else {
    items.push(
      'Escaneá el QR y participá en /encuesta para ver en vivo los consejos nutricionales del equipo.'
    );
  }

  const totalChars = items.join('   ').length;
  // Velocidad constante y legible estilo zócalo de TV deportiva
  const durationSec = Math.max(24, Math.min(75, Math.round(totalChars / 8.5)));

  const groupHtml = items
    .map(
      (text) => `
      <span class="nutri-ticker-item">
        <span class="nutri-ticker-sep" aria-hidden="true">🏉</span>
        <span>${escapeHtml(text)}</span>
      </span>
    `
    )
    .join('');

  return `
    <div class="nutri-ticker" role="marquee" aria-label="Consejos nutricionales del equipo">
      <div class="nutri-ticker-label">🥗 TIPS</div>
      <div class="nutri-ticker-viewport">
        <div class="nutri-ticker-track" style="animation-duration: ${durationSec}s;">
          <div class="nutri-ticker-group">${groupHtml}</div>
          <div class="nutri-ticker-group" aria-hidden="true">${groupHtml}</div>
        </div>
      </div>
    </div>
  `;
}
