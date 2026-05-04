'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { z } from 'zod'

// Validation schema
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

type AppConfigFormData = z.infer<typeof appConfigSchema>

interface FormErrors {
  [key: string]: string
}

export default function AppConfigForm() {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [formData, setFormData] = useState<AppConfigFormData>({
    name: '',
    category: 'productivity',
    colors: {
      primary: '#3B82F6',
      secondary: '#8B5CF6',
      background: '#FFFFFF',
      text: '#1F2937',
    },
    contentType: 'static',
    monetization: {
      admob: {
        enabled: false,
      }
    }
  })

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => {
      const keys = field.split('.')
      if (keys.length === 1) {
        return { ...prev, [field]: value }
      }
      
      // Handle nested fields
      const newData = { ...prev }
      let current: any = newData
      for (let i = 0; i < keys.length - 1; i++) {
        current[keys[i]] = { ...current[keys[i]] }
        current = current[keys[i]]
      }
      current[keys[keys.length - 1]] = value
      return newData
    })
    
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})
    
    // Client-side validation
    const result = appConfigSchema.safeParse(formData)
    
    if (!result.success) {
      const newErrors: FormErrors = {}
      result.error.errors.forEach(err => {
        const path = err.path.join('.')
        newErrors[path] = err.message
      })
      setErrors(newErrors)
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch('/api/apps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      const data = await response.json()

      if (!response.ok) {
        if (data.errors) {
          setErrors(data.errors)
        } else {
          setErrors({ submit: data.error || 'Error al crear la aplicación' })
        }
        return
      }

      // Success - redirect to dashboard
      router.push('/dashboard')
    } catch (error) {
      setErrors({ submit: 'Error de conexión. Intenta nuevamente.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* App Name */}
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
          Nombre de la App *
        </label>
        <input
          type="text"
          id="name"
          value={formData.name}
          onChange={(e) => handleInputChange('name', e.target.value)}
          className={`w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
            errors.name ? 'border-red-500' : 'border-gray-300'
          }`}
          placeholder="Mi App Increíble"
        />
        {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
      </div>

      {/* Category */}
      <div>
        <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
          Categoría *
        </label>
        <select
          id="category"
          value={formData.category}
          onChange={(e) => handleInputChange('category', e.target.value)}
          className={`w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
            errors.category ? 'border-red-500' : 'border-gray-300'
          }`}
        >
          <option value="productivity">Productividad</option>
          <option value="entertainment">Entretenimiento</option>
          <option value="education">Educación</option>
          <option value="lifestyle">Estilo de Vida</option>
          <option value="business">Negocios</option>
        </select>
        {errors.category && <p className="mt-1 text-sm text-red-600">{errors.category}</p>}
      </div>

      {/* Colors */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">
          Colores de la App *
        </label>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="color-primary" className="block text-xs text-gray-600 mb-1">
              Color Primario
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                id="color-primary"
                value={formData.colors.primary}
                onChange={(e) => handleInputChange('colors.primary', e.target.value)}
                className="h-10 w-16 rounded border border-gray-300 cursor-pointer"
              />
              <input
                type="text"
                value={formData.colors.primary}
                onChange={(e) => handleInputChange('colors.primary', e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                placeholder="#3B82F6"
              />
            </div>
            {errors['colors.primary'] && <p className="mt-1 text-xs text-red-600">{errors['colors.primary']}</p>}
          </div>

          <div>
            <label htmlFor="color-secondary" className="block text-xs text-gray-600 mb-1">
              Color Secundario
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                id="color-secondary"
                value={formData.colors.secondary}
                onChange={(e) => handleInputChange('colors.secondary', e.target.value)}
                className="h-10 w-16 rounded border border-gray-300 cursor-pointer"
              />
              <input
                type="text"
                value={formData.colors.secondary}
                onChange={(e) => handleInputChange('colors.secondary', e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                placeholder="#8B5CF6"
              />
            </div>
            {errors['colors.secondary'] && <p className="mt-1 text-xs text-red-600">{errors['colors.secondary']}</p>}
          </div>

          <div>
            <label htmlFor="color-background" className="block text-xs text-gray-600 mb-1">
              Color de Fondo
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                id="color-background"
                value={formData.colors.background}
                onChange={(e) => handleInputChange('colors.background', e.target.value)}
                className="h-10 w-16 rounded border border-gray-300 cursor-pointer"
              />
              <input
                type="text"
                value={formData.colors.background}
                onChange={(e) => handleInputChange('colors.background', e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                placeholder="#FFFFFF"
              />
            </div>
            {errors['colors.background'] && <p className="mt-1 text-xs text-red-600">{errors['colors.background']}</p>}
          </div>

          <div>
            <label htmlFor="color-text" className="block text-xs text-gray-600 mb-1">
              Color de Texto
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                id="color-text"
                value={formData.colors.text}
                onChange={(e) => handleInputChange('colors.text', e.target.value)}
                className="h-10 w-16 rounded border border-gray-300 cursor-pointer"
              />
              <input
                type="text"
                value={formData.colors.text}
                onChange={(e) => handleInputChange('colors.text', e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                placeholder="#1F2937"
              />
            </div>
            {errors['colors.text'] && <p className="mt-1 text-xs text-red-600">{errors['colors.text']}</p>}
          </div>
        </div>
      </div>

      {/* Content Type */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">
          Tipo de Contenido *
        </label>
        <div className="space-y-2">
          <label className="flex items-center">
            <input
              type="radio"
              name="contentType"
              value="static"
              checked={formData.contentType === 'static'}
              onChange={(e) => handleInputChange('contentType', e.target.value)}
              className="mr-2"
            />
            <span className="text-sm">Estático - Contenido fijo predefinido</span>
          </label>
          <label className="flex items-center">
            <input
              type="radio"
              name="contentType"
              value="dynamic"
              checked={formData.contentType === 'dynamic'}
              onChange={(e) => handleInputChange('contentType', e.target.value)}
              className="mr-2"
            />
            <span className="text-sm">Dinámico - Contenido que cambia</span>
          </label>
          <label className="flex items-center">
            <input
              type="radio"
              name="contentType"
              value="ai_generated"
              checked={formData.contentType === 'ai_generated'}
              onChange={(e) => handleInputChange('contentType', e.target.value)}
              className="mr-2"
            />
            <span className="text-sm">Generado por IA - Contenido automático</span>
          </label>
        </div>
        {errors.contentType && <p className="mt-1 text-sm text-red-600">{errors.contentType}</p>}
      </div>

      {/* Monetization */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">
          Monetización
        </label>
        <label className="flex items-center">
          <input
            type="checkbox"
            checked={formData.monetization.admob.enabled}
            onChange={(e) => handleInputChange('monetization.admob.enabled', e.target.checked)}
            className="mr-2"
          />
          <span className="text-sm">Habilitar AdMob (anuncios)</span>
        </label>
      </div>

      {/* Submit Error */}
      {errors.submit && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-sm text-red-600">{errors.submit}</p>
        </div>
      )}

      {/* Submit Button */}
      <div className="flex gap-4">
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex-1 px-6 py-3 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Creando...' : 'Crear Aplicación'}
        </button>
        <button
          type="button"
          onClick={() => router.push('/dashboard')}
          className="px-6 py-3 bg-white text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors font-medium"
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}
