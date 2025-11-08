# TOON Context MCP Server Examples

This directory contains example data files for testing the MCP server.

## Example Files

### users.json
**Type:** Uniform tabular data  
**Expected Result:** TOON conversion recommended  
**Estimated Savings:** ~50-60%

A simple list of users with consistent fields. Perfect candidate for TOON format.

### nested-data.json
**Type:** Nested hierarchical data  
**Expected Result:** JSON format recommended  
**Reason:** Deep nesting and non-uniform structure

Company data with nested locations and products. Better kept in JSON.

## Testing Commands

### Using the Inspector

```bash
# From toon-context-mcp directory
npm run inspector

# Then select:
# 1. get_optimized_file_context
# Enter file path: examples/users.json
```

### Using MCP Client

If you have an MCP client configured (like Cline or Zed), you can:

1. Request the file through the MCP tool
2. The server will automatically optimize it
3. Compare token counts

### Expected Results

#### users.json

**Analysis:**
- Tabular eligibility: ~100%
- Recommended format: TOON
- Estimated savings: ~55%

**Conversion:**
```
users[5]{id,name,email,role,status,created}:
  1,Alice Johnson,alice@example.com,admin,active,2024-01-15
  2,Bob Smith,bob@example.com,user,active,2024-02-20
  ...
```

#### nested-data.json

**Analysis:**
- Tabular eligibility: ~40%
- Nesting depth: 4 levels
- Recommended format: JSON
- Reason: Deep nesting, non-uniform structure

**Result:** Original JSON format maintained

## Creating Your Own Test Data

1. Add JSON files to this directory
2. Use the inspector to analyze them
3. Check if TOON conversion is beneficial
4. Compare token counts

### Good Candidates for TOON

- Database exports (tables)
- API response arrays
- Log aggregations
- Analytics data
- User/product lists

### Poor Candidates for TOON

- Deeply nested configs
- Non-uniform data
- Mixed-type arrays
- Small datasets (<10 items)
