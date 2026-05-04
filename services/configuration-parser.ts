// Configuration Parser Service
// Responsible for parsing and validating app configurations
// Validates: Requirements 13.1, 13.2, 13.3

import { AppConfig, AppCategory, ContentType } from '@/lib/types'

export interface ParseResult {
  success: boolean
  config?: AppConfig
  errors?: string[]
}

export interface PrintResult {
  success: boolean
  output?: string
  error?: string
}

/**
 * Configuration Parser
 * Parses configuration files/objects into AppConfig objects
 * Validates: Requirement 13.1
 */
export class ConfigurationParser {
  /**
   * Parse a configuration object into an AppConfig
   * Returns descriptive errors for invalid configurations (Requirement 13.2)
   */
  parse(input: any): ParseResult {
    const errors: string[] = []

    // Validate input is an object
    if (!input || typeof input !== 'object') {
      return {
        success: false,
        errors: ['Configuration must be an object']
      }
    }

    // Validate name
    if (!input.name) {
      errors.push('Missing required field: name')
    } else if (typeof input.name !== 'string') {
      errors.push('Field "name" must be a string')
    } else if (input.name.trim().length === 0) {
      errors.push('Field "name" cannot be empty')
    } else if (input.name.length > 50) {
      errors.push('Field "name" must be 50 characters or less')
    }

    // Validate category
    const validCategories: AppCategory[] = ['productivity', 'entertainment', 'education', 'lifestyle', 'business']
    if (!input.category) {
      errors.push('Missing required field: category')
    } else if (!validCategories.includes(input.category)) {
      errors.push(`Field "category" must be one of: ${validCategories.join(', ')}`)
    }

    // Validate colors
    if (!input.colors) {
      errors.push('Missing required field: colors')
    } else if (typeof input.colors !== 'object') {
      errors.push('Field "colors" must be an object')
    } else {
      const hexColorRegex = /^#[0-9A-Fa-f]{6}$/
      
      if (!input.colors.primary) {
        errors.push('Missing required field: colors.primary')
      } else if (!hexColorRegex.test(input.colors.primary)) {
        errors.push('Field "colors.primary" must be a valid hex color (e.g., #FF5733)')
      }
      
      if (!input.colors.secondary) {
        errors.push('Missing required field: colors.secondary')
      } else if (!hexColorRegex.test(input.colors.secondary)) {
        errors.push('Field "colors.secondary" must be a valid hex color (e.g., #FF5733)')
      }
      
      if (!input.colors.background) {
        errors.push('Missing required field: colors.background')
      } else if (!hexColorRegex.test(input.colors.background)) {
        errors.push('Field "colors.background" must be a valid hex color (e.g., #FF5733)')
      }
      
      if (!input.colors.text) {
        errors.push('Missing required field: colors.text')
      } else if (!hexColorRegex.test(input.colors.text)) {
        errors.push('Field "colors.text" must be a valid hex color (e.g., #FF5733)')
      }
    }

    // Validate contentType
    const validContentTypes: ContentType[] = ['static', 'dynamic', 'ai_generated']
    if (!input.contentType) {
      errors.push('Missing required field: contentType')
    } else if (!validContentTypes.includes(input.contentType)) {
      errors.push(`Field "contentType" must be one of: ${validContentTypes.join(', ')}`)
    }

    // Validate monetization
    if (!input.monetization) {
      errors.push('Missing required field: monetization')
    } else if (typeof input.monetization !== 'object') {
      errors.push('Field "monetization" must be an object')
    } else {
      if (!input.monetization.admob) {
        errors.push('Missing required field: monetization.admob')
      } else if (typeof input.monetization.admob !== 'object') {
        errors.push('Field "monetization.admob" must be an object')
      } else {
        if (typeof input.monetization.admob.enabled !== 'boolean') {
          errors.push('Field "monetization.admob.enabled" must be a boolean')
        }
        
        if (input.monetization.admob.bannerId !== undefined && typeof input.monetization.admob.bannerId !== 'string') {
          errors.push('Field "monetization.admob.bannerId" must be a string')
        }
        
        if (input.monetization.admob.interstitialId !== undefined && typeof input.monetization.admob.interstitialId !== 'string') {
          errors.push('Field "monetization.admob.interstitialId" must be a string')
        }
      }
    }

    // Validate features
    if (!input.features) {
      errors.push('Missing required field: features')
    } else if (typeof input.features !== 'object') {
      errors.push('Field "features" must be an object')
    } else {
      if (typeof input.features.pushNotifications !== 'boolean') {
        errors.push('Field "features.pushNotifications" must be a boolean')
      }
      
      if (typeof input.features.analytics !== 'boolean') {
        errors.push('Field "features.analytics" must be a boolean')
      }
      
      if (typeof input.features.crashReporting !== 'boolean') {
        errors.push('Field "features.crashReporting" must be a boolean')
      }
    }

    // If there are errors, return them
    if (errors.length > 0) {
      return {
        success: false,
        errors
      }
    }

    // Build the AppConfig object
    const config: AppConfig = {
      name: input.name,
      category: input.category,
      colors: {
        primary: input.colors.primary,
        secondary: input.colors.secondary,
        background: input.colors.background,
        text: input.colors.text
      },
      contentType: input.contentType,
      monetization: {
        admob: {
          enabled: input.monetization.admob.enabled,
          bannerId: input.monetization.admob.bannerId,
          interstitialId: input.monetization.admob.interstitialId
        }
      },
      features: {
        pushNotifications: input.features.pushNotifications,
        analytics: input.features.analytics,
        crashReporting: input.features.crashReporting
      }
    }

    return {
      success: true,
      config
    }
  }

  /**
   * Parse a JSON string into an AppConfig
   */
  parseJSON(jsonString: string): ParseResult {
    try {
      const input = JSON.parse(jsonString)
      return this.parse(input)
    } catch (error) {
      return {
        success: false,
        errors: [`Invalid JSON: ${error instanceof Error ? error.message : 'Unknown error'}`]
      }
    }
  }
}

/**
 * Template Printer
 * Formats AppConfig objects back into valid configuration files
 * Validates: Requirement 13.3
 */
export class TemplatePrinter {
  /**
   * Format an AppConfig object into a JSON string
   */
  print(config: AppConfig): PrintResult {
    try {
      // Validate that config has all required fields
      if (!config || typeof config !== 'object') {
        return {
          success: false,
          error: 'Configuration must be an object'
        }
      }

      // Create a clean object with only the required fields
      const output = {
        name: config.name,
        category: config.category,
        colors: {
          primary: config.colors.primary,
          secondary: config.colors.secondary,
          background: config.colors.background,
          text: config.colors.text
        },
        contentType: config.contentType,
        monetization: {
          admob: {
            enabled: config.monetization.admob.enabled,
            ...(config.monetization.admob.bannerId && { bannerId: config.monetization.admob.bannerId }),
            ...(config.monetization.admob.interstitialId && { interstitialId: config.monetization.admob.interstitialId })
          }
        },
        features: {
          pushNotifications: config.features.pushNotifications,
          analytics: config.features.analytics,
          crashReporting: config.features.crashReporting
        }
      }

      const jsonString = JSON.stringify(output, null, 2)

      return {
        success: true,
        output: jsonString
      }
    } catch (error) {
      return {
        success: false,
        error: `Failed to print configuration: ${error instanceof Error ? error.message : 'Unknown error'}`
      }
    }
  }

  /**
   * Format an AppConfig object into a formatted object (not JSON string)
   */
  printObject(config: AppConfig): any {
    return {
      name: config.name,
      category: config.category,
      colors: {
        primary: config.colors.primary,
        secondary: config.colors.secondary,
        background: config.colors.background,
        text: config.colors.text
      },
      contentType: config.contentType,
      monetization: {
        admob: {
          enabled: config.monetization.admob.enabled,
          ...(config.monetization.admob.bannerId && { bannerId: config.monetization.admob.bannerId }),
          ...(config.monetization.admob.interstitialId && { interstitialId: config.monetization.admob.interstitialId })
        }
      },
      features: {
        pushNotifications: config.features.pushNotifications,
        analytics: config.features.analytics,
        crashReporting: config.features.crashReporting
      }
    }
  }
}
