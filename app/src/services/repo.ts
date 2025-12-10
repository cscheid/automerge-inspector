import { Repo, type PeerId } from "@automerge/automerge-repo"
import { WebSocketClientAdapter } from "@automerge/automerge-repo-network-websocket"
import { LoggingNetworkAdapter } from "./LoggingNetworkAdapter.ts"
import type { MessageLogEntry } from "../types/messages.ts"

export interface RepoConfig {
  /** URL of the sync server to connect to */
  syncServerUrl: string
  /** Callback invoked for each message sent or received */
  onMessage: (entry: MessageLogEntry) => void
  /** Callback invoked when connection state changes */
  onConnectionChange: (connected: boolean, remotePeerId?: PeerId) => void
}

export interface InspectorRepo {
  /** The automerge-repo Repo instance */
  repo: Repo
  /** The logging network adapter (for accessing connection info) */
  adapter: LoggingNetworkAdapter
  /** Disconnect and clean up */
  shutdown: () => void
}

/**
 * Creates an ephemeral automerge repository configured to connect to a sync server.
 *
 * The repository:
 * - Has no persistent storage (ephemeral)
 * - Logs all network messages via the provided callback
 * - Notifies of connection state changes
 */
export function createInspectorRepo(config: RepoConfig): InspectorRepo {
  // Create the underlying WebSocket adapter
  const wsAdapter = new WebSocketClientAdapter(config.syncServerUrl)

  // Wrap it with our logging adapter
  const loggingAdapter = new LoggingNetworkAdapter(
    wsAdapter,
    config.onMessage,
    config.onConnectionChange
  )

  // Create ephemeral repo (no storage adapter = ephemeral)
  const repo = new Repo({
    network: [loggingAdapter],
    // No storage adapter means the repo is ephemeral
    isEphemeral: true,
  })

  return {
    repo,
    adapter: loggingAdapter,
    shutdown: () => {
      loggingAdapter.disconnect()
    },
  }
}
