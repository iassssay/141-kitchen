import { Award, Megaphone, Plus, Sparkles, Star, Tag } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BUILDING_LABELS } from '../../data/zhongliData'
import type { BuildingType, H3CellData, LsmCampaign } from '../../types'

interface MarketingModuleProps {
  campaigns: LsmCampaign[]
  activeCampaignId: string | null
  onSelectCampaign: (campaignId: string | null) => void
  onCreateCampaign: (campaign: LsmCampaign) => void
  hexCells: H3CellData[]
  onSelectHex: (hexId: string) => void
  onToast: (msg: string) => void
}

export function MarketingModule({
  campaigns,
  activeCampaignId,
  onSelectCampaign,
  onCreateCampaign,
  hexCells,
  onSelectHex,
  onToast,
}: MarketingModuleProps) {
  const [subTab, setSubTab] = useState<'campaigns' | 'ranking'>('campaigns')
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newBuilding, setNewBuilding] = useState<BuildingType>('office')
  const [newCode, setNewCode] = useState('141VIP88')

  const totals = useMemo(() => {
    const cost = campaigns.reduce((s, c) => s + c.costNtd, 0)
    const revenue = campaigns.reduce((s, c) => s + c.revenueNtd, 0)
    const sent = campaigns.reduce((s, c) => s + c.sentCount, 0)
    const redeemed = campaigns.reduce((s, c) => s + c.redeemedCount, 0)
    return {
      cost,
      revenue,
      roi: cost > 0 ? Math.round(((revenue - cost) / cost) * 100) : 0,
      redemption: sent > 0 ? ((redeemed / sent) * 100).toFixed(1) : '0.0',
    }
  }, [campaigns])

  const topRoiHexes = useMemo(() => {
    return hexCells
      .filter((h) => h.lsmRoiPct !== undefined)
      .sort((a, b) => (b.lsmRoiPct ?? 0) - (a.lsmRoiPct ?? 0))
      .slice(0, 10)
  }, [hexCells])

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    const targetHexes = hexCells
      .filter((h) => h.inServiceArea && h.dominantBuilding === newBuilding)
      .sort((a, b) => b.potentialScore - a.potentialScore)
      .slice(0, 8)

    const created: LsmCampaign = {
      id: `lsm-${Date.now()}`,
      name: newTitle.trim(),
      targetTag: BUILDING_LABELS[newBuilding].label,
      targetBuilding: newBuilding,
      offerTitle: `限定碼 ${newCode.toUpperCase()}・滿 NT$600 現折 NT$50`,
      couponCode: newCode.toUpperCase() || '141LSM',
      status: 'active',
      targetHexCount: targetHexes.length,
      targetHexIds: targetHexes.map((h) => h.h3Index),
      sentCount: 300,
      redeemedCount: 54,
      redemptionRate: 18.0,
      costNtd: 6500,
      revenueNtd: 27400,
      roiPct: 322,
      bestHexName: targetHexes[0]?.blockName ?? '廣州路核心生活圈',
    }
    onCreateCampaign(created)
    onSelectCampaign(created.id)
    setCreating(false)
    setNewTitle('')
    onToast(`已針對 ${targetHexes.length} 個「${BUILDING_LABELS[newBuilding].label}」網格派發 LSM 活動`)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Segmented Pill Switcher */}
      <div className="px-5 pt-1 pb-3">
        <div className="grid grid-cols-2 rounded-full bg-[#F4F5F4] p-1">
          <button
            type="button"
            id="lsm-tab-campaigns"
            onClick={() => setSubTab('campaigns')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'campaigns'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            分眾活動派發
          </button>
          <button
            type="button"
            id="lsm-tab-ranking"
            onClick={() => setSubTab('ranking')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'ranking'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            網格 ROI 排行
          </button>
        </div>
      </div>

      <div className="drawer-scroll flex-1 space-y-3 overflow-y-auto px-5 pb-5">
        {/* LSM ROI Aggregate KPI Header */}
        <div className="rounded-[16px] bg-[#1C1D1F] p-4 text-white">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#C4F042]">
              <Megaphone className="h-3.5 w-3.5" />
              本月商圈分眾行銷總效益（LSM）
            </span>
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[10.5px]">
              核銷率 {totals.redemption}%
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div>
              <div className="text-[10px] text-white/60">綜合 ROI</div>
              <div className="mt-0.5 font-mono text-[20px] font-bold text-[#C4F042]">{totals.roi}%</div>
            </div>
            <div>
              <div className="text-[10px] text-white/60">帶動營收</div>
              <div className="mt-0.5 font-mono text-[15px] font-bold">
                ${(totals.revenue / 10000).toFixed(1)}萬
              </div>
            </div>
            <div>
              <div className="text-[10px] text-white/60">活動成本</div>
              <div className="mt-0.5 font-mono text-[15px] font-bold text-white/85">
                ${(totals.cost / 1000).toFixed(1)}k
              </div>
            </div>
          </div>
        </div>

        {subTab === 'campaigns' ? (
          <>
            {/* Quick Create LSM Campaign Drawer */}
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11.5px] font-bold text-[#686D76]">
                網格定向促銷方案（點擊高亮投放格）
              </span>
              <button
                type="button"
                onClick={() => setCreating((v) => !v)}
                className="flex items-center gap-1 rounded-lg bg-[#1C1D1F] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#323438] cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                新增活動
              </button>
            </div>

            {creating && (
              <form
                onSubmit={handleQuickCreate}
                className="rounded-[14px] border-[1.5px] border-[#1C1D1F] bg-white p-3.5 space-y-2.5"
              >
                <div className="text-[12px] font-bold text-[#1C1D1F]">快速生成 H3 網格定向行銷</div>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="活動名稱（例：海華商辦週三雙主菜折價）"
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-[12px] focus:border-[#1C1D1F] focus:outline-none"
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newBuilding}
                    onChange={(e) => setNewBuilding(e.target.value as BuildingType)}
                    className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-[11.5px] focus:border-[#1C1D1F] focus:outline-none"
                  >
                    {(Object.keys(BUILDING_LABELS) as BuildingType[]).map((k) => (
                      <option key={k} value={k}>
                        {BUILDING_LABELS[k].label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="優惠碼"
                    className="rounded-xl border border-[#E5E7EB] px-2.5 py-2 font-mono text-[11.5px] uppercase focus:border-[#1C1D1F] focus:outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-[#1C1D1F] py-2 text-[12px] font-semibold text-white cursor-pointer"
                  >
                    立即派發至目標網格
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreating(false)}
                    className="rounded-xl bg-[#F7F8F7] px-3 py-2 text-[12px] font-semibold text-[#686D76] cursor-pointer"
                  >
                    取消
                  </button>
                </div>
              </form>
            )}

            {/* Campaign Cards */}
            <div className="space-y-2.5">
              {campaigns.map((camp) => {
                const isSelected = activeCampaignId === camp.id
                return (
                  <div
                    key={camp.id}
                    onClick={() => onSelectCampaign(isSelected ? null : camp.id)}
                    className={`rounded-[14px] p-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-[1.5px] border-[#1C1D1F] shadow-sm'
                        : 'bg-[#F7F8F7] border border-transparent hover:border-[#D9DCDA]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#1C1D1F]">{camp.name}</div>
                        <div className="mt-0.5 text-[11px] text-[#686D76]">{camp.offerTitle}</div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                          camp.status === 'top-roi'
                            ? 'bg-[#C4F042] text-[#1C1D1F]'
                            : camp.status === 'active'
                              ? 'bg-[#E6D6FA] text-[#3B1764]'
                              : 'bg-[#EFEFEF] text-[#686D76]'
                        }`}
                      >
                        ROI {camp.roiPct}%
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                      <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-mono font-bold text-[#1C1D1F] border border-[#E5E7EB]">
                        <Tag className="h-3 w-3 text-[#E85D2A]" />
                        {camp.couponCode}
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[#4B5563] border border-[#E5E7EB]">
                        覆蓋 {camp.targetHexCount} 格 H3
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[#4B5563] border border-[#E5E7EB]">
                        核銷 {camp.redemptionRate}%
                      </span>
                    </div>

                    {/* Redemption Progress Bar */}
                    <div className="mt-2.5">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                        <div
                          className="h-full rounded-full bg-[#1C1D1F]"
                          style={{ width: `${Math.min(100, camp.redemptionRate * 2.8)}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-[#686D76]">
                        <span>
                          發放 {camp.sentCount} ・ 核銷 {camp.redeemedCount} 筆
                        </span>
                        <span className="font-mono font-semibold text-[#1C1D1F]">
                          營收 ${camp.revenueNtd.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {isSelected && (
                      <div className="mt-2.5 flex items-center justify-between border-t border-[#EFEFEF] pt-2 text-[11px]">
                        <span className="flex items-center gap-1 text-[#4D7C0F] font-semibold">
                          <Sparkles className="h-3.5 w-3.5" />
                          地圖已高亮此活動投放網格
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onToast(`已複製優惠碼「${camp.couponCode}」並匯出 ${camp.targetHexCount} 格派單地址表`)
                          }}
                          className="font-bold text-[#1C1D1F] underline cursor-pointer"
                        >
                          匯出投放名單
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          /* Sub-tab 2: 星號高核銷 ROI 網格排行 */
          <div className="space-y-2">
            <div className="flex items-center justify-between px-0.5 text-[11.5px] font-bold text-[#686D76]">
              <span className="flex items-center gap-1">
                <Award className="h-3.5 w-3.5 text-[#E85D2A]" />
                核銷表現冠軍網格（地圖標示 ★ 星號）
              </span>
            </div>
            {topRoiHexes.map((hex, i) => (
              <div
                key={hex.h3Index}
                onClick={() => onSelectHex(hex.h3Index)}
                className="flex items-center justify-between rounded-[14px] bg-[#F7F8F7] p-3.5 transition-all hover:border-[#1C1D1F] border border-transparent cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {hex.lsmStarBadge ? (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1C1D1F] text-[#C4F042]">
                        <Star className="h-3 w-3 fill-current" />
                      </span>
                    ) : (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E5E7EB] font-mono text-[10px] font-bold text-[#4B5563]">
                        {i + 1}
                      </span>
                    )}
                    <span className="truncate text-[12.5px] font-bold text-[#1C1D1F]">{hex.blockName}</span>
                  </div>
                  <div className="mt-1 text-[10.5px] text-[#686D76]">
                    核銷率 {hex.lsmRedemptionRate}% ・ {BUILDING_LABELS[hex.dominantBuilding].label}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-[14px] font-bold text-[#15803D]">
                    ROI {hex.lsmRoiPct}%
                  </div>
                  <div className="font-mono text-[10px] text-[#8C9199]">{hex.shortId}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
