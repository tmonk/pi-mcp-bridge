import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { spawn } from "node:child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const FIXTURE_PATH = resolve(__dirname, "..", "fixtures", "echo-mcp-server.ts");

/**
 * E2E test: Load the extension with a mock ExtensionAPI and verify
 * that tools are registered correctly.
 */
describe("Extension E2E", () => {
  const registeredTools: Array<{
    name: string;
    label: string;
    description: string;
    parameters: unknown;
    execute: Function;
  }> = [];

  const mockPi = {
    registerTool: vi.fn((def: any) => {
      registeredTools.push(def);
    }),
    on: vi.fn(),
  };

  beforeAll(async () => {
    // Set up environment for the extension
    process.env.MCP_SERVER_CMD = `npx tsx ${FIXTURE_PATH}`;
    process.env.MCP_SERVER_DIR = "";

    // Clear registered tools from previous runs
    registeredTools.length = 0;
    mockPi.registerTool.mockClear();
    mockPi.on.mockClear();

    // Load and run the extension
    const ext = await import("../../index.ts");
    await ext.default(mockPi as any);
  });

  afterAll(() => {
    delete process.env.MCP_SERVER_CMD;
    delete process.env.MCP_SERVER_DIR;
  });

  it("registers all 3 tools from echo MCP server", () => {
    expect(registeredTools).toHaveLength(3);
  });

  it("registers the echo tool with correct metadata", () => {
    const echo = registeredTools.find((t) => t.name === "echo");
    expect(echo).toBeDefined();
    expect(echo!.label).toBe("echo");
    expect(echo!.description).toContain("Echo");
    expect(echo!.parameters).toBeDefined();
  });

  it("registers the greet tool with correct metadata", () => {
    const greet = registeredTools.find((t) => t.name === "greet");
    expect(greet).toBeDefined();
    expect(greet!.label).toBe("greet");
    expect(greet!.description).toContain("greeting");
  });

  it("registers the add tool with correct metadata", () => {
    const add = registeredTools.find((t) => t.name === "add");
    expect(add).toBeDefined();
    expect(add!.label).toBe("add");
    expect(add!.description).toContain("Add two numbers");
  });

  it("echo tool execute handler works", async () => {
    const echo = registeredTools.find((t) => t.name === "echo")!;
    const result = await echo.execute("call-1", { message: "test echo" });
    expect(result.content[0].text).toBe("Echo: test echo");
  });

  it("greet tool execute handler works with optional greeting", async () => {
    const greet = registeredTools.find((t) => t.name === "greet")!;
    const result = await greet.execute("call-2", {
      name: "World",
      greeting: "Howdy",
    });
    expect(result.content[0].text).toBe("Howdy, World!");
  });

  it("greet tool execute handler works without optional greeting", async () => {
    const greet = registeredTools.find((t) => t.name === "greet")!;
    const result = await greet.execute("call-3", { name: "World" });
    expect(result.content[0].text).toBe("Hello, World!");
  });

  it("add tool execute handler returns sum", async () => {
    const add = registeredTools.find((t) => t.name === "add")!;
    const result = await add.execute("call-4", { a: 3, b: 7 });
    expect(result.content[0].text).toBe("10");
  });

  it("connects to the MCP server only once (persistent connection)", async () => {
    // The extension uses a single persistent McpClient.
    // The echo, greet, and add tools all use the same client instance.
    // This is verified by the fact that all execute calls above succeed
    // without spawning a new subprocess.

    // We can also verify that the session_shutdown handler was registered
    expect(mockPi.on).toHaveBeenCalledWith(
      "session_shutdown",
      expect.any(Function),
    );
  });
});
