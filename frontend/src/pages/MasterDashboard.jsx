import { useEffect,useState } from 'react'
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    ArcElement,
    Tooltip,
    Legend,
} from 'chart.js'
import {Bar, Doughnut} from 'react-chartjs-2'
import api from '../api/client'

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend)

const todayStr = () => new Date().toISOString().slice(0, 10)

export default function MasterDashboard({ onLogout, username}){
    const [locations, setLocations] = useState([])
    const [location_id, setLocationId] = useState('')
    const [startDate, setStartDate] = useState(todayStr())
    const [endDate, setEndDate] = useState(todayStr())

    const [data, setData] = useState(null)
    const [transactions, setTransactions] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const loadDashboard = async () => {
        setLoading(true)
        setError('')

        try{
            const params = {start_date: startDate, end_date: endDate }
            if (locationId) params.location_id = locationId

            const [dashRes, txRes] = await Promise.all([
                api.get('/analytics/dashboard', {params}),
                api.get('/records/transactions', {params: locationId ? {location_id: locationId} : {}}),    
            ])
            setData(dashRes.data)
            setTransactions(txRes.data)
        } catch (err) {
            setError(err.response?.data?.detail || 'Ошибка загрузки аналитики')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadDashboard()
    }, [startDate, endDate, location_id])

    const fmt = (val) => `${Number(val || 0).toLocaleString('ru-RU')} ₽`

   const paymentsChart = data && {
    labels: ['Карта', 'QR (СБП)', 'Наличные', 'LifePay', 'Н/П'],
    datasets: [
      {
        data: [
          data.payments.card,
          data.payments.qr,
          data.payments.cash,
          data.payments.lifepay,
          data.payments.np,
        ],
        backgroundColor: ['#3b82f6', '#8b5cf6', '#10b981', '#f97316', '#64748b'],
        borderWidth: 0,
      },
    ],
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-3 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <span className="font-bold text-indigo-400">VR Club BI</span>
          <span className="bg-amber-500/20 text-amber-300 text-xs font-medium px-2.5 py-1 rounded-full">
            Master Analytics ({username})
          </span>
        </div>
        <button onClick={onLogout} className="text-xs text-slate-400 hover:text-white">Выйти</button>
      </header>

      <main className="p-6 max-w-[1600px] w-full mx-auto space-y-6">
        {/* Панель фильтров */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Точка</label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
            >
              <option value="">Все точки</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>{loc.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">С даты</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">По дату</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
          <button
            onClick={loadDashboard}
            className="bg-indigo-600 hover:bg-indigo-500 text-sm font-medium px-4 py-1.5 rounded-lg"
          >
            Обновить
          </button>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/40 text-red-300 text-sm rounded-lg p-3">{error}</div>
        )}

        {loading || !data ? (
          <div className="py-12 text-center text-slate-400">Загрузка метрик...</div>
        ) : (
          <>
            {/* Карточки KPI */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <KpiCard title="Чистая выручка" value={fmt(data.kpi.net_revenue)} accent="text-emerald-400" />
              <KpiCard title="Средний чек (сделка)" value={fmt(data.kpi.avg_check_deal)} accent="text-indigo-400" />
              <KpiCard title="Средний чек (гость)" value={fmt(data.kpi.avg_check_guest)} accent="text-sky-400" />
              <KpiCard title="Сделок" value={data.kpi.deals_count} />
              <KpiCard title="Гостей" value={data.kpi.players_count} />
              <KpiCard title="Возвраты" value={fmt(data.kpi.refunds)} accent="text-rose-400" />
            </div>

            {/* Графики */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-4">Выручка по направлениям</h3>
                <div className="h-72">
                  <Bar
                    data={servicesChart}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                      scales: {
                        x: { ticks: { color: '#94a3b8' }, grid: { display: false } },
                        y: { ticks: { color: '#94a3b8' }, grid: { color: '#1e293b' } },
                      },
                    }}
                  />
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-4">Способы оплаты</h3>
                <div className="h-72 flex items-center justify-center">
                  <Doughnut
                    data={paymentsChart}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { position: 'bottom', labels: { color: '#cbd5e1', boxWidth: 12 } },
                      },
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Последние транзакции */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-800">
                <h3 className="text-sm font-semibold">Последние операции ({transactions.length})</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-800/70 text-slate-400 uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Дата / Время</th>
                      <th className="px-3 py-2.5">Точка ID</th>
                      <th className="px-3 py-2.5">Тариф</th>
                      <th className="px-3 py-2.5">Гости</th>
                      <th className="px-3 py-2.5">Сумма</th>
                      <th className="px-3 py-2.5">Возврат</th>
                      <th className="px-3 py-2.5">Комментарий</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {transactions.slice(0, 50).map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-800/40">
                        <td className="px-3 py-2 text-slate-400">
                          {new Date(tx.created_at).toLocaleString('ru-RU')}
                        </td>
                        <td className="px-3 py-2">#{tx.location_id}</td>
                        <td className="px-3 py-2 font-medium">{tx.tariff}</td>
                        <td className="px-3 py-2">{tx.players_count}</td>
                        <td className="px-3 py-2 font-semibold text-emerald-400">{tx.total_amount} ₽</td>
                        <td className="px-3 py-2 text-rose-400">{tx.is_refund || '—'}</td>
                        <td className="px-3 py-2 text-slate-400">{tx.comment || tx.crm_deal_id || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function KpiCard({ title, value, accent = 'text-white' }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
      <div className="text-xs text-slate-400">{title}</div>
      <div className={`text-xl font-bold mt-1 ${accent}`}>{value}</div>
    </div>
  )
}