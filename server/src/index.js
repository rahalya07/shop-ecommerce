import 'dotenv/config';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import productRoutes from './routes/product.routes.js';
import orderRoutes from './routes/order.routes.js';
import adminRoutes from './routes/admin.routes.js';
import addressRoutes from './routes/address.routes.js';
import cartRoutes from './routes/cart.routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { cookieParser, createRateLimiter, securityHeaders } from './middleware/security.js';
import { UPLOADS_DIR } from './middleware/upload.js';

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export function createApp() {
  const app = express();

  app.use(securityHeaders);
  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(cookieParser);
  app.use(express.json({ limit: '1mb' }));

  const apiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 240,
    message: 'Too many requests. Please slow down.',
  });
  app.use('/api', apiLimiter);

  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/addresses', addressRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(errorHandler);
  return app;
}

const app = createApp();

if (process.env.NODE_ENV !== 'test' && !process.env.NODE_TEST_CONTEXT) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`API running on http://localhost:${port}`));
}

export default app;
