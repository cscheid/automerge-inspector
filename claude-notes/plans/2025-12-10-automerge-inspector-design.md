# Automerge Inspector - Design Document

**Date**: 2025-12-10
**Epic**: automerge-inspector-bp2
**Status**: Design Complete

## Overview

Automerge Inspector is a TypeScript debugging tool for automerge applications. It creates an ephemeral automerge repository that peers with a configurable sync server, providing:

1. **Document subscription management** - Add/remove document IDs to track
2. **Communication logging** - View all sync protocol messages between our repo and peers
3. **Document inspection** - View raw JSON content of subscribed documents

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      React Frontend (Vite)                       │
├─────────────────┬──────────────────────┬────────────────────────┤
│  Connection     │  Document ID         │  Communication         │
│  Status UI      │  Management UI       │  Log Viewer            │
│  (ql3)          │  (4o8)               │  (jqx)                 │
├─────────────────┴──────────────────────┴────────────────────────┤
│                    Document Content Viewer (1mp)                 │
├─────────────────────────────────────────────────────────────────┤
│                    RepoContext Provider                          │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Backend Services                            │
├─────────────────────────────────────────────────────────────────┤
│  Ephemeral Repo (977)                                            │
│  ├── isEphemeral: true (no storage)                             │
│  ├── WebSocketClientAdapter (fb3)                               │
│  └── LoggingNetworkAdapter wrapper (tia)                        │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
                    ┌───────────────────────┐
                    │   Sync Server         │
                    │   (configurable URL)  │
                    └───────────────────────┘
```

## Technical Design

### 1. Project Structure (automerge-inspector-iip)

```
src/
├── main.tsx                    # Entry point, repo initialization
├── App.tsx                     # Main layout component
├── components/
│   ├── ConnectionStatus.tsx    # Connection status indicator
│   ├── DocumentList.tsx        # Document subscription management
│   ├── DocumentViewer.tsx      # JSON document content viewer
│   └── MessageLog.tsx          # Communication log viewer
├── services/
│   ├── repo.ts                 # Repo configuration and initialization
│   └── LoggingNetworkAdapter.ts # Message interception wrapper
├── hooks/
│   └── useMessageLog.ts        # Hook for accessing message log state
├── types/
│   └── messages.ts             # TypeScript types for log entries
└── index.css                   # Styles
```

### 2. Dependencies

```json
{
  "dependencies": {
    "@automerge/automerge": "^3.x",
    "@automerge/automerge-repo": "^2.x",
    "@automerge/automerge-repo-react-hooks": "^2.x",
    "@automerge/automerge-repo-network-websocket": "^2.x",
    "react": "^18.x",
    "react-dom": "^18.x"
  },
  "devDependencies": {
    "typescript": "^5.x",
    "vite": "^5.x",
    "@vitejs/plugin-react": "^4.x",
    "@types/react": "^18.x",
    "@types/react-dom": "^18.x"
  }
}
```

### 3. Ephemeral Repo Configuration (automerge-inspector-977)

```typescript
// src/services/repo.ts
import { Repo } from "@automerge/automerge-repo"
import { WebSocketClientAdapter } from "@automerge/automerge-repo-network-websocket"
import { LoggingNetworkAdapter } from "./LoggingNetworkAdapter"

export interface RepoConfig {
  syncServerUrl: string
  onMessage: (entry: MessageLogEntry) => void
}

export function createInspectorRepo(config: RepoConfig): Repo {
  // Create the underlying WebSocket adapter
  const wsAdapter = new WebSocketClientAdapter(config.syncServerUrl)

  // Wrap it with our logging adapter
  const loggingAdapter = new LoggingNetworkAdapter(wsAdapter, config.onMessage)

  // Create ephemeral repo (no storage adapter means ephemeral)
  const repo = new Repo({
    network: [loggingAdapter],
    // No storage adapter = ephemeral
    isEphemeral: true,
  })

  return repo
}
```

### 4. Logging Network Adapter (automerge-inspector-tia)

The key insight from studying the automerge-repo source is that:
- `NetworkAdapter.send(message)` is called for outgoing messages
- `NetworkAdapter.emit("message", payload)` is called for incoming messages
- Messages are CBOR encoded and include: `type`, `senderId`, `targetId`, `documentId`, `data`

```typescript
// src/services/LoggingNetworkAdapter.ts
import { NetworkAdapter, Message, PeerId, PeerMetadata } from "@automerge/automerge-repo"

export interface MessageLogEntry {
  timestamp: Date
  direction: "incoming" | "outgoing"
  type: string  // sync, request, ephemeral, doc-unavailable, etc.
  senderId: PeerId
  targetId: PeerId
  documentId?: string
  dataSize?: number
  raw?: Message  // Full message for detailed inspection
}

export class LoggingNetworkAdapter extends NetworkAdapter {
  #wrapped: NetworkAdapter
  #onMessage: (entry: MessageLogEntry) => void

  constructor(wrapped: NetworkAdapter, onMessage: (entry: MessageLogEntry) => void) {
    super()
    this.#wrapped = wrapped
    this.#onMessage = onMessage

    // Forward all events from wrapped adapter, logging messages
    wrapped.on("message", (msg) => {
      this.#logMessage(msg, "incoming")
      this.emit("message", msg)
    })

    wrapped.on("peer-candidate", (payload) => this.emit("peer-candidate", payload))
    wrapped.on("peer-disconnected", (payload) => this.emit("peer-disconnected", payload))
    wrapped.on("close", () => this.emit("close"))
  }

  #logMessage(msg: Message, direction: "incoming" | "outgoing") {
    const entry: MessageLogEntry = {
      timestamp: new Date(),
      direction,
      type: msg.type,
      senderId: msg.senderId,
      targetId: msg.targetId,
      documentId: msg.documentId,
      dataSize: msg.data?.byteLength,
      raw: msg,
    }
    this.#onMessage(entry)
  }

  // NetworkAdapter interface implementation
  isReady() { return this.#wrapped.isReady() }
  whenReady() { return this.#wrapped.whenReady() }

  connect(peerId: PeerId, peerMetadata?: PeerMetadata) {
    this.peerId = peerId
    this.peerMetadata = peerMetadata
    this.#wrapped.connect(peerId, peerMetadata)
  }

  send(message: Message) {
    this.#logMessage(message, "outgoing")
    this.#wrapped.send(message)
  }

  disconnect() {
    this.#wrapped.disconnect()
  }
}
```

### 5. Message Types Reference

From studying `@automerge/automerge-repo/src/network/messages.ts`:

| Type | Description | Key Fields |
|------|-------------|------------|
| `sync` | Sync message for a document | documentId, data (automerge sync bytes) |
| `request` | Initial request for a document | documentId, data (automerge sync bytes) |
| `ephemeral` | Non-persisted message | documentId, data, sessionId, count |
| `doc-unavailable` | Peer doesn't have the document | documentId |
| `remote-subscription-change` | Subscription management | add[], remove[] (StorageIds) |
| `remote-heads-changed` | Document heads changed on remote | documentId, newHeads |

Additionally, the WebSocket adapter has protocol-level messages:
- `join` - Client announces itself to server
- `peer` - Server acknowledges client
- `error` - Protocol error

### 6. React Components

#### App.tsx (Main Layout)
```typescript
// src/App.tsx
import { RepoContext } from "@automerge/automerge-repo-react-hooks"
import { ConnectionStatus } from "./components/ConnectionStatus"
import { DocumentList } from "./components/DocumentList"
import { DocumentViewer } from "./components/DocumentViewer"
import { MessageLog } from "./components/MessageLog"
import { useMessageLog } from "./hooks/useMessageLog"
import { useMemo, useState } from "react"
import { createInspectorRepo } from "./services/repo"

export function App() {
  const [syncServerUrl, setSyncServerUrl] = useState("wss://sync.automerge.org")
  const { messages, addMessage, clearMessages } = useMessageLog()
  const [subscribedDocs, setSubscribedDocs] = useState<string[]>([])

  const repo = useMemo(() => {
    return createInspectorRepo({
      syncServerUrl,
      onMessage: addMessage,
    })
  }, [syncServerUrl])

  return (
    <RepoContext.Provider value={repo}>
      <div className="app">
        <header>
          <h1>Automerge Inspector</h1>
          <ConnectionStatus url={syncServerUrl} onUrlChange={setSyncServerUrl} />
        </header>

        <main>
          <aside>
            <DocumentList
              documents={subscribedDocs}
              onAdd={(docId) => setSubscribedDocs([...subscribedDocs, docId])}
              onRemove={(docId) => setSubscribedDocs(subscribedDocs.filter(d => d !== docId))}
            />
          </aside>

          <section className="content">
            <DocumentViewer documents={subscribedDocs} />
          </section>

          <section className="log">
            <MessageLog messages={messages} onClear={clearMessages} />
          </section>
        </main>
      </div>
    </RepoContext.Provider>
  )
}
```

#### DocumentList.tsx (automerge-inspector-4o8)
```typescript
// src/components/DocumentList.tsx
import { useState } from "react"
import { useRepo, isValidAutomergeUrl } from "@automerge/automerge-repo-react-hooks"

interface Props {
  documents: string[]
  onAdd: (docId: string) => void
  onRemove: (docId: string) => void
}

export function DocumentList({ documents, onAdd, onRemove }: Props) {
  const repo = useRepo()
  const [input, setInput] = useState("")
  const [error, setError] = useState<string>()

  const handleAdd = async () => {
    const trimmed = input.trim()
    if (!trimmed) return

    // Validate URL format
    if (!isValidAutomergeUrl(trimmed)) {
      setError("Invalid Automerge URL format. Expected: automerge:<documentId>")
      return
    }

    if (documents.includes(trimmed)) {
      setError("Document already subscribed")
      return
    }

    // This announces interest in the document to peers
    try {
      await repo.find(trimmed)
      onAdd(trimmed)
      setInput("")
      setError(undefined)
    } catch (e) {
      setError(`Failed to subscribe: ${e}`)
    }
  }

  return (
    <div className="document-list">
      <h2>Subscribed Documents</h2>

      <div className="add-document">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="automerge:..."
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        <button onClick={handleAdd}>Subscribe</button>
      </div>

      {error && <div className="error">{error}</div>}

      <ul>
        {documents.map(docId => (
          <li key={docId}>
            <code>{docId}</code>
            <button onClick={() => onRemove(docId)}>Remove</button>
          </li>
        ))}
      </ul>

      {documents.length === 0 && (
        <p className="empty">No documents subscribed. Add a document ID above.</p>
      )}
    </div>
  )
}
```

#### DocumentViewer.tsx (automerge-inspector-1mp)
```typescript
// src/components/DocumentViewer.tsx
import { useDocument } from "@automerge/automerge-repo-react-hooks"

interface Props {
  documents: string[]
}

export function DocumentViewer({ documents }: Props) {
  return (
    <div className="document-viewer">
      <h2>Document Contents</h2>
      {documents.length === 0 ? (
        <p className="empty">Subscribe to documents to see their content.</p>
      ) : (
        documents.map(docId => (
          <DocumentPanel key={docId} docUrl={docId} />
        ))
      )}
    </div>
  )
}

function DocumentPanel({ docUrl }: { docUrl: string }) {
  const [doc] = useDocument<unknown>(docUrl)

  return (
    <div className="document-panel">
      <h3><code>{docUrl}</code></h3>
      {doc === undefined ? (
        <p className="loading">Loading...</p>
      ) : (
        <pre className="json-content">
          {JSON.stringify(doc, null, 2)}
        </pre>
      )}
    </div>
  )
}
```

#### MessageLog.tsx (automerge-inspector-jqx)
```typescript
// src/components/MessageLog.tsx
import { useState, useMemo } from "react"
import type { MessageLogEntry } from "../services/LoggingNetworkAdapter"

interface Props {
  messages: MessageLogEntry[]
  onClear: () => void
}

export function MessageLog({ messages, onClear }: Props) {
  const [filter, setFilter] = useState({
    type: "",
    documentId: "",
    direction: "" as "" | "incoming" | "outgoing",
  })

  const filteredMessages = useMemo(() => {
    return messages.filter(msg => {
      if (filter.type && msg.type !== filter.type) return false
      if (filter.documentId && msg.documentId !== filter.documentId) return false
      if (filter.direction && msg.direction !== filter.direction) return false
      return true
    })
  }, [messages, filter])

  const messageTypes = useMemo(() => {
    return [...new Set(messages.map(m => m.type))]
  }, [messages])

  const documentIds = useMemo(() => {
    return [...new Set(messages.map(m => m.documentId).filter(Boolean))]
  }, [messages])

  return (
    <div className="message-log">
      <div className="header">
        <h2>Communication Log ({filteredMessages.length}/{messages.length})</h2>
        <button onClick={onClear}>Clear</button>
      </div>

      <div className="filters">
        <select
          value={filter.type}
          onChange={(e) => setFilter({...filter, type: e.target.value})}
        >
          <option value="">All Types</option>
          {messageTypes.map(t => <option key={t} value={t}>{t}</option>)}
        </select>

        <select
          value={filter.direction}
          onChange={(e) => setFilter({...filter, direction: e.target.value as any})}
        >
          <option value="">Both Directions</option>
          <option value="incoming">Incoming</option>
          <option value="outgoing">Outgoing</option>
        </select>

        <select
          value={filter.documentId}
          onChange={(e) => setFilter({...filter, documentId: e.target.value})}
        >
          <option value="">All Documents</option>
          {documentIds.map(d => <option key={d} value={d}>{d?.slice(0, 12)}...</option>)}
        </select>
      </div>

      <div className="messages">
        {filteredMessages.map((msg, i) => (
          <div key={i} className={`message ${msg.direction}`}>
            <span className="time">{msg.timestamp.toISOString().slice(11, 23)}</span>
            <span className={`direction ${msg.direction}`}>
              {msg.direction === "incoming" ? "<<<" : ">>>"}
            </span>
            <span className="type">{msg.type}</span>
            {msg.documentId && (
              <span className="doc-id" title={msg.documentId}>
                {msg.documentId.slice(0, 12)}...
              </span>
            )}
            {msg.dataSize !== undefined && (
              <span className="size">{msg.dataSize}B</span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
```

### 7. State Management Hook

```typescript
// src/hooks/useMessageLog.ts
import { useState, useCallback } from "react"
import type { MessageLogEntry } from "../services/LoggingNetworkAdapter"

const MAX_MESSAGES = 1000

export function useMessageLog() {
  const [messages, setMessages] = useState<MessageLogEntry[]>([])

  const addMessage = useCallback((entry: MessageLogEntry) => {
    setMessages(prev => {
      const next = [...prev, entry]
      // Keep only the last MAX_MESSAGES to prevent memory issues
      if (next.length > MAX_MESSAGES) {
        return next.slice(-MAX_MESSAGES)
      }
      return next
    })
  }, [])

  const clearMessages = useCallback(() => {
    setMessages([])
  }, [])

  return { messages, addMessage, clearMessages }
}
```

## Implementation Order

Based on the dependency graph in beads:

1. **automerge-inspector-iip** - Project Setup (READY)
   - Create Vite + React + TypeScript project
   - Install dependencies
   - Configure tsconfig

2. **automerge-inspector-977** - Ephemeral Repo (blocked by iip)
   - Create repo.ts service
   - Initialize Repo without storage

3. **automerge-inspector-fb3** - WebSocket Connection (blocked by 977)
   - Add WebSocketClientAdapter
   - Handle connection lifecycle

4. **automerge-inspector-tia** - Message Logging (blocked by fb3)
   - Create LoggingNetworkAdapter wrapper
   - Define MessageLogEntry type

5. **automerge-inspector-4o8** - Document Management UI (blocked by fb3)
   - Create DocumentList component
   - Integrate with repo.find()

6. **automerge-inspector-1mp** - Document Viewer (blocked by 4o8)
   - Create DocumentViewer component
   - Use useDocument hook

7. **automerge-inspector-jqx** - Log Viewer (blocked by tia)
   - Create MessageLog component
   - Add filtering

8. **automerge-inspector-ql3** - Connection Status (blocked by fb3)
   - Create ConnectionStatus component
   - Show connection state

## Key Automerge-Repo Concepts Utilized

### Repo Initialization
- `Repo` constructor accepts `network` (array of NetworkAdapters) and `storage` (StorageAdapter)
- Omitting `storage` with `isEphemeral: true` creates a transient repo

### Network Adapters
- `WebSocketClientAdapter` connects to sync servers
- Adapters are `EventEmitter`s with events: `message`, `peer-candidate`, `peer-disconnected`, `close`
- `send(message)` method for outgoing messages

### DocHandles
- `repo.find(url)` returns a `DocHandle` for the document
- Calling `find()` announces interest to connected peers
- `DocHandle` emits `change` events when document updates

### React Integration
- `RepoContext` provides the Repo to React tree
- `useRepo()` hook to access the Repo
- `useDocument(url)` hook for reactive document state
- `useDocHandle(url)` hook for DocHandle access

## Security Considerations

1. **No persistent storage** - Inspector uses ephemeral repo, no data persists
2. **Public sync server** - Default sync.automerge.org is public; warn users
3. **Document content exposure** - Any document ID added will sync its full content
4. **No authentication** - Automerge sync protocol has no built-in auth

## Future Enhancements (Not in v1)

- Document diffing/history view
- Sync state visualization (showing what heads each peer has)
- Export/import message logs
- Custom sync server configuration persistence
- Document content editing (for testing)
- Performance metrics (sync timing, message sizes over time)
