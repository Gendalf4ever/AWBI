import { useEffect, useState } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar, Doughnut, Line } from 'react-chartjs-2'
import api from '../api/client'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend
)

const dateOffsetStr = (daysAgo = 0) => {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().slice(0, 10)
}

export default function MasterDashboard({ onLogout, username }) {
  const [locations, setLocations] = useState([])
  const [locationId, setLocationId] = useState('')
  const [startDate, setStartDate] = useState(dateOffsetStr(6))
  const [endDate, setEndDate] = useState(dateOffsetStr(0))

  const [data, setData] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Управление аккаунтами операторов
  const [operatorsList, setOperatorsList] = useState([])
  const [opUsername, setOpUsername] = useState('')
  const [opFullName, setOpFullName] = useState('')
  const [opPassword, setOpPassword] = useState('1234')
  const [opMsg, setOpMsg] = useState('')

  const loadOperators = async () => {
    try {
      const res = await api.get('/users/')
      setOperatorsList(res.data)
    } catch {
      // игнорируем, основная ошибка отобразится в loadDashboard
    }
  }

  const loadDashboard = async () => {
    setLoading(true)
    setError('')
    try {
      const params = { start_date: startDate, end_date: endDate }
      if (locationId) params.location_id = locationId

      const [dashRes, txRes] = await Promise.all([
        api.get('/analytics/dashboard', { params }),
        api.get('/records/transactions', { params: locationId ? { location_id: locationId } : {} }),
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
    api.get('/records/locations').then((res) => setLocations(res.data)).catch(() => {})
    loadOperators()
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [startDate, endDate, locationId])

  const handleCreateOperator = async (e) => {
    e.preventDefault()
    setOpMsg('')
    try {
      await api.post('/users/', {
        username: opUsername,
        full_name: opFullName,
        password: opPassword,
      })
      setOpUsername('')
      setOpFullName('')
      setOpMsg('Аккаунт оператора создан')
      await loadOperators()
    } catch (err) {
      setOpMsg(err.response?.data?.detail || 'Ошибка создания')
    }
  }

  const handleToggleOperator = async (id) => {
    setOpMsg('')
    try {
      await api.patch(`/users/${id}/toggle-active`)
      await loadOperators()
    } catch (err) {
      setOpMsg(err.response?.data?.detail || 'Ошибка изменения статуса')
    }
  }

  const fmt = (val) => `${Number(val || 0).toLocaleString('ru-RU')} ₽`

  const applyPreset = (daysAgo) => {
    setStartDate(dateOffsetStr(daysAgo))
    setEndDate(dateOffsetStr(0))
  }

  const trendChart = data && {
    labels: data.daily_trend.map((d) =>
      new Date(d.date).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
    ),
    datasets: [
      {
        label: 'Чистая выручка (₽)',
        data: data.daily_trend.map((d) => d.revenue),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.15)',
        tension: 0.3,
        fill: true,
        pointRadius: 4,
      },
    ],
  }

  const servicesChart = data && {
    labels: ['Арена AW', 'Зона отдыха', 'Одиночные VR', 'PS5', 'Автосимулятор'],
    datasets: [
      {
        label: 'Выручка (₽)',
        data: [
          data.services.aw,
          data.services.lounge,
          data.services.single,
          data.services.ps5,
          data.services.autosim,
        ],
        backgroundColor: ['#6366f1', '#10b981', '#0ea5e9', '#f59e0b', '#ec4899'],
        borderRadius: 6,
      },
    ],
  }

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
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap gap-4 items-end justify-between">
          <div className="flex flex-wrap gap-4 items-end">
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

          {/* Быстрые периоды */}
          <div className="flex gap-2">
            {[
              ['Сегодня', 0],
              ['7 дней', 6],
              ['30 дней', 29],
            ].map(([label, days]) => (
              <button
                key={label}
                onClick={() => applyPreset(days)}
                className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs px-3 py-1.5 rounded-lg transition"
              >
                {label}
              </button>
            ))}
          </div>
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

            {/* Динамика выручки по дням */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold mb-4">Динамика чистой выручки по дням</h3>
              {data.daily_trend.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-sm text-slate-500">
                  Нет данных за выбранный период
                </div>
              ) : (
                <div className="h-64">
                  <Line
                    data={trendChart}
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
              )}
            </div>

            {/* Графики по услугам и оплатам */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-4">Выручка по направлениям</h3>
                <div className="h-64">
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
                <div className="h-64 flex items-center justify-center">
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

            {/* Рейтинг операторов + Контроль смен */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              {/* Таблица операторов */}
              <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-800">
                  <h3 className="text-sm font-semibold">Показатели администраторов</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-800/70 text-slate-400 uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Сотрудник</th>
                        <th className="px-3 py-2.5">Сделок</th>
                        <th className="px-3 py-2.5">Гостей</th>
                        <th className="px-3 py-2.5">Выручка</th>
                        <th className="px-3 py-2.5">Ср. чек</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {data.operators.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="px-4 py-6 text-center text-slate-500">Нет данных</td>
                        </tr>
                      ) : (
                        data.operators.map((op) => (
                          <tr key={op.operator_id} className="hover:bg-slate-800/40">
                            <td className="px-3 py-2.5 font-medium">{op.operator_name}</td>
                            <td className="px-3 py-2.5">{op.deals_count}</td>
                            <td className="px-3 py-2.5">{op.guests_count}</td>
                            <td className="px-3 py-2.5 text-emerald-400 font-semibold">{fmt(op.net_revenue)}</td>
                            <td className="px-3 py-2.5 text-indigo-300">{fmt(op.avg_check)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Журнал смен и сверка наличности */}
              <div className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-800">
                  <h3 className="text-sm font-semibold">Контроль смен и кассы</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-800/70 text-slate-400 uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Смена</th>
                        <th className="px-3 py-2.5">Точка</th>
                        <th className="px-3 py-2.5">Оператор</th>
                        <th className="px-3 py-2.5">Начало</th>
                        <th className="px-3 py-2.5">Нал. продажи</th>
                        <th className="px-3 py-2.5">Инкасс.</th>
                        <th className="px-3 py-2.5">Расчет / Факт</th>
                        <th className="px-3 py-2.5">Разница</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {data.shifts.length === 0 ? (
                        <tr>
                          <td colSpan="8" className="px-4 py-6 text-center text-slate-500">Смен за период нет</td>
                        </tr>
                      ) : (
                        data.shifts.map((s) => {
                          const diffColor =
                            s.cash_diff === null
                              ? 'text-slate-400'
                              : s.cash_diff === 0
                              ? 'text-emerald-400'
                              : s.cash_diff < 0
                              ? 'text-rose-400 font-bold'
                              : 'text-amber-400 font-semibold'

                          return (
                            <tr key={s.shift_id} className="hover:bg-slate-800/40">
                              <td className="px-3 py-2">
                                #{s.shift_id}{' '}
                                {!s.is_closed && (
                                  <span className="bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded text-[10px]">
                                    открыта
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2 font-medium">{s.location_name}</td>
                              <td className="px-3 py-2">{s.operator_name}</td>
                              <td className="px-3 py-2 text-slate-400">
                                {new Date(s.opened_at).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}{' '}
                                {new Date(s.opened_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="px-3 py-2">{s.cash_sales} ₽</td>
                              <td className="px-3 py-2 text-slate-400">{s.cash_taken} ₽</td>
                              <td className="px-3 py-2">
                                {s.expected_cash} / {s.is_closed ? `${s.end_cash} ₽` : '—'}
                              </td>
                              <td className={`px-3 py-2 ${diffColor}`}>
                                {s.cash_diff === null
                                  ? 'В работе'
                                  : s.cash_diff === 0
                                  ? '0 ₽ (ОК)'
                                  : `${s.cash_diff > 0 ? '+' : ''}${s.cash_diff} ₽`}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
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

        {/* Управление аккаунтами операторов */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold">Управление аккаунтами операторов</h3>
            {opMsg && <span className="text-xs text-emerald-400">{opMsg}</span>}
          </div>

          <form onSubmit={handleCreateOperator} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Логин (например, ivan)"
              value={opUsername}
              onChange={(e) => setOpUsername(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Имя / ФИО (например, Иван)"
              value={opFullName}
              onChange={(e) => setOpFullName(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              required
              minLength="4"
              placeholder="Пароль"
              value={opPassword}
              onChange={(e) => setOpPassword(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-500 font-medium rounded-lg py-1.5 text-sm transition"
            >
              + Добавить оператора
            </button>
          </form>

          <div className="divide-y divide-slate-800 text-xs">
            {operatorsList.map((op) => (
              <div key={op.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <span className="font-medium text-slate-200">{op.full_name}</span>{' '}
                  <span className="text-slate-400">(@{op.username})</span>
                  {!op.is_active && (
                    <span className="ml-2 bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded text-[11px]">
                      заблокирован
                    </span>
                  )}
                </div>
                <button
                  onClick={() => handleToggleOperator(op.id)}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    op.is_active
                      ? 'bg-slate-800 hover:bg-rose-600/30 text-rose-300 border border-slate-700'
                      : 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-600/40'
                  }`}
                >
                  {op.is_active ? 'Заблокировать' : 'Разблокировать'}
                </button>
              </div>
            ))}
          </div>
        </div>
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