"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Download, Pencil, Trash2 } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { maskOperator } from "@/lib/security";
import {
  evaluateDl,
  evaluateUl,
  formatDateTime,
  RESULT_LABEL,
  TYPE_LABEL,
  UL_METHOD_LABEL,
} from "@/lib/evaluation";
import type { TestRecord, TestResult } from "@/lib/types";
import { QualityBadge, ResultBadge } from "./status-badges";
import { cn } from "@/lib/utils";

export function HistoryTable() {
  const tests = useAppStore((s) => s.tests);
  const stations = useAppStore((s) => s.stations);
  const areas = useAppStore((s) => s.areas);
  const thresholds = useAppStore((s) => s.thresholds);
  const deleteTest = useAppStore((s) => s.deleteTest);
  const updateTest = useAppStore((s) => s.updateTest);
  const maskOps = useAppStore((s) => s.privacy.maskOperators);

  const [fArea, setFArea] = useState<string>("all");
  const [fStation, setFStation] = useState<string>("all");
  const [fResult, setFResult] = useState<string>("all");
  const [fType, setFType] = useState<string>("all");
  const [fSim, setFSim] = useState<string>("all");
  const [search, setSearch] = useState("");

  const [editing, setEditing] = useState<TestRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TestRecord | null>(null);

  const areaName = (id: string) => areas.find((a) => a.id === id)?.name ?? "—";
  const stationName = (id: string) => stations.find((s) => s.id === id)?.name ?? "—";

  /** Rótulo de origem das coordenadas — prova de que o ponto veio do GPS do aparelho. */
  const gpsOriginLabel = (t: TestRecord): string => {
    if (!t.gps) return "";
    if (t.gpsSource) return t.gpsSource === "device" ? "GPS do aparelho" : "Digitada manualmente";
    return t.gps.accuracy != null ? "GPS do aparelho" : "Digitada manualmente";
  };

  const filtered = tests
    .filter((t) => (fArea === "all" ? true : t.areaId === fArea))
    .filter((t) => (fStation === "all" ? true : t.stationId === fStation))
    .filter((t) => (fResult === "all" ? true : t.result === fResult))
    .filter((t) => (fType === "all" ? true : t.type === fType))
    .filter((t) =>
      fSim === "real" ? !t.simulated : fSim === "sim" ? t.simulated === true : true
    )
    .filter((t) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        t.radioIssi.toLowerCase().includes(q) ||
        (t.notes ?? "").toLowerCase().includes(q) ||
        areaName(t.areaId).toLowerCase().includes(q) ||
        t.operator.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const exportCsv = () => {
    if (filtered.length === 0) {
      toast({ title: "Nada para exportar", description: "Nenhum teste no filtro atual." });
      return;
    }
    const header = [
      "Data/Hora",
      "Operador",
      "Tipo",
      "Área",
      "Estação-base",
      "ISSI",
      "Latitude",
      "Longitude",
      "Precisão GPS (m)",
      "Origem GPS",
      "RSSI DL (dBm)",
      "BER (%)",
      "MOS",
      "UL método",
      "UL latência (ms)",
      "UL RSSI BS (dBm)",
      "Resultado",
      "Simulação",
      "Observações",
    ];
    const rows = filtered.map((t) => [
      formatDateTime(t.createdAt),
      maskOps ? maskOperator(t.operator) : t.operator,
      TYPE_LABEL[t.type],
      areaName(t.areaId),
      stationName(t.stationId),
      t.radioIssi,
      t.gps?.lat.toFixed(6) ?? "",
      t.gps?.lng.toFixed(6) ?? "",
      t.gps?.accuracy ?? "",
      gpsOriginLabel(t),
      t.dl?.rssiDbm ?? "",
      t.dl?.berPercent ?? "",
      t.dl?.mos ?? "",
      t.ul ? UL_METHOD_LABEL[t.ul.method] : "",
      t.ul?.latencyMs ?? "",
      t.ul?.rssiDbm ?? "",
      RESULT_LABEL[t.result],
      t.simulated ? "Sim" : "Não",
      (t.notes ?? "").replace(/[\r\n;]+/g, " "),
    ]);
    const csv = [header, ...rows].map((r) => r.join(";")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `testes-tetra-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "CSV exportado", description: `${filtered.length} testes exportados.` });
  };

  const saveEdit = () => {
    if (!editing) return;
    const newResult =
      (document.getElementById("edit-result") as HTMLSelectElement | null)?.value ?? editing.result;
    updateTest(editing.id, {
      result: newResult as TestResult,
      notes:
        (document.getElementById("edit-notes") as HTMLTextAreaElement | null)?.value.trim() ||
        undefined,
    });
    setEditing(null);
    toast({ title: "Teste atualizado" });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Histórico de testes</CardTitle>
              <CardDescription>
                {filtered.length} de {tests.length} testes
              </CardDescription>
            </div>
            <Button variant="outline" onClick={exportCsv} className="h-11">
              <Download className="mr-2 h-4 w-4" />
              Exportar CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
            <Select value={fArea} onValueChange={setFArea}>
              <SelectTrigger className="h-11" aria-label="Filtrar por área">
                <SelectValue placeholder="Área" />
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
            <Select value={fStation} onValueChange={setFStation}>
              <SelectTrigger className="h-11" aria-label="Filtrar por estação">
                <SelectValue placeholder="Estação" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as estações</SelectItem>
                {stations.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={fResult} onValueChange={setFResult}>
              <SelectTrigger className="h-11" aria-label="Filtrar por resultado">
                <SelectValue placeholder="Resultado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os resultados</SelectItem>
                <SelectItem value="APROVADO">Aprovado</SelectItem>
                <SelectItem value="ATENCAO">Atenção</SelectItem>
                <SelectItem value="CRITICO">Crítico</SelectItem>
              </SelectContent>
            </Select>
            <Select value={fType} onValueChange={setFType}>
              <SelectTrigger className="h-11" aria-label="Filtrar por tipo">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                <SelectItem value="DL">Downlink</SelectItem>
                <SelectItem value="UL">Uplink</SelectItem>
                <SelectItem value="DL_UL">DL + UL</SelectItem>
              </SelectContent>
            </Select>
            <Select value={fSim} onValueChange={setFSim}>
              <SelectTrigger className="h-11" aria-label="Filtrar por simulação">
                <SelectValue placeholder="Reais/Simulações" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Reais + simulações</SelectItem>
                <SelectItem value="real">Somente reais</SelectItem>
                <SelectItem value="sim">Somente simulações</SelectItem>
              </SelectContent>
            </Select>
            <Input
              id="history-search"
              name="history-search"
              aria-label="Buscar testes por ISSI, área, estação ou notas"
              placeholder="Buscar ISSI, área, notas…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11"
            />
          </div>

          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum teste encontrado com os filtros atuais.
            </p>
          ) : (
            <div className="max-h-[32rem] overflow-y-auto rounded-lg border">
              <Table>
                <TableHeader className="sticky top-0 bg-background">
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Área</TableHead>
                    <TableHead className="hidden md:table-cell">Estação</TableHead>
                    <TableHead>ISSI</TableHead>
                    <TableHead className="hidden sm:table-cell">RSSI DL</TableHead>
                    <TableHead className="hidden lg:table-cell">DL / UL</TableHead>
                    <TableHead>Resultado</TableHead>
                    <TableHead className="w-20 text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDateTime(t.createdAt)}
                      </TableCell>
                      <TableCell className="max-w-32 truncate font-medium">
                        {areaName(t.areaId)}
                      </TableCell>
                      <TableCell className="hidden max-w-40 truncate md:table-cell">
                        {stationName(t.stationId)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{t.radioIssi}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {t.dl ? `${t.dl.rssiDbm} dBm` : "—"}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div className="flex gap-1">
                          {t.dl && <QualityBadge quality={evaluateDl(t.dl, thresholds)} />}
                          {t.ul && <QualityBadge quality={evaluateUl(t.ul, thresholds)} />}
                          {!t.dl && !t.ul && <span>—</span>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          <ResultBadge result={t.result} />
                          {t.simulated && (
                            <span
                              className="rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              title="Teste de simulação/treino — fora de relatórios e do painel"
                            >
                              Treino
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditing(t)}
                            aria-label={`Editar teste ${t.radioIssi}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDelete(t)}
                            aria-label={`Excluir teste ${t.radioIssi}`}
                          >
                            <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog edição */}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar teste</DialogTitle>
            <DialogDescription>
              {editing ? `${areaName(editing.areaId)} · ISSI ${editing.radioIssi}` : ""}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-result">Resultado (validação manual)</Label>
                <select
                  id="edit-result"
                  defaultValue={editing.result}
                  className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {(["APROVADO", "ATENCAO", "CRITICO"] as const).map((r) => (
                    <option key={r} value={r}>
                      {RESULT_LABEL[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-notes">Observações</Label>
                <Textarea
                  id="edit-notes"
                  defaultValue={editing.notes ?? ""}
                  rows={3}
                  placeholder="Observações do ponto medido"
                />
              </div>
              <Button onClick={saveEdit} className="w-full h-11">
                Salvar alterações
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmação de exclusão */}
      <AlertDialog open={!!confirmDelete} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir teste?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDelete
                ? `Teste de ${formatDateTime(confirmDelete.createdAt)} — ${areaName(confirmDelete.areaId)} — ISSI ${confirmDelete.radioIssi}. Esta ação não pode ser desfeita.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className={cn("bg-red-600 hover:bg-red-700")}
              onClick={() => {
                if (confirmDelete) deleteTest(confirmDelete.id);
                setConfirmDelete(null);
                toast({ title: "Teste excluído" });
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
