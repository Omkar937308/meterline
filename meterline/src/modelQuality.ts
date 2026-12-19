
export type QualityCategory =
  | 'overall'
  | 'coding'
  | 'reasoning'
  | 'chatbot'

export type ModelBenchmark = {
  model: string
  developer: string
  category: QualityCategory
  score: number
  benchmark: string
  source: string
  lastVerified: string
}

// Verified benchmark data will be added here.

export const modelBenchmarks: ModelBenchmark[] = [
  {
    model: 'aiand/openai/gpt-oss-120b',
    developer: 'OpenAI',
    category: 'coding',
    score: 26.00,
    benchmark: 'SWE-bench Verified',
    source: 'https://www.swebench.com/',
    lastVerified: '2025-08-07'
  }
]


export function getVerifiedBenchmark(
  model: string,
  category: QualityCategory
): ModelBenchmark | undefined {
  return modelBenchmarks.find(
    item =>
      item.model.toLowerCase() === model.toLowerCase() &&
      item.category === category
  )
}

