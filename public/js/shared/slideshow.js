/**
 * Componente reutilizable de título dinámico tipo slideshow
 * con frases de llamado a la acción para /encuesta y /presentacion.
 */

export const DEFAULT_CTA_PHRASES = [
  '¿Sabés alimentar a un campeón?',
  'Tu hijo juega como come',
  'Descubrí si tu mesa es de alto rendimiento',
  'El partido se empieza a ganar en la cocina',
  'Más energía en la cancha, mejor futuro en el deporte',
];

export function mountCtaSlideshow(element, phrases = DEFAULT_CTA_PHRASES, intervalMs = 3600) {
  if (!element || !Array.isArray(phrases) || phrases.length === 0) return () => {};

  let index = 0;
  element.classList.add('cta-slideshow-phrase');
  element.textContent = phrases[0];

  const timer = setInterval(() => {
    element.classList.add('is-exiting');
    setTimeout(() => {
      index = (index + 1) % phrases.length;
      element.textContent = phrases[index];
      element.classList.remove('is-exiting');
      element.classList.add('is-entering');
      // Forzar reflow para transición limpia
      void element.offsetWidth;
      element.classList.remove('is-entering');
    }, 360);
  }, intervalMs);

  return () => clearInterval(timer);
}
