import type { LiveContextMount, LiveMountStatus } from './model'
import { isWithinRoot, normalizeVibeUri, parentVibeUri } from './uri'

export const mountStatusStyles: Record<
  LiveMountStatus,
  { icon: string; badge: string }
> = {
  VALID: {
    icon: 'text-success',
    badge: 'bg-success/10 text-success',
  },
  REVIEW: {
    icon: 'text-warning',
    badge: 'bg-warning/10 text-warning',
  },
  INVALID: {
    icon: 'text-destructive',
    badge: 'bg-destructive/10 text-destructive',
  },
  REMOVED: {
    icon: 'text-destructive',
    badge: 'bg-destructive/10 text-destructive',
  },
  UNKNOWN: {
    icon: 'text-muted-foreground',
    badge: 'bg-muted text-muted-foreground',
  },
}

export function getLiveMountStatus(mount: LiveContextMount): LiveMountStatus {
  const status = mount.status
  return status && Object.hasOwn(mountStatusStyles, status) ? status : 'UNKNOWN'
}

export function getAbnormalMountDirectories(
  mounts: ReadonlyMap<string, LiveContextMount>,
  rootUri: string,
): Set<string> {
  const root = normalizeVibeUri(rootUri)
  const directories = new Set<string>()
  for (const [uri, mount] of mounts) {
    if (getLiveMountStatus(mount) === 'VALID' || !isWithinRoot(uri, root)) {
      continue
    }
    let parent = parentVibeUri(uri)
    while (isWithinRoot(parent, root)) {
      if (directories.has(parent)) break
      directories.add(parent)
      if (parent === root) break
      parent = parentVibeUri(parent)
    }
  }
  return directories
}
