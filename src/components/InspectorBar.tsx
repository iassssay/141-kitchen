import { ArrowUpRight, Phone, RotateCcw, Sparkles, Store } from 'lucide-react'
import { BUILDING_LABELS, STORE_INFO } from '../data/zhongliData'
import type {
  H3CellData,
  InspectorSelection,
  OrderItem,
  PoiItem,
  SecondStoreAnalysis,
} from '../types'

interface InspectorBarProps {
  selection: InspectorSelection | null
  orders: OrderItem[]
  hexCells: H3CellData[]
  pois: PoiItem[]
  secondStore: SecondStoreAnalysis | null
  onActionClick: (action: string) => void
  onResetSecondStore: () => void
}

export function InspectorBar({
  selection,
  orders,
  hexCells,
  pois,
  secondStore,
  onActionClick,
  onResetSecondStore,
}: InspectorBarProps) {
  if (!selection) return null

  // 1. Order Inspector (Direct match to Reference 1 bottom bar)
  if (selection.type === 'order') {
    const order = orders.find((o) => o.id === selection.id) ?? orders[0]
    if (!order) return null

    const badgeStyle =
      order.status === 'delivered'
        ? 'bg-[#EFEFEF] text-[#686D76]'
        : order.isGroupOrder
          ? 'bg-[#E6D6FA] text-[#3B1764]'
          : 'bg-[#1C1D1F] text-[#C4F042]'

    return (
      <div
        id="inspector-bar"
        className="floating-panel pointer-events-auto w-full rounded-[20px] px-6 py-4 transition-all"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEFEF]">
          <div className="flex items-center gap-3">
            <span className="text-[15px] font-semibold tracking-tight text-[#1C1D1F]">
              訂單編號 {order.orderCode}
            </span>
            <span className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${badgeStyle}`}>
              {order.statusLabel}
            </span>
            {order.isGroupOrder && (
              <span className="rounded-md bg-[#F7F8F7] px-2 py-0.5 text-[11px] font-medium text-[#686D76]">
                統編 {order.taxId} ・ {order.insulatedBoxes} 箱保溫箱
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onActionClick(`已撥打給外送員 ${order.courierName}（${order.courierPhone}）並同步推送備餐進度`)}
            className="flex items-center gap-1.5 rounded-full bg-[#1C1D1F] px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#323438] cursor-pointer"
          >
            <Phone className="h-3.5 w-3.5" />
            聯絡外送員
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">出餐門市</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F]">廣州路141號</div>
            <div className="text-[11px] text-[#686D76]">一四一廚房</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">送達對象</div>
            <div className="mt-0.5 truncate text-[13px] font-semibold text-[#1C1D1F]">
              {order.destinationName}
            </div>
            <div className="truncate text-[11px] text-[#686D76]">{order.customerName}</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">即時位置</div>
            <div className="mt-0.5 truncate text-[13px] font-semibold text-[#1C1D1F]">
              {order.currentLocationName}
            </div>
            <div className="text-[11px] text-[#686D76]">外送員：{order.courierName}</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">距離與預計時效</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              {order.distanceKm} km・{order.etaMinutes === 0 ? '已送達' : `${order.etaMinutes} 分鐘`}
            </div>
            <div className="text-[11px] text-[#686D76]">出車：{order.departedAt}</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">金額與盒數</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              NT$ {order.amount.toLocaleString()}
            </div>
            <div className="text-[11px] text-[#686D76]">
              共 {order.boxCount} 盒・更新於 {order.lastUpdate}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 2. H3 Hexagon Inspector
  if (selection.type === 'hex') {
    const hex = hexCells.find((h) => h.h3Index === selection.id)
    if (!hex) return null
    const bldg = BUILDING_LABELS[hex.dominantBuilding]

    return (
      <div
        id="inspector-bar"
        className="floating-panel pointer-events-auto w-full rounded-[20px] px-6 py-4 transition-all"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEFEF]">
          <div className="flex items-center gap-2.5">
            <span className="text-[15px] font-semibold tracking-tight text-[#1C1D1F]">
              {hex.blockName}
            </span>
            <span className="rounded-md bg-[#F3F4F6] px-2 py-0.5 font-mono text-[11px] font-medium text-[#686D76]">
              {hex.shortId}
            </span>
            <span
              className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                hex.potentialScore >= 72
                  ? 'bg-[#E85D2A] text-white'
                  : hex.inServiceArea
                    ? 'bg-[#C4F042] text-[#1C1D1F]'
                    : 'bg-[#E5E7EB] text-[#4B5563]'
              }`}
            >
              {hex.potentialScore >= 72 ? '高潛力核心熱區' : hex.inServiceArea ? '12分鐘服務圈內' : '服務圈外圍'}
            </span>
            {hex.lsmStarBadge && (
              <span className="rounded-md bg-[#1C1D1F] px-2 py-0.5 text-[11px] font-semibold text-[#C4F042]">
                ★ ROI {hex.lsmRoiPct}% 冠軍網格
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              onActionClick(`已將「${hex.blockName}」納入本週 LSM 離峰派單與企業試吃開發名單（${hex.shortId}）`)
            }
            className="flex items-center gap-1.5 rounded-full bg-[#1C1D1F] px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#323438] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#C4F042]" />
            排程離峰開發
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">網格街廓與距離</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F]">{hex.zoneArea}</div>
            <div className="text-[11px] text-[#686D76]">
              距廣州路141號 {hex.distanceKm} km
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">大樓屬性佔比</div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                className="inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: bldg.bg, color: bldg.color }}
              >
                {bldg.label}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#686D76]">
              商辦 {hex.buildingMix.office}% ・ 住宅 {hex.buildingMix.residential}%
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">午間就業／居住人口</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#E85D2A] font-mono">
              {hex.employmentPop.toLocaleString()} 人
            </div>
            <div className="text-[11px] text-[#686D76]">
              居住人口 {hex.residentialPop.toLocaleString()} 人
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">競品家數與潛力分</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              {hex.competitorCount} 家競品・{hex.potentialScore} 分
            </div>
            <div className="text-[11px] text-[#686D76]">月歷史訂單 {hex.historicalOrders} 單</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">離峰發傳單／試吃建議</div>
            <div className="mt-0.5 line-clamp-2 text-[12px] font-medium leading-snug text-[#1C1D1F]">
              {hex.offPeakAdvice}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 3. Competitor / Landmark Inspector
  if (selection.type === 'poi') {
    const poi = pois.find((p) => p.id === selection.id)
    if (!poi) return null

    return (
      <div
        id="inspector-bar"
        className="floating-panel pointer-events-auto w-full rounded-[20px] px-6 py-4 transition-all"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEFEF]">
          <div className="flex items-center gap-2.5">
            <span className="text-[15px] font-semibold tracking-tight text-[#1C1D1F]">{poi.name}</span>
            <span
              className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                poi.isCompetitor ? 'bg-[#FEE2E2] text-[#B91C1C]' : 'bg-[#C4F042] text-[#1C1D1F]'
              }`}
            >
              {poi.isCompetitor ? `同業競品・${poi.categoryLabel}` : `聚客地標・${poi.categoryLabel}`}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onActionClick(
                poi.isCompetitor
                  ? `已將「${poi.name}」加入每週午間排隊與價格監測清單`
                  : `已建立「${poi.name}」定點快取交餐導引路線`,
              )
            }
            className="flex items-center gap-1.5 rounded-full bg-[#1C1D1F] px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#323438] cursor-pointer"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            {poi.isCompetitor ? '加入競品追蹤' : '設為快取交餐點'}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">點位地址</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F]">{poi.address}</div>
            <div className="text-[11px] text-[#686D76]">中壢生活圈</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">距廣州路141號</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              {poi.distanceKm} km
            </div>
            <div className="text-[11px] text-[#686D76]">
              機車約 {Math.max(2, Math.round(poi.distanceKm * 5.5))} 分鐘
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">預估均消客單</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              NT$ {poi.avgTicket}
            </div>
            <div className="text-[11px] text-[#686D76]">
              {poi.isCompetitor ? `威脅等級：${poi.threatLevel}` : '核心人流來源'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">午間人潮表現</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F]">{poi.lunchTraffic}</div>
            <div className="text-[11px] text-[#686D76]">11:30 - 13:00 尖峰</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">一四一廚房應對策略</div>
            <div className="mt-0.5 line-clamp-2 text-[12px] font-medium leading-snug text-[#1C1D1F]">
              {poi.strategyNote}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 4. Virtual 2nd Store Cannibalization Inspector
  if (selection.type === 'second-store' && secondStore) {
    return (
      <div
        id="inspector-bar"
        className="floating-panel pointer-events-auto w-full rounded-[20px] px-6 py-4 transition-all"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEFEF]">
          <div className="flex items-center gap-2.5">
            <Store className="h-4 w-4 text-[#1C1D1F]" />
            <span className="text-[15px] font-semibold tracking-tight text-[#1C1D1F]">
              虛擬二店模擬：{secondStore.name}
            </span>
            <span
              className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                secondStore.isHighRisk
                  ? 'bg-[#E85D2A] text-white'
                  : 'bg-[#C4F042] text-[#1C1D1F]'
              }`}
            >
              {secondStore.isHighRisk
                ? `業績分食警示 ${secondStore.cannibalizationPct}%`
                : `安全展店範圍・分食 ${secondStore.cannibalizationPct}%`}
            </span>
          </div>
          <button
            type="button"
            onClick={onResetSecondStore}
            className="flex items-center gap-1.5 rounded-full bg-[#1C1D1F] px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#323438] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            清除模擬點位
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">對照創始店</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F]">{STORE_INFO.shortName}</div>
            <div className="text-[11px] text-[#686D76]">廣州路141號</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">預估二店月營收</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              NT$ {(secondStore.estimatedMonthlyRev / 10000).toFixed(1)} 萬
            </div>
            <div className="text-[11px] text-[#686D76]">含午晚堂食＋外送團訂</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">覆蓋新增人口</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              +{secondStore.newPopulation.toLocaleString()} 人
            </div>
            <div className="text-[11px] text-[#686D76]">扣除重疊商圈後淨增量</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">業績分食率與重疊格</div>
            <div
              className={`mt-0.5 text-[13px] font-bold font-mono ${
                secondStore.isHighRisk ? 'text-[#E85D2A]' : 'text-[#15803D]'
              }`}
            >
              {secondStore.cannibalizationPct}% ・ {secondStore.overlappingHexIds.length} 格重疊
            </div>
            <div className="text-[11px] text-[#686D76]">警戒線：&gt; 25%</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">選址決策建議</div>
            <div className="mt-0.5 line-clamp-2 text-[12px] font-medium leading-snug text-[#1C1D1F]">
              {secondStore.recommendation}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 5. Address 1-Second Judge Result Inspector
  if (selection.type === 'address-check') {
    const res = selection.result
    const tierBadge =
      res.tier === 'gold'
        ? { text: '黃金免運區', cls: 'bg-[#C4F042] text-[#1C1D1F]' }
        : res.tier === 'surcharge'
          ? { text: '加價外送區', cls: 'bg-[#FEF3C7] text-[#92400E]' }
          : { text: '超出服務區（灰區）', cls: 'bg-[#E5E7EB] text-[#4B5563]' }

    return (
      <div
        id="inspector-bar"
        className="floating-panel pointer-events-auto w-full rounded-[20px] px-6 py-4 transition-all"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEFEF]">
          <div className="flex items-center gap-2.5">
            <span className="text-[15px] font-semibold tracking-tight text-[#1C1D1F]">
              地址判讀：{res.matchedLabel}
            </span>
            <span className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${tierBadge.cls}`}>
              {tierBadge.text}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onActionClick(
                res.tier === 'out-of-zone'
                  ? `已為「${res.matchedLabel}」複製超區婉拒與團體預約話術`
                  : `已於 POS 建立「${res.matchedLabel}」新外送單草稿（起送 NT$${res.minOrder}）`,
              )
            }
            className="flex items-center gap-1.5 rounded-full bg-[#1C1D1F] px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#323438] cursor-pointer"
          >
            {res.tier === 'out-of-zone' ? '複製超區話術' : '快速建立 POS 單'}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">直線距離</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              {res.distanceKm} km
            </div>
            <div className="text-[11px] text-[#686D76]">
              {res.railwayCrossed ? '需跨台鐵地下道' : '同側免跨鐵路'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">預估配送時效</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              約 {res.etaMinutes} 分鐘
            </div>
            <div className="text-[11px] text-[#686D76]">含出餐裝箱</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">外送費規則</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              {res.tier === 'gold'
                ? '免運 NT$ 0'
                : res.tier === 'surcharge'
                  ? `+NT$ ${res.deliveryFee}`
                  : '僅限預約大單'}
            </div>
            <div className="text-[11px] text-[#686D76]">滿 NT$3,000 團訂免運</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">最低起送門檻</div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#1C1D1F] font-mono">
              NT$ {res.minOrder.toLocaleString()}
            </div>
            <div className="text-[11px] text-[#686D76]">系統即時門檻</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#9AA0A6]">接單建議</div>
            <div className="mt-0.5 line-clamp-2 text-[12px] font-medium leading-snug text-[#1C1D1F]">
              {res.advice}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return null
}
