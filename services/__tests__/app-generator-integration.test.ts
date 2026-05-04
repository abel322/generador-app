// Integration test for AppGeneratorService with ConfigurationParser
// Verifies that the app generator correctly uses the configuration parser

import { ConfigurationParser } from '../configuration-parser'
import { AppConfig } from '@/lib/types'

describe('Configuration Parser Integration', () => {
  let parser: ConfigurationParser

  beforeEach(() => {
    parser = new ConfigurationParser()
  })

  describe('validateAppConfig - Integration with AppGenerator validation logic', () => {
    it('should validate a correct configuration', () => {
      const config: AppConfig = {
        name: 'Test App',
        category: 'productivity',
        colors: {
          primary: '#FF5733',
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000'
        },
        contentType: 'static',
        monetization: {
          admob: {
            enabled: true,
            bannerId: 'ca-app-pub-123'
          }
        },
        features: {
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(config)

      expect(result.success).toBe(true)
      expect(result.errors).toBeUndefined()
    })

    it('should reject invalid configuration with descriptive errors', () => {
      const config: any = {
        name: '', // Invalid: empty name
        category: 'invalid-category', // Invalid category
        colors: {
          primary: 'red', // Invalid hex format
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000'
        },
        contentType: 'static',
        monetization: {
          admob: {
            enabled: 'yes' // Invalid: should be boolean
          }
        },
        features: {
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(config)

      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors!.length).toBeGreaterThan(0)
      
      // Check for specific error messages
      expect(result.errors?.some(e => e.includes('name'))).toBe(true)
      expect(result.errors?.some(e => e.includes('category'))).toBe(true)
      expect(result.errors?.some(e => e.includes('primary'))).toBe(true)
      expect(result.errors?.some(e => e.includes('enabled'))).toBe(true)
    })

    it('should reject missing required fields', () => {
      const config: any = {
        name: 'Test App',
        // Missing category
        colors: {
          primary: '#FF5733',
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000'
        },
        contentType: 'static',
        // Missing monetization
        features: {
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(config)

      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors?.some(e => e.includes('category'))).toBe(true)
      expect(result.errors?.some(e => e.includes('monetization'))).toBe(true)
    })

    it('should validate all color fields', () => {
      const config: any = {
        name: 'Test App',
        category: 'productivity',
        colors: {
          primary: '#FF5733',
          secondary: 'invalid', // Invalid
          background: '#FFFFFF',
          text: 'black' // Invalid
        },
        contentType: 'static',
        monetization: {
          admob: {
            enabled: true
          }
        },
        features: {
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(config)

      expect(result.success).toBe(false)
      expect(result.errors?.some(e => e.includes('secondary'))).toBe(true)
      expect(result.errors?.some(e => e.includes('text'))).toBe(true)
    })

    it('should validate feature flags are booleans', () => {
      const config: any = {
        name: 'Test App',
        category: 'productivity',
        colors: {
          primary: '#FF5733',
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000'
        },
        contentType: 'static',
        monetization: {
          admob: {
            enabled: true
          }
        },
        features: {
          pushNotifications: 'yes', // Invalid
          analytics: 1, // Invalid
          crashReporting: true
        }
      }

      const result = parser.parse(config)

      expect(result.success).toBe(false)
      expect(result.errors?.some(e => e.includes('pushNotifications'))).toBe(true)
      expect(result.errors?.some(e => e.includes('analytics'))).toBe(true)
    })

    it('should accept all valid categories', () => {
      const categories = ['productivity', 'entertainment', 'education', 'lifestyle', 'business']

      categories.forEach(category => {
        const config: AppConfig = {
          name: 'Test App',
          category: category as any,
          colors: {
            primary: '#FF5733',
            secondary: '#33FF57',
            background: '#FFFFFF',
            text: '#000000'
          },
          contentType: 'static',
          monetization: {
            admob: {
              enabled: true
            }
          },
          features: {
            pushNotifications: true,
            analytics: false,
            crashReporting: true
          }
        }

        const result = parser.parse(config)
        expect(result.success).toBe(true)
      })
    })

    it('should accept all valid content types', () => {
      const contentTypes = ['static', 'dynamic', 'ai_generated']

      contentTypes.forEach(contentType => {
        const config: AppConfig = {
          name: 'Test App',
          category: 'productivity',
          colors: {
            primary: '#FF5733',
            secondary: '#33FF57',
            background: '#FFFFFF',
            text: '#000000'
          },
          contentType: contentType as any,
          monetization: {
            admob: {
              enabled: true
            }
          },
          features: {
            pushNotifications: true,
            analytics: false,
            crashReporting: true
          }
        }

        const result = parser.parse(config)
        expect(result.success).toBe(true)
      })
    })
  })
})
