import http from 'http';
import dotenv from 'dotenv';
import app, { allowedOrigins } from './app.js';
import { socketService } from './sockets/socket.service.js';
import { logger } from './utils/logger.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { initializeRepositories } from './repositories/repository.factory.js';
import { paymentRepository } from './repositories/payment.repository.js';
import { paymentReconciliationJob } from './jobs/payment-reconciliation.job.js';
import { RevolutConfig } from './config/revolut.config.js';
import { bootstrapBranches } from './services/branch-bootstrap.service.js';

dotenv.config();

const PORT = process.env.PORT || 5000;
const passenger = (globalThis as { PhusionPassenger?: { configure: (opts: { autoInstall: boolean }) => void } })
  .PhusionPassenger;

const server = http.createServer(app);

socketService.init(server, allowedOrigins);

const onListening = () => {
  const mode = process.env.NODE_ENV || 'production';
  const bind = passenger ? 'passenger' : String(PORT);
  logger.info(`🚀 Server running in [${mode}] mode on: ${bind}`);
  logger.info(`🌐 Allowed CORS origins: ${allowedOrigins.join(', ')}`);
  if (RevolutConfig.isConfigured()) {
    logger.info(`💳 Revolut Merchant: LIVE (${RevolutConfig.API_BASE_URL}) key ${RevolutConfig.maskedKey}`);
  } else {
    logger.warn('💳 Revolut Merchant: not configured — card checkout will be unavailable');
  }
};

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    logger.error(`Port ${PORT} is already in use. The backend is probably already running — do not start a second copy.`);
    process.exit(1);
  }
  throw err;
});

// Phusion Passenger (cPanel Setup Node.js App) must bind to 'passenger', not a numeric port
if (passenger) {
  passenger.configure({ autoInstall: false });
  server.listen('passenger', onListening);
} else {
  server.listen(PORT, onListening);
}

// Connect to database asynchronously in the background
connectDatabase()
  .then(async (isDbConnected) => {
    initializeRepositories(isDbConnected);
    if (isDbConnected) {
      try {
        await bootstrapBranches();
      } catch (bootErr: any) {
        logger.error(`Database bootstrap failed: ${bootErr?.message || bootErr}`);
      }
    }
    await paymentRepository.initTable();
    paymentReconciliationJob.start();
    logger.info(`🗄️ Database initialization completed. Connected: ${isDbConnected}`);
  })
  .catch(async (err) => {
    logger.error('⚠️ Database connection error during startup:', err);
    initializeRepositories(false);
    await paymentRepository.initTable();
  });

// Graceful Shutdown Handling
const shutdown = (signal: string) => {
  logger.info(`Received ${signal}. Shutting down HTTP server gracefully...`);
  paymentReconciliationJob.stop();
  server.close(async () => {
    await disconnectDatabase();
    logger.info('HTTP server and WebSocket connections closed.');
    process.exit(0);
  });

  // Force shutdown if not closed within 10s
  setTimeout(() => {
    logger.error('Could not close connections in time, forcing shutdown.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
