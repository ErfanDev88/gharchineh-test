import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { UPLOAD_DIR } from './uploads';
import { AppModule } from './app.module';

async function bootstrap() {
  for (const k of ['MONGO_URI', 'CLIENT_ORIGIN', 'JWT_SECRET', 'OTP_SECRET'])
    if (!process.env[k]) throw new Error(`Missing env: ${k}`);
  if (process.env.JWT_SECRET!.length < 32 || process.env.OTP_SECRET!.length < 32)
    throw new Error('Secrets must be at least 32 characters');
  const app = await NestFactory.create(AppModule);
  if (process.env.TRUST_PROXY) (app.getHttpAdapter().getInstance() as any).set('trust proxy', Number(process.env.TRUST_PROXY));
  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }), cookieParser());
  app.use('/uploads', express.static(UPLOAD_DIR, { index: false, maxAge: '7d', immutable: true }));
  // دفاع CSRF: درخواست تغییردهنده از مبدأ دیگر رد می‌شود
  app.use((req: any, res: any, next: () => void) => {
    const origin = req.headers.origin;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin && origin !== process.env.CLIENT_ORIGIN)
      return res.status(403).json({ message: 'مبدأ نامعتبر' });
    next();
  });
  app.enableCors({ origin: process.env.CLIENT_ORIGIN, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.listen(process.env.PORT || 4000);
}
bootstrap();
