import { describe, it, expect, beforeEach, vi } from "vitest";

describe("loadConfig", () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...OLD_ENV };
    delete process.env.MCP_SERVER_CMD;
    delete process.env.MCP_SERVER_DIR;
    delete process.env.MCP_SERVER_ARGS;
  });

  it("returns null when MCP_SERVER_CMD is not set", async () => {
    const { loadConfig } = await import("../../index.ts");
    expect(loadConfig()).toBeNull();
  });

  it("returns null when MCP_SERVER_CMD is empty", async () => {
    process.env.MCP_SERVER_CMD = "";
    const { loadConfig } = await import("../../index.ts");
    expect(loadConfig()).toBeNull();
  });

  it("returns null when MCP_SERVER_CMD is whitespace", async () => {
    process.env.MCP_SERVER_CMD = "   ";
    const { loadConfig } = await import("../../index.ts");
    expect(loadConfig()).toBeNull();
  });

  it("parses basic config from MCP_SERVER_CMD", async () => {
    process.env.MCP_SERVER_CMD = "python -m my_server";
    const { loadConfig } = await import("../../index.ts");
    const config = loadConfig();
    expect(config).not.toBeNull();
    expect(config!.serverCmd).toBe("python -m my_server");
    expect(config!.serverDir).toBe("");
    expect(config!.serverArgs).toEqual([]);
  });

  it("includes MCP_SERVER_DIR when set", async () => {
    process.env.MCP_SERVER_CMD = "node server.js";
    process.env.MCP_SERVER_DIR = "/opt/mcp-server";
    const { loadConfig } = await import("../../index.ts");
    const config = loadConfig();
    expect(config!.serverDir).toBe("/opt/mcp-server");
  });

  it("parses MCP_SERVER_ARGS as JSON array", async () => {
    process.env.MCP_SERVER_CMD = "my-server";
    process.env.MCP_SERVER_ARGS = '["--port", "8080", "--verbose"]';
    const { loadConfig } = await import("../../index.ts");
    const config = loadConfig();
    expect(config!.serverArgs).toEqual(["--port", "8080", "--verbose"]);
  });

  it("ignores malformed MCP_SERVER_ARGS JSON", async () => {
    process.env.MCP_SERVER_CMD = "my-server";
    process.env.MCP_SERVER_ARGS = "not-json";
    const { loadConfig } = await import("../../index.ts");
    const config = loadConfig();
    expect(config!.serverArgs).toEqual([]);
  });

  it("ignores non-array MCP_SERVER_ARGS JSON", async () => {
    process.env.MCP_SERVER_CMD = "my-server";
    process.env.MCP_SERVER_ARGS = '{"key": "value"}';
    const { loadConfig } = await import("../../index.ts");
    const config = loadConfig();
    expect(config!.serverArgs).toEqual([]);
  });
});
