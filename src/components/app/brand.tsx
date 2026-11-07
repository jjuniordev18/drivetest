// ---------------------------------------------------------------------------
// Marca gráfica ALDAK — ondas de sinal radiando de um ponto (símbolo da
// comunicação crítica), conforme a identidade visual da Aldak Tecnologia.
// Herda a cor do texto via `currentColor`.
// ---------------------------------------------------------------------------
export function AldakMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="7.6" cy="16.4" r="2.4" fill="currentColor" />
      <path
        d="M7.6 11.4 A5 5 0 0 1 12.6 16.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M7.6 7.4 A9 9 0 0 1 16.6 16.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M7.6 3.4 A13 13 0 0 1 20.6 16.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
