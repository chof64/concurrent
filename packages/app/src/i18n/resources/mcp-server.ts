// Modified in 2026 for Concurrent (@chof64/concurrent)
/** Settings → MCP Server, the "Connect an app" sheet, and the sign-in approval prompt. */
const en = {
  title: "MCP Server",
  unavailable: "Connect to this host to change MCP Server.",
  unsupported: "Update this host to run the MCP Server.",
  loadFailed: "Could not load MCP Server: {{message}}",
  server: {
    section: "Server",
    enable: "Enable MCP Server",
    enableHint: "Serve Paseo tools over HTTP at /mcp on this host",
    statusListening: "Listening",
    statusStopped: "Stopped",
    saveFailed: "Could not save: {{message}}",
  },
  urls: {
    section: "URLs",
    network: "This network",
    local: "This computer",
    none: "Turn on MCP Server to get a URL",
    tunnel: "Tunnel",
    tunnelHint: "A public HTTPS URL for clients in the cloud",
    tunnelAdd: "Add tunnel",
    tunnelRequiresAuth: "Turn on Bearer tokens or OAuth to use a tunnel",
    tunnelConnecting: "Connecting...",
    tunnelReconnecting: "Reconnecting...",
    tunnelOpensWhenOn: "{{provider}} · Opens when MCP Server is on",
    tunnelEphemeral: "{{provider}} · Changes when it restarts",
    tunnelFailed: "Could not open the tunnel",
    tunnelStop: "Stop tunnel",
    tunnelActions: "Tunnel actions",
    customUrl: "Custom URL",
    customUrlHint: "Your own HTTPS address that forwards to this host, such as a reverse proxy",
    customUrlAdd: "Add custom URL",
    customUrlEdit: "Edit",
    customUrlRemove: "Remove",
    customUrlActions: "Custom URL actions",
    customUrlPlaceholder: "https://mcp.example.com",
  },
  guides: {
    section: "Setup guides",
    none: "Turn on MCP Server to view setup steps",
    connect: "Connect a client",
    connectHint: "Steps for Claude, ChatGPT, Claude Code, Codex, Cursor, and more",
  },
  auth: {
    section: "Authentication",
    bearerTokens: "Bearer tokens",
    bearerTokensHint: "For clients you give a token, such as Claude Code, Codex, and Cursor",
    oauth: "OAuth",
    oauthHint: "For clients that sign in, such as Claude and ChatGPT",
    oauthActions: "OAuth actions",
    lastWayInHint:
      "Required while a tunnel is set. Turn on the other one or stop the tunnel first.",
    noAuthTitle: "Bearer tokens and OAuth are off",
    noAuthDescription:
      "Every client that can reach an MCP URL gets the default access below. The tokens and sign-ins listed here apply again when you turn either back on.",
    defaultAccess: "Default access",
    defaultAccessNone: "None (no tools)",
    defaultAccessNoneHint: "No tools are exposed until you choose an access level",
    defaultAccessCustom: "Custom",
  },
  access: {
    empty: "No tokens or sign-ins yet.",
    lastUsed: "Last used {{time}}",
    neverUsed: "Never used",
    revoke: "Revoke",
    revokeTitle: "Revoke {{label}}?",
    revokeMessage: "{{label}} loses access right away.",
    revokeFailed: "Could not revoke: {{message}}",
    createToken: "Create token",
    createTokenHint: "For one app or script, with its own access",
    signedIn: "Signed in",
    createCode: "Create approval code",
    createCodeHint: "Approves one sign-in on its browser page",
    waiting: "Waiting for approval",
    waitingHint: "Returns to {{host}} · Code {{code}}",
    review: "Review",
    loadFailed: "Could not load tokens and sign-ins: {{message}}",
  },
  presets: {
    label: "Access",
    read: "Read-only",
    orchestrate: "Orchestrate",
    full: "Full",
    readHint: "Sees hosts, workspaces, and agents.",
    orchestrateHint: "Also starts agents and sends them prompts.",
    fullHint: "Also creates and archives workspaces and manages schedules.",
  },
  token: {
    title: "Create token",
    name: "Name",
    namePlaceholder: "My app",
    create: "Create token",
    copyNow: "Copy this token now. Concurrent keeps only a fingerprint and cannot show it again.",
    failed: "Could not create the token: {{message}}",
  },
  approval: {
    title: "Approve a sign-in",
    description: "{{app}} wants to use Paseo tools on {{host}}.",
    returnsTo: "Returns to",
    codeHint: "Approve only if the sign-in page shows the same code.",
    approve: "Approve",
    deny: "Deny",
    failed: "Could not answer the sign-in: {{message}}",
  },
  code: {
    title: "Create approval code",
    hint: "Enter the code on the sign-in page under Enter an approval code. It works once and expires in 10 minutes.",
    create: "Create code",
    failed: "Could not create the code: {{message}}",
  },
  connect: {
    title: "Connect a client",
    other: "Other MCP client",
    url: "MCP URL",
    config: "Setup",
    noAuthNotice:
      "Bearer tokens and OAuth are off. Anyone who can reach this URL gets the default access.",
    message: "Message",
    open: "Open {{app}}",
    docs: "{{app}} MCP docs",
    needsPublic: "{{app}} connects from the internet. Add a tunnel or a custom URL first.",
    needsSignIn: "{{app}} cannot send a token. Turn on OAuth first.",
    needsHostUpdate: "Update this host so {{app}} can sign in.",
    tokenSteps: {
      hermes:
        "Create a token below.\nAdd the setup below to ~/.hermes/config.yaml.\nIn Hermes, run /reload mcp or start a new session.",
      openclaw: "Create a token below.\nRun the command below to save Concurrent with the token.",
      "claude-code": "Create a token below.\nRun the command below in a terminal.",
      codex:
        "Create a token below.\nRun the commands below in a terminal.\nCodex reads the token from CONCURRENT_MCP_TOKEN when it starts, so set that variable in your shell profile too.",
      cursor: "Create a token below.\nAdd the setup below to ~/.cursor/mcp.json.",
      other:
        "Create a token below.\nAdd a remote MCP server with the MCP URL, and send the token in the Authorization header as Bearer <token>.",
    },
    signInSteps: {
      hermes:
        "Add the setup below to ~/.hermes/config.yaml.\nRun hermes mcp login concurrent in a terminal, then approve the sign-in in Concurrent.\nIn Hermes, run /reload mcp or start a new session.",
      claude:
        "Choose Open Claude, then Add.\nChoose Connect, then approve the sign-in in Concurrent.",
      chatgpt:
        "Copy the MCP URL, then choose Open ChatGPT.\nChoose +, then Add custom MCP server. Paste the URL and choose OAuth.\nCreate it as a plugin, install it, then approve the sign-in in Concurrent.",
      poke: "Choose Open Poke, then add the integration.\nApprove the sign-in in Concurrent.",
      grok: "Copy the message, then choose Open Grok Bot.\nSend the message to any of your Grok Bots, then approve the sign-in in Concurrent.\nAll your Grok Bots share the connection.",
      "claude-code":
        "Run the command below in a terminal.\nIn Claude Code, run /mcp, choose concurrent, and sign in.\nApprove the sign-in in Concurrent.",
      cursor:
        "Add the setup below to ~/.cursor/mcp.json.\nIn Cursor's MCP settings, sign in to concurrent.\nApprove the sign-in in Concurrent.",
      openclaw:
        "Run the commands where OpenClaw runs.\nApprove the sign-in in Concurrent when the login opens.",
      codex:
        "Run the commands below in a terminal.\nThe login command opens a browser. Sign in there, then approve the sign-in in Concurrent.",
      other:
        "Add a remote MCP server with the MCP URL.\nSign in when the app asks, then approve the sign-in in Concurrent.",
    },
    noAuthSteps: {
      hermes:
        "Add the setup below to ~/.hermes/config.yaml.\nIn Hermes, run /reload mcp or start a new session.",
      openclaw: "Run the command below to save Concurrent.",
      "claude-code": "Run the command below in a terminal.",
      codex: "Run the command below in a terminal.",
      cursor: "Add the setup below to ~/.cursor/mcp.json.",
      other: "Add a remote MCP server with the MCP URL.",
    },
  },
};

export const mcpServer = { en };
