import { readFileSync, writeFileSync, existsSync, statSync } from 'fs';
import { encode, decode } from '@toon-format/toon';

export interface EncodeOptions {
  indent?: number;
  delimiter?: ',' | '\t' | '|';
  lengthMarker?: '#' | false;
}

export interface DecodeOptions {
  indent?: number;
  strict?: boolean;
}

export interface ConversionStats {
  originalTokens: number;
  convertedTokens: number;
  savings: number;
  savingsPercent: number;
}

/**
 * Encode JSON to TOON format
 */
export function encodeToTOON(data: unknown, options?: EncodeOptions): string {
  try {
    return encode(data, options);
  } catch (error) {
    throw new Error(`Failed to encode to TOON: ${error}`);
  }
}

/**
 * Decode TOON to JSON
 */
export function decodeTOON(toonData: string, options?: DecodeOptions): unknown {
  try {
    return decode(toonData, options);
  } catch (error) {
    throw new Error(`Failed to decode TOON: ${error}`);
  }
}

/**
 * Read JSON file
 */
export function readJSON(filePath: string): unknown {
  try {
    const content = readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`Failed to read JSON file: ${filePath}. ${error}`);
  }
}

/**
 * Read TOON file
 */
export function readTOON(filePath: string): string {
  try {
    return readFileSync(filePath, 'utf-8');
  } catch (error) {
    throw new Error(`Failed to read TOON file: ${filePath}. ${error}`);
  }
}

/**
 * Write TOON to file
 */
export function writeTOON(filePath: string, content: string): void {
  try {
    writeFileSync(filePath, content, 'utf-8');
  } catch (error) {
    throw new Error(`Failed to write TOON file: ${filePath}. ${error}`);
  }
}

/**
 * Check if file exists
 */
export function fileExists(filePath: string): boolean {
  return existsSync(filePath);
}

/**
 * Get file modification time
 */
export function getFileModTime(filePath: string): number {
  try {
    return statSync(filePath).mtimeMs;
  } catch {
    return 0;
  }
}

/**
 * Estimate token count (rough approximation using GPT-style tokenization)
 * This is a simple heuristic: ~4 chars per token on average
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Calculate conversion statistics
 */
export function calculateStats(original: string, converted: string): ConversionStats {
  const originalTokens = estimateTokens(original);
  const convertedTokens = estimateTokens(converted);
  const savings = originalTokens - convertedTokens;
  const savingsPercent = (savings / originalTokens) * 100;

  return {
    originalTokens,
    convertedTokens,
    savings,
    savingsPercent,
  };
}
