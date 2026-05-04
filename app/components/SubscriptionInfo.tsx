interface SubscriptionInfoProps {
  plan: 'free' | 'pro' | 'premium'
  appsCreated: number
  appLimit: number
}

const planDetails = {
  free: {
    name: 'Free',
    color: 'text-gray-700',
    bgColor: 'bg-gray-100',
  },
  pro: {
    name: 'Pro',
    color: 'text-blue-700',
    bgColor: 'bg-blue-100',
  },
  premium: {
    name: 'Premium',
    color: 'text-purple-700',
    bgColor: 'bg-purple-100',
  },
}

export default function SubscriptionInfo({ plan, appsCreated, appLimit }: SubscriptionInfoProps) {
  const details = planDetails[plan]
  const usagePercentage = (appsCreated / appLimit) * 100

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">Plan de Suscripción</h3>
        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${details.bgColor} ${details.color}`}>
          {details.name}
        </span>
      </div>

      <div className="space-y-4">
        <div>
          <div className="flex justify-between text-sm mb-2">
            <span className="text-gray-600">Apps creadas</span>
            <span className="font-medium text-gray-900">
              {appsCreated} / {appLimit === 999999 ? '∞' : appLimit}
            </span>
          </div>
          {appLimit !== 999999 && (
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-primary-600 h-2 rounded-full transition-all"
                style={{ width: `${Math.min(usagePercentage, 100)}%` }}
              />
            </div>
          )}
        </div>

        {plan === 'free' && (
          <div className="pt-4 border-t border-gray-200">
            <button className="w-full px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors font-medium">
              Actualizar Plan
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
