import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { loadSession, requireAdmin, requireAuth } from './auth';
import { openDatabase, type Db } from './db';
import { errorHandler, type AppRequest } from './http';
import { authRouter } from './routes/auth';
import { migrateRouter } from './routes/migrate';
import { publicRouter } from './routes/public';
import { adminCatalogRouter } from './routes/admin/catalog';
import { adminInsightsRouter } from './routes/admin/insights';
import { adminOrdersRouter } from './routes/admin/orders';

export function createApp(db: Db = openDatabase()) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));
  app.use((req, _res, next) => {
    (req as AppRequest).db = db;
    next();
  });
  app.use(loadSession);

  app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'roast-ritual' }));
  app.use('/api/auth', authRouter());
  app.use('/api', publicRouter());
  app.use('/api/admin', requireAdmin, adminCatalogRouter(), adminOrdersRouter(), adminInsightsRouter());
  app.use('/api/migrate', requireAuth, migrateRouter());

  const dist = path.join(process.cwd(), 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
