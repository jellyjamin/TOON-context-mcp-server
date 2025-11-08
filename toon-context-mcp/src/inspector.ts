#!/usr/bin/env node

/**
 * MCP Inspector - Test tool for TOON Context MCP Server
 * 
 * This tool allows you to interactively test the MCP server tools
 * without needing a full MCP client.
 */

import { createInterface } from 'readline';
import { resolve } from 'path';
import { getOptimizedContext, batchConvertDirectory } from './file-handler.js';
import { analyzeData } from './data-analyzer.js';
import { readJSON, calculateStats, encodeToTOON } from './toon-utils.js';

const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function testGetOptimizedContext() {
  console.log('\n=== Test: get_optimized_file_context ===\n');
  const filePath = await question('Enter file path: ');
  const autoConvert = (await question('Auto convert? (y/n, default: y): ')) !== 'n';
  const thresholdStr = await question('Threshold (0-1, default: 0.7): ');
  const threshold = thresholdStr ? parseFloat(thresholdStr) : 0.7;

  try {
    const result = await getOptimizedContext(resolve(filePath), {
      autoConvert,
      threshold,
    });

    console.log('\n--- Result ---');
    console.log('Format:', result.format);
    console.log('Source:', result.source);
    console.log('Converted:', result.converted);
    console.log('Metadata:', result.metadata);

    if (result.stats) {
      console.log('\nStats:');
      console.log('  Original tokens:', result.stats.originalTokens);
      console.log('  Converted tokens:', result.stats.convertedTokens);
      console.log('  Savings:', result.stats.savings, `(${result.stats.savingsPercent.toFixed(1)}%)`);
    }

    console.log('\n--- Content Preview (first 500 chars) ---');
    console.log(result.content.substring(0, 500));
    if (result.content.length > 500) {
      console.log('...(truncated)...');
    }
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : String(error));
  }
}

async function testAnalyzeDataEfficiency() {
  console.log('\n=== Test: analyze_data_efficiency ===\n');
  const filePath = await question('Enter file path: ');

  try {
    const data = readJSON(resolve(filePath));
    const analysis = analyzeData(data);

    console.log('\n--- Analysis Result ---');
    console.log('Recommended format:', analysis.format.toUpperCase());
    console.log('Confidence:', (analysis.confidence * 100).toFixed(0) + '%');
    console.log('Tabular eligibility:', analysis.tabularEligibility.toFixed(1) + '%');
    console.log('Reason:', analysis.reason);
    console.log('\nMetrics:');
    console.log('  Total arrays:', analysis.metrics.totalArrays);
    console.log('  Uniform arrays:', analysis.metrics.uniformArrays);
    console.log('  Nesting depth:', analysis.metrics.nestedDepth);
    console.log('  Primitive fields:', analysis.metrics.primitiveFields, '/', analysis.metrics.totalFields);
    if (analysis.metrics.estimatedSavings > 0) {
      console.log('  Estimated savings:', analysis.metrics.estimatedSavings.toFixed(0) + '%');
    }
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : String(error));
  }
}

async function testBatchConvert() {
  console.log('\n=== Test: batch_convert_directory ===\n');
  const dirPath = await question('Enter directory path: ');
  const thresholdStr = await question('Threshold (0-1, default: 0.7): ');
  const threshold = thresholdStr ? parseFloat(thresholdStr) : 0.7;
  const recursive = (await question('Recursive? (y/n, default: n): ')) === 'y';

  try {
    const result = await batchConvertDirectory(resolve(dirPath), {
      threshold,
      recursive,
    });

    console.log('\n--- Result ---');
    console.log('Converted:', result.converted.length);
    console.log('Skipped:', result.skipped.length);
    console.log('Failed:', result.failed.length);

    if (result.converted.length > 0) {
      console.log('\nConverted files:');
      result.converted.forEach((file) => console.log('  ✓', file));
    }

    if (result.skipped.length > 0) {
      console.log('\nSkipped files:');
      result.skipped.forEach((file) => console.log('  ⊘', file));
    }

    if (result.failed.length > 0) {
      console.log('\nFailed files:');
      result.failed.forEach((item) => console.log('  ✗', item.file, '-', item.error));
    }
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : String(error));
  }
}

async function testGetConversionMetrics() {
  console.log('\n=== Test: get_conversion_metrics ===\n');
  const filePath = await question('Enter file path: ');

  try {
    const data = readJSON(resolve(filePath));
    const analysis = analyzeData(data);

    console.log('\n--- Analysis ---');
    console.log('Recommended format:', analysis.format.toUpperCase());
    console.log('Reason:', analysis.reason);

    if (analysis.format === 'toon') {
      const { readFileSync } = await import('fs');
      const originalContent = readFileSync(resolve(filePath), 'utf-8');
      const toonContent = encodeToTOON(data, { indent: 2, delimiter: ',' });
      const stats = calculateStats(originalContent, toonContent);

      console.log('\n--- Conversion Metrics ---');
      console.log('Original tokens:', stats.originalTokens);
      console.log('TOON tokens:', stats.convertedTokens);
      console.log('Savings:', stats.savings, `(${stats.savingsPercent.toFixed(1)}%)`);
      console.log('\n✓ TOON format recommended for token efficiency');
    } else {
      console.log('\n⊘', analysis.format.toUpperCase(), 'format recommended');
    }
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : String(error));
  }
}

async function main() {
  console.log('╔══════════════════════════════════════════╗');
  console.log('║  TOON Context MCP Server Inspector      ║');
  console.log('╚══════════════════════════════════════════╝\n');

  while (true) {
    console.log('\nAvailable tools:');
    console.log('  1. get_optimized_file_context');
    console.log('  2. analyze_data_efficiency');
    console.log('  3. batch_convert_directory');
    console.log('  4. get_conversion_metrics');
    console.log('  5. Exit');

    const choice = await question('\nSelect tool (1-5): ');

    switch (choice) {
      case '1':
        await testGetOptimizedContext();
        break;
      case '2':
        await testAnalyzeDataEfficiency();
        break;
      case '3':
        await testBatchConvert();
        break;
      case '4':
        await testGetConversionMetrics();
        break;
      case '5':
        console.log('\nGoodbye!');
        rl.close();
        process.exit(0);
      default:
        console.log('\nInvalid choice. Please select 1-5.');
    }
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
