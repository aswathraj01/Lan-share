const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const os = require('os');
const mdns = require('multicast-dns')();
const { app, ipcMain } = require('electron');
const http = require('http');

let currentPort = 3000;
const hostname = os.hostname();
const peers = new Map();

async function initServer(mainWindow) {
  const expressApp = express();
  expressApp.use(cors());

  // Make a Downloads folder in the user's Downloads directory, or just use app data
  const downloadsPath = path.join(app.getPath('downloads'), 'LanShare');
  if (!fs.existsSync(downloadsPath)) {
    fs.mkdirSync(downloadsPath, { recursive: true });
  }

  // Multer config for receiving files
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, downloadsPath);
    },
    filename: (req, file, cb) => {
      // Prevent overwriting files with the same name
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = path.extname(file.originalname);
      const baseName = path.basename(file.originalname, ext);
      cb(null, `${baseName}-${uniqueSuffix}${ext}`);
    }
  });

  const upload = multer({ storage });

  expressApp.post('/upload', upload.single('file'), (req, res) => {
    if (req.file) {
      mainWindow.webContents.send('incoming-file-complete', {
        filename: req.file.originalname,
        savedPath: req.file.path,
        size: req.file.size
      });
      res.status(200).send({ message: 'File received successfully' });
    } else {
      res.status(400).send({ error: 'No file received' });
    }
  });

  // get-port v7 is ESM; import its callable default from CommonJS.
  const { default: getPort } = await import('get-port');
  currentPort = await getPort({ port: 3000 });
  expressApp.listen(currentPort, '0.0.0.0', () => {
    console.log(`LanShare server listening on port ${currentPort}`);
    startDiscovery(mainWindow, currentPort);
  });

  // Handle IPC for sending files
  ipcMain.handle('send-file', async (event, peerIp, peerPort, filePath, fileName) => {
    return new Promise((resolve, reject) => {
      const stats = fs.statSync(filePath);
      const fileSize = stats.size;

      // We'll do a simple HTTP POST using native Node HTTP to avoid loading entire file in memory
      const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
      const options = {
        hostname: peerIp,
        port: peerPort,
        path: '/upload',
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`
        }
      };

      const req = http.request(options, (res) => {
        let responseData = '';
        res.on('data', (chunk) => {
          responseData += chunk;
        });
        res.on('end', () => {
          if (res.statusCode === 200) {
            mainWindow.webContents.send('transfer-complete', { fileName });
            resolve(true);
          } else {
            mainWindow.webContents.send('transfer-error', { fileName, error: responseData });
            reject(new Error(responseData));
          }
        });
      });

      req.on('error', (e) => {
        mainWindow.webContents.send('transfer-error', { fileName, error: e.message });
        reject(e);
      });

      // Write multipart body
      req.write(`--${boundary}\r\n`);
      req.write(`Content-Disposition: form-data; name="file"; filename="${fileName}"\r\n`);
      req.write('Content-Type: application/octet-stream\r\n\r\n');

      const readStream = fs.createReadStream(filePath);
      let uploadedBytes = 0;

      readStream.on('data', (chunk) => {
        uploadedBytes += chunk.length;
        const progress = Math.round((uploadedBytes / fileSize) * 100);
        mainWindow.webContents.send('transfer-progress', { fileName, progress, uploadedBytes, fileSize });
      });

      readStream.pipe(req, { end: false });
      
      readStream.on('end', () => {
        req.end('\r\n--' + boundary + '--\r\n');
      });
      
      readStream.on('error', (err) => {
         req.destroy(err);
      });
    });
  });
}

function startDiscovery(mainWindow, port) {
  // Announce our presence
  const instanceName = `LanShare-${hostname}-${Math.random().toString(36).substring(7)}`;

  // Respond to queries
  mdns.on('query', (query) => {
    const isServiceQuery = query.questions.some(q => q.name === '_lanshare._tcp.local');
    if (isServiceQuery) {
      mdns.respond({
        answers: [{
          name: '_lanshare._tcp.local',
          type: 'PTR',
          data: `${instanceName}._lanshare._tcp.local`
        }],
        additionals: [
          { name: `${instanceName}._lanshare._tcp.local`, type: 'SRV', data: { port: port, target: hostname + '.local' } },
          { name: `${instanceName}._lanshare._tcp.local`, type: 'TXT', data: [Buffer.from(`hostname=${hostname}`)] }
        ]
      });
    }
  });

  // Listen for responses (other peers)
  mdns.on('response', (response) => {
    const ptrAnswer = response.answers.find(a => a.name === '_lanshare._tcp.local' && a.type === 'PTR');
    if (ptrAnswer) {
      const peerInstance = ptrAnswer.data;
      if (peerInstance.startsWith(`LanShare-${hostname}`)) return; // Ignore ourselves

      // Find the SRV and A/AAAA records for IP and port
      const srvRecord = response.additionals.find(a => a.name === peerInstance && a.type === 'SRV');
      const txtRecord = response.additionals.find(a => a.name === peerInstance && a.type === 'TXT');
      
      // We might need to send another query to get the A record if it wasn't included
      const aRecord = response.additionals.find(a => a.name === srvRecord?.data?.target && a.type === 'A');

      if (srvRecord) {
        let peerHostname = 'Unknown';
        if (txtRecord && txtRecord.data && txtRecord.data.length > 0) {
          const txtString = txtRecord.data[0].toString();
          if (txtString.startsWith('hostname=')) {
            peerHostname = txtString.substring(9);
          }
        }

        let ip = aRecord ? aRecord.data : null;
        
        // If we didn't get an IP in the additionals, we'd normally have to resolve the target hostname.
        // For simplicity in testing locally, we'll just check if it's localhost or try to extract IP.
        // Let's assume we get the IP, or we just use the remote endpoint from the packet if possible.
        
        // Actually, mdns doesn't give us the remote IP directly in the parsed response object unless we check the raw packet source.
        // We will query for the A record specifically if we don't have it.
        if (!ip) {
          mdns.query({ questions: [{ name: srvRecord.data.target, type: 'A' }] });
          return; // Wait for the A record response
        }

        const peerId = peerInstance;
        const peerData = { id: peerId, hostname: peerHostname, ip: ip, port: srvRecord.data.port };
        
        if (!peers.has(peerId) || peers.get(peerId).ip !== ip) {
          peers.set(peerId, peerData);
          mainWindow.webContents.send('peer-discovered', peerData);
          
          // Simple ping-like mechanic to keep peers alive could be added here
        }
      }
    }
    
    // Check if it's an A record response for a peer we are trying to resolve
    const aRecords = response.answers.filter(a => a.type === 'A');
    for (const aRecord of aRecords) {
        // Find if this A record belongs to a peer we know the SRV for but lack the IP
        // ... (simplified for now, we'll broadcast A records in our responses)
    }
  });

  // Periodically query for peers
  setInterval(() => {
    mdns.query({ questions: [{ name: '_lanshare._tcp.local', type: 'PTR' }] });
  }, 5000);
  
  // Initial query
  mdns.query({ questions: [{ name: '_lanshare._tcp.local', type: 'PTR' }] });

  // Add our own A record to responses so peers don't have to resolve it separately
  const getLocalIp = () => {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          return iface.address;
        }
      }
    }
    return '127.0.0.1';
  };

  const localIp = getLocalIp();

  // Override respond to always include our A record
  const originalRespond = mdns.respond.bind(mdns);
  mdns.respond = (packet) => {
    if (!packet.additionals) packet.additionals = [];
    packet.additionals.push({ name: hostname + '.local', type: 'A', data: localIp });
    originalRespond(packet);
  };
}

module.exports = { initServer };
