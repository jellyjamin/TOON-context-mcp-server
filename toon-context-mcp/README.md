# TOON Context MCP Server

An MCP (Model Context Protocol) server that automatically provides TOON-format context to coding agents, enabling transparent token efficiency optimization.

## Overview

This MCP server intercepts file requests from coding agents and automatically provides TOON-optimized versions of data files, making format conversion completely transparent to the user. When you reference a data file, the server automatically:

1. Detects if it's a data file (JSON, CSV, etc.)
2. Checks for existing `.toon` files or analyzes if conversion would be beneficial
3. Returns TOON format if it saves tokens (typically 30-60% for tabular data)
4. Falls back to original format if TOON isn't beneficial

## Features

- **Transparent Optimization**: Users reference files normally, server handles TOON conversion automatically
- **Smart Analysis**: Determines if TOON conversion would be beneficial before converting
- **Intelligent Caching**: Persists TOON versions to avoid redundant conversion
- **Batch Processing**: Convert entire directories at once
- **Detailed Metrics**: Provides token savings statistics

## Installation

```bash
cd toon-context-mcp
npm install
npm run build
```

## Configuration

### As MCP Server

Add to your MCP client configuration (e.g., Cline, Zed, or other MCP-compatible tools):

```json
{
  "mcpServers": {
    "toon-context": {
      "command": "node",
      "args": ["/path/to/toon-context-mcp/build/index.js"],
      "env": {
        "TOON_THRESHOLD": "0.7",
        "AUTO_CONVERT": "true",
        "CACHE_DIR": "./.toon-cache"
      }
    }
  }
}
```

### Environment Variables

- `TOON_THRESHOLD` (default: 0.7) - Minimum tabular eligibility (0-1) for TOON conversion
- `AUTO_CONVERT` (default: true) - Whether to automatically convert files
- `CACHE_DIR` (default: ./.toon-cache) - Directory for caching TOON files

## Available Tools

### 1. get_optimized_file_context

**Main tool for transparent TOON optimization.**

```typescript
{
  file_path: string;      // Path to the file
  auto_convert?: boolean; // Auto-convert if beneficial (default: true)
  threshold?: number;     // Tabular eligibility threshold 0-1 (default: 0.7)
}
```

**Returns:**
- Optimized file content (TOON if beneficial, original otherwise)
- Format used (toon, json, csv, or original)
- Token savings statistics
- Metadata about the conversion

**Example:**
```json
{
  "content": "users[100]{id,name,email}:\n  1,Alice,alice@example.com\n  ...",
  "format": "toon",
  "source": "users.toon",
  "converted": true,
  "stats": {
    "originalTokens": 1250,
    "convertedTokens": 520,
    "savings": 730,
    "savingsPercent": 58.4
  },
  "metadata": {
    "originalFile": "users.json",
    "toonFile": "users.toon",
    "cached": false,
    "reason": "Converted to TOON (92% tabular, ~55% savings)"
  }
}
```

### 2. analyze_data_efficiency

**Analyze if TOON conversion would be beneficial.**

```typescript
{
  file_path: string; // Path to the file
}
```

**Returns:**
- Recommended format (toon, json, or csv)
- Confidence level
- Tabular eligibility percentage
- Detailed metrics and reasoning

**Example:**
```json
{
  "file": "/path/to/data.json",
  "recommendedFormat": "toon",
  "confidence": 0.9,
  "tabularEligibility": 85.5,
  "reason": "High tabular eligibility (86%) with primitive fields - TOON saves ~48% tokens",
  "metrics": {
    "totalArrays": 3,
    "uniformArrays": 3,
    "nestedDepth": 2,
    "primitiveFields": 450,
    "totalFields": 450,
    "estimatedSavings": 48
  }
}
```

### 3. batch_convert_directory

**Convert all eligible files in a directory to TOON.**

```typescript
{
  directory_path: string; // Path to directory
  threshold?: number;     // Eligibility threshold (default: 0.7)
  recursive?: boolean;    // Process subdirectories (default: false)
}
```

**Returns:**
- Lists of converted, skipped, and failed files
- Summary statistics

**Example:**
```json
{
  "directory": "/path/to/data",
  "summary": {
    "converted": 15,
    "skipped": 8,
    "failed": 1
  },
  "converted": ["users.json", "products.json", ...],
  "skipped": ["config.json", "package.json", ...],
  "failed": [
    {"file": "corrupt.json", "error": "Invalid JSON"}
  ]
}
```

### 4. get_conversion_metrics

**Get detailed metrics comparing original and TOON formats.**

```typescript
{
  file_path: string; // Path to the file
}
```

**Returns:**
- Data analysis
- Token savings comparison
- Recommendation

## Testing

### Interactive Inspector

Test the server tools interactively:

```bash
npm run inspector
```

This provides a command-line interface to test each tool with your own files.

### Manual Testing

```bash
# Start the server
npm start

# In another terminal, test with MCP client or use the inspector
```

## Usage Examples

### Example 1: Automatic Optimization

When a coding agent requests a file:

```
Agent: "Read users.json and analyze the data"
```

The MCP server:
1. Detects `users.json` is a data file
2. Analyzes structure (finds 90% tabular eligibility)
3. Converts to TOON (saves 55% tokens)
4. Returns TOON content to agent
5. Caches `users.toon` for future use

**Result:** Agent receives optimized context without knowing about TOON format, saving tokens automatically.

### Example 2: Batch Processing

```
Agent: "Process all JSON files in the data/ directory"
```

MCP server:
1. Calls `batch_convert_directory` for data/
2. Converts all eligible files to TOON
3. Returns summary of conversions

### Example 3: Analysis Before Processing

```
Agent: "Should I use TOON for this large dataset?"
```

MCP server:
1. Calls `analyze_data_efficiency` on the file
2. Returns detailed analysis and recommendation
3. Agent makes informed decision

## File Exclusions

The server automatically excludes system files from TOON conversion:
- `package.json`, `package-lock.json`
- `tsconfig.json`, `jsconfig.json`
- `.eslintrc.json`, `.prettierrc.json`
- `settings.json`, `launch.json`
- Other configuration files

## When TOON Is Used

TOON format is recommended when:
- **High tabular eligibility** (≥70%): Uniform arrays of objects
- **Primitive fields** (≥70%): Simple values (strings, numbers, booleans)
- **Moderate nesting** (<4 levels): Not deeply nested
- **Significant savings** (>10%): Token reduction is meaningful

TOON is NOT used when:
- Data is deeply nested (≥4 levels)
- Low tabular eligibility (≤20%)
- Non-uniform data structures
- Pure flat tables (CSV is better)

## Architecture

```
toon-context-mcp/
├── src/
│   ├── index.ts           # Main MCP server
│   ├── inspector.ts       # Testing tool
│   ├── file-handler.ts    # File operations & conversion logic
│   ├── data-analyzer.ts   # Data structure analysis
│   └── toon-utils.ts      # TOON encoding/decoding utilities
├── build/                 # Compiled JavaScript
├── package.json
├── tsconfig.json
└── README.md
```

## Integration with Coding Agents

### Cline (VSCode Extension)

Add to Cline's MCP settings:

```json
{
  "toon-context": {
    "command": "node",
    "args": ["/path/to/toon-context-mcp/build/index.js"]
  }
}
```

### Zed Editor

Add to `~/.config/zed/settings.json`:

```json
{
  "context_servers": {
    "toon-context": {
      "command": "node",
      "args": ["/path/to/toon-context-mcp/build/index.js"]
    }
  }
}
```

### Factory.ai Droid

Since Droid uses MCP for tools, you can configure it in the MCP configuration directory.

## Performance

- **Conversion Time**: ~10-50ms for typical JSON files
- **Cache Lookups**: <1ms for cached TOON files
- **Memory Usage**: Minimal (streaming not required for typical files)
- **Token Savings**: 30-60% for uniform tabular data

## Troubleshooting

### Server Not Starting

```bash
# Check if dependencies are installed
npm install

# Rebuild
npm run build

# Check for errors
node build/index.js
```

### Files Not Being Converted

- Check `TOON_THRESHOLD` is not too high (default: 0.7)
- Use `analyze_data_efficiency` to see why conversion is skipped
- Ensure `AUTO_CONVERT` is set to true

### Cached Files Out of Date

Cached TOON files are automatically invalidated when source files change. To manually clear cache:

```bash
rm -rf ./.toon-cache
# Or delete individual .toon files
```

## Development

```bash
# Watch mode for development
npm run dev

# Build
npm run build

# Test with inspector
npm run inspector
```

## Related Projects

- [TOON Format](https://github.com/toon-format/toon) - Official TOON implementation
- [Model Context Protocol](https://github.com/modelcontextprotocol) - MCP specification
- [Factory.ai Droid](https://factory.ai/) - AI coding assistant

## License

MIT License - See [LICENSE](../LICENSE) file
