/**
 * Controlador principal de /encuesta.
 * Todo el almacenamiento ocurre en el servidor (Express + SQLite);
 * aquí solo se mantiene el estado efímero en memoria durante la interacción.
 */
import { apiFetch } from '../shared/api.js';
import { renderLoading, renderWelcome, renderQuestion, renderThankYou } from './ui.js';
import { launchConfetti } from './confetti.js';
import { startLiveParticipantController } from './liveMode.js';

const rootEl = document.getElementById('encuesta-root');

const state = {
  sesionId: null,
  nombre: '',
  tipo: '',
  preguntas: [],
  currentIndex: 0,
  respuestasMap: new Map(), // preguntaId -> indice seleccionado (0..3)
  isSubmitting: false,
};

function renderCurrentQuestion(errorMessage = '') {
  const question = state.preguntas[state.currentIndex];
  const selectedIndex = state.respuestasMap.has(question.preguntaId)
    ? state.respuestasMap.get(question.preguntaId)
    : null;

  renderQuestion(rootEl, {
    question,
    index: state.currentIndex,
    total: state.preguntas.length,
    selectedIndex,
    isSubmitting: state.isSubmitting,
    errorMessage,
    onSelect: (indice) => {
      state.respuestasMap.set(question.preguntaId, indice);
      renderCurrentQuestion();
    },
    onPrev: () => {
      if (state.currentIndex > 0) {
        state.currentIndex -= 1;
        renderCurrentQuestion();
      }
    },
    onNext: async () => {
      if (state.currentIndex < state.preguntas.length - 1) {
        state.currentIndex += 1;
        renderCurrentQuestion();
      } else {
        await submitAllAnswers();
      }
    },
  });
}

async function handleStart({ nombre, tipo }) {
  if (!nombre || nombre.length < 2) {
    renderWelcome(rootEl, {
      onStart: handleStart,
      initialName: nombre,
      initialRole: tipo,
      errorMessage: 'Ingresá tu nombre o apodo (al menos 2 letras).',
    });
    return;
  }

  if (!tipo) {
    renderWelcome(rootEl, {
      onStart: handleStart,
      initialName: nombre,
      initialRole: tipo,
      errorMessage: 'Elegí si sos Jugador/a o Padre/Madre.',
    });
    return;
  }

  const startBtn = document.getElementById('btn-start');
  if (startBtn) {
    startBtn.disabled = true;
    startBtn.textContent = 'Armando tus 6 preguntas...';
  }

  try {
    const data = await apiFetch('/api/encuesta/iniciar', {
      method: 'POST',
      body: { nombre, tipo },
    });

    state.sesionId = data.sesionId;
    state.nombre = data.nombre;
    state.tipo = data.tipo;
    state.preguntas = data.preguntas;
    state.currentIndex = 0;
    state.respuestasMap = new Map();

    renderCurrentQuestion();
  } catch (err) {
    if (err.status === 409) {
      const freshStatus = await apiFetch('/api/encuesta/estado').catch(() => null);
      if (freshStatus?.modo === 'envivo') {
        startLiveParticipantController(rootEl, {
          onSwitchToLibre: () => window.location.reload(),
        });
        return;
      }
      renderThankYou(rootEl, { nombre, alreadyCompleted: true });
      return;
    }
    renderWelcome(rootEl, {
      onStart: handleStart,
      initialName: nombre,
      initialRole: tipo,
      errorMessage: err.message,
    });
  }
}

async function submitAllAnswers() {
  if (state.isSubmitting) return;
  state.isSubmitting = true;
  renderCurrentQuestion();

  const respuestas = state.preguntas.map((q) => ({
    preguntaId: q.preguntaId,
    indice: state.respuestasMap.get(q.preguntaId),
  }));

  try {
    const result = await apiFetch('/api/encuesta/responder', {
      method: 'POST',
      body: {
        sesionId: state.sesionId,
        respuestas,
      },
    });

    state.isSubmitting = false;
    renderThankYou(rootEl, { nombre: result.nombre || state.nombre, alreadyCompleted: false });
    launchConfetti(48);
  } catch (err) {
    state.isSubmitting = false;
    if (err.status === 409) {
      renderThankYou(rootEl, { nombre: state.nombre, alreadyCompleted: true });
      return;
    }
    renderCurrentQuestion(err.message);
  }
}

async function init() {
  renderLoading(rootEl);

  try {
    const status = await apiFetch('/api/encuesta/estado');

    if (status.modo === 'envivo') {
      startLiveParticipantController(rootEl, {
        onSwitchToLibre: () => {
          window.location.reload();
        },
      });
      return;
    }

    if (status.yaRespondio) {
      renderThankYou(rootEl, { nombre: '', alreadyCompleted: true });
      return;
    }

    if (status.sesionActiva && status.sesionActiva.preguntas?.length > 0) {
      state.sesionId = status.sesionActiva.sesionId;
      state.nombre = status.sesionActiva.nombre;
      state.tipo = status.sesionActiva.tipo;
      state.preguntas = status.sesionActiva.preguntas;
      state.currentIndex = 0;
      state.respuestasMap = new Map();
      renderCurrentQuestion();
      return;
    }

    renderWelcome(rootEl, { onStart: handleStart });
  } catch (err) {
    renderWelcome(rootEl, {
      onStart: handleStart,
      errorMessage: `No pudimos conectar con el servidor: ${err.message}`,
    });
  }
}

init();
