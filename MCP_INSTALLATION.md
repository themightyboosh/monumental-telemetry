# MCP Installation Guide

**Configure Claude Code to use Monumental Telemetry globally across all your projects.**

---

## How It Works

The MCP server automatically detects which telemetry service to connect to based on the **current working directory** where Claude Code is running:

1. Claude Code starts the MCP server
2. The wrapper script (`start-mcp.sh`) looks for `.env` file in the current directory (and parent directories)
3. It reads `TELEMETRY_URL` and `MCP_SECRET` from the `.env` file
4. MCP connects to the project-specific telemetry service

**Result:** Each project can have its own telemetry service, and Claude Code will automatically connect to the right one.

---

## Installation

### Step 1: Add to Claude Code Global Config

Add this to your global Claude Code MCP configuration:

**Location:** `~/.claude/.mcp.json` (or your Claude Code config file)

```json
{
  "mcpServers": {
    "monumental-telemetry": {
      "type": "stdio",
      "command": "/Users/danielcrowder/Desktop/Projects/monumental-telemetry/packages/mcp/start-mcp.sh",
      "args": []
    }
  }
}
```

**IMPORTANT:** Update the path if you moved the telemetry project to a different location.

### Step 2: Restart Claude Code

After adding the MCP server, restart Claude Code to load the new configuration.

---

## Per-Project Configuration

In **each project** that uses Monumental Telemetry, add a `.env` file:

```bash
# .env in your project root
TELEMETRY_URL=http://localhost:8093
MCP_SECRET=dev-secret-change-in-production
```

**Example project structures:**

```
/Users/you/projects/app-1/
├── .env                    # TELEMETRY_URL=http://localhost:8093
├── src/
└── package.json

/Users/you/projects/app-2/
├── .env                    # TELEMETRY_URL=http://localhost:8094 (different port!)
├── src/
└── package.json

/Users/you/projects/app-3/
├── .env                    # TELEMETRY_URL=https://telemetry.prod.com (remote!)
├── src/
└── package.json
```

When Claude Code is run in each project directory, it will automatically connect to the correct telemetry service.

---

## Usage Examples

Once configured, use these commands in Claude Code from any project:

### Resources (Quick Access)
- `"Show me telemetry://services/health"`
- `"Show me telemetry://errors/today"`
- `"Show me telemetry://stats/realtime"`

### Prompts (AI-Powered Analysis)
- `"Run investigate_error_spike"`
- `"Run service_health_report"`
- `"Run debug_user_session with sessionId='abc123'"`
- `"Run error_triage"`

### Tools (Automatic)
- `"Check for errors using monumental-telemetry"`
- `"Analyze recent logs"`
- `"Show me errors from the last hour"`

---

## Verification

### Test the MCP Connection

1. Open Claude Code in a project with a `.env` file
2. Run: `"Show me telemetry://services/health"`
3. You should see the health status of your telemetry service

If you get an error:
- Check the telemetry service is running (`curl http://localhost:8093/health`)
- Verify `.env` file exists and has correct `TELEMETRY_URL` and `MCP_SECRET`
- Check the MCP wrapper script is executable: `ls -la /path/to/start-mcp.sh`
- Restart Claude Code

### View MCP Logs

The MCP wrapper script logs to stderr:
- `[MCP] Loading environment from: /path/to/.env`
- `[MCP] Connecting to: http://localhost:8093`

If you don't see these messages, the MCP may not be running correctly.

---

## Multiple Telemetry Services

You can run multiple telemetry services simultaneously on different ports:

### Terminal 1 (Project A)
```bash
cd /path/to/monumental-telemetry
PORT=8093 pnpm dev
```

### Terminal 2 (Project B)
```bash
cd /path/to/monumental-telemetry
PORT=8094 pnpm dev
```

Then in each project's `.env`:

**Project A:**
```
TELEMETRY_URL=http://localhost:8093
MCP_SECRET=secret-a
```

**Project B:**
```
TELEMETRY_URL=http://localhost:8094
MCP_SECRET=secret-b
```

---

## Troubleshooting

### MCP not finding .env file
**Symptom:** MCP logs show "No .env file found, using defaults"

**Solution:** Ensure Claude Code is running from the project directory (not a subdirectory).

### Wrong telemetry service
**Symptom:** MCP connects to wrong service or shows old data

**Solution:**
1. Check `TELEMETRY_URL` in `.env` is correct
2. Verify the telemetry service is running on that URL
3. Restart Claude Code to reload MCP configuration

### Permission denied error
**Symptom:** `/bin/bash: start-mcp.sh: Permission denied`

**Solution:**
```bash
chmod +x /path/to/monumental-telemetry/packages/mcp/start-mcp.sh
```

### MCP Secret mismatch
**Symptom:** "403 Forbidden: Invalid MCP secret"

**Solution:** Ensure `MCP_SECRET` in project's `.env` matches the telemetry service's `.env`

---

## Advanced: Docker-based Telemetry

If you run telemetry service in Docker, update your project's `.env`:

```
# Using Docker Compose
TELEMETRY_URL=http://localhost:8093
MCP_SECRET=your-secret

# Using remote/production telemetry
TELEMETRY_URL=https://telemetry.yourapp.com
MCP_SECRET=prod-secret-from-env-vars
```

---

## Uninstall

To remove the MCP integration:

1. Remove the `monumental-telemetry` entry from `~/.claude/.mcp.json`
2. Restart Claude Code

The MCP server will no longer be available.

---

## Next Steps

- Set up telemetry services for each project
- Add `.env` files to all projects
- Use MCP prompts for AI-powered debugging
- Integrate React hook or Express transport in your apps

---

**Questions?** See [README.md](./README.md) or [SETUP.md](./SETUP.md)
