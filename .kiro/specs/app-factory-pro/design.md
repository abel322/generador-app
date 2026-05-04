# Design Document - App Factory Pro

## Overview

App Factory Pro es una plataforma SaaS automatizada que permite a los usuarios generar, compilar, publicar y monetizar aplicaciones móviles de forma masiva. El sistema está diseñado para escalar desde usuarios individuales hasta operaciones empresariales que generan miles de aplicaciones.

### Arquitectura de Alto Nivel

El sistema sigue una arquitectura de microservicios distribuida con los siguientes componentes principales:

```mermaid
graph TB
    subgraph "Frontend Layer"
        WEB[Next.js Web App]
        DASH[User Dashboard]
    end
    
    subgraph "API Gateway"
        API[Next.js API Routes]
        AUTH[Authentication Service]
    end
    
    subgraph "Core Services"
        GEN[App Generator Service]
        AI[AI Content Engine]
        BUILD[Build Pipeline Service]
        PUB[Publication Service]
        SUB[Subscription Manager]
    end
    
    subgraph "External Services"
        STRIPE[Stripe API]
        GOOGLE[Google Play API]
        ADMOB[AdMob SDK]
        OPENAI[OpenAI API]
    end
    
    subgraph "Data Layer"
        DB[(PostgreSQL)]
        STORAGE[File Storage]
        QUEUE[Job Queue]
    end
    
    WEB --> API
    DASH --> API
    API --> AUTH
    API --> GEN
    API --> SUB
    GEN --> AI
    GEN --> BUILD
    BUILD --> PUB
    SUB --> STRIPE
    PUB --> GOOGLE
    GEN --> ADMOB
    AI --> OPENAI
    
    GEN --> DB
    BUILD --> STORAGE
    BUILD --> QUEUE
```

### Principios de Diseño

1. **Escalabilidad**: Arquitectura diseñada para manejar carga creciente
2. **Automatización**: Procesos completamente automatizados desde creación hasta publicación
3. **Modularidad**: Servicios independientes que pueden escalarse por separado
4. **Confiabilidad**: Manejo robusto de errores y recuperación automática
5. **Seguridad**: Aislamiento de datos por usuario y autenticación segura

## Architecture

### Patrón Arquitectónico Principal

El sistema utiliza una **arquitectura de microservicios híbrida** implementada sobre Next.js, combinando:

- **Frontend y Backend unificados** en Next.js para simplicidad de desarrollo
- **Servicios especializados** para operaciones intensivas (builds, IA, publicación)
- **Arquitectura orientada a eventos** para comunicación asíncrona
- **Patrón CQRS** para separar operaciones de lectura y escritura

### Capas del Sistema

#### 1. Capa de Presentación
- **Next.js Frontend**: Interfaz de usuario reactiva con Server-Side Rendering
- **Dashboard Dinámico**: Actualizaciones en tiempo real usando WebSockets
- **Responsive Design**: Optimizado para desktop y móvil

#### 2. Capa de API
- **Next.js API Routes**: Endpoints RESTful para operaciones CRUD
- **Middleware de Autenticación**: Validación de tokens y sesiones
- **Rate Limiting**: Protección contra abuso de API
- **Validación de Entrada**: Sanitización y validación de datos

#### 3. Capa de Servicios de Negocio
- **App Generator**: Lógica central de generación de aplicaciones
- **AI Content Engine**: Integración con servicios de IA para contenido
- **Build Pipeline**: Orquestación de compilación de APKs
- **Publication Service**: Automatización de publicación en stores

#### 4. Capa de Datos
- **PostgreSQL**: Base de datos principal con esquemas optimizados
- **File Storage**: Almacenamiento de APKs y assets
- **Redis**: Cache y gestión de sesiones
- **Job Queue**: Cola de trabajos para operaciones asíncronas

### Patrones de Integración

#### Event-Driven Architecture
```mermaid
sequenceDiagram
    participant U as User
    participant API as API Gateway
    participant GEN as App Generator
    participant BUILD as Build Service
    participant PUB as Publication Service
    participant DB as Database
    
    U->>API: Create App Request
    API->>GEN: Generate App
    GEN->>DB: Store App Config
    GEN->>BUILD: Trigger Build Event
    BUILD->>BUILD: Compile APK
    BUILD->>PUB: Publish Event
    PUB->>Google: Upload to Play Store
    PUB->>DB: Update Status
    API->>U: App Created Response
```

## Components and Interfaces

### Core Components

#### 1. Authentication Service
```typescript
interface AuthService {
  authenticateWithGoogle(token: string): Promise<User>
  createSession(user: User): Promise<Session>
  validateSession(sessionId: string): Promise<boolean>
  logout(sessionId: string): Promise<void>
}
```

**Responsabilidades:**
- Autenticación OAuth con Google
- Gestión de sesiones de usuario
- Validación de permisos y roles

#### 2. App Generator Service
```typescript
interface AppGeneratorService {
  generateSingleApp(config: AppConfig): Promise<GeneratedApp>
  generateBatchApps(batchConfig: BatchConfig): Promise<GeneratedApp[]>
  validateAppConfig(config: AppConfig): ValidationResult
  getAppTemplate(category: AppCategory): AppTemplate
}

interface AppConfig {
  name: string
  category: AppCategory
  colors: ColorScheme
  contentType: ContentType
  monetizationMode: MonetizationMode
  userId: string
}
```

**Responsabilidades:**
- Generación de aplicaciones individuales y en lote
- Validación de configuraciones
- Aplicación de plantillas base

#### 3. AI Content Engine
```typescript
interface AIContentEngine {
  generateAppName(category: string, keywords: string[]): Promise<string[]>
  generateDescription(appName: string, category: string): Promise<string>
  generateKeywords(appName: string, category: string): Promise<string[]>
  generateAppContent(contentType: ContentType): Promise<AppContent>
}
```

**Responsabilidades:**
- Generación automática de nombres alternativos
- Creación de descripciones optimizadas para ASO
- Generación de contenido dinámico

#### 4. Build Pipeline Service
```typescript
interface BuildPipelineService {
  queueBuild(appId: string): Promise<BuildJob>
  buildAPK(appConfig: AppConfig): Promise<BuildResult>
  getBuildStatus(buildId: string): Promise<BuildStatus>
  downloadAPK(appId: string): Promise<Buffer>
}

interface BuildJob {
  id: string
  appId: string
  status: 'queued' | 'building' | 'completed' | 'failed'
  createdAt: Date
  completedAt?: Date
}
```

**Responsabilidades:**
- Gestión de cola de builds
- Compilación de APKs usando React Native
- Almacenamiento de artefactos

#### 5. Publication Service
```typescript
interface PublicationService {
  publishToPlayStore(appId: string, credentials: PlayStoreCredentials): Promise<PublicationResult>
  updateAppListing(appId: string, metadata: AppMetadata): Promise<void>
  getPublicationStatus(appId: string): Promise<PublicationStatus>
}
```

**Responsabilidades:**
- Publicación automática en Google Play Store
- Gestión de metadatos de aplicaciones
- Seguimiento de estado de publicación

#### 6. Subscription Manager
```typescript
interface SubscriptionManager {
  createSubscription(userId: string, planId: string): Promise<Subscription>
  processPayment(paymentData: StripePaymentData): Promise<PaymentResult>
  updateSubscriptionLimits(userId: string): Promise<void>
  handleWebhook(webhookData: StripeWebhook): Promise<void>
}

interface SubscriptionPlan {
  id: string
  name: 'free' | 'pro' | 'premium'
  price: number
  appLimit: number
  features: string[]
}
```

**Responsabilidades:**
- Gestión de planes de suscripción
- Procesamiento de pagos con Stripe
- Control de límites por usuario

### Interface Contracts

#### REST API Endpoints
```typescript
// App Management
POST /api/apps - Create single app
POST /api/apps/batch - Create multiple apps
GET /api/apps - List user apps
GET /api/apps/:id - Get app details
PUT /api/apps/:id - Update app
DELETE /api/apps/:id - Delete app

// Build Management
POST /api/builds/:appId - Trigger build
GET /api/builds/:buildId/status - Get build status
GET /api/builds/:buildId/download - Download APK

// Subscription Management
GET /api/subscription - Get current subscription
POST /api/subscription/upgrade - Upgrade plan
POST /api/subscription/cancel - Cancel subscription
POST /api/webhooks/stripe - Stripe webhook handler

// Analytics
GET /api/analytics/dashboard - Dashboard metrics
GET /api/analytics/revenue - Revenue data
```

#### WebSocket Events
```typescript
// Real-time updates
'app:created' - New app generated
'build:started' - Build process initiated
'build:completed' - Build finished
'build:failed' - Build error
'publication:started' - Publication initiated
'publication:completed' - App published
'subscription:updated' - Plan changed
```

## Data Models

### Database Schema

#### Users Table
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    google_id VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    subscription_plan subscription_plan_enum DEFAULT 'free',
    subscription_status subscription_status_enum DEFAULT 'active',
    stripe_customer_id VARCHAR(255),
    app_limit INTEGER DEFAULT 3,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

#### Apps Table
```sql
CREATE TABLE apps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    package_name VARCHAR(255) UNIQUE NOT NULL,
    category app_category_enum NOT NULL,
    status app_status_enum DEFAULT 'created',
    config JSONB NOT NULL,
    ai_generated_content JSONB,
    build_id UUID,
    publication_status publication_status_enum DEFAULT 'not_published',
    play_store_url TEXT,
    estimated_revenue DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

#### Builds Table
```sql
CREATE TABLE builds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    app_id UUID REFERENCES apps(id) ON DELETE CASCADE,
    status build_status_enum DEFAULT 'queued',
    build_log TEXT,
    apk_url TEXT,
    apk_size BIGINT,
    build_duration INTEGER, -- seconds
    error_message TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP
);
```

#### Subscriptions Table
```sql
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    stripe_subscription_id VARCHAR(255) UNIQUE,
    plan_id VARCHAR(50) NOT NULL,
    status subscription_status_enum DEFAULT 'active',
    current_period_start TIMESTAMP,
    current_period_end TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

#### Enums
```sql
CREATE TYPE subscription_plan_enum AS ENUM ('free', 'pro', 'premium');
CREATE TYPE subscription_status_enum AS ENUM ('active', 'canceled', 'past_due', 'unpaid');
CREATE TYPE app_category_enum AS ENUM ('productivity', 'entertainment', 'education', 'lifestyle', 'business');
CREATE TYPE app_status_enum AS ENUM ('created', 'building', 'build_failed', 'ready', 'publishing', 'published', 'publish_failed');
CREATE TYPE build_status_enum AS ENUM ('queued', 'building', 'completed', 'failed');
CREATE TYPE publication_status_enum AS ENUM ('not_published', 'publishing', 'published', 'failed');
```

### Data Relationships

```mermaid
erDiagram
    USERS ||--o{ APPS : creates
    USERS ||--o{ SUBSCRIPTIONS : has
    APPS ||--o{ BUILDS : generates
    APPS {
        uuid id PK
        uuid user_id FK
        string name
        string package_name
        enum category
        enum status
        jsonb config
        jsonb ai_content
    }
    USERS {
        uuid id PK
        string google_id
        string email
        string name
        enum subscription_plan
        enum subscription_status
        integer app_limit
    }
    BUILDS {
        uuid id PK
        uuid app_id FK
        enum status
        text build_log
        text apk_url
        bigint apk_size
    }
    SUBSCRIPTIONS {
        uuid id PK
        uuid user_id FK
        string stripe_subscription_id
        string plan_id
        enum status
    }
```

### Configuration Data Models

#### App Configuration
```typescript
interface AppConfig {
  name: string
  category: AppCategory
  colors: {
    primary: string
    secondary: string
    background: string
    text: string
  }
  contentType: 'static' | 'dynamic' | 'ai_generated'
  monetization: {
    admob: {
      enabled: boolean
      bannerId?: string
      interstitialId?: string
    }
  }
  features: {
    pushNotifications: boolean
    analytics: boolean
    crashReporting: boolean
  }
}
```

#### Build Configuration
```typescript
interface BuildConfig {
  reactNativeVersion: string
  targetSdkVersion: number
  minSdkVersion: number
  buildType: 'debug' | 'release'
  signing: {
    keystore: string
    keystorePassword: string
    keyAlias: string
    keyPassword: string
  }
}
```
## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property Reflection

After analyzing all acceptance criteria, I identified several areas where properties can be consolidated to eliminate redundancy:

- **User Account Management**: Properties 1.2 and 1.4 can be combined into a comprehensive user session lifecycle property
- **Subscription Limits**: Properties 2.2, 2.4, 2.5, and 6.4 all relate to subscription limit enforcement and can be unified
- **App Generation**: Properties 4.3, 4.4, 4.5 all relate to successful app creation and can be combined
- **AI Content Generation**: Properties 5.1, 5.2, 5.3, 5.4 all test AI content generation and can be unified
- **Build Pipeline**: Properties 7.1, 7.3, 7.4, 7.5 all relate to build lifecycle and can be consolidated
- **AdMob Integration**: Properties 8.1, 8.2, 8.3, 8.4 all test AdMob integration and can be combined
- **Publication System**: Properties 9.1, 9.3, 9.4, 9.5 all relate to publication workflow and can be unified

### Property 1: User Account Lifecycle Management

*For any* valid Google OAuth token, the system should create a user account on first login and properly manage session lifecycle (creation, validation, invalidation on logout)

**Validates: Requirements 1.2, 1.4**

### Property 2: Subscription Limit Enforcement

*For any* user with a specific subscription plan, the system should enforce app creation limits, update limits immediately after plan changes, and downgrade to free plan when subscriptions expire

**Validates: Requirements 2.2, 2.4, 2.5, 6.4**

### Property 3: Form Validation Consistency

*For any* app creation form submission, the system should validate all required fields and reject invalid inputs while accepting valid configurations

**Validates: Requirements 4.2**

### Property 4: Complete App Generation Workflow

*For any* valid app configuration, the system should create a database record, generate AI content (description, keywords), and apply the appropriate template structure

**Validates: Requirements 4.3, 4.4, 4.5**

### Property 5: AI Content Generation Completeness

*For any* app creation request, the AI Content Engine should generate alternative names, descriptions, keywords, and content based on the specified category and content type, with fallback to default templates if AI generation fails

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5**

### Property 6: Batch Generation Access Control and Variation

*For any* user with Pro or Premium plan, batch generation should create multiple apps with varied configurations (names, colors, content) while respecting plan limits and queuing for sequential processing

**Validates: Requirements 6.1, 6.2, 6.3, 6.5**

### Property 7: Build Pipeline Lifecycle Management

*For any* app creation, the build pipeline should automatically trigger compilation, store successful APKs in storage, update app status to "Ready" on success, or mark as "Failed" with error logging on failure

**Validates: Requirements 7.1, 7.3, 7.4, 7.5**

### Property 8: AdMob Integration Completeness

*For any* generated app, the AdMob integrator should configure banner ads, interstitial ads, use the user's AdMob account ID, and implement fallback mechanisms for ad loading

**Validates: Requirements 8.1, 8.2, 8.3, 8.4**

### Property 9: Publication Workflow Management

*For any* user with Google Play Console credentials and ready APK, the publication system should create store listings with AI-generated content, upload both APK and metadata, or log errors and notify users on failure

**Validates: Requirements 9.1, 9.3, 9.4, 9.5**

### Property 10: Data Persistence Consistency

*For any* user account or app creation, the system should persist all required data (user account with subscription status, app metadata with build status) to the database

**Validates: Requirements 10.2, 10.3**

### Property 11: Payment Processing Workflow

*For any* payment webhook from Stripe, the subscription manager should update user subscription status and handle both successful payments and failures appropriately

**Validates: Requirements 11.3, 11.4, 11.5**

### Property 12: System Resource Management

*For any* build requests, the system should queue jobs to prevent resource exhaustion and enforce rate limiting on API endpoints

**Validates: Requirements 12.2, 12.3**

### Property 13: Configuration Round-Trip Integrity

*For any* valid App_Config object, parsing then printing then parsing should produce an equivalent object, and invalid configurations should return descriptive errors

**Validates: Requirements 13.1, 13.2, 13.3, 13.4**

### Property 14: Template Application Consistency

*For any* app generation request, the system should use App_Template to create consistent app structures

**Validates: Requirements 13.5**

### Property 15: Error Handling and Monitoring

*For any* system error, the system should log detailed error information, provide health checks for critical components, send alerts for critical errors, and implement graceful degradation when services are unavailable

**Validates: Requirements 14.1, 14.2, 14.3, 14.5**

### Property 16: Dashboard Data Consistency

*For any* user, the dashboard should display all their generated apps with current status

**Validates: Requirements 3.2**

## Error Handling

### Error Categories and Strategies

#### 1. User Input Errors
- **Validation Errors**: Invalid app configurations, missing required fields
- **Authorization Errors**: Insufficient permissions, expired sessions
- **Quota Errors**: Exceeding subscription limits

**Strategy**: Return descriptive error messages with HTTP 400 status codes and specific field validation details.

#### 2. External Service Errors
- **Google OAuth Failures**: Invalid tokens, service unavailable
- **Stripe Payment Failures**: Declined cards, webhook processing errors
- **Google Play API Errors**: Invalid credentials, upload failures
- **AI Service Errors**: API rate limits, generation failures

**Strategy**: Implement retry mechanisms with exponential backoff, fallback to default content, and graceful degradation.

#### 3. System Errors
- **Build Failures**: Compilation errors, resource exhaustion
- **Database Errors**: Connection failures, constraint violations
- **File Storage Errors**: Upload failures, insufficient space

**Strategy**: Log detailed error information, implement circuit breakers, and provide user-friendly error messages.

### Error Recovery Mechanisms

#### Automatic Retry Logic
```typescript
interface RetryConfig {
  maxAttempts: number
  baseDelay: number
  maxDelay: number
  backoffMultiplier: number
}

const retryConfigs = {
  externalAPI: { maxAttempts: 3, baseDelay: 1000, maxDelay: 10000, backoffMultiplier: 2 },
  buildProcess: { maxAttempts: 2, baseDelay: 5000, maxDelay: 30000, backoffMultiplier: 2 },
  fileUpload: { maxAttempts: 3, baseDelay: 2000, maxDelay: 15000, backoffMultiplier: 1.5 }
}
```

#### Circuit Breaker Pattern
- **Open State**: Stop calling failing service after threshold
- **Half-Open State**: Allow limited requests to test recovery
- **Closed State**: Normal operation when service is healthy

#### Fallback Strategies
- **AI Content Generation**: Use predefined templates when AI fails
- **Build Process**: Queue for retry during off-peak hours
- **Payment Processing**: Store failed attempts for manual review

## Testing Strategy

### Dual Testing Approach

The testing strategy combines unit tests for specific scenarios with property-based tests for comprehensive coverage:

#### Unit Testing Focus
- **Specific Examples**: Test concrete scenarios like Google OAuth flow, Stripe webhook handling
- **Edge Cases**: Empty inputs, malformed data, boundary conditions
- **Integration Points**: API endpoint responses, database operations, external service mocks
- **Error Conditions**: Network failures, invalid credentials, quota exceeded scenarios

#### Property-Based Testing Focus
- **Universal Properties**: Test behaviors that should hold across all valid inputs
- **Comprehensive Input Coverage**: Generate random valid configurations, user data, and system states
- **Invariant Validation**: Ensure system properties remain consistent across operations

### Property-Based Testing Configuration

**Testing Library**: Use `fast-check` for JavaScript/TypeScript property-based testing

**Test Configuration**:
- Minimum 100 iterations per property test
- Each test tagged with design document property reference
- Custom generators for domain-specific data (AppConfig, UserData, etc.)

**Example Property Test Structure**:
```typescript
// Feature: app-factory-pro, Property 4: Complete App Generation Workflow
test('app generation creates database record with AI content and template structure', () => {
  fc.assert(fc.property(
    appConfigGenerator(),
    async (config) => {
      const result = await appGenerator.generateSingleApp(config)
      
      // Verify database record created
      expect(await database.findApp(result.id)).toBeDefined()
      
      // Verify AI content generated
      expect(result.aiGeneratedContent.description).toBeTruthy()
      expect(result.aiGeneratedContent.keywords).toHaveLength.greaterThan(0)
      
      // Verify template structure applied
      expect(result.structure).toMatchTemplate(config.category)
    }
  ), { numRuns: 100 })
})
```

### Test Data Generators

**Custom Generators for Domain Objects**:
```typescript
const appConfigGenerator = () => fc.record({
  name: fc.string({ minLength: 1, maxLength: 50 }),
  category: fc.constantFrom('productivity', 'entertainment', 'education', 'lifestyle', 'business'),
  colors: fc.record({
    primary: fc.hexaString({ minLength: 6, maxLength: 6 }),
    secondary: fc.hexaString({ minLength: 6, maxLength: 6 }),
    background: fc.hexaString({ minLength: 6, maxLength: 6 }),
    text: fc.hexaString({ minLength: 6, maxLength: 6 })
  }),
  contentType: fc.constantFrom('static', 'dynamic', 'ai_generated'),
  monetizationMode: fc.constantFrom('admob', 'premium', 'freemium')
})

const userGenerator = () => fc.record({
  googleId: fc.string({ minLength: 10, maxLength: 30 }),
  email: fc.emailAddress(),
  name: fc.string({ minLength: 1, maxLength: 100 }),
  subscriptionPlan: fc.constantFrom('free', 'pro', 'premium')
})
```

### Integration Testing

**API Testing**: Test all REST endpoints with various input combinations
**Database Testing**: Verify data persistence and retrieval across all operations
**External Service Testing**: Mock external APIs (Google, Stripe, OpenAI) for reliable testing
**End-to-End Testing**: Complete user workflows from login to app publication

### Performance Testing

**Load Testing**: Simulate concurrent users creating apps
**Stress Testing**: Test system behavior under resource constraints
**Build Pipeline Testing**: Verify queue management under high load
**Database Performance**: Test query performance with large datasets

This comprehensive testing strategy ensures both functional correctness through property-based testing and practical reliability through targeted unit and integration tests.