import {
  NetworkAdapter,
  type PeerId,
  type PeerMetadata,
  type Message,
} from "@automerge/automerge-repo"
import type { MessageLogEntry } from "../types/messages.ts"

type MessageCallback = (entry: MessageLogEntry) => void
type ConnectionCallback = (connected: boolean, remotePeerId?: PeerId) => void

let logEntryCounter = 0

function generateLogId(): string {
  return `log-${Date.now()}-${++logEntryCounter}`
}

/**
 * A NetworkAdapter that wraps another adapter and logs all messages.
 *
 * This adapter intercepts both incoming and outgoing messages, creating
 * log entries for each one. It forwards all events and method calls to
 * the wrapped adapter.
 */
export class LoggingNetworkAdapter extends NetworkAdapter {
  #wrapped: NetworkAdapter
  #onMessage: MessageCallback
  #onConnection: ConnectionCallback
  #remotePeerId?: PeerId

  constructor(
    wrapped: NetworkAdapter,
    onMessage: MessageCallback,
    onConnection: ConnectionCallback
  ) {
    super()
    this.#wrapped = wrapped
    this.#onMessage = onMessage
    this.#onConnection = onConnection

    // Forward all events from the wrapped adapter
    this.#setupEventForwarding()
  }

  #setupEventForwarding() {
    // Forward message events and log them
    this.#wrapped.on("message", (msg: Message) => {
      this.#logMessage(msg, "incoming")
      this.emit("message", msg)
    })

    // Forward peer-candidate events and track connection
    this.#wrapped.on("peer-candidate", (payload) => {
      this.#remotePeerId = payload.peerId
      this.#onConnection(true, payload.peerId)
      this.emit("peer-candidate", payload)
    })

    // Forward peer-disconnected events
    this.#wrapped.on("peer-disconnected", (payload) => {
      if (payload.peerId === this.#remotePeerId) {
        this.#remotePeerId = undefined
        this.#onConnection(false)
      }
      this.emit("peer-disconnected", payload)
    })

    // Forward close events
    this.#wrapped.on("close", () => {
      this.#remotePeerId = undefined
      this.#onConnection(false)
      this.emit("close")
    })
  }

  #logMessage(msg: Message, direction: "incoming" | "outgoing") {
    const entry: MessageLogEntry = {
      id: generateLogId(),
      timestamp: new Date(),
      direction,
      type: msg.type,
      senderId: msg.senderId,
      targetId: msg.targetId,
      documentId: msg.documentId,
      dataSize: msg.data?.byteLength,
    }
    this.#onMessage(entry)
  }

  // NetworkAdapter interface implementation

  isReady(): boolean {
    return this.#wrapped.isReady()
  }

  whenReady(): Promise<void> {
    return this.#wrapped.whenReady()
  }

  connect(peerId: PeerId, peerMetadata?: PeerMetadata): void {
    this.peerId = peerId
    this.peerMetadata = peerMetadata
    this.#wrapped.connect(peerId, peerMetadata)
  }

  send(message: Message): void {
    this.#logMessage(message, "outgoing")
    this.#wrapped.send(message)
  }

  disconnect(): void {
    // Only call disconnect if connect() was called (peerId is set during connect)
    // This guards against React StrictMode double-mount cleanup
    if (this.peerId) {
      this.#wrapped.disconnect()
    }
  }

  /**
   * Get the remote peer ID if connected
   */
  get remotePeerId(): PeerId | undefined {
    return this.#remotePeerId
  }
}
