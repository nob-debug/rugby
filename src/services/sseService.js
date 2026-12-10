/**
 * Gestor de Server-Sent Events (SSE) con canales separados:
 * - 'presentacion': clientes de /presentacion
 * - 'envivo': clientes de /envivo (TV), teléfonos conectados en /encuesta y consola /admin
 */

const channels = {
  presentacion: new Set(),
  envivo: new Set(),
};

function addClient(res, channel = 'presentacion') {
  const bucket = channels[channel] || channels.presentacion;
  bucket.add(res);
  res.on('close', () => {
    bucket.delete(res);
  });
}

function broadcast(channel, eventName, payload) {
  const bucket = channels[channel];
  if (!bucket || bucket.size === 0) return;

  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of bucket) {
    try {
      res.write(data);
    } catch {
      bucket.delete(res);
    }
  }
}

function broadcastUpdate(payload) {
  broadcast('presentacion', 'update', payload);
}

function broadcastLiveUpdate(payload) {
  broadcast('envivo', 'live-update', payload);
}

function getClientCount(channel = 'presentacion') {
  return (channels[channel] || channels.presentacion).size;
}

module.exports = {
  addClient,
  broadcastUpdate,
  broadcastLiveUpdate,
  getClientCount,
};
