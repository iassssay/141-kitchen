import {
  Calendar,
  ChefHat,
  CloudRain,
  Download,
  GraduationCap,
  Sun,
  TrendingUp,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { BASE_PREP_ITEMS, SEVEN_DAY_FORECAST } from '../../data/zhongliData'

interface ForecastModuleProps {
  onToast: (msg: string) => void
}

type WeatherScenario = 'rain80' | 'cloudy' | 'sunny'
type AcademicScenario = 'semester' | 'midterm' | 'vacation'

const WEATHER_CONFIG: Record<
  WeatherScenario,
  { label: string; desc: string; rainProb: number; deliveryBoost: number; totalFactor: number }
> = {
  rain80: {
    label: '明日降雨 80%',
    desc: '中壢陣雨・外送單預估 +28%',
    rainProb: 80,
    deliveryBoost: 28,
    totalFactor: 1.24,
  },
  cloudy: {
    label: '多雲偏涼 17°C',
    desc: '微幅升溫熱食需求 +8%',
    rainProb: 25,
    deliveryBoost: 8,
    totalFactor: 1.07,
  },
  sunny: {
    label: '晴朗舒適 22°C',
    desc: '常態外帶與堂食基準',
    rainProb: 10,
    deliveryBoost: 0,
    totalFactor: 1.0,
  },
}

const ACADEMIC_CONFIG: Record<
  AcademicScenario,
  { label: string; desc: string; factor: number }
> = {
  semester: { label: '開學週（常態）', desc: '健行科大＋東興國中全員到校', factor: 1.08 },
  midterm: { label: '期中／期末考週', desc: '校園研究室與系辦團訂激增 +18%', factor: 1.18 },
  vacation: { label: '寒暑假期間', desc: '學生流減緩，轉攻廠辦與住宅', factor: 0.84 },
}

export function ForecastModule({ onToast }: ForecastModuleProps) {
  const [subTab, setSubTab] = useState<'prep' | 'trend'>('prep')
  const [weather, setWeather] = useState<WeatherScenario>('rain80')
  const [academic, setAcademic] = useState<AcademicScenario>('semester')

  const weatherMeta = WEATHER_CONFIG[weather]
  const academicMeta = ACADEMIC_CONFIG[academic]
  const combinedMultiplier = weatherMeta.totalFactor * academicMeta.factor

  const predictedTomorrowOrders = Math.round(256 * combinedMultiplier)
  const deliverySharePct = weather === 'rain80' ? 68 : weather === 'cloudy' ? 54 : 46
  const peakRidersNeeded = predictedTomorrowOrders >= 330 ? 6 : predictedTomorrowOrders >= 275 ? 5 : 4
  const groupVanNeeded = predictedTomorrowOrders >= 310 ? 2 : 1

  const adjustedPrep = useMemo(() => {
    return BASE_PREP_ITEMS.map((item) => {
      const scaled = item.baseQty * combinedMultiplier
      const qty = item.unit === '箱' ? Number(scaled.toFixed(1)) : Math.round(scaled)
      return { ...item, qty }
    })
  }, [combinedMultiplier])

  const chartSeries = useMemo(() => {
    return SEVEN_DAY_FORECAST.map((d) =>
      d.isTomorrow
        ? { ...d, predictedOrders: predictedTomorrowOrders, rainProb: weatherMeta.rainProb }
        : d,
    )
  }, [predictedTomorrowOrders, weatherMeta.rainProb])

  // SVG Chart coordinates
  const maxVal = Math.max(...chartSeries.map((d) => Math.max(d.historicalOrders, d.predictedOrders)), 380)
  const chartW = 310
  const chartH = 112
  const padX = 18
  const padY = 14
  const stepX = (chartW - padX * 2) / (chartSeries.length - 1)
  const toY = (v: number) => chartH - padY - ((v - 140) / (maxVal - 140)) * (chartH - padY * 2)

  const predPath = chartSeries
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${padX + i * stepX} ${toY(d.predictedOrders)}`)
    .join(' ')
  const histPath = chartSeries
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${padX + i * stepX} ${toY(d.historicalOrders)}`)
    .join(' ')

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Segmented Pill Switcher */}
      <div className="px-5 pt-1 pb-3">
        <div className="grid grid-cols-2 rounded-full bg-[#F4F5F4] p-1">
          <button
            type="button"
            id="fc-tab-prep"
            onClick={() => setSubTab('prep')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'prep'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            明日備料清單
          </button>
          <button
            type="button"
            id="fc-tab-trend"
            onClick={() => setSubTab('trend')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'trend'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            7日銷量與因子
          </button>
        </div>
      </div>

      <div className="drawer-scroll flex-1 space-y-3 overflow-y-auto px-5 pb-5">
        {/* Tomorrow AI Prediction Hero Card */}
        <div className="rounded-[16px] border-[1.5px] border-[#1C1D1F] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[12px] font-bold text-[#1C1D1F]">
              <TrendingUp className="h-4 w-4 text-[#E85D2A]" />
              明日（12/08 週一）AI 銷量預測
            </span>
            <span className="rounded-md bg-[#C4F042] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#1C1D1F]">
              外送 {weatherMeta.deliveryBoost >= 0 ? `+${weatherMeta.deliveryBoost}%` : `${weatherMeta.deliveryBoost}%`}
            </span>
          </div>

          <div className="mt-2.5 flex items-end justify-between">
            <div>
              <div className="font-mono text-[28px] font-bold leading-none text-[#1C1D1F]">
                {predictedTomorrowOrders}
                <span className="ml-1 text-[12px] font-semibold text-[#686D76]">份餐盒</span>
              </div>
              <div className="mt-1 text-[11px] text-[#686D76]">
                外送佔比預估 <strong className="text-[#1C1D1F]">{deliverySharePct}%</strong> ・ 降雨機率{' '}
                <strong className="text-[#E85D2A]">{weatherMeta.rainProb}%</strong>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-[#8C9199]">預估明日營收</div>
              <div className="font-mono text-[15px] font-bold text-[#1C1D1F]">
                NT$ {(predictedTomorrowOrders * 138).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Interactive Scenario Pills (Weather + Academic Calendar) */}
          <div className="mt-3 space-y-2 border-t border-[#EFEFEF] pt-3">
            <div>
              <div className="mb-1 flex items-center gap-1 text-[10.5px] font-bold text-[#686D76]">
                {weather === 'rain80' ? (
                  <CloudRain className="h-3.5 w-3.5 text-[#E85D2A]" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-[#F59E0B]" />
                )}
                中壢區天氣預報因子
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(WEATHER_CONFIG) as WeatherScenario[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setWeather(k)}
                    className={`rounded-lg py-1.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                      weather === k
                        ? 'bg-[#1C1D1F] text-white'
                        : 'bg-[#F7F8F7] text-[#4B5563] hover:bg-[#EAECEB]'
                    }`}
                  >
                    {WEATHER_CONFIG[k].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center gap-1 text-[10.5px] font-bold text-[#686D76]">
                <GraduationCap className="h-3.5 w-3.5 text-[#1C1D1F]" />
                大專院校行事曆因子（健行科大）
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(ACADEMIC_CONFIG) as AcademicScenario[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setAcademic(k)}
                    className={`rounded-lg py-1.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                      academic === k
                        ? 'bg-[#1C1D1F] text-white'
                        : 'bg-[#F7F8F7] text-[#4B5563] hover:bg-[#EAECEB]'
                    }`}
                  >
                    {ACADEMIC_CONFIG[k].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {subTab === 'prep' ? (
          <>
            {/* Rider Shift Recommendation Strip */}
            <div className="flex items-center justify-between rounded-[14px] bg-[#1C1D1F] px-4 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#C4F042] text-[#1C1D1F]">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-[12px] font-bold">明日午間尖峰（11:30-13:00）排班建議</div>
                  <div className="text-[10.5px] text-white/70">
                    建議配置 <strong className="text-[#C4F042]">{peakRidersNeeded} 名機車外送員</strong> ＋{' '}
                    <strong className="text-[#E6D6FA]">{groupVanNeeded} 台團訂專車</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Kitchen Procurement & Prep Table */}
            <div className="flex items-center justify-between px-0.5 pt-1">
              <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#686D76]">
                <ChefHat className="h-3.5 w-3.5 text-[#E85D2A]" />
                明日廚房採購與前處理建議表
              </span>
              <button
                type="button"
                onClick={() =>
                  onToast(
                    `已匯出 12/08 明日備料採購單（白米 ${adjustedPrep[0].qty}kg、排骨 ${adjustedPrep[1].qty}片、雞腿 ${adjustedPrep[2].qty}片）並同步至供應商群組`,
                  )
                }
                className="flex items-center gap-1 rounded-lg bg-[#F7F8F7] px-2.5 py-1 text-[10.5px] font-bold text-[#1C1D1F] hover:bg-[#E5E7EB] cursor-pointer"
              >
                <Download className="h-3 w-3" />
                匯出採購單
              </button>
            </div>

            <div className="space-y-2">
              {adjustedPrep.map((row) => (
                <div
                  key={row.id}
                  className="rounded-[14px] bg-[#F7F8F7] p-3.5 border border-[#ECEEED]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-white px-1.5 py-0.5 text-[9.5px] font-bold text-[#686D76] border border-[#E5E7EB]">
                          {row.category}
                        </span>
                        <span className="text-[13px] font-bold text-[#1C1D1F]">{row.item}</span>
                      </div>
                      <div className="mt-1 text-[10.5px] text-[#686D76]">{row.supplierNote}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-[16px] font-bold text-[#E85D2A]">{row.qty}</span>
                      <span className="ml-1 text-[11px] font-semibold text-[#1C1D1F]">{row.unit}</span>
                    </div>
                  </div>
                  <div className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-[10.5px] text-[#4B5563]">
                    <span className="font-bold text-[#1C1D1F]">前處理：</span>
                    {row.leadAction}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          /* Sub-tab 2: 7日銷量曲線與影響因子明細 */
          <div className="space-y-3">
            <div className="rounded-[16px] bg-[#F7F8F7] p-4 border border-[#ECEEED]">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-bold text-[#1C1D1F]">
                  <Calendar className="h-3.5 w-3.5 text-[#E85D2A]" />
                  歷史週銷量 vs AI 預測曲線
                </span>
                <div className="flex items-center gap-2.5 text-[10px]">
                  <span className="flex items-center gap-1 text-[#686D76]">
                    <span className="inline-block h-2 w-2 rounded-full bg-[#94A3B8]" />
                    歷史均值
                  </span>
                  <span className="flex items-center gap-1 font-bold text-[#E85D2A]">
                    <span className="inline-block h-2 w-2 rounded-full bg-[#E85D2A]" />
                    AI 預測
                  </span>
                </div>
              </div>

              <svg viewBox={`0 0 ${chartW} ${chartH + 22}`} className="w-full overflow-visible">
                {/* Horizontal subtle grid lines */}
                {[200, 260, 320, 380].map((v) => (
                  <g key={v}>
                    <line
                      x1={padX}
                      x2={chartW - padX}
                      y1={toY(v)}
                      y2={toY(v)}
                      stroke="#E2E4E3"
                      strokeDasharray="3 3"
                    />
                  </g>
                ))}
                {/* Historical line */}
                <path d={histPath} fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="4 3" />
                {/* Predicted line */}
                <path d={predPath} fill="none" stroke="#E85D2A" strokeWidth="2.8" strokeLinecap="round" />

                {/* Points & Day labels */}
                {chartSeries.map((d, i) => {
                  const x = padX + i * stepX
                  const y = toY(d.predictedOrders)
                  return (
                    <g key={d.dateStr}>
                      <circle
                        cx={x}
                        cy={y}
                        r={d.isTomorrow ? 5 : 3.2}
                        fill={d.isTomorrow ? '#C4F042' : '#E85D2A'}
                        stroke="#1C1D1F"
                        strokeWidth={d.isTomorrow ? 2 : 1}
                      />
                      {d.isTomorrow && (
                        <text
                          x={x - 4}
                          y={y - 9}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          fill="#1C1D1F"
                        >
                          {d.predictedOrders}
                        </text>
                      )}
                      <text
                        x={x}
                        y={chartH + 14}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight={d.isTomorrow ? '700' : '500'}
                        fill={d.isTomorrow ? '#1C1D1F' : '#686D76'}
                      >
                        {d.dayLabel}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>

            {/* Day-by-Day Table */}
            <div className="space-y-1.5">
              {chartSeries.map((d) => (
                <div
                  key={d.dateStr}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[12px] ${
                    d.isTomorrow
                      ? 'bg-white border-[1.5px] border-[#1C1D1F] font-bold'
                      : 'bg-[#F7F8F7] text-[#4B5563]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-[#8C9199]">{d.dateStr}</span>
                    <span className="text-[#1C1D1F]">{d.dayLabel}</span>
                    {d.rainProb >= 60 && (
                      <span className="rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[9.5px] font-bold text-[#B91C1C]">
                        降雨 {d.rainProb}%
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-mono">
                    <span className="text-[11px] text-[#8C9199]">歷史 {d.historicalOrders}</span>
                    <span className={d.isTomorrow ? 'text-[#E85D2A]' : 'text-[#1C1D1F]'}>
                      預測 {d.predictedOrders} 單
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
