import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis,
} from 'recharts'

function CalorieTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const date = new Date(`${label}T00:00:00`)
  return (
    <div className="calorie-chart-tooltip">
      <span>{date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
      <strong>{Math.round(payload[0].value).toLocaleString('vi-VN')} kcal</strong>
    </div>
  )
}

export default function CalorieHistoryCharts({ data, targetCalories, mini = false, area = false }) {
  const chartProps = {
    data,
    margin: mini ? { top: 3, right: 0, bottom: 0, left: 0 } : { top: 8, right: 12, bottom: 4, left: 0 },
  }
  const chart = (Chart) => (
    <ResponsiveContainer width="100%" height="100%">
      <Chart {...chartProps}>
        {!mini && <CartesianGrid stroke="#1e293b" strokeDasharray="4 5" vertical={false} />}
        {!mini && <XAxis
          dataKey="date"
          tickFormatter={(value) => new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}
          tick={{ fill: '#94a3b8', fontSize: 10 }}
          tickLine={false}
          axisLine={{ stroke: '#334155' }}
          minTickGap={26}
        />}
        {!mini && <Tooltip content={<CalorieTooltip />} />}
        {targetCalories > 0 && (
          <ReferenceLine
            y={targetCalories}
            stroke={mini ? 'rgba(245, 158, 11, .45)' : '#f59e0b'}
            strokeDasharray="4 4"
            ifOverflow="extendDomain"
          />
        )}
        {area ? (
          <Area
            type="monotone"
            dataKey="calories"
            stroke="#34d399"
            fill="rgba(52, 211, 153, .16)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        ) : (
          <Bar
            dataKey="calories"
            fill="#34d399"
            radius={mini ? [2, 2, 0, 0] : [3, 3, 0, 0]}
            isAnimationActive={false}
          />
        )}
      </Chart>
    </ResponsiveContainer>
  )

  if (mini) {
    return (
      <div className="calorie-history-mini-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
            {targetCalories > 0 && <ReferenceLine y={targetCalories} stroke="rgba(245, 158, 11, .45)" strokeDasharray="3 3" ifOverflow="extendDomain" />}
            <Bar dataKey="calories" fill="#34d399" radius={[2, 2, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    )
  }

  return chart(area ? AreaChart : BarChart)
}
