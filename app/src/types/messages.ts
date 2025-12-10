import type { PeerId, DocumentId } from "@automerge/automerge-repo"

/**
 * A log entry for a message sent to or received from the network.
 */
export interface MessageLogEntry {
  /** Unique ID for this log entry */
  id: string
  /** When the message was logged */
  timestamp: Date
  /** Whether this message was sent or received */
  direction: "incoming" | "outgoing"
  /** The type of message (sync, request, ephemeral, doc-unavailable, etc.) */
  type: string
  /** The peer that sent this message (for incoming) or the target peer (for outgoing) */
  senderId: PeerId
  /** The peer this message was sent to (for outgoing) or our peer ID (for incoming) */
  targetId: PeerId
  /** The document this message pertains to, if any */
  documentId?: DocumentId
  /** The size of the message data in bytes, if any */
  dataSize?: number
}

/**
 * Connection state for the sync server
 */
export type ConnectionState = "disconnected" | "connecting" | "connected"

/**
 * Information about the current connection
 */
export interface ConnectionInfo {
  /** Current connection state */
  state: ConnectionState
  /** URL of the sync server */
  url: string
  /** Our peer ID */
  peerId?: PeerId
  /** The remote peer ID (sync server) */
  remotePeerId?: PeerId
}
