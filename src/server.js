/**
 * Punto de entrada del servidor HTTP.
 * Escucha en 0.0.0.0 para aceptar conexiones desde cualquier PC o teléfono en la misma red Wi-Fi.
 */
const env = require('./config/env');
const { initDb, closeDb } = require('./db/connection');
const { initSchema } = require('./db/schema');
const { seedQuestionsIfEmpty } = require('./db/seed');
const { createApp } = require('./app');
const { getLanIpv4 } = require('./utils/network');

async function bootstrap() {
  await initDb();
  initSchema();
  seedQuestionsIfEmpty();

  const app = createApp();
  const onListening = () => {
    const lanIp = getLanIpv4();
    console.log('======================================================');
    console.log('  Encuesta de Nutrición Deportiva Juvenil (Rugby)     ');
    console.log('======================================================');
    console.log(`  Escuchando en PORT: ${env.PORT}`);
    if (typeof env.PORT === 'number') {
      console.log(`  Local:              http://localhost:${env.PORT}`);
      if (lanIp) {
        console.log(`  Red Wi-Fi (LAN):    http://${lanIp}:${env.PORT}`);
        console.log(`  -> Encuesta (QR):   http://${lanIp}:${env.PORT}/encuesta`);
        console.log(`  -> Admin:           http://${lanIp}:${env.PORT}/admin`);
        console.log(`  -> Presentación:    http://${lanIp}:${env.PORT}/presentacion`);
        console.log(`  -> Modo En Vivo:    http://${lanIp}:${env.PORT}/envivo`);
        console.log(`  -> Control Julio:   http://${lanIp}:${env.PORT}/julio`);
      }
    }
    console.log('======================================================');
  };

  // En producción (Hostinger/Passenger/LiteSpeed) sin HOST explícito o con socket, usar app.listen(PORT)
  const useSingleArgListen =
    typeof env.PORT === 'string' || (env.IS_PROD && !env.HAS_EXPLICIT_HOST);

  const server = useSingleArgListen
    ? app.listen(env.PORT, onListening)
    : app.listen(env.PORT, env.HOST, onListening);

  const gracefulShutdown = (signal) => {
    console.log(`\n[SERVER] Recibida señal ${signal}, cerrando servidor...`);
    server.close(() => {
      closeDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[FATAL] No se pudo iniciar el servidor:', err);
  process.exit(1);
});
