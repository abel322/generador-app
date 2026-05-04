'use client'

import { useEffect, useState } from 'react'

interface RevenueData {
  totalApps: number
  totalMonthlyRevenue: number
  totalDailyRevenue: number
  apps: Array<{
    appId: string
    appName: string
    status: string
    estimatedMonthlyRevenue: number
    estimatedDailyRevenue: number
    daysLive: number
    estimatedDAU: number
  }>
}

/**
 * RevenueMetrics Component
 * Displays estimated AdMob revenue from all user's apps
 * Validates: Requirement 8.5 - Display estimated AdMob revenue
 */
export default function RevenueMetrics() {
  const [revenueData, setRevenueData] = useState<RevenueData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchRevenueData()
  }, [])

  const fetchRevenueData = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/analytics/revenue')
      
      if (!response.ok) {
        throw new Error('Failed to fetch revenue data')
      }

      const data = await response.json()
      setRevenueData(data)
      setError(null)
    } catch (err) {
      console.error('Error fetching revenue data:', err)
      setError('No se pudieron cargar los datos de ingresos')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-8 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <p className="text-red-600 text-sm">{error}</p>
      </div>
    )
  }

  if (!revenueData || revenueData.totalApps === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          Ingresos Estimados de AdMob
        </h3>
        <p className="text-gray-600 text-sm">
          Crea y publica apps para comenzar a generar ingresos
        </p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">
        Ingresos Estimados de AdMob
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-green-50 rounded-lg p-4">
          <p className="text-sm text-green-600 font-medium mb-1">Ingresos Diarios</p>
          <p className="text-2xl font-bold text-green-700">
            ${revenueData.totalDailyRevenue.toFixed(2)}
          </p>
        </div>

        <div className="bg-blue-50 rounded-lg p-4">
          <p className="text-sm text-blue-600 font-medium mb-1">Ingresos Mensuales</p>
          <p className="text-2xl font-bold text-blue-700">
            ${revenueData.totalMonthlyRevenue.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="border-t border-gray-200 pt-4">
        <h4 className="text-sm font-semibold text-gray-700 mb-3">
          Desglose por App ({revenueData.totalApps} apps)
        </h4>
        
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {revenueData.apps.map((app) => (
            <div
              key={app.appId}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {app.appName}
                </p>
                <p className="text-xs text-gray-500">
                  {app.estimatedDAU} DAU · {app.daysLive} días activo
                </p>
              </div>
              <div className="text-right ml-4">
                <p className="text-sm font-semibold text-gray-900">
                  ${app.estimatedMonthlyRevenue.toFixed(2)}/mes
                </p>
                <p className="text-xs text-gray-500">
                  ${app.estimatedDailyRevenue.toFixed(2)}/día
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-gray-200">
        <p className="text-xs text-gray-500">
          * Estimaciones basadas en promedios de la industria. Los ingresos reales pueden variar.
        </p>
      </div>
    </div>
  )
}
