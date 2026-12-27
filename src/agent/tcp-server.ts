/**
 * TCP agent interface (Phase: agent interaction infrastructure).
 *
 * A small JSON-over-TCP server that lets external agents/processes drive Typ3.
 * Clients send JSON command lines `{ command, id, payload }` and receive
 * `{ id, success, data, error }`. Commands delegate to an `AgentInterface`, so
 * the same command set works over TCP and over Tauri IPC.
 *
 * This module relies on Node's `net` API and is therefore only usable in a
 * Node context (dev tooling, a companion agent process, or tests). Calling
 * `start` outside Node throws a descriptive error.
 */

import type { AgentInterface } from './agent-interface';
import type { CommandResult } from './agent-interface';

interface CommandRequest {
  command: string;
  id?: string | number;
  payload?: unknown;
}

interface CommandResponse {
  id: string | number | null;
  success: boolean;
  data?: unknown;
  error?: string;
}

class NetNotAvailableError extends Error {
  constructor() {
    super('tcp-server: Node.js "net" module is not available in this environment');
    this.name = 'NetNotAvailableError';
  }
}

async function loadNet(): Promise<{ Server: any; Socket: any } | null> {
  try {
    // `net` is a Node builtin; it is unavailable in the browser/Tauri webview.
    const net = await import('net');
    if (!net || !net.Server) return null;
    return { Server: net.Server, Socket: net.Socket };
  } catch {
    return null;
  }
}

export class TcpAgentServer {
  private server: any = null;
  private sockets = new Set<any>();
  private port = 0;
  private listening = false;

  constructor(private agent: AgentInterface) {}

  /** Start listening on `port` (0 = ephemeral). Returns the actual port. */
  async start(port = 0): Promise<number> {
    const netMod = await loadNet();
    if (!netMod) {
      throw new NetNotAvailableError();
    }
    const { Server } = netMod;

    this.server = new Server((socket: any) => {
      this.sockets.add(socket);
      let buffer = '';
      socket.on('data', (chunk: Buffer | string) => {
        buffer += chunk.toString('utf8');
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (line.trim() === '') continue;
          this.handleLine(socket, line);
        }
      });
      socket.on('close', () => {
        this.sockets.delete(socket);
      });
      socket.on('error', () => {
        this.sockets.delete(socket);
      });
    });

    await new Promise<void>((resolve, reject) => {
      this.server!.listen(port, () => resolve());
      this.server!.on('error', (err: Error) => reject(err));
    });

    this.port = this.server.address().port;
    this.listening = true;
    return this.port;
  }

  /** Stop the server and close all client sockets. */
  stop(): void {
    for (const socket of this.sockets) {
      try {
        socket.destroy();
      } catch {
        /* ignore */
      }
    }
    this.sockets.clear();
    if (this.server) {
      try {
        this.server.close();
      } catch {
        /* ignore */
      }
      this.server = null;
    }
    this.listening = false;
  }

  isListening(): boolean {
    return this.listening;
  }

  getPort(): number {
    return this.port;
  }

  private handleLine(socket: any, line: string): void {
    const request = this.parseRequest(line);
    const id = request ? (request.id ?? null) : null;
    if (!request) {
      this.send(socket, { id, success: false, error: 'invalid JSON command' });
      return;
    }

    const handler = COMMAND_HANDLERS[request.command];
    if (!handler) {
      this.send(socket, { id, success: false, error: `unknown command: ${request.command}` });
      return;
    }

    handler(this.agent, request.payload ?? {})
      .then((result) => {
        this.send(socket, { id, success: result.success, data: result.data, error: result.error });
      })
      .catch((err) => {
        this.send(socket, { id, success: false, error: err instanceof Error ? err.message : String(err) });
      });
  }

  private parseRequest(line: string): CommandRequest | null {
    try {
      const parsed = JSON.parse(line);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.command !== 'string') {
        return null;
      }
      return { command: parsed.command, id: parsed.id, payload: parsed.payload };
    } catch {
      return null;
    }
  }

  private send(socket: any, response: CommandResponse): void {
    const data = JSON.stringify(response) + '\n';
    try {
      socket.write(data);
    } catch {
      /* ignore: socket may be closed */
    }
  }
}

/** Maps TCP command names to AgentInterface calls. */
export const COMMAND_HANDLERS: Record<
  string,
  (agent: AgentInterface, payload: unknown) => Promise<CommandResult>
> = {
  open_file: (agent, payload) => agent.openFile(String((payload as any)?.path ?? '')),
  save_file: (agent, payload) => agent.saveFile((payload as any)?.path),
  read_content: (agent, payload) => agent.readContent(String((payload as any)?.path ?? '')),
  write_content: (agent, payload) => {
    const p = payload as any;
    return agent.writeContent(String(p?.path ?? ''), typeof p?.text === 'string' ? p.text : '');
  },
  insert_text: (agent, payload) => agent.insertText(payload as any),
  replace_range: (agent, payload) => agent.replaceRange(payload as any),
  get_active_document: (agent) => {
    const result = agent.getActiveDocument();
    return Promise.resolve({ success: true, data: result });
  },
  list_open_files: (agent) => {
    const result = agent.listOpenFiles();
    return Promise.resolve({ success: true, data: result });
  },
  close_file: (agent, payload) => agent.closeFile(String((payload as any)?.docId ?? '')),
  execute_keyboard_shortcut: (agent, payload) =>
    agent.executeKeyboardShortcut(String((payload as any)?.shortcut ?? '')),
  undo: (agent, payload) => agent.undo((payload as any)?.docId),
  redo: (agent, payload) => agent.redo((payload as any)?.docId),
};
