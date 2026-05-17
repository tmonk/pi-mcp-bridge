import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { McpClient } from "../../index.ts";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const FIXTURE_PATH = resolve(__dirname, "..", "fixtures", "echo-mcp-server.ts");

describe("McpClient with echo MCP server", () => {
  let client: McpClient;

  beforeAll(() => {
    // Start the echo MCP server as a subprocess
    client = new McpClient(
      "npx",
      ["tsx", FIXTURE_PATH],
      undefined,
    );
    client.start();
  });

  afterAll(async () => {
    await client.stop();
  });

  it("completes the initialize handshake", async () => {
    const result = (await client.request("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "test", version: "0.1.0" },
    })) as Record<string, unknown>;

    expect(result).toBeDefined();
    expect((result.serverInfo as Record<string, unknown>)?.name).toBe(
      "echo-mcp-server-test",
    );
    expect(result.protocolVersion).toBe("2024-11-05");
  });

  it("discovers tools via tools/list", async () => {
    // Send initialized notification first
    client.notify("notifications/initialized");

    const result = (await client.request("tools/list")) as Record<
      string,
      unknown
    >;
    const tools = result.tools as Array<{ name: string }>;

    expect(tools).toHaveLength(3);
    expect(tools.map((t) => t.name)).toEqual(
      expect.arrayContaining(["echo", "greet", "add"]),
    );
  });

  it("calls the echo tool", async () => {
    const result = (await client.request("tools/call", {
      name: "echo",
      arguments: { message: "hello world" },
    })) as Record<string, unknown>;

    const content = result.content as Array<{ type: string; text: string }>;
    expect(content[0].text).toBe("Echo: hello world");
  });

  it("calls the greet tool", async () => {
    const result = (await client.request("tools/call", {
      name: "greet",
      arguments: { name: "Alice", greeting: "Hi" },
    })) as Record<string, unknown>;

    const content = result.content as Array<{ type: string; text: string }>;
    expect(content[0].text).toBe("Hi, Alice!");
  });

  it("calls the greet tool with default greeting", async () => {
    const result = (await client.request("tools/call", {
      name: "greet",
      arguments: { name: "Bob" },
    })) as Record<string, unknown>;

    const content = result.content as Array<{ type: string; text: string }>;
    expect(content[0].text).toBe("Hello, Bob!");
  });

  it("calls the add tool and returns sum", async () => {
    const result = (await client.request("tools/call", {
      name: "add",
      arguments: { a: 40, b: 2 },
    })) as Record<string, unknown>;

    const content = result.content as Array<{ type: string; text: string }>;
    expect(content[0].text).toBe("42");
  });

  it("returns error for unknown tool", async () => {
    try {
      await client.request("tools/call", {
        name: "nonexistent",
        arguments: {},
      });
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect((err as Error).message).toContain("Unknown tool");
    }
  });

  it("supports concurrent requests", async () => {
    const results = await Promise.all([
      client.request("tools/call", {
        name: "add",
        arguments: { a: 1, b: 2 },
      }),
      client.request("tools/call", {
        name: "add",
        arguments: { a: 10, b: 20 },
      }),
      client.request("tools/call", {
        name: "echo",
        arguments: { message: "concurrent" },
      }),
    ]);

    const contents = results.map((r) => {
      const c = (r as Record<string, unknown>).content as Array<{
        type: string;
        text: string;
      }>;
      return c[0].text;
    });

    expect(contents).toContain("3");
    expect(contents).toContain("30");
    expect(contents).toContain("Echo: concurrent");
  });

  it("rejects with timeout error when server is unresponsive", async () => {
    // Use a port/command that will never respond
    const badClient = new McpClient("node", ["-e", "setTimeout(() => {}, 60000); while(process.stdin.read() !== null){};"], undefined);
    badClient.start();

    await expect(
      badClient.request("tools/list", undefined, 200),
    ).rejects.toThrow(/timed out/);

    await badClient.stop();
  });
});
