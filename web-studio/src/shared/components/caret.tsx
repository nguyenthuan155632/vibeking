/** The small filled triangle that marks a control opening a menu. */
export function Caret() {
  return (
    <svg
      viewBox="0 0 8 6"
      fill="currentColor"
      aria-hidden="true"
      className="hidden h-[5px] w-[7px] shrink-0 sm:block"
    >
      <path d="M0 0h8L4 6z" />
    </svg>
  )
}
