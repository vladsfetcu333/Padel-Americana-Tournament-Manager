const express = require('express');
const os = require('os');
const router = express.Router();

// GET /api/network/info - Return LAN IP addresses so QR codes link to a reachable host
router.get('/info', (req, res) => {
  const nets = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      // Only IPv4, non-internal
      if (net.family === 'IPv4' && !net.internal) {
        addresses.push({ name, address: net.address });
      }
    }
  }
  // Pick the first 192.168.x.x, 10.x.x.x, or 172.16-31.x.x (private LAN ranges)
  const lan = addresses.find(a =>
    a.address.startsWith('192.168.') ||
    a.address.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(a.address)
  ) || addresses[0];

  const port = process.env.PORT || 3001;
  res.json({
    lanIp: lan?.address || null,
    lanUrl: lan ? `http://${lan.address}:${port}` : null,
    allAddresses: addresses
  });
});

module.exports = router;
