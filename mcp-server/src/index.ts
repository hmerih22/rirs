#!/usr/bin/env node
// MCP strežnik Librarium: agentu omogoči uporabo knjižnice prek obstoječega REST API.
// Komunikacija po stdio; dnevnik gre na stderr, ker je stdout rezerviran za protokol.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { LibrariumApi, readConfig } from "./api.js";
import { createServer } from "./server.js";

const config = readConfig();
// dokumentacija repozitorija: mcp-server/dist/index.js -> ../../docs/
const docsDir = new URL("../../docs/", import.meta.url);

const server = createServer(new LibrariumApi(config), docsDir);
await server.connect(new StdioServerTransport());
console.error(`MCP strežnik Librarium teče (API ${config.apiUrl}).`);
