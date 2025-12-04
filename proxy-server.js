// Simple proxy server to fetch ESP32 data and bypass CORS
// Run with: node proxy-server.js

const http = require('http');
const https = require('https');

const ESP32_HOST = '192.168.4.1';
const PROXY_PORT = 3000;

const server = http.createServer((req, res) => {
  // Enable CORS for browser
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  console.log(`📥 ${req.method} ${req.url}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.url === '/esp-data' || req.url === '/') {
    console.log(`🔄 Fetching from ESP32 at ${ESP32_HOST}/data...`);
    // Fetch from ESP32 /data endpoint
    const options = {
      hostname: ESP32_HOST,
      port: 80,
      path: '/data',
      method: 'GET',
      timeout: 8000,
      headers: {
        'User-Agent': 'StructuralSentinel/1.0',
        'Accept': 'application/json'
      }
    };

    let requestHandled = false; // Prevent duplicate responses

    const espReq = http.request(options, (espRes) => {
      let data = '';
      
      espRes.on('data', (chunk) => {
        data += chunk;
      });

      espRes.on('end', () => {
        if (requestHandled) return; // Already handled by error/timeout
        requestHandled = true;

        try {
          // Parse JSON from ESP32
          const json = JSON.parse(data);
          console.log('✅ Received from ESP32:', json);
          
          // Normalize field names for dashboard
          const normalized = {
            gForce: json.g || json.gForce || 0,
            temperature: json.temp || json.temperature || 0,
            humidity: json.hum || json.humidity || 0,
            status: json.status || 'unknown',
            timestamp: new Date().toISOString()
          };
          
          if (!res.headersSent) {
            res.writeHead(200);
            res.end(JSON.stringify(normalized));
          }
        } catch (e) {
          // Parse from HTML format as fallback
          console.log('⚠️ JSON parse failed, trying HTML:', e.message);
          const parsed = parseEspHtml(data);
          console.log('✅ Parsed HTML from ESP32:', parsed);
          if (!res.headersSent) {
            res.writeHead(200);
            res.end(JSON.stringify(parsed));
          }
        }
      });
    });

    espReq.on('error', (err) => {
      if (requestHandled) return; // Already handled
      requestHandled = true;

      console.error('❌ ESP32 connection error:', err.message);
      console.log('💡 Make sure you are connected to ESP32 WiFi network');
      
      if (!res.headersSent) {
        res.writeHead(200);
        res.end(JSON.stringify({ 
          error: 'ESP32 not reachable',
          message: err.message,
          gForce: 0,
          temperature: 0,
          humidity: 0,
          status: 'disconnected'
        }));
      }
    });

    espReq.on('timeout', () => {
      if (requestHandled) return; // Already handled
      requestHandled = true;

      espReq.destroy();
      console.error('⏱️ ESP32 request timeout');
      
      if (!res.headersSent) {
        res.writeHead(200);
        res.end(JSON.stringify({ 
          error: 'ESP32 timeout',
          message: 'Request took too long',
          gForce: 0,
          temperature: 0,
          humidity: 0,
          status: 'disconnected'
        }));
      }
    });

    espReq.end();
  } else {
    res.writeHead(404);
    res.end(JSON.stringify({ error: 'Not found' }));
  }
});

function parseEspHtml(html) {
  // Extract sensor data from HTML text
  const gMatch = html.match(/G-Force:\s*<span[^>]*>([\d.]+)<\/span>|G-Force:\s*([\d.]+)\s*g/i);
  const tMatch = html.match(/Temperature:\s*<span[^>]*>([\d.]+)<\/span>|Temperature:\s*([\d.]+)\s*°?C/i);
  const hMatch = html.match(/Humidity:\s*<span[^>]*>([\d.]+)<\/span>|Humidity:\s*([\d.]+)\s*%/i);
  const sMatch = html.match(/Status:\s*<span[^>]*>(\w+)<\/span>|Status:\s*(\w+)/i);

  return {
    gForce: gMatch ? parseFloat(gMatch[1] || gMatch[2]) : 0,
    temperature: tMatch ? parseFloat(tMatch[1] || tMatch[2]) : 0,
    humidity: hMatch ? parseFloat(hMatch[1] || hMatch[2]) : 0,
    status: sMatch ? (sMatch[1] || sMatch[2]).toLowerCase() : 'unknown',
    timestamp: new Date().toISOString()
  };
}

server.listen(PROXY_PORT, () => {
  console.log(`✅ Proxy server running on http://localhost:${PROXY_PORT}`);
  console.log(`📡 Fetching data from ESP32 at ${ESP32_HOST}`);
  console.log(`🌐 Dashboard should connect to: http://localhost:${PROXY_PORT}/esp-data`);
});
