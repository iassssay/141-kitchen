import { cellToBoundary, cellToLatLng, gridDisk, latLngToCell } from 'h3-js'
import type {
  AddressJudgeResult,
  AddressPreset,
  BuildingType,
  DeliveryZoneTier,
  ForecastDay,
  H3CellData,
  LsmCampaign,
  OrderItem,
  PoiItem,
  PrepRequirement,
  SecondStoreAnalysis,
  SecondStoreCandidate,
} from '../types'

// 一四一廚房核心座標：320桃園市中壢區廣州路141號
export const STORE_INFO = {
  name: '一四一廚房（中壢廣州創始店）',
  shortName: '141 Kitchen',
  address: '320桃園市中壢區廣州路141號',
  coords: [24.9478, 121.2268] as [number, number],
  phone: '(03) 458-0141',
  shiftManager: '陳志豪（值班店長）',
  shiftManagerPhone: '0932-141-885',
  dispatchHotline: '(03) 458-9900',
  businessHours: '10:30 - 20:30',
}

// Haversine 距離計算（公里）
export function calcDistanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371
  const dLat = ((b[0] - a[0]) * Math.PI) / 180
  const dLng = ((b[1] - a[1]) * Math.PI) / 180
  const lat1 = (a[0] * Math.PI) / 180
  const lat2 = (b[0] * Math.PI) / 180
  const sinDLat = Math.sin(dLat / 2)
  const sinDLng = Math.sin(dLng / 2)
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

// 射線法點在多邊形內判斷
export function isPointInPolygon(point: [number, number], polygon: [number, number][]): boolean {
  const [y, x] = point
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i]
    const [yj, xj] = polygon[j]
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

// 建立寫實 12 分鐘機車外送等時圈（往北受台鐵中壢段地下道阻隔微凹，往東南沿健行路／龍岡路延伸）
export function buildServiceIsochrone(
  center: [number, number],
  baseRadiusKm: number,
  respectRailway = true,
): [number, number][] {
  const points: [number, number][] = []
  const steps = 48
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2
    // 角度：0 = 東, PI/2 = 北, PI = 西, 3PI/2 = 南
    let modifier = 1.0
    if (respectRailway) {
      // 北側台鐵路線阻隔（僅靠地下道/天橋通行，等時圈往內縮約 18%）
      const northFactor = Math.max(0, Math.sin(angle))
      modifier -= 0.19 * Math.pow(northFactor, 1.8)
      // 往東南龍岡路與健行路幹道順暢，延伸約 14%
      const seFactor = Math.max(0, Math.cos(angle + Math.PI / 5))
      modifier += 0.14 * Math.pow(seFactor, 2)
      // 往西南林森路/平鎮交界順暢微增
      const swFactor = Math.max(0, -Math.cos(angle - Math.PI / 6))
      modifier += 0.05 * swFactor
    }
    const r = baseRadiusKm * modifier
    const dLat = r / 110.574
    const dLng = r / (111.32 * Math.cos((center[0] * Math.PI) / 180))
    points.push([center[0] + Math.sin(angle) * dLat, center[1] + Math.cos(angle) * dLng])
  }
  return points
}

// 12 分鐘外送服務圈（半徑基準 ~1.55 km）與 5 分鐘步行核心圈（~0.48 km）
export const SERVICE_ISOCHRONE_12M = buildServiceIsochrone(STORE_INFO.coords, 1.55, true)
export const WALK_ISOCHRONE_5M = buildServiceIsochrone(STORE_INFO.coords, 0.48, true)

// 世界外框多邊形（用於 Leaflet 反相聚光燈遮罩）
export const WORLD_OUTER_RING: [number, number][] = [
  [26.8, 119.2],
  [26.8, 123.2],
  [23.2, 123.2],
  [23.2, 119.2],
]

// 台鐵縱貫線（中壢段真實路徑近似）
export const TRA_RAILWAY_LINE: [number, number][] = [
  [24.9380, 121.2045],
  [24.9462, 121.2158],
  [24.9531, 121.2256], // 中壢車站
  [24.9602, 121.2368],
  [24.9685, 121.2498],
  [24.9735, 121.2588], // 內壢方向
]

// 新街溪 & 老街溪水系示意線（低飽和青灰增強圖面地標辨識）
export const XINJIE_RIVER_LINE: [number, number][] = [
  [24.9325, 121.2292],
  [24.9410, 121.2328],
  [24.9488, 121.2335],
  [24.9565, 121.2330],
  [24.9668, 121.2312],
]

export const LAOJIE_RIVER_LINE: [number, number][] = [
  [24.9310, 121.2145],
  [24.9435, 121.2165],
  [24.9520, 121.2185],
  [24.9605, 121.2192],
  [24.9710, 121.2205],
]

// 地理熱點錨點，用來精準推算中壢各 H3 六角格的大樓屬性、就業/居住人口與街廓名稱
interface ZhongliAnchor {
  name: string
  zoneArea: string
  coords: [number, number]
  dominant: BuildingType
  empBoost: number
  resBoost: number
  orderBoost: number
  advice: string
}

const ZHONGLI_ANCHORS: ZhongliAnchor[] = [
  {
    name: '廣州路核心生活圈',
    zoneArea: '中壢後站南側',
    coords: [24.9478, 121.2268],
    dominant: 'residential',
    empBoost: 920,
    resBoost: 2450,
    orderBoost: 360,
    advice: '本店步行5分鐘黃金帶，建議於16:30社區投遞「晚餐主菜加購券」拉升離峰翻桌與外帶。',
  },
  {
    name: '健行科技大學校區',
    zoneArea: '健行生活圈',
    coords: [24.9473, 121.2295],
    dominant: 'campus',
    empBoost: 2850,
    resBoost: 1850,
    orderBoost: 410,
    advice: '高密度學生與教職員午間剛需，主推「系辦/社團滿10贈1」並派專人11:50定點取餐。',
  },
  {
    name: '中壢後站轉運商辦',
    zoneArea: '中壢後站',
    coords: [24.9522, 121.2256],
    dominant: 'office',
    empBoost: 2250,
    resBoost: 1420,
    orderBoost: 295,
    advice: '補習班、通勤族與商辦密集，適合推「企業週訂VIP折5%」與LINE線上先點免排隊。',
  },
  {
    name: '東興國中／林森社區',
    zoneArea: '廣州林森帶',
    coords: [24.9498, 121.2238],
    dominant: 'campus',
    empBoost: 1350,
    resBoost: 2380,
    orderBoost: 270,
    advice: '教職員團體訂餐穩定，建議每週三推出「雙拼精緻特餐」試吃盒開發行政處室名單。',
  },
  {
    name: '中壢火車站前站中正路',
    zoneArea: '中壢前站',
    coords: [24.9548, 121.2255],
    dominant: 'office',
    empBoost: 2920,
    resBoost: 1650,
    orderBoost: 185,
    advice: '跨鐵路地下道尖峰耗時+5分，建議僅承接NT$1,500以上商辦團訂並於11:15提早出車。',
  },
  {
    name: '龍岡路一段商業帶',
    zoneArea: '龍岡路走廊',
    coords: [24.9442, 121.2312],
    dominant: 'residential',
    empBoost: 1120,
    resBoost: 2680,
    orderBoost: 245,
    advice: '中大型集合住宅林立，晚餐家庭四人分享餐滲透率高，建議針對社區管委會發放DM。',
  },
  {
    name: '中壢工業區南緣廠辦',
    zoneArea: '中壢工業區',
    coords: [24.9602, 121.2368],
    dominant: 'industrial',
    empBoost: 3100,
    resBoost: 540,
    orderBoost: 215,
    advice: '科技廠辦與電子組裝廠大單核心！建議派業務於14:00離峰拜訪福委會提供10盒試吃。',
  },
  {
    name: '中原大學／中北路商圈',
    zoneArea: '中原生活圈',
    coords: [24.9562, 121.2395],
    dominant: 'campus',
    empBoost: 2180,
    resBoost: 2200,
    orderBoost: 140,
    advice: '競品便當密度高，建議以「高蛋白低油精緻餐盒」區隔傳統油膩便當切入研究室團訂。',
  },
  {
    name: '龍東／普仁住宅聚落',
    zoneArea: '普仁龍岡帶',
    coords: [24.9412, 121.2372],
    dominant: 'residential',
    empBoost: 680,
    resBoost: 2150,
    orderBoost: 155,
    advice: '新街溪東側住宅群，午間外送競爭少，適合綁定滿NT$500免運提升單筆客單價。',
  },
  {
    name: '振興街／平鎮北側社區',
    zoneArea: '平鎮交界帶',
    coords: [24.9418, 121.2212],
    dominant: 'residential',
    empBoost: 840,
    resBoost: 2290,
    orderBoost: 190,
    advice: '老街溪東岸高密住宅，距本店僅6分鐘車程，適合週末推「家庭加菜滷味組」團購。',
  },
  {
    name: 'SOGO 海華商辦南緣',
    zoneArea: '海華特區',
    coords: [24.9598, 121.2225],
    dominant: 'office',
    empBoost: 2480,
    resBoost: 1920,
    orderBoost: 120,
    advice: 'A/B級金融商辦與銀行分行集中，單價接受度高（NT$160-220），主推雙主菜會議便當。',
  },
  {
    name: '自強工業帶／環中東路',
    zoneArea: '環中東廠辦',
    coords: [24.9515, 121.2395],
    dominant: 'industrial',
    empBoost: 1860,
    resBoost: 920,
    orderBoost: 135,
    advice: '中小型加工廠與倉儲物流據點，偏好飽足感雙肉排便當，建議推固定週結月結方案。',
  },
]

// 確定性偽隨機雜湊（讓每格 H3 數據穩定寫實不跳動）
function hashString(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 10000) / 10000
}

// 內縮六角形頂點（92%），呈現參考圖 2 銳利不重疊的中空描邊蜂巢視覺
function computeInsetPolygon(boundary: [number, number][], center: [number, number], scale = 0.91): [number, number][] {
  return boundary.map(([lat, lng]) => [
    center[0] + (lat - center[0]) * scale,
    center[1] + (lng - center[1]) * scale,
  ])
}

// 14 個寫實中壢後站周邊競品與聚客地標
export const ZHONGLI_POIS: PoiItem[] = [
  {
    id: 'poi-c1',
    name: '悟饕池上飯包（健行店）',
    category: 'bento',
    categoryLabel: '中式便當',
    isCompetitor: true,
    coords: [24.9489, 121.2279],
    address: '中壢區健行路186號',
    distanceKm: 0.18,
    avgTicket: 115,
    threatLevel: '高',
    lunchTraffic: '午間排隊 45+ 人',
    strategyNote: '最近直接競品！一四一廚房主打現炒熱菜、少油精緻配菜與企業團訂準時達拉開差異。',
  },
  {
    id: 'poi-c2',
    name: '梁社漢排骨（中壢後站店）',
    category: 'bento',
    categoryLabel: '中式便當',
    isCompetitor: true,
    coords: [24.9518, 121.2262],
    address: '中壢區新興路112號',
    distanceKm: 0.46,
    avgTicket: 135,
    threatLevel: '高',
    lunchTraffic: '連鎖品牌外送量大',
    strategyNote: '客單相近但配菜固定，建議我方強化「客製少飯加菜」與滿10盒免運團訂優惠。',
  },
  {
    id: 'poi-c3',
    name: '正忠排骨飯（龍岡路店）',
    category: 'bento',
    categoryLabel: '中式便當',
    isCompetitor: true,
    coords: [24.9445, 121.2308],
    address: '中壢區龍岡路一段92號',
    distanceKm: 0.54,
    avgTicket: 110,
    threatLevel: '中',
    lunchTraffic: '傳統外帶為主',
    strategyNote: '出餐快但包裝偏傳統油膩，對商辦女性與會議客群吸引力弱，利於我方精緻盒餐搶市。',
  },
  {
    id: 'poi-c4',
    name: '永川牛肉麵（中壢總店）',
    category: 'beef-noodle',
    categoryLabel: '牛肉麵',
    isCompetitor: true,
    coords: [24.9562, 121.2212],
    address: '中壢區民權路61-1號',
    distanceKm: 1.09,
    avgTicket: 165,
    threatLevel: '低',
    lunchTraffic: '觀光與內用人潮多',
    strategyNote: '屬麵食內用型態，對平日辦公室便當團訂威脅低，但雨天熱湯需求會分流部分散客。',
  },
  {
    id: 'poi-c5',
    name: '老牌廣州牛肉麵館',
    category: 'beef-noodle',
    categoryLabel: '牛肉麵',
    isCompetitor: true,
    coords: [24.9471, 121.2252],
    address: '中壢區廣州路88號',
    distanceKm: 0.18,
    avgTicket: 140,
    threatLevel: '中',
    lunchTraffic: '同街區熟客穩定',
    strategyNote: '同條路鄰居，我方可於冬季加推「附贈例湯防漏杯」互補搶攻上班族午間選擇。',
  },
  {
    id: 'poi-c6',
    name: '健康滿分自助餐（健行店）',
    category: 'buffet',
    categoryLabel: '自助餐',
    isCompetitor: true,
    coords: [24.9465, 121.2286],
    address: '中壢區健行路214號',
    distanceKm: 0.23,
    avgTicket: 105,
    threatLevel: '高',
    lunchTraffic: '健行學生午間主力',
    strategyNote: '價格略低但結帳排隊久、外送不便；強化健行校區預訂快取可直接吸收趕課學生群。',
  },
  {
    id: 'poi-c7',
    name: '佳味香精緻自助餐',
    category: 'buffet',
    categoryLabel: '自助餐',
    isCompetitor: true,
    coords: [24.9504, 121.2225],
    address: '中壢區林森路46號',
    distanceKm: 0.52,
    avgTicket: 115,
    threatLevel: '中',
    lunchTraffic: '社區家庭晚餐客多',
    strategyNote: '主打晚餐夾菜，我方主推「三人/四人主菜加購套餐」與高潔淨度餐盒包裝應戰。',
  },
  {
    id: 'poi-c8',
    name: '麥當勞（中壢中正店）',
    category: 'fastfood',
    categoryLabel: '連鎖速食',
    isCompetitor: true,
    coords: [24.9546, 121.2248],
    address: '中壢區中正路142號',
    distanceKm: 0.78,
    avgTicket: 175,
    threatLevel: '中',
    lunchTraffic: '全時段高流量',
    strategyNote: '位於前站商圈，外送費較高且非日常米飯剛需，屬間接替代型競品。',
  },
  {
    id: 'poi-c9',
    name: '肯德基 KFC（中壢健行外送圈）',
    category: 'fastfood',
    categoryLabel: '連鎖速食',
    isCompetitor: true,
    coords: [24.9538, 121.2278],
    address: '中壢區中山路118號',
    distanceKm: 0.68,
    avgTicket: 195,
    threatLevel: '低',
    lunchTraffic: '午晚尖峰團購桶餐',
    strategyNote: '標竿營運外送SOP對象，週五下午茶與聚餐偶有重疊，平日正餐仍以中式便當占優。',
  },
  // 聚客地標
  {
    id: 'poi-l1',
    name: '健行科技大學',
    category: 'landmark-school',
    categoryLabel: '大專院校',
    isCompetitor: false,
    coords: [24.9473, 121.2292],
    address: '中壢區健行路229號',
    distanceKm: 0.25,
    avgTicket: 125,
    lunchTraffic: '師生規模 10,800+ 人',
    strategyNote: '核心聚客引擎！開學期間午間11:40-12:30占本店外送與自取訂單 34%。',
  },
  {
    id: 'poi-l2',
    name: '中壢火車站（後站出口）',
    category: 'landmark-transit',
    categoryLabel: '交通樞紐',
    isCompetitor: false,
    coords: [24.9522, 121.2255],
    address: '中壢區新興路健行路口',
    distanceKm: 0.51,
    avgTicket: 130,
    lunchTraffic: '日均進出站 52,000 人次',
    strategyNote: '後站轉乘人流與商辦核心，傍晚17:30-19:00通勤族順路外帶晚餐潛力大。',
  },
  {
    id: 'poi-l3',
    name: '桃園市立東興國中',
    category: 'landmark-school',
    categoryLabel: '學校地標',
    isCompetitor: false,
    coords: [24.9498, 121.2248],
    address: '中壢區廣州路25號',
    distanceKm: 0.30,
    avgTicket: 130,
    lunchTraffic: '教職員與周邊補教 2,100 人',
    strategyNote: '與本店同在廣州路！期中期末考週與家長日會議便當訂單量可成長 2.3 倍。',
  },
  {
    id: 'poi-l4',
    name: '7-ELEVEN 廣州門市',
    category: 'landmark-cvs',
    categoryLabel: '超商聚客點',
    isCompetitor: false,
    coords: [24.9483, 121.2259],
    address: '中壢區廣州路112號',
    distanceKm: 0.11,
    avgTicket: 95,
    lunchTraffic: '高頻轉角人流點',
    strategyNote: '微波鮮食雖為便利替代品，但也代表街廓高便利消費力，適合門口設指引立牌導流。',
  },
  {
    id: 'poi-l5',
    name: '全家便利商店 健行大學店',
    category: 'landmark-cvs',
    categoryLabel: '超商聚客點',
    isCompetitor: false,
    coords: [24.9476, 121.2287],
    address: '中壢區健行路219號',
    distanceKm: 0.20,
    avgTicket: 90,
    lunchTraffic: '校園正門動線核心',
    strategyNote: '健行校門口必經節點，適合外送員作為「校園團訂免進校門定點交餐處」。',
  },
]

// 生成真實 Uber H3 Resolution 9 蜂巢網格（k=5 => 91 格）
export function generateZhongliH3Cells(): H3CellData[] {
  const centerCell = latLngToCell(STORE_INFO.coords[0], STORE_INFO.coords[1], 9)
  const ringCells = gridDisk(centerCell, 5) // 91 authentic H3 Res-9 cells

  return ringCells.map((h3Index) => {
    const center = cellToLatLng(h3Index) as [number, number]
    const boundary = cellToBoundary(h3Index) as [number, number][]
    const insetBoundary = computeInsetPolygon(boundary, center, 0.91)
    const distanceKm = Number(calcDistanceKm(STORE_INFO.coords, center).toFixed(2))
    const inServiceArea = isPointInPolygon(center, SERVICE_ISOCHRONE_12M)
    const inWalkZone = isPointInPolygon(center, WALK_ISOCHRONE_5M)

    // 找出最接近的 2 個地理錨點加權計算
    const scoredAnchors = ZHONGLI_ANCHORS.map((anchor) => ({
      anchor,
      dist: calcDistanceKm(center, anchor.coords),
    })).sort((a, b) => a.dist - b.dist)

    const primary = scoredAnchors[0]
    const secondary = scoredAnchors[1]
    const noise = hashString(h3Index)
    const noise2 = hashString(`${h3Index}-b`)

    const decay1 = Math.exp(-primary.dist * 1.45)
    const decay2 = Math.exp(-secondary.dist * 1.8)

    const employmentPop = Math.round(
      Math.max(
        75,
        Math.min(
          3150,
          primary.anchor.empBoost * decay1 +
            secondary.anchor.empBoost * decay2 * 0.42 +
            (noise - 0.35) * 320,
        ),
      ),
    )

    const residentialPop = Math.round(
      Math.max(
        110,
        Math.min(
          3350,
          primary.anchor.resBoost * decay1 +
            secondary.anchor.resBoost * decay2 * 0.45 +
            (noise2 - 0.35) * 420,
        ),
      ),
    )

    const serviceBonus = inServiceArea ? 1.15 : 0.45
    const historicalOrders = Math.round(
      Math.max(
        6,
        Math.min(
          420,
          (primary.anchor.orderBoost * decay1 + secondary.anchor.orderBoost * decay2 * 0.3) *
            serviceBonus *
            (0.82 + noise * 0.36),
        ),
      ),
    )

    // 綜合潛力分 0-100（結合午間就業、居住密度、歷史熱度與服務圈距離）
    const empNorm = Math.min(1, employmentPop / 2600)
    const resNorm = Math.min(1, residentialPop / 2800)
    const ordNorm = Math.min(1, historicalOrders / 320)
    const distNorm = Math.max(0.15, 1 - distanceKm / 2.6)
    const potentialScore = Math.round(
      Math.min(99, Math.max(16, (empNorm * 0.4 + resNorm * 0.25 + ordNorm * 0.2 + distNorm * 0.15) * 100)),
    )

    // 統計鄰近競品數
    const nearbyCompetitors = ZHONGLI_POIS.filter(
      (p) => p.isCompetitor && calcDistanceKm(center, p.coords) <= 0.42,
    ).length
    const competitorCount = nearbyCompetitors + (potentialScore > 70 && noise > 0.5 ? 2 : noise > 0.65 ? 1 : 0)

    // 大樓屬性比例
    const dom = primary.anchor.dominant
    const baseMix: Record<BuildingType, number> = {
      office: 15,
      industrial: 10,
      campus: 12,
      residential: 25,
    }
    baseMix[dom] += 38
    if (secondary.anchor.dominant !== dom) {
      baseMix[secondary.anchor.dominant] += 10
    }
    const mixTotal = baseMix.office + baseMix.industrial + baseMix.campus + baseMix.residential
    const buildingMix: Record<BuildingType, number> = {
      office: Math.round((baseMix.office / mixTotal) * 100),
      industrial: Math.round((baseMix.industrial / mixTotal) * 100),
      campus: Math.round((baseMix.campus / mixTotal) * 100),
      residential: 0,
    }
    buildingMix.residential = Math.max(
      5,
      100 - buildingMix.office - buildingMix.industrial - buildingMix.campus,
    )

    // 街廓細節命名
    const subSuffix =
      primary.dist < 0.28
        ? '核心段'
        : center[0] > primary.anchor.coords[0]
          ? center[1] > primary.anchor.coords[1]
            ? '東北側'
            : '西北側'
          : center[1] > primary.anchor.coords[1]
            ? '東南側'
            : '西南側'

    return {
      h3Index,
      shortId: `H3-${h3Index.slice(-5).toUpperCase()}`,
      blockName: `${primary.anchor.name}・${subSuffix}`,
      zoneArea: primary.anchor.zoneArea,
      center,
      boundary,
      insetBoundary,
      distanceKm,
      inServiceArea,
      inWalkZone,
      potentialScore,
      residentialPop,
      employmentPop,
      historicalOrders,
      dominantBuilding: dom,
      buildingMix,
      competitorCount,
      offPeakAdvice: primary.anchor.advice,
    }
  })
}

// 產生網格並綁定 LSM 活動與星號高 ROI 網格
const rawCells = generateZhongliH3Cells()

const campusHotHexes = rawCells
  .filter((c) => c.inServiceArea && (c.dominantBuilding === 'campus' || c.dominantBuilding === 'office'))
  .sort((a, b) => b.employmentPop - a.employmentPop)
  .slice(0, 10)

const residentialHotHexes = rawCells
  .filter((c) => c.inServiceArea && c.dominantBuilding === 'residential')
  .sort((a, b) => b.residentialPop - a.residentialPop)
  .slice(0, 12)

const industrialHotHexes = rawCells
  .filter((c) => c.dominantBuilding === 'industrial')
  .sort((a, b) => b.employmentPop - a.employmentPop)
  .slice(0, 8)

const rearStationOfficeHexes = rawCells
  .filter((c) => c.inServiceArea && c.dominantBuilding === 'office')
  .sort((a, b) => b.potentialScore - a.potentialScore)
  .slice(0, 8)

export const INITIAL_LSM_CAMPAIGNS: LsmCampaign[] = [
  {
    id: 'lsm-1',
    name: '健行科大＆商辦午間團訂衝刺',
    targetTag: '大專院校 / A・B級商辦',
    targetBuilding: 'campus',
    offerTitle: '午間團訂滿 10 盒贈 1 盒＋免運直送',
    couponCode: '141LUNCH10',
    status: 'top-roi',
    targetHexCount: campusHotHexes.length,
    targetHexIds: campusHotHexes.map((h) => h.h3Index),
    sentCount: 620,
    redeemedCount: 184,
    redemptionRate: 29.7,
    costNtd: 18400,
    revenueNtd: 94600,
    roiPct: 414,
    bestHexName: campusHotHexes[0]?.blockName ?? '健行科技大學校區・核心段',
  },
  {
    id: 'lsm-2',
    name: '廣州／龍岡住宅晚餐加購計畫',
    targetTag: '大型集合住宅社區',
    targetBuilding: 'residential',
    offerTitle: '晚餐雙主菜加購券 NT$39（17:30後適用）',
    couponCode: 'DINNER39',
    status: 'active',
    targetHexCount: residentialHotHexes.length,
    targetHexIds: residentialHotHexes.map((h) => h.h3Index),
    sentCount: 950,
    redeemedCount: 205,
    redemptionRate: 21.6,
    costNtd: 14200,
    revenueNtd: 58900,
    roiPct: 315,
    bestHexName: residentialHotHexes[0]?.blockName ?? '廣州路核心生活圈・核心段',
  },
  {
    id: 'lsm-3',
    name: '中壢工業區福委會企業試吃開發',
    targetTag: '科技廠辦 / 工業區',
    targetBuilding: 'industrial',
    offerTitle: '企業首購 30 盒以上 88 折＋免費試吃組',
    couponCode: 'CORP141VIP',
    status: 'active',
    targetHexCount: industrialHotHexes.length,
    targetHexIds: industrialHotHexes.map((h) => h.h3Index),
    sentCount: 180,
    redeemedCount: 34,
    redemptionRate: 18.9,
    costNtd: 22500,
    revenueNtd: 112000,
    roiPct: 398,
    bestHexName: industrialHotHexes[0]?.blockName ?? '中壢工業區南緣廠辦・核心段',
  },
  {
    id: 'lsm-4',
    name: '中壢後站通勤族 LINE 預約快取',
    targetTag: 'A/B 級商辦與補教區',
    targetBuilding: 'office',
    offerTitle: '11:00 前線上點餐折 NT$15 免排隊',
    couponCode: 'FAST141',
    status: 'scheduled',
    targetHexCount: rearStationOfficeHexes.length,
    targetHexIds: rearStationOfficeHexes.map((h) => h.h3Index),
    sentCount: 440,
    redeemedCount: 79,
    redemptionRate: 18.0,
    costNtd: 9800,
    revenueNtd: 31200,
    roiPct: 218,
    bestHexName: rearStationOfficeHexes[0]?.blockName ?? '中壢後站轉運商辦・核心段',
  },
]

// 標記星號高核銷 ROI 網格（前 5 個表現最佳網格）
const starHexSet = new Set([
  campusHotHexes[0]?.h3Index,
  campusHotHexes[1]?.h3Index,
  residentialHotHexes[0]?.h3Index,
  industrialHotHexes[0]?.h3Index,
  rearStationOfficeHexes[0]?.h3Index,
].filter(Boolean))

export const ZHONGLI_H3_CELLS: H3CellData[] = rawCells.map((cell) => {
  const matchedCampaign = INITIAL_LSM_CAMPAIGNS.find((c) => c.targetHexIds.includes(cell.h3Index))
  const isStar = starHexSet.has(cell.h3Index)
  return {
    ...cell,
    lsmCampaignId: matchedCampaign?.id,
    lsmStarBadge: isStar,
    lsmRoiPct: matchedCampaign
      ? Math.round(matchedCampaign.roiPct * (isStar ? 1.18 : 0.92 + hashString(cell.h3Index) * 0.2))
      : undefined,
    lsmRedemptionRate: matchedCampaign
      ? Number((matchedCampaign.redemptionRate * (isStar ? 1.24 : 0.88 + hashString(cell.h3Index) * 0.25)).toFixed(1))
      : undefined,
  }
})

// 6 筆即時外送／企業團訂訂單（含 3 筆 <3,000 一般單 & 3 筆 >=3,000 團訂大單）
export const INITIAL_ORDERS: OrderItem[] = [
  {
    id: 'ord-1',
    orderCode: '#141-2612-8971',
    customerName: '健行科大 電資學院系辦',
    destinationName: '健行科技大學 行政大樓',
    destinationAddress: '桃園市中壢區健行路229號',
    coords: [24.9473, 121.2292],
    routePoints: [
      [24.9478, 121.2268],
      [24.9481, 121.2279],
      [24.9476, 121.2286],
      [24.9473, 121.2292],
    ],
    currentRiderPos: [24.9479, 121.2281],
    currentLocationName: '健行路與廣州路口',
    amount: 4680,
    boxCount: 36,
    isGroupOrder: true,
    zoneTier: 'gold',
    status: 'in-transit',
    statusLabel: '團訂外送中',
    progressPct: 68,
    departedAt: '11:42 AM',
    etaMinutes: 4,
    distanceKm: 0.32,
    courierName: '林冠宇',
    courierPhone: '0918-245-141',
    courierInitials: '林',
    taxId: '45002918',
    insulatedBoxes: 3,
    prepLeadMinutes: 40,
    lastUpdate: '2 分鐘前',
    sopSteps: [
      { id: 's1', label: '提前 40 分鐘備餐排程鎖單', detail: '36 份（招牌排骨20、嫩煎雞腿16）已排入11:00主爐', timeTarget: 'T-40m', done: true },
      { id: 's2', label: '保溫箱裝載與數量覆核', detail: '需配發 3 只大型保溫箱＋防傾倒隔板', timeTarget: 'T-15m', done: true },
      { id: 's3', label: '統編發票與簽收單核對', detail: '統編 45002918（健行科大）已列印三聯式發票', timeTarget: 'T-10m', done: true },
      { id: 's4', label: '準點送達校門並回報簽收', detail: '預計 11:48 抵行政大樓一樓交餐', timeTarget: '11:50', done: false },
    ],
  },
  {
    id: 'ord-2',
    orderCode: '#141-2612-8964',
    customerName: '中壢工業區 瑞達電子福委會',
    destinationName: '中壢工業區 自強一路',
    destinationAddress: '桃園市中壢區自強一路8號',
    coords: [24.9605, 121.2368],
    routePoints: [
      [24.9478, 121.2268],
      [24.9502, 121.2288],
      [24.9545, 121.2325],
      [24.9582, 121.2351],
      [24.9605, 121.2368],
    ],
    currentRiderPos: [24.9478, 121.2268],
    currentLocationName: '廣州路141號出餐區',
    amount: 7250,
    boxCount: 50,
    isGroupOrder: true,
    zoneTier: 'surcharge',
    status: 'packed',
    statusLabel: '團訂備餐中',
    progressPct: 42,
    departedAt: '預計 11:45',
    etaMinutes: 14,
    distanceKm: 1.72,
    courierName: '張家豪（休旅專車）',
    courierPhone: '0955-812-309',
    courierInitials: '張',
    taxId: '28491035',
    insulatedBoxes: 5,
    prepLeadMinutes: 45,
    lastUpdate: '剛剛',
    sopSteps: [
      { id: 's1', label: '提前 45 分鐘團訂排程確認', detail: '50 份精緻雙拼餐盒，附湯品獨立封膜', timeTarget: 'T-45m', done: true },
      { id: 's2', label: '5 只保溫箱裝車與路線分流', detail: '避開中華路壅塞改走環中東路高架側道', timeTarget: 'T-20m', done: true },
      { id: 's3', label: '統編發票（28491035）查核', detail: '需附送貨簽收單供警衛室放行', timeTarget: 'T-10m', done: false },
      { id: 's4', label: '發車並簡訊通知承辦人', detail: '聯絡人：林小姐 分機 #302', timeTarget: '11:45', done: false },
    ],
  },
  {
    id: 'ord-3',
    orderCode: '#141-2612-8975',
    customerName: '王小姐（東興國中教務處）',
    destinationName: '東興國中警衛室',
    destinationAddress: '桃園市中壢區廣州路25號',
    coords: [24.9498, 121.2248],
    routePoints: [
      [24.9478, 121.2268],
      [24.9489, 121.2258],
      [24.9498, 121.2248],
    ],
    currentRiderPos: [24.9488, 121.2259],
    currentLocationName: '廣州路 7-11 旁',
    amount: 960,
    boxCount: 8,
    isGroupOrder: false,
    zoneTier: 'gold',
    status: 'in-transit',
    statusLabel: '黃金區外送中',
    progressPct: 76,
    departedAt: '11:46 AM',
    etaMinutes: 3,
    distanceKm: 0.30,
    courierName: '許雅婷',
    courierPhone: '0921-334-890',
    courierInitials: '許',
    prepLeadMinutes: 10,
    lastUpdate: '1 分鐘前',
    sopSteps: [
      { id: 's1', label: 'POS 接單與黃金區免運驗證', detail: '一般單（<NT$3,000）自動匹配標準快出軌', timeTarget: 'T+1m', done: true },
      { id: 's2', label: '湯品防漏封膜與餐具檢查', detail: '8 碗蘿蔔排骨湯二次壓膜確認無滲漏', timeTarget: 'T+6m', done: true },
      { id: 's3', label: '12 分鐘內完成出餐出發', detail: '實際 7 分鐘出車，符合 KFC 標準時效', timeTarget: 'T+12m', done: true },
    ],
  },
  {
    id: 'ord-4',
    orderCode: '#141-2612-8978',
    customerName: '陳先生（龍岡路一段）',
    destinationName: '龍岡路一段 128 號社區',
    destinationAddress: '桃園市中壢區龍岡路一段128號',
    coords: [24.9438, 121.2318],
    routePoints: [
      [24.9478, 121.2268],
      [24.9462, 121.2292],
      [24.9438, 121.2318],
    ],
    currentRiderPos: [24.9458, 121.2295],
    currentLocationName: '健行路轉龍岡路一段',
    amount: 540,
    boxCount: 4,
    isGroupOrder: false,
    zoneTier: 'gold',
    status: 'in-transit',
    statusLabel: '黃金區外送中',
    progressPct: 55,
    departedAt: '11:49 AM',
    etaMinutes: 6,
    distanceKm: 0.68,
    courierName: '吳承翰',
    courierPhone: '0972-190-411',
    courierInitials: '吳',
    prepLeadMinutes: 10,
    lastUpdate: '3 分鐘前',
    sopSteps: [
      { id: 's1', label: 'POS 接單與備註核對', detail: '兩份少飯、加辣蘿蔔乾分開包裝', timeTarget: 'T+1m', done: true },
      { id: 's2', label: '湯品防漏檢查與提袋封口', detail: '已貼上防拆安心封口貼紙', timeTarget: 'T+6m', done: true },
      { id: 's3', label: '12 分鐘內完成出發', detail: '預計 11:55 送達大廳櫃台', timeTarget: 'T+12m', done: false },
    ],
  },
  {
    id: 'ord-5',
    orderCode: '#141-2612-8982',
    customerName: '富邦人壽 中壢後站通訊處',
    destinationName: '新興路商辦大樓 7F',
    destinationAddress: '桃園市中壢區新興路194巷12號',
    coords: [24.9519, 121.2264],
    routePoints: [
      [24.9478, 121.2268],
      [24.9498, 121.2269],
      [24.9519, 121.2264],
    ],
    currentRiderPos: [24.9478, 121.2268],
    currentLocationName: '等待裝箱出車',
    amount: 3480,
    boxCount: 24,
    isGroupOrder: true,
    zoneTier: 'gold',
    status: 'preparing',
    statusLabel: '團訂準備中',
    progressPct: 28,
    departedAt: '預計 11:55',
    etaMinutes: 11,
    distanceKm: 0.46,
    courierName: '林冠宇（返程接單）',
    courierPhone: '0918-245-141',
    courierInitials: '林',
    taxId: '27935146',
    insulatedBoxes: 2,
    prepLeadMinutes: 40,
    lastUpdate: '4 分鐘前',
    sopSteps: [
      { id: 's1', label: '提前 40 分鐘會議便當備料', detail: '24 份高蛋白炙燒雞腿與控肉雙主菜', timeTarget: 'T-40m', done: true },
      { id: 's2', label: '2 只保溫箱與紙袋分類', detail: '每袋標註主菜口味貼紙方便發放', timeTarget: 'T-15m', done: false },
      { id: 's3', label: '統編發票 27935146 檢核', detail: '需於會議開始 12:10 前送達 7 樓', timeTarget: 'T-10m', done: false },
    ],
  },
  {
    id: 'ord-6',
    orderCode: '#141-2612-8940',
    customerName: '林先生（林森國小旁）',
    destinationName: '林森路 82 號',
    destinationAddress: '桃園市中壢區林森路82號',
    coords: [24.9454, 121.2218],
    routePoints: [
      [24.9478, 121.2268],
      [24.9465, 121.2242],
      [24.9454, 121.2218],
    ],
    currentRiderPos: [24.9454, 121.2218],
    currentLocationName: '已簽收完成',
    amount: 780,
    boxCount: 6,
    isGroupOrder: false,
    zoneTier: 'gold',
    status: 'delivered',
    statusLabel: '已送達',
    progressPct: 100,
    departedAt: '11:18 AM',
    etaMinutes: 0,
    distanceKm: 0.57,
    courierName: '許雅婷',
    courierPhone: '0921-334-890',
    courierInitials: '許',
    prepLeadMinutes: 9,
    lastUpdate: '18 分鐘前',
    sopSteps: [
      { id: 's1', label: 'POS 接單', detail: '標準 6 份中式便當', timeTarget: 'T+1m', done: true },
      { id: 's2', label: '湯品防漏檢查', detail: '完成封膜與餐具確認', timeTarget: 'T+5m', done: true },
      { id: 's3', label: '12 分鐘內送達簽收', detail: '總耗時 11 分鐘，客戶 5 星好評', timeTarget: '完成', done: true },
    ],
  },
]

// 地址一秒判讀快捷測試點
export const ADDRESS_PRESETS: AddressPreset[] = [
  {
    id: 'addr-1',
    label: '健行路229號',
    address: '桃園市中壢區健行路229號（健行科技大學）',
    coords: [24.9473, 121.2292],
    note: '黃金免運核心圈',
  },
  {
    id: 'addr-2',
    label: '中壢前站中正路',
    address: '桃園市中壢區中正路105號（中壢前站）',
    coords: [24.9554, 121.2249],
    note: '跨鐵路地下道加價區',
  },
  {
    id: 'addr-3',
    label: '中壢工業區自強一路',
    address: '桃園市中壢區自強一路8號（中壢工業區）',
    coords: [24.9628, 121.2392],
    note: '工業區團訂專區',
  },
  {
    id: 'addr-4',
    label: '內壢中華路一段',
    address: '桃園市中壢區中華路一段450號（內壢站）',
    coords: [24.9725, 121.2580],
    note: '超區警示範例',
  },
]

// 地址一秒判讀引擎
export function evaluateAddress(input: string): AddressJudgeResult {
  const q = input.trim()
  const lower = q.toLowerCase()

  const catalog: { keywords: string[]; label: string; coords: [number, number] }[] = [
    { keywords: ['229', '健行科大', '健行路', '健行'], label: '桃園市中壢區健行路229號（健行科大）', coords: [24.9473, 121.2292] },
    { keywords: ['廣州', '東興', '25號', '141'], label: '桃園市中壢區廣州路25號（東興國中）', coords: [24.9498, 121.2248] },
    { keywords: ['後站', '新興'], label: '桃園市中壢區新興路112號（中壢後站）', coords: [24.9522, 121.2255] },
    { keywords: ['前站', '中正路', '中正', '火車站'], label: '桃園市中壢區中正路105號（中壢前站）', coords: [24.9554, 121.2249] },
    { keywords: ['工業區', '自強', '定寧', '北園'], label: '桃園市中壢區自強一路8號（中壢工業區）', coords: [24.9628, 121.2392] },
    { keywords: ['龍岡', '忠貞', '龍東'], label: '桃園市中壢區龍岡路一段180號', coords: [24.9428, 121.2342] },
    { keywords: ['中原', '中北', '實踐'], label: '桃園市中壢區中北路200號（中原大學）', coords: [24.9575, 121.2410] },
    { keywords: ['sogo', '海華', '元化', '九和'], label: '桃園市中壢區元化路357號（海華SOGO）', coords: [24.9632, 121.2232] },
    { keywords: ['林森', '振興', '平鎮'], label: '桃園市中壢區林森路82號', coords: [24.9454, 121.2218] },
    { keywords: ['內壢', '中華路', '元智'], label: '桃園市中壢區中華路一段450號（內壢站）', coords: [24.9725, 121.2580] },
  ]

  const match = catalog.find((item) => item.keywords.some((kw) => lower.includes(kw)))
  // 若使用者輸入任意自訂門牌，利用 hash 對應到中壢周邊合理座標
  const coords: [number, number] = match
    ? match.coords
    : [
        STORE_INFO.coords[0] + (hashString(q || 'default') - 0.45) * 0.028,
        STORE_INFO.coords[1] + (hashString(`${q}-lng`) - 0.48) * 0.032,
      ]

  const matchedLabel = match ? match.label : `中壢區 ${q || '廣州路周邊'}`
  const distanceKm = Number(calcDistanceKm(STORE_INFO.coords, coords).toFixed(2))
  const inIsochrone = isPointInPolygon(coords, SERVICE_ISOCHRONE_12M)
  // 判斷是否跨過台鐵（簡易以車站緯度斜線判斷）
  const railLatAtLng = 24.9531 + (coords[1] - 121.2256) * 0.65
  const railwayCrossed = coords[0] > railLatAtLng

  let tier: DeliveryZoneTier
  let deliveryFee = 0
  let minOrder = 350
  let etaMinutes = Math.max(4, Math.round(distanceKm * 6.5 + (railwayCrossed ? 5 : 2)))
  let advice = ''

  if (inIsochrone && !railwayCrossed && distanceKm <= 1.25) {
    tier = 'gold'
    deliveryFee = 0
    minOrder = 300
    advice = '位於 141 黃金免運外送圈！建議直接接單並於 12 分鐘內出餐派送。'
  } else if (inIsochrone || distanceKm <= 2.35) {
    tier = 'surcharge'
    deliveryFee = railwayCrossed ? 60 : 40
    minOrder = railwayCrossed ? 1200 : 800
    etaMinutes = Math.max(11, etaMinutes + 3)
    advice = railwayCrossed
      ? '需穿越台鐵地下道（尖峰+5分），屬加價外送區；滿 NT$3,000 企業團訂可免運並啟用專車。'
      : '處於服務邊緣加價區，建議湊滿 NT$800 或加收 NT$40 外送費由機隊順路併單。'
  } else {
    tier = 'out-of-zone'
    deliveryFee = 0
    minOrder = 5000
    etaMinutes = Math.max(22, etaMinutes + 8)
    advice = '超出 12 分鐘常態服務半徑（灰區），一般單建議婉拒或轉導第三方外送；僅接受 NT$5,000 以上預約大單。'
  }

  return {
    query: q,
    matchedLabel,
    coords,
    distanceKm,
    etaMinutes,
    tier,
    deliveryFee,
    minOrder,
    railwayCrossed,
    advice,
  }
}

// 虛擬二店建議選址預設點
export const SECOND_STORE_PRESETS: SecondStoreCandidate[] = [
  {
    id: 'cand-front',
    name: '中壢前站（中正路商辦口）',
    coords: [24.9556, 121.2242],
    rentEstimate: 95000,
    note: '商辦密集，但距創始店過近易產生業績分食',
  },
  {
    id: 'cand-zhongyuan',
    name: '中原大學商圈（中北路）',
    coords: [24.9575, 121.2412],
    rentEstimate: 78000,
    note: '兼顧中原學生與中壢工業區南側，重疊率適中',
  },
  {
    id: 'cand-neili',
    name: '內壢站／工業區北側',
    coords: [24.9718, 121.2545],
    rentEstimate: 68000,
    note: '零分食且全面涵蓋中壢工業區與元智生活圈',
  },
  {
    id: 'cand-longgang',
    name: '龍岡圓環／忠貞生活圈',
    coords: [24.9315, 121.2485],
    rentEstimate: 56000,
    note: '高住宅密度低租金，外送分食率極低',
  },
]

// 虛擬二店「業績分食（Cannibalization）」即時計算引擎
export function analyzeSecondStore(
  coords: [number, number],
  name: string,
  cells: H3CellData[],
): SecondStoreAnalysis {
  const store2Isochrone = buildServiceIsochrone(coords, 1.45, false)
  const store1ServiceIds = new Set(cells.filter((c) => c.inServiceArea).map((c) => c.h3Index))

  // 取得創始店現有網格中，落入二店覆蓋圈者
  const overlappingCells = cells.filter(
    (c) => store1ServiceIds.has(c.h3Index) && isPointInPolygon(c.center, store2Isochrone),
  )

  const newKnownCells = cells.filter(
    (c) => !store1ServiceIds.has(c.h3Index) && isPointInPolygon(c.center, store2Isochrone),
  )

  // 依據二店位置計算與創始店距離（若二店離網格邊界較遠，仍估算其外圍新增覆蓋人口）
  const distToStore1 = calcDistanceKm(STORE_INFO.coords, coords)
  const store1HighPotential = cells.filter((c) => c.inServiceArea && c.potentialScore >= 60)
  const overlapHighPotential = overlappingCells.filter((c) => c.potentialScore >= 60)

  const rawOverlapRatio =
    store1HighPotential.length > 0
      ? (overlapHighPotential.length / store1HighPotential.length) * 100
      : (overlappingCells.length / Math.max(1, store1ServiceIds.size)) * 100

  // 結合距離衰減使分食率真實平滑
  const cannibalizationPct = Number(
    Math.min(78, Math.max(0, rawOverlapRatio * 0.85 + Math.max(0, (1.4 - distToStore1) * 14))).toFixed(1),
  )

  // 估算新增人口（已觀測新網格 + 二店外緣延伸估算）
  const observedNewPop = newKnownCells.reduce((acc, c) => acc + c.employmentPop + c.residentialPop * 0.5, 0)
  const outerExtensionPop = Math.round(Math.min(1, distToStore1 / 2.2) * 28500)
  const newPopulation = Math.round(observedNewPop + outerExtensionPop)

  // 預估月營收（萬元轉元）
  const baseRev = 1180000 + Math.round(newPopulation * 16.5) - Math.round(cannibalizationPct * 7200)
  const estimatedMonthlyRev = Math.max(720000, Math.min(2250000, baseRev))

  const isHighRisk = cannibalizationPct > 25

  const recommendation = isHighRisk
    ? `高分食警告（${cannibalizationPct}% > 25%）！與廣州路創始店重疊 ${overlappingCells.length} 格高潛力熱區，建議將選址往「內壢工業區」或「龍岡圓環」外移 1.2km 以上。`
    : cannibalizationPct > 10
      ? `溫和重疊（${cannibalizationPct}%），可有效分擔創始店午間爆單壓力，同時新開發 ${newPopulation.toLocaleString()} 服務人口。`
      : `極佳獨立商圈（分食率僅 ${cannibalizationPct}%）！與廣州路141號形成互補衛星網，建議優先場勘評估店面租金。`

  return {
    name,
    coords,
    coveredHexIds: [...overlappingCells.map((c) => c.h3Index), ...newKnownCells.map((c) => c.h3Index)],
    overlappingHexIds: overlappingCells.map((c) => c.h3Index),
    newHexIds: newKnownCells.map((c) => c.h3Index),
    newPopulation,
    estimatedMonthlyRev,
    cannibalizationPct,
    isHighRisk,
    recommendation,
  }
}

// 模組 8：7 日銷量與 AI 備料資料
export const SEVEN_DAY_FORECAST: ForecastDay[] = [
  { dayLabel: '週二', dateStr: '12/01', historicalOrders: 248, predictedOrders: 245, rainProb: 15, tempC: 21 },
  { dayLabel: '週三', dateStr: '12/02', historicalOrders: 262, predictedOrders: 260, rainProb: 20, tempC: 20 },
  { dayLabel: '週四', dateStr: '12/03', historicalOrders: 274, predictedOrders: 270, rainProb: 30, tempC: 19 },
  { dayLabel: '週五', dateStr: '12/04', historicalOrders: 318, predictedOrders: 312, rainProb: 25, tempC: 21 },
  { dayLabel: '週六', dateStr: '12/05', historicalOrders: 210, predictedOrders: 215, rainProb: 10, tempC: 22 },
  { dayLabel: '週日', dateStr: '12/06', historicalOrders: 196, predictedOrders: 202, rainProb: 40, tempC: 19 },
  { dayLabel: '明日(一)', dateStr: '12/08', historicalOrders: 268, predictedOrders: 343, rainProb: 80, tempC: 16, isTomorrow: true },
]

export const BASE_PREP_ITEMS: PrepRequirement[] = [
  {
    id: 'prep-rice',
    item: '台梗九號精選白米',
    category: '主食',
    baseQty: 42,
    unit: '公斤',
    supplierNote: '中壢農會契作米（每袋30kg）',
    leadAction: '明日 08:30 分批洗米浸泡 25 分鐘',
  },
  {
    id: 'prep-pork',
    item: '厚切招牌古早味排骨',
    category: '肉品醃製',
    baseQty: 145,
    unit: '片',
    supplierNote: '大成溫體里肌（130g/片）',
    leadAction: '今晚 19:00 完成拍打與秘製醬料低溫醃漬',
  },
  {
    id: 'prep-chicken',
    item: '無骨嫩煎去骨雞腿排',
    category: '肉品醃製',
    baseQty: 120,
    unit: '片',
    supplierNote: '洽富氣冷雞腿排（180g/片）',
    leadAction: '今晚斷筋劃刀、分箱冷藏控溫 2°C',
  },
  {
    id: 'prep-veg',
    item: '當季高麗菜與翠玉青江菜',
    category: '時蔬配菜',
    baseQty: 7.5,
    unit: '箱',
    supplierNote: '桃園果菜批發市場清晨直送',
    leadAction: '07:00 驗收清洗與截切控水',
  },
  {
    id: 'prep-soup',
    item: '防漏例湯封膜杯組',
    category: '包材與外送',
    baseQty: 290,
    unit: '組',
    supplierNote: '90口徑耐熱封口膜＋雙層保溫袋',
    leadAction: '雨天外送占比高，多備 20% 防水提袋',
  },
]

export const BUILDING_LABELS: Record<BuildingType, { label: string; short: string; color: string; bg: string }> = {
  office: { label: 'A/B 級商辦', short: '商辦', color: '#1C1D1F', bg: '#E6D6FA' },
  industrial: { label: '科技廠辦／工業區', short: '廠辦', color: '#9A3412', bg: '#FFEDD5' },
  campus: { label: '大專院校／學校', short: '學校', color: '#3F6212', bg: '#E4F7A7' },
  residential: { label: '大型集合住宅社區', short: '住宅', color: '#334155', bg: '#E2E8F0' },
}

// 參考圖 2 六階網格就業/人口色彩與描邊粗細（中空六角蜂巢專用）
export function getHexVisualStyle(value: number, metric: 'potential' | 'residential' | 'employment' | 'orders') {
  // 轉換為統一 0..5 等級（對應圖 2 的 <100, 101-250, 251-500, 501-1000, 1001-2500, >2500）
  let tier = 0
  if (metric === 'employment' || metric === 'residential') {
    if (value > 2500) tier = 5
    else if (value > 1000) tier = 4
    else if (value > 500) tier = 3
    else if (value > 250) tier = 2
    else if (value > 100) tier = 1
    else tier = 0
  } else if (metric === 'potential') {
    if (value >= 82) tier = 5
    else if (value >= 70) tier = 4
    else if (value >= 58) tier = 3
    else if (value >= 46) tier = 2
    else if (value >= 34) tier = 1
    else tier = 0
  } else {
    // orders
    if (value >= 280) tier = 5
    else if (value >= 200) tier = 4
    else if (value >= 130) tier = 3
    else if (value >= 75) tier = 2
    else if (value >= 35) tier = 1
    else tier = 0
  }

  const palette = [
    { stroke: '#94A3B8', weight: 1.1, fill: '#94A3B8', fillOpacity: 0.03, tierLabel: '< 100' },
    { stroke: '#8CA39A', weight: 1.4, fill: '#8CA39A', fillOpacity: 0.04, tierLabel: '101 - 250' },
    { stroke: '#EAB308', weight: 1.9, fill: '#F59E0B', fillOpacity: 0.06, tierLabel: '251 - 500' },
    { stroke: '#F59E0B', weight: 2.4, fill: '#F59E0B', fillOpacity: 0.08, tierLabel: '501 - 1,000' },
    { stroke: '#EA580C', weight: 3.0, fill: '#E85D2A', fillOpacity: 0.11, tierLabel: '1,001 - 2,500' },
    { stroke: '#D93B16', weight: 3.6, fill: '#E85D2A', fillOpacity: 0.15, tierLabel: '> 2,500' },
  ]

  return { ...palette[tier], tier }
}

export const HEX_LEGEND_TIERS = [
  { label: '< 100', stroke: '#94A3B8', weight: 1.2 },
  { label: '101 - 250', stroke: '#8CA39A', weight: 1.5 },
  { label: '251 - 500', stroke: '#EAB308', weight: 2.0 },
  { label: '501 - 1,000', stroke: '#F59E0B', weight: 2.5 },
  { label: '1,001 - 2,500', stroke: '#EA580C', weight: 3.1 },
  { label: '> 2,500', stroke: '#D93B16', weight: 3.7 },
]
