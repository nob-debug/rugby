/**
 * Renderizado modular de las pantallas de /encuesta:
 * - Bienvenida (título slideshow + nombre/apodo + padre/madre o jugador/a)
 * - Pregunta (1 por pantalla, barra de progreso con pelota de rugby, 4 opciones mezcladas)
 * - Agradecimiento divertido y positivo (sin puntaje ni errores)
 * - Aviso si ya participó desde este dispositivo
 */
import { escapeHtml } from '../shared/api.js';
import { mountCtaSlideshow } from '../shared/slideshow.js';
import { rugbyBallSvg, medalSvg, attributeIconSvg } from '../shared/rugbyIcons.js';

const LETTERS = ['A', 'B', 'C', 'D'];
let stopSlideshow = null;

function clearSlideshow() {
  if (typeof stopSlideshow === 'function') {
    stopSlideshow();
    stopSlideshow = null;
  }
}

export function renderLoading(container) {
  clearSlideshow();
  container.innerHTML = `
    <div class="thanks-screen animate-pop">
      <div class="welcome-emblem">${rugbyBallSvg(42)}</div>
      <h2 class="thanks-title">Preparando la cancha...</h2>
      <p class="thanks-text">Conectando con el servidor para iniciar tu desafío de nutrición.</p>
    </div>
  `;
}

export function renderWelcome(container, { onStart, errorMessage = '', initialName = '', initialRole = '' }) {
  clearSlideshow();

  container.innerHTML = `
    <div class="animate-slide-up">
      <div class="welcome-hero">
        <div class="welcome-emblem">
          ${rugbyBallSvg(44)}
        </div>
        <div class="welcome-title-box">
          <h1 class="welcome-title cta-slideshow">
            <span id="encuesta-cta-phrase">¿Sabés alimentar a un campeón?</span>
          </h1>
        </div>
        <p class="welcome-subtitle">
          Respondé <strong>6 preguntas rápidas</strong> y ayudá a potenciar al personaje del equipo en la pantalla grande. ¡Sin notas individuales, puro aprendizaje!
        </p>
      </div>

      ${errorMessage ? `<div class="form-error" role="alert">${escapeHtml(errorMessage)}</div>` : ''}

      <form id="welcome-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="input-nombre">Tu nombre o apodo</label>
          <input
            id="input-nombre"
            class="text-input"
            type="text"
            maxlength="60"
            placeholder="Ej: Santi, Mamá de Lucas, Colo..."
            value="${escapeHtml(initialName)}"
            autocomplete="nickname"
            required
          />
        </div>

        <div class="form-group">
          <span class="form-label">¿Cómo participás hoy?</span>
          <div class="role-grid">
            <button
              type="button"
              class="role-btn ${initialRole === 'jugador' ? 'is-selected' : ''}"
              data-role="jugador"
            >
              <span class="role-emoji" aria-hidden="true">🏉</span>
              <span class="role-title">Jugador/a</span>
              <span class="role-sub">Entreno y juego</span>
            </button>
            <button
              type="button"
              class="role-btn ${initialRole === 'padre' ? 'is-selected' : ''}"
              data-role="padre"
            >
              <span class="role-emoji" aria-hidden="true">📣</span>
              <span class="role-title">Padre / Madre</span>
              <span class="role-sub">Aliento desde casa</span>
            </button>
          </div>
        </div>

        <button type="submit" id="btn-start" class="btn btn-primary start-btn">
          <span>¡Salir a la cancha!</span>
        </button>
      </form>
    </div>
  `;

  const phraseEl = container.querySelector('#encuesta-cta-phrase');
  stopSlideshow = mountCtaSlideshow(phraseEl);

  let selectedRole = initialRole;
  const roleButtons = container.querySelectorAll('.role-btn');
  roleButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedRole = btn.dataset.role;
      roleButtons.forEach((b) => b.classList.toggle('is-selected', b === btn));
    });
  });

  const form = container.querySelector('#welcome-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = container.querySelector('#input-nombre').value.trim();
    onStart({ nombre, tipo: selectedRole });
  });
}

export function renderQuestion(
  container,
  { question, index, total, selectedIndex, isSubmitting, errorMessage, onSelect, onPrev, onNext }
) {
  clearSlideshow();
  const progressPct = Math.round(((index + 1) / total) * 100);
  const isLast = index === total - 1;

  container.innerHTML = `
    <div class="animate-slide-up">
      <div class="progress-wrap">
        <div class="progress-meta">
          <span>Pregunta ${index + 1} de ${total}</span>
          <span>${progressPct}% del partido</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${progressPct}%"></div>
          <div class="progress-ball" style="left: ${progressPct}%">
            ${rugbyBallSvg(28)}
          </div>
        </div>
      </div>

      <div class="question-attr-chip">
        ${attributeIconSvg(question.atributo, 18)}
        <span>Atributo: ${escapeHtml(question.atributo)}</span>
      </div>

      <h2 class="question-text">${escapeHtml(question.texto)}</h2>

      ${errorMessage ? `<div class="form-error" role="alert">${escapeHtml(errorMessage)}</div>` : ''}

      <div class="options-list" role="radiogroup" aria-label="Opciones de respuesta">
        ${question.opciones
          .map(
            (opt, idx) => `
          <button
            type="button"
            class="option-btn ${selectedIndex === opt.indice ? 'is-selected' : ''}"
            data-indice="${opt.indice}"
            aria-pressed="${selectedIndex === opt.indice ? 'true' : 'false'}"
          >
            <span class="option-letter">${LETTERS[idx] || idx + 1}</span>
            <span>${escapeHtml(opt.texto)}</span>
          </button>
        `
          )
          .join('')}
      </div>

      <div class="question-actions">
        ${
          index > 0
            ? `<button type="button" id="btn-prev" class="btn btn-ghost" ${isSubmitting ? 'disabled' : ''}>Atrás</button>`
            : ''
        }
        <button
          type="button"
          id="btn-next"
          class="btn ${isLast ? 'btn-orange' : 'btn-primary'} btn-next"
          ${selectedIndex === null || isSubmitting ? 'disabled' : ''}
        >
          ${
            isSubmitting
              ? 'Enviando jugada...'
              : isLast
              ? '¡Convertir Try y Finalizar!'
              : 'Siguiente jugada →'
          }
        </button>
      </div>
    </div>
  `;

  container.querySelectorAll('.option-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.indice);
      onSelect(idx);
    });
  });

  const prevBtn = container.querySelector('#btn-prev');
  if (prevBtn) prevBtn.addEventListener('click', onPrev);

  const nextBtn = container.querySelector('#btn-next');
  if (nextBtn) nextBtn.addEventListener('click', onNext);
}

export function renderThankYou(container, { nombre, alreadyCompleted = false }) {
  clearSlideshow();
  const greeting = nombre ? `¡Gracias, ${escapeHtml(nombre)}!` : '¡Gracias por sumarte al equipo!';

  container.innerHTML = `
    <div class="thanks-screen animate-pop">
      <div class="thanks-badge">
        ${medalSvg(56)}
      </div>
      <h2 class="thanks-title">
        ${alreadyCompleted ? '¡Tu jugada ya está en la cancha!' : greeting}
      </h2>
      <p class="thanks-text">
        ${
          alreadyCompleted
            ? 'Ya registramos tu participación desde este dispositivo. ¡Cada respuesta suma en equipo para subir el nivel!'
            : '¡Try convertido! Tus respuestas ya se sumaron de forma anónima para potenciar al personaje del club.'
        }
      </p>
      <div class="tv-callout">
        <strong>📺 ¡Mirá la pantalla de presentación!</strong>
        <span>El personaje y las barras del equipo se actualizan en vivo cada 5 segundos.</span>
      </div>
    </div>
  `;
}
