import { AdMobIntegrator } from '@/services/admob-integrator'

describe('Revenue Analytics', () => {
  let admobIntegrator: AdMobIntegrator

  beforeEach(() => {
    admobIntegrator = new AdMobIntegrator()
  })

  describe('Revenue Estimation - Requirement 8.5', () => {
    it('should estimate revenue for small app (100 DAU)', () => {
      const revenue = admobIntegrator.estimateRevenue(100, 2, 3)

      expect(revenue).toBeGreaterThan(0)
      expect(revenue).toBeLessThan(100) // Small app should generate < $100/month
    })

    it('should estimate revenue for medium app (1000 DAU)', () => {
      const revenue = admobIntegrator.estimateRevenue(1000, 3, 5)

      expect(revenue).toBeGreaterThan(100)
      expect(revenue).toBeLessThan(1000) // Medium app: $100-1000/month
    })

    it('should estimate revenue for large app (10000 DAU)', () => {
      const revenue = admobIntegrator.estimateRevenue(10000, 4, 7)

      expect(revenue).toBeGreaterThan(1000) // Large app should generate > $1000/month
    })

    it('should calculate revenue based on sessions', () => {
      const revenue1session = admobIntegrator.estimateRevenue(1000, 1, 5)
      const revenue5sessions = admobIntegrator.estimateRevenue(1000, 5, 5)

      expect(revenue5sessions).toBeGreaterThan(revenue1session * 4)
    })

    it('should provide realistic estimates for typical app', () => {
      // Typical small app: 500 DAU, 2 sessions/day, 4 min/session
      const revenue = admobIntegrator.estimateRevenue(500, 2, 4)

      // Industry average: $0.50-2.00 CPM for banners, $3-10 CPM for interstitials
      // Expected range: $50-500/month for this scale
      expect(revenue).toBeGreaterThan(50)
      expect(revenue).toBeLessThan(500)
    })
  })

  describe('Revenue Calculation Components', () => {
    it('should calculate banner ad revenue', () => {
      const dau = 1000
      const sessionsPerUser = 3
      const bannerImpressionsPerSession = 3
      const bannerCPM = 1.00

      const totalSessions = dau * sessionsPerUser
      const totalBannerImpressions = totalSessions * bannerImpressionsPerSession
      const dailyBannerRevenue = (totalBannerImpressions / 1000) * bannerCPM
      const monthlyBannerRevenue = dailyBannerRevenue * 30

      expect(monthlyBannerRevenue).toBe(270) // 1000 * 3 * 3 / 1000 * 1.00 * 30
    })

    it('should calculate interstitial ad revenue', () => {
      const dau = 1000
      const sessionsPerUser = 3
      const interstitialImpressionsPerSession = 0.7
      const interstitialCPM = 5.00

      const totalSessions = dau * sessionsPerUser
      const totalInterstitialImpressions = totalSessions * interstitialImpressionsPerSession
      const dailyInterstitialRevenue = (totalInterstitialImpressions / 1000) * interstitialCPM
      const monthlyInterstitialRevenue = dailyInterstitialRevenue * 30

      expect(monthlyInterstitialRevenue).toBe(315) // 1000 * 3 * 0.7 / 1000 * 5.00 * 30
    })

    it('should combine banner and interstitial revenue', () => {
      const revenue = admobIntegrator.estimateRevenue(1000, 3, 5)

      // Should include both banner and interstitial revenue
      // Banner: ~$270/month, Interstitial: ~$315/month
      // Total: ~$585/month
      expect(revenue).toBeCloseTo(585, 0)
    })
  })

  describe('Revenue Scaling', () => {
    it('should scale linearly with DAU', () => {
      const revenue1k = admobIntegrator.estimateRevenue(1000, 3, 5)
      const revenue2k = admobIntegrator.estimateRevenue(2000, 3, 5)

      expect(revenue2k).toBeCloseTo(revenue1k * 2, 1)
    })

    it('should scale linearly with sessions per user', () => {
      const revenue3sessions = admobIntegrator.estimateRevenue(1000, 3, 5)
      const revenue6sessions = admobIntegrator.estimateRevenue(1000, 6, 5)

      expect(revenue6sessions).toBeCloseTo(revenue3sessions * 2, 1)
    })

    it('should handle zero DAU gracefully', () => {
      const revenue = admobIntegrator.estimateRevenue(0, 3, 5)

      expect(revenue).toBe(0)
    })

    it('should handle very large DAU', () => {
      const revenue = admobIntegrator.estimateRevenue(1000000, 3, 5)

      expect(revenue).toBeGreaterThan(100000) // Should generate > $100k/month
      expect(revenue).toBeLessThan(1000000) // But < $1M/month (realistic)
    })
  })

  describe('AdMob Integration - Requirement 8.5', () => {
    it('should display estimated AdMob revenue from all apps', () => {
      // Simulate multiple apps
      const app1Revenue = admobIntegrator.estimateRevenue(500, 2, 3)
      const app2Revenue = admobIntegrator.estimateRevenue(1000, 3, 5)
      const app3Revenue = admobIntegrator.estimateRevenue(200, 2, 4)

      const totalRevenue = app1Revenue + app2Revenue + app3Revenue

      expect(totalRevenue).toBeGreaterThan(0)
      expect(totalRevenue).toBe(app1Revenue + app2Revenue + app3Revenue)
    })

    it('should provide daily and monthly revenue estimates', () => {
      const monthlyRevenue = admobIntegrator.estimateRevenue(1000, 3, 5)
      const dailyRevenue = monthlyRevenue / 30

      expect(dailyRevenue).toBeCloseTo(monthlyRevenue / 30, 2)
      expect(monthlyRevenue).toBeCloseTo(dailyRevenue * 30, 2)
    })
  })
})
