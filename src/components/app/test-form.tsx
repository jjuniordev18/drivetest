"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label, LabelText } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Crosshair,
  PencilLine,
  RadioTower,
  Save,
  Smartphone,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import {
  evaluateBer,
  evaluateDl,
  evaluateLatency,
  evaluateMos,
  evaluateRssi,
  evaluateTest,
  evaluateUl,
  QUALITY_LABEL,
  TYPE_LABEL,
  UL_METHOD_LABEL,
} from "@/lib/evaluation";
import type { DlData, GpsPoint, TestType, UlData, UlMethod } from "@/lib/types";
import { QualityBadge, ResultBadge } from "./status-badges";
import { InlineAreaCreate, InlineStationCreate } from "./inline-create";
import { cn } from "@/lib/utils";
import { parseNum } from "@/lib/validate";
import { stationFreqParts } from "@/lib/frequencies";

export function TestForm({ onSaved }: { onSaved?: () => void }) {
  const stations = useAppStore((s) => s.stations);
  const areas = useAppStore((s) => s.areas);
  const radios = useAppStore((s) => s.radios);
  const operators = useAppStore((s) => s.operators);
  const thresholds = useAppStore((s) => s.thresholds);
  const addTest = useAppStore((s) => s.addTest);
  const addRadio = useAppStore((s) => s.addRadio);
  const addOperator = useAppStore((s) => s.addOperator);

  const [type, setType] = useState<TestType>("DL_UL");
  const [areaId, setAreaId] = useState<string>("");
  const [stationId, setStationId] = useState<string>("");
  const selectedStation = stations.find((s) => s.id === stationId);
  const [issi, setIssi] = useState<string>("");
  const [operator, setOperator] = useState<string>("");
  const [gps, setGps] = useState<GpsPoint | null>(null);
  const [gpsSource, setGpsSource] = useState<"device" | "manual" | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [manualCoords, setManualCoords] = useState(false);
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [notes, setNotes] = useState("");
  /** Teste de simulação/treino: nunca entra no painel, mapa ou relatório do cliente. */
  const [simulated, setSimulated] = useState(false);

  // Downlink
  const [rssi, setRssi] = useState<number>(-85);
  const [ber, setBer] = useState<string>("");
  const [mos, setMos] = useState<number>(4);
  const [callSetup, setCallSetup] = useState<string>("");

  // Uplink
  const [ulMethod, setUlMethod] = useState<UlMethod>("SDS");
  const [ulSuccess, setUlSuccess] = useState<boolean>(true);
  const [ulLatency, setUlLatency] = useState<string>("");
  const [ulRssi, setUlRssi] = useState<string>("");

  const dl: DlData | undefined = useMemo(
    () =>
      type === "UL"
        ? undefined
        : {
            rssiDbm: rssi,
            berPercent: ber ? parseNum(ber) : undefined,
            mos,
            callSetupSec: callSetup ? parseNum(callSetup) : undefined,
          },
    [type, rssi, ber, mos, callSetup]
  );

  const ul: UlData | undefined = useMemo(
    () =>
      type === "DL"
        ? undefined
        : {
            method: ulMethod,
            success: ulSuccess,
            latencyMs: ulMethod === "SDS" && ulLatency ? parseNum(ulLatency) : undefined,
            rssiDbm: ulMethod === "BS_REPORT" && ulRssi ? parseNum(ulRssi) : undefined,
          },
    [type, ulMethod, ulSuccess, ulLatency, ulRssi]
  );

  const dlQuality = useMemo(() => evaluateDl(dl, thresholds), [dl, thresholds]);
  const ulQuality = useMemo(() => evaluateUl(ul, thresholds), [ul, thresholds]);
  const result = useMemo(() => evaluateTest(dl, ul, thresholds), [dl, ul, thresholds]);

  const rssiQ = evaluateRssi(rssi, thresholds);
  const berQ = ber ? evaluateBer(parseNum(ber) ?? NaN, thresholds) : "unknown";
  const mosQ = evaluateMos(mos, thresholds);
  const latQ =
    ulMethod === "SDS" && ulLatency ? evaluateLatency(parseNum(ulLatency) ?? NaN, thresholds) : "unknown";
  const ulRssiQ =
    ulMethod === "BS_REPORT" && ulRssi ? evaluateRssi(parseNum(ulRssi) ?? NaN, thresholds) : "unknown";

  const captureGps = () => {
    if (!("geolocation" in navigator)) {
      toast({ title: "GPS indisponível", description: "Este dispositivo não suporta geolocalização." });
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          lat: Math.round(pos.coords.latitude * 1e6) / 1e6,
          lng: Math.round(pos.coords.longitude * 1e6) / 1e6,
          accuracy: Math.round(pos.coords.accuracy),
        });
        setGpsSource("device");
        setGpsLoading(false);
        toast({ title: "Posição capturada", description: "Coordenadas vinculadas ao teste (GPS do aparelho)." });
      },
      () => {
        setGpsLoading(false);
        toast({
          title: "Não foi possível capturar o GPS",
          description:
            "Permita o acesso à localização ou digite as coordenadas manualmente (botão de lápis ao lado de Capturar GPS).",
          variant: "destructive",
        });
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  /** Coordenadas digitadas à mão — para aparelhos sem GPS ou pontos em área
      coberta, onde a leitura por satélite não chega. Valida faixas reais. */
  const applyManualCoords = () => {
    const lat = parseFloat(manualLat.replace(",", "."));
    const lng = parseFloat(manualLng.replace(",", "."));
    if (
      Number.isNaN(lat) ||
      Number.isNaN(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      toast({
        title: "Coordenadas inválidas",
        description: "Latitude entre -90 e 90 e longitude entre -180 e 180 (ex.: -15.793889).",
        variant: "destructive",
      });
      return;
    }
    setGps({
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
    });
    setGpsSource("manual");
    setManualCoords(false);
    toast({ title: "Coordenadas aplicadas", description: "Posição manual vinculada ao teste." });
  };

  const handleSave = () => {
    if (!areaId || !stationId || !issi.trim()) {
      toast({
        title: "Preencha os dados obrigatórios",
        description: "Área, estação-base e ISSI do rádio são obrigatórios.",
        variant: "destructive",
      });
      return;
    }

    // Faixas fisicamente válidas — sem isso o app aceitava BER negativo (que
    // seria avaliado como "Bom") ou RSSI de uplink positivo (que nem existe).
    // `parseNum` devolve undefined para texto inválido → também é rejeitado.
    const bad: string[] = [];
    const berVal = parseNum(ber);
    if (ber && (berVal === undefined || berVal < 0 || berVal > 100))
      bad.push("BER inválido: informe um número entre 0 e 100 %");
    const setupVal = parseNum(callSetup);
    if (callSetup && (setupVal === undefined || setupVal < 0))
      bad.push("Tempo de estabelecimento inválido: informe um valor ≥ 0 s");
    const ulRssiVal = parseNum(ulRssi);
    if (ulMethod === "BS_REPORT" && ulRssi && (ulRssiVal === undefined || ulRssiVal < -140 || ulRssiVal > 0))
      bad.push("RSSI de uplink inválido: informe um valor entre -140 e 0 dBm");
    const latVal = parseNum(ulLatency);
    if (ulMethod === "SDS" && ulLatency && (latVal === undefined || latVal < 0))
      bad.push("Latência inválida: informe um valor ≥ 0 ms");
    if (bad.length) {
      toast({
        title: "Valor fora da faixa permitida",
        description: bad.join(" · "),
        variant: "destructive",
      });
      return;
    }

    const opName = operator.trim() || "Equipe de Campo";
    if (operator.trim()) addOperator(operator.trim());
    addRadio({ issi: issi.trim() });

    addTest({
      createdAt: new Date().toISOString(),
      operator: opName,
      type,
      areaId,
      stationId,
      radioIssi: issi.trim(),
      gps: gps ?? undefined,
      gpsSource: gps ? (gpsSource ?? undefined) : undefined,
      dl: dl && Object.values(dl).some((v) => v !== undefined) ? dl : undefined,
      ul: ul && (ul.method || ul.success !== undefined) ? ul : undefined,
      result,
      simulated: simulated || undefined,
      notes: notes.trim() || undefined,
    });
    toast({
      title: "Teste salvo no dispositivo",
      description: `${TYPE_LABEL[type]} — resultado: ${result}. Dados armazenados localmente (offline).`,
    });
    // Reset parcial para o próximo ponto
    setIssi("");
    setGps(null);
    setGpsSource(null);
    setNotes("");
    setSimulated(false);
    setBer("");
    setCallSetup("");
    setUlLatency("");
    setUlRssi("");
    onSaved?.();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">1. Identificação do teste</CardTitle>
          <CardDescription>Localize o ponto de medição e o rádio avaliado</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              {/* Grupo de abas (não é um campo de formulário): o nome acessível
                  vai no tablist, e não em `htmlFor` do Label. */}
              <LabelText id="f-type-label">Tipo de teste *</LabelText>
              <Tabs value={type} onValueChange={(v) => setType(v as TestType)}>
                <TabsList className="grid w-full grid-cols-3" aria-labelledby="f-type-label">
                  <TabsTrigger value="DL">DL</TabsTrigger>
                  <TabsTrigger value="UL">UL</TabsTrigger>
                  <TabsTrigger value="DL_UL">DL + UL</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-area">Área operacional *</Label>
              <div className="flex gap-2">
                <Select value={areaId} onValueChange={setAreaId}>
                  <SelectTrigger id="f-area" className="h-11 flex-1">
                    <SelectValue placeholder="Selecione a área" />
                  </SelectTrigger>
                  <SelectContent>
                    {areas.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <InlineAreaCreate onCreated={setAreaId} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-station">Estação-base *</Label>
              <div className="flex gap-2">
                <Select value={stationId} onValueChange={setStationId}>
                  <SelectTrigger id="f-station" className="h-11 flex-1">
                    <SelectValue placeholder="Selecione a estação" />
                  </SelectTrigger>
                  <SelectContent>
                    {stations.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                        {s.carrierMHz ? ` (${s.carrierMHz} MHz)` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <InlineStationCreate onCreated={setStationId} />
              </div>
              {selectedStation && stationFreqParts(selectedStation).length > 0 && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  <RadioTower className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />
                  {stationFreqParts(selectedStation).join(" · ")}
                  {selectedStation.location ? ` — ${selectedStation.location}` : ""}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-issi">ISSI do rádio *</Label>
              {radios.length > 0 ? (
                <div className="flex gap-2">
                  <Input
                    id="f-issi"
                    inputMode="numeric"
                    placeholder="Ex.: 100234"
                    value={issi}
                    onChange={(e) => setIssi(e.target.value)}
                    className="h-11"
                  />
                  <Select
                    value={radios.some((r) => r.issi === issi) ? issi : ""}
                    onValueChange={setIssi}
                  >
                    <SelectTrigger id="f-radio-pick" className="h-11 w-11 px-2" aria-label="Rádios cadastrados">
                      <Smartphone className="h-4 w-4" />
                    </SelectTrigger>
                    <SelectContent>
                      {radios.map((r) => (
                        <SelectItem key={r.issi} value={r.issi}>
                          {r.issi}
                          {r.model ? ` — ${r.model}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <Input
                  id="f-issi"
                  inputMode="numeric"
                  placeholder="Ex.: 100234"
                  value={issi}
                  onChange={(e) => setIssi(e.target.value)}
                  className="h-11"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-operator">Operador / testador</Label>
              {operators.length > 0 ? (
                <div className="flex gap-2">
                  <Input
                    id="f-operator"
                    placeholder="Seu nome"
                    value={operator}
                    onChange={(e) => setOperator(e.target.value)}
                    className="h-11"
                  />
                  <Select value={operators.includes(operator) ? operator : ""} onValueChange={setOperator}>
                    <SelectTrigger id="f-operator-pick" className="h-11 w-11 px-2" aria-label="Operadores anteriores">
                      <span className="text-xs font-semibold">▲</span>
                    </SelectTrigger>
                    <SelectContent>
                      {operators.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <Input
                  id="f-operator"
                  placeholder="Seu nome"
                  value={operator}
                  onChange={(e) => setOperator(e.target.value)}
                  className="h-11"
                />
              )}
            </div>
            {/* Grupo de ações do GPS — não é um campo de formulário: o texto
                é um <span> e a associação fica no `role="group"`. */}
            <div className="space-y-1.5" role="group" aria-labelledby="f-gps-label">
              <LabelText id="f-gps-label">Posição GPS</LabelText>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={captureGps} disabled={gpsLoading} className="h-11 flex-1">
                  <Crosshair className={cn("mr-2 h-4 w-4", gpsLoading && "animate-spin")} />
                  {gpsLoading ? "Capturando…" : "Capturar GPS"}
                </Button>
                <Button
                  type="button"
                  variant={manualCoords ? "default" : "outline"}
                  onClick={() => setManualCoords((v) => !v)}
                  className="h-11 w-11 shrink-0 px-0"
                  title="Digitar coordenadas manualmente"
                  aria-label="Digitar coordenadas manualmente"
                >
                  <PencilLine className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              {manualCoords && (
                <div className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-lg border bg-muted/30 p-2">
                  <Input
                    inputMode="decimal"
                    placeholder="Latitude (-90 a 90)"
                    value={manualLat}
                    onChange={(e) => setManualLat(e.target.value)}
                    aria-label="Latitude digitada manualmente"
                    className="h-9"
                  />
                  <Input
                    inputMode="decimal"
                    placeholder="Longitude (-180 a 180)"
                    value={manualLng}
                    onChange={(e) => setManualLng(e.target.value)}
                    aria-label="Longitude digitada manualmente"
                    className="h-9"
                  />
                  <Button type="button" className="h-9" onClick={applyManualCoords}>
                    Aplicar
                  </Button>
                </div>
              )}
              {gps && (
                <p className="text-xs text-muted-foreground">
                  {gps.lat.toFixed(6)}, {gps.lng.toFixed(6)}
                  {gps.accuracy ? ` (±${gps.accuracy} m)` : " · digitado manualmente"}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {type !== "UL" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">2. Downlink — sinal recebido pelo rádio</CardTitle>
                <CardDescription>Meça no modo de teste do terminal (RSSI / BER / áudio)</CardDescription>
              </div>
              <ArrowDownToLine className="h-5 w-5 text-aldak-blue" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                {/* O slider NÃO é um campo de formulário (`<span role="slider">`),
                    então o texto do rótulo é um <span> e o nome acessível vai
                    direto no thumb via `aria-label`. */}
                <LabelText id="f-rssi-label">RSSI — nível de sinal (dBm)</LabelText>
                <QualityBadge quality={rssiQ} />
              </div>
              <div className="flex items-center gap-4">
                <Slider
                  id="f-rssi"
                  aria-label="RSSI — nível de sinal (dBm)"
                  min={-110}
                  max={-40}
                  step={1}
                  value={[rssi]}
                  onValueChange={(v) => setRssi(v[0])}
                  className="flex-1"
                />
                <span className="w-20 text-right font-mono text-lg font-semibold">{rssi}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Referência TETRA: sensibilidade de referência ≈ -103 dBm · mínimo operacional configurado: {thresholds.rssiMin} dBm
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="f-ber">BER (%)</Label>
                  <QualityBadge quality={berQ} />
                </div>
                <Input
                  id="f-ber"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  placeholder="Ex.: 0,5"
                  value={ber}
                  onChange={(e) => setBer(e.target.value)}
                  className="h-11"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <LabelText id="f-mos-label">Áudio (MOS 1-5)</LabelText>
                  <QualityBadge quality={mosQ} />
                </div>
                <div className="flex items-center gap-3">
                  <Slider
                    id="f-mos"
                    aria-label="Áudio (MOS 1-5)"
                    min={1}
                    max={5}
                    step={0.1}
                    value={[mos]}
                    onValueChange={(v) => setMos(v[0])}
                    className="flex-1"
                  />
                  <span className="w-12 text-right font-mono font-semibold">{mos.toFixed(1)}</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="f-callsetup">Estabelecimento (s)</Label>
                <Input
                  id="f-callsetup"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  placeholder="Ex.: 0,8"
                  value={callSetup}
                  onChange={(e) => setCallSetup(e.target.value)}
                  className="h-11"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {type !== "DL" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  {type === "UL" ? "2." : "3."} Uplink — retorno do rádio para a estação
                </CardTitle>
                <CardDescription>
                  Verifique o caminho de retorno por chamada, mensagem SDS ou relatório da BS
                </CardDescription>
              </div>
              <ArrowUpFromLine className="h-5 w-5 text-aldak-blue" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="f-ulmethod">Método de verificação</Label>
                <Select value={ulMethod} onValueChange={(v) => setUlMethod(v as UlMethod)}>
                  <SelectTrigger id="f-ulmethod" className="h-11" aria-label="Método de verificação do uplink">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(UL_METHOD_LABEL) as UlMethod[]).map((m) => (
                      <SelectItem key={m} value={m}>
                        {UL_METHOD_LABEL[m]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3 sm:justify-between sm:px-4">
                <div>
                  <Label htmlFor="f-ulsucc">Chamada/SDS completou?</Label>
                  <p className="text-xs text-muted-foreground">Confirmação de áudio ou resposta</p>
                </div>
                <Switch id="f-ulsucc" checked={ulSuccess} onCheckedChange={setUlSuccess} />
              </div>
              {ulMethod === "SDS" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="f-lat">Latência SDS round-trip (ms)</Label>
                    <QualityBadge quality={latQ} />
                  </div>
                  <Input
                    id="f-lat"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder="Ex.: 1500"
                    value={ulLatency}
                    onChange={(e) => setUlLatency(e.target.value)}
                    className="h-11"
                  />
                </div>
              )}
              {ulMethod === "BS_REPORT" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="f-ulrssi">RSSI UL reportado pela BS (dBm)</Label>
                    <QualityBadge quality={ulRssiQ} />
                  </div>
                  <Input
                    id="f-ulrssi"
                    type="number"
                    inputMode="numeric"
                    placeholder="Ex.: -88"
                    value={ulRssi}
                    onChange={(e) => setUlRssi(e.target.value)}
                    className="h-11"
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">4. Observações e avaliação</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-3">
            <div>
              <Label htmlFor="f-sim">Teste de simulação (treino)</Label>
              <p className="text-xs text-muted-foreground">
                Ative para ensaios: fica fora do painel, do mapa e do relatório do cliente.
              </p>
            </div>
            <Switch id="f-sim" checked={simulated} onCheckedChange={setSimulated} />
          </div>
          <Textarea
            id="f-notes"
            name="f-notes"
            aria-label="Observações sobre o teste"
            placeholder="Ex.: próximo à rampa de acesso, sombra de sinal atrás da pilha de estéril, antena com vibração…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
          <Separator />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Downlink</p>
                <QualityBadge quality={dlQuality} className="mt-1" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Uplink</p>
                <QualityBadge quality={ulQuality} className="mt-1" />
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Resultado automático</p>
              <ResultBadge result={result} className="mt-1 text-sm" />
            </div>
          </div>
          <Button onClick={handleSave} className="h-12 w-full text-base font-semibold">
            <Save className="mr-2 h-5 w-5" />
            Salvar teste no dispositivo
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Os dados ficam salvos neste aparelho (funciona sem internet). Faça backup na aba
            Configurações.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
