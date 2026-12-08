import { Building2, Filter, Flame, Hexagon, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BUILDING_LABELS } from '../../data/zhongliData'
import type { BuildingType, H3CellData, HexMetric } from '../../types'

interface TradeAreaModuleProps {
  hexCells: H3CellData[]
  hexMetric: HexMetric
  onChangeMetric: (m: HexMetric) => void
  buildingFilter: BuildingType | 'all'
  onChangeBuildingFilter: (b: BuildingType | 'all') => void
  highEmpOnly: boolean
  onToggleHighEmpOnly: () => void
  selectedHexId: string | null
  onSelectHex: (hexId: string) => void
}

const METRIC_OPTIONS: { id: HexMetric; label: string; desc: string }[] = [
  { id: 'potential', label: '綜合潛力總分', desc: '就業・居住・訂單加權' },
  { id: 'employment', label: '平日午間就業人口', desc: '商辦・廠辦・校園剛需' },
  { id: 'residential', label: '居住人口密度', desc: '社區晚餐與週末外帶' },
  { id: 'orders', label: '歷史訂單熱度', desc: '本店近 30 日實績分佈' },
]

export function TradeAreaModule({
  hexCells,
  hexMetric,
  onChangeMetric,
  buildingFilter,
  onChangeBuildingFilter,
  highEmpOnly,
  onToggleHighEmpOnly,
  selectedHexId,
  onSelectHex,
}: TradeAreaModuleProps) {
  const [subTab, setSubTab] = useState<'metrics' | 'filters'>('metrics')

  const filteredCells = useMemo(() => {
    return hexCells
      .filter((c) => {
        if (buildingFilter !== 'all' && c.dominantBuilding !== buildingFilter) return false
        if (highEmpOnly && c.employmentPop <= 500) return false
        return true
      })
      .sort((a, b) => {
        if (hexMetric === 'potential') return b.potentialScore - a.potentialScore
        if (hexMetric === 'employment') return b.employmentPop - a.employmentPop
        if (hexMetric === 'residential') return b.residentialPop - a.residentialPop
        return b.historicalOrders - a.historicalOrders
      })
  }, [hexCells, buildingFilter, highEmpOnly, hexMetric])

  const summary = useMemo(() => {
    const inSvc = filteredCells.filter((c) => c.inServiceArea)
    return {
      count: filteredCells.length,
      inServiceCount: inSvc.length,
      totalEmp: filteredCells.reduce((s, c) => s + c.employmentPop, 0),
      avgScore: filteredCells.length
        ? Math.round(filteredCells.reduce((s, c) => s + c.potentialScore, 0) / filteredCells.length)
        : 0,
    }
  }, [filteredCells])

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Segmented Pill Switcher */}
      <div className="px-5 pt-1 pb-3">
        <div className="grid grid-cols-2 rounded-full bg-[#F4F5F4] p-1">
          <button
            type="button"
            id="trade-tab-metrics"
            onClick={() => setSubTab('metrics')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'metrics'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            H3 熱區維度
          </button>
          <button
            type="button"
            id="trade-tab-filters"
            onClick={() => setSubTab('filters')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'filters'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            大樓與人口篩選
          </button>
        </div>
      </div>

      <div className="drawer-scroll flex-1 space-y-3 overflow-y-auto px-5 pb-5">
        {subTab === 'metrics' ? (
          /* Dimension Switcher */
          <div className="rounded-[16px] bg-[#F7F8F7] p-3.5 border border-[#ECEEED]">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[12px] font-bold text-[#1C1D1F]">
                <Hexagon className="h-3.5 w-3.5 text-[#E85D2A]" />
                切換 H3 蜂巢網格計算維度
              </span>
              <span className="font-mono text-[10.5px] text-[#686D76]">
                Res 9 ・ {hexCells.length} 格
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {METRIC_OPTIONS.map((opt) => {
                const active = hexMetric === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    id={`metric-${opt.id}`}
                    onClick={() => onChangeMetric(opt.id)}
                    className={`rounded-xl p-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#1C1D1F] text-white shadow-sm'
                        : 'bg-white text-[#1C1D1F] border border-[#E5E7EB] hover:border-[#1C1D1F]'
                    }`}
                  >
                    <div className="text-[12px] font-bold leading-snug">{opt.label}</div>
                    <div className={`mt-0.5 text-[10px] ${active ? 'text-[#C4F042]' : 'text-[#8C9199]'}`}>
                      {opt.desc}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          /* Multi-dimensional Building & Employment Filters */
          <div className="rounded-[16px] bg-[#F7F8F7] p-3.5 border border-[#ECEEED] space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[12px] font-bold text-[#1C1D1F]">
                <Filter className="h-3.5 w-3.5 text-[#E85D2A]" />
                精準鎖定高需求深橘紅六角格
              </span>
              {(buildingFilter !== 'all' || highEmpOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeBuildingFilter('all')
                    if (highEmpOnly) onToggleHighEmpOnly()
                  }}
                  className="text-[11px] font-semibold text-[#E85D2A] hover:underline cursor-pointer"
                >
                  重設條件
                </button>
              )}
            </div>

            {/* High Employment > 500 toggle */}
            <label className="flex items-center justify-between rounded-xl bg-white p-3 border border-[#E5E7EB] cursor-pointer">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#E85D2A]" />
                <div>
                  <div className="text-[12px] font-bold text-[#1C1D1F]">只高亮「就業人口 &gt; 500 人」</div>
                  <div className="text-[10.5px] text-[#686D76]">濾除低午間密度街廓，聚焦團訂核心</div>
                </div>
              </div>
              <input
                id="filter-high-emp"
                type="checkbox"
                checked={highEmpOnly}
                onChange={onToggleHighEmpOnly}
                className="h-4 w-4 accent-[#E85D2A] cursor-pointer"
              />
            </label>

            {/* Building Attribute Pills */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#686D76]">
                <Building2 className="h-3.5 w-3.5" />
                依主力大樓屬性過濾
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeBuildingFilter('all')}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                    buildingFilter === 'all'
                      ? 'bg-[#1C1D1F] text-white'
                      : 'bg-white border border-[#E5E7EB] text-[#4B5563] hover:border-[#1C1D1F]'
                  }`}
                >
                  全部屬性
                </button>
                {(Object.keys(BUILDING_LABELS) as BuildingType[]).map((key) => {
                  const active = buildingFilter === key
                  return (
                    <button
                      key={key}
                      type="button"
                      id={`filter-bldg-${key}`}
                      onClick={() => onChangeBuildingFilter(key)}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#E85D2A] text-white'
                          : 'bg-white border border-[#E5E7EB] text-[#4B5563] hover:border-[#1C1D1F]'
                      }`}
                    >
                      {BUILDING_LABELS[key].label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Filtered KPI Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-[12px] bg-[#F7F8F7] p-2.5 text-center">
            <div className="text-[10px] text-[#8C9199]">符合網格數</div>
            <div className="mt-0.5 font-mono text-[15px] font-bold text-[#1C1D1F]">
              {summary.count}
              <span className="ml-0.5 text-[10px] font-normal text-[#686D76]">格</span>
            </div>
          </div>
          <div className="rounded-[12px] bg-[#F7F8F7] p-2.5 text-center">
            <div className="text-[10px] text-[#8C9199]">總午間就業</div>
            <div className="mt-0.5 font-mono text-[15px] font-bold text-[#E85D2A]">
              {(summary.totalEmp / 1000).toFixed(1)}k
            </div>
          </div>
          <div className="rounded-[12px] bg-[#F7F8F7] p-2.5 text-center">
            <div className="text-[10px] text-[#8C9199]">平均潛力分</div>
            <div className="mt-0.5 font-mono text-[15px] font-bold text-[#1C1D1F]">{summary.avgScore}</div>
          </div>
        </div>

        {/* Ranked H3 Hot-Zone Cards */}
        <div className="flex items-center justify-between px-0.5">
          <span className="flex items-center gap-1 text-[11.5px] font-bold text-[#686D76]">
            <Flame className="h-3.5 w-3.5 text-[#E85D2A]" />
            高潛力六角熱區排行（點擊定位並檢視）
          </span>
          <span className="text-[10.5px] text-[#9AA0A6]">前 12 名</span>
        </div>

        <div className="space-y-2">
          {filteredCells.slice(0, 12).map((cell, idx) => {
            const isSelected = cell.h3Index === selectedHexId
            const bldg = BUILDING_LABELS[cell.dominantBuilding]
            return (
              <div
                key={cell.h3Index}
                onClick={() => onSelectHex(cell.h3Index)}
                className={`rounded-[14px] p-3.5 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white border-[1.5px] border-[#1C1D1F] shadow-sm'
                    : 'bg-[#F7F8F7] border border-transparent hover:border-[#D9DCDA]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#1C1D1F] font-mono text-[9.5px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <span className="truncate text-[13px] font-bold text-[#1C1D1F]">{cell.blockName}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: bldg.bg, color: bldg.color }}
                      >
                        {bldg.label}
                      </span>
                      <span className="font-mono text-[10.5px] text-[#8C9199]">{cell.shortId}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-[14px] font-bold text-[#E85D2A]">
                      {hexMetric === 'potential'
                        ? `${cell.potentialScore} 分`
                        : hexMetric === 'employment'
                          ? `${cell.employmentPop.toLocaleString()} 人`
                          : hexMetric === 'residential'
                            ? `${cell.residentialPop.toLocaleString()} 人`
                            : `${cell.historicalOrders} 單`}
                    </div>
                    <div className="text-[10px] text-[#686D76]">
                      {cell.inServiceArea ? '服務圈內' : '圈外潛力'}・{cell.distanceKm}km
                    </div>
                  </div>
                </div>

                {isSelected && (
                  <div className="mt-2.5 border-t border-[#EFEFEF] pt-2 text-[11px] leading-relaxed text-[#4B5563]">
                    <span className="font-bold text-[#1C1D1F]">開發建議：</span>
                    {cell.offPeakAdvice}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
