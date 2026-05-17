#!/usr/bin/env node
/**
 * A minimal MCP echo server for integration testing.
 * Speaks MCP stdio protocol (JSON-RPC 2.0 over stdin/stdout).
 *
 * Supported tools:
 *   - echo(message: string) → returns the message
 *   - greet(name: string, greeting?: string) → returns a greeting
 *   - add(a: number, b: number) → returns the sum
 */

import readline from "node:readline";

let initialized = false;

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on("line", (line: string) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let msg: any;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    return;
  }

  handleMessage(msg);
});

function send(id: number | null, result?: unknown, error?: { code: number; message: string }) {
  const response: Record<string, unknown> = { jsonrpc: "2.0" };
  if (id !== null) response.id = id;
  if (error) {
    response.error = error;
  } else {
    response.result = result;
  }
  process.stdout.write(JSON.stringify(response) + "\n");
}

function handleMessage(msg: any) {
  const { id, method, params } = msg;

  switch (method) {
    case "initialize": {
      initialized = false;
      send(id, {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "echo-mcp-server-test", version: "0.1.0" },
      });
      break;
    }

    case "notifications/initialized": {
      initialized = true;
      // Notification — no response
      break;
    }

    case "tools/list": {
      if (!initialized) {
        send(id, undefined, { code: -32000, message: "Server not initialized" });
        break;
      }
      send(id, {
        tools: [
          {
            name: "echo",
            description: "Echo back the input message",
            inputSchema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  description: "Message to echo",
                },
              },
              required: ["message"],
            },
          },
          {
            name: "greet",
            description: "Generate a greeting",
            inputSchema: {
              type: "object",
              properties: {
                name: {
                  type: "string",
                  description: "Name to greet",
                },
                greeting: {
                  type: "string",
                  description: "Optional greeting prefix",
                },
              },
              required: ["name"],
            },
          },
          {
            name: "add",
            description: "Add two numbers",
            inputSchema: {
              type: "object",
              properties: {
                a: {
                  type: "number",
                  description: "First number",
                },
                b: {
                  type: "number",
                  description: "Second number",
                },
              },
              required: ["a", "b"],
            },
          },
        ],
      });
      break;
    }

    case "tools/call": {
      if (!initialized) {
        send(id, undefined, { code: -32000, message: "Server not initialized" });
        break;
      }
      const toolName = params?.name;
      const args = (params?.arguments ?? {}) as Record<string, unknown>;

      switch (toolName) {
        case "echo": {
          const message = String(args.message ?? "");
          send(id, {
            content: [{ type: "text", text: `Echo: ${message}` }],
          });
          break;
        }
        case "greet": {
          const name = String(args.name ?? "World");
          const greeting = args.greeting ? String(args.greeting) : "Hello";
          send(id, {
            content: [{ type: "text", text: `${greeting}, ${name}!` }],
          });
          break;
        }
        case "add": {
          const a = Number(args.a ?? 0);
          const b = Number(args.b ?? 0);
          send(id, {
            content: [{ type: "text", text: String(a + b) }],
          });
          break;
        }
        default: {
          send(id, undefined, {
            code: -32601,
            message: `Unknown tool: ${toolName}`,
          });
        }
      }
      break;
    }

    case "shutdown": {
      send(id, null);
      process.exit(0);
      break;
    }

    default: {
      send(id, undefined, { code: -32601, message: `Unknown method: ${method}` });
    }
  }
}
