/**
 * Íconos SVG livianos y temáticos de rugby y atributos deportivos.
 */

export function rugbyBallSvg(size = 28, className = '') {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" class="${className}" aria-hidden="true">
      <ellipse cx="32" cy="32" rx="26" ry="17" transform="rotate(-24 32 32)" fill="#FB923C" stroke="#C2410C" stroke-width="3"/>
      <path d="M16 40C24 27 40 21 49 23" stroke="#FFF7ED" stroke-width="2.5" stroke-linecap="round" opacity="0.65"/>
      <path d="M23 36L41 28" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
      <path d="M26 31.5L28.5 36.5M31 29.2L33.5 34.2M36 27L38.5 32" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M12 41C16 43 20 43 24 41" stroke="#EA580C" stroke-width="2.2" stroke-linecap="round" opacity="0.5"/>
    </svg>
  `;
}

export function medalSvg(size = 32, color = '#F59E0B', className = '') {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" class="${className}" aria-hidden="true">
      <path d="M22 6L30 28H20L12 6H22Z" fill="#0EA5E9"/>
      <path d="M42 6L34 28H44L52 6H42Z" fill="#84CC16"/>
      <circle cx="32" cy="40" r="17" fill="${color}" stroke="#B45309" stroke-width="3"/>
      <circle cx="32" cy="40" r="12" fill="#FEF3C7" opacity="0.45"/>
      <path d="M32 30L34.9 36L41.5 36.9L36.7 41.5L37.9 48L32 44.8L26.1 48L27.3 41.5L22.5 36.9L29.1 36L32 30Z" fill="#FFFFFF"/>
    </svg>
  `;
}

export function goalPostsSvg(size = 32, className = '') {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" class="${className}" aria-hidden="true">
      <path d="M18 10V54M46 10V54M18 34H46" stroke="#0284C7" stroke-width="5" stroke-linecap="round"/>
      <rect x="8" y="52" width="48" height="6" rx="3" fill="#84CC16"/>
    </svg>
  `;
}

export function attributeIconSvg(attributeKey, size = 22) {
  const icons = {
    Energía: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" fill="#FB923C" stroke="#C2410C" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
    Fuerza: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12" stroke="#0EA5E9" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    Velocidad: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 16l6-6 4 4 6-8" stroke="#65A30D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 10h5M2 14h4" stroke="#84CC16" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    Resistencia: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.7C12 2.7 5.5 10 5.5 14.5a6.5 6.5 0 1 0 13 0C18.5 10 12 2.7 12 2.7Z" fill="#38BDF8" stroke="#0284C7" stroke-width="1.8"/></svg>`,
    Recuperación: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s-7-4.6-9-9.2C1.6 8.3 4.2 5 7.5 5c2 0 3.5 1.1 4.5 2.6C13 6.1 14.5 5 16.5 5c3.3 0 5.9 3.3 4.5 6.8C19 16.4 12 21 12 21Z" fill="#4ADE80" stroke="#15803D" stroke-width="1.6"/></svg>`,
    Concentración: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="#F59E0B" stroke-width="2.2"/><circle cx="12" cy="12" r="4" fill="#FBBF24"/><path d="M12 1.8V4.5M12 19.5V22.2M1.8 12H4.5M19.5 12H22.2" stroke="#D97706" stroke-width="2" stroke-linecap="round"/></svg>`,
  };
  return icons[attributeKey] || rugbyBallSvg(size);
}
