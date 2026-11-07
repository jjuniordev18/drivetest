import * as React from "react"

const MOBILE_BREAKPOINT = 768

const MOBILE_QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

/**
 * Assina a mudança da media query.
 *
 * `matchMedia` só dispara "change" quando o resultado da consulta muda
 * (ou seja, quando a largura CRUZA o breakpoint) — exatamente os momentos
 * em que o valor retornado por `getSnapshot` muda.
 */
function subscribe(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {}
  const mql = window.matchMedia(MOBILE_QUERY)
  mql.addEventListener("change", onStoreChange)
  return () => mql.removeEventListener("change", onStoreChange)
}

/** Estado atual: é mobile? */
function getSnapshot() {
  if (typeof window === "undefined") return false
  return window.innerWidth < MOBILE_BREAKPOINT
}

/**
 * `useSyncExternalStore` em vez de `useState` + `useEffect`:
 *
 *  - o valor inicial vem da Store durante a renderização (sem cascading
 *    render nem o setState síncrono dentro de efeito, que a regra
 *    `react-hooks/set-state-in-effect` proíbe);
 *  - durante a hidratação o React usa `getServerSnapshot`, que devolve
 *    `false` — igual ao servidor, sem hydration mismatch;
 *  - a assinatura é feita no mundo externo (matchMedia), que é de onde o
 *    valor realmente vem.
 */
export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, getSnapshot, () => false)
}
