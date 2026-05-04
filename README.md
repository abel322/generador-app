# App Factory Pro

Plataforma SaaS automatizada para generar, publicar y monetizar aplicaciones móviles de forma masiva.

## Stack Tecnológico

- **Frontend**: Next.js 14 con TypeScript
- **Backend**: Next.js API Routes
- **Base de datos**: PostgreSQL con Prisma ORM
- **Autenticación**: NextAuth.js con Google OAuth
- **Pagos**: Stripe
- **IA**: OpenAI API
- **Almacenamiento**: Google Cloud Storage
- **Testing**: Jest + fast-check (property-based testing)

## Estructura del Proyecto

```
app-factory-pro/
├── web/              # Next.js frontend application
├── api/              # API routes
├── auth/             # NextAuth configuration
├── payments/         # Stripe integration
├── scripts/          # Build and deployment scripts
├── baseApp/          # React Native base template
├── generatedApps/    # Generated apps output directory
├── ci-cd/            # CI/CD configurations
└── prisma/           # Database schema and migrations
```

## Configuración Inicial

1. Instalar dependencias:
```bash
npm install
```

2. Configurar variables de entorno:
```bash
cp .env.example .env
# Editar .env con tus credenciales
```

3. Configurar base de datos:
```bash
npm run prisma:generate
npm run prisma:migrate
```

4. Ejecutar en desarrollo:
```bash
npm run dev
```

## Scripts Disponibles

- `npm run dev` - Ejecutar servidor de desarrollo
- `npm run build` - Compilar para producción
- `npm run start` - Ejecutar servidor de producción
- `npm run lint` - Ejecutar linter
- `npm test` - Ejecutar tests
- `npm run test:watch` - Ejecutar tests en modo watch
- `npm run test:coverage` - Generar reporte de cobertura
- `npm run prisma:generate` - Generar cliente de Prisma
- `npm run prisma:migrate` - Ejecutar migraciones
- `npm run prisma:studio` - Abrir Prisma Studio

## Planes de Suscripción

- **Free**: 3 apps, soporte básico
- **Pro** ($10/mes): 20 apps, generación en lote, soporte prioritario
- **Premium** ($29/mes): Apps ilimitadas, generación en lote, soporte premium, branding personalizado

## Arquitectura

Este proyecto sigue una arquitectura de microservicios híbrida con Next.js, orquestada por el servicio `AppOrchestrator` que coordina todos los componentes del sistema.

### Componentes Principales

- **AppOrchestrator**: Servicio principal que coordina flujos end-to-end
- **AppGenerator**: Generación de aplicaciones individuales
- **AIContentEngine**: Generación de contenido con OpenAI
- **BuildPipeline**: Compilación de APKs con React Native
- **PublicationService**: Publicación en Google Play Store
- **BatchGenerator**: Generación masiva de apps
- **SubscriptionManager**: Gestión de planes y límites

### Flujos Completos

#### Crear App con Auto-Publicación
```typescript
POST /api/orchestrator
{
  "config": { ... },
  "autoPublish": true,
  "publishTrack": "internal"
}
```

#### Generación en Lote
```typescript
POST /api/orchestrator/batch
{
  "count": 20,
  "baseCategory": "productivity",
  "autoPublish": false
}
```

#### Publicar App Existente
```typescript
POST /api/orchestrator/publish
{
  "appId": "uuid",
  "track": "internal"
}
```

### Documentación

- **Especificaciones**: `.kiro/specs/app-factory-pro/`
- **Integración del Sistema**: `docs/system-integration.md`
- **Resumen de Implementación**: `TASK-22-INTEGRATION-SUMMARY.md`

## Testing

El proyecto utiliza una estrategia dual de testing:
- **Unit tests**: Para casos específicos y edge cases
- **Property-based tests**: Para validar propiedades universales con fast-check

## Licencia

Propietario - Todos los derechos reservados
