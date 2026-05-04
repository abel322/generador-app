import { redirect } from 'next/navigation'
import { getCurrentSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import DashboardLayout from '@/app/components/DashboardLayout'
import DashboardClient from '@/app/components/DashboardClient'

export default async function DashboardPage() {
  // Check authentication
  const session = await getCurrentSession()
  
  if (!session?.user?.email) {
    redirect('/login')
  }

  // Fetch user data
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: {
      apps: {
        orderBy: { createdAt: 'desc' },
      },
    },
  })

  if (!user) {
    redirect('/login')
  }

  // Calculate metrics
  const totalApps = user.apps.length
  const publishedApps = user.apps.filter(app => app.status === 'published').length
  const totalRevenue = user.apps.reduce((sum, app) => sum + Number(app.estimatedRevenue), 0)

  // Map app limit based on subscription plan
  const appLimitMap = {
    free: 3,
    pro: 20,
    premium: 999999, // Unlimited
  }

  return (
    <DashboardLayout>
      <DashboardClient
        initialApps={user.apps.map(app => ({
          id: app.id,
          name: app.name,
          category: app.category,
          status: app.status,
          createdAt: app.createdAt.toISOString(),
          estimatedRevenue: Number(app.estimatedRevenue),
        }))}
        user={{
          name: user.name,
          subscriptionPlan: user.subscriptionPlan,
        }}
        totalRevenue={totalRevenue}
        publishedApps={publishedApps}
        appLimit={appLimitMap[user.subscriptionPlan]}
      />
    </DashboardLayout>
  )
}
