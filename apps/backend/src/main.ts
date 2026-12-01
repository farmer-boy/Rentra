import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  // Global prefix
  app.setGlobalPrefix('api');

  // CORS - Allow localhost on any port for development
  app.enableCors({
    origin: (origin, callback) => {
      const frontendOrigin = process.env.FRONTEND_URL
        ? new URL(process.env.FRONTEND_URL).origin
        : undefined;
      const allowedOrigins = [
        frontendOrigin,
        'http://localhost:5173',
        'http://localhost:5174',
        'http://localhost:5175',
        'http://localhost:5176',
        'http://localhost:5177',
        'http://localhost:5178',
        'http://localhost:5179',
        'http://localhost:5180',
        'http://localhost:5181',
        'http://localhost:5182',
        'http://localhost:5183',
        'http://localhost:5184',
        'http://localhost:5185',
        'http://localhost:5186',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:5174',
        'http://127.0.0.1:5175',
        'http://127.0.0.1:5176',
        'http://127.0.0.1:5177',
        'http://127.0.0.1:5178',
        'http://127.0.0.1:5179',
        'http://127.0.0.1:5180',
        'http://127.0.0.1:5181',
        'http://127.0.0.1:5182',
        'http://127.0.0.1:5183',
        'http://127.0.0.1:5184',
        'http://127.0.0.1:5185',
        'http://127.0.0.1:5186',
      ];

      const localOriginPattern =
        /^http:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?$/i;
      const isAllowed =
        !origin ||
        allowedOrigins.includes(origin) ||
        localOriginPattern.test(origin || '');

      if (isAllowed) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  });

  // Global Validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger Documentation
  const config = new DocumentBuilder()
    .setTitle('Rentra API')
    .setDescription(
      "Pakistan's first AI-powered transparent rental platform API",
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');

  console.log(`
    Rentra Backend is running!
    API: http://localhost:${port}/api
    Swagger Docs: http://localhost:${port}/api/docs
  `);
}

void bootstrap().catch((error: unknown) => {
  console.error('Rentra backend failed to start:', error);
  process.exit(1);
});
