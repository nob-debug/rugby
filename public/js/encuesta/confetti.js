/**
 * Animación liviana de confeti deportivo al completar la encuesta.
 */

const COLORS = ['#0EA5E9', '#84CC16', '#FB923C', '#F59E0B', '#38BDF8', '#22C55E'];

export function launchConfetti(count = 42) {
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  document.body.appendChild(layer);

  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = COLORS[i % COLORS.length];
    piece.style.animationDuration = `${1.9 + Math.random() * 1.8}s`;
    piece.style.animationDelay = `${Math.random() * 0.45}s`;
    piece.style.transform = `scale(${0.7 + Math.random() * 0.6})`;
    layer.appendChild(piece);
  }

  setTimeout(() => {
    layer.remove();
  }, 4200);
}
