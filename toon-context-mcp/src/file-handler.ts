import { readFileSync, readdirSync, statSync } from 'fs';
import { join, extname, dirname, basename } from 'path';
import { analyzeData } from './data-analyzer.js';
import {
  encodeToTOON,
  readJSON,
  readTOON,
  writeTOON,
  fileExists,
  getFileModTime,
  calculateStats,
} from './toon-utils.js';

// Files to exclude from TOON conversion
const SYSTEM_FILES = new Set([
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'jsconfig.json',
  'composer.json',
  '.eslintrc.json',
  '.prettierrc.json',
  'settings.json',
  'launch.json',
]);

export interface OptimizedContext {
  content: string;
  format: 'toon' | 'json' | 'csv' | 'original';
  source: string;
  converted: boolean;
  stats?: {
    originalTokens: number;
    convertedTokens: number;
    savings: number;
    savingsPercent: number;
  };
  metadata: {
    originalFile: string;
    toonFile?: string;
    cached: boolean;
    reason: string;
  };
}

/**
 * Check if a file is a data file that could benefit from TOON
 */
export function isDataFile(filePath: string): boolean {
  const ext = extname(filePath).toLowerCase();
  const name = basename(filePath);

  // Exclude system files
  if (SYSTEM_FILES.has(name)) {
    return false;
  }

  // Include common data file extensions
  return ['.json', '.csv', '.yaml', '.yml'].includes(ext);
}

/**
 * Get the TOON file path for a given file
 */
export function getToonFilePath(filePath: string): string {
  const ext = extname(filePath);
  return filePath.replace(new RegExp(`${ext}$`), '.toon');
}

/**
 * Check if TOON version is up-to-date
 */
export function isToonCacheValid(originalFile: string, toonFile: string): boolean {
  if (!fileExists(toonFile)) {
    return false;
  }

  const originalModTime = getFileModTime(originalFile);
  const toonModTime = getFileModTime(toonFile);

  return toonModTime >= originalModTime;
}

/**
 * Determine if file would benefit from TOON conversion
 */
export function wouldBenefitFromTOON(
  filePath: string,
  threshold: number = 0.7
): { beneficial: boolean; analysis?: any } {
  try {
    const ext = extname(filePath).toLowerCase();

    // Only analyze JSON files for now
    if (ext !== '.json') {
      return { beneficial: false };
    }

    const data = readJSON(filePath);
    const analysis = analyzeData(data);

    // TOON is beneficial if:
    // 1. Format is 'toon'
    // 2. Tabular eligibility is above threshold
    // 3. Estimated savings are significant (>10%)
    const beneficial =
      analysis.format === 'toon' &&
      analysis.tabularEligibility >= threshold * 100 &&
      analysis.metrics.estimatedSavings > 10;

    return { beneficial, analysis };
  } catch (error) {
    return { beneficial: false };
  }
}

/**
 * Get optimized file context (main function)
 */
export async function getOptimizedContext(
  requestedFile: string,
  options: {
    autoConvert?: boolean;
    threshold?: number;
    cacheDir?: string;
  } = {}
): Promise<OptimizedContext> {
  const { autoConvert = true, threshold = 0.7 } = options;

  // Check if this is a data file
  if (!isDataFile(requestedFile)) {
    const content = readFileSync(requestedFile, 'utf-8');
    return {
      content,
      format: 'original',
      source: requestedFile,
      converted: false,
      metadata: {
        originalFile: requestedFile,
        cached: false,
        reason: 'Not a data file',
      },
    };
  }

  // Check for existing TOON version
  const toonFile = getToonFilePath(requestedFile);

  if (fileExists(toonFile) && isToonCacheValid(requestedFile, toonFile)) {
    const content = readTOON(toonFile);
    const originalContent = readFileSync(requestedFile, 'utf-8');
    const stats = calculateStats(originalContent, content);

    return {
      content,
      format: 'toon',
      source: toonFile,
      converted: false,
      stats,
      metadata: {
        originalFile: requestedFile,
        toonFile,
        cached: true,
        reason: 'Using cached TOON version',
      },
    };
  }

  // Check if conversion would be beneficial
  const { beneficial, analysis } = wouldBenefitFromTOON(requestedFile, threshold);

  if (beneficial && autoConvert) {
    try {
      const data = readJSON(requestedFile);
      const toonContent = encodeToTOON(data, { indent: 2, delimiter: ',' });

      // Cache the TOON version
      writeTOON(toonFile, toonContent);

      const originalContent = readFileSync(requestedFile, 'utf-8');
      const stats = calculateStats(originalContent, toonContent);

      return {
        content: toonContent,
        format: 'toon',
        source: toonFile,
        converted: true,
        stats,
        metadata: {
          originalFile: requestedFile,
          toonFile,
          cached: false,
          reason: `Converted to TOON (${analysis.tabularEligibility.toFixed(0)}% tabular, ~${analysis.metrics.estimatedSavings.toFixed(0)}% savings)`,
        },
      };
    } catch (error) {
      // Fall back to original if conversion fails
      const content = readFileSync(requestedFile, 'utf-8');
      return {
        content,
        format: 'json',
        source: requestedFile,
        converted: false,
        metadata: {
          originalFile: requestedFile,
          cached: false,
          reason: `Conversion failed: ${error}`,
        },
      };
    }
  }

  // Return original file
  const content = readFileSync(requestedFile, 'utf-8');
  return {
    content,
    format: 'json',
    source: requestedFile,
    converted: false,
    metadata: {
      originalFile: requestedFile,
      cached: false,
      reason: analysis
        ? `Not beneficial for TOON (${analysis.reason})`
        : 'Analysis not available',
    },
  };
}

/**
 * Batch convert directory
 */
export async function batchConvertDirectory(
  dirPath: string,
  options: {
    threshold?: number;
    recursive?: boolean;
  } = {}
): Promise<{
  converted: string[];
  skipped: string[];
  failed: { file: string; error: string }[];
}> {
  const { threshold = 0.7, recursive = false } = options;
  const converted: string[] = [];
  const skipped: string[] = [];
  const failed: { file: string; error: string }[] = [];

  function processDirectory(path: string) {
    try {
      const entries = readdirSync(path);

      for (const entry of entries) {
        const fullPath = join(path, entry);
        const stat = statSync(fullPath);

        if (stat.isDirectory() && recursive) {
          processDirectory(fullPath);
        } else if (stat.isFile() && isDataFile(fullPath)) {
          try {
            const { beneficial } = wouldBenefitFromTOON(fullPath, threshold);

            if (beneficial) {
              const data = readJSON(fullPath);
              const toonContent = encodeToTOON(data, { indent: 2, delimiter: ',' });
              const toonFile = getToonFilePath(fullPath);
              writeTOON(toonFile, toonContent);
              converted.push(fullPath);
            } else {
              skipped.push(fullPath);
            }
          } catch (error) {
            failed.push({
              file: fullPath,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }
      }
    } catch (error) {
      failed.push({
        file: path,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  processDirectory(dirPath);

  return { converted, skipped, failed };
}
