/**
 * Stdio MCP server for the job tracker. Standalone like whatsapp-bot/: run with
 * tsx, reuses the app's services, never touches Next.js APIs.
 *
 * stdout carries the JSON-RPC protocol — every log must go to stderr.
 */
import path from "node:path";
import { config } from "dotenv";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

// Keep stray console output from dependencies off the protocol channel.
console.log = console.info = console.debug = console.error;

// MCP clients start this from any directory, so .env is resolved from this file.
// Variables already set in the environment win over .env. `debug: false` because
// dotenv's debug output goes to stdout.
config({ path: path.resolve(__dirname, "..", ".env"), quiet: true, debug: false });

function fail(message: string): never {
  console.error(`[mcp-jobs] ${message}`);
  process.exit(1);
}

async function main() {
  if (!process.env.DATABASE_URL) fail("DATABASE_URL belum diisi (cek .env di root repo).");

  // Imported only now: lib/prisma reads DATABASE_URL as soon as it is loaded.
  const { default: prisma } = await import("@/lib/prisma");
  const { registerTools } = await import("./tools");

  const server = new McpServer({ name: "adaloker-jobs", version: "0.2.0" });
  registerTools(server);

  const shutdown = async () => {
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await server.connect(new StdioServerTransport());
  console.error("[mcp-jobs] siap");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  fail(`Gagal start: ${message.replace(/postgres(ql)?:\/\/\S+/gi, "[DATABASE_URL]")}`);
});
