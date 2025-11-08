#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { resolve } from 'path';
import { getOptimizedContext, batchConvertDirectory } from './file-handler.js';
import { analyzeData } from './data-analyzer.js';
import { readJSON, calculateStats } from './toon-utils.js';

// Environment configuration
const CONFIG = {
  threshold: parseFloat(process.env.TOON_THRESHOLD || '0.7'),
  autoConvert: process.env.AUTO_CONVERT !== 'false',
  cacheDir: process.env.CACHE_DIR || './.toon-cache',
};

// Define available tools
const TOOLS: Tool[] = [
  {
    name: 'get_optimized_file_context',
    description:
      'Get the optimized context for a file. Automatically returns TOON format if available and beneficial, otherwise returns original format. This is the main tool for transparent TOON optimization.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'Absolute or relative path to the file',
        },
        auto_convert: {
          type: 'boolean',
          description: 'Whether to automatically convert to TOON if beneficial (default: true)',
          default: true,
        },
        threshold: {
          type: 'number',
          description:
            'Minimum tabular eligibility threshold for TOON conversion (0-1, default: 0.7)',
          default: 0.7,
        },
      },
      required: ['file_path'],
    },
  },
  {
    name: 'analyze_data_efficiency',
    description:
      'Analyze a data file to determine if TOON conversion would be beneficial. Returns detailed metrics about the data structure and estimated token savings.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'Absolute or relative path to the file',
        },
      },
      required: ['file_path'],
    },
  },
  {
    name: 'batch_convert_directory',
    description:
      'Convert all eligible data files in a directory to TOON format. Returns lists of converted, skipped, and failed files.',
    inputSchema: {
      type: 'object',
      properties: {
        directory_path: {
          type: 'string',
          description: 'Absolute or relative path to the directory',
        },
        threshold: {
          type: 'number',
          description:
            'Minimum tabular eligibility threshold for TOON conversion (0-1, default: 0.7)',
          default: 0.7,
        },
        recursive: {
          type: 'boolean',
          description: 'Whether to process subdirectories recursively (default: false)',
          default: false,
        },
      },
      required: ['directory_path'],
    },
  },
  {
    name: 'get_conversion_metrics',
    description:
      'Get detailed conversion metrics for a file, comparing original and TOON formats. Useful for understanding token savings without actually converting.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'Absolute or relative path to the file',
        },
      },
      required: ['file_path'],
    },
  },
];

// Create MCP server
const server = new Server(
  {
    name: 'toon-context-mcp',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools: TOOLS };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (!args) {
    throw new Error('Arguments are required');
  }

  try {
    switch (name) {
      case 'get_optimized_file_context': {
        const filePath = resolve(args.file_path as string);
        const autoConvert = args.auto_convert !== false;
        const threshold = (args.threshold as number) || CONFIG.threshold;

        const result = await getOptimizedContext(filePath, {
          autoConvert,
          threshold,
          cacheDir: CONFIG.cacheDir,
        });

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  content: result.content,
                  format: result.format,
                  source: result.source,
                  converted: result.converted,
                  stats: result.stats,
                  metadata: result.metadata,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'analyze_data_efficiency': {
        const filePath = resolve(args.file_path as string);
        const data = readJSON(filePath);
        const analysis = analyzeData(data);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  file: filePath,
                  recommendedFormat: analysis.format,
                  confidence: analysis.confidence,
                  tabularEligibility: analysis.tabularEligibility,
                  reason: analysis.reason,
                  metrics: analysis.metrics,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'batch_convert_directory': {
        const dirPath = resolve(args.directory_path as string);
        const threshold = (args.threshold as number) || CONFIG.threshold;
        const recursive = args.recursive === true;

        const result = await batchConvertDirectory(dirPath, {
          threshold,
          recursive,
        });

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  directory: dirPath,
                  summary: {
                    converted: result.converted.length,
                    skipped: result.skipped.length,
                    failed: result.failed.length,
                  },
                  converted: result.converted,
                  skipped: result.skipped,
                  failed: result.failed,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_conversion_metrics': {
        const filePath = resolve(args.file_path as string);
        const data = readJSON(filePath);
        const analysis = analyzeData(data);

        // Get both formats to compare
        const { readFileSync } = await import('fs');
        const { encodeToTOON } = await import('./toon-utils.js');

        const originalContent = readFileSync(filePath, 'utf-8');
        let toonContent = '';
        let stats = null;

        if (analysis.format === 'toon') {
          toonContent = encodeToTOON(data, { indent: 2, delimiter: ',' });
          stats = calculateStats(originalContent, toonContent);
        }

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  file: filePath,
                  analysis,
                  stats,
                  recommendation:
                    analysis.format === 'toon'
                      ? 'TOON format recommended for token efficiency'
                      : `${analysis.format.toUpperCase()} format recommended: ${analysis.reason}`,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              error: error instanceof Error ? error.message : String(error),
            },
            null,
            2
          ),
        },
      ],
      isError: true,
    };
  }
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Log to stderr since stdout is used for MCP protocol
  console.error('TOON Context MCP Server running');
  console.error(`Config: threshold=${CONFIG.threshold}, autoConvert=${CONFIG.autoConvert}`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
