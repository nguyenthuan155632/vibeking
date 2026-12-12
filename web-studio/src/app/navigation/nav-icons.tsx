import type { ReactNode } from 'react'

/** The menu icon set: 24-unit line drawings that follow the text colour. */
function navIcon(children: ReactNode) {
  return function NavIcon() {
    return (
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    )
  }
}

export const OverviewIcon = navIcon(
  <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
)
export const LibraryIcon = navIcon(
  <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
)
export const SearchIcon = navIcon(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </>,
)
export const SkillsIcon = navIcon(
  <path d="M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7z" />,
)
export const ConversationsIcon = navIcon(
  <>
    <path d="M4 5h12v9H8l-4 3z" />
    <path d="M16 9h4v9l-3-2h-7v-2" />
  </>,
)
export const LessonsIcon = navIcon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>,
)
export const CallsIcon = navIcon(
  <>
    <rect x="4" y="3" width="16" height="18" rx="2" />
    <path d="M8 8h8M8 12h8M8 16h5" />
  </>,
)
export const JobsIcon = navIcon(
  <path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9" />,
)
export const AutoSyncIcon = navIcon(
  <>
    <path d="M20 12a8 8 0 1 1-3-6.2M20 4v4h-4" />
    <path d="M12 8v4l2.5 2" />
  </>,
)
export const HealthIcon = navIcon(<path d="M3 12h4l3-7 4 14 3-7h4" />)
export const ServerSettingsIcon = navIcon(
  <>
    <path d="M4 6h6M14 6h6M4 12h10M18 12h2M4 18h4M12 18h8" />
    <circle cx="12" cy="6" r="2" />
    <circle cx="16" cy="12" r="2" />
    <circle cx="10" cy="18" r="2" />
  </>,
)
