import { z } from 'zod'

// Validation schema (same as in the API route)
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

describe('App Config Form Validation', () => {
  describe('Valid configurations', () => {
    it('should accept valid app configuration', () => {
      const validConfig = {
        name: 'Mi App Test',
        category: 'productivity' as const,
        colors: {
          primary: '#3B82F6',
          secondary: '#8B5CF6',
          background: '#FFFFFF',
          text: '#1F2937',
        },
        contentType: 'static' as const,
        monetization: {
          admob: {
            enabled: true,
          }
        }
      }

      const result = appConfigSchema.safeParse(validConfig)
      expect(result.success).toBe(true)
    })

    it('should accept all valid categories', () => {
      const categories = ['productivity', 'entertainment', 'education', 'lifestyle', 'business']
      
      categories.forEach(category => {
        const config = {
          name: 'Test App',
          category,
          colors: {
            primary: '#3B82F6',
            secondary: '#8B5CF6',
            background: '#FFFFFF',
            text: '#1F2937',
          },
          contentType: 'static' as const,
          monetization: { admob: { enabled: false } }
        }

        const result = appConfigSchema.safeParse(config)
        expect(result.success).toBe(true)
      })
    })

    it('should accept all valid content types', () => {
      const contentTypes = ['static', 'dynamic', 'ai_generated']
      
      contentTypes.forEach(contentType => {
        const config = {
          name: 'Test App',
          category: 'productivity' as const,
          colors: {
            primary: '#3B82F6',
            secondary: '#8B5CF6',
            background: '#FFFFFF',
            text: '#1F2937',
          },
          contentType,
          monetization: { admob: { enabled: false } }
        }

        const result = appConfigSchema.safeParse(config)
        expect(result.success).toBe(true)
      })
    })
  })

  describe('Invalid configurations', () => {
    it('should reject empty name', () => {
      const config = {
        name: '',
        category: 'productivity' as const,
        colors: {
          primary: '#3B82F6',
          secondary: '#8B5CF6',
          background: '#FFFFFF',
          text: '#1F2937',
        },
        contentType: 'static' as const,
        monetization: { admob: { enabled: false } }
      }

      const result = appConfigSchema.safeParse(config)
      expect(result.success).toBe(false)
    })

    it('should reject name longer than 50 characters', () => {
      const config = {
        name: 'A'.repeat(51),
        category: 'productivity' as const,
        colors: {
          primary: '#3B82F6',
          secondary: '#8B5CF6',
          background: '#FFFFFF',
          text: '#1F2937',
        },
        contentType: 'static' as const,
        monetization: { admob: { enabled: false } }
      }

      const result = appConfigSchema.safeParse(config)
      expect(result.success).toBe(false)
    })

    it('should reject invalid category', () => {
      const config = {
        name: 'Test App',
        category: 'invalid_category',
        colors: {
          primary: '#3B82F6',
          secondary: '#8B5CF6',
          background: '#FFFFFF',
          text: '#1F2937',
        },
        contentType: 'static' as const,
        monetization: { admob: { enabled: false } }
      }

      const result = appConfigSchema.safeParse(config)
      expect(result.success).toBe(false)
    })

    it('should reject invalid color format', () => {
      const config = {
        name: 'Test App',
        category: 'productivity' as const,
        colors: {
          primary: 'blue', // Invalid format
          secondary: '#8B5CF6',
          background: '#FFFFFF',
          text: '#1F2937',
        },
        contentType: 'static' as const,
        monetization: { admob: { enabled: false } }
      }

      const result = appConfigSchema.safeParse(config)
      expect(result.success).toBe(false)
    })

    it('should reject invalid content type', () => {
      const config = {
        name: 'Test App',
        category: 'productivity' as const,
        colors: {
          primary: '#3B82F6',
          secondary: '#8B5CF6',
          background: '#FFFFFF',
          text: '#1F2937',
        },
        contentType: 'invalid_type',
        monetization: { admob: { enabled: false } }
      }

      const result = appConfigSchema.safeParse(config)
      expect(result.success).toBe(false)
    })

    it('should reject missing required fields', () => {
      const config = {
        name: 'Test App',
        // Missing category
        colors: {
          primary: '#3B82F6',
          secondary: '#8B5CF6',
          background: '#FFFFFF',
          text: '#1F2937',
        },
        contentType: 'static' as const,
        monetization: { admob: { enabled: false } }
      }

      const result = appConfigSchema.safeParse(config)
      expect(result.success).toBe(false)
    })
  })
})
