import { describe, expect, it } from 'vitest'

import type { RemoteSourceOptionState } from '#/features/workbench/resources/lib/resource-source-strategy'
import {
  buildRemoteSourceRequestOptions,
  getRemoteResourceCapabilities,
} from '#/features/workbench/resources/lib/resource-source-strategy'

const DEFAULT_STATE: RemoteSourceOptionState = {
  git: {
    authMode: 'public',
    refMode: 'branch',
    refValue: '',
    supportsHttpAuth: false,
    token: '',
    username: 'oauth2',
  },
  watchEnabled: false,
  web: {
    allowExternalLinks: false,
    depth: '1',
    excludePaths: '',
    includePaths: '',
    maxPages: '50',
    mode: 'auto',
    skipDownloadLinks: true,
  },
}

describe('remote resource source strategy', () => {
  it('declares Git as a watchable source with native options', () => {
    expect(getRemoteResourceCapabilities('git')).toEqual({
      exactDestination: false,
      nativeOptions: true,
      watch: true,
    })
    expect(buildRemoteSourceRequestOptions('git', DEFAULT_STATE)).toEqual({
      args: {},
    })
  })

  it('forwards recursive web limits for server validation', () => {
    const state: RemoteSourceOptionState = {
      ...DEFAULT_STATE,
      web: {
        ...DEFAULT_STATE.web,
        depth: '-1',
        mode: 'recursive',
      },
    }

    expect(buildRemoteSourceRequestOptions('webPage', state)).toEqual({
      args: {
        allow_external_links: false,
        depth: -1,
        exclude_paths: undefined,
        include_paths: undefined,
        max_pages: 50,
        site: false,
        skip_download_links: true,
      },
    })
  })

  it('builds site filters as top-level comma-delimited patterns', () => {
    const state: RemoteSourceOptionState = {
      ...DEFAULT_STATE,
      web: {
        ...DEFAULT_STATE.web,
        excludePaths: '/archive\n/private',
        includePaths: '/docs, /zh/',
        mode: 'site',
      },
    }

    expect(buildRemoteSourceRequestOptions('webPage', state)).toEqual({
      args: {
        max_pages: 50,
        site: true,
      },
      exclude: '/archive,/private',
      include: '/docs,/zh/',
    })
  })

  it('does not build token authentication for a non-HTTPS Git source', () => {
    const state: RemoteSourceOptionState = {
      ...DEFAULT_STATE,
      git: {
        ...DEFAULT_STATE.git,
        authMode: 'token',
        token: 'secret-token',
      },
    }

    expect(buildRemoteSourceRequestOptions('git', state)).toEqual({ args: {} })
  })
})
