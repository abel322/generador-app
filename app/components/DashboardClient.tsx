'use client'

import { useState, useCallback } from 'react'
import { useRealtimeUpdates } from '@/app/hooks/useRealtimeUpdates'
import AppList from './AppList'
import MetricCard from './MetricCard'
import SubscriptionInfo from './SubscriptionInfo'
import BatchGenerationModal from './BatchGenerationModal'

interface App {
  id: string
  name: string
  category: string
  status: string
  createdAt: string
  estimatedRevenue?: number
}

interface User {
  name: string
  subscriptionPlan: 'free' | 'pro' | 'premium'
}

interface DashboardClientProps {
  initialApps: App[]
  user: User
  totalRevenue: number
  publishedApps: number
  appLimit: number
}

// Icons as SVG components
const AppIcon = () => (
  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
  </svg>
)

const RevenueIcon = () => (
  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
)

const StatusIcon = () => (
  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
)

export default function DashboardClient({
  initialApps,
  user,
  totalRevenue: initialRevenue,
  publishedApps: initialPublishedApps,
  appLimit,
}: DashboardClientProps) {
  const [apps, setApps] = useState<App[]>(initialApps)
  const [totalRevenue, setTotalRevenue] = useState(initialRevenue)
  const [publishedApps, setPublishedApps] = useState(initialPublishedApps)
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false)

  // Update app status in real-time
  const updateAppStatus = useCallback((appId: string, status: string, data?: any) => {
    setApps(prevApps => {
      const updatedApps = prevApps.map(app => {
        if (app.id === appId) {
          return { ...app, status, ...data }
        }
        return app
      })
      
      // Recalculate metrics
      const newPublishedApps = updatedApps.filter(app => app.status === 'published').length
      const newTotalRevenue = updatedApps.reduce((sum, app) => sum + (app.estimatedRevenue || 0), 0)
      
      setPublishedApps(newPublishedApps)
      setTotalRevenue(newTotalRevenue)
      
      return updatedApps
    })
  }, [])

  // Add new app to the list
  const addApp = useCallback((newApp: App) => {
    setApps(prevApps => [newApp, ...prevApps])
  }, [])

  // Setup real-time event handlers
  useRealtimeUpdates({
    onAppCreated: (event) => {
      if (event.data?.app) {
        addApp(event.data.app)
      }
    },
    onBuildStarted: (event) => {
      updateAppStatus(event.appId, 'building')
    },
    onBuildCompleted: (event) => {
      updateAppStatus(event.appId, 'ready', event.data)
    },
    onBuildFailed: (event) => {
      updateAppStatus(event.appId, 'build_failed', event.data)
    },
    onPublicationStarted: (event) => {
      updateAppStatus(event.appId, 'publishing')
    },
    onPublicationCompleted: (event) => {
      updateAppStatus(event.appId, 'published', event.data)
    },
  })

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h2 className="text-3xl font-bold text-gray-900">Dashboard</h2>
        <p className="mt-2 text-gray-600">
          Bienvenido de nuevo, {user.name}
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <MetricCard
          title="Apps Creadas"
          value={apps.length}
          icon={<AppIcon />}
          subtitle={`Límite: ${appLimit === 999999 ? 'Ilimitado' : appLimit}`}
        />
        <MetricCard
          title="Ingresos Estimados"
          value={`${totalRevenue.toFixed(2)}`}
          icon={<RevenueIcon />}
          subtitle="Total acumulado"
        />
        <MetricCard
          title="Apps Publicadas"
          value={publishedApps}
          icon={<StatusIcon />}
          subtitle={`${apps.length - publishedApps} en proceso`}
        />
      </div>

      {/* Subscription and Apps Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subscription Info */}
        <div className="lg:col-span-1">
          <SubscriptionInfo
            plan={user.subscriptionPlan}
            appsCreated={apps.length}
            appLimit={appLimit}
          />
        </div>

        {/* Quick Actions */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Acciones Rápidas</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a
                href="/create-app"
                className="px-4 py-3 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors font-medium text-center"
              >
                Crear Nueva App
              </a>
              <button 
                onClick={() => setIsBatchModalOpen(true)}
                className="px-4 py-3 bg-white text-primary-600 border-2 border-primary-600 rounded-md hover:bg-primary-50 transition-colors font-medium"
              >
                Generación en Lote
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Apps List */}
      <div>
        <h3 className="text-xl font-semibold text-gray-900 mb-4">Mis Aplicaciones</h3>
        <AppList apps={apps} />
      </div>

      {/* Batch Generation Modal */}
      <BatchGenerationModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        userPlan={user.subscriptionPlan}
      />
    </div>
  )
}