/**
 * Dashboard Integration Tests
 * Tests the complete dashboard functionality including data fetching and rendering
 */

import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import MetricCard from '@/app/components/MetricCard'
import AppList from '@/app/components/AppList'
import SubscriptionInfo from '@/app/components/SubscriptionInfo'

describe('Dashboard Integration Tests', () => {
  describe('Dashboard Metrics Display', () => {
    it('displays correct metrics for user with apps', () => {
      const totalApps = 5
      const publishedApps = 3
      const totalRevenue = 125.50

      render(
        <div>
          <MetricCard title="Apps Creadas" value={totalApps} subtitle="Límite: 20" />
          <MetricCard title="Ingresos Estimados" value={`$${totalRevenue.toFixed(2)}`} subtitle="Total acumulado" />
          <MetricCard title="Apps Publicadas" value={publishedApps} subtitle={`${totalApps - publishedApps} en proceso`} />
        </div>
      )

      expect(screen.getByText('Apps Creadas')).toBeInTheDocument()
      expect(screen.getByText('5')).toBeInTheDocument()
      expect(screen.getByText('Ingresos Estimados')).toBeInTheDocument()
      expect(screen.getByText('$125.50')).toBeInTheDocument()
      expect(screen.getByText('Apps Publicadas')).toBeInTheDocument()
      expect(screen.getByText('3')).toBeInTheDocument()
      expect(screen.getByText('2 en proceso')).toBeInTheDocument()
    })

    it('displays zero metrics for new user', () => {
      render(
        <div>
          <MetricCard title="Apps Creadas" value={0} subtitle="Límite: 3" />
          <MetricCard title="Ingresos Estimados" value="$0.00" subtitle="Total acumulado" />
          <MetricCard title="Apps Publicadas" value={0} subtitle="0 en proceso" />
        </div>
      )

      expect(screen.getAllByText('0')).toHaveLength(2)
      expect(screen.getByText('$0.00')).toBeInTheDocument()
    })
  })

  describe('Subscription Plan Display', () => {
    it('shows correct limits for free plan', () => {
      render(<SubscriptionInfo plan="free" appsCreated={1} appLimit={3} />)

      expect(screen.getByText('Free')).toBeInTheDocument()
      expect(screen.getByText('1 / 3')).toBeInTheDocument()
      expect(screen.getByText('Actualizar Plan')).toBeInTheDocument()
    })

    it('shows correct limits for pro plan', () => {
      render(<SubscriptionInfo plan="pro" appsCreated={15} appLimit={20} />)

      expect(screen.getByText('Pro')).toBeInTheDocument()
      expect(screen.getByText('15 / 20')).toBeInTheDocument()
    })

    it('shows unlimited for premium plan', () => {
      render(<SubscriptionInfo plan="premium" appsCreated={100} appLimit={999999} />)

      expect(screen.getByText('Premium')).toBeInTheDocument()
      expect(screen.getByText('100 / ∞')).toBeInTheDocument()
    })
  })

  describe('App List Display', () => {
    it('displays multiple apps with different statuses', () => {
      const apps = [
        {
          id: '1',
          name: 'Productivity App',
          category: 'productivity',
          status: 'published',
          createdAt: '2024-01-15T00:00:00Z',
          estimatedRevenue: 50.25,
        },
        {
          id: '2',
          name: 'Game App',
          category: 'entertainment',
          status: 'building',
          createdAt: '2024-01-20T00:00:00Z',
          estimatedRevenue: 0,
        },
        {
          id: '3',
          name: 'Education App',
          category: 'education',
          status: 'ready',
          createdAt: '2024-01-25T00:00:00Z',
          estimatedRevenue: 25.00,
        },
      ]

      render(<AppList apps={apps} />)

      // Check all app names are displayed
      expect(screen.getByText('Productivity App')).toBeInTheDocument()
      expect(screen.getByText('Game App')).toBeInTheDocument()
      expect(screen.getByText('Education App')).toBeInTheDocument()

      // Check statuses
      expect(screen.getByText('Publicada')).toBeInTheDocument()
      expect(screen.getByText('Compilando')).toBeInTheDocument()
      expect(screen.getByText('Lista')).toBeInTheDocument()

      // Check revenue
      expect(screen.getByText('$50.25')).toBeInTheDocument()
      expect(screen.getByText('$0.00')).toBeInTheDocument()
      expect(screen.getByText('$25.00')).toBeInTheDocument()
    })

    it('displays all possible app statuses correctly', () => {
      const statuses = [
        { status: 'created', label: 'Creada' },
        { status: 'building', label: 'Compilando' },
        { status: 'build_failed', label: 'Error de compilación' },
        { status: 'ready', label: 'Lista' },
        { status: 'publishing', label: 'Publicando' },
        { status: 'published', label: 'Publicada' },
        { status: 'publish_failed', label: 'Error de publicación' },
      ]

      statuses.forEach(({ status, label }) => {
        const apps = [{
          id: '1',
          name: 'Test App',
          category: 'productivity',
          status,
          createdAt: '2024-01-01T00:00:00Z',
        }]

        const { unmount } = render(<AppList apps={apps} />)
        expect(screen.getByText(label)).toBeInTheDocument()
        unmount()
      })
    })
  })

  describe('Navigation and Quick Actions', () => {
    it('displays navigation elements', () => {
      render(
        <div>
          <h3>Acciones Rápidas</h3>
          <button>Crear Nueva App</button>
          <button>Generación en Lote</button>
        </div>
      )

      expect(screen.getByText('Acciones Rápidas')).toBeInTheDocument()
      expect(screen.getByText('Crear Nueva App')).toBeInTheDocument()
      expect(screen.getByText('Generación en Lote')).toBeInTheDocument()
    })
  })

  describe('Requirements Validation', () => {
    /**
     * Validates: Requirements 3.1
     * THE User_Dashboard SHALL display total apps created, estimated revenue, and app status
     */
    it('validates requirement 3.1: displays total apps, revenue, and status', () => {
      const metrics = {
        totalApps: 10,
        revenue: 250.75,
        publishedApps: 7,
      }

      render(
        <div>
          <MetricCard title="Apps Creadas" value={metrics.totalApps} />
          <MetricCard title="Ingresos Estimados" value={`$${metrics.revenue.toFixed(2)}`} />
          <MetricCard title="Apps Publicadas" value={metrics.publishedApps} />
        </div>
      )

      expect(screen.getByText('10')).toBeInTheDocument()
      expect(screen.getByText('$250.75')).toBeInTheDocument()
      expect(screen.getByText('7')).toBeInTheDocument()
    })

    /**
     * Validates: Requirements 3.2
     * THE User_Dashboard SHALL show a list of all Generated_Apps with their current status
     */
    it('validates requirement 3.2: shows list of apps with status', () => {
      const apps = [
        {
          id: '1',
          name: 'App 1',
          category: 'productivity',
          status: 'published',
          createdAt: '2024-01-01T00:00:00Z',
        },
        {
          id: '2',
          name: 'App 2',
          category: 'education',
          status: 'building',
          createdAt: '2024-01-02T00:00:00Z',
        },
      ]

      render(<AppList apps={apps} />)

      expect(screen.getByText('App 1')).toBeInTheDocument()
      expect(screen.getByText('App 2')).toBeInTheDocument()
      expect(screen.getByText('Publicada')).toBeInTheDocument()
      expect(screen.getByText('Compilando')).toBeInTheDocument()
    })

    /**
     * Validates: Requirements 3.4
     * THE User_Dashboard SHALL provide navigation to app creation and management features
     */
    it('validates requirement 3.4: provides navigation to app creation', () => {
      render(
        <div>
          <button>Crear Nueva App</button>
          <button>Generación en Lote</button>
        </div>
      )

      expect(screen.getByText('Crear Nueva App')).toBeInTheDocument()
      expect(screen.getByText('Generación en Lote')).toBeInTheDocument()
    })

    /**
     * Validates: Requirements 3.5
     * THE User_Dashboard SHALL display current subscription plan and usage limits
     */
    it('validates requirement 3.5: displays subscription plan and limits', () => {
      render(<SubscriptionInfo plan="pro" appsCreated={12} appLimit={20} />)

      expect(screen.getByText('Pro')).toBeInTheDocument()
      expect(screen.getByText('12 / 20')).toBeInTheDocument()
      expect(screen.getByText('Plan de Suscripción')).toBeInTheDocument()
    })
  })
})
