import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  MapPin,
  MessageSquare,
  Phone,
  QrCode,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { ADDRESS_PRESETS, STORE_INFO } from '../../data/zhongliData'
import type { AddressJudgeResult, OrderItem } from '../../types'

interface OpsModuleProps {
  orders: OrderItem[]
  selectedOrderId: string
  onSelectOrder: (orderId: string) => void
  onToggleSopStep: (orderId: string, stepId: string) => void
  addressResult: AddressJudgeResult | null
  onCheckAddress: (query: string) => void
  onToast: (msg: string) => void
}

// Clean deterministic QR matrix SVG for Rider Attendance Clock-In (inspired by Ref 2 top poster)
function RiderAttendanceQr({ riderCode }: { riderCode: string }) {
  const size = 15
  const cells: boolean[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const inTL = r < 4 && c < 4
      const inTR = r < 4 && c >= size - 4
      const inBL = r >= size - 4 && c < 4
      if (inTL || inTR || inBL) {
        const lr = r < 4 ? r : r - (size - 4)
        const lc = c < 4 ? c : c - (size - 4)
        return lr === 0 || lr === 3 || lc === 0 || lc === 3 || (lr === 1 && lc === 1) || (lr === 2 && lc === 2) || (lr === 1 && lc === 2) || (lr === 2 && lc === 1)
      }
      const seed = (r * 31 + c * 17 + riderCode.charCodeAt((r + c) % riderCode.length)) % 7
      return seed === 0 || seed === 2 || seed === 5
    }),
  )

  return (
    <svg viewBox={`0 0 ${size * 6} ${size * 6}`} className="h-24 w-24 rounded-lg bg-white p-1.5 border border-[#E5E7EB]">
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect key={`${r}-${c}`} x={c * 6} y={r * 6} width={5.4} height={5.4} rx={0.9} fill="#1C1D1F" />
          ) : null,
        ),
      )}
    </svg>
  )
}

export function OpsModule({
  orders,
  selectedOrderId,
  onSelectOrder,
  onToggleSopStep,
  addressResult,
  onCheckAddress,
  onToast,
}: OpsModuleProps) {
  const [subTab, setSubTab] = useState<'orders' | 'dispatch'>('orders')
  const [addressInput, setAddressInput] = useState('')
  const [expandedSopOrderId, setExpandedSopOrderId] = useState<string>(orders[0]?.id ?? 'ord-1')
  const [riderClockStatus, setRiderClockStatus] = useState<'on-duty' | 'break'>('on-duty')
  const [qrSeed, setQrSeed] = useState('141-SHIFT-A01')

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!addressInput.trim()) return
    onCheckAddress(addressInput.trim())
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Segmented Pill Two-Tab Switcher (Reference 1 Exact Style) */}
      <div className="px-5 pt-1 pb-3">
        <div className="grid grid-cols-2 rounded-full bg-[#F4F5F4] p-1">
          <button
            type="button"
            id="ops-tab-orders"
            onClick={() => setSubTab('orders')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'orders'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            門市現場作戰
          </button>
          <button
            type="button"
            id="ops-tab-dispatch"
            onClick={() => setSubTab('dispatch')}
            className={`h-[38px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
              subTab === 'dispatch'
                ? 'bg-[#1C1D1F] text-white shadow-sm'
                : 'text-[#686D76] hover:text-[#1C1D1F]'
            }`}
          >
            外送打卡與調度
          </button>
        </div>
      </div>

      {subTab === 'orders' ? (
        <div className="drawer-scroll flex-1 space-y-3 overflow-y-auto px-5 pb-5">
          {/* Module 1: 地址一秒判讀器 */}
          <div className="rounded-[16px] bg-[#F7F8F7] p-3.5 border border-[#ECEEED]">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[12px] font-bold text-[#1C1D1F]">
                <MapPin className="h-3.5 w-3.5 text-[#E85D2A]" />
                外送地址一秒判讀器
              </span>
              <span className="text-[10.5px] font-medium text-[#686D76]">廣州路141號出發</span>
            </div>

            <form onSubmit={handleAddressSubmit} className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#9AA0A6]" />
                <input
                  id="input-address-judge"
                  type="text"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  placeholder="輸入中壢路名門牌（如健行路229號）"
                  className="w-full rounded-xl border border-[#E2E4E3] bg-white py-2 pr-3 pl-8 text-[12px] text-[#1C1D1F] placeholder-[#9AA0A6] focus:border-[#1C1D1F] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                id="btn-address-judge"
                className="shrink-0 rounded-xl bg-[#1C1D1F] px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#33363A] cursor-pointer"
              >
                判讀
              </button>
            </form>

            {/* Quick Zhongli Real Address Preset Pills */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ADDRESS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setAddressInput(preset.label)
                    onCheckAddress(preset.label)
                  }}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-[10.5px] font-medium text-[#4B5563] transition-colors hover:border-[#1C1D1F] hover:text-[#1C1D1F] cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Instant Zone Judge Result Banner */}
            {addressResult && (
              <div className="mt-2.5 rounded-xl bg-white p-2.5 border border-[#E5E7EB]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[12px] font-bold text-[#1C1D1F]">
                    {addressResult.matchedLabel}
                  </span>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                      addressResult.tier === 'gold'
                        ? 'bg-[#C4F042] text-[#1C1D1F]'
                        : addressResult.tier === 'surcharge'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#E5E7EB] text-[#4B5563]'
                    }`}
                  >
                    {addressResult.tier === 'gold'
                      ? '黃金免運區'
                      : addressResult.tier === 'surcharge'
                        ? `加價外送 +$${addressResult.deliveryFee}`
                        : '超區警告'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#686D76]">
                  直線 {addressResult.distanceKm} km・預估 {addressResult.etaMinutes} 分・起送 NT$
                  {addressResult.minOrder.toLocaleString()}。{addressResult.advice}
                </p>
              </div>
            )}
          </div>

          {/* Section Subheader */}
          <div className="flex items-center justify-between px-0.5 pt-1">
            <span className="text-[11.5px] font-bold text-[#686D76]">
              即時出餐與外送看板（{orders.length} 筆）
            </span>
            <span className="text-[10.5px] text-[#9AA0A6]">≥ NT$3,000 自動分流團訂 SOP</span>
          </div>

          {/* Order Cards (Exact Reference 1 Selected Black Border + Lime/Purple Pills) */}
          {orders.map((order) => {
            const isSelected = order.id === selectedOrderId
            const isSopOpen = expandedSopOrderId === order.id
            const doneCount = order.sopSteps.filter((s) => s.done).length
            const computedProgress = Math.max(
              order.progressPct,
              Math.round((doneCount / order.sopSteps.length) * 100),
            )

            const pillClass =
              order.status === 'delivered'
                ? 'bg-[#EFEFEF] text-[#686D76]'
                : order.isGroupOrder
                  ? 'bg-[#E6D6FA] text-[#3B1764]'
                  : 'bg-[#C4F042] text-[#1C1D1F]'

            return (
              <div
                key={order.id}
                onClick={() => onSelectOrder(order.id)}
                className={`rounded-[14px] p-4 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white border-[1.5px] border-[#1C1D1F] shadow-[0_8px_22px_rgba(0,0,0,0.06)]'
                    : 'bg-[#F7F8F7] border border-transparent hover:border-[#D9DCDA]'
                }`}
              >
                {/* Header Row: Route / Destination + Status Pill */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-bold text-[#1C1D1F]">
                      廣州店 → {order.destinationName}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#8C9199]">
                      <span className="font-mono">{order.orderCode}</span>
                      {order.isGroupOrder && (
                        <span className="rounded bg-[#E6D6FA]/70 px-1.5 py-0.2 text-[10px] font-bold text-[#4C1D95]">
                          團訂大單
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${pillClass}`}>
                    {order.statusLabel}
                  </span>
                </div>

                {/* Expanded Reference 1 Detail Section when Selected */}
                {isSelected && (
                  <div className="mt-3.5">
                    {/* Center Status Pill + Progress Bar (Ref 1 Exact Element) */}
                    <div className="mb-2 flex items-center justify-between text-[10.5px]">
                      <span className="font-medium text-[#686D76]">
                        {order.isGroupOrder ? '團訂提前備餐軌（≥$3,000）' : '標準 12 分鐘快出軌'}
                      </span>
                      <span className="font-mono font-bold text-[#1C1D1F]">{computedProgress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFEFEF]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${computedProgress}%`,
                          backgroundColor: order.isGroupOrder ? '#A855F7' : '#C4F042',
                        }}
                      />
                    </div>

                    {/* 4-Column Compact Metadata Grid (Ref 1 Exact Row) */}
                    <div className="mt-3.5 grid grid-cols-4 gap-2 border-b border-[#EFEFEF] pb-3">
                      <div>
                        <div className="text-[10px] text-[#9AA0A6]">金額</div>
                        <div className="mt-0.5 font-mono text-[12px] font-bold text-[#1C1D1F]">
                          ${order.amount.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#9AA0A6]">出車時間</div>
                        <div className="mt-0.5 text-[11.5px] font-semibold text-[#1C1D1F]">
                          {order.departedAt}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#9AA0A6]">距離</div>
                        <div className="mt-0.5 font-mono text-[12px] font-semibold text-[#1C1D1F]">
                          {order.distanceKm} km
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#9AA0A6]">數量</div>
                        <div className="mt-0.5 font-mono text-[12px] font-semibold text-[#1C1D1F]">
                          {order.boxCount} 盒
                        </div>
                      </div>
                    </div>

                    {/* Courier Row with Chat & Call Circular Buttons (Ref 1 Exact Row) */}
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1C1D1F] text-[13px] font-bold text-[#C4F042]">
                          {order.courierInitials}
                        </div>
                        <div>
                          <div className="text-[10px] text-[#9AA0A6]">指派外送員</div>
                          <div className="text-[12.5px] font-bold text-[#1C1D1F]">{order.courierName}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onToast(`已發送即時出餐通知訊息給外送員 ${order.courierName}`)
                          }}
                          title="發送訊息給外送員"
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#1C1D1F] transition-colors hover:bg-[#F7F8F7] cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onToast(`正在撥打外送員 ${order.courierName}：${order.courierPhone}`)
                          }}
                          title="致電外送員"
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#1C1D1F] transition-colors hover:bg-[#F7F8F7] cursor-pointer"
                        >
                          <Phone className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Corporate Extra Metadata Strip when >= 3,000 NTD */}
                    {order.isGroupOrder && (
                      <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F6F0FD] px-3 py-2 text-[11px] text-[#4C1D95]">
                        <span className="font-semibold">
                          保溫箱：{order.insulatedBoxes} 只・提前 {order.prepLeadMinutes} 分備餐
                        </span>
                        <span className="font-mono font-bold">統編 {order.taxId}</span>
                      </div>
                    )}

                    {/* Expandable Dual-Track KFC-Style SOP Checklist */}
                    <div className="mt-3 border-t border-[#EFEFEF] pt-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setExpandedSopOrderId(isSopOpen ? '' : order.id)
                        }}
                        className="flex w-full items-center justify-between text-[12px] font-semibold text-[#1C1D1F] cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-[#E85D2A]" />
                          數位化接單出餐 SOP（{doneCount}/{order.sopSteps.length}）
                        </span>
                        {isSopOpen ? (
                          <ChevronUp className="h-4 w-4 text-[#686D76]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#686D76]" />
                        )}
                      </button>

                      {isSopOpen && (
                        <div className="mt-2.5 space-y-1.5">
                          {order.sopSteps.map((step) => (
                            <button
                              key={step.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onToggleSopStep(order.id, step.id)
                              }}
                              className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                                step.done ? 'bg-[#F7F8F7]' : 'bg-[#FFF7ED] border border-[#FED7AA]'
                              }`}
                            >
                              {step.done ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4D7C0F]" />
                              ) : (
                                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#E85D2A]" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`text-[11.5px] font-semibold ${
                                      step.done ? 'text-[#686D76] line-through' : 'text-[#1C1D1F]'
                                    }`}
                                  >
                                    {step.label}
                                  </span>
                                  <span className="shrink-0 font-mono text-[10px] font-semibold text-[#686D76]">
                                    {step.timeTarget}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[10.5px] text-[#686D76]">{step.detail}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        /* Sub-tab 2: 外送員出勤掃碼 QR + 緊急調度 + 雙軌 SOP 標準卡 (Inspired by Ref 2 top wall chart) */
        <div className="drawer-scroll flex-1 space-y-3 overflow-y-auto px-5 pb-5">
          {/* Dynamic Rider Attendance QR Card */}
          <div className="rounded-[16px] border-[1.5px] border-[#1C1D1F] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#1C1D1F]">
                <QrCode className="h-4 w-4 text-[#1C1D1F]" />
                外送員出勤／領車掃碼打卡
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                  riderClockStatus === 'on-duty'
                    ? 'bg-[#C4F042] text-[#1C1D1F]'
                    : 'bg-[#FEF3C7] text-[#92400E]'
                }`}
              >
                {riderClockStatus === 'on-duty' ? '午間執勤中 (4人)' : '離峰輪休中'}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-3.5">
              <RiderAttendanceQr riderCode={qrSeed} />
              <div className="flex-1 space-y-1 text-[11px] text-[#4B5563]">
                <div className="font-bold text-[#1C1D1F]">掃碼作業規範（比照 KFC 外送站）</div>
                <div>1. 上班／回站／下班皆須掃碼輸入員編末四碼</div>
                <div>2. 領用外送車牌號碼於當班首次打卡登錄</div>
                <div>3. 確認保溫箱清潔與湯品防漏隔板齊全</div>
                <button
                  type="button"
                  onClick={() => {
                    const nextSeed = `141-${Date.now().toString().slice(-4)}`
                    setQrSeed(nextSeed)
                    onToast(`已刷新動態打卡 QR Code（安全碼 ${nextSeed}）`)
                  }}
                  className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#F7F8F7] px-2.5 py-1 text-[11px] font-semibold text-[#1C1D1F] hover:bg-[#E5E7EB] cursor-pointer"
                >
                  <Clock className="h-3 w-3" />
                  刷新動態防偽 QR
                </button>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setRiderClockStatus('on-duty')
                  onToast('已記錄外送員回站報到，系統自動恢復派單佇列')
                }}
                className="flex-1 rounded-xl bg-[#1C1D1F] py-2 text-[12px] font-semibold text-white hover:bg-[#323438] cursor-pointer"
              >
                外送員回站報到
              </button>
              <button
                type="button"
                onClick={() => {
                  setRiderClockStatus('break')
                  onToast('已切換為離峰待命狀態')
                }}
                className="rounded-xl border border-[#E5E7EB] bg-[#F7F8F7] px-3 py-2 text-[12px] font-semibold text-[#1C1D1F] hover:bg-[#EFEFEF] cursor-pointer"
              >
                輪休切換
              </button>
            </div>
          </div>

          {/* Emergency Dispatch & Shift Manager 1-Click Call */}
          <div className="rounded-[16px] bg-[#F7F8F7] p-4 border border-[#ECEEED]">
            <div className="mb-2.5 flex items-center gap-1.5 text-[12.5px] font-bold text-[#1C1D1F]">
              <ShieldAlert className="h-4 w-4 text-[#E85D2A]" />
              緊急調度與一鍵撥號專線
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  onToast(`正在撥打值班店長 ${STORE_INFO.shiftManager}（${STORE_INFO.shiftManagerPhone}）`)
                }
                className="flex w-full items-center justify-between rounded-xl bg-white px-3.5 py-2.5 border border-[#E5E7EB] transition-colors hover:border-[#1C1D1F] cursor-pointer"
              >
                <div className="text-left">
                  <div className="text-[12.5px] font-bold text-[#1C1D1F]">{STORE_INFO.shiftManager}</div>
                  <div className="font-mono text-[11px] text-[#686D76]">{STORE_INFO.shiftManagerPhone}</div>
                </div>
                <span className="flex items-center gap-1 rounded-full bg-[#1C1D1F] px-3 py-1.5 text-[11px] font-semibold text-white">
                  <Phone className="h-3 w-3" />
                  一鍵撥號
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onToast(`正在聯繫中壢聯合外送支援中心（${STORE_INFO.dispatchHotline}）申請尖峰支援車手`)
                }
                className="flex w-full items-center justify-between rounded-xl bg-white px-3.5 py-2.5 border border-[#E5E7EB] transition-colors hover:border-[#1C1D1F] cursor-pointer"
              >
                <div className="text-left">
                  <div className="text-[12.5px] font-bold text-[#1C1D1F]">中壢外送中心緊急調度</div>
                  <div className="font-mono text-[11px] text-[#686D76]">{STORE_INFO.dispatchHotline}</div>
                </div>
                <span className="flex items-center gap-1 rounded-full bg-[#E85D2A] px-3 py-1.5 text-[11px] font-semibold text-white">
                  <Phone className="h-3 w-3" />
                  支援調度
                </span>
              </button>
            </div>
          </div>

          {/* Dual-Track SOP Reference Summary */}
          <div className="rounded-[16px] bg-[#F7F8F7] p-4 border border-[#ECEEED] space-y-2.5">
            <div className="text-[12px] font-bold text-[#1C1D1F]">一四一廚房雙軌出餐標準 SOP</div>
            <div className="rounded-xl bg-white p-3 border border-[#ECEEED]">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#1C1D1F]">一般單（NT$ 3,000 以下）</span>
                <span className="rounded bg-[#C4F042] px-1.5 py-0.5 text-[10px] font-bold">12分鐘出車</span>
              </div>
              <p className="mt-1 text-[11px] text-[#686D76]">
                POS 接單判讀免運區 → 湯品二次防漏壓膜 → 核對少飯/辣菜備註 → 12 分鐘內外送員掃碼出車。
              </p>
            </div>
            <div className="rounded-xl bg-white p-3 border border-[#ECEEED]">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#1C1D1F]">企業／校園團訂（NT$ 3,000 以上）</span>
                <span className="rounded bg-[#E6D6FA] px-1.5 py-0.5 text-[10px] font-bold text-[#4C1D95]">提前40分排程</span>
              </div>
              <p className="mt-1 text-[11px] text-[#686D76]">
                接單即鎖定主爐產能 → 每 12 盒配 1 只大型保溫箱 → 統編發票與簽收單覆核 → 休旅專車或雙機隊準點交餐。
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
