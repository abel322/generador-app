// Unit tests for Configuration Parser and Template Printer
// Tests specific examples and edge cases

import { ConfigurationParser, TemplatePrinter } from '../configuration-parser'
import { AppConfig } from '@/lib/types'

describe('ConfigurationParser', () => {
  let parser: ConfigurationParser

  beforeEach(() => {
    parser = new ConfigurationParser()
  })

  describe('parse', () => {
    it('should parse a valid configuration', () => {
      const input = {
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
            bannerId: 'ca-app-pub-123',
            interstitialId: 'ca-app-pub-456'
          }
        },
        features: {
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(input)

      expect(result.success).toBe(true)
      expect(result.config).toBeDefined()
      expect(result.config?.name).toBe('Test App')
      expect(result.config?.category).toBe('productivity')
      expect(result.errors).toBeUndefined()
    })

    it('should reject null input', () => {
      const result = parser.parse(null)

      expect(result.success).toBe(false)
      expect(result.errors).toContain('Configuration must be an object')
    })

    it('should reject missing name field', () => {
      const input = {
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
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(input)

      expect(result.success).toBe(false)
      expect(result.errors).toContain('Missing required field: name')
    })

    it('should reject empty name', () => {
      const input = {
        name: '   ',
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
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(input)

      expect(result.success).toBe(false)
      expect(result.errors).toContain('Field "name" cannot be empty')
    })

    it('should reject name longer than 50 characters', () => {
      const input = {
        name: 'A'.repeat(51),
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
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(input)

      expect(result.success).toBe(false)
      expect(result.errors).toContain('Field "name" must be 50 characters or less')
    })

    it('should reject invalid category', () => {
      const input = {
        name: 'Test App',
        category: 'invalid-category',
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

      const result = parser.parse(input)

      expect(result.success).toBe(false)
      expect(result.errors?.some(e => e.includes('category'))).toBe(true)
    })

    it('should reject invalid hex color format', () => {
      const input = {
        name: 'Test App',
        category: 'productivity',
        colors: {
          primary: 'red',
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

      const result = parser.parse(input)

      expect(result.success).toBe(false)
      expect(result.errors).toContain('Field "colors.primary" must be a valid hex color (e.g., #FF5733)')
    })

    it('should reject missing colors object', () => {
      const input = {
        name: 'Test App',
        category: 'productivity',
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

      const result = parser.parse(input)

      expect(result.success).toBe(false)
      expect(result.errors).toContain('Missing required field: colors')
    })

    it('should reject invalid contentType', () => {
      const input = {
        name: 'Test App',
        category: 'productivity',
        colors: {
          primary: '#FF5733',
          secondary: '#33FF57',
          background: '#FFFFFF',
          text: '#000000'
        },
        contentType: 'invalid-type',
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

      const result = parser.parse(input)

      expect(result.success).toBe(false)
      expect(result.errors?.some(e => e.includes('contentType'))).toBe(true)
    })

    it('should reject non-boolean admob.enabled', () => {
      const input = {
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
            enabled: 'yes'
          }
        },
        features: {
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(input)

      expect(result.success).toBe(false)
      expect(result.errors).toContain('Field "monetization.admob.enabled" must be a boolean')
    })

    it('should accept optional bannerId and interstitialId', () => {
      const input = {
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
            enabled: false
          }
        },
        features: {
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(input)

      expect(result.success).toBe(true)
      expect(result.config?.monetization.admob.bannerId).toBeUndefined()
      expect(result.config?.monetization.admob.interstitialId).toBeUndefined()
    })

    it('should reject non-boolean feature flags', () => {
      const input = {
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
          pushNotifications: 'yes',
          analytics: false,
          crashReporting: true
        }
      }

      const result = parser.parse(input)

      expect(result.success).toBe(false)
      expect(result.errors).toContain('Field "features.pushNotifications" must be a boolean')
    })
  })

  describe('parseJSON', () => {
    it('should parse valid JSON string', () => {
      const jsonString = JSON.stringify({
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
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      })

      const result = parser.parseJSON(jsonString)

      expect(result.success).toBe(true)
      expect(result.config).toBeDefined()
    })

    it('should reject invalid JSON', () => {
      const result = parser.parseJSON('{ invalid json }')

      expect(result.success).toBe(false)
      expect(result.errors?.[0]).toContain('Invalid JSON')
    })
  })
})

describe('TemplatePrinter', () => {
  let printer: TemplatePrinter

  beforeEach(() => {
    printer = new TemplatePrinter()
  })

  describe('print', () => {
    it('should print a valid configuration to JSON', () => {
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
            bannerId: 'ca-app-pub-123',
            interstitialId: 'ca-app-pub-456'
          }
        },
        features: {
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = printer.print(config)

      expect(result.success).toBe(true)
      expect(result.output).toBeDefined()
      expect(result.error).toBeUndefined()

      // Verify it's valid JSON
      const parsed = JSON.parse(result.output!)
      expect(parsed.name).toBe('Test App')
      expect(parsed.category).toBe('productivity')
    })

    it('should omit undefined optional fields', () => {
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
            enabled: false
          }
        },
        features: {
          pushNotifications: true,
          analytics: false,
          crashReporting: true
        }
      }

      const result = printer.print(config)

      expect(result.success).toBe(true)
      const parsed = JSON.parse(result.output!)
      expect(parsed.monetization.admob.bannerId).toBeUndefined()
      expect(parsed.monetization.admob.interstitialId).toBeUndefined()
    })

    it('should handle null input', () => {
      const result = printer.print(null as any)

      expect(result.success).toBe(false)
      expect(result.error).toBe('Configuration must be an object')
    })
  })

  describe('printObject', () => {
    it('should print a valid configuration to object', () => {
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

      const result = printer.printObject(config)

      expect(result.name).toBe('Test App')
      expect(result.category).toBe('productivity')
      expect(result.monetization.admob.bannerId).toBe('ca-app-pub-123')
    })
  })
})

describe('Round-trip integrity', () => {
  let parser: ConfigurationParser
  let printer: TemplatePrinter

  beforeEach(() => {
    parser = new ConfigurationParser()
    printer = new TemplatePrinter()
  })

  it('should maintain integrity through parse -> print -> parse cycle', () => {
    const original = {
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
          bannerId: 'ca-app-pub-123',
          interstitialId: 'ca-app-pub-456'
        }
      },
      features: {
        pushNotifications: true,
        analytics: false,
        crashReporting: true
      }
    }

    // Parse
    const parseResult1 = parser.parse(original)
    expect(parseResult1.success).toBe(true)

    // Print
    const printResult = printer.print(parseResult1.config!)
    expect(printResult.success).toBe(true)

    // Parse again
    const parseResult2 = parser.parseJSON(printResult.output!)
    expect(parseResult2.success).toBe(true)

    // Compare
    expect(parseResult2.config).toEqual(parseResult1.config)
  })

  it('should maintain integrity with minimal configuration', () => {
    const original = {
      name: 'Minimal App',
      category: 'education',
      colors: {
        primary: '#000000',
        secondary: '#FFFFFF',
        background: '#F0F0F0',
        text: '#333333'
      },
      contentType: 'dynamic',
      monetization: {
        admob: {
          enabled: false
        }
      },
      features: {
        pushNotifications: false,
        analytics: false,
        crashReporting: false
      }
    }

    const parseResult1 = parser.parse(original)
    const printResult = printer.print(parseResult1.config!)
    const parseResult2 = parser.parseJSON(printResult.output!)

    expect(parseResult2.config).toEqual(parseResult1.config)
  })
})
