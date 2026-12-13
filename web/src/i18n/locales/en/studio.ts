const studio = {
  credentialStorage: {
    sessionOnly:
      'This browser cannot save the connection, so it is lost when you close the page.',
    startError:
      'The saved keys could not be read. Open this page on localhost or over HTTPS and allow storage.',
    saveError:
      'The key was not saved. Keep the page open, allow storage and save again.',
  },
  managementKey: {
    title: 'Configure management access',
    description:
      'Add a Root API Key or Account Admin API Key for this service. Your current User API Key and workbench identity will be preserved.',
    label: 'Management API Key',
    scopeHint:
      'Root manages all Accounts. An Account Admin manages only the Account its key belongs to.',
    submit: 'Verify and enter management',
    verifying: 'Verifying…',
    notAdmin:
      'This is a regular User API Key. Enter a Root or Account Admin API Key.',
    identityMissing:
      'The service did not return the Account this administrator manages.',
    invalidService:
      'The address did not return a valid VibeKing service response.',
  },
  userKey: {
    title: 'Configure User API Key',
    description:
      'Add a User to the current connection and Account without configuring the service again.',
    hint: 'User ID is detected automatically. Existing User API Keys remain saved on this device for switching later.',
    rootKey: 'Enter a User API Key here, not a Root API Key.',
    accountMismatch:
      'This API Key belongs to another Account. Configure it under its corresponding connection.',
    identityMissing:
      'The service did not return a valid Account and User ID to verify this identity.',
    saved: 'Saved and switched to {{user}}',
  },
  duration: { milliseconds: '{{value}}ms', seconds: '{{value}}s' },
  errors: {
    requestInvalid: 'The request is invalid. Check your input and try again.',
    authenticationFailed:
      'The API Key is missing or invalid. Check your connection credentials.',
    permissionDenied: 'You do not have permission to perform this action.',
    resourceNotFound:
      'The requested file was not found. Refresh and try again.',
    requestConflict:
      'The file has changed or already exists. Refresh and try again.',
    payloadTooLarge: 'The upload is too large. Reduce its size and try again.',
    rateLimited: 'Too many requests. Wait a moment and try again.',
    serviceUnavailable:
      'The service could not complete the request. Try again later.',
    requestTimedOut:
      'The request timed out. Check the connection and try again.',
    networkFailed:
      'Cannot connect to the service. Check the service address and network.',
    details: 'Technical details',
    imageLoadFailed: 'Image failed to load',
    invalidMessage: '{{location}}: invalid message',
    sessionMessages: 'Conversation messages',
    messageLocation: '{{location}}, message {{index}}',
    invalidJsonl: '{{archiveId}}: expected JSONL content',
    archiveLine: '{{archiveId}}: line {{index}}',
    invalidJson: '{{location}}: invalid JSON',
    clipboardUnavailable: 'Clipboard is unavailable',
    clipboardFailed: 'Clipboard copy failed',
    missingServerUrl: 'Missing server URL',
    invalidServerUrl: 'Invalid server URL',
    restartTimeout: 'Restart timed out',
    modelResponseUnavailable: 'Model configuration response is unavailable',
    invalidTaskResponse: 'Invalid job response',
    invalidDirectoryResponse: 'Invalid fs/ls response',
    emptyBlob: 'empty blob',
    invalidSvg: 'Mermaid returned invalid SVG markup.',
    invalidConfigObject: 'vk.conf must contain a JSON object',
    configUpdateFailed: 'Could not update vk.conf',
    waitUsage: 'Usage: /wait [--timeout seconds]',
    unknown: 'Unknown error',
    requestFailed: 'VibeKing request failed',
    sessionUriMissing: 'Conversation URI is missing',
    invalidFlag: 'Invalid --{{key}}: {{value}}',
    missingApiKeyHint: 'Please go to Settings and set X-API-Key.',
    httpStatus: 'Request failed with status {{status}}',
    truncated: '... (truncated, {{count}} chars total)',
  },
  codeEditor: {
    completions: 'Completions',
    foldedLines: 'Folded lines',
    unfoldedLines: 'Unfolded lines',
    to: 'to',
    foldedCode: 'folded code',
    unfold: 'unfold',
    foldLine: 'Fold line',
    unfoldLine: 'Unfold line',
    selectionDeleted: 'Selection deleted',
    controlCharacter: 'Control character',
    find: 'Find',
    replaceInput: 'Replace',
    next: 'next',
    previous: 'previous',
    selectAll: 'all',
    matchCase: 'match case',
    regexp: 'regexp',
    wholeWord: 'by word',
    replace: 'replace',
    replaceAll: 'replace all',
    close: 'close',
    goToLine: 'Go to line',
    go: 'go',
    currentMatch: 'current match',
    onLine: 'on line',
    replacedOnLine: 'replaced match on line $',
    replacedMatches: 'replaced $ matches',
  },
  profiles: {
    managementHint:
      'An owner key manages every account, an admin key only its own.',
    back: 'All servers',
    editorHint: 'The server is checked before anything is saved.',
    addressOnlyHint: 'This server needs no key, only its address.',
    saveActivate: 'Save and use',
    notFound: 'This server is no longer saved.',
    connectionChanged: 'You switched servers. Choose the user again.',
    identityPending: 'Identity unconfirmed',
    typeHint:
      'Select the service type for this profile. Save to apply changes to the active connection.',
    title: 'Servers',
    hint: 'VibeKing talks to one server at a time.',
    add: 'Add a server',
    edit: 'Edit',
    delete: 'Delete',
    activate: 'Use',
    active: 'In use',
    name: 'Name',
    save: 'Save',
    cancel: 'Cancel',
    saveHint: 'A new server is saved but not used until you choose it.',
    invalidUrl:
      'Enter an address that starts with http:// or https:// and holds no password.',
    deleteConfirm: 'Forget “{{name}}”?',
    fields: {
      baseUrl: 'Server address',
      apiKey: 'User key',
      adminApiKey: 'Admin key (optional)',
      accountId: 'Account',
      userId: 'User',
    },
  },

  processingTasks: 'Jobs',
  backToFiles: 'Back to files',
  showOverview: 'Show statistics and queues',
  hideOverview: 'Hide statistics and queues',

  watchesReadDescription: 'Sources that are read again on a schedule.',
  watchesReadEmpty: 'No source you can see is synced.',
  statistics: 'Statistics',
  listingLimit: 'This view shows up to 500 entries.',
  directory: 'Your folder',
  memories: 'Memories',
  domains: {
    workspace: 'App',
    extensions: 'More',
    management: 'Server settings',
  },
  providers: {
    opensource: 'local',
    unknown: 'unknown server',
    checking: 'connecting…',
  },
  auto: 'Detect automatically',
  connectionSettings: 'Connection',
  loading: 'Loading…',
  empty: 'This directory is empty.',
  selectFile: 'Select a file to preview its content.',
  spaces: 'Directory scope',
  personal: 'Yours',
  shared: 'Shared files',
  back: 'Back',
  readOnly: 'You can look around but not change anything here.',
  directoryDescription: 'Your own files and those shared with you.',
  directoryError:
    'Could not open this directory. It may be missing or inaccessible to your identity.',
  states: {
    trustedCredentialRequired: {
      title: 'A key is missing',
      description:
        'Enter the owner key of this server in the connection settings.',
    },
    checking: {
      title: 'One moment',
      description: 'Checking the server…',
    },
    connectionFailed: {
      title: 'The server does not answer',
      description: 'Check that it runs and that its address is right.',
    },
    managementRequired: {
      title: 'Not allowed here',
      description: 'This page needs an admin key.',
    },
    unknownProvider: {
      title: 'Check the address',
      description: 'The address is not a valid http:// or https:// address.',
    },
  },
} as const
export default studio
