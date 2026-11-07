"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import {
  Database,
  Download,
  FileLock,
  LockKeyhole,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { DEFAULT_THRESHOLDS } from "@/lib/evaluation";
import { TETRA_FREQ_PRESETS } from "@/lib/frequencies";
import { sanitizeAppData } from "@/lib/validate";
import { downloadBlob } from "@/lib/utils";
import { useInstallCapability, useStandalone } from "@/components/app/pwa";
import {
  decryptText,
  encryptText,
  getAutoLock,
  isEncryptedEnvelope,
  isValidPinFormat,
  pinIsCustom,
  resetPinToFactory,
  setAutoLock,
  setPin,
  useLockStore,
  verifyPin,
  type AutoLockConfig,
  type EncryptedEnvelope,
} from "@/lib/security";
import type { AppData } from "@/lib/types";

export function Settings() {
  const stations = useAppStore((s) => s.stations);
  const areas = useAppStore((s) => s.areas);
  const radios = useAppStore((s) => s.radios);
  const operators = useAppStore((s) => s.operators);
  const thresholds = useAppStore((s) => s.thresholds);
  const tests = useAppStore((s) => s.tests);
  const meta = useAppStore((s) => s.meta);

  const addStation = useAppStore((s) => s.addStation);
  const updateStation = useAppStore((s) => s.updateStation);
  const deleteStation = useAppStore((s) => s.deleteStation);
  const addArea = useAppStore((s) => s.addArea);
  const deleteArea = useAppStore((s) => s.deleteArea);
  const addRadio = useAppStore((s) => s.addRadio);
  const deleteRadio = useAppStore((s) => s.deleteRadio);
  const addOperator = useAppStore((s) => s.addOperator);
  const deleteOperator = useAppStore((s) => s.deleteOperator);
  const setThresholds = useAppStore((s) => s.setThresholds);
  const setMeta = useAppStore((s) => s.setMeta);
  const setPrivacy = useAppStore((s) => s.setPrivacy);
  const privacy = useAppStore((s) => s.privacy);
  const importData = useAppStore((s) => s.importData);
  const clearTests = useAppStore((s) => s.clearTests);
  const resetAll = useAppStore((s) => s.resetAll);
  const loadSampleData = useAppStore((s) => s.loadSampleData);

  const fileRef = useRef<HTMLInputElement>(null);
  const [newStation, setNewStation] = useState("");
  const [newCarrier, setNewCarrier] = useState("");
  const [newArea, setNewArea] = useState("");
  const [newIssi, setNewIssi] = useState("");
  const [newModel, setNewModel] = useState("");
  const [newOperator, setNewOperator] = useState("");

  // Segurança — PIN, bloqueio automático e backup protegido
  const lockNow = useLockStore((s) => s.lockNow);
  const [pinCustom, setPinCustom] = useState(() => pinIsCustom());
  const [curPin, setCurPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newPin2, setNewPin2] = useState("");
  const [savingPin, setSavingPin] = useState(false);
  const [autoLock, setAutoLockCfg] = useState<AutoLockConfig>(() => getAutoLock());
  const [bkPass, setBkPass] = useState("");
  const [encrypting, setEncrypting] = useState(false);
  const [pendingEnc, setPendingEnc] = useState<{ env: EncryptedEnvelope; name: string } | null>(null);
  const [encPass, setEncPass] = useState("");
  const [decrypting, setDecrypting] = useState(false);
  /** Backup lido, aguardando confirmação do usuário antes de substituir a base. */
  const [pendingImport, setPendingImport] = useState<{ data: Partial<AppData>; name: string } | null>(null);
  /** Confirmação para carregar os dados de demonstração. */
  const [confirmSample, setConfirmSample] = useState(false);

  /** Pré-visualização do backup lido: quantos registros são válidos e quantos
   *  serão descartados. Usa a MESMA validação que o store aplica na
   *  importação — assim o resumo mostrado não diverge do resultado real. */
  const importPreview = useMemo(() => {
    if (!pendingImport) return null;
    return sanitizeAppData(pendingImport.data, { thresholds, meta, privacy });
  }, [pendingImport, thresholds, meta, privacy]);

  const updateAutoLock = (patch: Partial<AutoLockConfig>) => {
    const next = { ...autoLock, ...patch };
    setAutoLock(next);
    setAutoLockCfg(next);
  };

  const savePin = async () => {
    if (!isValidPinFormat(newPin)) {
      toast({
        title: "PIN inválido",
        description: "O novo PIN deve ter de 4 a 8 dígitos numéricos.",
        variant: "destructive",
      });
      return;
    }
    if (newPin !== newPin2) {
      toast({ title: "Confirmação não confere", description: "Refaça a confirmação do novo PIN.", variant: "destructive" });
      return;
    }
    if (newPin === curPin) {
      toast({ title: "Escolha um PIN diferente do atual", variant: "destructive" });
      return;
    }
    setSavingPin(true);
    try {
      if (!(await verifyPin(curPin))) {
        toast({ title: "PIN atual incorreto", variant: "destructive" });
        return;
      }
      await setPin(newPin);
      setPinCustom(true);
      setCurPin("");
      setNewPin("");
      setNewPin2("");
      toast({ title: "PIN atualizado", description: "Use o novo PIN sempre que o app bloquear." });
    } finally {
      setSavingPin(false);
    }
  };

  const restoreFactoryPin = async () => {
    setSavingPin(true);
    try {
      if (!(await verifyPin(curPin))) {
        toast({ title: "PIN atual incorreto", variant: "destructive" });
        return;
      }
      resetPinToFactory();
      setPinCustom(false);
      setCurPin("");
      setNewPin("");
      setNewPin2("");
      toast({ title: "PIN restaurado ao de fábrica" });
    } finally {
      setSavingPin(false);
    }
  };

  const exportEncryptedBackup = async () => {
    if (bkPass.length < 4) {
      toast({ title: "Senha muito curta", description: "Use ao menos 4 caracteres.", variant: "destructive" });
      return;
    }
    setEncrypting(true);
    try {
      const data: AppData = { tests, stations, radios, areas, operators, thresholds, meta, privacy };
      const envelope = await encryptText(JSON.stringify(data), bkPass);
      const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup-protegido-aldak-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBkPass("");
      toast({
        title: "Backup protegido exportado",
        description: "Cifrado com AES-256. Guarde a senha — ela não pode ser recuperada.",
      });
    } catch {
      toast({ title: "Não foi possível criptografar", variant: "destructive" });
    } finally {
      setEncrypting(false);
    }
  };

  const confirmEncImport = async () => {
    if (!pendingEnc || !encPass) return;
    setDecrypting(true);
    try {
      const plain = await decryptText(pendingEnc.env, encPass);
      const data = JSON.parse(plain) as Partial<AppData>;
      // Valida e mostra o resumo ANTES de substituir a base local.
      setPendingImport({ data, name: pendingEnc.name });
      setPendingEnc(null);
      setEncPass("");
    } catch {
      toast({
        title: "Senha incorreta",
        description: "Não foi possível descriptografar o arquivo.",
        variant: "destructive",
      });
    } finally {
      setDecrypting(false);
    }
  };

  /** Aplica de fato o backup — só é chamado depois da confirmação. */
  const applyImport = () => {
    if (!pendingImport) return;
    const summary = importData(pendingImport.data);
    setPendingImport(null);
    toast({
      title: "Backup importado",
      description:
        `${summary.tests} testes, ${summary.stations} estações e ${summary.areas} áreas restaurados.` +
        (summary.rejected > 0 ? ` ${summary.rejected} registro(s) inválido(s) foram descartados.` : ""),
      variant: summary.rejected > 0 ? "destructive" : "default",
    });
  };

  const exportBackup = () => {
    const data: AppData = { tests, stations, radios, areas, operators, thresholds, meta, privacy };
    // Usa o helper central (appendChild + revoke tardio): o padrão antigo
    // revogava a Object URL no mesmo tick e o download falhava no Firefox/iOS.
    downloadBlob(
      JSON.stringify(data, null, 2),
      "application/json",
      `backup-aldak-fieldtest-${new Date().toISOString().slice(0, 10)}.json`
    );
    toast({ title: "Backup exportado", description: `${tests.length} testes no arquivo.` });
  };

  const importBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        // Arquivo cifrado (backup protegido) → pede a senha antes de importar
        if (isEncryptedEnvelope(parsed)) {
          setPendingEnc({ env: parsed, name: file.name });
          setEncPass("");
          toast({ title: "Arquivo protegido por senha", description: "Digite a senha para restaurar o backup." });
          return;
        }
        // NÃO importa aqui: vai para a confirmação, que mostra o que será
        // restaurado. Importar direto sobrescreveria a coleta de campo sem
        // qualquer aviso — perda de dados irrecuperável.
        setPendingImport({ data: parsed as Partial<AppData>, name: file.name });
      } catch {
        toast({
          title: "Arquivo inválido",
          description: "Selecione um arquivo JSON de backup gerado por este aplicativo.",
          variant: "destructive",
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Configurações da operação</CardTitle>
          <CardDescription>
            Cadastre as estações, áreas e rádios da planta TETRA. Tudo fica salvo no dispositivo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="stations">
            <TabsList className="grid h-auto w-full grid-cols-3 sm:grid-cols-7">
              <TabsTrigger value="stations" className="px-2 py-2">Estações</TabsTrigger>
              <TabsTrigger value="areas" className="px-2 py-2">Áreas</TabsTrigger>
              <TabsTrigger value="radios" className="px-2 py-2">Rádios</TabsTrigger>
              <TabsTrigger value="thresholds" className="px-2 py-2">Limiares</TabsTrigger>
              <TabsTrigger value="backup" className="px-2 py-2">Backup</TabsTrigger>
              <TabsTrigger value="security" className="px-2 py-2">Segurança</TabsTrigger>
              <TabsTrigger value="install" className="px-2 py-2">Instalação</TabsTrigger>
            </TabsList>

            {/* Estações */}
            <TabsContent value="stations" className="space-y-3 pt-4">
              <div className="grid gap-2 sm:grid-cols-[1fr_120px_auto]">
                <Input
                  id="new-station-name"
                  name="new-station-name"
                  aria-label="Nome da nova estação"
                  placeholder="Nome da estação (ex.: ERB-01)"
                  value={newStation}
                  onChange={(e) => setNewStation(e.target.value)}
                  className="h-11"
                />
                <Input
                  id="new-station-carrier"
                  name="new-station-carrier"
                  aria-label="Portadora MHz da nova estação"
                  placeholder="Portadora MHz"
                  inputMode="decimal"
                  value={newCarrier}
                  onChange={(e) => setNewCarrier(e.target.value)}
                  className="h-11"
                />
                <Button
                  className="h-11"
                  onClick={() => {
                    if (!newStation.trim()) return;
                    addStation({
                      name: newStation.trim(),
                      carrierMHz: newCarrier ? parseFloat(newCarrier.replace(",", ".")) : undefined,
                    });
                    setNewStation("");
                    setNewCarrier("");
                    toast({ title: "Estação adicionada" });
                  }}
                >
                  <Plus className="mr-1 h-4 w-4" /> Adicionar
                </Button>
              </div>
              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                <p className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Frequências TETRA (DAMM) — banda 380–400 MHz, duplex 10 MHz.</span>{" "}
                  Bandas ajustadas nas ERB identificadas nas etiquetas dos equipamentos:{" "}
                  {TETRA_FREQ_PRESETS.map((p) => (
                    <span key={p.id} className="whitespace-nowrap">
                      <span className="font-semibold text-foreground">{p.equipment.split(" ")[0]}</span> RX {p.freqRx} / TX {p.freqTx}
                      {p.id === "bs421" ? " · " : ""}
                    </span>
                  ))}{" "}
                  Use os botões BS421/BS422 para aplicar a banda de cada torre.
                </p>
                {stations.map((s) => (
                  <div key={s.id} className="space-y-2 rounded-lg border p-3">
                    <div className="flex items-center gap-2">
                      <Input
                        id={`station-name-${s.id}`}
                        name={`station-name-${s.id}`}
                        defaultValue={s.name}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          if (v && v !== s.name) updateStation(s.id, { name: v });
                        }}
                        className="h-9 flex-1"
                        aria-label="Nome da estação"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteStation(s.id)}
                        aria-label={`Remover ${s.name}`}
                      >
                        <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        id={`station-carrier-${s.id}`}
                        name={`station-carrier-${s.id}`}
                        defaultValue={s.carrierMHz ?? ""}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          updateStation(s.id, { carrierMHz: v ? parseFloat(v.replace(",", ".")) : undefined });
                        }}
                        className="h-9"
                        inputMode="decimal"
                        placeholder="Portadora MHz"
                        aria-label={`Portadora MHz da estação ${s.name}`}
                      />
                      <Input
                        id={`station-lat-${s.id}`}
                        name={`station-lat-${s.id}`}
                        defaultValue={s.lat ?? ""}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          const n = v ? parseFloat(v.replace(",", ".")) : undefined;
                          updateStation(s.id, { lat: n !== undefined && !Number.isNaN(n) ? n : undefined });
                        }}
                        className="h-9"
                        inputMode="decimal"
                        placeholder="Latitude"
                        aria-label={`Latitude da estação ${s.name}`}
                      />
                      <Input
                        id={`station-lng-${s.id}`}
                        name={`station-lng-${s.id}`}
                        defaultValue={s.lng ?? ""}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          const n = v ? parseFloat(v.replace(",", ".")) : undefined;
                          updateStation(s.id, { lng: n !== undefined && !Number.isNaN(n) ? n : undefined });
                        }}
                        className="h-9"
                        inputMode="decimal"
                        placeholder="Longitude"
                        aria-label={`Longitude da estação ${s.name}`}
                      />
                    </div>
                    <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                      <Input
                        id={`station-freq-rx-${s.id}`}
                        name={`station-freq-rx-${s.id}`}
                        defaultValue={s.freqRx ?? ""}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          updateStation(s.id, { freqRx: v || undefined });
                        }}
                        className="h-9"
                        placeholder="RX (UL) — ex.: 380–385 MHz"
                        aria-label={`Frequência RX da estação ${s.name}`}
                      />
                      <Input
                        id={`station-freq-tx-${s.id}`}
                        name={`station-freq-tx-${s.id}`}
                        defaultValue={s.freqTx ?? ""}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          updateStation(s.id, { freqTx: v || undefined });
                        }}
                        className="h-9"
                        placeholder="TX (DL) — ex.: 390–395 MHz"
                        aria-label={`Frequência TX da estação ${s.name}`}
                      />
                      <div className="flex items-center gap-1.5">
                        {TETRA_FREQ_PRESETS.map((p) => (
                          <Button
                            key={p.id}
                            variant="outline"
                            size="sm"
                            className="h-9 px-2.5 text-xs"
                            title={`Aplicar banda ${p.equipment}: RX ${p.freqRx} / TX ${p.freqTx}`}
                            onClick={() => {
                              updateStation(s.id, { freqRx: p.freqRx, freqTx: p.freqTx });
                              toast({
                                title: `Banda ${p.equipment.split(" ")[0]} aplicada em ${s.name}`,
                                description: `RX ${p.freqRx} · TX ${p.freqTx} (duplex 10 MHz).`,
                              });
                            }}
                          >
                            {p.equipment.split(" ")[0]}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>

            {/* Áreas */}
            <TabsContent value="areas" className="space-y-3 pt-4">
              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <Input
                  id="new-area"
                  name="new-area"
                  aria-label="Nome da nova área operacional"
                  placeholder="Nova área (ex.: Mina Sul — Rampas)"
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                  className="h-11"
                />
                <Button
                  className="h-11"
                  onClick={() => {
                    if (!newArea.trim()) return;
                    addArea(newArea.trim());
                    setNewArea("");
                    toast({ title: "Área adicionada" });
                  }}
                >
                  <Plus className="mr-1 h-4 w-4" /> Adicionar
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {areas.map((a) => (
                  <span
                    key={a.id}
                    className="inline-flex items-center gap-2 rounded-full border bg-muted/50 py-1.5 pl-4 pr-2 text-sm"
                  >
                    {a.name}
                    <button
                      onClick={() => deleteArea(a.id)}
                      className="rounded-full p-1 hover:bg-red-100 dark:hover:bg-red-950/50"
                      aria-label={`Remover área ${a.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </button>
                  </span>
                ))}
              </div>
            </TabsContent>

            {/* Rádios + operadores */}
            <TabsContent value="radios" className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="new-radio-issi">Rádios (ISSI)</Label>
                <div className="grid gap-2 sm:grid-cols-[160px_1fr_auto]">
                  <Input
                    id="new-radio-issi"
                    name="new-radio-issi"
                    aria-label="ISSI do novo rádio"
                    placeholder="ISSI"
                    inputMode="numeric"
                    value={newIssi}
                    onChange={(e) => setNewIssi(e.target.value)}
                    className="h-11"
                  />
                  <Input
                    id="new-radio-model"
                    name="new-radio-model"
                    aria-label="Modelo do novo rádio"
                    placeholder="Modelo (ex.: DAMM outdoor/terminal)"
                    value={newModel}
                    onChange={(e) => setNewModel(e.target.value)}
                    className="h-11"
                  />
                  <Button
                    className="h-11"
                    onClick={() => {
                      if (!newIssi.trim()) return;
                      addRadio({ issi: newIssi.trim(), model: newModel.trim() || undefined });
                      setNewIssi("");
                      setNewModel("");
                      toast({ title: "Rádio cadastrado" });
                    }}
                  >
                    <Plus className="mr-1 h-4 w-4" /> Adicionar
                  </Button>
                </div>
                <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-lg border p-2">
                  {radios.length === 0 ? (
                    <p className="p-2 text-sm text-muted-foreground">
                      Nenhum rádio cadastrado — eles também são criados automaticamente ao registrar um teste.
                    </p>
                  ) : (
                    radios.map((r) => (
                      <div key={r.issi} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
                        <span>
                          <span className="font-mono font-semibold">{r.issi}</span>
                          {r.model ? <span className="text-muted-foreground"> — {r.model}</span> : null}
                        </span>
                        <button
                          onClick={() => deleteRadio(r.issi)}
                          className="rounded p-1 hover:bg-red-100 dark:hover:bg-red-950/50"
                          aria-label={`Remover rádio ${r.issi}`}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="new-operator">Operadores (equipe de campo)</Label>
                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <Input
                    id="new-operator"
                    name="new-operator"
                    aria-label="Nome do novo operador"
                    placeholder="Nome do técnico"
                    value={newOperator}
                    onChange={(e) => setNewOperator(e.target.value)}
                    className="h-11"
                  />
                  <Button
                    className="h-11"
                    onClick={() => {
                      if (!newOperator.trim()) return;
                      addOperator(newOperator.trim());
                      setNewOperator("");
                      toast({ title: "Operador adicionado" });
                    }}
                  >
                    <Plus className="mr-1 h-4 w-4" /> Adicionar
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {operators.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nenhum operador cadastrado — nomes digitados nos testes são lembrados automaticamente.
                    </p>
                  ) : (
                    operators.map((o) => (
                      <span key={o} className="inline-flex items-center gap-2 rounded-full border bg-muted/50 py-1.5 pl-4 pr-2 text-sm">
                        {o}
                        <button
                          onClick={() => deleteOperator(o)}
                          className="rounded-full p-1 hover:bg-red-100 dark:hover:bg-red-950/50"
                          aria-label={`Remover operador ${o}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-600" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </TabsContent>

            {/* Limiares */}
            <TabsContent value="thresholds" className="pt-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <NumField
                  label="RSSI excelente (≥, dBm)"
                  value={thresholds.rssiExcellent}
                  onCommit={(v) => setThresholds({ rssiExcellent: v })}
                />
                <NumField
                  label="RSSI bom (≥, dBm)"
                  value={thresholds.rssiGood}
                  onCommit={(v) => setThresholds({ rssiGood: v })}
                />
                <NumField
                  label="RSSI mínimo operacional (≥, dBm)"
                  value={thresholds.rssiMin}
                  onCommit={(v) => setThresholds({ rssiMin: v })}
                />
                <NumField
                  label="Sem cobertura (<, dBm)"
                  value={thresholds.rssiNoCoverage}
                  onCommit={(v) => setThresholds({ rssiNoCoverage: v })}
                />
                <NumField
                  label="BER bom (≤, %)"
                  value={thresholds.berGood}
                  step={0.1}
                  onCommit={(v) => setThresholds({ berGood: v })}
                />
                <NumField
                  label="BER máximo (≤, %)"
                  value={thresholds.berMax}
                  step={0.1}
                  onCommit={(v) => setThresholds({ berMax: v })}
                />
                <NumField
                  label="MOS bom (≥)"
                  value={thresholds.mosGood}
                  step={0.1}
                  onCommit={(v) => setThresholds({ mosGood: v })}
                />
                <NumField
                  label="MOS mínimo (≥)"
                  value={thresholds.mosMin}
                  step={0.1}
                  onCommit={(v) => setThresholds({ mosMin: v })}
                />
                <NumField
                  label="Latência SDS boa (≤, ms)"
                  value={thresholds.sdsLatencyGoodMs}
                  onCommit={(v) => setThresholds({ sdsLatencyGoodMs: v })}
                />
                <NumField
                  label="Latência SDS máxima (≤, ms)"
                  value={thresholds.sdsLatencyMaxMs}
                  onCommit={(v) => setThresholds({ sdsLatencyMaxMs: v })}
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setThresholds(DEFAULT_THRESHOLDS);
                    toast({ title: "Limiares restaurados ao padrão TETRA" });
                  }}
                  className="h-11"
                >
                  <RotateCcw className="mr-2 h-4 w-4" /> Restaurar padrão
                </Button>
                <p className="text-xs text-muted-foreground">
                  Padrões baseados em referências TETRA/DAMM — ajuste conforme o contrato com o cliente.
                </p>
              </div>
            </TabsContent>

            {/* Backup */}
            <TabsContent value="backup" className="space-y-4 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <p className="font-medium">Backup completo (JSON)</p>
                  <p className="mb-3 text-sm text-muted-foreground">
                    Exporta testes, estações, áreas, rádios e limiares. Guarde no computador da base.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={exportBackup} className="h-11">
                      <Download className="mr-2 h-4 w-4" /> Exportar
                    </Button>
                    <Button variant="outline" onClick={() => fileRef.current?.click()} className="h-11">
                      <Upload className="mr-2 h-4 w-4" /> Importar
                    </Button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) importBackup(f);
                        e.target.value = "";
                      }}
                    />
                  </div>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="font-medium">Dados de demonstração</p>
                  <p className="mb-3 text-sm text-muted-foreground">
                    Carrega um conjunto de testes fictícios (marcados como simulação) para validar o
                    app antes da coleta real. Não apaga os testes já coletados.
                  </p>
                  <Button variant="outline" className="h-11" onClick={() => setConfirmSample(true)}>
                    <Database className="mr-2 h-4 w-4" /> Carregar exemplo
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border p-4">
                <div className="flex items-start gap-2.5">
                  <FileLock className="mt-0.5 h-5 w-5 shrink-0 text-aldak-blue" aria-hidden="true" />
                  <div>
                    <p className="font-medium">Backup protegido por senha (AES-256)</p>
                    <p className="mt-0.5 mb-3 text-sm text-muted-foreground">
                      Mesmo conteúdo do backup, cifrado com PBKDF2 + AES-GCM para enviar com
                      segurança por WhatsApp, e-mail ou pen drive. A senha não fica salva em
                      lugar nenhum — sem ela, o arquivo é ilegível.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id="backup-password"
                    name="backup-password"
                    type="password"
                    aria-label="Senha do backup protegido (mínimo de 4 caracteres)"
                    placeholder="Senha do backup (mín. 4 caracteres)"
                    value={bkPass}
                    onChange={(e) => setBkPass(e.target.value)}
                    className="h-11 max-w-xs"
                    autoComplete="new-password"
                  />
                  <Button
                    variant="outline"
                    onClick={() => void exportEncryptedBackup()}
                    disabled={bkPass.length < 4 || encrypting}
                    className="h-11"
                  >
                    <FileLock className="mr-2 h-4 w-4" /> Exportar protegido
                  </Button>
                </div>
                {pendingEnc && (
                  <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/20">
                    <p className="font-medium text-amber-800 dark:text-amber-300">
                      Backup protegido detectado — {pendingEnc.name}
                    </p>
                    <p className="mb-2 text-sm text-amber-700/80 dark:text-amber-300/80">
                      Digite a senha do arquivo para restaurar.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        id="backup-file-password"
                        name="backup-file-password"
                        type="password"
                        aria-label="Senha do arquivo de backup protegido"
                        value={encPass}
                        onChange={(e) => setEncPass(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void confirmEncImport();
                        }}
                        placeholder="Senha do arquivo"
                        className="h-11 max-w-xs"
                        autoFocus
                      />
                      <Button
                        onClick={() => void confirmEncImport()}
                        disabled={!encPass || decrypting}
                        className="h-11"
                      >
                        Descriptografar e importar
                      </Button>
                      <Button
                        variant="ghost"
                        className="h-11"
                        onClick={() => {
                          setPendingEnc(null);
                          setEncPass("");
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}
              </div>
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:bg-red-950/20">
                <p className="font-medium text-red-800 dark:text-red-300">Zona de risco</p>
                <p className="mb-3 text-sm text-red-700/80 dark:text-red-300/80">
                  Apagar dados não pode ser desfeito. Exporte um backup antes.
                </p>
                <div className="flex flex-wrap gap-2">
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="h-11 border-red-300 text-red-700 hover:bg-red-100 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/50">
                        <Trash2 className="mr-2 h-4 w-4" /> Apagar apenas testes ({tests.length})
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Apagar todos os testes?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Os {tests.length} testes coletados serão removidos. Configurações são mantidas.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-red-600 hover:bg-red-700"
                          onClick={() => {
                            clearTests();
                            toast({ title: "Testes apagados" });
                          }}
                        >
                          Apagar
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" className="h-11">
                        <RotateCcw className="mr-2 h-4 w-4" /> Restaurar tudo ao padrão
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Restaurar tudo ao padrão?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Testes, rádios e operadores voltarão ao estado inicial. As estações e
                          áreas cadastradas são preservadas — apague-as em Estações / Áreas se
                          quiser recomeçar a topologia.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-red-600 hover:bg-red-700"
                          onClick={() => {
                            resetAll();
                            toast({ title: "Aplicativo restaurado ao padrão" });
                          }}
                        >
                          Restaurar
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="m-company">Empresa</Label>
                  <Input
                    id="m-company"
                    value={meta.companyName}
                    onChange={(e) => setMeta({ companyName: e.target.value })}
                    className="h-11"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-project">Projeto</Label>
                  <Input
                    id="m-project"
                    value={meta.projectName}
                    onChange={(e) => setMeta({ projectName: e.target.value })}
                    className="h-11"
                  />
                </div>
              </div>
            </TabsContent>

            {/* Segurança e privacidade */}
            <TabsContent value="security" className="space-y-4 pt-4">
              {/* Bloqueio por PIN */}
              <div className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-aldak-blue" aria-hidden="true" />
                    <div>
                      <p className="font-medium">Bloqueio por PIN</p>
                      <p className="text-sm text-muted-foreground">
                        {pinCustom
                          ? "PIN personalizado ativo neste aparelho."
                          : "PIN de fábrica em uso — solicite o número à supervisão e troque por um PIN exclusivo da equipe."}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" onClick={lockNow} className="h-11">
                    <LockKeyhole className="mr-2 h-4 w-4" /> Bloquear agora
                  </Button>
                </div>
                <Separator className="my-4" />
                <div className="grid max-w-md gap-2">
                  <Label htmlFor="pin-cur">PIN atual</Label>
                  <Input
                    id="pin-cur"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={curPin}
                    onChange={(e) => setCurPin(e.target.value.replace(/\D/g, ""))}
                    className="h-11"
                    placeholder="••••"
                    autoComplete="current-password"
                  />
                  <Label htmlFor="pin-new">Novo PIN (4 a 8 dígitos)</Label>
                  <Input
                    id="pin-new"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
                    className="h-11"
                    placeholder="••••"
                    autoComplete="new-password"
                  />
                  <Label htmlFor="pin-new2">Confirmar novo PIN</Label>
                  <Input
                    id="pin-new2"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={newPin2}
                    onChange={(e) => setNewPin2(e.target.value.replace(/\D/g, ""))}
                    className="h-11"
                    placeholder="••••"
                    autoComplete="new-password"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      onClick={() => void savePin()}
                      disabled={savingPin || !curPin || !newPin || !newPin2}
                      className="h-11"
                    >
                      Salvar novo PIN
                    </Button>
                    {pinCustom && (
                      <Button
                        variant="outline"
                        onClick={() => void restoreFactoryPin()}
                        disabled={savingPin || !curPin}
                        className="h-11"
                      >
                        Restaurar PIN de fábrica
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    O PIN nunca é salvo em texto puro — o aparelho guarda apenas o hash SHA-256.
                    Sem ele, ninguém abre o app no aparelho de campo.
                  </p>
                </div>
              </div>

              {/* Bloqueio automático */}
              <div className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">Bloqueio automático</p>
                    <p className="text-sm text-muted-foreground">
                      Pede o PIN quando o app volta de segundo plano (tela desligada ou outro
                      aplicativo aberto por mais tempo que o escolhido).
                    </p>
                  </div>
                  <Switch
                    checked={autoLock.enabled}
                    onCheckedChange={(v) => updateAutoLock({ enabled: v })}
                    aria-label="Ativar bloqueio automático em segundo plano"
                  />
                </div>
                {autoLock.enabled && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-sm text-muted-foreground">Bloquear após</span>
                    {[1, 5, 15].map((m) => (
                      <Button
                        key={m}
                        variant={autoLock.minutes === m ? "default" : "outline"}
                        size="sm"
                        className="h-9"
                        onClick={() => updateAutoLock({ minutes: m })}
                        aria-pressed={autoLock.minutes === m}
                      >
                        {m} min
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              {/* Privacidade (LGPD) */}
              <div className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">Privacidade dos operadores (LGPD)</p>
                    <p className="text-sm text-muted-foreground">
                      Mascarar nomes em CSV, JSON e relatório (ex.: “João S.”). Ative antes de
                      compartilhar arquivos fora da equipe de coleta.
                    </p>
                  </div>
                  <Switch
                    checked={privacy.maskOperators}
                    onCheckedChange={(v) => setPrivacy({ maskOperators: v })}
                    aria-label="Mascarar nomes de operadores nas exportações"
                  />
                </div>
              </div>

              <p className="rounded-lg border bg-muted/40 p-4 text-xs leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">Como seus dados são tratados:</span> tudo
                fica salvo somente neste aparelho — sem servidor, sem cadastro e sem telemetria. Os
                dados só saem do aparelho quando você exporta um backup, e ele pode ser protegido
                por senha na aba Backup. O PIN é guardado apenas como hash; a senha do backup não é
                armazenada em lugar algum.
              </p>
            </TabsContent>

            {/* Instalação (PWA) */}
            <TabsContent value="install" className="pt-4">
              <InstallPanel />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Confirmação de importação de backup — a importação SUBSTITUI a base
          local. Sem esta confirmação, importar um arquivo sobrescrevia a
          coleta de campo sem nenhum aviso (perda irrecuperável). */}
      <AlertDialog
        open={pendingImport !== null}
        onOpenChange={(open) => {
          if (!open) setPendingImport(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Importar este backup?</AlertDialogTitle>
            <AlertDialogDescription>
              Arquivo: <strong>{pendingImport?.name ?? "—"}</strong>. Confira o conteúdo antes de
              confirmar — a importação substitui os dados atuais deste aparelho.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {importPreview && (
            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <p className="mb-1 font-medium">Conteúdo que será restaurado:</p>
              <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
                <li>{importPreview.accepted.tests} teste(s)</li>
                <li>{importPreview.accepted.stations} estação(ões)</li>
                <li>{importPreview.accepted.areas} área(s)</li>
                <li>{importPreview.accepted.radios} rádio(s)</li>
                <li>{importPreview.accepted.operators} operador(es)</li>
              </ul>
              {importPreview.rejected > 0 && (
                <p className="mt-2 text-destructive">
                  {importPreview.rejected} registro(s) inválido(s) serão descartados na importação.
                </p>
              )}
              <p className="mt-2 border-t pt-2 text-amber-700 dark:text-amber-300">
                Os dados atuais ({tests.length} teste(s), {stations.length} estação(ões), {areas.length}{" "}
                área(s)) serão substituídos. Exporte um backup antes se ainda precisar deles.
              </p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={applyImport}>Importar e substituir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmação dos dados de demonstração */}
      <AlertDialog
        open={confirmSample}
        onOpenChange={setConfirmSample}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Carregar dados de demonstração?</AlertDialogTitle>
            <AlertDialogDescription>
              Serão adicionados testes fictícios de treino ao aparelho. Eles ficam marcados como
              simulação e não entram no painel, no mapa nem no relatório do cliente. Os testes reais
              já coletados são preservados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                loadSampleData();
                toast({
                  title: "Dados de demonstração carregados",
                  description: "Testes fictícios adicionados e marcados como simulação.",
                });
              }}
            >
              Carregar exemplo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function InstallPanel() {
  const standalone = useStandalone();
  const { canInstall, promptInstall } = useInstallCapability();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
        <div>
          <p className="font-medium">
            {standalone ? "Aplicativo instalado ✓" : "Executando no navegador"}
          </p>
          <p className="text-sm text-muted-foreground">
            {standalone
              ? "Você está usando a versão instalada — abre direto pelo ícone e funciona offline."
              : "Instale para abrir pelo ícone na tela inicial (celular) ou área de trabalho (notebook) e usar sem internet."}
          </p>
        </div>
        {!standalone && (
          <Button
            className="h-11"
            onClick={() => {
              if (canInstall) {
                promptInstall();
              } else {
                window.dispatchEvent(new Event("aldak-request-install"));
              }
            }}
          >
            <Download className="mr-2 h-4 w-4" /> Instalar agora
          </Button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border p-4">
          <p className="font-medium">Celular Android (Chrome)</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Toque no menu ⋮ do navegador;</li>
            <li>Toque em “Instalar aplicativo” ou “Adicionar à tela inicial”;</li>
            <li>Confirme. O ícone aparece junto dos outros aplicativos.</li>
          </ol>
        </div>
        <div className="rounded-lg border p-4">
          <p className="font-medium">iPhone / iPad (Safari)</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Toque no botão Compartilhar (quadrado com seta);</li>
            <li>Role e toque em “Adicionar à Tela de Início”;</li>
            <li>Confirme em “Adicionar”.</li>
          </ol>
        </div>
        <div className="rounded-lg border p-4">
          <p className="font-medium">Notebook (Chrome / Edge)</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Clique no ícone ⊕ de instalação na barra de endereço;</li>
            <li>Ou menu ⋮ → “Instalar ALDAK Tecnologia”;</li>
            <li>O app abre em janela própria, como um programa.</li>
          </ol>
        </div>
        <div className="rounded-lg border bg-muted/40 p-4">
          <p className="font-medium">Como funciona offline</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Após a primeira abertura, o app inteiro fica salvo no dispositivo;</li>
            <li>Os testes coletados ficam no aparelho (localStorage);</li>
            <li>Exporte o backup JSON regularmente para não perder dados;</li>
            <li>Quando houver internet, o app se atualiza automaticamente.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function NumField({
  label,
  value,
  step = 1,
  onCommit,
}: {
  label: string;
  value: number;
  step?: number;
  onCommit: (v: number) => void;
}) {
  const id = useId();
  const [local, setLocal] = useState(String(value));
  const [dirty, setDirty] = useState(false);
  const display = dirty ? local : String(value);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={id}
        type="number"
        step={step}
        value={display}
        onChange={(e) => {
          setLocal(e.target.value);
          setDirty(true);
        }}
        onBlur={() => {
          const v = parseFloat(local.replace(",", "."));
          if (!Number.isNaN(v)) onCommit(v);
          setDirty(false);
        }}
        className="h-11"
      />
    </div>
  );
}
