import { useState, useCallback, useEffect, useRef } from "react"
import { RepoContext } from "@automerge/automerge-repo-react-hooks"
import type { AutomergeUrl, Repo } from "@automerge/automerge-repo"
import { ConnectionStatus } from "./components/ConnectionStatus.tsx"
import { DocumentList } from "./components/DocumentList.tsx"
import { DocumentViewer } from "./components/DocumentViewer.tsx"
import { MessageLog } from "./components/MessageLog.tsx"
import { useMessageLog } from "./hooks/useMessageLog.ts"
import { createInspectorRepo, type InspectorRepo } from "./services/repo.ts"
import type { ConnectionInfo } from "./types/messages.ts"
import "./App.css"

const DEFAULT_SYNC_SERVER = "wss://sync.automerge.org"

export function App() {
  const [syncServerUrl, setSyncServerUrl] = useState(DEFAULT_SYNC_SERVER)
  const [connection, setConnection] = useState<ConnectionInfo>({
    state: "disconnected",
    url: DEFAULT_SYNC_SERVER,
  })
  const [subscribedDocs, setSubscribedDocs] = useState<AutomergeUrl[]>([])
  const { messages, addMessage, clearMessages } = useMessageLog()

  // Store the inspector repo in a ref to avoid recreating on every render
  const inspectorRef = useRef<InspectorRepo | null>(null)
  const [repo, setRepo] = useState<Repo | null>(null)

  // Connect to sync server
  const connect = useCallback(() => {
    // Disconnect existing connection
    if (inspectorRef.current) {
      inspectorRef.current.shutdown()
      inspectorRef.current = null
    }

    setConnection((prev) => ({
      ...prev,
      state: "connecting",
      url: syncServerUrl,
      remotePeerId: undefined,
    }))

    const inspector = createInspectorRepo({
      syncServerUrl,
      onMessage: addMessage,
      onConnectionChange: (connected, remotePeerId) => {
        setConnection((prev) => ({
          ...prev,
          state: connected ? "connected" : "disconnected",
          peerId: inspector.repo.peerId,
          remotePeerId,
        }))
      },
    })

    inspectorRef.current = inspector
    setRepo(inspector.repo)

    // Update connection info with our peer ID
    setConnection((prev) => ({
      ...prev,
      peerId: inspector.repo.peerId,
    }))
  }, [syncServerUrl, addMessage])

  // Connect on mount
  useEffect(() => {
    connect()

    return () => {
      if (inspectorRef.current) {
        inspectorRef.current.shutdown()
      }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleUrlChange = (url: string) => {
    setSyncServerUrl(url)
  }

  const handleReconnect = () => {
    // Clear subscribed docs on reconnect since they're tied to the old repo
    setSubscribedDocs([])
    clearMessages()
    connect()
  }

  const handleAddDocument = (docUrl: AutomergeUrl) => {
    setSubscribedDocs((prev) => [...prev, docUrl])
  }

  const handleRemoveDocument = (docUrl: AutomergeUrl) => {
    setSubscribedDocs((prev) => prev.filter((d) => d !== docUrl))
  }

  if (!repo) {
    return (
      <div className="app loading">
        <h1>Automerge Inspector</h1>
        <p>Initializing...</p>
      </div>
    )
  }

  return (
    <RepoContext.Provider value={repo}>
      <div className="app">
        <header className="app-header">
          <h1>Automerge Inspector</h1>
          <ConnectionStatus
            connection={connection}
            onUrlChange={handleUrlChange}
            onReconnect={handleReconnect}
          />
        </header>

        <main className="app-main">
          <aside className="sidebar">
            <DocumentList
              documents={subscribedDocs}
              onAdd={handleAddDocument}
              onRemove={handleRemoveDocument}
            />
          </aside>

          <section className="content">
            <DocumentViewer documents={subscribedDocs} />
          </section>

          <section className="log-panel">
            <MessageLog messages={messages} onClear={clearMessages} />
          </section>
        </main>
      </div>
    </RepoContext.Provider>
  )
}
