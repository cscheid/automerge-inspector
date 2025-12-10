# Automerge Inspector

A web-based debugging tool for inspecting Automerge sync protocol communication. Connect to any Automerge sync server and monitor document synchronization in real-time.

## Features

- **Real-time Message Logging** - View all incoming and outgoing sync protocol messages with metadata (type, document ID, peer IDs, message size)
- **Document Subscription** - Subscribe to specific documents by URL or ID and watch them sync
- **Document Content Viewer** - Inspect the live JSON content of subscribed documents
- **Connection Status** - Monitor connection state and peer information
- **Message Filtering** - Filter the log by message type, direction, or document ID
- **Configurable Sync Server** - Connect to any WebSocket-based Automerge sync server

## Use Cases

- **Debugging sync issues** - See exactly what messages are being exchanged
- **Understanding the protocol** - Learn how Automerge sync messages work
- **Testing** - Verify documents are syncing correctly
- **Network troubleshooting** - Diagnose connectivity problems with sync servers

## Getting Started

```bash
cd app
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

By default, the inspector connects to `wss://sync.automerge.org`. You can change the sync server URL in the connection settings.

## How It Works

The inspector creates an **ephemeral** Automerge repository that:

1. Connects to a sync server via WebSocket
2. Wraps the network adapter with a logging layer that intercepts all messages
3. Subscribes to documents you specify and syncs their content
4. Displays all protocol communication in a filterable log

No data is persisted locally - the repository exists only in memory for the duration of your session.

## Project Structure

```
app/
├── src/
│   ├── App.tsx                    # Main application component
│   ├── components/
│   │   ├── ConnectionStatus.tsx   # Connection state and server config
│   │   ├── DocumentList.tsx       # Document subscription management
│   │   ├── DocumentViewer.tsx     # JSON content display
│   │   └── MessageLog.tsx         # Protocol message log with filtering
│   ├── services/
│   │   ├── repo.ts                # Ephemeral repo factory
│   │   └── LoggingNetworkAdapter.ts  # Network message interceptor
│   ├── hooks/
│   │   └── useMessageLog.ts       # Message state management
│   └── types/
│       └── messages.ts            # TypeScript definitions
```

## Technology Stack

- **React 19** + **TypeScript** - UI framework
- **Vite** - Build tool and dev server
- **@automerge/automerge-repo** - Core Automerge functionality
- **@automerge/automerge-repo-network-websocket** - WebSocket sync adapter
- **@automerge/automerge-repo-react-hooks** - React integration

## Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run lint     # Run ESLint
npm run preview  # Preview production build
```

## Security Considerations

- **Ephemeral storage** - No data persists locally
- **Public sync servers** - The default sync.automerge.org is public; document IDs are visible to it
- **No authentication** - The Automerge sync protocol doesn't include authentication
- **Content exposure** - Subscribing to a document syncs its full content to your browser

## License

MIT
