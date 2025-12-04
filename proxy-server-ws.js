// Real-time WebSocket proxy server for ESP32 data
// Run with: node proxy-server-ws.js
// Install dependencies: npm install ws

const http = require('http');
const WebSocket = require('ws');

const ESP32_HOST = '192.168.4.1';
const ESP32_PORT = 80;
const PROXY_PORT = 3000;
const POLL_INTERVAL = 500; // Poll ESP32 every 500ms for real-time updates

// Create HTTP server for WebSocket upgrade
const server = http.createServer((req, res) => {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // HTTP fallback endpoint
  if (req.url === '/esp-data' || req.url === '/') {
    res.setHeader('Content-Type', 'application/json');
    fetchEspData((data) => {
      res.writeHead(200);
      res.end(JSON.stringify(data));
    }, (err) => {
      res.writeHead(200);
      res.end(JSON.stringify({ 
        error: true, 
        message: err.message,
        gForce: 0,
        temperature: 0,
        humidity: 0,
        status: 'disconnected'
      }));
    });
  } else {
    res.writeHead(404);
    res.end(JSON.stringify({ error: 'Not found' }));
  }
});

// WebSocket server for real-time updates
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
  console.log('✅ Client connected via WebSocket');
  
  // Send initial data immediately
  fetchAndSendData(ws);
  
  // Poll ESP32 and push updates every 500ms
  const interval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      fetchAndSendData(ws);
    } else {
      clearInterval(interval);
    }
  }, POLL_INTERVAL);
  
  ws.on('close', () => {
    console.log('❌ Client disconnected');
    clearInterval(interval);
  });
  
  ws.on('error', (err) => {
    console.error('WebSocket error:', err.message);
    clearInterval(interval);
  });
});

function fetchEspData(onSuccess, onError) {
  const options = {
    hostname: ESP32_HOST,
    port: ESP32_PORT,
    path: '/data',
    method: 'GET',
    timeout: 2000
  };

  const espReq = http.request(options, (espRes) => {
    let data = '';
    espRes.on('data', chunk => data += chunk);
    espRes.on('end', () => {
      try {
        let normalized;
        const contentType = espRes.headers['content-type'] || '';
        
        if (contentType.includes('application/json')) {
          const json = JSON.parse(data);
          normalized = {
            gForce: json.g ?? json.gForce ?? 0,
            temperature: json.temp ?? json.temperature ?? 0,
            humidity: json.hum ?? json.humidity ?? 0,
            status: json.status ?? json.s ?? 'unknown',
            timestamp: Date.now()
          };
        } else {
          const parsed = parseEspHtml(data);
          if (parsed) {
            normalized = { ...parsed, timestamp: Date.now() };
          } else {
            throw new Error('Failed to parse ESP32 response');
          }
        }
        
        onSuccess(normalized);
      } catch (err) {
        onError(err);
      }
    });
  });

  espReq.on('error', (err) => {
    onError(err);
  });

  espReq.on('timeout', () => {
    espReq.destroy();
    onError(new Error('ESP32 request timeout'));
  });

  espReq.end();
}

function fetchAndSendData(ws) {
  fetchEspData(
    (data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
      }
    },
    (err) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ 
          error: true, 
          message: `ESP32 connection failed: ${err.message}`,
          gForce: 0,
          temperature: 0,
          humidity: 0,
          status: 'disconnected'
        }));
      }
    }
  );
}

function parseEspHtml(html) {
  const gMatch = html.match(/G-Force:\s*<span[^>]*>([\d.]+)<\/span>|G-Force:\s*([\d.]+)\s*g/i);
  const tMatch = html.match(/Temperature:\s*<span[^>]*>([\d.]+)<\/span>|Temperature:\s*([\d.]+)\s*°?C/i);
  const hMatch = html.match(/Humidity:\s*<span[^>]*>([\d.]+)<\/span>|Humidity:\s*([\d.]+)\s*%/i);
  const sMatch = html.match(/Status:\s*<span[^>]*>(\w+)<\/span>|Status:\s*(\w+)/i);

  return {
    gForce: gMatch ? parseFloat(gMatch[1] || gMatch[2]) : 0,
    temperature: tMatch ? parseFloat(tMatch[1] || tMatch[2]) : 0,
    humidity: hMatch ? parseFloat(hMatch[1] || hMatch[2]) : 0,
    status: sMatch ? (sMatch[1] || sMatch[2]).toLowerCase() : 'unknown'
  };
}

server.listen(PROXY_PORT, () => {
  console.log(`\n🚀 Real-time WebSocket proxy running on http://localhost:${PROXY_PORT}`);
  console.log(`📡 Forwarding requests to ESP32 at ${ESP32_HOST}`);
  console.log(`\n💡 Usage:`);
  console.log(`   WebSocket URL: ws://localhost:${PROXY_PORT}`);
  console.log(`   HTTP Fallback: http://localhost:${PROXY_PORT}/esp-data`);
  console.log(`   Update interval: ${POLL_INTERVAL}ms (real-time)\n`);
});
