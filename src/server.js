/**
 * Punto de entrada del servidor HTTP.
 * Escucha en 0.0.0.0 para aceptar conexiones desde cualquier PC o teléfono en la misma red Wi-Fi.
 */
const env = require('./config/env');
const { initSchema } = require('./db/schema');
const { seedQuestionsIfEmpty } = require('./db/seed');
const { closeDb } = require('./db/connection');
const { createApp } = require('./app');
const { getLanIpv4 } = require('./utils/network');

function bootstrap() {
  initSchema();
  seedQuestionsIfEmpty();

  const app = createApp();
  const server = app.listen(env.PORT, env.HOST, () => {
    const lanIp = getLanIpv4();
    console.log('======================================================');
    console.log('  Encuesta de Nutrición Deportiva Juvenil (Rugby)     ');
    console.log('======================================================');
    console.log(`  Local:              http://localhost:${env.PORT}`);
    if (lanIp) {
      console.log(`  Red Wi-Fi (LAN):    http://${lanIp}:${env.PORT}`);
      console.log(`  -> Encuesta (QR):   http://${lanIp}:${env.PORT}/encuesta`);
      console.log(`  -> Admin:           http://${lanIp}:${env.PORT}/admin`);
      console.log(`  -> Presentación:    http://${lanIp}:${env.PORT}/presentacion`);
      console.log(`  -> Modo En Vivo:    http://${lanIp}:${env.PORT}/envivo`);
      console.log(`  -> Control Julio:   http://${lanIp}:${env.PORT}/julio`);
    } else {
      console.log(`  Encuesta (móvil):   http://localhost:${env.PORT}/encuesta`);
      console.log(`  Admin:              http://localhost:${env.PORT}/admin`);
      console.log(`  Presentación (TV):  http://localhost:${env.PORT}/presentacion`);
      console.log(`  Modo En Vivo (TV):  http://localhost:${env.PORT}/envivo`);
      console.log(`  Control Julio:      http://localhost:${env.PORT}/julio`);
    }
    console.log('======================================================');
  });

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

bootstrap();
