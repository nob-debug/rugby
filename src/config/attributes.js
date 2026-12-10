/**
 * Definición de los 6 atributos del personaje juvenil deportivo.
 * Cada atributo tiene metadatos visuales, consejos nutricionales breves y etiquetas de estado.
 */

const ATTRIBUTES = [
  {
    key: 'Energía',
    slug: 'energia',
    label: 'Energía',
    color: '#FB923C', // Naranja suave deportivo
    colorLight: '#FFEDD5',
    defaultWeight: 17,
    shortDesc: 'Combustible previo al entrenamiento y partido',
    lowTip:
      'Energía: priorizá carbohidratos de calidad (avena, pan integral, fruta, arroz o pasta) 2 a 3 horas antes de entrenar.',
    lowVisualHint: 'Sin combustible suficiente para el arranque',
  },
  {
    key: 'Fuerza',
    slug: 'fuerza',
    label: 'Fuerza',
    color: '#0EA5E9', // Celeste intenso
    colorLight: '#E0F2FE',
    defaultWeight: 17,
    shortDesc: 'Proteínas y desarrollo muscular en crecimiento',
    lowTip:
      'Fuerza: distribuí proteínas en todas las comidas (huevos, lácteos, pollo, carne magra, pescado o legumbres).',
    lowVisualHint: 'Falta aporte proteico para el scrum y el tackle',
  },
  {
    key: 'Velocidad',
    slug: 'velocidad',
    label: 'Velocidad',
    color: '#84CC16', // Verde lima
    colorLight: '#ECFCCB',
    defaultWeight: 17,
    shortDesc: 'Comidas livianas pre-partido y explosividad',
    lowTip:
      'Velocidad: evitá frituras y grasas pesadas antes de jugar; elegí snacks rápidos como banana o tostadas con miel.',
    lowVisualHint: 'Digestión pesada que frena el sprint',
  },
  {
    key: 'Resistencia',
    slug: 'resistencia',
    label: 'Resistencia',
    color: '#06B6D4', // Turquesa / hidratación
    colorLight: '#CFFAFE',
    defaultWeight: 17,
    shortDesc: 'Hidratación constante y sostén durante los 80 minutos',
    lowTip:
      'Resistencia e Hidratación: tomá agua antes, durante y después del partido; no esperes a tener sed para hidratarte.',
    lowVisualHint: 'Deshidratación y fatiga en el segundo tiempo',
  },
  {
    key: 'Recuperación',
    slug: 'recuperacion',
    label: 'Recuperación',
    color: '#22C55E', // Verde campo
    colorLight: '#DCFCE7',
    defaultWeight: 16,
    shortDesc: 'Post-partido, reposición y descanso',
    lowTip:
      'Recuperación: dentro de los 45 minutos posteriores combiná carbohidratos + proteína (ej. licuado de leche y fruta o yogur con cereales) y dormí 8-9 horas.',
    lowVisualHint: 'Recuperación muscular lenta tras el esfuerzo',
  },
  {
    key: 'Concentración',
    slug: 'concentracion',
    label: 'Concentración',
    color: '#F59E0B', // Ámbar medalla
    colorLight: '#FEF3C7',
    defaultWeight: 16,
    shortDesc: 'Desayuno completo, hierro, omega-3 y toma de decisiones',
    lowTip:
      'Concentración: nunca saltees el desayuno y sumá frutos secos, semillas, frutas y verduras para mantener la mente rápida en la cancha.',
    lowVisualHint: 'Mente dispersa por falta de desayuno o micronutrientes',
  },
];

const ATTRIBUTE_KEYS = ATTRIBUTES.map((a) => a.key);

const ATTRIBUTE_MAP = ATTRIBUTES.reduce((acc, attr) => {
  acc[attr.key] = attr;
  return acc;
}, {});

module.exports = {
  ATTRIBUTES,
  ATTRIBUTE_KEYS,
  ATTRIBUTE_MAP,
};
