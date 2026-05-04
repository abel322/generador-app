'use client'

interface App {
  id: string
  name: string
  category: string
  status: string
  createdAt: string
  estimatedRevenue?: number
}

interface AppListProps {
  apps: App[]
}

const statusColors: Record<string, string> = {
  created: 'bg-blue-100 text-blue-800',
  building: 'bg-yellow-100 text-yellow-800',
  build_failed: 'bg-red-100 text-red-800',
  ready: 'bg-green-100 text-green-800',
  publishing: 'bg-purple-100 text-purple-800',
  published: 'bg-green-100 text-green-800',
  publish_failed: 'bg-red-100 text-red-800',
}

const statusLabels: Record<string, string> = {
  created: 'Creada',
  building: 'Compilando',
  build_failed: 'Error de compilación',
  ready: 'Lista',
  publishing: 'Publicando',
  published: 'Publicada',
  publish_failed: 'Error de publicación',
}

export default function AppList({ apps }: AppListProps) {
  if (apps.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
        <p className="text-gray-500">No tienes aplicaciones creadas aún.</p>
        <button className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors">
          Crear primera app
        </button>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Nombre
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Categoría
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Estado
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Ingresos Est.
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Fecha
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {apps.map((app) => (
              <tr key={app.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">{app.name}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-500 capitalize">{app.category}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${statusColors[app.status] || 'bg-gray-100 text-gray-800'}`}>
                    {statusLabels[app.status] || app.status}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  ${app.estimatedRevenue?.toFixed(2) || '0.00'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {new Date(app.createdAt).toLocaleDateString('es-ES')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
