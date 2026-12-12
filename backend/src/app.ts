import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/users/users.routes';
import { socialRouter } from './modules/social/social.routes';
import { occasionsRouter } from './modules/occasions/occasions.routes';
import { paymentsRouter } from './modules/payments/payments.routes';
import { notebookRouter } from './modules/notebook/notebook.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { adminRouter } from './modules/admin/admin.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.NODE_ENV === 'production' ? [env.PUBLIC_WEB_URL] : true,
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'تم تجاوز الحد المسموح من الطلبات، يرجى المحاولة لاحقًا',
        },
      },
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'el-korrasa-el-safra-api',
      environment: env.NODE_ENV,
      currency: 'EGP',
      market: 'EG',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/social', socialRouter);
  app.use('/api/v1/occasions', occasionsRouter);
  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/notebook', notebookRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'المسار المطلوب غير موجود',
      },
    });
  });

  app.use(errorHandler);
  return app;
}
