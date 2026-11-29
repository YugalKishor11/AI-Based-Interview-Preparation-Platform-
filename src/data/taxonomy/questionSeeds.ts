// src/data/taxonomy/questionSeeds.ts
// Question Seeds Architecture (Prompt 6C: C3)
// Dynamic question seeds that adapt to candidate resume skills and role level

export interface QuestionSeed {
  id: string;
  topic: string;
  intent: string;
  difficulty: 'junior' | 'mid' | 'senior' | 'staff';
  role_family:
    | 'backend'
    | 'frontend'
    | 'fullstack'
    | 'mobile'
    | 'ml'
    | 'devops'
    | 'engineering_manager'
    | 'product_manager'
    | 'data_engineer'
    | 'general';
  seed_question: string;
  follow_up_angles: string[];
  private_good_answer_signals: string[];
  private_red_flags: string[];
  estimated_minutes: number;
}

export const QUESTION_SEEDS: QuestionSeed[] = [
  // BACKEND / SYSTEM DESIGN SEEDS
  {
    id: 'seed-backend-rate-limiter',
    topic: 'Distributed Rate Limiting & Concurrency',
    intent: 'Assess multi-region concurrency, atomic counter synchronization, and graceful degradation under traffic surges.',
    difficulty: 'senior',
    role_family: 'backend',
    seed_question: 'How would you architect a distributed rate limiter that enforces 100,000 requests per minute per tenant across multiple regions without creating a single point of failure?',
    follow_up_angles: [
      'If candidate mentions Redis: probe atomic Lua scripts or sliding window memory overhead.',
      'If candidate mentions token bucket: probe how tokens replenish under asynchronous clock skew.',
      'If candidate mentions regional sync: probe eventual consistency vs false throttling trade-offs.',
      'If candidate mentions failure modes: probe fail-open vs fail-closed defaults.',
    ],
    private_good_answer_signals: [
      'Sliding window log vs counter trade-offs',
      'Redis cluster with Lua scripting for atomicity',
      'Local in-memory proxy tokens to minimize network roundtrips',
      'Clock synchronization and vector timestamps',
      'Clear fail-open policy for non-critical services',
    ],
    private_red_flags: [
      'Suggesting a single central relational DB counter',
      'Ignoring cross-region network latency (100ms+)',
      'Forgetting race conditions in distributed check-then-set',
    ],
    estimated_minutes: 5,
  },
  {
    id: 'seed-backend-caching-resilience',
    topic: 'Caching Topologies & Cache Invalidation',
    intent: 'Evaluate caching patterns, cache stampede mitigation, and data consistency under partition failures.',
    difficulty: 'staff',
    role_family: 'backend',
    seed_question: 'When designing a caching layer for high-throughput reads, how do you handle cache invalidation, thundering herds, and cache penetration for missing keys?',
    follow_up_angles: [
      'If candidate mentions Redis: probe Redis cluster sharding and replication lag.',
      'If candidate mentions Bloom filters: probe false positive rate and deletion handling.',
      'If candidate mentions cache stampede: probe mutex locks, probabilistic early expiration (XFetch), or background refresh.',
      'If candidate mentions stale reads: probe bounded staleness and cache-aside vs write-through.',
    ],
    private_good_answer_signals: [
      'Probabilistic early expiration (XFetch algorithm)',
      'Distributed mutex or singleflight for thundering herd',
      'Bloom filters or negative caching for penetration',
      'Write-through or CDC event-driven cache invalidation',
    ],
    private_red_flags: [
      'Relying solely on short TTL to solve race conditions',
      'Not considering memory limits or eviction policies (LRU/LFU)',
      'Assuming cache and database writes can be rolled back together atomically without distributed transactions',
    ],
    estimated_minutes: 5,
  },
  {
    id: 'seed-backend-data-replication',
    topic: 'Database Sharding & Replication Lag',
    intent: 'Probe understanding of horizontal partitioning, read-after-write consistency, and replication topologies.',
    difficulty: 'senior',
    role_family: 'backend',
    seed_question: 'When scaling a relational database past a single primary write node, how do you approach sharding keys, rebalancing, and read-your-own-writes consistency across replicas?',
    follow_up_angles: [
      'If candidate mentions consistent hashing: probe virtual nodes and hot shard mitigation.',
      'If candidate mentions sharding key selection: probe range-based vs hash-based trade-offs.',
      'If candidate mentions replication lag: probe session tokens or routing recent writes to primary.',
    ],
    private_good_answer_signals: [
      'Consistent hashing with virtual nodes',
      'Monotonically increasing sequence ID (Snowflake)',
      'Routing reads to primary for recently updated entities',
      'Cross-shard transaction mitigation',
    ],
    private_red_flags: [
      'Suggesting distributed two-phase commit across all shards for everyday queries',
      'Ignoring hot partition problems (e.g. celebrity keys)',
    ],
    estimated_minutes: 6,
  },

  // FRONTEND SEEDS
  {
    id: 'seed-frontend-perf-rendering',
    topic: 'Client-Side Rendering & Core Web Vitals',
    intent: 'Assess optimization of interaction to next paint (INP), large DOM trees, and bundle chunking.',
    difficulty: 'senior',
    role_family: 'frontend',
    seed_question: 'In a complex dashboard application with real-time data streaming and hundreds of interactive components, how do you profile and optimize for smooth 60fps rendering and low INP?',
    follow_up_angles: [
      'If candidate mentions virtualization: probe windowing techniques and dynamic row height calculation.',
      'If candidate mentions state management: probe selective re-rendering, atomic state, or signals.',
      'If candidate mentions web workers: probe serialization overhead across worker boundary.',
    ],
    private_good_answer_signals: [
      'Virtual windowing (e.g. react-window or intersection observer)',
      'Web Workers or offscreen canvas for intensive computations',
      'RequestAnimationFrame and debouncing/throttling fast telemetry streams',
      'React concurrent features (useDeferredValue, useTransition)',
    ],
    private_red_flags: [
      'Re-rendering entire table on every websocket tick',
      'Blaming network when main thread is blocked by JS execution',
    ],
    estimated_minutes: 5,
  },
  {
    id: 'seed-frontend-offline-resilience',
    topic: 'Offline Sync & Optimistic UI Updates',
    intent: 'Evaluate client state machines, conflict resolution, and background sync queues.',
    difficulty: 'staff',
    role_family: 'frontend',
    seed_question: 'How would you architect an optimistic UI workflow with background retry and offline synchronization that guarantees no user edits are lost during flaky network conditions?',
    follow_up_angles: [
      'If candidate mentions IndexedDB: probe schema migrations and storage quota limits.',
      'If candidate mentions conflict resolution: probe last-write-wins vs CRDTs vs manual diffing.',
      'If candidate mentions rollback: probe how user notifications and rollback states are rendered without jarring jumps.',
    ],
    private_good_answer_signals: [
      'Local IndexedDB event queue with idempotency IDs',
      'Service Worker background sync',
      'Optimistic state updates with explicit rollback hooks',
      'Conflict-free Replicated Data Types (CRDTs) or operational transforms',
    ],
    private_red_flags: [
      'Storing offline queues in ephemeral React state or localStorage without quota handling',
      'Silent discarding of user edits on HTTP 409 or 500',
    ],
    estimated_minutes: 5,
  },

  // FULLSTACK / API DESIGN SEEDS
  {
    id: 'seed-fullstack-api-contracts',
    topic: 'API Gateway & Schema Evolution',
    intent: 'Assess backward compatibility, GraphQL vs REST trade-offs, and auth propagation.',
    difficulty: 'senior',
    role_family: 'fullstack',
    seed_question: 'How do you design an API contract that supports multiple client versions simultaneously while preventing breaking schema changes and securing downstream microservices?',
    follow_up_angles: [
      'If candidate mentions GraphQL: probe N+1 query overhead and DataLoader batching.',
      'If candidate mentions versioning: probe URL versioning vs header versioning vs field deprecation.',
      'If candidate mentions authentication: probe JWT validation at API gateway vs zero-trust internal mTLS.',
    ],
    private_good_answer_signals: [
      'Additive schema evolution and deprecation cycles',
      'Gateway-level JWT validation with short-lived tokens',
      'DataLoader pattern for N+1 prevention',
      'OpenAPI/JSON Schema contracts and automated contract testing',
    ],
    private_red_flags: [
      'Hard breaking changes requiring all clients to upgrade simultaneously',
      'Passing unverified client headers directly into internal database queries',
    ],
    estimated_minutes: 5,
  },

  // DEVOPS / INFRASTRUCTURE SEEDS
  {
    id: 'seed-devops-ci-cd-zero-downtime',
    topic: 'Zero-Downtime Deployment & Canary Releases',
    intent: 'Evaluate canary strategies, automated rollback metrics, and database migration coordination.',
    difficulty: 'senior',
    role_family: 'devops',
    seed_question: 'Walk me through how you implement automated canary deployments with zero downtime, specifically coordinating non-backward-compatible database migrations.',
    follow_up_angles: [
      'If candidate mentions blue/green: probe traffic shifting and router health probes.',
      'If candidate mentions database migrations: probe expand-contract pattern (multi-phase schema changes).',
      'If candidate mentions automated rollback: probe Prometheus/Datadog metric thresholds for error spikes.',
    ],
    private_good_answer_signals: [
      'Expand-and-contract pattern for database migrations',
      'Canary progressive delivery with automated health metrics',
      'Readiness/liveness probes and graceful connection draining',
      'Feature flags decoupling deployment from release',
    ],
    private_red_flags: [
      'Running ALTER TABLE DROP COLUMN while active old application pods are still serving traffic',
      'Manual human monitoring of canary logs without automated threshold rollback',
    ],
    estimated_minutes: 5,
  },

  // ML / DATA ENGINEERING SEEDS
  {
    id: 'seed-ml-feature-serving',
    topic: 'Real-time Feature Stores & Model Inference',
    intent: 'Assess low-latency model inference, feature drift, and batch vs streaming ETL.',
    difficulty: 'senior',
    role_family: 'ml',
    seed_question: 'How do you architect a real-time feature store that serves features to a machine learning model under 15ms latency while keeping training features in sync?',
    follow_up_angles: [
      'If candidate mentions Feast/Hopsworks: probe online vs offline store synchronization.',
      'If candidate mentions streaming: probe Apache Flink vs Kafka Streams for windowed aggregations.',
      'If candidate mentions data drift: probe Kolmogorov-Smirnov test or Population Stability Index (PSI).',
    ],
    private_good_answer_signals: [
      'Point-in-time correctness preventing data leakage',
      'Dual storage (Redis/Cassandra for online, Parquet/Delta for offline training)',
      'Automated drift detection alerts on input feature distribution',
      'Model fallback to heuristic or default prediction when latency exceeds SLA',
    ],
    private_red_flags: [
      'Computing complex aggregates on-the-fly inside the inference HTTP handler',
      'Training models on features with time-travel leakage',
    ],
    estimated_minutes: 6,
  },

  // GENERAL BEHAVIORAL / LEADERSHIP SEED
  {
    id: 'seed-leadership-conflict-tradeoffs',
    topic: 'Technical Disagreement & Architecture Alignment',
    intent: 'Evaluate collaboration, disagree-and-commit, and objective decision frameworks.',
    difficulty: 'senior',
    role_family: 'general',
    seed_question: 'Describe a situation where you had a fundamental architectural disagreement with senior peers or product leadership. How did you structure the debate and move forward?',
    follow_up_angles: [
      'Probe what specific data, RFC, or prototype was used to evaluate options.',
      'Probe how trade-offs between delivery speed and technical debt were balanced.',
      'Probe what the outcome was and how the team committed once a decision was made.',
    ],
    private_good_answer_signals: [
      'Written RFC / ADR comparing concrete pros/cons and benchmarks',
      'Disagree-and-commit culture with full post-decision alignment',
      'Focusing on user/business impact rather than personal dogmatism',
      'Post-mortem or reflection on lessons learned',
    ],
    private_red_flags: [
      'Passive-aggressive compliance or undermining the chosen architecture',
      'Insisting on personal preference without benchmarking or evidence',
    ],
    estimated_minutes: 5,
  },
];

/**
 * Dynamically selects and tailors question seeds based on candidate resume skills, role, and level.
 * @deprecated Legacy question bank path. Replaced by Conversation-First InterviewBrief (Prompt 6E).
 */
export function selectQuestionSeeds(params: {
  roleFamily?: string;
  level?: string;
  candidateSkills?: string[];
  count?: number;
}): QuestionSeed[] {
  const allowLegacy = 
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ALLOW_LEGACY_BANK === 'true') ||
    (typeof process !== 'undefined' && process.env?.ALLOW_LEGACY_BANK === 'true');

  if (!allowLegacy) {
    throw new Error(
      '[KILL_SWITCH_ACTIVE] Runtime read access to legacy question bank / seeds is permanently revoked (ALLOW_LEGACY_BANK=false). Use Conversation-First Interview Brief.'
    );
  }

  const count = params.count || 4;
  const targetFamily = (params.roleFamily || 'software').toLowerCase();
  const candidateSkills = (params.candidateSkills || []).map((s) => s.toLowerCase());

  // Score seeds by family relevance and candidate skill match
  const scored = QUESTION_SEEDS.map((seed) => {
    let score = 0;
    if (seed.role_family === 'general') score += 2;
    if (targetFamily.includes('backend') && seed.role_family === 'backend') score += 6;
    if (targetFamily.includes('front') && seed.role_family === 'frontend') score += 6;
    if (targetFamily.includes('devops') && seed.role_family === 'devops') score += 6;
    if (targetFamily.includes('ml') || targetFamily.includes('data')) {
      if (seed.role_family === 'ml' || seed.role_family === 'data_engineer') score += 6;
    }
    if (targetFamily.includes('software') || targetFamily.includes('fullstack')) {
      if (seed.role_family === 'backend' || seed.role_family === 'fullstack') score += 5;
    }

    // Boost seeds that touch candidate's actual confirmed skills
    const seedText = `${seed.topic} ${seed.seed_question} ${seed.follow_up_angles.join(' ')}`.toLowerCase();
    for (const skill of candidateSkills) {
      if (skill.length > 2 && seedText.includes(skill)) {
        score += 3;
      }
    }

    return { seed, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const selected = scored.slice(0, count).map((item) => ({ ...item.seed }));

  // Dynamically adapt question phrasing to candidate's concrete resume technologies
  return selected.map((seed) => {
    let adaptedQuestion = seed.seed_question;

    // Technology specialization substitutions
    if (candidateSkills.includes('redis')) {
      adaptedQuestion = adaptedQuestion.replace(/distributed rate limiter/i, 'distributed Redis-backed rate limiter');
    }
    if (candidateSkills.includes('kafka')) {
      adaptedQuestion = adaptedQuestion.replace(/high-throughput reads/i, 'Kafka event streaming and high-throughput reads');
    }
    if (candidateSkills.includes('graphql') && !candidateSkills.includes('rest')) {
      adaptedQuestion = adaptedQuestion.replace(/API contract/i, 'GraphQL federated schema');
    }
    if (candidateSkills.includes('vue') && !candidateSkills.includes('react')) {
      adaptedQuestion = adaptedQuestion.replace(/React/gi, 'Vue.js');
    }
    if (candidateSkills.includes('go') || candidateSkills.includes('golang')) {
      adaptedQuestion = adaptedQuestion.replace(/architect a/i, 'architect a Go-based');
    }

    return {
      ...seed,
      seed_question: adaptedQuestion,
    };
  });
}
