/**
 * Ilustraciones deportivas juveniles/adultas de estilo editorial (temática Rugby)
 * con animaciones fluidas y etiquetas HUD dinámicas según las respuestas en vivo.
 * Usadas tanto en /presentacion como en /envivo.
 */

function getAttr(atributos, key) {
  return atributos.find((a) => a.key === key) || { porcentaje: 0, estado: 'sin_datos', totalRespuestas: 0 };
}

/**
 * Jugador 1: Alimentación Élite (alimentado por las respuestas correctas).
 */
export function renderCorrectAthleteSvg(summary) {
  const { global, atributos, participantes } = summary;
  const hasData = participantes.total > 0;
  const aciertosPct = hasData ? global.puntajePonderado : 0;

  // Buscar el atributo más fuerte para mostrar una insignia dinámica real
  const topAttr = hasData
    ? [...atributos]
        .filter((a) => a.totalRespuestas > 0 && a.porcentaje >= 60)
        .sort((a, b) => b.porcentaje - a.porcentaje)[0]
    : null;

  const energyScale = hasData ? 0.55 + (aciertosPct / 100) * 0.6 : 0.85;
  const motionClass = aciertosPct >= 70 || !hasData ? 'pro-motion-elite' : 'pro-motion-mid';

  return `
    <div class="pro-athlete-stage pro-stage-elite ${motionClass}">
      <div class="pro-halo pro-halo-elite" style="opacity: ${energyScale.toFixed(2)};"></div>

      <img
        src="/img/athlete-elite.jpg"
        alt="Jugador de rugby con alimentación de alto rendimiento"
        class="pro-athlete-img"
        draggable="false"
      />

      <div class="pro-hud-pill hud-left-top hud-pill-elite">
        ⚡ Alto rendimiento
      </div>

      ${
        topAttr
          ? `<div class="pro-hud-pill hud-right-bottom hud-pill-sky">
              ★ ${topAttr.label} ${topAttr.porcentaje}%
            </div>`
          : `<div class="pro-hud-pill hud-right-bottom hud-pill-sky">
              ★ Máxima potencia
            </div>`
      }
    </div>
  `;
}

/**
 * Jugador 2: Desinformación Nutricional (afectado por respuestas incorrectas).
 */
export function renderIncorrectAthleteSvg(summary) {
  const { atributos, participantes } = summary;
  const hasData = participantes.total > 0;

  const resistencia = getAttr(atributos, 'Resistencia');
  const energia = getAttr(atributos, 'Energía');
  const concentracion = getAttr(atributos, 'Concentración');
  const recuperacion = getAttr(atributos, 'Recuperación');

  // Construir hasta 2 alertas claras basadas en los atributos con más errores
  const alerts = [];
  if (!hasData || resistencia.porcentaje < 70) {
    alerts.push({ text: '💧 Hidratación baja', cls: 'hud-pill-water' });
  }
  if (!hasData || energia.porcentaje < 70) {
    alerts.push({ text: '🪫 Combustible bajo', cls: 'hud-pill-alert' });
  }
  if (hasData && recuperacion.porcentaje < 60 && alerts.length < 2) {
    alerts.push({ text: '⏱ Recuperación lenta', cls: 'hud-pill-warn' });
  }
  if (hasData && concentracion.porcentaje < 60 && alerts.length < 2) {
    alerts.push({ text: '🎯 Enfoque reducido', cls: 'hud-pill-warn' });
  }

  const badge1 = alerts[0] || { text: '🪫 Fatiga muscular', cls: 'hud-pill-alert' };
  const badge2 = alerts[1] || null;

  return `
    <div class="pro-athlete-stage pro-stage-fatigued pro-motion-tired">
      <div class="pro-halo pro-halo-fatigued"></div>

      <img
        src="/img/athlete-fatigued.jpg"
        alt="Jugador de rugby fatigado por desinformación nutricional"
        class="pro-athlete-img"
        draggable="false"
      />

      <div class="pro-hud-pill hud-right-top ${badge1.cls}">
        ${badge1.text}
      </div>

      ${
        badge2
          ? `<div class="pro-hud-pill hud-left-bottom ${badge2.cls}">
              ${badge2.text}
            </div>`
          : ''
      }
    </div>
  `;
}
