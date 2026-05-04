interface MetricCardProps {
  title: string
  value: string | number
  icon?: React.ReactNode
  subtitle?: string
}

export default function MetricCard({ title, value, icon, subtitle }: MetricCardProps) {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="mt-2 text-3xl font-bold text-gray-900">{value}</p>
          {subtitle && (
            <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div className="flex-shrink-0 text-primary-600">
            {icon}
          </div>
        )}
      </div>
    </div>
  )
}
