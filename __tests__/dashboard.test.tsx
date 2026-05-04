import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import MetricCard from '@/app/components/MetricCard'
import AppList from '@/app/components/AppList'
import SubscriptionInfo from '@/app/components/SubscriptionInfo'

describe('Dashboard Components', () => {
  describe('MetricCard', () => {
    it('renders metric card with title and value', () => {
      render(<MetricCard title="Test Metric" value={42} />)
      
      expect(screen.getByText('Test Metric')).toBeInTheDocument()
      expect(screen.getByText('42')).toBeInTheDocument()
    })

    it('renders metric card with subtitle', () => {
      render(<MetricCard title="Apps" value={5} subtitle="Total apps" />)
      
      expect(screen.getByText('Total apps')).toBeInTheDocument()
    })
  })

  describe('AppList', () => {
    it('renders empty state when no apps', () => {
      render(<AppList apps={[]} />)
      
      expect(screen.getByText('No tienes aplicaciones creadas aún.')).toBeInTheDocument()
    })

    it('renders app list with apps', () => {
      const apps = [
        {
          id: '1',
          name: 'Test App',
          category: 'productivity',
          status: 'published',
          createdAt: '2024-01-01T00:00:00Z',
          estimatedRevenue: 10.50,
        },
      ]

      render(<AppList apps={apps} />)
      
      expect(screen.getByText('Test App')).toBeInTheDocument()
      expect(screen.getByText('productivity')).toBeInTheDocument()
      expect(screen.getByText('Publicada')).toBeInTheDocument()
      expect(screen.getByText('$10.50')).toBeInTheDocument()
    })

    it('renders correct status badges', () => {
      const apps = [
        {
          id: '1',
          name: 'Building App',
          category: 'education',
          status: 'building',
          createdAt: '2024-01-01T00:00:00Z',
        },
      ]

      render(<AppList apps={apps} />)
      
      expect(screen.getByText('Compilando')).toBeInTheDocument()
    })
  })

  describe('SubscriptionInfo', () => {
    it('renders free plan info', () => {
      render(<SubscriptionInfo plan="free" appsCreated={2} appLimit={3} />)
      
      expect(screen.getByText('Free')).toBeInTheDocument()
      expect(screen.getByText('2 / 3')).toBeInTheDocument()
      expect(screen.getByText('Actualizar Plan')).toBeInTheDocument()
    })

    it('renders pro plan info', () => {
      render(<SubscriptionInfo plan="pro" appsCreated={10} appLimit={20} />)
      
      expect(screen.getByText('Pro')).toBeInTheDocument()
      expect(screen.getByText('10 / 20')).toBeInTheDocument()
    })

    it('renders premium plan with unlimited apps', () => {
      render(<SubscriptionInfo plan="premium" appsCreated={50} appLimit={999999} />)
      
      expect(screen.getByText('Premium')).toBeInTheDocument()
      expect(screen.getByText('50 / ∞')).toBeInTheDocument()
    })

    it('does not show upgrade button for non-free plans', () => {
      render(<SubscriptionInfo plan="pro" appsCreated={5} appLimit={20} />)
      
      expect(screen.queryByText('Actualizar Plan')).not.toBeInTheDocument()
    })
  })
})
