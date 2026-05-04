import { redirect } from 'next/navigation'
import { getCurrentSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import DashboardLayout from '@/app/components/DashboardLayout'
import AppConfigForm from '@/app/components/AppConfigForm'

export default async function CreateAppPage() {
  // Check authentication
  const session = await getCurrentSession()
  
  if (!session?.user?.email) {
    redirect('/login')
  }

  // Fetch user data to check limits
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: {
      apps: true,
    },
  })

  if (!user) {
    redirect('/login')
  }

  // Check if user has reached their app limit
  const appLimitMap = {
    free: 3,
    pro: 20,
    premium: 999999,
  }

  const appLimit = appLimitMap[user.subscriptionPlan]
  const hasReachedLimit = user.apps.length >= appLimit

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">Crear Nueva Aplicación</h2>
          <p className="mt-2 text-gray-600">
            Configura tu aplicación móvil personalizada
          </p>
        </div>

        {hasReachedLimit ? (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-yellow-900 mb-2">
              Límite de Apps Alcanzado
            </h3>
            <p className="text-yellow-800 mb-4">
              Has alcanzado el límite de {appLimit} apps para tu plan {user.subscriptionPlan}.
              Actualiza tu plan para crear más aplicaciones.
            </p>
            <a
              href="/dashboard"
              className="inline-block px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors"
            >
              Volver al Dashboard
            </a>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
            <AppConfigForm />
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
