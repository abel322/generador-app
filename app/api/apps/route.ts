import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { AppGeneratorService } from '@/services/app-generator'
import { BuildPipelineService } from '@/services/build-pipeline'
import { appCreationRateLimiter } from '@/lib/rate-limiter'
import { applyRateLimit } from '@/lib/rate-limit-middleware'

// Validation schema (server-side)
const appConfigSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido').max(50, 'El nombre debe tener máximo 50 caracteres'),
  category: z.enum(['productivity', 'entertainment', 'education', 'lifestyle', 'business'], {
    errorMap: () => ({ message: 'Selecciona una categoría válida' })
  }),
  colors: z.object({
    primary: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color primario inválido'),
    secondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color secundario inválido'),
    background: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color de fondo inválido'),
    text: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color de texto inválido'),
  }),
  contentType: z.enum(['static', 'dynamic', 'ai_generated'], {
    errorMap: () => ({ message: 'Selecciona un tipo de contenido válido' })
  }),
  monetization: z.object({
    admob: z.object({
      enabled: z.boolean(),
    })
  })
})

export async function GET() {
  return NextResponse.json({ message: 'Apps API endpoint' })
}

export async function POST(request: Request) {
  try {
    // Check authentication
    const session = await getCurrentSession()
    
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      )
    }

    // Get user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { apps: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'Usuario no encontrado' },
        { status: 404 }
      )
    }

    // Apply rate limiting (Requirement 12.3)
    const rateLimitResponse = await applyRateLimit(
      request as any,
      appCreationRateLimiter,
      user.id
    )
    
    if (rateLimitResponse) {
      return rateLimitResponse
    }

    // Check app limit
    const appLimitMap = {
      free: 3,
      pro: 20,
      premium: 999999,
    }

    const appLimit = appLimitMap[user.subscriptionPlan]
    if (user.apps.length >= appLimit) {
      return NextResponse.json(
        { error: 'Has alcanzado el límite de apps para tu plan' },
        { status: 403 }
      )
    }

    // Parse and validate request body
    const body = await request.json()
    const result = appConfigSchema.safeParse(body)

    if (!result.success) {
      const errors: { [key: string]: string } = {}
      result.error.errors.forEach(err => {
        const path = err.path.join('.')
        errors[path] = err.message
      })
      return NextResponse.json(
        { error: 'Validación fallida', errors },
        { status: 400 }
      )
    }

    const validatedData = result.data

    // Create app config object
    const appConfig = {
      name: validatedData.name,
      category: validatedData.category,
      colors: validatedData.colors,
      contentType: validatedData.contentType,
      monetization: validatedData.monetization,
      features: {
        pushNotifications: false,
        analytics: true,
        crashReporting: true,
      }
    }

    // Use AppGeneratorService to create the app
    const appGenerator = new AppGeneratorService()
    const generatedApp = await appGenerator.generateSingleApp(appConfig, user.id)

    // Automatically trigger build pipeline (Requirement 7.1)
    const buildService = new BuildPipelineService()
    const buildJob = await buildService.queueBuild(generatedApp.id)

    return NextResponse.json({
      success: true,
      app: {
        id: generatedApp.id,
        name: generatedApp.name,
        category: generatedApp.category,
        status: generatedApp.status,
        packageName: generatedApp.packageName,
        aiGeneratedContent: generatedApp.aiGeneratedContent,
        createdAt: generatedApp.createdAt.toISOString(),
      },
      build: {
        id: buildJob.id,
        status: buildJob.status,
      }
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating app:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
