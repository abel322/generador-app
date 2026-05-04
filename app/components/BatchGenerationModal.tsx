'use client'

import { useState, useEffect } from 'react'

interface BatchGenerationModalProps {
  isOpen: boolean
  onClose: () => void
  userPlan: 'free' | 'pro' | 'premium'
}

export default function BatchGenerationModal({ isOpen, onClose, userPlan }: BatchGenerationModalProps) {
  const [category, setCategory] = useState<string>('')
  const [count, setCount] = useState<number>(20)
  const [isLoading, setIsLoading] = useState(false)
  const [quota, setQuota] = useState<{ available: boolean; maxApps: number; reason?: string } | null>(null)
  const [result, setResult] = useState<{ success: boolean; appsCreated: number; errors?: string[] } | null>(null)

  // Fetch quota when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchQuota()
      setResult(null)
    }
  }, [isOpen])

  const fetchQuota = async () => {
    try {
      const response = await fetch('/api/apps/batch')
      const data = await response.json()
      setQuota(data)
      
      // Adjust count if it exceeds quota
      if (data.available && data.maxApps < count) {
        setCount(data.maxApps)
      }
    } catch (error) {
      console.error('Error fetching quota:', error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!quota?.available) {
      return
    }

    setIsLoading(true)
    setResult(null)

    try {
      const response = await fetch('/api/apps/batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          category: category || undefined,
          count,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setResult({
          success: data.success,
          appsCreated: data.appsCreated,
          errors: data.errors,
        })
        
        // Refresh page after successful batch generation
        if (data.success) {
          setTimeout(() => {
            window.location.reload()
          }, 3000)
        }
      } else {
        setResult({
          success: false,
          appsCreated: 0,
          errors: [data.error || 'Error generating apps'],
        })
      }
    } catch (error) {
      setResult({
        success: false,
        appsCreated: 0,
        errors: ['Network error. Please try again.'],
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) return null

  // Show upgrade message for free users
  if (userPlan === 'free') {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Generación en Lote</h2>
          <p className="text-gray-600 mb-6">
            La generación en lote está disponible solo para usuarios Pro y Premium.
          </p>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors"
            >
              Cerrar
            </button>
            <a
              href="/api/subscription/upgrade"
              className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors text-center"
            >
              Actualizar Plan
            </a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Generación en Lote</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Quota Information */}
        {quota && (
          <div className={`mb-6 p-4 rounded-lg ${quota.available ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
            {quota.available ? (
              <p className="text-green-800">
                Puedes generar hasta <strong>{quota.maxApps}</strong> apps en este lote.
              </p>
            ) : (
              <p className="text-red-800">{quota.reason}</p>
            )}
          </div>
        )}

        {/* Result Message */}
        {result && (
          <div className={`mb-6 p-4 rounded-lg ${result.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
            {result.success ? (
              <>
                <p className="text-green-800 font-semibold mb-2">
                  ¡Éxito! Se crearon {result.appsCreated} aplicaciones.
                </p>
                <p className="text-green-700 text-sm">
                  La página se actualizará automáticamente...
                </p>
              </>
            ) : (
              <>
                <p className="text-red-800 font-semibold mb-2">Error en la generación</p>
                {result.errors && result.errors.map((error, index) => (
                  <p key={index} className="text-red-700 text-sm">{error}</p>
                ))}
              </>
            )}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
              Categoría (opcional)
            </label>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              disabled={isLoading}
            >
              <option value="">Todas las categorías (variadas)</option>
              <option value="productivity">Productividad</option>
              <option value="entertainment">Entretenimiento</option>
              <option value="education">Educación</option>
              <option value="lifestyle">Estilo de vida</option>
              <option value="business">Negocios</option>
            </select>
            <p className="mt-1 text-sm text-gray-500">
              Si no seleccionas una categoría, se generarán apps de diferentes categorías.
            </p>
          </div>

          <div>
            <label htmlFor="count" className="block text-sm font-medium text-gray-700 mb-2">
              Cantidad de apps
            </label>
            <input
              type="number"
              id="count"
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value) || 1)}
              min={1}
              max={quota?.maxApps || 100}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              disabled={isLoading}
            />
            <p className="mt-1 text-sm text-gray-500">
              Cada app tendrá un nombre, colores y contenido únicos.
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-semibold text-blue-900 mb-2">¿Qué incluye la generación en lote?</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Nombres únicos para cada app</li>
              <li>• Paletas de colores variadas</li>
              <li>• Diferentes tipos de contenido</li>
              <li>• Integración automática de AdMob</li>
              <li>• Respeta los límites de tu plan</li>
            </ul>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors"
              disabled={isLoading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              disabled={isLoading || !quota?.available}
            >
              {isLoading ? 'Generando...' : `Generar ${count} Apps`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
