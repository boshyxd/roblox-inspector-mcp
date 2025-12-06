# Roblox Inspector MCP Plugin Installation Guide

This plugin is shared with [robloxstudio-mcp](https://github.com/boshyxd/robloxstudio-mcp). It provides the bridge between your AI assistant and Roblox Studio.

## Quick Installation

### Method 1: Roblox Creator Store (Easiest)
1. Visit: https://create.roblox.com/store/asset/132985143757536
2. Click **"Install"** button
3. Plugin automatically opens in Studio

### Method 2: Direct Download
1. Download `MCPPlugin.rbxmx` from this folder
2. Save to your plugins folder:
   - **Windows**: `%LOCALAPPDATA%/Roblox/Plugins/`
   - **macOS**: `~/Documents/Roblox/Plugins/`
3. Restart Roblox Studio

## Setup

### 1. Enable HTTP Requests (Required)
**Game Settings** > **Security** > Enable **"Allow HTTP Requests"**

### 2. Activate the Plugin
Click **"MCP Server"** in the Plugins toolbar
- Green = Connected
- Red = Disconnected (normal until MCP server runs)

### 3. Configure MCP Client

**For Claude Code:**
```bash
claude mcp add roblox-inspector-mcp -- npx -y roblox-inspector-mcp
```

**For Claude Desktop:**
```json
{
  "mcpServers": {
    "roblox-inspector": {
      "command": "npx",
      "args": ["-y", "roblox-inspector-mcp"]
    }
  }
}
```

## Troubleshooting

- **HTTP 403 Forbidden**: Enable "Allow HTTP Requests" in Game Settings
- **Plugin Disconnected**: Normal when MCP server isn't running
- **Connection Issues**: Check Windows Firewall isn't blocking localhost:3002

## Note

This is the same plugin used by the full [robloxstudio-mcp](https://github.com/boshyxd/robloxstudio-mcp). The inspector version just exposes a read-only subset of tools.
