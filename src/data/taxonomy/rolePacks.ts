// src/data/taxonomy/rolePacks.ts
// Comprehensive Role Packs & Dynamic Competency Maps (Prompt 6D: D2)

import { RoleFamily } from '../contracts/resumeProfile';

export interface DepthLadder {
  junior: string;
  mid: string;
  senior: string;
  staff: string;
}

export interface CompetencyMapItem {
  id: string;
  name: string;
  category: string;
  description: string;
  probingAngles: string[];
  typicalFailureModes: string[];
  depthLadder: DepthLadder;
  bannedForOtherFamilies?: RoleFamily[];
}

export interface RolePack {
  family: RoleFamily;
  displayName: string;
  tabLabel: string; // e.g. "Notes & Equations" vs "Code & Design"
  competencies: CompetencyMapItem[];
  bannedTopics: string[]; // Topics that must NEVER be asked in this track unless explicitly on resume
}

// 14 AI / ML CORE COMPETENCIES (Prompt 6D: D2 Specification)
export const AI_ML_COMPETENCIES: CompetencyMapItem[] = [
  {
    id: 'aiml-problem-formulation',
    name: 'Problem Formulation & Metric Alignment',
    category: 'Formulation',
    description: 'Translating business goals into ML objectives, loss functions, and evaluation metrics.',
    probingAngles: [
      'Trade-offs between precision and recall when false positives carry catastrophic cost',
      'Surrogate loss functions when true business metrics are non-differentiable',
      'Online vs offline metric divergence (e.g. NDCG offline vs CTR online)',
    ],
    typicalFailureModes: [
      'Defaulting to raw accuracy on imbalanced datasets',
      'Unable to connect F1/AUC to revenue or user impact',
      'Ignoring baseline heuristic models before choosing deep learning',
    ],
    depthLadder: {
      junior: 'Chooses basic loss functions (MSE, Cross-Entropy) and explains accuracy vs recall.',
      mid: 'Balances precision/recall trade-offs, implements class-weighting, and defines validation splits.',
      senior: 'Designs custom objective functions and reconciles offline model metrics with business KPIs.',
      staff: 'Formulates multi-objective optimization systems balancing quality, compute cost, and fairness.',
    },
  },
  {
    id: 'aiml-data-leakage-curation',
    name: 'Data Curation & Leakage Prevention',
    category: 'Data',
    description: 'Train/validation/test hygiene, feature leakage, temporal splits, and data contamination.',
    probingAngles: [
      'Detecting temporal leakage in sequential or user event data',
      'Handling target leakage through pre-processing transforms fitted across entire datasets',
      'Synthetic data generation vs label noise in real-world pipelines',
    ],
    typicalFailureModes: [
      'Performing standardization or imputation before train/test splitting',
      'Using random k-fold on time-series or group-structured data',
      'Ignoring dataset shift and covariate shift over time',
    ],
    depthLadder: {
      junior: 'Understands basic 80/20 train/test split.',
      mid: 'Applies time-based splitting and group-aware cross-validation.',
      senior: 'Audits end-to-end data pipelines for target leakage and builds programmatic leakage alarms.',
      staff: 'Architects enterprise data provenance platforms that guarantee strict zero-leakage guarantees across petabytes.',
    },
  },
  {
    id: 'aiml-feature-representation',
    name: 'Feature Engineering & Representation Learning',
    category: 'Modeling',
    description: 'Dense vector embeddings, contrastive representations, dimensionality reduction, and categorical encodings.',
    probingAngles: [
      'Contrastive learning (SimCLR, CLIP) vs supervised representations',
      'High-cardinality categorical embeddings with collision hashing',
      'Multimodal feature fusion (early vs late vs cross-attention fusion)',
    ],
    typicalFailureModes: [
      'One-hot encoding millions of unique categorical IDs without dimensionality management',
      'Ignoring embedding normalization (cosine vs L2 distance)',
      'Over-relying on raw text tokens without domain-adapted tokenization',
    ],
    depthLadder: {
      junior: 'Uses TF-IDF, bag of words, and basic one-hot encoding.',
      mid: 'Applies pre-trained embeddings (Word2Vec, BERT) and dimensionality reduction (PCA/t-SNE).',
      senior: 'Trains task-specific contrastive embedding models and designs multimodal representation graphs.',
      staff: 'Pioneers foundation representation spaces shared across disparate modalities and products.',
    },
  },
  {
    id: 'aiml-model-architecture',
    name: 'Model Architecture Selection & Trade-offs',
    category: 'Modeling',
    description: 'Selecting architectures (Transformers, CNNs, GNNs, Diffusion) based on compute, latency, and inductive bias.',
    probingAngles: [
      'Inductive bias: CNN translational invariance vs Transformer global attention',
      'FlashAttention mechanism and KV-cache memory complexity: O(N) vs O(N^2)',
      'Mixture of Experts (MoE) routing mechanisms and load-balancing loss',
    ],
    typicalFailureModes: [
      'Applying gigantic Transformer models where lightweight gradient boosted trees (XGBoost) excel',
      'Not knowing self-attention computational and memory complexity',
      'Inability to justify model choice beyond "it is state-of-the-art"',
    ],
    depthLadder: {
      junior: 'Understands differences between feedforward networks and CNNs.',
      mid: 'Explains multi-head attention and selects pre-trained HuggingFace backbones.',
      senior: 'Analyzes FLOPs vs parameter count, customizes attention mechanisms, and scales MoE architectures.',
      staff: 'Innovates novel layer designs and architectures minimizing parameter footprint under strict hardware limits.',
    },
  },
  {
    id: 'aiml-training-dynamics',
    name: 'Training Dynamics, Loss & Optimization',
    category: 'Optimization',
    description: 'Optimizer selection (AdamW, Lion), learning rate schedules, gradient clipping, and numerical stability.',
    probingAngles: [
      'Weight decay in Adam vs decoupled weight decay in AdamW',
      'Diagnosing exploding/vanishing gradients and loss spikes (FP16 vs BF16 vs FP8)',
      'Cosine annealing with warm restarts vs linear warmup decay',
    ],
    typicalFailureModes: [
      'Using pure SGD on sparse Transformer embeddings without adaptive momentum',
      'Ignoring numerical underflow in mixed-precision training',
      'Unable to diagnose a training loss plateau or divergence',
    ],
    depthLadder: {
      junior: 'Knows learning rate and batch size tuning.',
      mid: 'Configures AdamW with cosine schedules and gradient accumulation.',
      senior: 'Debugs numerical instability in large-scale mixed-precision runs and tunes layer-wise learning rates.',
      staff: 'Authors proprietary optimization algorithms that stabilize multi-billion parameter foundation runs.',
    },
  },
  {
    id: 'aiml-overfitting-regularization',
    name: 'Overfitting, Regularization & Generalization',
    category: 'Optimization',
    description: 'Techniques to prevent memorization and ensure out-of-distribution robustness.',
    probingAngles: [
      'Dropout in inference mode vs Monte Carlo Dropout for uncertainty estimation',
      'Data augmentation (Mixup, CutMix, SpecAugment) vs synthetic regularization',
      'Double descent phenomenon and overparameterization dynamics',
    ],
    typicalFailureModes: [
      'Relying solely on early stopping as the only regularization tool',
      'Applying aggressive dropout during autoregressive generation',
      'Assuming zero training loss guarantees real-world performance',
    ],
    depthLadder: {
      junior: 'Identifies overfitting on train vs validation curves.',
      mid: 'Applies L1/L2 penalties, dropout, and standard data augmentation.',
      senior: 'Quantifies epistemic vs aleatoric uncertainty and prevents shortcut learning.',
      staff: 'Establishes enterprise rigor for out-of-distribution generalization and continuous counter-factual validation.',
    },
  },
  {
    id: 'aiml-distributed-training',
    name: 'Distributed Training & Parallelism at Scale',
    category: 'Scale',
    description: 'Scaling training across multiple GPUs and clusters (DDP, FSDP, DeepSpeed, ZeRO, Pipeline Parallelism).',
    probingAngles: [
      'ZeRO-1 vs ZeRO-2 vs ZeRO-3 memory sharding across optimizer states, gradients, and model weights',
      'AllReduce communication overhead and overlapping computation with gradient synchronization',
      'Tensor Parallelism (Megatron-LM) vs Pipeline Parallelism (bubble overhead)',
    ],
    typicalFailureModes: [
      'Believing DistributedDataParallel splits model parameters across GPUs (that is FSDP/ZeRO)',
      'Ignoring inter-node bandwidth bottlenecks (NVLink vs PCIe vs InfiniBand)',
      'Failing to scale learning rate when scaling effective batch size',
    ],
    depthLadder: {
      junior: 'Knows single-GPU PyTorch training loop.',
      mid: 'Implements PyTorch DistributedDataParallel (DDP) across multiple GPUs on a single node.',
      senior: 'Configures FSDP/DeepSpeed ZeRO-3 across multi-node clusters and eliminates communication bottlenecks.',
      staff: 'Designs custom distributed topology orchestration spanning thousands of accelerators with automatic fault tolerance.',
    },
  },
  {
    id: 'aiml-llm-finetuning-peft',
    name: 'LLM Fine-Tuning & Parameter-Efficient Tuning (PEFT)',
    category: 'LLMs',
    description: 'Full fine-tuning vs LoRA, QLoRA, Prefix Tuning, adapter merging, and instruction tuning.',
    probingAngles: [
      'Mathematical formulation of low-rank decomposition in LoRA (W = W0 + B*A)',
      'Rank (r) vs alpha scaling factor and target projection matrices (q_proj, v_proj, all-linear)',
      'NF4 (NormalFloat4) quantization and double dequantization in QLoRA',
    ],
    typicalFailureModes: [
      'Attempting full fine-tuning of 70B models without distributed infrastructure',
      'Catastrophic forgetting during domain-specific instruction tuning',
      'Not knowing how to merge LoRA weights back into the base model for zero-latency inference',
    ],
    depthLadder: {
      junior: 'Understands prompting vs fine-tuning distinction.',
      mid: 'Runs LoRA scripts using HuggingFace PEFT and SFTTrainer on curated datasets.',
      senior: 'Customizes QLoRA adapters, handles multi-turn instruction loss masking, and merges weights for deployment.',
      staff: 'Formulates domain adaptation architectures with modular adapter pools and continuous task distillation.',
    },
  },
  {
    id: 'aiml-rag-retrieval-vectordb',
    name: 'Retrieval-Augmented Generation (RAG) & Vector Systems',
    category: 'LLMs',
    description: 'Dense vector retrieval, hybrid sparse-dense search, chunking strategies, and re-ranking.',
    probingAngles: [
      'Chunking strategies: recursive character vs semantic chunking vs sliding window overlap',
      'Dense embeddings (text-embedding-3) vs BM25 sparse search and reciprocal rank fusion (RRF)',
      'Cross-encoder re-ranking vs bi-encoder retrieval latency trade-offs',
    ],
    typicalFailureModes: [
      'Dumping arbitrary PDF pages into a vector database with fixed 2000-character arbitrary chunks',
      'Ignoring chunk context loss (orphan headings and severed tables)',
      'Assuming vector similarity alone solves factual accuracy without grounding verification',
    ],
    depthLadder: {
      junior: 'Builds basic LangChain RAG demo with top-k vector retrieval.',
      mid: 'Implements hybrid BM25 + dense search and tunes chunk size with metadata filtering.',
      senior: 'Deploys production two-stage retrieval (bi-encoder retrieval + cross-encoder re-ranking) with hallucination guards.',
      staff: 'Architects enterprise multi-hop RAG with graph query augmentation, contextual compression, and sub-second SLAs.',
    },
  },
  {
    id: 'aiml-eval-benchmarking',
    name: 'Evaluation, Benchmarking & Grounding Metrics',
    category: 'Evaluation',
    description: 'Rigorous assessment of generative and predictive models (LLM-as-a-judge, RAG triad, BLEU/ROUGE limitations).',
    probingAngles: [
      'LLM-as-a-Judge biases: position bias, verbosity bias, and self-enhancement bias',
      'RAG Triad: Context Relevance, Groundedness (Faithfulness), and Answer Relevance',
      'Synthetic benchmark generation vs golden human-curated evaluation suites',
    ],
    typicalFailureModes: [
      'Relying solely on subjective "vibes" testing without automated regression suites',
      'Using BLEU/ROUGE to evaluate complex conversational reasoning',
      'Ignoring judge model variance and prompt sensitivity in LLM-as-a-judge pipelines',
    ],
    depthLadder: {
      junior: 'Calculates accuracy, precision, and F1 score on test sets.',
      mid: 'Builds automated evaluation scripts using LLM-as-a-judge with rubrics.',
      senior: 'Establishes continuous CI/CD model evaluation harnesses measuring faithfulness, latency, and toxicity.',
      staff: 'Creates industry standard benchmarking suites and statistical calibration frameworks for AI reliability.',
    },
  },
  {
    id: 'aiml-serving-inference-optimization',
    name: 'Model Serving, Inference Optimization & Quantization',
    category: 'Inference',
    description: 'Low-latency serving (vLLM, TensorRT-LLM, TGI), PagedAttention, continuous batching, and quantization (AWQ, GPTQ).',
    probingAngles: [
      'PagedAttention memory management: eliminating fragmentation in KV cache',
      'Continuous batching (iteration-level scheduling) vs static batching throughput',
      'Weight-only (INT8/INT4) vs Weight-Activation (W8A8/FP8) quantization impact on perplexity',
    ],
    typicalFailureModes: [
      'Deploying LLM inference behind standard synchronous Flask/FastAPI worker without batching',
      'Ignoring time-to-first-token (TTFT) vs inter-token latency (ITL)',
      'Unaware of KV cache memory consumption scaling with context length',
    ],
    depthLadder: {
      junior: 'Deploys a model endpoint using FastAPI or torchserve.',
      mid: 'Configures vLLM or Ollama with basic tensor parallelism and batch size tuning.',
      senior: 'Tunes continuous batching, speculative decoding, and AWQ/FP8 quantization for high-throughput serving.',
      staff: 'Architects global heterogeneous inference engines optimizing FLOPS utilization and auto-scaling to thousands of TPS.',
    },
  },
  {
    id: 'aiml-alignment-safety-rlhf',
    name: 'Alignment, Safety, RLHF & Hallucination Mitigation',
    category: 'Safety',
    description: 'Direct Preference Optimization (DPO), PPO/RLHF, red teaming, jailbreak defense, and output guardrails.',
    probingAngles: [
      'DPO vs PPO: algorithmic differences, stability, and reward model elimination',
      'Mitigating sycophancy and over-refusal in aligned models',
      'Real-time output validation with constrained decoding (Grammar/Regex masking)',
    ],
    typicalFailureModes: [
      'Believing simple system prompts fully prevent prompt injections or jailbreaks',
      'Over-aligning models resulting in refusal to answer benign requests',
      'Ignoring reward hacking in reinforcement learning setups',
    ],
    depthLadder: {
      junior: 'Implements keyword-based content safety filters.',
      mid: 'Sets up guardrail libraries (NeMo, LlamaGuard) and crafts red-teaming test suites.',
      senior: 'Fine-tunes models using DPO/KTO and builds constrained decoding layers for schema compliance.',
      staff: 'Directs institutional AI safety policies, alignment architectures, and regulatory audit compliance.',
    },
  },
  {
    id: 'aiml-mlops-monitoring-drift',
    name: 'MLOps, Monitoring & Concept Drift Detection',
    category: 'MLOps',
    description: 'Tracking pipelines (MLflow, Weights & Biases), data drift (KS test, PSI), model registries, and silent degradation.',
    probingAngles: [
      'Population Stability Index (PSI) vs Kolmogorov-Smirnov test for feature drift detection',
      'Concept drift (P(Y|X) changes) vs covariate shift (P(X) changes)',
      'Canary deployment and shadow scoring patterns for new model checkpoints',
    ],
    typicalFailureModes: [
      'Only monitoring system health (CPU/RAM/latency) while model prediction accuracy degrades silently',
      'Failing to log raw inputs and outputs for asynchronous ground-truth joins',
      'Manual, untracked model deployments without reproducible lineage or seeds',
    ],
    depthLadder: {
      junior: 'Logs model artifacts and metrics in MLflow or WandB.',
      mid: 'Sets up automated retraining triggers based on schedule and basic drift alerts.',
      senior: 'Implements production shadow deployments, drift telemetry, and automated rollback triggers.',
      staff: 'Engineers autonomous MLOps flywheels that ingest production telemetry, auto-curate hard examples, and retrain.',
    },
  },
  {
    id: 'aiml-edge-cases-reliability',
    name: 'Edge Cases, OOD Detection & Production Reliability',
    category: 'Production',
    description: 'Handling out-of-distribution inputs, fallback cascades, cold starts, and grace under failure.',
    probingAngles: [
      'Out-of-Distribution (OOD) detection using Mahalanobis distance or entropy thresholds',
      'Tiered fallback architectures: Primary LLM -> Distilled Small Model -> Rule-Based Heuristic',
      'Graceful degradation when accelerator clusters experience thermal throttling or node drops',
    ],
    typicalFailureModes: [
      'Letting unhandled exceptions crash the inference worker on malformed prompt inputs',
      'Assuming 100% cloud accelerator availability with no regional fallback',
      'Failing to handle empty token sequences or runaway token generation',
    ],
    depthLadder: {
      junior: 'Handles basic try/catch around model prediction calls.',
      mid: 'Implements timeout fallbacks and input validation regexes.',
      senior: 'Architects multi-tiered model fallback cascades with confidence scoring and circuit breakers.',
      staff: 'Designs resilient AI infrastructure supporting mission-critical enterprise workloads with four-nines reliability.',
    },
  },
];

// TOPICS EXPLICITLY BANNED FOR AI/ML INTERVIEWS (Unless candidate resume specifically has them)
export const AI_ML_BANNED_TOPICS = [
  'distributed rate limiting',
  'rate limiter',
  'caching topologies',
  'cache invalidation',
  'thundering herd',
  'database sharding & replication lag',
  'kubernetes ingress controllers',
  'css grid layouts',
  'relational database normalization',
  'react virtual dom reconciliation',
];

export const ROLE_PACKS: Record<RoleFamily, RolePack> = {
  ai_ml: {
    family: 'ai_ml',
    displayName: 'Artificial Intelligence & Machine Learning',
    tabLabel: 'Notes & Equations',
    competencies: AI_ML_COMPETENCIES,
    bannedTopics: AI_ML_BANNED_TOPICS,
  },
  software_backend: {
    family: 'software_backend',
    displayName: 'Backend & Systems Engineering',
    tabLabel: 'Code & Design',
    competencies: [
      {
        id: 'be-rate-limiting',
        name: 'Distributed Rate Limiting & Concurrency',
        category: 'Distributed Systems',
        description: 'Multi-region concurrency, atomic counter synchronization, and traffic surge resilience.',
        probingAngles: ['Sliding window log vs counter', 'Redis Lua scripts', 'Clock skew handling'],
        typicalFailureModes: ['Single centralized DB bottleneck', 'Ignoring cross-region latency'],
        depthLadder: {
          junior: 'Explains basic token bucket.',
          mid: 'Implements Redis sliding window with Lua script.',
          senior: 'Architects multi-region rate limiting with local token caches and bounded staleness.',
          staff: 'Designs global traffic shaping across edge CDNs with sub-millisecond coordination.',
        },
      },
      {
        id: 'be-caching',
        name: 'Caching Topologies & Invalidation',
        category: 'Data Tier',
        description: 'Cache patterns, stampede mitigation, and cache penetration defenses.',
        probingAngles: ['Probabilistic early expiration (XFetch)', 'Distributed singleflight locks', 'Bloom filters'],
        typicalFailureModes: ['Relying solely on short TTL', 'Ignoring memory eviction policies'],
        depthLadder: {
          junior: 'Understands cache-aside pattern.',
          mid: 'Implements distributed locks to prevent thundering herd.',
          senior: 'Designs write-through and CDC event-driven cache invalidation.',
          staff: 'Architects multi-tiered caching across L1 memory, L2 Redis, and L3 CDN with formal consistency proofs.',
        },
      },
    ],
    bannedTopics: ['lora fine-tuning', 'pagedattention', 'vector embedding retrieval'],
  },
  software_frontend: {
    family: 'software_frontend',
    displayName: 'Frontend & Web Architecture',
    tabLabel: 'Code & Layout',
    competencies: [],
    bannedTopics: ['database sharding', 'distributed rate limiting'],
  },
  software_fullstack: {
    family: 'software_fullstack',
    displayName: 'Full-Stack Software Engineering',
    tabLabel: 'Code & Architecture',
    competencies: [],
    bannedTopics: ['lora fine-tuning', 'fsdp distributed training'],
  },
  data_engineering: {
    family: 'data_engineering',
    displayName: 'Data Engineering & Analytics',
    tabLabel: 'Data & Queries',
    competencies: [],
    bannedTopics: ['css grid layouts', 'react virtual dom'],
  },
  devops_cloud: {
    family: 'devops_cloud',
    displayName: 'DevOps, SRE & Cloud Infrastructure',
    tabLabel: 'Infra & Config',
    competencies: [],
    bannedTopics: ['transformer attention layers', 'css flexbox'],
  },
  product_management: {
    family: 'product_management',
    displayName: 'Product Management & Strategy',
    tabLabel: 'Strategy & Specs',
    competencies: [],
    bannedTopics: ['redis lua scripting', 'memory fragmentation'],
  },
  general: {
    family: 'general',
    displayName: 'General Technical Engineering',
    tabLabel: 'Notes & Code',
    competencies: [],
    bannedTopics: [],
  },
};

/**
 * Retrieves the RolePack for a specific role family.
 */
export function getRolePack(roleFamily: RoleFamily): RolePack {
  return ROLE_PACKS[roleFamily] || ROLE_PACKS.general;
}

/**
 * Checks if a question topic is deterministically banned for the specified role family.
 * If the candidate has explicitly mentioned the topic in their resume projects, it is permitted.
 */
export function isTopicBannedForRole(
  topic: string,
  roleFamily: RoleFamily,
  candidateProjects: string[] = []
): boolean {
  const pack = ROLE_PACKS[roleFamily];
  if (!pack || !pack.bannedTopics || pack.bannedTopics.length === 0) {
    return false;
  }

  const topicNorm = topic.toLowerCase();
  const matchingBanned = pack.bannedTopics.find((banned) => topicNorm.includes(banned));
  if (!matchingBanned) return false;

  // Check if candidate projects mention the topic
  const hasOnResume = candidateProjects.some((p) => {
    const pNorm = p.toLowerCase();
    return pNorm.includes(topicNorm) || pNorm.includes(matchingBanned) || (matchingBanned.includes('rate limit') && pNorm.includes('rate limit'));
  });

  return !hasOnResume;
}

/**
 * Returns the appropriate tab label based on candidate role family
 */
export function getTabLabelForRole(roleFamily?: RoleFamily): string {
  if (!roleFamily) return 'Code & Design';
  return ROLE_PACKS[roleFamily]?.tabLabel || 'Code & Design';
}
