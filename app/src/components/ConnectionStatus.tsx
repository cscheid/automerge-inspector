import type { ConnectionInfo } from "../types/messages.ts"

interface Props {
  connection: ConnectionInfo
  onUrlChange: (url: string) => void
  onReconnect: () => void
}

export function ConnectionStatus({ connection, onUrlChange, onReconnect }: Props) {
  const statusClass = connection.state === "connected" ? "connected" :
                      connection.state === "connecting" ? "connecting" : "disconnected"

  return (
    <div className="connection-status">
      <div className="connection-indicator">
        <span className={`status-dot ${statusClass}`} />
        <span className="status-text">
          {connection.state === "connected" ? "Connected" :
           connection.state === "connecting" ? "Connecting..." : "Disconnected"}
        </span>
      </div>

      <div className="connection-details">
        <label>
          Sync Server:
          <input
            type="text"
            value={connection.url}
            onChange={(e) => onUrlChange(e.target.value)}
            placeholder="wss://sync.automerge.org"
          />
        </label>
        <button onClick={onReconnect} disabled={connection.state === "connecting"}>
          {connection.state === "connected" ? "Reconnect" : "Connect"}
        </button>
      </div>

      {connection.peerId && (
        <div className="peer-info">
          <span>Our ID: <code>{connection.peerId.slice(0, 12)}...</code></span>
          {connection.remotePeerId && (
            <span>Server ID: <code>{connection.remotePeerId.slice(0, 12)}...</code></span>
          )}
        </div>
      )}
    </div>
  )
}
