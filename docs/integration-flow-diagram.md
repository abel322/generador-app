# App Factory Pro - Integration Flow Diagrams

## Complete App Creation Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant Orchestrator
    participant AppGen as AppGenerator
    participant AI as AIContentEngine
    participant Build as BuildPipeline
    participant Pub as PublicationService
    participant Sub as SubscriptionManager
    participant DB as Database
    participant Events

    User->>Frontend: Fill app creation form
    Frontend->>API: POST /api/orchestrator
    API->>Orchestrator: createAppCompleteFlow()
    
    Note over Orchestrator: Step 1: Check Limits
    Orchestrator->>Sub: canCreateApp(userId)
    Sub->>DB: Query user & apps
    DB-->>Sub: User data
    Sub-->>Orchestrator: { allowed: true }
    
    Note over Orchestrator: Step 2: Generate App
    Orchestrator->>AppGen: generateSingleApp(config, userId)
    AppGen->>AI: generateAppName()
    AI-->>AppGen: Alternative names
    AppGen->>AI: generateDescription()
    AI-->>AppGen: Description
    AppGen->>AI: generateKeywords()
    AI-->>AppGen: Keywords
    AppGen->>DB: Create app record
    DB-->>AppGen: App created
    AppGen->>Events: emit('app:created')
    Events-->>Frontend: Real-time update
    AppGen-->>Orchestrator: App data
    
    Note over Orchestrator: Step 3: Build APK
    Orchestrator->>Build: queueBuild(appId)
    Build->>DB: Create build record
    Build->>Events: emit('build:started')
    Events-->>Frontend: Real-time update
    Build->>Build: Copy template
    Build->>Build: Replace placeholders
    Build->>Build: npm install
    Build->>Build: gradlew assembleRelease
    Build->>DB: Update build status
    Build->>Events: emit('build:completed')
    Events-->>Frontend: Real-time update
    Build-->>Orchestrator: Build complete
    
    Note over Orchestrator: Step 4: Publish (if autoPublish)
    Orchestrator->>Pub: createAndPublishListing()
    Pub->>AI: Generate store content
    AI-->>Pub: Store listing content
    Pub->>Pub: Create Fastlane config
    Pub->>Pub: Upload to Google Play
    Pub->>DB: Update publication status
    Pub->>Events: emit('publication:completed')
    Events-->>Frontend: Real-time update
    Pub-->>Orchestrator: Publication result
    
    Orchestrator-->>API: Complete result
    API-->>Frontend: Success response
    Frontend-->>User: Show success message
```

## Batch Generation Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant Orchestrator
    participant Batch as BatchGenerator
    participant AppGen as AppGenerator
    participant Build as BuildPipeline
    participant Sub as SubscriptionManager
    participant DB as Database
    participant Events

    User->>Frontend: Click "Batch Generate"
    Frontend->>API: POST /api/orchestrator/batch
    API->>Orchestrator: createBatchCompleteFlow()
    
    Note over Orchestrator: Step 1: Verify Subscription
    Orchestrator->>Sub: getUserSubscription(userId)
    Sub->>DB: Query subscription
    DB-->>Sub: Pro/Premium plan
    Sub-->>Orchestrator: Subscription data
    
    Note over Orchestrator: Step 2: Generate Apps
    Orchestrator->>Batch: generateBatch(config)
    
    loop For each app (up to limit)
        Batch->>Sub: canCreateApp(userId)
        Sub-->>Batch: { allowed: true }
        Batch->>AppGen: generateSingleApp()
        AppGen->>DB: Create app
        AppGen->>Events: emit('app:created')
        Events-->>Frontend: Real-time update
        AppGen-->>Batch: App created
    end
    
    Batch-->>Orchestrator: Apps array
    
    Note over Orchestrator: Step 3: Queue Builds
    loop For each app
        Orchestrator->>Build: queueBuild(appId, priority=1)
        Build->>DB: Create build record
        Build->>Events: emit('build:started')
        Events-->>Frontend: Real-time update
    end
    
    Note over Build: Builds process sequentially
    
    Orchestrator-->>API: Batch result
    API-->>Frontend: Success response
    Frontend-->>User: Show batch summary
```

## Error Handling Flow

```mermaid
flowchart TD
    Start[Start Operation] --> CheckLimits{Check Subscription Limits}
    CheckLimits -->|Limit Reached| Error1[Return Error: Limit Reached]
    CheckLimits -->|OK| GenerateApp[Generate App]
    
    GenerateApp --> AppSuccess{App Created?}
    AppSuccess -->|No| Error2[Return Error: Generation Failed]
    AppSuccess -->|Yes| QueueBuild[Queue Build]
    
    QueueBuild --> BuildSuccess{Build Completed?}
    BuildSuccess -->|Failed| LogError1[Log Error]
    LogError1 --> RetryBuild{Retry Count < 2?}
    RetryBuild -->|Yes| QueueBuild
    RetryBuild -->|No| MarkFailed[Mark Build Failed]
    MarkFailed --> ReturnPartial1[Return Partial Success]
    
    BuildSuccess -->|Success| AutoPublish{Auto-Publish?}
    AutoPublish -->|No| ReturnSuccess1[Return Success]
    AutoPublish -->|Yes| CheckCredentials{Google Play Credentials?}
    
    CheckCredentials -->|No| Error3[Return Error: No Credentials]
    CheckCredentials -->|Yes| Publish[Publish to Play Store]
    
    Publish --> PubSuccess{Published?}
    PubSuccess -->|Failed| LogError2[Log Error]
    LogError2 --> SendAlert[Send Alert]
    SendAlert --> ReturnPartial2[Return Partial Success]
    
    PubSuccess -->|Success| ReturnSuccess2[Return Complete Success]
    
    Error1 --> End[End]
    Error2 --> Rollback[Rollback App Creation]
    Rollback --> End
    Error3 --> End
    ReturnPartial1 --> End
    ReturnPartial2 --> End
    ReturnSuccess1 --> End
    ReturnSuccess2 --> End
```

## Subscription Limit Enforcement

```mermaid
flowchart TD
    Start[User Action: Create App] --> GetUser[Get User from DB]
    GetUser --> GetApps[Count User's Apps]
    GetApps --> CheckPlan{Check Plan}
    
    CheckPlan -->|Free| CheckFree{Apps < 3?}
    CheckPlan -->|Pro| CheckPro{Apps < 20?}
    CheckPlan -->|Premium| AllowUnlimited[Allow: Unlimited]
    
    CheckFree -->|Yes| Allow1[Allow Creation]
    CheckFree -->|No| Deny1[Deny: Upgrade to Pro]
    
    CheckPro -->|Yes| Allow2[Allow Creation]
    CheckPro -->|No| Deny2[Deny: Upgrade to Premium]
    
    Allow1 --> CreateApp[Create App]
    Allow2 --> CreateApp
    AllowUnlimited --> CreateApp
    
    CreateApp --> IncrementCount[Increment App Count]
    IncrementCount --> Success[Success]
    
    Deny1 --> ShowUpgrade[Show Upgrade Options]
    Deny2 --> ShowUpgrade
    ShowUpgrade --> End[End]
    Success --> End
```

## Real-time Event Flow

```mermaid
sequenceDiagram
    participant Backend
    participant EventEmitter
    participant Frontend
    participant Dashboard

    Note over Backend: App Created
    Backend->>EventEmitter: emit('app:created', data)
    EventEmitter->>Frontend: WebSocket event
    Frontend->>Dashboard: Update app list
    Dashboard->>Dashboard: Show new app
    
    Note over Backend: Build Started
    Backend->>EventEmitter: emit('build:started', data)
    EventEmitter->>Frontend: WebSocket event
    Frontend->>Dashboard: Update app status
    Dashboard->>Dashboard: Show "Building..."
    
    Note over Backend: Build Completed
    Backend->>EventEmitter: emit('build:completed', data)
    EventEmitter->>Frontend: WebSocket event
    Frontend->>Dashboard: Update app status
    Dashboard->>Dashboard: Show "Ready"
    
    Note over Backend: Publication Completed
    Backend->>EventEmitter: emit('publication:completed', data)
    EventEmitter->>Frontend: WebSocket event
    Frontend->>Dashboard: Update app status
    Dashboard->>Dashboard: Show "Published" + Play Store link
```

## Health Check Flow

```mermaid
flowchart TD
    Start[GET /api/health] --> CheckDB[Check Database]
    CheckDB --> DBOk{DB Connected?}
    
    DBOk -->|Yes| DBHealthy[DB: Healthy]
    DBOk -->|No| DBUnhealthy[DB: Unhealthy]
    
    DBHealthy --> CheckQueue[Check Build Queue]
    DBUnhealthy --> CheckQueue
    
    CheckQueue --> QueueStats[Get Queue Stats]
    QueueStats --> QueueOk{Failed < 10?}
    
    QueueOk -->|Yes| QueueHealthy[Queue: Healthy]
    QueueOk -->|No| QueueDegraded[Queue: Degraded]
    
    QueueHealthy --> CheckGPlay[Check Google Play]
    QueueDegraded --> CheckGPlay
    
    CheckGPlay --> GPlayAuth{Credentials Valid?}
    
    GPlayAuth -->|Yes| GPlayHealthy[GPlay: Healthy]
    GPlayAuth -->|No| GPlayDegraded[GPlay: Degraded]
    
    GPlayHealthy --> Aggregate[Aggregate Status]
    GPlayDegraded --> Aggregate
    
    Aggregate --> AnyUnhealthy{Any Unhealthy?}
    AnyUnhealthy -->|Yes| StatusUnhealthy[Status: Unhealthy]
    AnyUnhealthy -->|No| AnyDegraded{Any Degraded?}
    
    AnyDegraded -->|Yes| StatusDegraded[Status: Degraded]
    AnyDegraded -->|No| StatusHealthy[Status: Healthy]
    
    StatusUnhealthy --> Return503[Return 503]
    StatusDegraded --> Return200[Return 200]
    StatusHealthy --> Return200
    
    Return503 --> End[End]
    Return200 --> End
```

## Component Integration Map

```mermaid
graph TB
    subgraph "Frontend Layer"
        UI[Next.js UI]
        Dashboard[Dashboard]
        Forms[Forms]
    end
    
    subgraph "API Layer"
        APIRoutes[API Routes]
        Auth[NextAuth]
        Middleware[Middleware]
    end
    
    subgraph "Orchestration Layer"
        Orchestrator[AppOrchestrator]
    end
    
    subgraph "Service Layer"
        AppGen[AppGenerator]
        AI[AIContentEngine]
        Build[BuildPipeline]
        Pub[PublicationService]
        Batch[BatchGenerator]
        Sub[SubscriptionManager]
    end
    
    subgraph "Infrastructure Layer"
        DB[(PostgreSQL)]
        Events[Event System]
        Logger[Logger]
        Alerts[Alert Service]
    end
    
    subgraph "External Services"
        OpenAI[OpenAI API]
        Stripe[Stripe API]
        GooglePlay[Google Play API]
    end
    
    UI --> APIRoutes
    Dashboard --> APIRoutes
    Forms --> APIRoutes
    
    APIRoutes --> Auth
    APIRoutes --> Orchestrator
    
    Orchestrator --> AppGen
    Orchestrator --> Build
    Orchestrator --> Pub
    Orchestrator --> Batch
    Orchestrator --> Sub
    
    AppGen --> AI
    AppGen --> Sub
    Batch --> AppGen
    
    AppGen --> DB
    Build --> DB
    Pub --> DB
    Sub --> DB
    
    AppGen --> Events
    Build --> Events
    Pub --> Events
    
    Orchestrator --> Logger
    Orchestrator --> Alerts
    
    AI --> OpenAI
    Sub --> Stripe
    Pub --> GooglePlay
    
    Events --> UI
```

## Legend

- **Solid Lines**: Synchronous calls
- **Dashed Lines**: Asynchronous events
- **Diamonds**: Decision points
- **Rectangles**: Processes
- **Cylinders**: Data stores
- **Actors**: Users/External systems
