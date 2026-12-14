// One queue per editing session. Keep the newest immutable snapshot through failures.
export class Autosave<T> {
  private pending?: T
  private timer?: ReturnType<typeof setTimeout>
  private running?: Promise<boolean>
  constructor(
    private write: (snapshot: T) => Promise<void>,
    private status: (state: SaveState) => void,
  ) {}
  change(snapshot: T) {
    this.pending = snapshot
    clearTimeout(this.timer)
    this.status('saving')
    this.timer = setTimeout(() => void this.flush(), 550)
  }
  flush(): Promise<boolean> {
    clearTimeout(this.timer)
    if (this.running) return this.running
    if (!this.pending) return Promise.resolve(true)
    this.running = this.drain()
    return this.running
  }
  private async drain() {
    // Let flush assign the promise even if write throws synchronously.
    await Promise.resolve()
    this.status('saving')
    while (this.pending) {
      const value = this.pending
      this.pending = undefined
      try {
        await this.write(value)
      } catch {
        this.pending ??= value
        this.running = undefined
        this.status('failed')
        return false
      }
    }
    this.running = undefined
    this.status('saved')
    return true
  }
}
export type SaveState = 'saving' | 'saved' | 'failed'
