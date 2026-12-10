/**
 * Utilidad de mezcla aleatoria imparcial (algoritmo Fisher-Yates).
 */
const crypto = require('crypto');

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandomItem(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }
  return items[crypto.randomInt(0, items.length)];
}

module.exports = {
  shuffleArray,
  pickRandomItem,
};
