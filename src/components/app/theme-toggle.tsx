"use client";

// ---------------------------------------------------------------------------
// Alternador de tema claro / modo black. Os dois ícones são renderizados
// sempre e o CSS decide qual aparece (dark:hidden), evitando divergência
// entre servidor e cliente durante a hidratação.
// ---------------------------------------------------------------------------
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useThemeStore } from "@/lib/theme";

export function ThemeToggle() {
  const toggle = useThemeStore((s) => s.toggle);

  return (
    <Button
      variant="outline"
      size="icon"
      className="h-10 w-10 shrink-0"
      onClick={toggle}
      aria-label="Alternar entre tema claro e modo black"
      title="Tema claro / modo black"
    >
      <Sun className="h-5 w-5 dark:hidden" aria-hidden="true" />
      <Moon className="hidden h-5 w-5 dark:block" aria-hidden="true" />
    </Button>
  );
}
