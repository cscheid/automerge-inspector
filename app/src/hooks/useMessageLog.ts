import { useState, useCallback } from "react"
import type { MessageLogEntry } from "../types/messages.ts"

const MAX_MESSAGES = 1000

export interface UseMessageLogResult {
  /** All logged messages */
  messages: MessageLogEntry[]
  /** Add a new message to the log */
  addMessage: (entry: MessageLogEntry) => void
  /** Clear all messages */
  clearMessages: () => void
}

/**
 * Hook for managing a log of network messages.
 *
 * Maintains a list of messages with a maximum size to prevent
 * memory issues. Old messages are discarded when the limit is reached.
 */
export function useMessageLog(): UseMessageLogResult {
  const [messages, setMessages] = useState<MessageLogEntry[]>([])

  const addMessage = useCallback((entry: MessageLogEntry) => {
    setMessages((prev) => {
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
