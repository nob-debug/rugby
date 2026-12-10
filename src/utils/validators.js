/**
 * Validadores y sanitizadores de entrada del lado del servidor.
 */
const { ATTRIBUTE_KEYS } = require('../config/attributes');

const VALID_OPTION_KEYS = ['a', 'b', 'c', 'd'];
const VALID_ROLES = ['padre', 'jugador'];

function sanitizeText(value, maxLength = 300) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function validateParticipantInput({ nombre, tipo }) {
  const cleanName = sanitizeText(nombre, 60);
  const cleanRole = typeof tipo === 'string' ? tipo.trim().toLowerCase() : '';

  if (cleanName.length < 2) {
    return { ok: false, error: 'Ingresá un nombre o apodo de al menos 2 caracteres.' };
  }

  if (!VALID_ROLES.includes(cleanRole)) {
    return { ok: false, error: 'Seleccioná si sos Padre/Madre o Jugador/a.' };
  }

  return {
    ok: true,
    data: {
      nombre: cleanName,
      tipo: cleanRole,
    },
  };
}

function validateQuestionPayload(body) {
  const atributo = typeof body.atributo === 'string' ? body.atributo.trim() : '';
  const texto = sanitizeText(body.texto, 350);
  const opcion_a = sanitizeText(body.opcion_a, 220);
  const opcion_b = sanitizeText(body.opcion_b, 220);
  const opcion_c = sanitizeText(body.opcion_c, 220);
  const opcion_d = sanitizeText(body.opcion_d, 220);
  const opcion_correcta =
    typeof body.opcion_correcta === 'string' ? body.opcion_correcta.trim().toLowerCase() : '';
  const peso = Number(body.peso);
  const activa = body.activa === false || body.activa === 0 || body.activa === '0' ? 0 : 1;

  if (!ATTRIBUTE_KEYS.includes(atributo)) {
    return { ok: false, error: 'Atributo inválido.' };
  }
  if (texto.length < 5) {
    return { ok: false, error: 'El texto de la pregunta debe tener al menos 5 caracteres.' };
  }
  if (!opcion_a || !opcion_b || !opcion_c || !opcion_d) {
    return { ok: false, error: 'Las 4 opciones son obligatorias.' };
  }
  if (!VALID_OPTION_KEYS.includes(opcion_correcta)) {
    return { ok: false, error: 'La opción correcta debe ser a, b, c o d.' };
  }
  if (!Number.isFinite(peso) || peso < 0 || peso > 100) {
    return { ok: false, error: 'El porcentaje de peso debe ser un número entre 0 y 100.' };
  }

  return {
    ok: true,
    data: {
      atributo,
      texto,
      opcion_a,
      opcion_b,
      opcion_c,
      opcion_d,
      opcion_correcta,
      peso: Math.round(peso * 100) / 100,
      activa,
    },
  };
}

module.exports = {
  VALID_OPTION_KEYS,
  VALID_ROLES,
  sanitizeText,
  validateParticipantInput,
  validateQuestionPayload,
};
