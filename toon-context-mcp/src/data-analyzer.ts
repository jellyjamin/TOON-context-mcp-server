/**
 * Analyzes data structures to determine optimal format (TOON, JSON, or CSV)
 */

export interface DataAnalysis {
  format: 'toon' | 'json' | 'csv';
  confidence: number;
  tabularEligibility: number;
  reason: string;
  metrics: {
    totalArrays: number;
    uniformArrays: number;
    nestedDepth: number;
    primitiveFields: number;
    totalFields: number;
    estimatedSavings: number;
  };
}

/**
 * Analyze data structure to determine best format
 */
export function analyzeData(data: unknown): DataAnalysis {
  const metrics = {
    totalArrays: 0,
    uniformArrays: 0,
    nestedDepth: 0,
    primitiveFields: 0,
    totalFields: 0,
    estimatedSavings: 0,
  };

  analyzeStructure(data, metrics, 0);

  const tabularEligibility =
    metrics.totalArrays > 0 ? (metrics.uniformArrays / metrics.totalArrays) * 100 : 0;

  const primitiveRatio =
    metrics.totalFields > 0 ? (metrics.primitiveFields / metrics.totalFields) * 100 : 0;

  return determineFormat(metrics, tabularEligibility, primitiveRatio);
}

function analyzeStructure(
  data: unknown,
  metrics: {
    totalArrays: number;
    uniformArrays: number;
    nestedDepth: number;
    primitiveFields: number;
    totalFields: number;
  },
  depth: number
): void {
  if (depth > metrics.nestedDepth) {
    metrics.nestedDepth = depth;
  }

  if (Array.isArray(data)) {
    metrics.totalArrays++;

    if (data.length === 0) return;

    if (data.every((item) => typeof item === 'object' && item !== null && !Array.isArray(item))) {
      const firstKeys = Object.keys(data[0]).sort();
      const allHaveSameKeys = data.every((item) => {
        const keys = Object.keys(item).sort();
        return keys.length === firstKeys.length && keys.every((k, i) => k === firstKeys[i]);
      });

      if (allHaveSameKeys) {
        const allPrimitive = data.every((item) =>
          Object.values(item).every((v) => isPrimitive(v))
        );

        if (allPrimitive) {
          metrics.uniformArrays++;
        }
      }

      data.forEach((item) => {
        Object.values(item).forEach((value) => {
          metrics.totalFields++;
          if (isPrimitive(value)) {
            metrics.primitiveFields++;
          }
          analyzeStructure(value, metrics, depth + 1);
        });
      });
    } else {
      data.forEach((item) => analyzeStructure(item, metrics, depth + 1));
    }
  } else if (typeof data === 'object' && data !== null) {
    Object.values(data).forEach((value) => {
      analyzeStructure(value, metrics, depth + 1);
    });
  }
}

function isPrimitive(value: unknown): boolean {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  );
}

function determineFormat(
  metrics: {
    totalArrays: number;
    uniformArrays: number;
    nestedDepth: number;
    primitiveFields: number;
    totalFields: number;
  },
  tabularEligibility: number,
  primitiveRatio: number
): DataAnalysis {
  // Pure flat tabular data → CSV
  if (
    tabularEligibility === 100 &&
    primitiveRatio === 100 &&
    metrics.nestedDepth <= 1 &&
    metrics.totalArrays === 1
  ) {
    return {
      format: 'csv',
      confidence: 0.95,
      tabularEligibility,
      reason: 'Pure flat tabular data - CSV is most efficient',
      metrics: { ...metrics, estimatedSavings: 0 },
    };
  }

  // Deeply nested (≥4 levels) → JSON
  if (metrics.nestedDepth >= 4) {
    return {
      format: 'json',
      confidence: 0.9,
      tabularEligibility,
      reason: `Deeply nested structure (${metrics.nestedDepth} levels) - JSON is more efficient`,
      metrics: { ...metrics, estimatedSavings: 0 },
    };
  }

  // Very low tabular eligibility (≤20%) → JSON
  if (tabularEligibility <= 20) {
    return {
      format: 'json',
      confidence: 0.85,
      tabularEligibility,
      reason: `Low tabular eligibility (${tabularEligibility.toFixed(0)}%) - non-uniform data better in JSON`,
      metrics: { ...metrics, estimatedSavings: 0 },
    };
  }

  // Semi-uniform (40-60%) with many nested fields → JSON
  if (tabularEligibility >= 40 && tabularEligibility <= 60 && primitiveRatio < 70) {
    return {
      format: 'json',
      confidence: 0.7,
      tabularEligibility,
      reason: `Semi-uniform structure (${tabularEligibility.toFixed(0)}% tabular) with nested fields - JSON preferred`,
      metrics: { ...metrics, estimatedSavings: 0 },
    };
  }

  // High tabular eligibility (≥70%) → TOON
  if (tabularEligibility >= 70 && primitiveRatio >= 70) {
    const estimatedSavings = Math.min(40 + (tabularEligibility - 70) * 0.5, 60);
    return {
      format: 'toon',
      confidence: 0.9,
      tabularEligibility,
      reason: `High tabular eligibility (${tabularEligibility.toFixed(0)}%) with primitive fields - TOON saves ~${estimatedSavings.toFixed(0)}% tokens`,
      metrics: { ...metrics, estimatedSavings },
    };
  }

  // Moderate tabular eligibility (60-70%) → TOON if mostly primitives
  if (tabularEligibility >= 60 && primitiveRatio >= 80) {
    const estimatedSavings = 30 + (tabularEligibility - 60) * 1.0;
    return {
      format: 'toon',
      confidence: 0.75,
      tabularEligibility,
      reason: `Good tabular structure (${tabularEligibility.toFixed(0)}%) - TOON saves ~${estimatedSavings.toFixed(0)}% tokens`,
      metrics: { ...metrics, estimatedSavings },
    };
  }

  // Default: JSON for anything else
  return {
    format: 'json',
    confidence: 0.6,
    tabularEligibility,
    reason: `Mixed structure (${tabularEligibility.toFixed(0)}% tabular, ${primitiveRatio.toFixed(0)}% primitive) - JSON is safer`,
    metrics: { ...metrics, estimatedSavings: 0 },
  };
}
