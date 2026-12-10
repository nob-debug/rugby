/**
 * Utilidad para detectar la dirección IPv4 local (Wi-Fi / LAN) de la computadora.
 * Prioriza interfaces físicas de red local (en0/en1 y rangos 192.168.x.x / 10.x.x.x)
 * sobre interfaces virtuales o VPN.
 */
const os = require('os');

function getLanIpv4() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries) continue;
    for (const iface of entries) {
      if (iface.family !== 'IPv4' || iface.internal) continue;
      let score = 0;
      if (/^en\d+$/i.test(name) || /^wi-?fi/i.test(name) || /^wlan/i.test(name)) score += 10;
      if (iface.address.startsWith('192.168.')) score += 5;
      else if (iface.address.startsWith('10.')) score += 3;
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(iface.address)) score += 2;
      candidates.push({ address: iface.address, score });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].address;
}

module.exports = {
  getLanIpv4,
};
