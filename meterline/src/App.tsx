import { getVerifiedBenchmark } from './modelQuality'
import { useState, useEffect, type FormEvent } from 'react'
import './App.css'

type PricingModel = {
  model: string
  provider: string
  developer: string
  mode?: string
  inputPrice: number
  outputPrice: number
  supportsPromptCaching?: boolean
  cacheReadPrice?: number | null
  cacheCreationPrice?: number | null
  batchInputPrice?: number | null
  batchOutputPrice?: number | null
  currency?: string
  unit?: string
}

type ComparisonResult = {
  model: string
  provider: string
  developer: string
  monthlyCost: number
  yearlyCost: number
  monthlySavings: number
  yearlySavings: number
  savingsPercentage: number
  isCurrent: boolean
}

type VerifiedComparisonResult = ComparisonResult & {
  benchmark: NonNullable<ReturnType<typeof getVerifiedBenchmark>>
}

type CostSummary = {
  currentNormalCost: number
  selectedOptimizedCost: number
  monthlySavings: number
  yearlySavings: number
  batchSavings: number
  cachingSavings: number
  optimizationSavings: number
}

function formatUSD(value: number): string {
  if (!Number.isFinite(value)) return 'N/A'

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumSignificantDigits: 8
  }).format(value)
}

const excludedKeywords = [
  'embedding',
  'embed',
  'rerank',
  'whisper',
  'transcribe',
  'tts',
  'audio',
  'speech',
  'image',
  'flux',
  'abliteration',
  'dall-e',
  'imagen',
  'veo',
  'sora',
  'moderation',
  'computer-use',
  'realtime',
  'sample_spec',
  'ft:',
  'babbage',
  'davinci'
]

function isEligibleTextModel(item: PricingModel): boolean {
  if (!item || typeof item !== 'object') return false

  const model = String(item.model || '').trim().toLowerCase()
  const mode = String(item.mode || '').trim().toLowerCase()

  const inputPrice = Number(item.inputPrice)
  const outputPrice = Number(item.outputPrice)

  const validMode = ['chat', 'completion'].includes(mode)

  const validPricing =
    item.inputPrice != null &&
    item.outputPrice != null &&
    Number.isFinite(inputPrice) &&
    Number.isFinite(outputPrice) &&
    inputPrice >= 0 &&
    outputPrice >= 0 &&
    !(inputPrice === 0 && outputPrice === 0) &&
    String(item.currency || '').trim().toUpperCase() === 'USD' &&
    String(item.unit || '').trim().toLowerCase() === 'per token'

  const isExcluded = excludedKeywords.some(keyword =>
    model.includes(keyword)
  )

  return (
    Boolean(model) &&
    Boolean(String(item.provider || '').trim()) &&
    validMode &&
    validPricing &&
    !isExcluded
  )
}

function App() {
  const [showForm, setShowForm] = useState(false)

  const [workload, setWorkload] = useState({
    developer: '',
    provider: '',
    model: '',
    requests: '',
    inputTokens: '',
    outputTokens: '',
    taskType: '',
    quality: '',
    repeatedPrefix: '0',
    batchTraffic: '0'
  })

  const [pricing, setPricing] = useState<PricingModel[]>([])
  const [loadingPricing, setLoadingPricing] = useState(true)
  const [pricingError, setPricingError] = useState('')

  const [comparisonResults, setComparisonResults] =
    useState<ComparisonResult[]>([])

  const [selectedBenchmark, setSelectedBenchmark] =
    useState<ReturnType<typeof getVerifiedBenchmark>>(undefined)

  const [costSummary, setCostSummary] =
    useState<CostSummary | null>(null)

  const clearComparisonResults = () => {
    setComparisonResults([])
    setSelectedBenchmark(undefined)
    setCostSummary(null)
  }

  // Fetch Live AI Pricing
  useEffect(() => {
    const fetchPricing = async () => {
      try {
        const response = await fetch(
          'http://localhost:5000/api/pricing'
        )

        if (!response.ok) {
          throw new Error('Failed to fetch pricing')
        }

        const data = await response.json()

        if (!data.success || !Array.isArray(data.models)) {
          throw new Error('Pricing data unavailable')
        }

        setPricing(data.models)
      } catch (error) {
        console.error('Pricing Error:', error)
        setPricingError('Unable to load live pricing')
      } finally {
        setLoadingPricing(false)
      }
    }

    fetchPricing()
  }, [])

  const textPricing = pricing.filter(isEligibleTextModel)

  const developers = [
    ...new Set(
      textPricing
        .map(item => String(item.developer || '').trim())
        .filter(Boolean)
    )
  ].sort()

  const allProviders = [
    ...new Set(
      textPricing
        .map(item => String(item.provider || '').trim())
        .filter(Boolean)
    )
  ].sort()

  const providers = [
    ...new Set(
      textPricing
        .filter(
          item =>
            String(item.developer || '').trim() === workload.developer
        )
        .map(item => String(item.provider || '').trim())
        .filter(Boolean)
    )
  ].sort()

  const availableModels = textPricing
    .filter(item => {
      const developer = String(item.developer || '').trim()
      const provider = String(item.provider || '').trim()

      return (
        developer === workload.developer &&
        provider === workload.provider
      )
    })
    .sort((a, b) => a.model.localeCompare(b.model))

  // Verified coding benchmarks
  const verifiedModels: VerifiedComparisonResult[] = comparisonResults
    .map(item => ({
      ...item,
      benchmark:
        workload.taskType === 'Code Generation'
          ? getVerifiedBenchmark(item.model, 'coding')
          : undefined
    }))
    .filter(
      (item): item is VerifiedComparisonResult =>
        item.benchmark !== undefined
    )

  const bestBudget = comparisonResults[0]

  const topThreeRecommendations = comparisonResults
    .filter(item => !item.isCurrent)
    .slice(0, 3)

  const bestVerifiedQuality = [...verifiedModels].sort(
    (a, b) => b.benchmark.score - a.benchmark.score
  )[0]

  const bestValue = [...verifiedModels].sort(
    (a, b) => a.monthlyCost - b.monthlyCost
  )[0]

  const qualityRecommendation =
    workload.quality === 'Must Stay Frontier'
      ? undefined
      : workload.quality === 'Good Enough Is Fine'
        ? undefined
        : workload.quality === 'Cheapest That Works'
          ? bestBudget
          : undefined

  // Calculate AI Cost and Compare Models
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    const selectedModel = textPricing.find(
      item =>
        String(item.developer || '').trim() === workload.developer &&
        `${String(item.provider || '').trim()}|||${item.model}` ===
          workload.model
    )

    if (!selectedModel) {
      alert('Please select a valid AI Model')
      return
    }

    const requests = Number(workload.requests)
    const inputTokens = Number(workload.inputTokens)
    const outputTokens = Number(workload.outputTokens)
    const repeatedPrefix = Number(workload.repeatedPrefix)
    const batchTraffic = Number(workload.batchTraffic)

    if (
      !Number.isFinite(repeatedPrefix) ||
      !Number.isFinite(batchTraffic) ||
      repeatedPrefix < 0 ||
      repeatedPrefix > 100 ||
      batchTraffic < 0 ||
      batchTraffic > 100
    ) {
      alert('Please enter percentages between 0 and 100')
      return
    }

    if (
      !Number.isFinite(requests) ||
      !Number.isFinite(inputTokens) ||
      !Number.isFinite(outputTokens) ||
      requests <= 0 ||
      inputTokens < 0 ||
      outputTokens < 0 ||
      inputTokens + outputTokens <= 0
    ) {
      alert('Please enter valid requests and token values')
      return
    }

    const selectedInputPrice = Number(selectedModel.inputPrice)
    const selectedOutputPrice = Number(selectedModel.outputPrice)

    if (
      !Number.isFinite(selectedInputPrice) ||
      !Number.isFinite(selectedOutputPrice) ||
      selectedInputPrice < 0 ||
      selectedOutputPrice < 0 ||
      (selectedInputPrice === 0 && selectedOutputPrice === 0)
    ) {
      alert('Selected model pricing is unavailable')
      return
    }

    // 1. Current model normal cost (no discounts)
    const currentInputCost =
      requests * inputTokens * selectedInputPrice

    const currentOutputCost =
      requests * outputTokens * selectedOutputPrice

    const currentNormalCost =
      currentInputCost + currentOutputCost

    // 2. Calculate optimized cost for any model
    const calculateMonthlyModelCost = (item: PricingModel) => {
      const inputPrice = Number(item.inputPrice)
      const outputPrice = Number(item.outputPrice)

      const batchRequests =
        requests * (batchTraffic / 100)

      const normalRequests =
        requests - batchRequests

      const batchPricingAvailable =
        typeof item.batchInputPrice === 'number' &&
        typeof item.batchOutputPrice === 'number' &&
        Number.isFinite(item.batchInputPrice) &&
        Number.isFinite(item.batchOutputPrice) &&
        item.batchInputPrice >= 0 &&
        item.batchOutputPrice >= 0

      // Batch pricing applies only when valid batch prices exist
      const batchInputCost = batchPricingAvailable
        ? batchRequests * inputTokens * item.batchInputPrice!
        : batchRequests * inputTokens * inputPrice

      const batchOutputCost = batchPricingAvailable
        ? batchRequests * outputTokens * item.batchOutputPrice!
        : batchRequests * outputTokens * outputPrice

      // Prompt caching availability
      const cachingAvailable =
        item.supportsPromptCaching === true &&
        typeof item.cacheReadPrice === 'number' &&
        typeof item.cacheCreationPrice === 'number' &&
        Number.isFinite(item.cacheReadPrice) &&
        Number.isFinite(item.cacheCreationPrice) &&
        item.cacheReadPrice >= 0 &&
        item.cacheCreationPrice >= 0

      let normalInputCost = 0

      if (
        cachingAvailable &&
        normalRequests > 0 &&
        repeatedPrefix > 0
      ) {
        const prefixTokens =
          inputTokens * (repeatedPrefix / 100)

        const uncachedTokens =
          inputTokens - prefixTokens

        // Assumption: first normal request creates the cache
        const cacheCreationCost =
          prefixTokens * item.cacheCreationPrice!

        // Remaining normal requests read from cache
        const cacheReadCost =
          Math.max(normalRequests - 1, 0) *
          prefixTokens *
          item.cacheReadPrice!

        const uncachedInputCost =
          normalRequests *
          uncachedTokens *
          inputPrice

        normalInputCost =
          cacheCreationCost +
          cacheReadCost +
          uncachedInputCost
      } else {
        normalInputCost =
          normalRequests * inputTokens * inputPrice
      }

      const normalOutputCost =
        normalRequests * outputTokens * outputPrice

      return (
        batchInputCost +
        batchOutputCost +
        normalInputCost +
        normalOutputCost
      )
    }

    // 3. Selected model optimized cost
    const selectedOptimizedCost =
      calculateMonthlyModelCost(selectedModel)

    // 4. Calculate savings breakdown for selected model
    const batchRequests =
      requests * (batchTraffic / 100)

    const normalRequests =
      requests - batchRequests

    const selectedBatchPricingAvailable =
      typeof selectedModel.batchInputPrice === 'number' &&
      typeof selectedModel.batchOutputPrice === 'number' &&
      Number.isFinite(selectedModel.batchInputPrice) &&
      Number.isFinite(selectedModel.batchOutputPrice) &&
      selectedModel.batchInputPrice >= 0 &&
      selectedModel.batchOutputPrice >= 0

    const batchSavings = selectedBatchPricingAvailable
      ? batchRequests * inputTokens *
          (selectedInputPrice - selectedModel.batchInputPrice!) +
        batchRequests * outputTokens *
          (selectedOutputPrice - selectedModel.batchOutputPrice!)
      : 0

    const selectedCachingAvailable =
      selectedModel.supportsPromptCaching === true &&
      typeof selectedModel.cacheReadPrice === 'number' &&
      typeof selectedModel.cacheCreationPrice === 'number' &&
      Number.isFinite(selectedModel.cacheReadPrice) &&
      Number.isFinite(selectedModel.cacheCreationPrice) &&
      selectedModel.cacheReadPrice >= 0 &&
      selectedModel.cacheCreationPrice >= 0

    let cachingSavings = 0

    if (
      selectedCachingAvailable &&
      normalRequests > 0 &&
      repeatedPrefix > 0
    ) {
      const prefixTokens =
        inputTokens * (repeatedPrefix / 100)

      const normalPrefixCost =
        normalRequests * prefixTokens * selectedInputPrice

      const cacheCreationCost =
        prefixTokens * selectedModel.cacheCreationPrice!

      const cacheReadCost =
        Math.max(normalRequests - 1, 0) *
        prefixTokens *
        selectedModel.cacheReadPrice!

      cachingSavings =
        normalPrefixCost -
        cacheCreationCost -
        cacheReadCost
    }

    // 5. Total optimization savings for selected model
    const optimizationSavings =
      currentNormalCost - selectedOptimizedCost

    // 6. Compare all eligible models against normal current cost
    const results = textPricing
      .map(item => {
        const monthlyCost =
          calculateMonthlyModelCost(item)

        const yearlyCost =
          monthlyCost * 12

        const monthlySavings =
          currentNormalCost - monthlyCost

        const yearlySavings =
          monthlySavings * 12

        const savingsPercentage =
          currentNormalCost > 0
            ? (monthlySavings / currentNormalCost) * 100
            : 0

        return {
          model: item.model,
          provider: item.provider,
          developer: item.developer || 'Other',
          monthlyCost,
          yearlyCost,
          monthlySavings,
          yearlySavings,
          savingsPercentage,
          isCurrent:
            item.model === selectedModel.model &&
            item.provider === selectedModel.provider &&
            item.developer === selectedModel.developer
        }
      })
      .filter(
        item =>
          Number.isFinite(item.monthlyCost) &&
          item.monthlyCost >= 0 &&
          Number.isFinite(item.yearlyCost) &&
          Number.isFinite(item.monthlySavings)
      )
      .sort((a, b) => a.monthlyCost - b.monthlyCost)

    // 7. Benchmark
    const benchmarkForSelectedModel =
      workload.taskType === 'Code Generation'
        ? getVerifiedBenchmark(selectedModel.model, 'coding')
        : undefined

    // 8. Save results
    setSelectedBenchmark(benchmarkForSelectedModel)
    setComparisonResults(results)

    setCostSummary({
      currentNormalCost,
      selectedOptimizedCost,
      monthlySavings: optimizationSavings,
      yearlySavings: optimizationSavings * 12,
      batchSavings,
      cachingSavings,
      optimizationSavings
    })

    console.log('Meterline AI Cost Analysis:', {
      currentModel: selectedModel.model,
      developer: selectedModel.developer,
      provider: selectedModel.provider,
      currentInputCost,
      currentOutputCost,
      currentNormalCost,
      selectedOptimizedCost,
      batchSavings,
      cachingSavings,
      optimizationSavings,
      yearlyNormalCost: currentNormalCost * 12,
      yearlyOptimizedCost: selectedOptimizedCost * 12,
      yearlySavings: optimizationSavings * 12,
      comparison: results
    })

    console.log(
      'Selected Coding Benchmark:',
      benchmarkForSelectedModel
    )

    setTimeout(() => {
      document.getElementById('comparison')?.scrollIntoView({
        behavior: 'smooth'
      })
    }, 100)
  }

  // Open Workload Form
  const openForm = () => {
    setShowForm(true)

    setTimeout(() => {
      document.getElementById('workload')?.scrollIntoView({
        behavior: 'smooth'
      })
    }, 100)
  }
  return (
    <div className="app">
      {/* Navbar */}
      <nav className="navbar">
        <h2 className="logo">
          Meterline<span>.</span>
        </h2>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#about">About</a>
        </div>

        <button className="nav-button" onClick={openForm}>
          Get Started →
        </button>
      </nav>

      {/* Hero Section */}
      <section className="hero" id="home">
        <div className="hero-content">
          <span className="tag">
            ⚡ AI COST OPTIMIZATION PLATFORM
          </span>

          <h1>
            Reduce Your AI Costs.
            <br />
            <span>Maximize Performance.</span>
          </h1>

          <p>
            Discover smarter AI models, optimize your API
            spending and save money with Meterline.
          </p>

          <button className="primary-button" onClick={openForm}>
            Optimize My Costs →
          </button>
        </div>

        <div className="hero-visual">
          <div className="dashboard-card">
            <div className="dashboard-top">
              <span>✳ Meterline</span>
              <span className="live">● Live Analytics</span>
            </div>

            <h3>AI Spending Overview</h3>

            <div className="chart">
              <div className="chart-line">
                <span>₹</span>
                <span>↓</span>
                <span>↗</span>
                <span>↓</span>
                <span>↘</span>
              </div>
            </div>

            <div className="saving">
              <strong>40%</strong>
              <span>Illustrative Potential Savings</span>
            </div>
          </div>
        </div>
      </section>

      {/* Workload Form */}
      {showForm && (
        <section className="workload-section" id="workload">
          <div className="workload-container">
            <div className="section-heading">
              <div className="pricing-status">
                {loadingPricing ? (
                  <p>Loading Live AI Pricing...</p>
                ) : pricingError ? (
                  <p style={{ color: 'red' }}>
                    {pricingError}
                  </p>
                ) : (
                  <p style={{ color: 'green' }}>
                    ✓ Live Pricing Connected!
                    {' '}{textPricing.length} Text Models Available
                    {' | '}{allProviders.length} API Providers Available
                    {' | '}{developers.length} Developers Available
                  </p>
                )}
              </div>

              <span>▥</span>

              <h2>Analyze Your AI Workload</h2>

              <p>
                Tell us about your AI usage. We'll help you find
                the most cost-effective solution.
              </p>
            </div>

            <form className="workload-form" onSubmit={handleSubmit}>
              {/* AI Model Developer */}
              <div className="form-group">
                <label>🧠 AI Model Developer</label>

                <select
                  required
                  value={workload.developer}
                  disabled={loadingPricing || !!pricingError}
                  onChange={e => {
                    setWorkload({
                      ...workload,
                      developer: e.target.value,
                      provider: '',
                      model: ''
                    })
                    clearComparisonResults()
                  }}
                >
                  <option value="">Select AI Developer</option>

                  {developers.map(developer => (
                    <option key={developer} value={developer}>
                      {developer}
                    </option>
                  ))}
                </select>
              </div>

              {/* API Provider */}
              <div className="form-group">
                <label>🌐 API Provider</label>

                <select
                  required
                  value={workload.provider}
                  disabled={
                    loadingPricing ||
                    !!pricingError ||
                    !workload.developer
                  }
                  onChange={e => {
                    setWorkload({
                      ...workload,
                      provider: e.target.value,
                      model: ''
                    })
                    clearComparisonResults()
                  }}
                >
                  <option value="">Select API Provider</option>

                  {providers.map(provider => (
                    <option key={provider} value={provider}>
                      {provider}
                    </option>
                  ))}
                </select>
              </div>

              {/* Current AI Model */}
              <div className="form-group">
                <label>📦 Current AI Model</label>

                <select
                  required
                  value={workload.model}
                  disabled={
                    loadingPricing ||
                    !!pricingError ||
                    !workload.provider
                  }
                  onChange={e => {
                    setWorkload({
                      ...workload,
                      model: e.target.value
                    })
                    clearComparisonResults()
                  }}
                >
                  <option value="">Select AI Model</option>

                  {availableModels.map(item => (
                    <option
                      key={`${item.provider}-${item.model}`}
                      value={`${item.provider}|||${item.model}`}
                    >
                      {item.model}
                    </option>
                  ))}
                </select>

                {workload.provider && availableModels.length === 0 && (
                  <p>No text models available for this selection.</p>
                )}
              </div>

              {/* Monthly Requests */}
              <div className="form-group">
                <label>📅 Monthly Requests</label>

                <input
                  required
                  type="number"
                  min="1"
                  placeholder="e.g. 40000"
                  value={workload.requests}
                  onChange={e =>
                    setWorkload({
                      ...workload,
                      requests: e.target.value
                    })
                  }
                />
              </div>

              {/* Input Tokens */}
              <div className="form-group">
                <label>▤ Average Input Tokens</label>

                <input
                  required
                  type="number"
                  min="0"
                  placeholder="e.g. 2000"
                  value={workload.inputTokens}
                  onChange={e =>
                    setWorkload({
                      ...workload,
                      inputTokens: e.target.value
                    })
                  }
                />
              </div>

              {/* Output Tokens */}
              <div className="form-group">
                <label>▤ Average Output Tokens</label>

                <input
                  required
                  type="number"
                  min="0"
                  placeholder="e.g. 500"
                  value={workload.outputTokens}
                  onChange={e =>
                    setWorkload({
                      ...workload,
                      outputTokens: e.target.value
                    })
                  }
                />
              </div>

              {/* Task Type */}
              <div className="form-group">
                <label>◆ Task Type</label>

                <select
                  required
                  value={workload.taskType}
                  onChange={e =>
                    setWorkload({
                      ...workload,
                      taskType: e.target.value
                    })
                  }
                >
                  <option value="">Select Task</option>
                  <option>Chatbot</option>
                  <option>Code Generation</option>
                  <option>Summarization</option>
                  <option>Data Extraction</option>
                  <option>RAG / Q&A</option>
                  <option>Agentic / Multi-step</option>
                  <option>Other</option>
                </select>
              </div>

              {/* Repeated Prompt Prefix */}
              <div className="form-group">
                <label>🔁 Repeated Prompt Prefix (%)</label>

                <input
                  type="number"
                  min="0"
                  max="100"
                  required
                  placeholder="e.g. 30"
                  value={workload.repeatedPrefix}
                  onChange={e =>
                    setWorkload({
                      ...workload,
                      repeatedPrefix: e.target.value
                    })
                  }
                />
              </div>

              {/* Batch Traffic */}
              <div className="form-group">
                <label>📦 Batch Traffic (%)</label>

                <input
                  type="number"
                  min="0"
                  max="100"
                  required
                  placeholder="e.g. 20"
                  value={workload.batchTraffic}
                  onChange={e =>
                    setWorkload({
                      ...workload,
                      batchTraffic: e.target.value
                    })
                  }
                />
              </div>

              {/* Quality */}
              <div className="form-group quality-group">
                <label>🛡 Quality Requirement</label>

                <select
                  required
                  value={workload.quality}
                  onChange={e =>
                    setWorkload({
                      ...workload,
                      quality: e.target.value
                    })
                  }
                >
                  <option value="">Select Quality</option>
                  <option>Must Stay Frontier</option>
                  <option>Good Enough Is Fine</option>
                  <option>Cheapest That Works</option>
                </select>
              </div>

              <button
                type="submit"
                className="analyze-button"
                disabled={
                  loadingPricing ||
                  !!pricingError ||
                  textPricing.length === 0
                }
              >
                ✨ Analyze Workload →
              </button>
            </form>
          </div>
        </section>
      )}
      {/* AI Model Comparison */}
      {comparisonResults.length > 0 && (
        <section className="comparison-results" id="comparison">
          <h2>AI Model Comparison</h2>

          <p>
            Compare AI models based on your monthly workload.
          </p>

          {/* Current vs Optimized Cost Summary */}
          {costSummary && (
            <div className="recommendation-section">
              <h2>💰 Your AI Cost Optimization Summary</h2>

              <div className="recommendation-grid">
                <div className="recommendation-card">
                  <span>Current Normal Cost</span>
                  <h3>{formatUSD(costSummary.currentNormalCost)}</h3>
                  <p>Monthly cost without discounts</p>
                  <strong>
                    Yearly: {formatUSD(costSummary.currentNormalCost * 12)}
                  </strong>
                </div>

                <div className="recommendation-card">
                  <span>Optimized Cost</span>
                  <h3>{formatUSD(costSummary.selectedOptimizedCost)}</h3>
                  <p>Selected model with applicable discounts</p>
                  <strong>
                    Yearly: {formatUSD(costSummary.selectedOptimizedCost * 12)}
                  </strong>
                </div>

                <div className="recommendation-card">
                  <span>Estimated Monthly Savings</span>
                  <h3>
                    {formatUSD(costSummary.monthlySavings)}
                  </h3>
                  <p>
                    {costSummary.currentNormalCost > 0
                      ? `${((costSummary.monthlySavings / costSummary.currentNormalCost) * 100).toFixed(2)}% compared with normal pricing`
                      : 'Savings comparison unavailable'}
                  </p>
                  <strong>
                    Yearly: {formatUSD(costSummary.yearlySavings)}
                  </strong>
                </div>
              </div>

              {(() => {
                const bestAlternative = comparisonResults.find(item => !item.isCurrent)
                return bestAlternative ? (
                  <div className="recommendation-grid">
                    <div className="recommendation-card">
                      <span>🚀 Best Alternative Model Savings</span>
                      <h3>{formatUSD(bestAlternative.monthlySavings)}</h3>
                      <p>{bestAlternative.model}</p>
                      <strong>Yearly savings: {formatUSD(bestAlternative.yearlySavings)}</strong>
                    </div>
                    <div className="recommendation-card">
                      <span>Best Alternative Monthly Cost</span>
                      <h3>{formatUSD(bestAlternative.monthlyCost)}</h3>
                      <p>Compared with your currently selected model</p>
                      <strong>{bestAlternative.savingsPercentage.toFixed(2)}% estimated savings</strong>
                    </div>
                  </div>
                ) : null
              })()}

              <div className="recommendation-grid">
                <div className="recommendation-card">
                  <span>📦 Batch Pricing Savings</span>
                  <h3>{formatUSD(costSummary.batchSavings)}</h3>
                  <p>Estimated savings from available batch pricing</p>
                </div>

                <div className="recommendation-card">
                  <span>🔁 Prompt Caching Savings</span>
                  <h3>{formatUSD(costSummary.cachingSavings)}</h3>
                  <p>Estimated savings from repeated prompt prefixes</p>
                </div>

{/* Professional Savings Analytics Graph */}
<div className="savings-chart-section">
  <div className="savings-chart-heading">
    <div>
      <span className="savings-chart-tag">METERLINE ANALYTICS</span>
      <h2>📊 Savings Breakdown</h2>
      <p>See how different optimization strategies can reduce your AI costs.</p>
    </div>
    <div className="savings-chart-icon">📈</div>
  </div>

  {(() => {
    const bestAlternative = comparisonResults.find(
      item => !item.isCurrent
    )

    const savingsItems = [
      {
        label: 'Model Switching',
        description: 'Savings by choosing a lower-cost AI model',
        value: Math.max(0, bestAlternative?.monthlySavings ?? 0),
        color: '#2563eb',
        className: 'model-bar',
        icon: '🔵'
      },
      {
        label: 'Batch Pricing',
        description: 'Savings from eligible batch requests',
        value: Math.max(0, costSummary.batchSavings ?? 0),
        color: '#0d9678',
        className: 'batch-bar',
        icon: '🟢'
      },
      {
        label: 'Prompt Caching',
        description: 'Savings from repeated prompt prefixes',
        value: Math.max(0, costSummary.cachingSavings ?? 0),
        color: '#8b5cf6',
        className: 'cache-bar',
        icon: '🟣'
      }
    ]

    const maxValue = Math.max(
      ...savingsItems.map(item => item.value),
      0.01
    )

    return (
      <>
        <div className="savings-chart-legend">
          {savingsItems.map(item => (
            <div className="legend-item" key={item.label}>
              <span
                className="legend-dot"
                style={{ background: item.color }}
              />
              {item.label}
            </div>
          ))}
        </div>

        <div className="professional-bar-chart">
          {savingsItems.map(item => {
            const percentage = (item.value / maxValue) * 100

            return (
              <div className="professional-chart-row" key={item.label}>
                <div className="chart-row-info">
                  <div>
                    <strong>{item.icon} {item.label}</strong>
                    <p>{item.description}</p>
                  </div>

                  <div className="chart-row-value">
                    <strong>{formatUSD(item.value)}</strong>
                    <span>
                      {maxValue > 0.01
                        ? `${percentage.toFixed(1)}% of highest`
                        : 'No savings'}
                    </span>
                  </div>
                </div>

                <div className="professional-bar-track">
                  <div
                    className={`professional-bar-fill ${item.className}`}
                    style={{
                      width: `${percentage}%`
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        <div className="chart-footer">
          <span>💡</span>
          <p>
            These are separate optimization opportunities.
            They are not guaranteed combined savings.
          </p>
        </div>
      </>
    )
  })()}
</div>

                <div className="recommendation-card">
                  <span>⚡ Total Optimization Savings</span>
                  <h3>{formatUSD(costSummary.optimizationSavings)}</h3>
                  <p>Normal cost minus optimized cost</p>
                </div>
              </div>

              <p className="comparison-notice">
                Estimates depend on provider pricing, cache availability,
                cache lifetime and batch eligibility. Negative savings mean
                the selected optimization assumptions increase estimated cost.
              </p>
            </div>
          )}

          {/* Smart AI Recommendations */}
          <div className="recommendation-section">
            <h2>✦ Meterline Smart Recommendations</h2>

            <div className="recommendation-grid">
              {/* Best Budget */}
              <div className="recommendation-card">
                <span>💰 Lowest Cost</span>

                {bestBudget ? (
                  <>
                    <h3>{bestBudget.model}</h3>
                    <p>Developer: {bestBudget.developer}</p>
                    <strong>
                      {formatUSD(bestBudget.monthlyCost)} / month
                    </strong>
                  </>
                ) : (
                  <p>No pricing recommendation available.</p>
                )}
              </div>

              {/* Best Verified Quality */}
              <div className="recommendation-card">
                <span>🏆 Verified Coding Benchmark</span>

                {bestVerifiedQuality ? (
                  <>
                    <h3>{bestVerifiedQuality.model}</h3>
                    <p>{bestVerifiedQuality.benchmark.benchmark}</p>
                    <strong>
                      {bestVerifiedQuality.benchmark.score}%
                    </strong>
                  </>
                ) : (
                  <p>No verified benchmark available for this task.</p>
                )}
              </div>

              {/* Best Value */}
              <div className="recommendation-card">
                <span>⚖️ Lowest-Cost Verified Model</span>

                {bestValue ? (
                  <>
                    <h3>{bestValue.model}</h3>
                    <p>Verified benchmark available</p>
                    <strong>
                      {formatUSD(bestValue.monthlyCost)} / month
                    </strong>
                  </>
                ) : (
                  <p>
                    Not enough verified data to recommend a best-value model.
                  </p>
                )}
              </div>

              {/* Quality Requirement Recommendation */}
              <div className="recommendation-card quality-recommendation">
                <span>
                  🎯 Recommendation Based on Your Quality Requirement
                </span>

                {qualityRecommendation ? (
                  <>
                    <h3>{qualityRecommendation.model}</h3>
                    <p>Developer: {qualityRecommendation.developer}</p>
                    <strong>
                      {formatUSD(qualityRecommendation.monthlyCost)} / month
                    </strong>
                    <p>Requirement: {workload.quality}</p>
                    <p>
                      This is the lowest-cost available model. Its quality
                      and suitability for your workload are not guaranteed.
                    </p>
                  </>
                ) : workload.quality === 'Must Stay Frontier' ? (
                  <p>
                    Frontier-level recommendation is unavailable because
                    verified frontier benchmark data has not been added yet.
                    We won't recommend a model without reliable evidence.
                  </p>
                ) : workload.quality === 'Good Enough Is Fine' ? (
                  <p>
                    No verified quality data is available to confirm which
                    models are good enough for your workload.
                  </p>
                ) : (
                  <p>
                    Please select a quality requirement to get a recommendation.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Selected Model Benchmark */}
          {workload.taskType === 'Code Generation' && selectedBenchmark ? (
            <div className="benchmark-card">
              <h3>Verified Coding Benchmark</h3>
              <h2>{selectedBenchmark.score}%</h2>
              <p>{selectedBenchmark.benchmark}</p>
              <p>Developer: {selectedBenchmark.developer}</p>
              <p>Last Verified: {selectedBenchmark.lastVerified}</p>

              <a
                href={selectedBenchmark.source}
                target="_blank"
                rel="noopener noreferrer"
              >
                View Benchmark Source ↗
              </a>

              <p className="benchmark-disclaimer">
                This score measures coding benchmark performance only.
                It does not represent overall model quality or guarantee
                frontier-level performance.
              </p>
            </div>
          ) : (
            <div className="benchmark-card">
              <h3>Benchmark Information</h3>
              <p>
                {workload.taskType === 'Code Generation'
                  ? 'No verified coding benchmark is available for the selected model.'
                  : 'Verified benchmark information is not currently available for this task type.'}
              </p>
            </div>
          )}

          <div className="comparison-notice">
            <strong>Cost-Based Comparison</strong>
            <p>
              Models are ranked by estimated API cost only.
              Quality, accuracy and performance are not guaranteed
              to be equivalent.
            </p>
          </div>

          {/* Top 3 Model Recommendations */}
          <div className="top-recommendations">
            <h2>🏅 Top 3 Cost-Effective Model Recommendations</h2>

            <p>
              These alternatives are ranked by estimated monthly cost and do
              not include your currently selected model.
            </p>

            {topThreeRecommendations.length > 0 ? (
              <div className="recommendation-grid">
                {topThreeRecommendations.map((item, index) => (
                  <div
                    className="recommendation-card"
                    key={`${item.provider}-${item.model}`}
                  >
                    <span>
                      {index === 0
                        ? '🥇 Best Cost Alternative'
                        : index === 1
                          ? '🥈 Second Best Alternative'
                          : '🥉 Third Best Alternative'}
                    </span>

                    <h3>{item.model}</h3>
                    <p>Developer: {item.developer}</p>
                    <p>API Provider: {item.provider}</p>

                    <strong>
                      {formatUSD(item.monthlyCost)} / month
                    </strong>

                    <p>Yearly Cost: {formatUSD(item.yearlyCost)}</p>

                    {item.monthlySavings > 0 ? (
                      <>
                        <p>
                          Monthly Savings: {formatUSD(item.monthlySavings)}
                        </p>
                        <p>
                          Yearly Savings: {formatUSD(item.yearlySavings)}
                        </p>
                        <p>
                          Estimated Savings: {item.savingsPercentage.toFixed(2)}%
                        </p>
                      </>
                    ) : (
                      <p>
                        This option costs more than your current normal-priced model.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p>No alternative models are available for this workload.</p>
            )}

            <p className="comparison-notice">
              Recommendations are based on estimated API cost, not verified
              quality equivalence. Check model capabilities before switching.
            </p>
          </div>

          {/* Comparison Cards */}
          <div className="comparison-grid">
            {comparisonResults.map((item, index) => (
              <div
                className={`comparison-card ${
                  index === 0 ? 'cheapest-card' : ''
                } ${item.isCurrent ? 'selected-card' : ''}`}
                key={`${item.provider}-${item.model}`}
              >
                {index === 0 && (
                  <strong className="best-model">
                    🏆 Lowest Cost
                  </strong>
                )}

                {item.isCurrent && (
                  <strong className="current-model">
                    Current Model
                  </strong>
                )}

                <h3>{item.model}</h3>

                <p>Developer: {item.developer}</p>
                <p>API Provider: {item.provider}</p>

                <div className="comparison-cost">
                  <h4>{formatUSD(item.monthlyCost)}</h4>
                  <span>Optimized Monthly Cost</span>
                </div>

                <p>
                  Yearly Cost: {formatUSD(item.yearlyCost)}
                </p>

                <div className="comparison-savings">
                  {item.isCurrent ? (
                    <p className="current-saving">
                      Current Model — Normal Cost: {formatUSD(
                        costSummary?.currentNormalCost ?? 0
                      )}
                    </p>
                  ) : item.monthlySavings > 0 ? (
                    <>
                      <p className="saving-positive">
                        <span>Monthly Savings</span>
                        <strong>
                          {formatUSD(item.monthlySavings)}
                        </strong>
                      </p>

                      <p className="saving-positive">
                        <span>Yearly Savings</span>
                        <strong>
                          {formatUSD(item.yearlySavings)}
                        </strong>
                      </p>

                      <p className="saving-percentage">
                        You Save {item.savingsPercentage.toFixed(2)}%
                      </p>
                    </>
                  ) : item.monthlySavings < 0 ? (
                    <>
                      <p className="saving-negative">
                        <span>Additional Monthly Cost</span>
                        <strong>
                          {formatUSD(Math.abs(item.monthlySavings))}
                        </strong>
                      </p>

                      <p className="saving-negative">
                        <span>Additional Yearly Cost</span>
                        <strong>
                          {formatUSD(Math.abs(item.yearlySavings))}
                        </strong>
                      </p>
                    </>
                  ) : (
                    <p>Same Cost as Current Normal Pricing</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Features */}
      <section className="features" id="features">
        <h2>Everything You Need</h2>

        <p>Make your AI spending smarter.</p>

        <div className="feature-grid">
          <div className="feature-card">
            <div className="feature-icon">▥</div>
            <h3>Cost Analysis</h3>
            <p>Understand your monthly AI spending.</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">🤖</div>
            <h3>Smart Models</h3>
            <p>Find the right AI model for every task.</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">💰</div>
            <h3>Save Money</h3>
            <p>Discover opportunities to reduce costs.</p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="about">
        © 2026 Meterline. All rights reserved.
      </footer>
    </div>
  )
}

export default App