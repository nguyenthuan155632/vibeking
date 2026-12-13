const activity = {
  sessions: {
    threadList: {
      title: 'Conversations',
      backToList: 'All conversations',
      count: '{{count}} total',
      filter: 'Filter by name or ID',
      noMatch: 'No conversation matches this filter.',
      groups: {
        today: 'Today',
        yesterday: 'Yesterday',
        earlier: 'Earlier',
      },
      loading: 'Loading conversations…',
      loadFailed: 'Could not load the conversations',
      retry: 'Try again',
      emptyTitle: 'Nothing saved yet',
      emptyDescription:
        'Conversations from Claude Code and Cursor appear here once they are saved.',
      deleteSession: 'Delete “{{title}}”',
      deleteConfirmTitle: 'Delete this conversation?',
      deleteConfirmDescription:
        '“{{title}}” and all its messages will be removed for good.',
      cancel: 'Keep it',
      confirmDelete: 'Delete',
      deleting: 'Deleting…',
      deleteSuccess: 'Conversation deleted',
      deleteFailed: 'Could not delete the conversation: {{error}}',
    },
    chat: {
      caption: 'Conversation',
      copyId: 'Copy conversation ID',
      idCopied: 'ID copied',
      emptyReadDescription: 'This conversation has no messages.',
      historyLoadFailed: 'Could not load the messages: {{error}}',
      copy: 'Copy',
      thinking: 'Thinking…',
      generating: 'Writing',
      reasoning: 'Thought process',
      iteration: 'Round {{count}}',
      toolInput: 'Sent',
      toolResult: 'Received',
      loadMoreRefs: 'Show {{count}} more ({{remaining}} left)',
      relativeTime: {
        justNow: 'Just now',
        minutesAgo: '{{count}} minute ago',
        minutesAgo_other: '{{count}} minutes ago',
        hoursAgo: '{{count}} hour ago',
        hoursAgo_other: '{{count}} hours ago',
        daysAgo: '{{count}} day ago',
        daysAgo_other: '{{count}} days ago',
      },
      toolStatus: {
        completed: 'Done',
        failed: 'Failed',
        running: 'Running…',
      },
    },
    impact: {
      title: 'What was learned',
      open: 'See what was learned from this conversation',
      description: 'Memory changes: {{changes}} · saves: {{commits}}',
      kinds: {
        add: 'New',
        update: 'Changed',
        delete: 'Removed',
      },
      allTypes: 'All',
      filterByType: 'Filter by kind of memory',
      before: 'Before',
      after: 'After',
      addedContent: 'New text',
      deletedContent: 'Removed text',
      emptyContent: 'No text',
      loading: 'Loading the changes…',
      loadFailed: 'Could not load the changes',
      retry: 'Try again',
      empty: 'Nothing new was learned from this conversation.',
      viewExperienceImpact: 'See where this lesson was used',
    },
    empty: {
      title: 'Pick a conversation',
      description: 'Its messages open here.',
    },
  },
  filesystem: {
    copyUri: 'Copy the address',
    copied: 'Address copied',
    copyFailed: 'Copy failed',
    resizeContext: 'Change the width of the library',
    resizeAction: 'Change the width of the terminal',
    readFailed: 'Could not read {{uri}}',
    resourceActionsMenu: 'More actions',
    transferResource: {
      copyButton: 'Copy',
      moveButton: 'Move or rename',
      copyTitle: 'Copy',
      moveTitle: 'Move or rename',
      copyDescription:
        'The original stays where it is. The search index follows in the background.',
      moveDescription:
        'The old address stops working. The search index and auto-sync follow in the background.',
      sourceLabel: 'From',
      targetLabel: 'To',
      targetPlaceholder: 'vibe://resources/',
      targetHint:
        'Choose an address inside vibe://resources/ that is not taken.',
      cancel: 'Cancel',
      copyConfirm: 'Copy',
      moveConfirm: 'Move',
      submitting: 'Working…',
      copied: 'Copied. The search index is being updated.',
      moved: 'Moved. The search index is being updated.',
      copyFailed: 'Could not copy',
      moveFailed: 'Could not move',
    },
    deleteResource: {
      button: 'Delete',
      title: 'Delete this for good?',
      fileDescription:
        'The file leaves the library and the search index, and its auto-sync stops. There is no undo.',
      directoryDescription:
        'The folder and everything in it leave the library and the search index, and their auto-sync stops. There is no undo.',
      confirmationLabel: 'Type the address above to confirm',
      cancel: 'Keep it',
      confirm: 'Delete',
      deleting: 'Deleting…',
      deleted: 'Deleted',
      deletedIndexFailed:
        'Deleted, but the search index was not updated. Reindex to fix it.',
      failed: 'Could not delete',
    },
    tabs: {
      terminal: 'terminal',
    },
    actionPanel: {
      collapse: 'Hide the terminal',
      expand: 'Show the terminal',
    },
    addResource: {
      title: 'Add files',
      description: 'The new files appear in the library when they are ready.',
      submitted: 'VibeKing is adding the files',
    },
    explorer: {
      title: 'Library',
      addResource: 'Add files',
      abstractLevel: 'L0',
      collapseDirectory: 'Collapse {{name}}',
      empty: 'empty',
      expandDirectory: 'Expand {{name}}',
      loading: 'loading',
      overviewLevel: 'L1',
      search: 'Search the library',
      refresh: 'Refresh the library',
      namespaces: {
        agent: 'Shared skills and tools',
        user: 'What VibeKing remembers for you',
        resources: 'Files and repositories you added',
        system: 'Built-in files',
      },
    },
    terminal: {
      header: 'Terminal',
      history: 'Command history',
      historyTitle: 'Command history',
      historyDescription: 'What you ran in this browser.',
      clearHistory: 'Clear',
      noHistory: 'Nothing run yet',
      welcomeTitle: 'Terminal connected to the library',
      welcomeBody:
        'Run /status, /ls, /find, /search, /read, /write, or /add-file. Use --uri vibe://resources/... to limit a search to a directory.',
      scopeLabel: 'in {{uri}}',
      globalScope: 'everywhere',
      opened: 'Opened',
      onlineTitle: 'The server is up',
      onlineBody: '{{count}} items at the top of the library.',
      lsBody: '{{count}} items in {{uri}}.',
      fileEmpty: 'The file is empty.',
      searchUsage: 'Usage: {{name}} <query> [--uri vibe://resources/...]',
      searchScopeLine: 'Searched in {{scope}}',
      patternUsage:
        'Usage: {{name}} <pattern> [--uri vibe://...] [--node-limit n]',
      patternHits: '{{count}} matches in {{uri}}.',
      helpParameters: 'Parameters',
      parameterName: 'Parameter',
      parameterRequired: 'Required',
      parameterDescription: 'Description',
      parameterDefault: 'Default',
      parameterTypes: {
        Text: 'Text',
        URI: 'URI',
        Number: 'Number',
        Boolean: 'Boolean',
      },
      yes: 'Yes',
      no: 'No',
      helpExamples: 'Examples',
      helpSubcommands: 'Subcommands',
      noParameters: 'No parameters',
      currentScopeAction: 'Search this folder only',
      readUsage: 'Usage: /read vibe://resources/...',
      enterUri: 'Enter an address that starts with vibe://',
      hits: 'Found {{resources}} files, {{memories}} memories and {{skills}} skills.',
      resourceProcessing: 'Started. Job {{taskId}}',
      resourceCompleted: 'Added. Opened {{uri}}.',
      resourceFailed: 'The files were not added.',
      resourceTaskFailed: 'Could not add the files: {{reason}}\nJob {{taskId}}',
      backgroundTaskFailed: 'The job failed: {{reason}}\nJob {{taskId}}',
      resourceStillProcessing:
        'Still working. Follow it on the Jobs page. Job {{taskId}}',
      viewResourceTask: 'Open the job',
      taskCompleted: 'The job is done',
      taskCompletedHint: 'Open the result.',
      viewResult: 'Open the result',
      taskDetails: {
        taskId: 'Job ID:',
        rootUri: 'Root URI:',
        uri: 'URI:',
        name: 'Name:',
        auxiliaryFiles: 'Auxiliary files:',
      },
      sessionUsage:
        'Usage: /session [current|list|create|switch|get|context|messages|archive|commit|message|tool-results|tool-result|tool-search|delete] ...',
      sessionDeleteUsage: 'Usage: /session delete <session_id>',
      sessionMissing: 'No conversation is active. Create one or pass its ID.',
      sessionCurrentBody: 'Active conversation: {{id}}',
      sessionListBody: '{{count}} conversations.',
      sessionCreatedBody: 'Created conversation {{id}}',
      sessionSwitchedBody: 'Switched to conversation {{id}}',
      sessionDeletedBody: 'Deleted conversation {{id}}',
      sessionMessageAddedBody: 'Added a message to conversation {{id}}.',
      unknownCommand: 'No such command. Type / to see all of them.',
      addMemoryUsage:
        'Usage: /add-memory "memory content" [--session-id <session ID>]',
      addMemorySubmitted: 'Saved. VibeKing is turning it into a memory.',
      memoryCompleted: 'The memory from conversation {{id}} is ready.',
      skillCompleted: 'The skill is ready. See the Skills page.',
      addSkillUsage:
        'Usage: /add-skill <Git URL> [-p vibe://agent/skills]. Upload local files on the Skills page.',
      addResourceUsage:
        'Usage: /add-resource <URL> [--to <URI>|--parent <URI>] [--args <JSON>] [--reason <text>]. Use Add Resource above the file tree for visual import.',
      mkdirUsage: 'Usage: /mkdir <vibe://URI> [--description "text"]',
      mvUsage: 'Usage: /mv <source vibe://URI> <target vibe://URI>',
      cpUsage:
        'Usage: /cp <source vibe://URI> <target vibe://URI> [-r|--recursive]',
      mkdirCreated: 'Created directory: {{uri}}',
      mvCompleted: 'Moved: {{from}} → {{to}}',
      cpCompleted: 'Copied: {{from}} → {{to}}',
      rmUsage:
        'Usage: /rm <vibe://URI> [-r|--recursive]. An explicit target is required.',
      rmConfirm: 'Delete {{uri}}? There is no undo.',
      rmConfirmRecursive:
        'Delete {{uri}} and everything in it? There is no undo.',
      rmCancelled: 'Nothing was deleted',
      rmDeleted: 'Deleted: {{uri}}',
      writeUsage:
        'Usage: /write <URI> --content "text" [--mode replace|append|create] [--wait]',
      waitUsage: 'Usage: /wait (the current open-source API takes no timeout)',
      addSkillSubmitted: 'VibeKing is adding the skill. See the Skills page.',
      commandFailed: 'The command failed',
      run: 'Run',
      running: 'Running…',
      placeholder: 'Type / for commands, e.g. /status',
      inputHint: '/ commands · ↑↓ select · enter run',
      suggestionsTitle: 'Command suggestions',
      suggestionsHint: '↑↓ select · Tab complete · Enter run',
      paletteGroups: {
        core: 'Most used',
        filesystem: 'Library',
        search: 'Search',
        status: 'Server',
        history: 'Recent',
        resource: 'Addresses',
        subcommand: 'Conversations',
      },
      quickStart: {
        title: 'quick start',
        heading: 'VibeKing',
        description: 'Type a command to work with the library',
        addResource: {
          title: 'Add a file',
          command: '/add-resource',
          code: 'Bring in files, a folder, a web page or a Git repository',
        },
        addSkill: {
          title: 'Add a skill',
          command: '/add-skill',
          code: 'Install a skill from a Git repository',
        },
        addMemory: {
          title: 'Add memory',
          command: '/add-memory',
          code: 'Write down something worth remembering',
        },
        find: {
          title: 'Find related context',
          command: 'vk find "What is VibeKing useful for?"',
          code: 'Search files, memories and skills from this folder',
        },
        compile: {
          title: 'Write a report',
          command: '/compile',
          code: 'Choose source and output directories plus a Skill',
        },
      },
      commandGroups: {
        core: 'Most used',
        filesystem: 'Library',
        search: 'Search and summaries',
        status: 'Server',
        resource: 'Addresses',
        history: 'History',
      },
      commandParameters: {
        compileFrom: {
          name: '--from <source directory>',
          description:
            'Required. A vibe:// source path; repeat for multiple sources.',
        },
        compileTo: {
          name: '--to <output directory>',
          description: 'Required. The vibe:// directory for the report.',
        },
        compileSkill: {
          name: '--skill <Skill URI>',
          description:
            'Required. An installed skill used to organize the sources.',
        },
        skillSource: {
          name: '<Git URL>',
          description:
            'Required. A Git repository or GitHub directory containing SKILL.md; upload local files on the Skills page.',
        },
        skillScope: {
          name: '--scope user|agent',
          description:
            'Optional. Defaults to a personal skill; agent shares it with the account.',
        },
        skillParent: {
          name: '-p <URI>',
          description: 'Optional skill root; defaults to vibe://~/skills.',
        },
        resourceSource: {
          name: '<URL>',
          description:
            'Optional remote URL; omit to open the local upload form.',
        },
        resourceTo: {
          name: '--to <URI>',
          description:
            'Optional exact destination URI; cannot be combined with --parent.',
        },
        resourceParent: {
          name: '--parent <URI>',
          description:
            'Optional parent directory; cannot be combined with --to.',
        },
        resourceReason: {
          name: '--reason <text>',
          description: 'Optional reason for importing this file.',
        },
        resourceArgs: {
          name: '--args <JSON>',
          description:
            'Optional parser arguments, such as {"branch":"main"} for Git.',
        },
        writeContent: {
          name: '--content <text>',
          description: 'Required text to write. Quote text with spaces.',
        },
        writeMode: {
          name: '--mode <mode>',
          description:
            'Optional replace, append, or create; defaults to replace.',
        },
        sourceUri: {
          name: '<source URI>',
          description:
            'Required explicit Vibe URI of the source file or directory.',
        },
        targetUri: {
          name: '<target URI>',
          description: 'Required explicit destination Vibe URI.',
        },
        directoryDescription: {
          name: '--description <text>',
          description:
            'Optional initial directory description. Quote text containing spaces.',
        },
        recursive: {
          name: '-r, --recursive',
          description:
            'Process a directory and all of its contents when copying or deleting.',
        },
        writeWait: {
          name: '--wait',
          description: 'Optional. Wait for server processing.',
        },
        nodeLimit: {
          name: '--node-limit <n>',
          description:
            'Optional maximum result count; defaults to 10, or 256 for pattern search.',
        },
        threshold: {
          name: '--threshold <score>',
          description: 'Optional minimum result score.',
        },
        searchSessionId: {
          name: '--session-id <id>',
          description: 'Optional conversation to associate with the search.',
        },
        pattern: {
          name: '<pattern>',
          description:
            'Required content pattern for grep or path pattern for glob.',
        },
        ignoreCase: {
          name: '-i',
          description: 'Optional case-insensitive grep matching.',
        },
        taskAction: {
          name: 'list|status|cancel',
          description:
            'Required action to list report jobs or inspect/cancel a job.',
        },
        taskId: {
          name: '<task_id>',
          description: 'Required for status and cancel.',
        },
        memoryContent: {
          name: '<memory content>',
          description: 'Required. Quote text containing spaces.',
        },
        memorySessionId: {
          name: '--session-id <session ID>',
          description:
            'Optional existing conversation; a new conversation is created when omitted.',
        },
        query: {
          name: 'query',
          description: 'Keywords or a semantic question to search for.',
        },
        scope: {
          name: '--uri <.|uri>',
          description:
            'Optional. Omit for global search; pass . for the current directory; pass uri for a specific directory.',
        },
        sessionAction: {
          name: 'subcommand',
          description:
            'current, list, create, switch, get, context, messages, archive, commit, message, tool-results, tool-result, tool-search, delete.',
        },
        sessionId: {
          name: 'session_id',
          description:
            'Optional. Most subcommands use the current Agent conversation when omitted; delete requires an explicit ID.',
        },
        archiveId: {
          name: 'archive_id',
          description: 'Required when reading an archive.',
        },
        messageRole: {
          name: 'role',
          description: 'For the message subcommand. Use user or assistant.',
        },
        messageContent: {
          name: 'content',
          description:
            'For the message subcommand. Text to append to the conversation.',
        },
        keepRecent: {
          name: '--keep-recent count',
          description:
            'For commit. Keep the most recent N live messages after commit.',
        },
        tokenBudget: {
          name: '--token-budget count',
          description:
            'For context. Limits the token budget for assembled conversation context.',
        },
        toolName: {
          name: '--tool-name name',
          description: 'For tool-results. Filter by tool name.',
        },
        toolResultId: {
          name: 'tool_result_id',
          description:
            'Required when reading or searching an externalized tool result.',
        },
        limit: {
          name: '--limit count',
          description: 'Limits tool result list, read, or search results.',
        },
        offset: {
          name: '--offset count',
          description: 'For tool-result. Read from a character offset.',
        },
        contextChars: {
          name: '--context-chars count',
          description:
            'For tool-search. Controls context length around matches.',
        },
        timeout: {
          name: '--timeout seconds',
          description: 'Optional. Maximum time to wait for service readiness.',
        },
        uri: {
          name: 'uri',
          description:
            'A vibe:// file path. It may be optional or required by command usage.',
        },
      },
      commandExamples: {
        compile: {
          default: {
            code: '/compile --from vibe://resources/source --to vibe://resources/output --skill vibe://~/skills/daily-report',
            description: 'Write a report from a folder with a skill',
          },
        },
        addSkill: {
          git: {
            code: '/add-skill https://github.com/your-org/your-repo/tree/main/skills/daily-report',
            description: 'Add a personal skill from a GitHub directory',
          },
        },
        addMemory: {
          default: {
            code: '/add-memory "a useful fact"',
            description: 'Create a conversation and extract memory',
          },
        },
        status: {
          default: {
            code: '/status',
            description: 'Check Agent and API connectivity',
          },
        },
        ls: {
          current: {
            code: '/ls',
            description: 'List the current directory',
          },
          target: {
            code: '/ls vibe://resources/',
            description: 'List a specified directory',
          },
        },
        search: {
          global: {
            code: '/search agent',
            description: 'Search globally',
          },
          current: {
            code: '/search agent --uri .',
            description: 'Use the highlighted directory',
          },
          scoped: {
            code: '/search agent --uri vibe://resources/',
            description: 'Search only within a directory',
          },
        },
        find: {
          global: {
            code: '/find agent',
            description: 'Find related files globally',
          },
          current: {
            code: '/find agent --uri .',
            description: 'Use the highlighted directory',
          },
          scoped: {
            code: '/find agent --uri vibe://resources/',
            description: 'Find only within a directory',
          },
        },
        read: {
          file: {
            code: '/read vibe://resources/file.md',
            description: 'Read and open a file',
          },
        },
        addResource: {
          default: {
            code: '/add-resource',
            description: 'Open the add-file form',
          },
          remote: {
            code: `vk add-resource https://github.com/your-org/your-repo --to vibe://resources/your-repo --args '{"branch":"main"}'`,
            description: 'Import the main branch of a Git repository',
          },
        },
        mkdir: {
          default: {
            code: '/mkdir vibe://resources/new-docs --description "Project docs"',
            description: 'Create a directory with a description',
          },
        },
        mv: {
          default: {
            code: '/mv vibe://resources/old.md vibe://resources/new.md',
            description: 'Move or rename a file or directory',
          },
        },
        cp: {
          file: {
            code: '/cp vibe://resources/notes.md vibe://resources/notes-copy.md',
            description: 'Copy one file',
          },
          directory: {
            code: '/cp vibe://resources/docs vibe://resources/docs-copy --recursive',
            description: 'Copy a directory recursively',
          },
        },
        rm: {
          file: {
            code: '/rm vibe://resources/notes.md',
            description: 'Delete a file after confirmation',
          },
          directory: {
            code: '/rm vibe://resources/old-docs --recursive',
            description:
              'Delete a directory and its contents after confirmation',
          },
        },
        write: {
          default: {
            code: '/write vibe://resources/notes.md --content "New content"',
            description: 'Replace file content',
          },
          append: {
            code: '/write vibe://resources/notes.md --content "More content" --append',
            description: 'Append to an existing file',
          },
        },
        grep: {
          default: {
            code: '/grep "VibeKing"',
            description: 'Find text in files',
          },
          scoped: {
            code: '/grep "VibeKing" --uri vibe://resources/',
            description: 'Find text under one directory',
          },
        },
        glob: {
          default: {
            code: '/glob "**/*.md"',
            description: 'Match Markdown file paths',
          },
          scoped: {
            code: '/glob "**/*.md" --uri vibe://resources/',
            description: 'Match paths under one directory',
          },
        },
        task: {
          list: {
            code: '/task list --task-type compile',
            description: 'List report jobs',
          },
          status: {
            code: '/task status <task_id>',
            description: 'Inspect a job',
          },
          cancel: {
            code: '/task cancel <task_id>',
            description: 'Cancel a job',
          },
        },
        session: {
          current: {
            code: '/session',
            description: 'Show the current active conversation',
          },
          list: {
            code: '/session list',
            description: 'List all conversations',
          },
          create: {
            code: '/session create [session_id]',
            description: 'Create and switch to a new conversation',
          },
          switch: {
            code: '/session switch <session_id>',
            description: 'Switch the conversation conversation',
          },
          get: {
            code: '/session get [session_id]',
            description: 'Show conversation metadata',
          },
          context: {
            code: '/session context [session_id] --token-budget 8000',
            description: 'Read assembled conversation context',
          },
          messages: {
            code: '/session messages [session_id]',
            description: 'Read conversation messages',
          },
          archive: {
            code: '/session archive [session_id] <archive_id>',
            description: 'Read an archive',
          },
          commit: {
            code: '/session commit [session_id] --keep-recent 10',
            description: 'Archive and trigger memory extraction',
          },
          message: {
            code: '/session message [session_id] user hello',
            description: 'Append a message to a conversation',
          },
          toolResults: {
            code: '/session tool-results [session_id] --limit 20',
            description: 'List externalized tool results',
          },
          toolResult: {
            code: '/session tool-result [session_id] <tool_result_id>',
            description: 'Read one tool result',
          },
          toolSearch: {
            code: '/session tool-search [session_id] <tool_result_id> query',
            description: 'Search inside a tool result',
          },
          delete: {
            code: '/session delete <session_id>',
            description: 'Delete a conversation',
          },
        },
        tree: {
          current: {
            code: '/tree',
            description: 'Show the current directory tree',
          },
          target: {
            code: '/tree vibe://resources/',
            description: 'Show a specified directory tree',
          },
        },
        stat: {
          target: {
            code: '/stat vibe://resources/file.md',
            description: 'Show file metadata',
          },
        },
        abstract: {
          target: {
            code: '/abstract vibe://resources/',
            description: 'Read the directory abstract',
          },
        },
        overview: {
          target: {
            code: '/overview vibe://resources/',
            description: 'Read the directory overview',
          },
        },
        health: {
          default: {
            code: '/health',
            description: 'Show backend health',
          },
        },
        wait: {
          default: {
            code: '/wait',
            description: 'Wait for service readiness',
          },
          timeout: {
            code: '/wait --timeout 30',
            description: 'Set wait time in seconds',
          },
        },
      },
      resourceSuggestion: 'File path',
      historySuggestion: 'History',
      groupLabels: {
        resources: 'file',
        memories: 'memory',
        skills: 'skill',
      },
      commands: {
        status: {
          description: 'Check the server',
          usage: '/status',
        },
        ls: {
          description: 'List a folder',
          usage: '/ls [<URI>]',
        },
        search: {
          description: 'Search by meaning',
          usage: '/search <query> [--uri <URI>] [--node-limit <n>]',
        },
        find: {
          description: 'Find related files, memories and skills',
          usage: '/find <query> [--uri <URI>] [--node-limit <n>]',
        },
        read: {
          description: 'Read a file',
          usage: '/read <URI>',
        },
        compile: {
          description: 'Write a report from a folder with a skill',
          usage:
            '/compile --from <source directory> --to <output directory> --skill <Skill URI>',
        },
        addSkill: {
          description: 'Add a skill from a Git address',
          usage: '/add-skill <Git URL> [-p <target root>]',
        },
        addMemory: {
          description: 'Remember something',
          usage: '/add-memory "memory content" [--session-id <session ID>]',
        },
        addResource: {
          description: 'Add files, a web page or a repository',
          usage:
            '/add-resource <URL> [--to <URI>|--parent <URI>] [--args <JSON>]',
        },
        mkdir: {
          description: 'Create a directory',
          usage: '/mkdir <URI> [--description <text>]',
        },
        mv: {
          description: 'Move or rename a file or directory',
          usage: '/mv <source URI> <target URI>',
        },
        cp: {
          description: 'Copy a file or directory',
          usage: '/cp <source URI> <target URI> [-r|--recursive]',
        },
        rm: {
          description: 'Delete a file or directory after confirmation',
          usage: '/rm <URI> [-r|--recursive]',
        },
        write: {
          description: 'Write to a file',
          usage: '/write <URI> --content <text> [--mode replace|append|create]',
        },
        grep: {
          description: 'Look for text in files',
          usage: '/grep <pattern> [--uri <URI>]',
        },
        glob: {
          description: 'Look for file names',
          usage: '/glob <pattern> [--uri <URI>]',
        },
        task: {
          description: 'Follow report jobs',
          usage: '/task <list|status|cancel> [<task ID>]',
        },
        session: {
          description: 'Work with conversations',
          usage: '/session <subcommand>',
        },
        tree: {
          description: 'Show the folder tree',
          usage: '/tree [<URI>]',
        },
        stat: {
          description: 'Show the details of a file',
          usage: '/stat <URI>',
        },
        abstract: {
          description: 'Read the short summary of a folder',
          usage: '/abstract <URI>',
        },
        overview: {
          description: 'Read the long summary of a folder',
          usage: '/overview <URI>',
        },
        health: {
          description: 'Check the server',
          usage: '/health',
        },
        wait: {
          description: 'Wait until the server is ready',
          usage: '/wait',
        },
      },
    },
  },
} as const

export default activity
