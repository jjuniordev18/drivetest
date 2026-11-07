"use client"

import * as React from "react"
import * as LabelPrimitive from "@radix-ui/react-label"

import { cn } from "@/lib/utils"

function Label({
  className,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

/**
 * Texto de rótulo para widgets que NÃO são campos de formulário:
 * slider com `role="slider"`, `role="tablist"`, grupos de ações.
 *
 * Nesses casos um `<label>` é a tag errada: `for` não pode apontar para
 * um `<span>` (slider) nem para uma tablist, e um `<label>` sem `for` e
 * sem campo aninhado é sinalizado pelo Chrome ("No label associated with
 * a form field"). O texto vira `<span>` e a associação é feita por
 * `aria-label` / `aria-labelledby`.
 */
function LabelText({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="label-text"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none",
        className
      )}
      {...props}
    />
  )
}

export { Label, LabelText }
