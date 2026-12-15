import 'reflect-metadata';
import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import type { Express } from 'express';
import { static as archivos } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  const server = app.getHttpAdapter().getInstance() as Express;
  server.disable('x-powered-by');
  server.set('trust proxy', process.env.RENDER === 'true' ? 1 : 'loopback');
  // Un único origen por despliegue. El proxy de Vite permite usar la aplicación también desde el celular.
  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    credentials: true,
    methods: 'GET,POST,PATCH,DELETE,OPTIONS',
  });
  server.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.get('sec-fetch-site') === 'cross-site'
    ) {
      res.status(403).json({ message: 'Origen no permitido.' });
      return;
    }
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  const spec = new DocumentBuilder()
    .setTitle('Clínica Privada')
    .setVersion('1.0')
    .setDescription(
      'API de cuatro roles. Inicia sesión en la aplicación y abre /api/docs desde el mismo host para probar las rutas.',
    )
    .addCookieAuth('clinica_sid', { type: 'apiKey', in: 'cookie' }, 'sesion')
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, spec));
  // En el contenedor NestJS sirve React y la API desde el mismo dominio.
  // En desarrollo no existe la carpeta web y se sigue usando Vite.
  const web = join(__dirname, '..', 'web');
  const inicio = join(web, 'index.html');
  if (existsSync(inicio)) {
    server.use(archivos(web, { index: false }));
    // Las rutas de React sobreviven a F5. Los errores de la API siguen siendo JSON.
    server.get(/^(?!\/(?:api|assets)(?:\/|$)).*/, (req, res, next) => {
      if (!req.accepts('html')) return next();
      res.sendFile(inicio);
    });
  }
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3001), '0.0.0.0');
}
bootstrap().catch((e) => {
  // Si el servidor no llega a escuchar en 3001, el proxy de Vite también mostrará ECONNREFUSED.
  const ayuda: Record<string, string> = {
    ECONNREFUSED:
      'Comprueba que PostgreSQL esté iniciado y que DB_HOST y DB_PORT coincidan con el servidor.',
    '28P01': 'Revisa el usuario y la contraseña de PostgreSQL en Backend/.env.',
    '3D000': 'Ejecuta npm run preparar -- --demo para crear la base de datos.',
    '42P01': 'Ejecuta npm run preparar -- --demo para instalar las tablas.',
    EADDRINUSE: 'Hay otro proceso usando el puerto configurado para NestJS.',
  };
  console.error('Inicio fallido:', e.message);
  if (ayuda[e.code]) console.error(ayuda[e.code]);
  process.exitCode = 1;
  process.exit(1);
});