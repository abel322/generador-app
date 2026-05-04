# 🚀 Guía de Ejecución - App Factory Pro

Esta guía te ayudará a ejecutar la aplicación App Factory Pro en tu entorno local.

## 📋 Requisitos Previos

Antes de comenzar, asegúrate de tener instalado:

- **Node.js** (v18 o superior) - [Descargar](https://nodejs.org/)
- **PostgreSQL** (v14 o superior) - [Descargar](https://www.postgresql.org/download/)
- **Git** - [Descargar](https://git-scm.com/)
- **npm** o **yarn** (viene con Node.js)

## 🔧 Configuración Inicial

### 1. Instalar Dependencias

```bash
npm install
```

### 2. Configurar Base de Datos PostgreSQL

#### Opción A: PostgreSQL Local

1. Inicia PostgreSQL en tu sistema
2. Crea una base de datos:

```bash
# En Windows (PowerShell o CMD)
psql -U postgres
CREATE DATABASE app_factory_pro;
\q
```

#### Opción B: PostgreSQL con Docker (Recomendado)

```bash
docker run --name app-factory-postgres -e POSTGRES_PASSWORD=password -e POSTGRES_DB=app_factory_pro -p 5432:5432 -d postgres:14
```

### 3. Configurar Variables de Entorno

Copia el archivo de ejemplo y edítalo con tus credenciales:

```bash
cp .env.example .env
```

Edita el archivo `.env` con un editor de texto. **Configuración mínima para desarrollo**:

```env
# Base de datos (REQUERIDO)
DATABASE_URL="postgresql://postgres:password@localhost:5432/app_factory_pro?schema=public"

# NextAuth (REQUERIDO)
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="tu-clave-secreta-aqui-genera-una-aleatoria"

# Google OAuth (REQUERIDO para login)
GOOGLE_CLIENT_ID="tu-google-client-id"
GOOGLE_CLIENT_SECRET="tu-google-client-secret"

# OpenAI (REQUERIDO para generación de contenido IA)
OPENAI_API_KEY="sk-tu-api-key-de-openai"

# Stripe (OPCIONAL - para pagos)
STRIPE_SECRET_KEY="sk_test_tu-stripe-secret-key"
STRIPE_PUBLISHABLE_KEY="pk_test_tu-stripe-publishable-key"
STRIPE_WEBHOOK_SECRET="whsec_tu-webhook-secret"
STRIPE_PRICE_ID_PRO="price_tu-pro-plan-id"
STRIPE_PRICE_ID_PREMIUM="price_tu-premium-plan-id"

# Google Play (OPCIONAL - para publicación)
GOOGLE_PLAY_SERVICE_ACCOUNT_JSON="./google-play-credentials.json"

# AdMob (OPCIONAL - para monetización)
ADMOB_APP_ID="ca-app-pub-tu-admob-app-id"
ADMOB_BANNER_ID="ca-app-pub-tu-banner-id"
ADMOB_INTERSTITIAL_ID="ca-app-pub-tu-interstitial-id"
```

#### 🔑 Cómo Obtener las Credenciales

**Google OAuth** (Requerido):
1. Ve a [Google Cloud Console](https://console.cloud.google.com/)
2. Crea un nuevo proyecto
3. Habilita "Google+ API"
4. Ve a "Credenciales" → "Crear credenciales" → "ID de cliente OAuth"
5. Tipo: Aplicación web
6. URIs de redirección autorizados: `http://localhost:3000/api/auth/callback/google`
7. Copia el Client ID y Client Secret

**OpenAI API** (Requerido):
1. Ve a [OpenAI Platform](https://platform.openai.com/)
2. Crea una cuenta o inicia sesión
3. Ve a "API Keys"
4. Crea una nueva API key
5. Copia la key (empieza con `sk-`)

**Stripe** (Opcional):
1. Ve a [Stripe Dashboard](https://dashboard.stripe.com/)
2. Crea una cuenta o inicia sesión
3. Ve a "Developers" → "API keys"
4. Copia las keys de prueba (test mode)

**NEXTAUTH_SECRET** (Requerido):
Genera una clave aleatoria segura:

```bash
# En Linux/Mac
openssl rand -base64 32

# En Windows PowerShell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

### 4. Configurar Prisma y Base de Datos

Genera el cliente de Prisma:

```bash
npm run prisma:generate
```

Ejecuta las migraciones para crear las tablas:

```bash
npm run prisma:migrate
```

Si hay problemas, puedes resetear la base de datos:

```bash
npx prisma migrate reset
```

### 5. Verificar la Configuración

Abre Prisma Studio para ver la base de datos:

```bash
npm run prisma:studio
```

Esto abrirá una interfaz web en `http://localhost:5555` donde podrás ver las tablas creadas.

## ▶️ Ejecutar la Aplicación

### Modo Desarrollo

```bash
npm run dev
```

La aplicación estará disponible en: **http://localhost:3000**

### Modo Producción

```bash
# Compilar
npm run build

# Ejecutar
npm start
```

## 🧪 Ejecutar Tests

```bash
# Ejecutar todos los tests
npm test

# Ejecutar tests en modo watch
npm run test:watch

# Generar reporte de cobertura
npm run test:coverage
```

## 🌐 Acceder a la Aplicación

1. Abre tu navegador en **http://localhost:3000**
2. Haz clic en "Login with Google"
3. Inicia sesión con tu cuenta de Google
4. Serás redirigido al Dashboard

## 📱 Flujos Principales

### 1. Crear una App Individual

1. En el Dashboard, haz clic en "Create New App"
2. Completa el formulario:
   - Nombre de la app
   - Categoría (productivity, entertainment, education, etc.)
   - Colores (primario, secundario, acento)
   - Tipo de contenido (AI generated o manual)
3. Haz clic en "Create App"
4. La app se generará, compilará y (opcionalmente) publicará automáticamente

### 2. Generación en Lote (Pro/Premium)

1. Actualiza tu plan a Pro o Premium
2. En el Dashboard, haz clic en "Batch Generate"
3. Especifica:
   - Cantidad de apps (hasta 20 para Pro, ilimitado para Premium)
   - Categoría base (opcional)
4. Haz clic en "Generate Batch"
5. Monitorea el progreso en tiempo real

### 3. Publicar una App Existente

1. En el Dashboard, encuentra la app que quieres publicar
2. Haz clic en "Publish"
3. Selecciona el track (internal, alpha, beta, production)
4. La app se publicará en Google Play Store

## 🔍 Endpoints de API Disponibles

### Orquestador (Flujos Completos)

- `POST /api/orchestrator` - Crear app con flujo completo
- `POST /api/orchestrator/batch` - Generación masiva orquestada
- `POST /api/orchestrator/publish` - Publicar app existente
- `GET /api/orchestrator/health` - Estado del sistema

### Servicios Individuales

- `POST /api/apps` - Crear app individual
- `POST /api/apps/batch` - Generación en lote
- `GET /api/apps` - Listar apps del usuario
- `POST /api/builds/:appId` - Compilar app
- `GET /api/subscription` - Info de suscripción
- `POST /api/subscription/checkout` - Crear sesión de pago
- `GET /api/health` - Health check del sistema

## 🐛 Solución de Problemas

### Error: "Cannot connect to database"

**Solución**:
1. Verifica que PostgreSQL esté ejecutándose
2. Verifica la URL de conexión en `.env`
3. Prueba la conexión:
   ```bash
   psql -U postgres -d app_factory_pro
   ```

### Error: "Google OAuth failed"

**Solución**:
1. Verifica que `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` estén correctos
2. Verifica que la URI de redirección esté configurada en Google Cloud Console
3. Asegúrate de que `NEXTAUTH_URL` sea `http://localhost:3000`

### Error: "OpenAI API key invalid"

**Solución**:
1. Verifica que tu API key sea válida
2. Verifica que tengas créditos en tu cuenta de OpenAI
3. La key debe empezar con `sk-`

### Error: "Port 3000 already in use"

**Solución**:
```bash
# Cambiar el puerto
PORT=3001 npm run dev
```

### Error: "Prisma Client not generated"

**Solución**:
```bash
npm run prisma:generate
```

### La app se ejecuta pero no puedo hacer login

**Solución**:
1. Verifica que `NEXTAUTH_SECRET` esté configurado
2. Limpia las cookies del navegador
3. Verifica que Google OAuth esté configurado correctamente

## 📊 Monitoreo

### Ver Logs

Los logs se muestran en la consola donde ejecutaste `npm run dev`. Busca:
- `[INFO]` - Operaciones normales
- `[WARN]` - Advertencias (servicios degradados)
- `[ERROR]` - Errores que requieren atención

### Health Check

Verifica el estado del sistema:

```bash
curl http://localhost:3000/api/orchestrator/health
```

Respuesta esperada:
```json
{
  "status": "healthy",
  "services": {
    "database": { "status": "healthy" },
    "buildPipeline": { "status": "healthy" },
    "googlePlay": { "status": "degraded" }
  }
}
```

### Prisma Studio

Para ver y editar datos en la base de datos:

```bash
npm run prisma:studio
```

## 🚀 Próximos Pasos

1. **Configurar Stripe** para habilitar pagos
2. **Configurar Google Play** para publicación automática
3. **Configurar AdMob** para monetización
4. **Personalizar plantilla** de React Native en `baseApp/`
5. **Configurar CI/CD** para despliegue automático

## 📚 Documentación Adicional

- **Especificaciones**: `.kiro/specs/app-factory-pro/`
- **Integración del Sistema**: `docs/system-integration.md`
- **Resumen de Implementación**: `TASK-22-INTEGRATION-SUMMARY.md`
- **Monitoreo y Errores**: `docs/monitoring-and-error-handling.md`

## 💡 Consejos

- **Desarrollo**: Usa el plan Free para probar (3 apps)
- **Testing**: Ejecuta tests antes de hacer cambios importantes
- **Logs**: Revisa los logs para entender qué está pasando
- **Health Check**: Verifica el estado del sistema regularmente
- **Prisma Studio**: Útil para ver y editar datos directamente

## 🆘 Soporte

Si encuentras problemas:
1. Revisa esta guía
2. Revisa los logs en la consola
3. Verifica el health check
4. Revisa la documentación en `docs/`
5. Abre un issue en el repositorio

---

¡Listo! Ahora deberías poder ejecutar App Factory Pro en tu entorno local. 🎉
