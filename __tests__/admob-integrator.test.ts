import { AdMobIntegrator, AdMobConfig } from '@/services/admob-integrator'

describe('AdMobIntegrator', () => {
  let integrator: AdMobIntegrator

  beforeEach(() => {
    integrator = new AdMobIntegrator()
  })

  describe('generateAdMobConfig', () => {
    it('should generate config with user AdMob ID', () => {
      const userAdMobId = 'ca-app-pub-1234567890123456'
      const config = integrator.generateAdMobConfig(userAdMobId)

      expect(config.enabled).toBe(true)
      expect(config.appId).toBe(userAdMobId)
      expect(config.bannerId).toContain(userAdMobId)
      expect(config.interstitialId).toContain(userAdMobId)
      expect(config.userId).toBe(userAdMobId)
    })

    it('should generate config with default test IDs when no user ID provided', () => {
      const config = integrator.generateAdMobConfig()

      expect(config.enabled).toBe(true)
      expect(config.appId).toContain('ca-app-pub-')
      expect(config.bannerId).toContain('ca-app-pub-')
      expect(config.interstitialId).toContain('ca-app-pub-')
    })
  })

  describe('validateAdMobConfig', () => {
    it('should validate correct AdMob configuration', () => {
      const validConfig: AdMobConfig = {
        enabled: true,
        appId: 'ca-app-pub-1234567890123456~1234567890',
        bannerId: 'ca-app-pub-1234567890123456/1234567890',
        interstitialId: 'ca-app-pub-1234567890123456/0987654321'
      }

      const result = integrator.validateAdMobConfig(validConfig)

      expect(result.valid).toBe(true)
      expect(result.errors).toBeUndefined()
    })

    it('should reject config with missing App ID', () => {
      const invalidConfig: AdMobConfig = {
        enabled: true,
        appId: '',
        bannerId: 'ca-app-pub-1234567890123456/1234567890',
        interstitialId: 'ca-app-pub-1234567890123456/0987654321'
      }

      const result = integrator.validateAdMobConfig(invalidConfig)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('AdMob App ID is required')
    })

    it('should reject config with invalid App ID format', () => {
      const invalidConfig: AdMobConfig = {
        enabled: true,
        appId: 'invalid-format',
        bannerId: 'ca-app-pub-1234567890123456/1234567890',
        interstitialId: 'ca-app-pub-1234567890123456/0987654321'
      }

      const result = integrator.validateAdMobConfig(invalidConfig)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Invalid AdMob App ID format')
    })

    it('should reject config with missing Banner ID', () => {
      const invalidConfig: AdMobConfig = {
        enabled: true,
        appId: 'ca-app-pub-1234567890123456~1234567890',
        bannerId: '',
        interstitialId: 'ca-app-pub-1234567890123456/0987654321'
      }

      const result = integrator.validateAdMobConfig(invalidConfig)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('AdMob Banner ID is required')
    })

    it('should reject config with missing Interstitial ID', () => {
      const invalidConfig: AdMobConfig = {
        enabled: true,
        appId: 'ca-app-pub-1234567890123456~1234567890',
        bannerId: 'ca-app-pub-1234567890123456/1234567890',
        interstitialId: ''
      }

      const result = integrator.validateAdMobConfig(invalidConfig)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('AdMob Interstitial ID is required')
    })
  })

  describe('applyAdMobToTemplate', () => {
    it('should apply valid AdMob configuration', () => {
      const validConfig: AdMobConfig = {
        enabled: true,
        appId: 'ca-app-pub-1234567890123456~1234567890',
        bannerId: 'ca-app-pub-1234567890123456/1234567890',
        interstitialId: 'ca-app-pub-1234567890123456/0987654321'
      }

      const result = integrator.applyAdMobToTemplate('/path/to/template', validConfig)

      expect(result.success).toBe(true)
      expect(result.message).toContain('successfully')
    })

    it('should reject invalid AdMob configuration', () => {
      const invalidConfig: AdMobConfig = {
        enabled: true,
        appId: '',
        bannerId: '',
        interstitialId: ''
      }

      const result = integrator.applyAdMobToTemplate('/path/to/template', invalidConfig)

      expect(result.success).toBe(false)
      expect(result.message).toContain('Invalid AdMob configuration')
    })
  })

  describe('estimateRevenue', () => {
    it('should calculate estimated monthly revenue', () => {
      // 1000 daily active users, 3 sessions per user, 5 minutes per session
      const revenue = integrator.estimateRevenue(1000, 3, 5)

      expect(revenue).toBeGreaterThan(0)
      expect(typeof revenue).toBe('number')
    })

    it('should return higher revenue for more active users', () => {
      const revenue1000 = integrator.estimateRevenue(1000, 3, 5)
      const revenue5000 = integrator.estimateRevenue(5000, 3, 5)

      expect(revenue5000).toBeGreaterThan(revenue1000)
    })

    it('should return higher revenue for more sessions per user', () => {
      const revenue3sessions = integrator.estimateRevenue(1000, 3, 5)
      const revenue10sessions = integrator.estimateRevenue(1000, 10, 5)

      expect(revenue10sessions).toBeGreaterThan(revenue3sessions)
    })

    it('should calculate realistic revenue estimates', () => {
      // For 1000 DAU with 3 sessions/day
      // Expected: ~$100-600/month based on industry averages
      const revenue = integrator.estimateRevenue(1000, 3, 5)

      expect(revenue).toBeGreaterThan(50) // At least $50/month
      expect(revenue).toBeLessThan(1000) // Less than $1000/month for this scale
    })
  })

  describe('getDefaultTestConfig', () => {
    it('should return valid test configuration', () => {
      const config = integrator.getDefaultTestConfig()

      expect(config.enabled).toBe(true)
      expect(config.appId).toContain('ca-app-pub-')
      expect(config.bannerId).toContain('ca-app-pub-')
      expect(config.interstitialId).toContain('ca-app-pub-')
    })

    it('should return Google test ad IDs', () => {
      const config = integrator.getDefaultTestConfig()

      // Google's test ad unit IDs
      expect(config.appId).toBe('ca-app-pub-3940256099942544~3347511713')
      expect(config.bannerId).toBe('ca-app-pub-3940256099942544/6300978111')
      expect(config.interstitialId).toBe('ca-app-pub-3940256099942544/1033173712')
    })
  })

  describe('AdMob Integration - Requirements 8.1, 8.2, 8.3, 8.4', () => {
    it('should automatically integrate banner and interstitial ads', () => {
      const config = integrator.generateAdMobConfig('ca-app-pub-test')
      const validation = integrator.validateAdMobConfig(config)

      expect(validation.valid).toBe(true)
      expect(config.bannerId).toBeDefined()
      expect(config.interstitialId).toBeDefined()
    })

    it('should use user AdMob account ID for revenue attribution', () => {
      const userAdMobId = 'ca-app-pub-user-specific-id'
      const config = integrator.generateAdMobConfig(userAdMobId)

      expect(config.userId).toBe(userAdMobId)
      expect(config.appId).toBe(userAdMobId)
    })

    it('should implement fallback mechanisms for ad loading', () => {
      // Test that default config is available as fallback
      const defaultConfig = integrator.getDefaultTestConfig()
      const validation = integrator.validateAdMobConfig(defaultConfig)

      expect(validation.valid).toBe(true)
    })
  })
})
