"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { Plus, RadioTower, MapPin } from "lucide-react";
import { useAppStore } from "@/lib/store";

// ---------------------------------------------------------------------------
// Cadastro manual inline: permite criar estação-base ou área operacional
// na hora da coleta, sem precisar sair do formulário (ou do modo contínuo).
// ---------------------------------------------------------------------------

export function InlineStationCreate({
  onCreated,
}: {
  onCreated?: (id: string) => void;
}) {
  const addStation = useAppStore((s) => s.addStation);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [carrier, setCarrier] = useState("");

  const save = () => {
    if (!name.trim()) {
      toast({
        title: "Informe o nome da estação-base",
        variant: "destructive",
      });
      return;
    }
    const carrierNum = carrier.trim() ? parseFloat(carrier.replace(",", ".")) : undefined;
    const id = addStation({
      name: name.trim(),
      location: location.trim() || undefined,
      carrierMHz:
        carrierNum !== undefined && !Number.isNaN(carrierNum) ? carrierNum : undefined,
    });
    toast({
      title: "Estação-base cadastrada",
      description: `${name.trim()} já disponível para seleção.`,
    });
    setOpen(false);
    setName("");
    setLocation("");
    setCarrier("");
    onCreated?.(id);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 shrink-0"
          aria-label="Cadastrar nova estação-base"
          title="Cadastrar nova estação-base"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RadioTower className="h-4 w-4 text-aldak-blue" />
            Nova estação-base
          </DialogTitle>
          <DialogDescription>
            Cadastro manual no momento da coleta. Depois também pode ser editada em
            Configurações.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ns-name">Nome / identificação *</Label>
            <Input
              id="ns-name"
              placeholder="Ex.: BS-04 — Britadeira Norte"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ns-location">Localização / referência</Label>
            <Input
              id="ns-location"
              placeholder="Ex.: topo da pilha de estéril"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ns-carrier">Portadora (MHz)</Label>
            <Input
              id="ns-carrier"
              inputMode="decimal"
              placeholder="Ex.: 410.225"
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={save}>Cadastrar e selecionar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function InlineAreaCreate({
  onCreated,
}: {
  onCreated?: (id: string) => void;
}) {
  const addArea = useAppStore((s) => s.addArea);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  const save = () => {
    if (!name.trim()) {
      toast({
        title: "Informe o nome da área",
        variant: "destructive",
      });
      return;
    }
    const id = addArea(name.trim());
    toast({
      title: "Área operacional cadastrada",
      description: `${name.trim()} já disponível para seleção.`,
    });
    setOpen(false);
    setName("");
    onCreated?.(id);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 shrink-0"
          aria-label="Cadastrar nova área operacional"
          title="Cadastrar nova área operacional"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-aldak-blue" />
            Nova área operacional
          </DialogTitle>
          <DialogDescription>
            Exemplos: pítores, planta, pátio, rampa de acesso, barragem, oficina.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="na-name">Nome da área *</Label>
            <Input
              id="na-name"
              placeholder="Ex.: Rampa de acesso Norte"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
              }}
            />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={save}>Cadastrar e selecionar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
