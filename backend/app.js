/**
 * Top Wok - cPanel Phusion Passenger Entry Point (app.js)
 * Linux Prisma engines are packed into node_modules/.prisma/client.
 */

const path = require('path');
const fs = require('fs');

// Ensure working directory is the application root (critical for cPanel / Passenger)
if (process.cwd() !== __dirname) {
  try {
    process.chdir(__dirname);
  } catch (err) {
    console.warn('[app.js] Warning: could not chdir to __dirname:', err);
  }
}

// Ensure .env is loaded from the application root directory
try {
  require('dotenv').config({ path: path.join(__dirname, '.env') });
} catch (e) {
  // Safe fallback if dotenv cannot be loaded yet
}

const startupLog = path.join(__dirname, 'cpanel-startup.log');
function logDiag(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try {
    fs.appendFileSync(startupLog, line);
  } catch {}
  console.log(msg);
}

process.on('uncaughtException', (err) => {
  logDiag(`[UNCAUGHT EXCEPTION] ${err && err.stack ? err.stack : err}`);
  console.error('[UNCAUGHT EXCEPTION]', err);
});
process.on('unhandledRejection', (reason) => {
  logDiag(`[UNHANDLED REJECTION] ${reason && reason.stack ? reason.stack : reason}`);
  console.error('[UNHANDLED REJECTION]', reason);
});

logDiag(`Booting Top Wok app on Node.js ${process.version} (PID: ${process.pid}, ENV: ${process.env.NODE_ENV || 'production'})...`);

try {
  require('./dist/server.js');
} catch (bootErr) {
  logDiag(`[BOOT ERROR] ${bootErr && bootErr.stack ? bootErr.stack : bootErr}`);

  // Start emergency diagnostic server so Passenger does NOT display generic 500 page
  try {
    const http = require('http');
    const emergencyServer = http.createServer((req, res) => {
      const nodeModulesExist = fs.existsSync(path.join(__dirname, 'node_modules'));
      const expressExists = fs.existsSync(path.join(__dirname, 'node_modules', 'express'));
      const distExists = fs.existsSync(path.join(__dirname, 'dist', 'server.js'));
      const publicExists = fs.existsSync(path.join(__dirname, 'public', 'index.html'));

      res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <!DOCTYPE html>
        <html>
        <head><title>Top Wok - Startup Diagnostic</title></head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif; background: #0f172a; color: #f8fafc; padding: 40px; margin: 0;">
          <div style="max-width: 900px; margin: 0 auto; background: #1e293b; border-radius: 12px; padding: 30px; border: 1px solid #ef4444; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
            <h1 style="color: #ef4444; margin-top: 0; display: flex; align-items: center; gap: 10px;">
              <span>⚠️</span> Top Wok Startup Error
            </h1>
            <p style="color: #94a3b8; font-size: 15px;">The application server encountered an error while booting. Here is the exact error trace:</p>
            <div style="background: #090d16; color: #fca5a5; padding: 20px; border-radius: 8px; font-family: monospace; font-size: 14px; white-space: pre-wrap; word-break: break-all; margin: 20px 0; border: 1px solid #7f1d1d; max-height: 400px; overflow-y: auto;">
${bootErr && bootErr.stack ? bootErr.stack : String(bootErr)}
            </div>
            <h3 style="color: #e2e8f0; margin-bottom: 12px;">Diagnostic Status:</h3>
            <ul style="color: #cbd5e1; line-height: 2; font-size: 14px;">
              <li><b>Node.js Version:</b> ${process.version}</li>
              <li><b>Application Directory (__dirname):</b> <code>${__dirname}</code></li>
              <li><b>Current Working Directory:</b> <code>${process.cwd()}</code></li>
              <li><b><code>dist/server.js</code> exists:</b> ${distExists ? '✅ Yes' : '❌ NO — dist folder is missing!'}</li>
              <li><b><code>node_modules</code> folder exists:</b> ${nodeModulesExist ? '✅ Yes' : '❌ NO — node_modules folder is missing!'}</li>
              <li><b><code>express</code> package installed:</b> ${expressExists ? '✅ Yes' : '❌ NO — dependencies not installed!'}</li>
              <li><b><code>public/index.html</code> exists:</b> ${publicExists ? '✅ Yes' : '❌ NO — frontend build not found!'}</li>
              <li><b><code>DATABASE_URL</code> configured:</b> ${Boolean(process.env.DATABASE_URL) ? '✅ Yes' : '⚠️ Not set in environment'}</li>
            </ul>
          </div>
        </body>
        </html>
      `);
    });

    const isPassenger = typeof (globalThis.PhusionPassenger) !== 'undefined';
    if (isPassenger) {
      globalThis.PhusionPassenger.configure({ autoInstall: false });
      emergencyServer.listen('passenger', () => {
        logDiag('[EMERGENCY SERVER] Listening on passenger socket');
      });
    } else if (process.env.PORT) {
      emergencyServer.listen(process.env.PORT, () => {
        logDiag(`[EMERGENCY SERVER] Listening on ${process.env.PORT}`);
      });
    } else {
      emergencyServer.listen(5000);
    }
  } catch (emergencyErr) {
    logDiag(`[EMERGENCY FAIL] ${emergencyErr}`);
  }
}
