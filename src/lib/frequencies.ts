// ---------------------------------------------------------------------------
// Frequências TETRA — banda 380–400 MHz (duplex spacing 10 MHz).
//
// Os atalhos abaixo são presets de BANDA DE OPERAÇÃO, lidos da etiqueta do
// equipamento no momento da coleta. A banda real de cada torre é ajustável
// na tela de Estações, porque varia por operação e por alocação do cliente.
// ---------------------------------------------------------------------------

export interface FreqPreset {
  id: string;
  equipment: string;
  freqRx: string;
  freqTx: string;
}

export const TETRA_FREQ_PRESETS: FreqPreset[] = [
  {
    id: "bs421",
    equipment: "BS421 Base Station",
    freqRx: "380–385 MHz",
    freqTx: "390–395 MHz",
  },
  {
    id: "bs422",
    equipment: "BS422 Outdoor",
    freqRx: "382–387 MHz",
    freqTx: "392–397 MHz",
  },
];

/** Monta o resumo de frequências de uma estação (para popup, formulário etc.). */
export function stationFreqParts(s: {
  freqRx?: string;
  freqTx?: string;
  carrierMHz?: number;
}): string[] {
  return [
    s.freqRx ? `RX (UL) ${s.freqRx}` : "",
    s.freqTx ? `TX (DL) ${s.freqTx}` : "",
    typeof s.carrierMHz === "number" ? `Portadora ${s.carrierMHz} MHz` : "",
  ].filter(Boolean);
}
