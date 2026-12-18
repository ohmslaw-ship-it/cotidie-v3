import { useEffect, useState } from 'react'
import type { Session } from '../notes/session'
import { candidates, retentionDays, type Retention } from '../archive/retention'
import { native, openFolder, storageInfo, type StorageInfo } from '../../repositories/settings'
import { Button } from '../../components/ui'
import { Confirm, Row, type Run } from './Controls'
const size = (n: number) =>
  n < 1024
    ? n + ' B'
    : n < 1048576
      ? (n / 1024).toFixed(1) + ' KB'
      : (n / 1048576).toFixed(1) + ' MB'
export function Recovery({ session, run }: { session: Session; run: Run }) {
  const { notes, retention } = session.snapshot()
  const [preview, set] = useState<{ days: Retention; items: typeof notes }>()
  const [storage, info] = useState<StorageInfo | null>()
  useEffect(() => {
    if (native) void storageInfo().then(info, () => info(null))
  }, [])
  function review(days: Retention) {
    if (!days) run(() => session.retain(0, true))
    else set({ days, items: candidates(notes, days, Date.now()) })
  }
  const count = preview?.items.length ?? 0
  return (
    <>
      <section className="card options">
        <Row
          title="Automatically delete Trash"
          detail="Only documents with a known deletion date qualify."
        >
          <select value={retention} onChange={(e) => review(Number(e.target.value) as Retention)}>
            {retentionDays.map((d) => (
              <option key={d} value={d}>
                {d ? 'After ' + d + ' days' : 'Never'}
              </option>
            ))}
          </select>
        </Row>
        {!!retention && (
          <Button onClick={() => review(retention)}>Review and resume cleanup</Button>
        )}
        <p>
          Archived documents and deleted tags stay available. Permanent deletion ends recovery in
          cotidie. Copies may remain on disk or in backups.
        </p>
      </section>
      <section className="card">
        <h2>Local storage</h2>
        {!native ? (
          <p>
            Browser preview uses temporary data. Open the Windows app for disk usage and the data
            folder.
          </p>
        ) : storage ? (
          <>
            <p>
              Database including embedded files · {size(storage.database)}
              <br />
              SQLite journal and shared files · {size(storage.journals)}
            </p>
            <small>Approximate sizes when opened</small>
            <p>{storage.folder}</p>
            <Button
              onClick={() =>
                run(async () => {
                  await openFolder()
                })
              }
            >
              Open Data Folder
            </Button>
          </>
        ) : (
          <p>
            {storage === null ? 'Can’t read storage. Check folder permissions.' : 'Reading sizes…'}
          </p>
        )}
        <p>
          Windows DPAPI protects writing under your Windows account. Copying the database alone does
          not provide a portable backup or recover lost account keys.
        </p>
      </section>
      {preview && (
        <Confirm
          title="Enable permanent cleanup?"
          action="Enable cleanup"
          cancel={() => set(undefined)}
          typed={
            count > 0 && (count >= 10 || count === notes.filter((n) => n.status === 'trash').length)
          }
          accept={(typed) => {
            set(undefined)
            run(() => session.retain(preview.days, true, typed, preview.items))
          }}
        >
          <strong>
            {count} {count === 1 ? 'document' : 'documents'} will be permanently deleted now.
          </strong>{' '}
          Future Trash will be automatically deleted after {preview.days} days. This cannot be
          undone. Confirm your computer’s date and time before continuing.
        </Confirm>
      )}
    </>
  )
}
