import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { AppModule } from './app.module'

// Where the Tauri app's webview runs: Android (http://tauri.localhost) and iOS (tauri://localhost).
const APP_ORIGINS = ['http://tauri.localhost', 'tauri://localhost']

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }))
  // The Android app serves its page from itself, so its API calls are cross-origin. Requests carry a bearer token,
  // never cookies, so no credentials are allowed.
  app.enableCors({ origin: APP_ORIGINS, credentials: false })
  const port = process.env.PORT ?? 3000
  await app.listen(port)
}

bootstrap()
