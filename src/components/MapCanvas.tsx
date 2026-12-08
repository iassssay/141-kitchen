import L from 'leaflet'
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Layers,
  Map as MapIcon,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BUILDING_LABELS,
  buildServiceIsochrone,
  getHexVisualStyle,
  HEX_LEGEND_TIERS,
  LAOJIE_RIVER_LINE,
  SERVICE_ISOCHRONE_12M,
  STORE_INFO,
  TRA_RAILWAY_LINE,
  WALK_ISOCHRONE_5M,
  WORLD_OUTER_RING,
  XINJIE_RIVER_LINE,
} from '../data/zhongliData'
import type {
  AddressJudgeResult,
  BuildingType,
  H3CellData,
  HexMetric,
  InspectorSelection,
  MapLayerState,
  OrderItem,
  PoiCategory,
  PoiItem,
  SecondStoreAnalysis,
} from '../types'

interface MapCanvasProps {
  hexCells: H3CellData[]
  pois: PoiItem[]
  orders: OrderItem[]
  hexMetric: HexMetric
  buildingFilter: BuildingType | 'all'
  highEmpOnly: boolean
  highlightedCampaignHexIds: string[] | null
  layers: MapLayerState
  onToggleLayer: (key: keyof MapLayerState) => void
  selection: InspectorSelection | null
  onSelectHex: (hexId: string) => void
  onSelectPoi: (poiId: string) => void
  onSelectOrder: (orderId: string) => void
  addressResult: AddressJudgeResult | null
  onQuickAddressSearch: (query: string) => void
  expansionSimMode: boolean
  secondStore: SecondStoreAnalysis | null
  onPlaceSecondStore: (coords: [number, number], label?: string) => void
  flyToTarget: { coords: [number, number]; zoom?: number; seq: number } | null
}

function getPoiMarkerHtml(poi: PoiItem, isSelected: boolean): string {
  const palette: Record<PoiCategory, { bg: string; border: string; label: string; text: string }> = {
    bento: { bg: '#E85D2A', border: '#FFFFFF', label: '便', text: '#FFFFFF' },
    'beef-noodle': { bg: '#B45309', border: '#FFFFFF', label: '麵', text: '#FFFFFF' },
    buffet: { bg: '#EA580C', border: '#FFFFFF', label: '助', text: '#FFFFFF' },
    fastfood: { bg: '#DC2626', border: '#FFFFFF', label: '速', text: '#FFFFFF' },
    'landmark-school': { bg: '#1C1D1F', border: '#C4F042', label: '校', text: '#C4F042' },
    'landmark-transit': { bg: '#1C1D1F', border: '#FFFFFF', label: '站', text: '#FFFFFF' },
    'landmark-cvs': { bg: '#0F766E', border: '#FFFFFF', label: '商', text: '#FFFFFF' },
  }
  const style = palette[poi.category]
  const size = isSelected ? 30 : 24
  const ring = isSelected
    ? 'box-shadow: 0 0 0 3px #1C1D1F, 0 6px 14px rgba(0,0,0,0.22);'
    : 'box-shadow: 0 3px 10px rgba(0,0,0,0.18);'

  return `
    <div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${style.bg};
      border:2px solid ${style.border};
      color:${style.text};
      display:flex;
      align-items:center;
      justify-content:center;
      font-size:${isSelected ? 12 : 10}px;
      font-weight:700;
      font-family:'Noto Sans TC',sans-serif;
      transition:transform 150ms ease;
      ${ring}
    ">${style.label}</div>
  `
}

export function MapCanvas({
  hexCells,
  pois,
  orders,
  hexMetric,
  buildingFilter,
  highEmpOnly,
  highlightedCampaignHexIds,
  layers,
  onToggleLayer,
  selection,
  onSelectHex,
  onSelectPoi,
  onSelectOrder,
  addressResult,
  onQuickAddressSearch,
  expansionSimMode,
  secondStore,
  onPlaceSecondStore,
  flyToTarget,
}: MapCanvasProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)

  // Dedicated LayerGroups for clean React updates
  const spotlightGroupRef = useRef<L.LayerGroup | null>(null)
  const hexGroupRef = useRef<L.LayerGroup | null>(null)
  const starGroupRef = useRef<L.LayerGroup | null>(null)
  const routeGroupRef = useRef<L.LayerGroup | null>(null)
  const poiGroupRef = useRef<L.LayerGroup | null>(null)
  const storeGroupRef = useRef<L.LayerGroup | null>(null)
  const simGroupRef = useRef<L.LayerGroup | null>(null)
  const addressGroupRef = useRef<L.LayerGroup | null>(null)

  // UI overlays on Map
  const [searchOpen, setSearchOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')
  const [layerMenuOpen, setLayerMenuOpen] = useState(false)
  const [legendOpen, setLegendOpen] = useState(true)

  // Store latest callback refs for Leaflet map click handler
  const expansionSimRef = useRef(expansionSimMode)
  expansionSimRef.current = expansionSimMode
  const onPlaceSecondStoreRef = useRef(onPlaceSecondStore)
  onPlaceSecondStoreRef.current = onPlaceSecondStore

  // Compute Legend counts
  const legendStats = useMemo(() => {
    const inServiceHexes = hexCells.filter((h) => h.inServiceArea)
    const totalEmp = inServiceHexes.reduce((sum, h) => sum + h.employmentPop, 0)
    const totalRes = inServiceHexes.reduce((sum, h) => sum + h.residentialPop, 0)
    const competitors = pois.filter((p) => p.isCompetitor)
    const countByCat = (cat: PoiCategory) => pois.filter((p) => p.category === cat).length
    return {
      totalPop: totalEmp + totalRes,
      totalEmp,
      competitorTotal: competitors.length,
      bento: countByCat('bento'),
      beefNoodle: countByCat('beef-noodle'),
      buffet: countByCat('buffet'),
      fastfood: countByCat('fastfood'),
      landmarks: pois.filter((p) => !p.isCompetitor).length,
    }
  }, [hexCells, pois])

  // Initialize Leaflet Map once (Figure 1 exact Nordic Morandi aesthetic via same-origin tile proxy)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return

    const map = L.map(mapContainerRef.current, {
      center: [STORE_INFO.coords[0] + 0.0008, STORE_INFO.coords[1] - 0.0038],
      zoom: 15,
      minZoom: 12,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: false,
      preferCanvas: false, // SVG renderer allows crisp borders & diagonal hatch patterns
    })

    // Resilient multi-tier tile loader:
    // 1. Same-origin proxy (Vite dev/preview middleware locally, /api/tile via vercel.json on Vercel)
    // 2. Direct OpenStreetMap fallback if hosted on static hosting without proxy
    // 3. Google Maps zh-TW fallback if OSM throttles
    const tileSources = [
      './tiles/osm/{z}/{x}/{y}.png',
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      'https://mt{s}.google.com/vt/lyrs=m&hl=zh-TW&x={x}&y={y}&z={z}',
    ]
    let currentSourceIdx = 0
    let errorCountForCurrentSource = 0

    const baseTileLayer = L.tileLayer(tileSources[0], {
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 19,
      className: 'kitchen-map-tiles',
    }).addTo(map)

    baseTileLayer.on('tileerror', () => {
      errorCountForCurrentSource += 1
      if (errorCountForCurrentSource >= 2 && currentSourceIdx < tileSources.length - 1) {
        currentSourceIdx += 1
        errorCountForCurrentSource = 0
        baseTileLayer.setUrl(tileSources[currentSourceIdx])
      }
    })

    // Custom panes so layering order matches Figure 1 & Reference 2 cleanly
    map.createPane('waterPane').style.zIndex = '240'
    map.createPane('hexPane').style.zIndex = '340'
    map.createPane('spotlightPane').style.zIndex = '380'
    map.createPane('simPane').style.zIndex = '410'
    map.createPane('routePane').style.zIndex = '450'

    // Subtle Zhongli geography accents (新街溪, 老街溪, 台鐵縱貫線)
    L.polyline(XINJIE_RIVER_LINE, {
      pane: 'waterPane',
      color: '#C3D5DE',
      weight: 6,
      opacity: 0.78,
      lineCap: 'round',
      interactive: false,
    }).addTo(map)

    L.polyline(LAOJIE_RIVER_LINE, {
      pane: 'waterPane',
      color: '#C3D5DE',
      weight: 6,
      opacity: 0.78,
      lineCap: 'round',
      interactive: false,
    }).addTo(map)

    L.polyline(TRA_RAILWAY_LINE, {
      pane: 'waterPane',
      color: '#7B848E',
      weight: 2,
      dashArray: '6 5',
      opacity: 0.65,
      interactive: false,
    }).addTo(map)

    // Subtle Nordic editorial area labels (Ref 1 Stockholm map typography style)
    const districtLabels: { text: string; coords: [number, number]; size?: number }[] = [
      { text: '中壢車站', coords: [24.9539, 121.2255], size: 13 },
      { text: '健行生活圈', coords: [24.9462, 121.2308], size: 11 },
      { text: '龍岡路商圈', coords: [24.9412, 121.2345], size: 11 },
      { text: '中壢工業區', coords: [24.9622, 121.2392], size: 12 },
      { text: '中原大學', coords: [24.9578, 121.2412], size: 11 },
      { text: '海華 SOGO', coords: [24.9628, 121.2228], size: 11 },
      { text: '林森社區', coords: [24.9452, 121.2192], size: 11 },
      { text: '新街溪', coords: [24.9380, 121.2325], size: 10 },
      { text: '老街溪', coords: [24.9522, 121.2175], size: 10 },
    ]
    districtLabels.forEach((lbl) => {
      L.marker(lbl.coords, {
        interactive: false,
        pane: 'waterPane',
        icon: L.divIcon({
          className: 'nordic-area-label',
          iconSize: [90, 18],
          iconAnchor: [45, 9],
          html: `<div style="
            font-size:${lbl.size ?? 11}px;
            font-weight:700;
            letter-spacing:0.06em;
            color:rgba(28,29,31,0.52);
            text-shadow:0 1px 2px rgba(255,255,255,0.9), 0 0 6px rgba(255,255,255,0.85);
            white-space:nowrap;
            text-align:center;
            pointer-events:none;
          ">${lbl.text}</div>`,
        }),
      }).addTo(map)
    })

    // Initialize layer groups
    spotlightGroupRef.current = L.layerGroup().addTo(map)
    hexGroupRef.current = L.layerGroup().addTo(map)
    starGroupRef.current = L.layerGroup().addTo(map)
    simGroupRef.current = L.layerGroup().addTo(map)
    routeGroupRef.current = L.layerGroup().addTo(map)
    poiGroupRef.current = L.layerGroup().addTo(map)
    storeGroupRef.current = L.layerGroup().addTo(map)
    addressGroupRef.current = L.layerGroup().addTo(map)

    // Inject diagonal SVG hatch pattern for cannibalization hex overlap
    const injectSvgPattern = () => {
      const svg = map.getPane('simPane')?.querySelector('svg') || map.getPane('overlayPane')?.querySelector('svg')
      if (svg && !svg.querySelector('#cannibal-hatch')) {
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs')
        defs.innerHTML = `
          <pattern id="cannibal-hatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#E85D2A" stroke-width="2.4" stroke-opacity="0.72" />
          </pattern>
        `
        svg.prepend(defs)
      }
    }
    map.on('layeradd', injectSvgPattern)

    // Click map in Virtual 2nd Store Simulation Mode
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (expansionSimRef.current) {
        onPlaceSecondStoreRef.current([
          Number(e.latlng.lat.toFixed(4)),
          Number(e.latlng.lng.toFixed(4)),
        ])
      }
    })

    // Flagship Store Marker: 一四一廚房 (廣州路141號)
    const storeIcon = L.divIcon({
      className: 'store-flagship-icon',
      iconSize: [148, 44],
      iconAnchor: [126, 22],
      html: `
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:7px;pointer-events:auto;">
          <div style="
            background:#1C1D1F;
            color:#FFFFFF;
            padding:4px 9px;
            border-radius:10px;
            font-size:11px;
            font-weight:700;
            white-space:nowrap;
            box-shadow:0 6px 16px rgba(0,0,0,0.22);
            border:1px solid rgba(255,255,255,0.16);
            text-align:right;
          ">
            一四一廚房
            <span style="display:block;font-size:9px;font-weight:500;color:#C4F042;">廣州路141號</span>
          </div>
          <div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            <span class="store-pulse-ring" style="position:absolute;inset:-4px;border-radius:9999px;background:#C4F042;"></span>
            <div style="
              position:relative;
              width:38px;
              height:38px;
              border-radius:9999px;
              background:#1C1D1F;
              border:2.5px solid #FFFFFF;
              color:#C4F042;
              display:flex;
              align-items:center;
              justify-content:center;
              font-weight:800;
              font-size:12px;
              letter-spacing:-0.4px;
              box-shadow:0 8px 20px rgba(28,29,31,0.34);
            ">141</div>
          </div>
        </div>
      `,
    })
    L.marker(STORE_INFO.coords, { icon: storeIcon, zIndexOffset: 900 }).addTo(storeGroupRef.current)

    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Handle cursor change in Expansion Simulation Mode
  useEffect(() => {
    const container = mapContainerRef.current
    if (!container) return
    container.style.cursor = expansionSimMode ? 'crosshair' : ''
  }, [expansionSimMode])

  // FlyTo animation on external request
  useEffect(() => {
    if (!flyToTarget || !mapRef.current) return
    const zoom = flyToTarget.zoom ?? 15
    const lngOffset = zoom >= 15 ? -0.003 : -0.0055
    mapRef.current.flyTo([flyToTarget.coords[0], flyToTarget.coords[1] + lngOffset], zoom, {
      duration: 0.75,
      easeLinearity: 0.25,
    })
  }, [flyToTarget])

  // 1. Render Spotlight Mask (Figure 1 / Reference 2 exact contrast veil outside 12-min service zone)
  useEffect(() => {
    const group = spotlightGroupRef.current
    if (!group) return
    group.clearLayers()
    if (!layers.spotlight) return

    L.polygon([WORLD_OUTER_RING, SERVICE_ISOCHRONE_12M], {
      pane: 'spotlightPane',
      color: 'transparent',
      weight: 0,
      fillColor: '#1E2328',
      fillOpacity: 0.35,
      interactive: false,
    }).addTo(group)

    L.polygon(SERVICE_ISOCHRONE_12M, {
      pane: 'spotlightPane',
      color: '#FFFFFF',
      weight: 4,
      opacity: 0.85,
      fill: false,
      interactive: false,
    }).addTo(group)

    L.polygon(SERVICE_ISOCHRONE_12M, {
      pane: 'spotlightPane',
      color: '#1C1D1F',
      weight: 1.4,
      dashArray: '6 4',
      opacity: 0.65,
      fill: false,
      interactive: false,
    }).addTo(group)

    L.polygon(WALK_ISOCHRONE_5M, {
      pane: 'spotlightPane',
      color: '#65A30D',
      weight: 1.5,
      dashArray: '4 4',
      fillColor: '#C4F042',
      fillOpacity: 0.04,
      interactive: false,
    }).addTo(group)
  }, [layers.spotlight])

  // 2. Render Hollow Stroked Uber H3 Hexagons
  useEffect(() => {
    const group = hexGroupRef.current
    const starGroup = starGroupRef.current
    if (!group || !starGroup) return
    group.clearLayers()
    starGroup.clearLayers()
    if (!layers.h3Grid) return

    const selectedHexId = selection?.type === 'hex' ? selection.id : null
    const campaignSet = highlightedCampaignHexIds ? new Set(highlightedCampaignHexIds) : null
    const overlapSet = secondStore ? new Set(secondStore.overlappingHexIds) : null

    hexCells.forEach((cell) => {
      const metricValue =
        hexMetric === 'potential'
          ? cell.potentialScore
          : hexMetric === 'residential'
            ? cell.residentialPop
            : hexMetric === 'employment'
              ? cell.employmentPop
              : cell.historicalOrders

      const baseStyle = getHexVisualStyle(metricValue, hexMetric)
      const isSelected = cell.h3Index === selectedHexId

      const matchesBuilding = buildingFilter === 'all' || cell.dominantBuilding === buildingFilter
      const matchesEmp = !highEmpOnly || cell.employmentPop > 500
      const matchesCampaign = !campaignSet || campaignSet.has(cell.h3Index)
      const isFilteredIn = matchesBuilding && matchesEmp && matchesCampaign
      const isOverlapping = overlapSet?.has(cell.h3Index) ?? false

      const strokeColor = isSelected
        ? '#1C1D1F'
        : isOverlapping
          ? '#D93B16'
          : baseStyle.stroke

      const strokeWeight = isSelected
        ? 3.8
        : !isFilteredIn
          ? 0.9
          : isOverlapping
            ? 3.2
            : baseStyle.weight

      const poly = L.polygon(cell.insetBoundary, {
        pane: 'hexPane',
        color: strokeColor,
        weight: strokeWeight,
        opacity: isSelected ? 1 : !isFilteredIn ? 0.16 : cell.inServiceArea ? 0.92 : 0.48,
        fillColor: isSelected ? '#1C1D1F' : isOverlapping ? '#E85D2A' : baseStyle.fill,
        fillOpacity: isSelected ? 0.14 : !isFilteredIn ? 0.01 : isOverlapping ? 0.24 : baseStyle.fillOpacity,
        lineJoin: 'round',
        className: isOverlapping ? 'cannibal-hex-path' : '',
      })

      const metricDisplay =
        hexMetric === 'potential'
          ? `綜合潛力 ${cell.potentialScore} 分`
          : hexMetric === 'residential'
            ? `居住人口 ${cell.residentialPop.toLocaleString()} 人`
            : hexMetric === 'employment'
              ? `午間就業 ${cell.employmentPop.toLocaleString()} 人`
              : `歷史月單 ${cell.historicalOrders} 單`

      poly.bindTooltip(
        `<div style="line-height:1.35">
          <div style="font-weight:700">${cell.blockName}</div>
          <div style="font-size:11px;color:#C4F042;margin-top:1px">${metricDisplay}・${BUILDING_LABELS[cell.dominantBuilding].short}</div>
        </div>`,
        { sticky: true, direction: 'top', offset: [0, -6], className: 'kitchen-tooltip' },
      )

      poly.on('click', (e) => {
        if (expansionSimRef.current) return
        L.DomEvent.stopPropagation(e)
        onSelectHex(cell.h3Index)
      })

      poly.addTo(group)

      if (layers.lsmStars && cell.lsmStarBadge && isFilteredIn) {
        const starIcon = L.divIcon({
          className: 'lsm-star-badge',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
          html: `
            <div title="LSM 核銷冠軍：ROI ${cell.lsmRoiPct}%" style="
              width:20px;height:20px;border-radius:9999px;
              background:#1C1D1F;color:#C4F042;border:1.5px solid #FFFFFF;
              display:flex;align-items:center;justify-content:center;
              font-size:11px;font-weight:800;box-shadow:0 3px 8px rgba(0,0,0,0.25);
            ">★</div>
          `,
        })
        const marker = L.marker(cell.center, { icon: starIcon, interactive: true })
        marker.on('click', (e) => {
          if (expansionSimRef.current) return
          L.DomEvent.stopPropagation(e)
          onSelectHex(cell.h3Index)
        })
        marker.addTo(starGroup)
      }
    })
  }, [
    hexCells,
    hexMetric,
    buildingFilter,
    highEmpOnly,
    highlightedCampaignHexIds,
    layers.h3Grid,
    layers.lsmStars,
    selection,
    secondStore,
    onSelectHex,
  ])

  // 3. Render Virtual 2nd Store Isochrone & Cannibalization Hatched Overlap
  useEffect(() => {
    const group = simGroupRef.current
    if (!group) return
    group.clearLayers()
    if (!secondStore) return

    const store2Poly = buildServiceIsochrone(secondStore.coords, 1.45, false)

    L.polygon(store2Poly, {
      pane: 'simPane',
      color: secondStore.isHighRisk ? '#E85D2A' : '#1C1D1F',
      weight: 2.2,
      dashArray: '7 5',
      fillColor: secondStore.isHighRisk ? '#E85D2A' : '#C4F042',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(group)

    const overlapSet = new Set(secondStore.overlappingHexIds)
    hexCells
      .filter((c) => overlapSet.has(c.h3Index))
      .forEach((cell) => {
        L.polygon(cell.insetBoundary, {
          pane: 'simPane',
          color: '#E85D2A',
          weight: 2.2,
          fillColor: 'url(#cannibal-hatch)',
          fillOpacity: 0.9,
          interactive: false,
        }).addTo(group)
      })

    const store2Icon = L.divIcon({
      className: 'store-2-pin',
      iconSize: [152, 42],
      iconAnchor: [20, 20],
      html: `
        <div style="display:flex;align-items:center;gap:7px;">
          <div style="
            width:36px;height:36px;border-radius:9999px;
            background:${secondStore.isHighRisk ? '#E85D2A' : '#C4F042'};
            border:2.5px solid #1C1D1F;
            color:${secondStore.isHighRisk ? '#FFFFFF' : '#1C1D1F'};
            display:flex;align-items:center;justify-content:center;
            font-weight:800;font-size:12px;
            box-shadow:0 8px 20px rgba(0,0,0,0.24);
          ">2店</div>
          <div style="
            background:#FFFFFF;color:#1C1D1F;padding:4px 9px;border-radius:10px;
            font-size:11px;font-weight:700;white-space:nowrap;
            border:1.5px solid #1C1D1F;box-shadow:0 6px 14px rgba(0,0,0,0.16);
          ">
            ${secondStore.name}
            <span style="display:block;font-size:10px;color:${secondStore.isHighRisk ? '#E85D2A' : '#15803D'};">
              分食率 ${secondStore.cannibalizationPct}%
            </span>
          </div>
        </div>
      `,
    })
    L.marker(secondStore.coords, { icon: store2Icon, zIndexOffset: 950 }).addTo(group)
  }, [secondStore, hexCells])

  // 4. Render Delivery Routes
  useEffect(() => {
    const group = routeGroupRef.current
    if (!group) return
    group.clearLayers()
    if (!layers.deliveryRoutes) return

    const activeOrderId = selection?.type === 'order' ? selection.id : orders[0]?.id

    orders
      .filter((o) => o.status !== 'delivered' || o.id === activeOrderId)
      .forEach((order) => {
        const isSelected = order.id === activeOrderId
        if (!isSelected) {
          const miniDot = L.circleMarker(order.coords, {
            pane: 'routePane',
            radius: 5,
            color: '#1C1D1F',
            weight: 1.5,
            fillColor: order.isGroupOrder ? '#E6D6FA' : '#C4F042',
            fillOpacity: 0.95,
          })
          miniDot.bindTooltip(`${order.destinationName} (${order.statusLabel})`, {
            direction: 'top',
            className: 'kitchen-tooltip',
          })
          miniDot.on('click', (e) => {
            L.DomEvent.stopPropagation(e)
            onSelectOrder(order.id)
          })
          miniDot.addTo(group)
          return
        }

        const pts = order.routePoints
        const splitIdx = Math.max(1, Math.floor((pts.length - 1) * (order.progressPct / 100)))
        const completedLine = [...pts.slice(0, splitIdx), order.currentRiderPos]
        const remainingLine = [order.currentRiderPos, ...pts.slice(splitIdx)]

        L.polyline(completedLine, {
          pane: 'routePane',
          color: '#1C1D1F',
          weight: 3,
          opacity: 0.92,
          lineCap: 'round',
        }).addTo(group)

        L.polyline(remainingLine, {
          pane: 'routePane',
          color: '#1C1D1F',
          weight: 2.6,
          dashArray: '3 7',
          opacity: 0.85,
          lineCap: 'round',
        }).addTo(group)

        const riderIcon = L.divIcon({
          className: 'rider-live-dot',
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          html: `
            <div style="
              width:22px;height:22px;border-radius:9999px;
              background:rgba(28,29,31,0.18);
              display:flex;align-items:center;justify-content:center;
            ">
              <div style="width:10px;height:10px;border-radius:9999px;background:#1C1D1F;border:2px solid #FFFFFF;"></div>
            </div>
          `,
        })
        L.marker(order.currentRiderPos, { icon: riderIcon, zIndexOffset: 800 })
          .bindTooltip(`外送員 ${order.courierName}・${order.currentLocationName}`, {
            direction: 'top',
            className: 'kitchen-tooltip',
          })
          .addTo(group)

        const destIcon = L.divIcon({
          className: 'order-dest-pin',
          iconSize: [140, 32],
          iconAnchor: [12, 16],
          html: `
            <div style="display:flex;align-items:center;gap:6px;">
              <div style="
                width:22px;height:22px;border-radius:9999px;
                background:#1C1D1F;color:#FFFFFF;border:2px solid #FFFFFF;
                display:flex;align-items:center;justify-content:center;
                box-shadow:0 4px 12px rgba(0,0,0,0.28);
              ">
                <div style="width:6px;height:6px;border-radius:9999px;background:${order.isGroupOrder ? '#E6D6FA' : '#C4F042'};"></div>
              </div>
              <span style="
                background:#FFFFFF;color:#1C1D1F;padding:3px 8px;border-radius:8px;
                font-size:11px;font-weight:700;white-space:nowrap;
                box-shadow:0 4px 12px rgba(0,0,0,0.12);border:1px solid rgba(28,29,31,0.1);
              ">${order.destinationName}</span>
            </div>
          `,
        })
        L.marker(order.coords, { icon: destIcon, zIndexOffset: 820 }).addTo(group)
      })
  }, [orders, selection, layers.deliveryRoutes, onSelectOrder])

  // 5. Render Competitors & Landmarks
  useEffect(() => {
    const group = poiGroupRef.current
    if (!group) return
    group.clearLayers()

    const selectedPoiId = selection?.type === 'poi' ? selection.id : null

    pois.forEach((poi) => {
      if (poi.isCompetitor && !layers.competitors) return
      if (!poi.isCompetitor && !layers.landmarks) return

      const isSelected = poi.id === selectedPoiId
      const icon = L.divIcon({
        className: 'poi-badge-icon',
        iconSize: isSelected ? [30, 30] : [24, 24],
        iconAnchor: isSelected ? [15, 15] : [12, 12],
        html: getPoiMarkerHtml(poi, isSelected),
      })

      const marker = L.marker(poi.coords, { icon, zIndexOffset: isSelected ? 880 : 600 })
      marker.bindTooltip(
        `<div style="line-height:1.3">
          <div style="font-weight:700">${poi.name}</div>
          <div style="font-size:11px;color:#D1D5DB">${poi.categoryLabel}・距本店 ${poi.distanceKm} km</div>
        </div>`,
        { direction: 'top', offset: [0, -10], className: 'kitchen-tooltip' },
      )
      marker.on('click', (e) => {
        if (expansionSimRef.current) return
        L.DomEvent.stopPropagation(e)
        onSelectPoi(poi.id)
      })
      marker.addTo(group)
    })
  }, [pois, layers.competitors, layers.landmarks, selection, onSelectPoi])

  // 6. Render Address 1-Sec Judge Pin
  useEffect(() => {
    const group = addressGroupRef.current
    if (!group) return
    group.clearLayers()
    if (!addressResult) return

    const badgeBg =
      addressResult.tier === 'gold'
        ? '#C4F042'
        : addressResult.tier === 'surcharge'
          ? '#F59E0B'
          : '#9CA3AF'
    const badgeText =
      addressResult.tier === 'gold'
        ? '黃金免運區'
        : addressResult.tier === 'surcharge'
          ? `加價區 +$${addressResult.deliveryFee}`
          : '超區警示'

    const pin = L.divIcon({
      className: 'addr-judge-pin',
      iconSize: [168, 44],
      iconAnchor: [16, 22],
      html: `
        <div style="display:flex;align-items:center;gap:6px;">
          <div style="
            width:28px;height:28px;border-radius:9999px;
            background:${badgeBg};border:2.5px solid #1C1D1F;
            display:flex;align-items:center;justify-content:center;
            font-weight:800;font-size:12px;color:#1C1D1F;
            box-shadow:0 6px 16px rgba(0,0,0,0.22);
          ">📍</div>
          <div style="
            background:#1C1D1F;color:#FFFFFF;padding:4px 9px;border-radius:10px;
            font-size:11px;font-weight:700;white-space:nowrap;
            box-shadow:0 6px 16px rgba(0,0,0,0.22);
          ">
            <span style="color:${badgeBg}">${badgeText}</span>
            <span style="display:block;font-size:10px;font-weight:400;color:#E5E7EB">${addressResult.distanceKm} km・約 ${addressResult.etaMinutes} 分</span>
          </div>
        </div>
      `,
    })

    L.marker(addressResult.coords, { icon: pin, zIndexOffset: 940 }).addTo(group)

    L.polyline([STORE_INFO.coords, addressResult.coords], {
      pane: 'routePane',
      color: addressResult.tier === 'out-of-zone' ? '#6B7280' : '#1C1D1F',
      weight: 2,
      dashArray: '5 5',
      opacity: 0.75,
    }).addTo(group)
  }, [addressResult])

  const handleRecenter = () => {
    mapRef.current?.flyTo([STORE_INFO.coords[0] + 0.0008, STORE_INFO.coords[1] - 0.0038], 15, {
      duration: 0.7,
    })
  }

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!quickQuery.trim()) return
    onQuickAddressSearch(quickQuery.trim())
    setSearchOpen(false)
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Full-Viewport Leaflet Map Canvas */}
      <div ref={mapContainerRef} id="zhongli-map-canvas" className="h-full w-full" />

      {/* Virtual 2nd Store Placement Banner */}
      {expansionSimMode && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-[500] -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full bg-[#1C1D1F] px-4 py-2 text-[12px] font-semibold text-white shadow-xl">
            <Sparkles className="h-3.5 w-3.5 text-[#C4F042]" />
            模擬展店模式已啟動：請點擊地圖中壢前站、中原、內壢或龍岡任一位置放置虛擬二店
          </div>
        </div>
      )}

      {/* Top-Right Floating Circular Tool Controls (Figure 1 / Reference 1 exact placement) */}
      <div className="pointer-events-auto absolute top-4 right-4 z-[520] flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-2">
          {searchOpen && (
            <form
              onSubmit={handleQuickSearchSubmit}
              className="floating-btn flex items-center gap-2 rounded-full px-3.5 py-1.5"
            >
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="輸入中壢地址快速判讀（例：健行路229號）"
                className="w-60 bg-transparent text-[12px] text-[#1C1D1F] placeholder-[#9AA0A6] focus:outline-none"
                autoFocus
              />
              <button
                type="submit"
                className="rounded-full bg-[#1C1D1F] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
              >
                判讀
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-[#9AA0A6] hover:text-[#1C1D1F] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          )}

          <button
            type="button"
            id="map-tool-search"
            onClick={() => setSearchOpen((v) => !v)}
            title="地址快速判讀搜尋"
            className={`floating-btn flex h-10 w-10 items-center justify-center rounded-full transition-colors cursor-pointer ${
              searchOpen ? 'bg-[#1C1D1F]! text-white' : 'text-[#1C1D1F] hover:bg-[#F7F8F7]'
            }`}
          >
            <Search className="h-[17px] w-[17px]" strokeWidth={2} />
          </button>

          <button
            type="button"
            id="map-tool-recenter"
            onClick={handleRecenter}
            title="一鍵定位回廣州路141號"
            className="floating-btn flex h-10 w-10 items-center justify-center rounded-full text-[#1C1D1F] transition-colors hover:bg-[#F7F8F7] cursor-pointer"
          >
            <Crosshair className="h-[17px] w-[17px]" strokeWidth={2} />
          </button>

          <div className="relative">
            <button
              type="button"
              id="map-tool-layers"
              onClick={() => setLayerMenuOpen((v) => !v)}
              title="地圖圖層開關"
              className={`floating-btn flex h-10 w-10 items-center justify-center rounded-full transition-colors cursor-pointer ${
                layerMenuOpen ? 'bg-[#1C1D1F]! text-white' : 'text-[#1C1D1F] hover:bg-[#F7F8F7]'
              }`}
            >
              <Layers className="h-[17px] w-[17px]" strokeWidth={2} />
            </button>

            {layerMenuOpen && (
              <div className="floating-panel absolute top-12 right-0 w-52 rounded-[16px] p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-bold tracking-wide text-[#686D76]">
                  <span>空間圖層顯示控制</span>
                  <button
                    type="button"
                    onClick={() => setLayerMenuOpen(false)}
                    className="text-[#9AA0A6] hover:text-[#1C1D1F] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-1.5 text-[12px]">
                  {(
                    [
                      ['spotlight', '12分鐘服務聚光燈遮罩'],
                      ['h3Grid', 'H3 六角蜂巢熱區網格'],
                      ['competitors', '周邊同業競品點位'],
                      ['landmarks', '校園／交通聚客地標'],
                      ['deliveryRoutes', '即時外送軌跡路線'],
                      ['lsmStars', 'LSM 冠軍 ROI 星號'],
                    ] as [keyof MapLayerState, string][]
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[#F7F8F7] cursor-pointer"
                    >
                      <span className="font-medium text-[#1C1D1F]">{label}</span>
                      <input
                        type="checkbox"
                        checked={layers[key]}
                        onChange={() => onToggleLayer(key)}
                        className="h-3.5 w-3.5 accent-[#1C1D1F] cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            id="map-tool-legend"
            onClick={() => setLegendOpen((v) => !v)}
            title={legendOpen ? '收合商圈圖例面板' : '展開商圈圖例面板'}
            className={`floating-btn flex h-10 w-10 items-center justify-center rounded-full transition-colors cursor-pointer ${
              legendOpen ? 'bg-[#1C1D1F]! text-white' : 'text-[#1C1D1F] hover:bg-[#F7F8F7]'
            }`}
          >
            <MapIcon className="h-[17px] w-[17px]" strokeWidth={2} />
          </button>
        </div>

        {/* Collapsible Trade Area & H3 Legend Card */}
        {legendOpen && (
          <div
            id="trade-area-legend"
            className="floating-panel w-[256px] rounded-[18px] p-3.5 text-[#1C1D1F] transition-all"
          >
            <button
              type="button"
              onClick={() => setLegendOpen(false)}
              className="flex w-full items-center justify-between pb-2 border-b border-[#EFEFEF] cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#E85D2A]" />
                <span className="text-[12px] font-bold tracking-tight">圖例：中壢商圈與大樓屬性</span>
              </div>
              <ChevronUp className="h-3.5 w-3.5 text-[#9AA0A6]" />
            </button>

            <div className="mt-2.5 space-y-1.5 pb-2.5 border-b border-[#EFEFEF]">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#686D76]">服務圈估計人口</span>
                <span className="font-mono font-bold text-[#1C1D1F]">
                  {legendStats.totalPop.toLocaleString()} 人
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#686D76]">範圍內同業競品總數</span>
                <span className="rounded-md bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#DC2626]">
                  {legendStats.competitorTotal} 家
                </span>
              </div>

              <div className="mt-1.5 grid grid-cols-2 gap-1.5 pt-0.5 text-[10.5px]">
                <div className="flex items-center gap-1.5 rounded-lg bg-[#F7F8F7] px-2 py-1">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#E85D2A] text-[9px] font-bold text-white">便</span>
                  <span className="text-[#4B5563]">中式便當 ({legendStats.bento})</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-[#F7F8F7] px-2 py-1">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#B45309] text-[9px] font-bold text-white">麵</span>
                  <span className="text-[#4B5563]">牛肉麵 ({legendStats.beefNoodle})</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-[#F7F8F7] px-2 py-1">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#EA580C] text-[9px] font-bold text-white">助</span>
                  <span className="text-[#4B5563]">自助餐 ({legendStats.buffet})</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-[#F7F8F7] px-2 py-1">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#DC2626] text-[9px] font-bold text-white">速</span>
                  <span className="text-[#4B5563]">連鎖速食 ({legendStats.fastfood})</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1 text-[10.5px] text-[#686D76]">
                <span className="inline-flex items-center gap-1">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#1C1D1F] text-[9px] font-bold text-[#C4F042]">校</span>
                  學校
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#1C1D1F] text-[9px] font-bold text-white">站</span>
                  車站
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0F766E] text-[9px] font-bold text-white">商</span>
                  超商 ({legendStats.landmarks})
                </span>
              </div>
            </div>

            <div className="mt-2.5 pb-2.5 border-b border-[#EFEFEF]">
              <div className="mb-1.5 text-[10.5px] font-bold text-[#686D76]">大樓屬性細分</div>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(BUILDING_LABELS) as BuildingType[]).map((key) => {
                  const item = BUILDING_LABELS[key]
                  return (
                    <span
                      key={key}
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: item.bg, color: item.color }}
                    >
                      {item.label}
                    </span>
                  )
                })}
              </div>
            </div>

            <div className="mt-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-bold text-[#686D76]">
                <span>網格人口分級（H3 Res 9）</span>
                <span className="font-normal text-[#9AA0A6]">中空描邊</span>
              </div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                {HEX_LEGEND_TIERS.map((tier) => (
                  <div key={tier.label} className="flex items-center gap-1.5 text-[10.5px] text-[#374151]">
                    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none">
                      <polygon
                        points="10,2 17,6 17,14 10,18 3,14 3,6"
                        stroke={tier.stroke}
                        strokeWidth={tier.weight}
                        fill={tier.stroke}
                        fillOpacity="0.1"
                      />
                    </svg>
                    <span className="font-mono text-[10px]">{tier.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {!legendOpen && (
          <button
            type="button"
            onClick={() => setLegendOpen(true)}
            className="floating-btn flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#1C1D1F] hover:bg-[#F7F8F7] cursor-pointer"
          >
            <span>展開商圈圖例</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}
