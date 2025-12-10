import { useDocument, useDocHandle } from "@automerge/automerge-repo-react-hooks"
import type { AutomergeUrl } from "@automerge/automerge-repo"

interface Props {
  documents: AutomergeUrl[]
}

export function DocumentViewer({ documents }: Props) {
  return (
    <div className="document-viewer">
      <h2>Document Contents</h2>
      {documents.length === 0 ? (
        <p className="empty">
          Subscribe to documents to see their content here.
        </p>
      ) : (
        <div className="document-panels">
          {documents.map((docUrl) => (
            <DocumentPanel key={docUrl} docUrl={docUrl} />
          ))}
        </div>
      )}
    </div>
  )
}

function DocumentPanel({ docUrl }: { docUrl: AutomergeUrl }) {
  const handle = useDocHandle<unknown>(docUrl)
  const [doc] = useDocument<unknown>(docUrl)

  const state = handle?.state ?? "loading"

  return (
    <div className={`document-panel ${state}`}>
      <div className="document-header">
        <h3 title={docUrl}>
          <code>{docUrl.slice(0, 40)}...</code>
        </h3>
        <span className={`state-badge ${state}`}>{state}</span>
      </div>

      <div className="document-content">
        {state === "ready" && doc !== undefined ? (
          <pre className="json-content">
            {JSON.stringify(doc, null, 2)}
          </pre>
        ) : state === "unavailable" ? (
          <p className="unavailable">
            Document is unavailable. The sync server may not have this document,
            or the document ID may be invalid.
          </p>
        ) : (
          <p className="loading">Loading document...</p>
        )}
      </div>
    </div>
  )
}
