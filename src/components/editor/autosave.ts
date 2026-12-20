// One queue per editing session. Keep the newest immutable snapshot through failures.
export class Autosave<T> {
  private pending?: T
  private timer?: ReturnType<typeof setTimeout>
  private deadline?: ReturnType<typeof setTimeout>
  private running?: Promise<boolean>
  private failed = false
  constructor(
    private write: (snapshot: T) => Promise<void>,
    private status: (state: SaveState, reason?: string) => void,
  ) {}
  change(snapshot: T) {
    this.pending = snapshot
    if (this.running) return
    clearTimeout(this.timer)
    this.status('unsaved')
    this.deadline ??= setTimeout(() => void this.flush(), 2000)
    this.timer = setTimeout(() => void this.flush(), 550)
  }
  flush(): Promise<boolean> {
    clearTimeout(this.timer)
    clearTimeout(this.deadline)
    this.deadline = undefined
    if (this.running) return this.running
    if (!this.pending) return Promise.resolve(true)
    this.running = this.drain()
    return this.running
  }
  private async drain() {
    // Let flush assign the promise even if write throws synchronously.
    await Promise.resolve()
    this.status(this.failed ? 'retrying' : 'saving')
    while (this.pending) {
      const value = this.pending
      this.pending = undefined
      try {
        await this.write(value)
      } catch (error) {
        this.pending ??= value
        this.running = undefined
        this.failed = true
        const advice = saveAdvice(error)
        if (advice) this.status('failed', advice)
        else this.status('failed')
        return false
      }
    }
    this.failed = false
    this.running = undefined
    this.status('saved')
    return true
  }
}
export type SaveState = 'unsaved' | 'saving' | 'retrying' | 'saved' | 'failed'

// Never echo arbitrary IPC, serialization or editor errors into the UI.
function saveAdvice(error: unknown) {
  if (typeof error !== 'string') return
  if (error.startsWith('Note changed') || error.startsWith('Tags changed'))
    return 'The document or tags changed. Try saving a copy before reopening.'
  if (error.startsWith('Windows could not protect')) return 'Check your Windows account and retry.'
  if (error === 'Note exceeds storage limit.') return 'Reduce the text or attachments and retry.'
  if (error === 'Storage busy.') return 'Storage is busy. Wait a moment and retry.'
  if (error === 'Storage full.') return 'Free up disk space and retry.'
  if (error === 'Storage read-only.') return 'Check folder write permissions and retry.'
  if (error === 'Invalid note.') return 'Check document dates and content, then retry.'
}
