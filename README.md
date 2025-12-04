# Structural Sentinel Dashboard

## 🚀 Quick Start

### 1. Install Dependencies
```powershell
npm install
```

### 2. Start Real-Time Proxy Server
```powershell
npm start
```
You should see:
```
🚀 Real-time WebSocket proxy running on http://localhost:3000
📡 Forwarding requests to ESP32 at 192.168.4.1
⚡ Update interval: 500ms (real-time)
```

### 3. Open Dashboard
- Open `dashboard.html` in your browser
- Data will stream in real-time via WebSocket
- No refresh needed - updates are instant!

## ⚡ Features

- **Real-time WebSocket updates** - 500ms polling interval (instant updates)
- **Auto-reconnection** - Automatically reconnects on connection loss
- **HTTP fallback** - Falls back to HTTP if WebSocket unavailable
- **Glassmorphism UI** - Modern, professional design
- **Live charts** - Occupancy and tilt monitoring

## 🔧 Legacy Mode (3-second polling)

If you prefer the old HTTP polling mode:
```powershell
npm run legacy
```

## 📡 How It Works

**Real-time Architecture:**
```
Dashboard (WebSocket) ←→ Proxy Server (localhost:3000) ←→ ESP32 (192.168.4.1)
           500ms updates              Polling
```

**The Solution:**
- `proxy-server-ws.js` runs on your PC (localhost:3000)
- Opens WebSocket connection to dashboard
- Polls ESP32 every 500ms (0.5 seconds)
- Pushes updates instantly to dashboard via WebSocket
- No page refresh needed!

## ESP32 Data Format

The proxy parses these formats automatically:

**HTML Text (what your ESP32 currently sends):**
```
G-Force: 0.628 g
Temperature: 21.4 °C
Humidity: 55.9 %
Status: danger
```

**JSON (if ESP32 later supports it):**
```json
{
  "gForce": 0.628,
  "temperature": 21.4,
  "humidity": 55.9,
  "status": "danger"
}
```

## Files

- `index.html` - Main project website
- `dashboard.html` - Live monitoring dashboard
- `proxy-server.js` - Proxy server to bypass CORS

## Troubleshooting

**"Connection failed: fetch failed"**
- Make sure proxy server is running: `node proxy-server.js`
- Check you're connected to ESP32 WiFi network
- Verify ESP32 is at 192.168.4.1

**"CORS blocked"**
- Switch to "Via Proxy" mode
- Or run the proxy server

**Proxy not working?**
- Install Node.js if not already installed
- Run: `node proxy-server.js` in this folder
- Keep terminal open while using dashboard
