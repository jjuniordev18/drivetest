import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Baixa um arquivo gerado no cliente.
 *
 * Usa o padrão que funciona em Firefox e Safari/iOS: o <a> precisa estar no
 * documento no momento do clique e a Object URL só pode ser revogada depois
 * que o navegador started o download. Revogar no mesmo tick (o padrão antigo
 * aqui) fazia o download falhar silenciosamente — exatamente o navegador usado
 * em campo.
 */
export function downloadBlob(content: BlobPart, type: string, filename: string) {
  if (typeof document === "undefined") return;
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
