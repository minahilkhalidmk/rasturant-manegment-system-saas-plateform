import fs from 'fs';
import path from 'path';
import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import apiRouter from './routes/index.js';
import { errorHandlerMiddleware } from './middlewares/errorHandler.middleware.js';
import { notFoundMiddleware } from './middlewares/notFound.middleware.js';
import { requestIdMiddleware } from './middlewares/requestId.middleware.js';

import { paymentController } from './controllers/payment.controller.js';

dotenv.config();

const app: Express = express();
const isProduction = process.env.NODE_ENV === 'production';

// Required behind cPanel / Apache reverse proxy so rate-limit and IPs work
app.set('trust proxy', 1);

// Canonical Domain & HTTPS Redirection: redirect topwokcamberley.com -> topwokcamberley.uk
app.use((req, res, next) => {
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().toLowerCase().split(':')[0];
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').toString().toLowerCase();

  // Redirect topwokcamberley.com and www.topwokcamberley.com to https://topwokcamberley.uk
  if (host === 'topwokcamberley.com' || host === 'www.topwokcamberley.com') {
    return res.redirect(301, `https://topwokcamberley.uk${req.originalUrl || req.url}`);
  }

  // Redirect www.topwokcamberley.uk to topwokcamberley.uk
  if (host === 'www.topwokcamberley.uk') {
    return res.redirect(301, `https://topwokcamberley.uk${req.originalUrl || req.url}`);
  }

  // Enforce HTTPS in production for live domains
  if (isProduction && proto === 'http' && host && host !== 'localhost' && host !== '127.0.0.1') {
    return res.redirect(301, `https://${host}${req.originalUrl || req.url}`);
  }

  next();
});

app.use(requestIdMiddleware);

// CSP disabled so the Angular production bundle can load hashed module scripts
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

const rawOrigins =
  process.env.CLIENT_ORIGIN ||
  'https://topwokcamberley.uk,https://www.topwokcamberley.uk,https://topwokcamberley.com,https://www.topwokcamberley.com,https://topwokfarnborough.uk,https://www.topwokfarnborough.uk,http://localhost:3000,http://localhost:4200,http://localhost:5173';
export const allowedOrigins = rawOrigins.split(',').map((origin) => origin.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
        return;
      }
      if (!isProduction) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-ID'],
    exposedHeaders: ['X-Request-ID'],
  })
);

function resolveApiRateLimit(): number {
  const parsed = parseInt(process.env.RATE_LIMIT_MAX || '3000', 10);
  const requested = Number.isFinite(parsed) && parsed > 0 ? parsed : 3000;
  // cPanel / Passenger often sends every visitor as one proxy IP.
  // 200/15min is enough to 429 the public homepage for everyone.
  if (isProduction) return Math.max(requested, 2000);
  return requested;
}

function isUnmeteredApiRequest(req: express.Request): boolean {
  if (req.method === 'OPTIONS') return true;
  const url = String(req.originalUrl || req.url || '').split('?')[0];
  if (/\/payments\/revolut\/webhook(?:\/|$)/.test(url) || /revolut-webhook(?:\/|$)/.test(url)) return true;
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  return (
    /\/health(?:\/|$)/.test(url) ||
    /\/public\//.test(url) ||
    /\/settings(?:\/|$)/.test(url) ||
    /\/cuisines(?:\/|$)/.test(url) ||
    /\/categories(?:\/|$)/.test(url) ||
    /\/products(?:\/|$)/.test(url) ||
    /\/branches(?:\/|$)/.test(url) ||
    /\/orders(?:\/|$)/.test(url) ||
    /\/auth(?:\/|$)/.test(url) ||
    /\/coupons(?:\/|$)/.test(url)
  );
}

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: resolveApiRateLimit(),
  standardHeaders: true,
  legacyHeaders: false,
  skip: isUnmeteredApiRequest,
  message: {
    success: false,
    statusCode: 429,
    message: 'Too many requests from this network. Please wait a moment and try again.',
    data: null,
    errors: [{ message: 'Too many requests. Please wait a moment and try again.' }],
  },
});

app.use('/api', limiter);

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(isProduction ? 'combined' : 'dev'));
}

app.use(
  express.json({
    limit: '50mb',
    verify: (req, _res, buf) => {
      const url = String((req as { originalUrl?: string; url?: string }).originalUrl || req.url || '');
      if (
        url.includes('revolut-webhook') ||
        url.includes('/payments/revolut/webhook') ||
        Boolean((req as any).headers?.['revolut-signature'])
      ) {
        (req as { rawBody?: Buffer }).rawBody = buf;
      }
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Explicit top-level Revolut Webhook Routes (to match https://topwokcamberley.uk/api/revolut-webhook)
app.post('/api/revolut-webhook', paymentController.handleWebhook);
app.post('/revolut-webhook', paymentController.handleWebhook);

const apiPrefix = process.env.API_PREFIX || '/api/v1';
app.use(apiPrefix, apiRouter);
app.use('/v1', apiRouter);
app.use('/api', apiRouter);

const baseDir = path.resolve(__dirname, '..');
const uploadsDir = fs.existsSync(path.join(baseDir, 'uploads'))
  ? path.join(baseDir, 'uploads')
  : path.join(process.cwd(), 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir, { maxAge: isProduction ? '1d' : 0 }));

const publicDir = fs.existsSync(path.join(baseDir, 'public'))
  ? path.join(baseDir, 'public')
  : path.join(process.cwd(), 'public');

const spaIndex = path.join(publicDir, 'index.html');
const hasSpa = fs.existsSync(spaIndex);

if (hasSpa) {
  app.use(express.static(publicDir, { index: false, maxAge: isProduction ? '1d' : 0 }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/v1') ||
      req.path.startsWith('/uploads') ||
      req.path.startsWith('/socket.io')
    ) {
      next();
      return;
    }
    res.sendFile(spaIndex);
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      message: 'Welcome to Topwok Online Ordering & Inventory Management API',
      docs: `${apiPrefix}/health`,
      version: '1.0.0',
      status: 'ONLINE',
      requestId: req.headers['x-request-id'],
    });
  });
}

app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

export default app;
