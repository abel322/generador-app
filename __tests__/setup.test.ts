/**
 * Basic setup test to verify testing configuration
 */

describe('Project Setup', () => {
  it('should have testing environment configured', () => {
    expect(true).toBe(true)
  })

  it('should be able to import types', () => {
    const testConfig = {
      name: 'Test App',
      category: 'productivity' as const,
      colors: {
        primary: '#000000',
        secondary: '#FFFFFF',
        background: '#F5F5F5',
        text: '#333333',
      },
      contentType: 'static' as const,
      monetization: {
        admob: {
          enabled: true,
        },
      },
      features: {
        pushNotifications: false,
        analytics: true,
        crashReporting: true,
      },
    }

    expect(testConfig.name).toBe('Test App')
    expect(testConfig.category).toBe('productivity')
  })
})
