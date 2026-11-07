"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Download, Globe2, Layers, MapPin, RadioTower, Upload } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { stationFreqParts } from "@/lib/frequencies";
import { formatDateTime, RESULT_LABEL, TYPE_LABEL } from "@/lib/evaluation";
import { ResultLegend, SignalLegend } from "@/components/app/signal-legend";
import { downloadBlob } from "@/lib/utils";
import type { TestResult } from "@/lib/types";

// ---------------------------------------------------------------------------
// Mapa de Cobertura — espelha a cartografia em tempo real das ferramentas
// profissionais de drive test (TEMS, Nemo, Anritsu Coverage Mapping):
// pontos GPS coloridos pelo resultado, filtros, legenda de níveis de sinal
// em linguagem simples, importação do KML da operação (polígonos, rotas e
// pontos do site do cliente) e exportação KML (Google Earth).
// ---------------------------------------------------------------------------

const COLORS: Record<TestResult, string> = {
  APROVADO: "#16a34a",
  ATENCAO: "#d97706",
  CRITICO: "#dc2626",
};

const KML_COLORS: Record<TestResult, string> = {
  // KML usa aabbggrr
  APROVADO: "FF4AA316",
  ATENCAO: "FF0677D9",
  CRITICO: "FF2626DC",
};

const KML_PALETTE = ["#083890", "#0f766e", "#ea580c", "#6d28d9", "#be185d"];

// Base cartográfica: OpenStreetMap, SEMPRE com as cores originais da
// cartografia — o tema do app (claro/black) não altera o mapa, conforme
// pedido do cliente. Provedores escuros (CARTO) ficam de fora por exigirem
// chave de API desde 2025.

type LatLng = [number, number]; // [lat, lng]

type KmlFeature =
  | { kind: "polygon"; rings: LatLng[][]; color: string; fillColor: string; name: string; desc: string }
  | { kind: "line"; points: LatLng[]; color: string; width: number; name: string; desc: string }
  | { kind: "point"; pos: LatLng; color: string; name: string; desc: string };

type KmlData = {
  fileName: string;
  features: KmlFeature[];
  counts: { polygons: number; lines: number; points: number };
};

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// --- Parser de KML (KML 2.2) ------------------------------------------------

/** Converte cor KML (aabbggrr ou rrggbb) para CSS (#rrggbb) + opacidade.
 *  Suporta também o formato 6 dígitos rrggbb (sem canal alfa) — comum em
 *  arquivos exportados por softwares que não seguem rigorosamente a especificação.
 */
function parseKmlColor(raw?: string | null): { color: string; opacity: number } | null {
  if (!raw) return null;
  let hex = raw.trim().replace(/^#/, "");
  // Formato 6 dígitos: assume opaco (1.0)
  if (hex.length === 6) {
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
    return { color: `#${hex}`, opacity: 1 };
  }
  // Formato 8 dígitos (aabbggrr)
  if (hex.length !== 8) return null;
  const a = parseInt(hex.slice(0, 2), 16) / 255;
  const b = hex.slice(2, 4);
  const g = hex.slice(4, 6);
  const r = hex.slice(6, 8);
  if (!Number.isFinite(a)) return null;
  return { color: `#${r}${g}${b}`, opacity: a };
}

/** "lng,lat,alt" (padrão KML do Google Earth) ou "lat,lng" → [[lat,lng], ...].
 *
 *  Ordem: o padrão KML é lng,lat e é o que o Google Earth, o QGIS e a
 *  operação usam. Só é seguro INVERTER quando o segundo valor está fora da
 *  faixa de latitude (|v| > 90) — aí ele só pode ser longitude.
 *
 *  Antes, a heurística tratava "primeiro valor entre -90 e 90" como latitude.
 *  No Brasil (lat ≈ -6, lng ≈ -50) os dois valores cabem nessa faixa, então
 *  TODO KML real do projeto era importado com lat/lng trocados — os pontos
 *  caíam no Atlântico e o mapa centralizava no oceano.
 */
function parseCoords(text: string): LatLng[] {
  return text
    .trim()
    .split(/\s+/)
    .map((triple) => {
      const parts = triple.split(",").map(Number);
      if (parts.length < 2) return null;
      const [a, b] = parts;
      // Só troca a ordem no caso inequívoco: b fora da faixa de latitude.
      const swapped = Math.abs(b) > 90 && Math.abs(a) <= 90;
      const lat = swapped ? a : b;
      const lng = swapped ? b : a;
      if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
      return [lat, lng] as LatLng;
    })
    .filter((p): p is LatLng => p !== null && Number.isFinite(p[0]) && Number.isFinite(p[1]));
}

function textOf(el: Element | null | undefined, tag: string): string {
  const found = el?.getElementsByTagName(tag);
  return found && found.length ? (found[0].textContent ?? "").trim() : "";
}

function parseKml(xmlText: string): KmlFeature[] {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) {
    throw new Error("XML inválido");
  }

  // Estilos declarados no documento (Style id="...") — cores de linha/área
  const styles = new Map<string, { line: string; fill: string; width: number }>();
  Array.from(doc.getElementsByTagName("Style")).forEach((st) => {
    const id = st.getAttribute("id");
    if (!id) return;
    const lineC = parseKmlColor(textOf(st.querySelector("LineStyle"), "color"));
    const fillC = parseKmlColor(textOf(st.querySelector("PolyStyle"), "color"));
    const widthEl = st.querySelector("LineStyle width");
    styles.set(id, {
      line: lineC?.color ?? "#083890",
      fill: fillC?.color ?? lineC?.color ?? "#083890",
      width: widthEl ? Number(widthEl.textContent) || 3 : 3,
    });
  });

  const features: KmlFeature[] = [];
  const placemarks = Array.from(doc.getElementsByTagName("Placemark"));
  let paletteIdx = 0;

  placemarks.forEach((pm) => {
    const name = textOf(pm, "name") || "Placemark";
    const desc = (textOf(pm, "description") || "").slice(0, 300);
    let styleUrl = textOf(pm, "styleUrl").replace(/^#/, "");
    // StyleMap: usa o par "normal"
    const styleMap = Array.from(pm.ownerDocument.getElementsByTagName("StyleMap")).find(
      (sm) => sm.getAttribute("id") === styleUrl
    );
    if (styleMap) {
      Array.from(styleMap.getElementsByTagName("Pair")).forEach((pair) => {
        if (textOf(pair, "key") === "normal") styleUrl = textOf(pair, "styleUrl").replace(/^#/, "");
      });
    }
    const st = styles.get(styleUrl);
    const fallback = KML_PALETTE[paletteIdx++ % KML_PALETTE.length];

    // Polígonos (com furos internos)
    Array.from(pm.getElementsByTagName("Polygon")).forEach((poly) => {
      const outer = poly.querySelector("outerBoundaryIs LinearRing coordinates");
      if (!outer?.textContent) return;
      const rings: LatLng[][] = [parseCoords(outer.textContent)];
      Array.from(poly.getElementsByTagName("innerBoundaryIs")).forEach((inner) => {
        const c = inner.querySelector("LinearRing coordinates");
        if (c?.textContent) rings.push(parseCoords(c.textContent));
      });
      features.push({
        kind: "polygon",
        rings,
        color: st?.line ?? fallback,
        fillColor: st?.fill ?? fallback,
        name,
        desc,
      });
    });

    // Rotas / linhas
    Array.from(pm.getElementsByTagName("LineString")).forEach((ls) => {
      const c = ls.querySelector("coordinates");
      if (!c?.textContent) return;
      features.push({
        kind: "line",
        points: parseCoords(c.textContent),
        color: st?.line ?? fallback,
        width: st?.width ?? 3,
        name,
        desc,
      });
    });

    // Pontos (ex.: localização de estações-base)
    Array.from(pm.getElementsByTagName("Point")).forEach((pt) => {
      const c = pt.querySelector("coordinates");
      if (!c?.textContent) return;
      const pos = parseCoords(c.textContent)[0];
      if (!pos) return;
      const iconC = parseKmlColor(textOf(pt.closest("Placemark")?.querySelector("IconStyle") ?? null, "color"));
      features.push({
        kind: "point",
        pos,
        color: iconC?.color ?? st?.line ?? fallback,
        name,
        desc,
      });
    });
  });

  return features;
}

// --- Componente --------------------------------------------------------------

export function CoverageMap() {
  const tests = useAppStore((s) => s.tests);
  const stations = useAppStore((s) => s.stations);
  const areas = useAppStore((s) => s.areas);
  const thresholds = useAppStore((s) => s.thresholds);

  const [fArea, setFArea] = useState("all");
  const [fResult, setFResult] = useState("all");
  const [fType, setFType] = useState("all");

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const kmlLayerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const erbLayerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const boundsRef = useRef<import("leaflet").LatLngBounds | null>(null);
  const kmlBoundsRef = useRef<import("leaflet").LatLngBounds | null>(null);
  const erbBoundsRef = useRef<import("leaflet").LatLngBounds | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [ready, setReady] = useState(false);

  const [kml, setKml] = useState<KmlData | null>(null);
  const [kmlVisible, setKmlVisible] = useState(true);
  const [erbVisible, setErbVisible] = useState(true);

  const areaName = (id: string) => areas.find((a) => a.id === id)?.name ?? "—";
  const stationName = (id: string) => stations.find((s) => s.id === id)?.name ?? "—";

  /** Estações com coordenadas cadastradas — plotadas como torres no mapa. */
  const erbCoords = stations.filter(
    (s) => typeof s.lat === "number" && typeof s.lng === "number"
  );

  // Filtros memoizados: sem isso, qualquer re-render (ex.: alternar a camada de
  // ERBs) refazia os marcadores e reenquadra o mapa, perdendo a posição do usuário.
  const filtered = useMemo(
    () =>
      tests
        .filter((t) => !t.simulated)
        .filter((t) => (fArea === "all" ? true : t.areaId === fArea))
        .filter((t) => (fResult === "all" ? true : t.result === fResult))
        .filter((t) => (fType === "all" ? true : t.type === fType)),
    [tests, fArea, fResult, fType]
  );
  const gpsTests = filtered.filter((t) => t.gps);

  const counts = {
    APROVADO: gpsTests.filter((t) => t.result === "APROVADO").length,
    ATENCAO: gpsTests.filter((t) => t.result === "ATENCAO").length,
    CRITICO: gpsTests.filter((t) => t.result === "CRITICO").length,
  };

  // Inicializa o mapa (client-side apenas)
  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    import("leaflet").then((mod) => {
      const L = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof import("leaflet");
      if (cancelled || !containerRef.current || mapRef.current) return;
      leafletRef.current = L;
      const map = L.map(containerRef.current, { zoomControl: true }).setView([-15.8, -47.9], 4);
      // Pane próprio para o KML ficar ABAIXO dos pontos de teste
      map.createPane("kml");
      map.getPane("kml")!.style.zIndex = "390";
      // Pane das ERBs: acima do KML, abaixo dos pontos de teste
      map.createPane("erb");
      map.getPane("erb")!.style.zIndex = "395";
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      kmlLayerRef.current = L.layerGroup().addTo(map);
      erbLayerRef.current = L.layerGroup().addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      ro = new ResizeObserver(() => map.invalidateSize());
      ro.observe(containerRef.current);
      setReady(true);
    });
    return () => {
      cancelled = true;
      ro?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
      kmlLayerRef.current = null;
      erbLayerRef.current = null;
      setReady(false);
    };
  }, []);

  // Redesenha os pontos quando os filtros/dados mudam
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!L || !map || !layer) return;
    layer.clearLayers();
    boundsRef.current = null;
    const markers: import("leaflet").CircleMarker[] = [];
    gpsTests.forEach((t) => {
      const g = t.gps!;
      const m = L.circleMarker([g.lat, g.lng], {
        radius: 7,
        weight: 2,
        color: "#ffffff",
        fillColor: COLORS[t.result],
        fillOpacity: 0.85,
      });
      const dlParts: string[] = [];
      if (typeof t.dl?.rssiDbm === "number") dlParts.push(`RSSI: <b>${t.dl.rssiDbm} dBm</b>`);
      if (typeof t.dl?.berPercent === "number") dlParts.push(`BER: ${t.dl.berPercent}%`);
      if (typeof t.dl?.mos === "number") dlParts.push(`MOS: ${t.dl.mos}`);
      const html =
        `<div style="min-width:190px;font-size:12px;line-height:1.5">` +
        `<strong style="color:${COLORS[t.result]}">${RESULT_LABEL[t.result]}</strong><br/>` +
        `<strong>${esc(areaName(t.areaId))}</strong><br/>` +
        `Estação: ${esc(stationName(t.stationId))}<br/>` +
        `Tipo: ${TYPE_LABEL[t.type]} · ISSI ${esc(t.radioIssi)}<br/>` +
        dlParts.join("<br/>") +
        (dlParts.length ? "<br/>" : "") +
        `${esc(t.operator)} · ${formatDateTime(t.createdAt)}` +
        (g.accuracy ? `<br/>GPS ±${g.accuracy} m` : "") +
        (t.notes ? `<br/><em>${esc(t.notes)}</em>` : "") +
        `</div>`;
      m.bindPopup(html);
      markers.push(m);
      m.addTo(layer);
    });
    if (markers.length) {
      const bounds = L.featureGroup(markers).getBounds();
      boundsRef.current = bounds;
      if (!kmlBoundsRef.current) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 17 });
    }
  }, [ready, filtered]);

  // Redesenha a camada KML quando importada ou alternada
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = kmlLayerRef.current;
    if (!L || !map || !layer) return;
    layer.clearLayers();
    kmlBoundsRef.current = null;
    if (!kml) return;
    const geoms: import("leaflet").Layer[] = [];
    kml.features.forEach((f) => {
      const opts = { pane: "kml" } as import("leaflet").InteractiveLayerOptions;
      if (f.kind === "polygon") {
        const g = L.polygon(f.rings as unknown as import("leaflet").LatLngExpression[], {
          ...opts,
          color: f.color,
          weight: 2,
          fillColor: f.fillColor,
          fillOpacity: 0.12,
        });
        // Tooltip também é innerHTML no Leaflet 1.9 — precisa escaping.
        g.bindTooltip(esc(f.name), { sticky: true });
        if (f.desc) g.bindPopup(`<strong>${esc(f.name)}</strong><br/><span style="font-size:12px">${esc(f.desc)}</span>`);
        geoms.push(g);
      } else if (f.kind === "line") {
        const g = L.polyline(f.points as unknown as import("leaflet").LatLngExpression[], {
          ...opts,
          color: f.color,
          weight: f.width,
          opacity: 0.9,
        });
        g.bindTooltip(esc(f.name), { sticky: true });
        if (f.desc) g.bindPopup(`<strong>${esc(f.name)}</strong><br/><span style="font-size:12px">${esc(f.desc)}</span>`);
        geoms.push(g);
      } else {
        const g = L.circleMarker(f.pos, {
          ...opts,
          radius: 6,
          weight: 2,
          color: "#ffffff",
          fillColor: f.color,
          fillOpacity: 0.95,
        });
        g.bindTooltip(esc(f.name));
        if (f.desc) g.bindPopup(`<strong>${esc(f.name)}</strong><br/><span style="font-size:12px">${esc(f.desc)}</span>`);
        geoms.push(g);
      }
    });
    geoms.forEach((g) => g.addTo(layer));
    if (geoms.length) {
      kmlBoundsRef.current = L.featureGroup(geoms).getBounds();
      map.fitBounds(kmlBoundsRef.current, { padding: [28, 28], maxZoom: 16 });
    }
  }, [ready, kml]);

  // Mostra/esconde a camada KML
  useEffect(() => {
    const map = mapRef.current;
    const layer = kmlLayerRef.current;
    if (!map || !layer || !ready) return;
    if (kmlVisible) {
      if (!map.hasLayer(layer)) layer.addTo(map);
    } else if (map.hasLayer(layer)) {
      map.removeLayer(layer);
    }
  }, [ready, kmlVisible]);

  // Redesenha as torres das ERBs quando as estações mudam
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = erbLayerRef.current;
    if (!L || !map || !layer) return;
    layer.clearLayers();
    erbBoundsRef.current = null;
    const erbs = stations.filter(
      (s) => typeof s.lat === "number" && typeof s.lng === "number"
    );
    if (!erbs.length) return;
    const markers: import("leaflet").Marker[] = [];
    erbs.forEach((s) => {
      const icon = L.divIcon({
        className: "",
        html:
          `<div style="width:22px;height:22px;border-radius:9999px;background:#000b44;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center">` +
          `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">` +
          `<path d="M12 10 8 21"/><path d="M12 10 16 21"/><path d="M12 10V6"/>` +
          `<circle cx="12" cy="5" r="1.4" fill="#ffffff" stroke="none"/>` +
          `</svg></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        popupAnchor: [0, -13],
      });
      const m = L.marker([s.lat as number, s.lng as number], { icon, pane: "erb" });
      m.bindTooltip(esc(s.name), { direction: "top", offset: [0, -10] });
      const freqParts = stationFreqParts(s);
      m.bindPopup(
        `<div style="min-width:190px;font-size:12px;line-height:1.5">` +
          `<strong>${esc(s.name)}</strong><br/>ERB — rede TETRA (DAMM)<br/>` +
          `Lat ${s.lat} · Lon ${s.lng}` +
          (freqParts.length ? `<br/><strong>${esc(freqParts.join(" · "))}</strong>` : "") +
          (s.location ? `<br/>${esc(s.location)}` : "") +
          `</div>`
      );
      markers.push(m);
      m.addTo(layer);
    });
    erbBoundsRef.current = L.featureGroup(markers).getBounds();
    // Sem testes nem KML, enquadra a rede de ERBs cadastrada
    if (!boundsRef.current && !kmlBoundsRef.current) {
      map.fitBounds(erbBoundsRef.current, { padding: [28, 28], maxZoom: 15 });
    }
  }, [ready, stations]);

  // Mostra/esconde a camada de ERBs
  useEffect(() => {
    const map = mapRef.current;
    const layer = erbLayerRef.current;
    if (!map || !layer || !ready) return;
    if (erbVisible) {
      if (!map.hasLayer(layer)) layer.addTo(map);
    } else if (map.hasLayer(layer)) {
      map.removeLayer(layer);
    }
  }, [ready, erbVisible]);

  const recenter = () => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    const sources = [
      boundsRef.current,
      kmlBoundsRef.current,
      erbBoundsRef.current,
    ].filter(Boolean) as import("leaflet").LatLngBounds[];
    if (!sources.length) {
      toast({ title: "Nada para mostrar ainda", description: "Nenhum teste com GPS nos filtros atuais e nenhuma ERB com coordenadas." });
      return;
    }
    const combined = L.latLngBounds(sources[0].getSouthWest(), sources[0].getNorthEast());
    sources.slice(1).forEach((b) => combined.extend(b));
    map.fitBounds(combined, { padding: [28, 28], maxZoom: 17 });
  };

  const onKmlFile = async (file: File) => {
    if (/\.kmz$/i.test(file.name)) {
      toast({
        title: "Arquivo KMZ não suportado",
        description: "O KMZ é um ZIP compactado. No Google Earth, salve o projeto como .kml e importe novamente.",
        variant: "destructive",
      });
      return;
    }
    try {
      const text = await file.text();
      const features = parseKml(text);
      const c = {
        polygons: features.filter((f) => f.kind === "polygon").length,
        lines: features.filter((f) => f.kind === "line").length,
        points: features.filter((f) => f.kind === "point").length,
      };
      if (!features.length) {
        toast({
          title: "Nenhuma geometria encontrada",
          description: "O arquivo não contém polígonos, rotas ou pontos visíveis no mapa.",
          variant: "destructive",
        });
        return;
      }
      setKmlVisible(true);
      setKml({ fileName: file.name, features, counts: c });
      toast({
        title: "KML importado",
        description: `${file.name}: ${c.polygons} área(s), ${c.lines} rota(s), ${c.points} ponto(s).`,
      });
    } catch {
      toast({
        title: "Não foi possível ler o KML",
        description: "Verifique se o arquivo é um KML válido (KML 2.2) e tente novamente.",
        variant: "destructive",
      });
    }
  };

  const exportKml = () => {
    const erbs = stations.filter(
      (s) => typeof s.lat === "number" && typeof s.lng === "number"
    );
    if (!gpsTests.length && !erbs.length) {
      toast({
        title: "Nada para exportar",
        description: "Nenhum teste com GPS nos filtros atuais e nenhuma ERB com coordenadas.",
      });
      return;
    }
    const testPlacemarks = gpsTests
      .map((t) => {
        const g = t.gps!;
        const desc = [
          `Resultado: ${RESULT_LABEL[t.result]}`,
          `Área: ${areaName(t.areaId)}`,
          `Estação: ${stationName(t.stationId)}`,
          `Tipo: ${TYPE_LABEL[t.type]}`,
          `ISSI: ${t.radioIssi}`,
          typeof t.dl?.rssiDbm === "number" ? `RSSI DL: ${t.dl.rssiDbm} dBm` : "",
          typeof t.dl?.berPercent === "number" ? `BER: ${t.dl.berPercent}%` : "",
          typeof t.dl?.mos === "number" ? `MOS: ${t.dl.mos}` : "",
          `Operador: ${t.operator}`,
          `Data: ${formatDateTime(t.createdAt)}`,
          t.notes ? `Obs.: ${t.notes}` : "",
        ]
          .filter(Boolean)
          .join("\n");
        return `  <Placemark>
    <name>${esc(RESULT_LABEL[t.result])}${typeof t.dl?.rssiDbm === "number" ? ` · ${t.dl.rssiDbm} dBm` : ""} — ${esc(areaName(t.areaId))}</name>
    <description><![CDATA[${desc}]]></description>
    <styleUrl>#st-${t.result}</styleUrl>
    <Point><coordinates>${g.lng},${g.lat},0</coordinates></Point>
  </Placemark>`;
      })
      .join("\n");
    const erbPlacemarks = erbs
      .map((s) => {
        const desc = [
          "ERB — rede TETRA (DAMM)",
          `Lat: ${s.lat} · Lon: ${s.lng}`,
          s.freqRx ? `RX (UL): ${s.freqRx}` : "",
          s.freqTx ? `TX (DL): ${s.freqTx}` : "",
          s.carrierMHz ? `Portadora: ${s.carrierMHz} MHz` : "",
          s.location ? `Local: ${s.location}` : "",
        ]
          .filter(Boolean)
          .join("\n");
        return `  <Placemark>
    <name>${esc(s.name)}</name>
    <description><![CDATA[${desc}]]></description>
    <styleUrl>#st-ERB</styleUrl>
    <Point><coordinates>${s.lng},${s.lat},0</coordinates></Point>
  </Placemark>`;
      })
      .join("\n");
    const testFolder = gpsTests.length
      ? `  <Folder>
    <name>Testes de cobertura (drive test)</name>
${testPlacemarks}
  </Folder>`
      : "";
    const erbFolder = erbs.length
      ? `  <Folder>
    <name>ERBs da operação</name>
${erbPlacemarks}
  </Folder>`
      : "";
    const kmlOut = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>Cobertura TETRA — ALDAK Tecnologia (drive test)</name>
  <Style id="st-APROVADO"><IconStyle><color>${KML_COLORS.APROVADO}</color><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/grn-blank.png</href></Icon></IconStyle></Style>
  <Style id="st-ATENCAO"><IconStyle><color>${KML_COLORS.ATENCAO}</color><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/ylw-blank.png</href></Icon></IconStyle></Style>
  <Style id="st-CRITICO"><IconStyle><color>${KML_COLORS.CRITICO}</color><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/red-blank.png</href></Icon></IconStyle></Style>
  <Style id="st-ERB"><IconStyle><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/blu-blank.png</href></Icon></IconStyle></Style>
${[erbFolder, testFolder].filter(Boolean).join("\n")}
</Document>
</kml>`;
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    downloadBlob(kmlOut, "application/vnd.google-earth.kml+xml", `aldak-cobertura-tetra-${stamp}.kml`);
    toast({
      title: "KML exportado",
      description: `${gpsTests.length} ponto(s) de teste e ${erbs.length} ERB(s) — abra no Google Earth para visualizar.`,
    });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base">Mapa de cobertura — drive test</CardTitle>
              <CardDescription>
                Pontos de teste georreferenciados, coloridos pelo resultado, junto às torres das
                ERBs cadastradas. Importe o KML da operação (áreas, rotas e pontos do site) para
                analisar os resultados no contexto real
              </CardDescription>
            </div>
            <Globe2 className="h-5 w-5 text-aldak-blue" aria-hidden="true" />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="map-area">Área</Label>
              <Select value={fArea} onValueChange={setFArea}>
                <SelectTrigger id="map-area" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as áreas</SelectItem>
                  {areas.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="map-result">Resultado</Label>
              <Select value={fResult} onValueChange={setFResult}>
                <SelectTrigger id="map-result" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="APROVADO">Aprovado</SelectItem>
                  <SelectItem value="ATENCAO">Atenção</SelectItem>
                  <SelectItem value="CRITICO">Crítico</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="map-type">Tipo</Label>
              <Select value={fType} onValueChange={setFType}>
                <SelectTrigger id="map-type" className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="DL">Downlink</SelectItem>
                  <SelectItem value="UL">Uplink</SelectItem>
                  <SelectItem value="DL_UL">DL + UL</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Importação de KML */}
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                id="kml-file"
                name="kml-file"
                aria-label="Arquivo KML com áreas, rotas e pontos do site"
                accept=".kml,application/vnd.google-earth.kml+xml,text/xml,application/xml"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onKmlFile(f);
                  e.target.value = "";
                }}
              />
              <Button
                variant={kml ? "outline" : "default"}
                className="h-10"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mr-2 h-4 w-4" />
                {kml ? "Trocar arquivo KML" : "Importar KML (áreas/rotas do site)"}
              </Button>
              {erbCoords.length > 0 && (
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium">
                  <Checkbox
                    checked={erbVisible}
                    onCheckedChange={(v) => setErbVisible(v === true)}
                    aria-label="Mostrar ERBs no mapa"
                  />
                  <RadioTower className="h-4 w-4 text-aldak-blue" aria-hidden="true" />
                  ERBs ({erbCoords.length})
                </label>
              )}
              {kml && (
                <>
                  <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium">
                    <Checkbox
                      checked={kmlVisible}
                      onCheckedChange={(v) => setKmlVisible(v === true)}
                      aria-label="Mostrar camada KML"
                    />
                    <Layers className="h-4 w-4 text-aldak-blue" aria-hidden="true" />
                    Mostrar camada
                  </label>
                  <Button variant="ghost" className="h-10" onClick={() => setKml(null)}>
                    Remover KML
                  </Button>
                </>
              )}
              <Button variant="outline" onClick={exportKml} className="h-10">
                <Download className="mr-2 h-4 w-4" />
                Exportar testes em KML
              </Button>
              <Button variant="ghost" onClick={recenter} className="h-10">
                <MapPin className="mr-2 h-4 w-4" />
                Ajustar zoom
              </Button>
            </div>
            {kml && (
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{kml.fileName}</span>
                <span>{kml.counts.polygons} área(s)</span>
                <span>{kml.counts.lines} rota(s)</span>
                <span>{kml.counts.points} ponto(s) do KML</span>
                <span>· carregado nesta sessão (não ocupa espaço do aparelho)</span>
              </p>
            )}
          </div>

          <div
            ref={containerRef}
            className="relative z-0 h-[340px] w-full overflow-hidden rounded-lg border sm:h-[460px]"
            role="application"
            aria-label="Mapa de cobertura da rede TETRA"
          />

          {/* Legendas — resultado e níveis de sinal */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <span className="font-medium text-muted-foreground">Resultado:</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full border-2 border-white" style={{ backgroundColor: COLORS.APROVADO }} />
                Aprovado ({counts.APROVADO})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full border-2 border-white" style={{ backgroundColor: COLORS.ATENCAO }} />
                Atenção ({counts.ATENCAO})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full border-2 border-white" style={{ backgroundColor: COLORS.CRITICO }} />
                Crítico ({counts.CRITICO})
              </span>
              {erbCoords.length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-full border-2 border-white"
                    style={{ backgroundColor: "#000b44" }}
                  />
                  ERB TETRA ({erbCoords.length})
                </span>
              )}
              <span className="ml-auto text-xs text-muted-foreground">
                {gpsTests.length} de {filtered.length} testes com GPS
              </span>
            </div>
            <ResultLegend />
            <SignalLegend variant="dots" />
          </div>

          <p className="text-xs text-muted-foreground">
            Testes sem posição GPS não aparecem no mapa — use “Capturar GPS” no formulário ou a
            Coleta Contínua. A base cartográfica (OpenStreetMap) precisa de internet; sem conexão
            os pontos e o KML continuam visíveis sobre fundo cinza. Limiar operacional configurado:
            RSSI ≥ {thresholds.rssiMin} dBm.
          </p>
        </CardContent>
      </Card>

      <SignalLegend variant="full" />

      {tests.length > 0 && gpsTests.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <MapPin className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium">Nenhum ponto com GPS nos filtros atuais</p>
            <p className="max-w-md text-xs text-muted-foreground">
              Capture a posição nos testes individuais (botão “Capturar GPS”) ou registre a rota
              inteira com a Coleta Contínua na aba Novo Teste.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
