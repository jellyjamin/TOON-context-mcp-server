#!/bin/bash

# TOON Context MCP Server Test Script

set -e

echo "╔══════════════════════════════════════════╗"
echo "║  TOON Context MCP Server Test Suite     ║"
echo "╚══════════════════════════════════════════╝"
echo ""

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
MCP_DIR="$SCRIPT_DIR/toon-context-mcp"

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Test function
test_command() {
  local test_name="$1"
  local test_command="$2"
  
  echo -n "Testing: $test_name... "
  
  if eval "$test_command" >/dev/null 2>&1; then
    echo -e "${GREEN}✓ PASS${NC}"
    TESTS_PASSED=$((TESTS_PASSED + 1))
    return 0
  else
    echo -e "${RED}✗ FAIL${NC}"
    TESTS_FAILED=$((TESTS_FAILED + 1))
    return 1
  fi
}

# Change to MCP directory
cd "$MCP_DIR"

echo -e "${BLUE}[1/6] Checking dependencies...${NC}"
test_command "node_modules exists" "test -d node_modules"
test_command "package.json exists" "test -f package.json"
test_command "TypeScript installed" "npm list typescript --depth=0"

echo ""
echo -e "${BLUE}[2/6] Building project...${NC}"
test_command "Build succeeds" "npm run build"
test_command "Build output exists" "test -d build"
test_command "index.js created" "test -f build/index.js"
test_command "inspector.js created" "test -f build/inspector.js"

echo ""
echo -e "${BLUE}[3/6] Testing data analyzer...${NC}"
test_command "Analyze users.json" "node -e \"
const { analyzeData } = require('./build/data-analyzer.js');
const { readJSON } = require('./build/toon-utils.js');
const data = readJSON('./examples/users.json');
const analysis = analyzeData(data);
if (analysis.format !== 'toon' || analysis.tabularEligibility !== 100) {
  throw new Error('Analysis failed');
}
\""

test_command "Analyze nested-data.json" "node -e \"
const { analyzeData } = require('./build/data-analyzer.js');
const { readJSON } = require('./build/toon-utils.js');
const data = readJSON('./examples/nested-data.json');
const analysis = analyzeData(data);
if (analysis.format !== 'json' || analysis.metrics.nestedDepth !== 4) {
  throw new Error('Analysis failed');
}
\""

echo ""
echo -e "${BLUE}[4/6] Testing file handler...${NC}"
test_command "Optimize users.json" "node -e \"
const { getOptimizedContext } = require('./build/file-handler.js');
(async () => {
  const result = await getOptimizedContext('./examples/users.json');
  if (result.format !== 'toon') {
    throw new Error('Expected TOON format, got: ' + result.format);
  }
})();
\""

test_command "TOON file created" "test -f examples/users.toon"

test_command "Cached TOON file used" "node -e \"
const { getOptimizedContext } = require('./build/file-handler.js');
(async () => {
  const result = await getOptimizedContext('./examples/users.json');
  if (!result.metadata.cached) {
    throw new Error('Cache not used');
  }
})();
\""

test_command "Nested data not converted" "node -e \"
const { getOptimizedContext } = require('./build/file-handler.js');
(async () => {
  const result = await getOptimizedContext('./examples/nested-data.json');
  if (result.format !== 'json' || result.converted) {
    throw new Error('Should not convert nested data');
  }
})();
\""

echo ""
echo -e "${BLUE}[5/6] Testing token savings...${NC}"
test_command "Token savings calculated" "node -e \"
const { getOptimizedContext } = require('./build/file-handler.js');
(async () => {
  const result = await getOptimizedContext('./examples/users.json');
  if (!result.stats || result.stats.savingsPercent < 30) {
    throw new Error('Expected at least 30% savings');
  }
})();
\""

test_command "Savings > 50%" "node -e \"
const { getOptimizedContext } = require('./build/file-handler.js');
(async () => {
  const result = await getOptimizedContext('./examples/users.json');
  if (result.stats.savingsPercent < 50) {
    throw new Error('Expected > 50% savings for uniform data');
  }
})();
\""

echo ""
echo -e "${BLUE}[6/6] Testing file exclusions...${NC}"
test_command "System files excluded" "node -e \"
const { isDataFile } = require('./build/file-handler.js');
if (isDataFile('package.json') || isDataFile('tsconfig.json')) {
  throw new Error('System files should be excluded');
}
\""

test_command "Data files included" "node -e \"
const { isDataFile } = require('./build/file-handler.js');
if (!isDataFile('data.json') || !isDataFile('test.csv')) {
  throw new Error('Data files should be included');
}
\""

echo ""
echo "═══════════════════════════════════════════"
echo -e "${GREEN}Tests Passed: $TESTS_PASSED${NC}"
echo -e "${RED}Tests Failed: $TESTS_FAILED${NC}"
echo "═══════════════════════════════════════════"

if [ $TESTS_FAILED -eq 0 ]; then
  echo ""
  echo -e "${GREEN}✓ All tests passed!${NC}"
  echo ""
  echo "Next steps:"
  echo "  1. Configure your MCP client (see README.md)"
  echo "  2. Test with the inspector: npm run inspector"
  echo "  3. Start using transparent TOON optimization!"
  exit 0
else
  echo ""
  echo -e "${RED}✗ Some tests failed. Please check the errors above.${NC}"
  exit 1
fi
