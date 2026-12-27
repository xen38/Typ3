import { describe, expect, it, beforeEach, vi } from 'vitest';
import { TcpAgentServer, COMMAND_HANDLERS } from '@/agent/tcp-server';
import { AgentInterface } from '@/agent/agent-interface';

vi.mock('net', () => ({}));

class MockAgent {
  public calls: string[] = [];
  async openFile() { this.calls.push('open_file'); return { success: true, data: { docId: 'd1', path: 'x', name: 'x', text: 't', version: 1, formatId: 'plain-text', encoding: { charset: 'UTF-8', hasBOM: false, lineEnding: 'LF' } } }; }
  async saveFile() { this.calls.push('save_file'); return { success: true, data: { docId: 'd1', version: 1, path: 'x' } }; }
  async readContent() { this.calls.push('read_content'); return { success: true, data: { path: 'x', text: 't', encoding: { charset: 'UTF-8', hasBOM: false, lineEnding: 'LF' }, size: 1, mtimeMs: 1 } }; }
  async writeContent() { this.calls.push('write_content'); return { success: true, data: { path: 'x', version: 1, mtimeMs: 1 } }; }
  async insertText() { this.calls.push('insert_text'); return { success: true, data: { docId: 'd1', version: 2, position: 3 } }; }
  async replaceRange() { this.calls.push('replace_range'); return { success: true, data: { docId: 'd1', version: 2, start: 0, end: 1 } }; }
  getActiveDocument() { this.calls.push('get_active_document'); return { docId: 'd1', path: 'x', text: 't', version: 1, selection: { anchor: 0, head: 0 }, dirty: false, formatId: 'plain-text' }; }
  listOpenFiles() { this.calls.push('list_open_files'); return [{ docId: 'd1', path: 'x', name: 'x' }]; }
  async closeFile() { this.calls.push('close_file'); return { success: true, data: { docId: 'd1' } }; }
  async executeKeyboardShortcut() { this.calls.push('execute_keyboard_shortcut'); return { success: true, data: { shortcutId: 's', executed: true } }; }
  async undo() { this.calls.push('undo'); return { success: true, data: { docId: 'd1', version: 1, text: 't' } }; }
  async redo() { this.calls.push('redo'); return { success: true, data: { docId: 'd1', version: 1, text: 't' } }; }
}

describe('COMMAND_HANDLERS', () => {
  it('routes every command to the agent and returns {success,data}', async () => {
    const agent = new MockAgent() as any;
    const iface = new AgentInterface({} as any, {} as any);
    // Bypass constructor by calling handlers directly with a cast.
    const results: Record<string, boolean> = {};
    for (const [cmd, handler] of Object.entries(COMMAND_HANDLERS as Record<string, (agent: any, payload: any) => any>)) {
      const res = await handler(agent, {});
      results[cmd] = res.success === true;
    }
    expect(results.open_file).toBe(true);
    expect(results.save_file).toBe(true);
    expect(results.read_content).toBe(true);
    expect(results.write_content).toBe(true);
    expect(results.insert_text).toBe(true);
    expect(results.replace_range).toBe(true);
    expect(results.get_active_document).toBe(true);
    expect(results.list_open_files).toBe(true);
    expect(results.close_file).toBe(true);
    expect(results.execute_keyboard_shortcut).toBe(true);
    expect(results.undo).toBe(true);
    expect(results.redo).toBe(true);
    expect(agent.calls).toContain('open_file');
    expect(agent.calls).toContain('get_active_document');
  });
});

describe('TcpAgentServer (non-Node environment)', () => {
  it('start throws a descriptive error when net is unavailable', async () => {
    const server = new TcpAgentServer({} as any);
    await expect(server.start(1234)).rejects.toThrow(/net/);
    expect(server.isListening()).toBe(false);
    expect(server.getPort()).toBe(0);
  });
});
