import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  GitBranch,
  MapPin,
  RotateCcw,
  Store,
  Swords,
} from 'lucide-react'
import { useState } from 'react'
import { SECOND_STORE_PRESETS } from '../../data/zhongliData'
import type { PoiItem, SecondStoreAnalysis } from '../../types'

interface ExpansionModuleProps {
  expansionSimMode: boolean
  onToggleSimMode: () => void
  secondStore: SecondStoreAnalysis | null
  onPlaceSecondStore: (coords: [number, number], label?: string) => void
  onResetSecondStore: () => void
  pois: PoiItem[]
  selectedPoiId: string | null
  onSelectPoi: (poiId: string) => void
}

export function ExpansionModule({
  expansionSimMode,
  onToggleSimMode,
  secondStore,
  onPlaceSecondStore,
  onResetSecondStore,
  pois,
  selectedPoiId,
  onSelectPoi,
}: ExpansionModuleProps) {
  const [subTab, setSubTab] = useState<'sim' | 'competitors'>('sim')
  const [poiFilter, setPoiFilter] = useState<'competitor' | 'landmark'>('competitor')

  const displayedPois = pois.filter((p) => (poiFilter === 'competitor' ? p.isCompetitor : !p.isCompetitor))

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Segmented Pill Switcher */}
      <div className="px-5 pt-1 pb-3">
        <div className="grid grid-cols-2 rounded-full bg-[#F4F5F4] p-1">
          <button
            type="button"
            id="exp-tab-sim"
            onClick={() => setSubTab('sim')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'sim'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            虛擬二店選址
          </button>
          <button
            type="button"
            id="exp-tab-comp"
            onClick={() => setSubTab('competitors')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'competitors'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            競品威脅分析
          </button>
        </div>
      </div>

      {subTab === 'sim' ? (
        <div className="drawer-scroll flex-1 space-y-3 overflow-y-auto px-5 pb-5">
          {/* Simulation Mode Activation Card */}
          <div className="rounded-[16px] border-[1.5px] border-[#1C1D1F] bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1C1D1F]">
                  <GitBranch className="h-4 w-4 text-[#E85D2A]" />
                  二店選址與業績分食模擬器
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#686D76]">
                  開啟模式後點擊地圖任意位置，即刻比對與「廣州路141號創始店」的 H3 重疊熱區與分食風險。
                </p>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                id="btn-toggle-sim-mode"
                onClick={onToggleSimMode}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-[12px] font-bold transition-all cursor-pointer ${
                  expansionSimMode
                    ? 'bg-[#C4F042] text-[#1C1D1F] border border-[#1C1D1F]'
                    : 'bg-[#1C1D1F] text-white hover:bg-[#323438]'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {expansionSimMode ? '模擬模式運作中（點擊地圖放點）' : '開啟地圖自由選址模式'}
              </button>
              {secondStore && (
                <button
                  type="button"
                  onClick={onResetSecondStore}
                  title="清除二店點位"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F7F8F7] text-[#1C1D1F] hover:bg-[#EFEFEF] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Live Cannibalization Analysis Result */}
          {secondStore ? (
            <div
              className={`rounded-[16px] p-4 border-[1.5px] ${
                secondStore.isHighRisk
                  ? 'border-[#E85D2A] bg-[#FFF5F2]'
                  : 'border-[#1C1D1F] bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#1C1D1F]">
                  <Store className="h-4 w-4" />
                  {secondStore.name}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                    secondStore.isHighRisk
                      ? 'bg-[#E85D2A] text-white'
                      : 'bg-[#C4F042] text-[#1C1D1F]'
                  }`}
                >
                  {secondStore.isHighRisk ? '分食警示 >25%' : '健康選址'}
                </span>
              </div>

              {/* 3 KPI Tiles */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white/90 p-2.5 border border-black/5">
                  <div className="text-[10px] text-[#8C9199]">預估月營收</div>
                  <div className="mt-0.5 font-mono text-[14px] font-bold text-[#1C1D1F]">
                    {(secondStore.estimatedMonthlyRev / 10000).toFixed(1)}萬
                  </div>
                </div>
                <div className="rounded-xl bg-white/90 p-2.5 border border-black/5">
                  <div className="text-[10px] text-[#8C9199]">新增覆蓋人口</div>
                  <div className="mt-0.5 font-mono text-[14px] font-bold text-[#1C1D1F]">
                    +{(secondStore.newPopulation / 1000).toFixed(1)}k
                  </div>
                </div>
                <div className="rounded-xl bg-white/90 p-2.5 border border-black/5">
                  <div className="text-[10px] text-[#8C9199]">業績分食率</div>
                  <div
                    className={`mt-0.5 font-mono text-[14px] font-bold ${
                      secondStore.isHighRisk ? 'text-[#E85D2A]' : 'text-[#15803D]'
                    }`}
                  >
                    {secondStore.cannibalizationPct}%
                  </div>
                </div>
              </div>

              {/* Cannibalization Gauge Bar */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-[10.5px]">
                  <span className="text-[#686D76]">
                    重疊 H3 網格：{secondStore.overlappingHexIds.length} 格（斜線標示）
                  </span>
                  <span className="font-mono font-bold text-[#E85D2A]">警戒線 25%</span>
                </div>
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-black/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, secondStore.cannibalizationPct * 1.5)}%`,
                      backgroundColor: secondStore.isHighRisk ? '#E85D2A' : '#65A30D',
                    }}
                  />
                  {/* 25% threshold marker */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#1C1D1F]"
                    style={{ left: `${25 * 1.5}%` }}
                  />
                </div>
              </div>

              {/* Risk / Recommendation Box */}
              <div
                className={`mt-3 flex items-start gap-2 rounded-xl p-2.5 text-[11px] leading-relaxed ${
                  secondStore.isHighRisk
                    ? 'bg-[#E85D2A]/12 text-[#9A3412]'
                    : 'bg-[#F7F8F7] text-[#374151]'
                }`}
              >
                {secondStore.isHighRisk ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E85D2A]" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4D7C0F]" />
                )}
                <span>{secondStore.recommendation}</span>
              </div>
            </div>
          ) : (
            <div className="rounded-[14px] border border-dashed border-[#D1D5DB] bg-[#F7F8F7] p-4 text-center text-[11.5px] text-[#686D76]">
              尚未放置二店點位，請點選下方推薦候選商圈或直接在地圖上點擊模擬。
            </div>
          )}

          {/* Quick Candidate Site Presets */}
          <div className="pt-1">
            <div className="mb-2 text-[11.5px] font-bold text-[#686D76]">中壢四大候選二店點位一鍵實測</div>
            <div className="space-y-2">
              {SECOND_STORE_PRESETS.map((cand) => {
                const isSelected = secondStore?.name === cand.name
                return (
                  <button
                    key={cand.id}
                    type="button"
                    id={`preset-${cand.id}`}
                    onClick={() => onPlaceSecondStore(cand.coords, cand.name)}
                    className={`w-full rounded-[14px] p-3.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-[1.5px] border-[#1C1D1F]'
                        : 'bg-[#F7F8F7] border border-transparent hover:border-[#D9DCDA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#1C1D1F]">
                        <MapPin className="h-3.5 w-3.5 text-[#E85D2A]" />
                        {cand.name}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#686D76]">
                        月租 ~${(cand.rentEstimate / 1000).toFixed(0)}k
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#686D76]">{cand.note}</p>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Sub-tab 2: 周邊競品與聚客地標分析 */
        <div className="drawer-scroll flex-1 space-y-3 overflow-y-auto px-5 pb-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPoiFilter('competitor')}
              className={`flex-1 rounded-xl py-2 text-[12px] font-bold transition-colors cursor-pointer ${
                poiFilter === 'competitor'
                  ? 'bg-[#1C1D1F] text-white'
                  : 'bg-[#F7F8F7] text-[#686D76] hover:text-[#1C1D1F]'
              }`}
            >
              同業競品 ({pois.filter((p) => p.isCompetitor).length})
            </button>
            <button
              type="button"
              onClick={() => setPoiFilter('landmark')}
              className={`flex-1 rounded-xl py-2 text-[12px] font-bold transition-colors cursor-pointer ${
                poiFilter === 'landmark'
                  ? 'bg-[#1C1D1F] text-white'
                  : 'bg-[#F7F8F7] text-[#686D76] hover:text-[#1C1D1F]'
              }`}
            >
              聚客地標 ({pois.filter((p) => !p.isCompetitor).length})
            </button>
          </div>

          <div className="space-y-2">
            {displayedPois.map((poi) => {
              const isSelected = poi.id === selectedPoiId
              return (
                <div
                  key={poi.id}
                  onClick={() => onSelectPoi(poi.id)}
                  className={`rounded-[14px] p-3.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[1.5px] border-[#1C1D1F] shadow-sm'
                      : 'bg-[#F7F8F7] border border-transparent hover:border-[#D9DCDA]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-bold text-[#1C1D1F]">{poi.name}</div>
                      <div className="mt-0.5 text-[11px] text-[#686D76]">
                        {poi.address}・距本店 {poi.distanceKm} km
                      </div>
                    </div>
                    {poi.isCompetitor ? (
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                          poi.threatLevel === '高'
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : poi.threatLevel === '中'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#EFEFEF] text-[#686D76]'
                        }`}
                      >
                        威脅：{poi.threatLevel}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-md bg-[#C4F042] px-2 py-0.5 text-[10.5px] font-bold text-[#1C1D1F]">
                        {poi.categoryLabel}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#4B5563]">
                    <span className="flex items-center gap-1">
                      <Swords className="h-3 w-3 text-[#8C9199]" />
                      均消 NT$ {poi.avgTicket}
                    </span>
                    <span>{poi.lunchTraffic}</span>
                  </div>

                  {isSelected && (
                    <div className="mt-2.5 border-t border-[#EFEFEF] pt-2 text-[11px] leading-relaxed text-[#4B5563]">
                      <span className="font-bold text-[#1C1D1F]">應對策略：</span>
                      {poi.strategyNote}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
