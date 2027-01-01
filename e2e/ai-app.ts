import { type ChildProcess, spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

interface Reply {
  readonly id?: number
  readonly result?: {
    readonly isError?: boolean
    readonly content?: readonly { readonly text: string }[]
  }
}

/** An AI app with Strander's own helper beside it, as Claude Code would start it. */
export class AiApp {
  private readonly helper: ChildProcess
  private readonly waiting = new Map<number, (reply: Reply) => void>()
  private last = 0

  constructor() {
    this.helper = spawn('target/debug/strander-mcp', {
      env: { ...process.env, STRANDER_PROFILE: 'e2e' },
      stdio: ['pipe', 'pipe', 'inherit']
    })
    createInterface({ input: this.helper.stdout! }).on('line', (line) => {
      const reply = JSON.parse(line) as Reply
      this.waiting.get(reply.id ?? 0)?.(reply)
    })
  }

  private send(message: object) {
    this.helper.stdin!.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`)
  }

  private ask(method: string, params: object) {
    const id = ++this.last
    const reply = new Promise<Reply>((resolve) => this.waiting.set(id, resolve))
    this.send({ id, method, params })
    return reply
  }

  async greet(name: string) {
    await this.ask('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name, version: '1.0.0' }
    })
    this.send({ method: 'notifications/initialized' })
  }

  /** Does an action and gives what it says. */
  async do(name: string, takes: object): Promise<Record<string, unknown>> {
    const { result } = await this.ask('tools/call', { name, arguments: takes })
    // The instructions of the person for AI come before what it says.
    const texts = result?.content?.map(({ text }) => text) ?? []
    const text = texts.at(-1)
    if (result?.isError || !text) {
      throw new Error(`${name}: ${texts.join('\n')}`)
    }
    return JSON.parse(text) as Record<string, unknown>
  }

  end() {
    this.helper.stdin!.end()
  }
}
