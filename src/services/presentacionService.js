/**
 * Lógica de negocio del panel /presentacion (100% anónimo y agregado).
 * Calcula las barras del personaje ponderadas por los pesos definidos por el admin,
 * el nivel global del grupo (élite, medio, bajo) y los consejos nutricionales dinámicos.
 */
const { ATTRIBUTES } = require('../config/attributes');
const env = require('../config/env');
const { getLanIpv4 } = require('../utils/network');
const preguntasRepo = require('../repositories/preguntasRepo');
const respuestasRepo = require('../repositories/respuestasRepo');

function getAttributeState(porcentaje, totalRespuestas) {
  if (totalRespuestas === 0) return 'sin_datos';
  if (porcentaje >= 75) return 'alto';
  if (porcentaje >= 45) return 'medio';
  return 'bajo';
}

function buildEducationalMessage(nivel, totalParticipantes, weakAttributes) {
  if (totalParticipantes === 0) {
    return {
      tituloNivel: '¡EL EQUIPO ESTÁ SALIENDO A LA CANCHA!',
      subtituloNivel: 'Esperando las primeras respuestas para activar al personaje',
      mensajeEducativo:
        'Escaneá o ingresá a /encuesta desde tu teléfono para descubrir juntos cómo la alimentación potencia cada jugada.',
    };
  }

  if (nivel === 'elite') {
    return {
      tituloNivel: 'NIVEL ÉLITE — ¡LISTOS PARA EL CAMPEONATO!',
      subtituloNivel: 'Mesa de alto rendimiento y energía al máximo',
      mensajeEducativo:
        weakAttributes.length > 0
          ? '¡Gran conocimiento grupal! Tienen bases súper sólidas en nutrición deportiva. Ajustando un par de detalles van a jugar a nivel profesional.'
          : '¡Impresionante! El equipo domina los pilares de la nutrición deportiva juvenil: combustible, fuerza, hidratación y descanso de campeones.',
    };
  }

  if (nivel === 'medio') {
    return {
      tituloNivel: 'EN DESARROLLO — ¡SUMANDO POTENCIA!',
      subtituloNivel: 'Buen potencial con margen para subir de nivel en la cocina',
      mensajeEducativo:
        '¡Van muy bien encaminados! Ya aciertan varios hábitos clave y con pequeños ajustes diarios en la comida y la hidratación el rendimiento va a despegar.',
    };
  }

  return {
    tituloNivel: 'A RECARGAR ENERGÍA — ¡TIEMPO DE ENTRENAR LA MESA!',
    subtituloNivel: 'El personaje siente el cansancio por falta de combustible adecuado',
    mensajeEducativo:
      '¡Excelente punto de partida para aprender juntos! Mejorar el desayuno, la hidratación y la comida post-entrenamiento transforma la energía en pocos días.',
  };
}

function getPresentationSummary() {
  const { participantStats, attributeStats, questionStats } =
    respuestasRepo.getPresentationAggregates();
  const weightRows = preguntasRepo.getAttributeWeights();

  const statsByAttr = new Map(attributeStats.map((r) => [r.atributo, r]));
  const weightByAttr = new Map(weightRows.map((r) => [r.atributo, r]));

  const totalParticipantes = Number(participantStats?.total_participantes || 0);
  const totalPadres = Number(participantStats?.total_padres || 0);
  const totalJugadores = Number(participantStats?.total_jugadores || 0);

  // Calcular pesos brutos por atributo
  const rawAttributes = ATTRIBUTES.map((attr) => {
    const stat = statsByAttr.get(attr.key);
    const weightInfo = weightByAttr.get(attr.key);

    const totalRespuestas = Number(stat?.total_respuestas || 0);
    const aciertos = Number(stat?.aciertos || 0);
    const porcentaje =
      totalRespuestas > 0 ? Math.round((aciertos / totalRespuestas) * 100) : 0;
    const peso = Number(weightInfo?.peso_promedio ?? attr.defaultWeight);

    return {
      key: attr.key,
      slug: attr.slug,
      label: attr.label,
      color: attr.color,
      colorLight: attr.colorLight,
      shortDesc: attr.shortDesc,
      lowTip: attr.lowTip,
      lowVisualHint: attr.lowVisualHint,
      totalRespuestas,
      aciertos,
      porcentaje,
      peso: Math.round(peso * 100) / 100,
      estado: getAttributeState(porcentaje, totalRespuestas),
    };
  });

  const sumWeightsAll = rawAttributes.reduce((acc, a) => acc + Math.max(a.peso, 0), 0) || 100;

  // Ponderación global considerando los atributos con respuestas (y sus pesos configurados en admin)
  const answeredAttributes = rawAttributes.filter((a) => a.totalRespuestas > 0);
  const sumWeightsAnswered =
    answeredAttributes.reduce((acc, a) => acc + Math.max(a.peso, 0), 0) || 1;

  const puntajePonderado =
    totalParticipantes > 0 && answeredAttributes.length > 0
      ? Math.round(
          answeredAttributes.reduce(
            (acc, a) => acc + a.porcentaje * (Math.max(a.peso, 0) / sumWeightsAnswered),
            0
          )
        )
      : 0;

  const atributos = rawAttributes.map((a) => {
    const pesoNormalizado = Math.round((Math.max(a.peso, 0) / sumWeightsAll) * 1000) / 10;
    const aportePonderado =
      totalParticipantes > 0
        ? Math.round(a.porcentaje * (Math.max(a.peso, 0) / sumWeightsAll) * 10) / 10
        : 0;
    return {
      ...a,
      pesoNormalizado,
      aportePonderado,
    };
  });

  let nivel = 'esperando';
  if (totalParticipantes > 0) {
    if (puntajePonderado >= 75) nivel = 'elite';
    else if (puntajePonderado >= 45) nivel = 'medio';
    else nivel = 'bajo';
  }

  // Consejos nutricionales breves por cada atributo flojo (< 70%)
  const weakAttributes = atributos
    .filter((a) => a.totalRespuestas > 0 && a.porcentaje < 70)
    .sort((a, b) => a.porcentaje - b.porcentaje);

  const consejosPrioritarios = weakAttributes.map((a) => ({
    atributo: a.key,
    slug: a.slug,
    color: a.color,
    porcentaje: a.porcentaje,
    consejo: a.lowTip,
  }));

  const messaging = buildEducationalMessage(nivel, totalParticipantes, weakAttributes);

  // Gráficas agregadas por pregunta (anónimas)
  const preguntas = questionStats.map((q) => {
    const total = Number(q.total_respuestas || 0);
    const aciertos = Number(q.aciertos || 0);
    return {
      id: q.id,
      atributo: q.atributo,
      texto: q.texto,
      peso: q.peso,
      totalRespuestas: total,
      aciertos,
      porcentaje: total > 0 ? Math.round((aciertos / total) * 100) : 0,
    };
  });

  // Ranking de atributos de mayor a menor acierto
  const ranking = [...atributos].sort((a, b) => {
    if (b.porcentaje !== a.porcentaje) return b.porcentaje - a.porcentaje;
    return b.peso - a.peso;
  });

  const lanIp = getLanIpv4();

  return {
    actualizadoEn: new Date().toISOString(),
    lanBaseUrl: lanIp ? `http://${lanIp}:${env.PORT}` : null,
    participantes: {
      total: totalParticipantes,
      padres: totalPadres,
      jugadores: totalJugadores,
      ultimaRespuesta: participantStats?.ultima_respuesta || null,
    },
    global: {
      puntajePonderado,
      nivel,
      ...messaging,
      consejosPrioritarios,
    },
    atributos,
    ranking,
    preguntas,
  };
}

module.exports = {
  getPresentationSummary,
};
