/**
 * Banco inicial de 18 preguntas de nutrición deportiva juvenil (rugby y deportes),
 * organizadas en 3 preguntas por cada uno de los 6 atributos.
 * Solo se inserta si la tabla `preguntas` está vacía.
 */
const { getDb } = require('./connection');

const INITIAL_QUESTIONS = [
  // ===================== ENERGÍA (3) =====================
  {
    atributo: 'Energía',
    texto: '¿Cuál es el mejor plato principal 2 a 3 horas antes de un partido de rugby?',
    opcion_a: 'Pasta o arroz con pollo a la plancha y poca salsa',
    opcion_b: 'Milanesa frita con papas fritas y mayonesa',
    opcion_c: 'Solo un café con dos galletitas dulces',
    opcion_d: 'Ir en ayunas para correr más liviano',
    opcion_correcta: 'a',
    peso: 17,
    activa: 1,
  },
  {
    atributo: 'Energía',
    texto: '¿Qué nutriente es el combustible principal para mantener la intensidad en entrenamientos largos?',
    opcion_a: 'Solo suplementos de vitamina C',
    opcion_b: 'Carbohidratos complejos (avena, arroz, pan integral, fideos, frutas)',
    opcion_c: 'Grasas saturadas de snacks empaquetados',
    opcion_d: 'Bebidas energizantes con cafeína',
    opcion_correcta: 'b',
    peso: 17,
    activa: 1,
  },
  {
    atributo: 'Energía',
    texto: 'Si el partido arranca temprano un sábado a la mañana, ¿qué desayuno da mejor energía sostenida?',
    opcion_a: 'Facturas con gaseosa cola',
    opcion_b: 'Nada, mejor comer recién al terminar',
    opcion_c: 'Tostadas con queso o huevo, fruta fresca y agua o leche',
    opcion_d: 'Un alfajor triple y un energizante',
    opcion_correcta: 'c',
    peso: 17,
    activa: 1,
  },

  // ===================== FUERZA (3) =====================
  {
    atributo: 'Fuerza',
    texto: 'Para desarrollar masa muscular de forma saludable en la adolescencia, ¿cómo conviene consumir proteínas?',
    opcion_a: 'Tomar batidos de proteína en polvo en lugar de cenar',
    opcion_b: 'Comer carne únicamente los fines de semana',
    opcion_c: 'Evitar las proteínas para no subir de peso',
    opcion_d: 'Distribuirlas en las comidas del día (huevos, carnes magras, lácteos, legumbres)',
    opcion_correcta: 'd',
    peso: 17,
    activa: 1,
  },
  {
    atributo: 'Fuerza',
    texto: '¿Qué alimento cotidiano aporta excelente proteína y calcio para huesos y músculos fuertes en el scrum?',
    opcion_a: 'Yogur natural o leche combinados con frutos secos o cereales',
    opcion_b: 'Gaseosas saborizadas sin azúcar',
    opcion_c: 'Papas fritas de paquete',
    opcion_d: 'Caramelos masticables antes de entrenar',
    opcion_correcta: 'a',
    peso: 17,
    activa: 1,
  },
  {
    atributo: 'Fuerza',
    texto: '¿Necesita un jugador adolescente tomar suplementos de gimnasio para ganar fuerza?',
    opcion_a: 'Sí, sin suplementos es imposible progresar',
    opcion_b: 'No, con comida real, buen entrenamiento y descanso se cubre todo lo necesario',
    opcion_c: 'Solo si reemplaza el almuerzo por polvo proteico',
    opcion_d: 'Sí, a partir de los 12 años es obligatorio',
    opcion_correcta: 'b',
    peso: 17,
    activa: 1,
  },

  // ===================== VELOCIDAD (3) =====================
  {
    atributo: 'Velocidad',
    texto: 'Faltan 45 minutos para salir a la cancha y tenés un poco de hambre. ¿Qué snack te deja rápido y liviano?',
    opcion_a: 'Una hamburguesa doble con cheddar',
    opcion_b: 'Una porción grande de pizza con muzzarella',
    opcion_c: 'Una banana madura o un puñado de pasas / tostada con miel',
    opcion_d: 'Un paquete de bizcochos con grasa',
    opcion_correcta: 'c',
    peso: 17,
    activa: 1,
  },
  {
    atributo: 'Velocidad',
    texto: '¿Por qué conviene evitar frituras y comidas muy grasosas justo antes de jugar?',
    opcion_a: 'Porque se digieren lento, generan pesadez y restan explosividad en el sprint',
    opcion_b: 'Porque dan demasiada velocidad y cuesta frenar',
    opcion_c: 'Porque hacen que los botines pesen más',
    opcion_d: 'No influye en nada, el cuerpo digiere todo igual en 10 minutos',
    opcion_correcta: 'a',
    peso: 17,
    activa: 1,
  },
  {
    atributo: 'Velocidad',
    texto: '¿Qué opción de merienda antes de un entrenamiento de velocidad es la más recomendable?',
    opcion_a: 'Empanadas fritas con gaseosa',
    opcion_b: 'Helado de crema con dulce de leche',
    opcion_c: 'Salchichas con mayonesa',
    opcion_d: 'Sándwich liviano de pan con queso magro y una fruta',
    opcion_correcta: 'd',
    peso: 17,
    activa: 1,
  },

  // ===================== RESISTENCIA (3) =====================
  {
    atributo: 'Resistencia',
    texto: '¿Cuál es la mejor estrategia de hidratación para rendir los dos tiempos sin calambres ni fatiga?',
    opcion_a: 'Tomar agua recién cuando aparece mucha sed',
    opcion_b: 'Tomar sorbos de agua antes, durante las pausas y después del partido',
    opcion_c: 'Tomar 2 litros de agua de golpe 5 minutos antes de jugar',
    opcion_d: 'Reemplazar el agua por gaseosas azucaradas',
    opcion_correcta: 'b',
    peso: 17,
    activa: 1,
  },
  {
    atributo: 'Resistencia',
    texto: '¿Qué bebida es la base principal para hidratar a un deportista juvenil en entrenamientos habituales?',
    opcion_a: 'Bebida energizante con taurina y cafeína',
    opcion_b: 'Jugo en polvo muy concentrado',
    opcion_c: 'Agua segura y fresca (y bebida deportiva solo en esfuerzos muy largos o con mucho calor)',
    opcion_d: 'Té helado con mucha azúcar',
    opcion_correcta: 'c',
    peso: 17,
    activa: 1,
  },
  {
    atributo: 'Resistencia',
    texto: '¿Qué señal sencilla ayuda a saber si un jugador llega bien hidratado a la cancha?',
    opcion_a: 'Orina de color amarillo claro casi transparente',
    opcion_b: 'Tener la boca seca pero no sentir sed',
    opcion_c: 'Transpirar mucho antes de entrar en calor',
    opcion_d: 'Orina de color amarillo muy oscuro',
    opcion_correcta: 'a',
    peso: 17,
    activa: 1,
  },

  // ===================== RECUPERACIÓN (3) =====================
  {
    atributo: 'Recuperación',
    texto: 'Terminó un partido intenso. ¿Qué conviene comer en los primeros 30 a 60 minutos para recuperar los músculos?',
    opcion_a: 'Solo agua y no comer nada hasta la noche',
    opcion_b: 'Un paquete de galletitas rellenas con gaseosa',
    opcion_c: 'Solo una ensalada de lechuga',
    opcion_d: 'Combinar carbohidratos y proteínas (ej. licuado de leche con banana o sándwich de pollo)',
    opcion_correcta: 'd',
    peso: 16,
    activa: 1,
  },
  {
    atributo: 'Recuperación',
    texto: 'Además de la comida post-partido, ¿qué hábito es clave para reparar músculos y evitar lesiones?',
    opcion_a: 'Dormir entre 8 y 9 horas por noche y reponer líquidos',
    opcion_b: 'Quedarse jugando videojuegos hasta las 3 AM',
    opcion_c: 'Saltear la cena para descansar el estómago',
    opcion_d: 'Tomar bebidas energizantes después de entrenar',
    opcion_correcta: 'a',
    peso: 16,
    activa: 1,
  },
  {
    atributo: 'Recuperación',
    texto: '¿Por qué es importante incluir frutas y verduras de distintos colores en el almuerzo y la cena del deportista?',
    opcion_a: 'Solo para que el plato quede más lindo',
    opcion_b: 'Porque aportan vitaminas, minerales y antioxidantes que reducen la inflamación y ayudan a recuperar',
    opcion_c: 'Porque reemplazan completamente al agua',
    opcion_d: 'En realidad los deportistas juveniles no necesitan verduras',
    opcion_correcta: 'b',
    peso: 16,
    activa: 1,
  },

  // ===================== CONCENTRACIÓN (3) =====================
  {
    atributo: 'Concentración',
    texto: '¿Qué efecto suele tener saltear el desayuno en un adolescente que entrena y estudia?',
    opcion_a: 'Mejora los reflejos y la precisión en los pases',
    opcion_b: 'No produce ningún cambio en el rendimiento',
    opcion_c: 'Baja la atención, aparecen mareos o cansancio y empeora la toma de decisiones',
    opcion_d: 'Aumenta la fuerza muscular inmediatamente',
    opcion_correcta: 'c',
    peso: 16,
    activa: 1,
  },
  {
    atributo: 'Concentración',
    texto: '¿Por qué los especialistas desaconsejan las bebidas energizantes con cafeína en deportistas adolescentes?',
    opcion_a: 'Pueden causar nerviosismo, palpitaciones, mal descanso y deshidratación',
    opcion_b: 'Porque no tienen sabor agradable',
    opcion_c: 'Porque producen sueño inmediato en la cancha',
    opcion_d: 'Porque tienen demasiadas proteínas',
    opcion_correcta: 'a',
    peso: 16,
    activa: 1,
  },
  {
    atributo: 'Concentración',
    texto: '¿Qué combinación aporta grasas saludables y micronutrientes clave para la memoria y el foco en el juego?',
    opcion_a: 'Golosinas y snacks salados',
    opcion_b: 'Frituras recalentadas',
    opcion_c: 'Azúcar refinada y gaseosas',
    opcion_d: 'Nueces, semillas, palta, pescado y frutas variadas',
    opcion_correcta: 'd',
    peso: 16,
    activa: 1,
  },
];

function seedQuestionsIfEmpty() {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS total FROM preguntas').get();

  if (countRow.total > 0) {
    return;
  }

  const insertStmt = db.prepare(`
    INSERT INTO preguntas (
      atributo, texto, opcion_a, opcion_b, opcion_c, opcion_d, opcion_correcta, peso, activa
    ) VALUES (
      @atributo, @texto, @opcion_a, @opcion_b, @opcion_c, @opcion_d, @opcion_correcta, @peso, @activa
    )
  `);

  const insertMany = db.transaction((questions) => {
    for (const q of questions) {
      insertStmt.run(q);
    }
  });

  insertMany(INITIAL_QUESTIONS);
  console.log(`[DB] Banco inicial de ${INITIAL_QUESTIONS.length} preguntas cargado correctamente.`);
}

module.exports = {
  INITIAL_QUESTIONS,
  seedQuestionsIfEmpty,
};
