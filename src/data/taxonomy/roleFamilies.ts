// src/data/taxonomy/roleFamilies.ts
// 14 Real-World Role Families with Tailored Questions, Competencies & Drill Plans

export interface RoleCompetency {
  dimension: 'technical_accuracy' | 'reasoning' | 'problem_solving' | 'communication' | 'role_relevance';
  label: string;
  description: string;
  weight: number;
}

export interface RoleQuestion {
  id: string;
  position: number;
  topic: string;
  text: string;
  guidance: string;
  expectedKeywords: string[];
  sourceTag?: string;
  groundingSnippet?: string;
}

export interface RoleDrillDay {
  day: string;
  focus: string;
  minutes: number;
  task: string;
}

export interface RoleFamily {
  id: string;
  name: string;
  roleMatches: string[];
  competencies: RoleCompetency[];
  defaultQuestions: RoleQuestion[];
  drillPlan: RoleDrillDay[];
}

export const ROLE_FAMILIES: RoleFamily[] = [
  // 1. Software Engineering
  {
    id: 'software',
    name: 'Software Engineering',
    roleMatches: ['software', 'developer', 'engineer', 'frontend', 'backend', 'full stack', 'fullstack', 'systems', 'cloud', 'devops', 'sre', 'architect'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'System Architecture & Scalability', description: 'Understands concurrency, caching, data modeling, and trade-offs under high load.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Algorithmic & Trade-off Rationale', description: 'Articulates space/time complexity, failure boundaries, and architectural decisions.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Debugging & Resiliency', description: 'Diagnoses partition storms, race conditions, memory leaks, and cascading failures.', weight: 0.20 },
      { dimension: 'communication', label: 'Technical Communication & Clarity', description: 'Explains complex distributed concepts concisely with structured frameworks.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Domain & Modern Tooling Mastery', description: 'Demonstrates deep familiarity with relevant modern languages, frameworks, and protocols.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'soft-1',
        position: 1,
        topic: 'Architecture & Scalability',
        text: 'Walk me through how you would architect a high-throughput, multi-tenant service handling over 100,000 requests per second with strict p99 latency SLA under 20 milliseconds.',
        guidance: 'Look for caching layers, async worker queues, connection pooling, and horizontal scaling strategies.',
        expectedKeywords: ['caching', 'redis', 'database', 'latency', 'queue', 'horizontal scaling', 'load balancer', 'concurrency'],
      },
      {
        id: 'soft-2',
        position: 2,
        topic: 'Data Modeling & Concurrency',
        text: 'How do you prevent race conditions and maintain data consistency across distributed database shards when multiple users execute concurrent updates on shared state?',
        guidance: 'Look for optimistic locking, distributed transactions, 2PC vs saga, and isolation levels.',
        expectedKeywords: ['optimistic locking', 'pessimistic locking', 'isolation', 'transactions', 'consistency', 'idempotency'],
      },
      {
        id: 'soft-3',
        position: 3,
        topic: 'Resilience & Degraded Modes',
        text: 'If your primary downstream caching layer or database experiences a latency spike exceeding 500 milliseconds, how does your service degrade gracefully to protect upstream callers?',
        guidance: 'Look for circuit breakers, fallbacks, bulkhead isolation, and rate limiting.',
        expectedKeywords: ['circuit breaker', 'fallback', 'timeout', 'rate limiting', 'retry', 'bulkhead', 'backoff'],
      },
      {
        id: 'soft-4',
        position: 4,
        topic: 'Observability & Monitoring',
        text: 'What specific metrics, distributed tracing tags, and alerting thresholds would you configure to identify silent data degradation before customers report outages?',
        guidance: 'Look for p95/p99 latency, error rates, queue depths, saturation, and correlation IDs.',
        expectedKeywords: ['p99 latency', 'tracing', 'error rate', 'metrics', 'prometheus', 'datadog', 'sli', 'slo'],
      },
      {
        id: 'soft-5',
        position: 5,
        topic: 'Engineering Trade-offs',
        text: 'Describe a situation where you had to choose between immediate delivery speed and long-term architectural purity. How did you decide and manage the resulting technical debt?',
        guidance: 'Look for pragmatic decision making, documentation of trade-offs, and iterative refactoring.',
        expectedKeywords: ['trade-off', 'refactoring', 'technical debt', 'deliverables', 'architecture', 'testing'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'Distributed Caching & Invalidation', minutes: 25, task: 'Sketch write-through vs cache-aside strategies and TTL jitter to prevent thundering herds.' },
      { day: 'Day 2', focus: 'Concurrency & Locking Patterns', minutes: 30, task: 'Implement optimistic locking with version columns and benchmark conflict rates under contention.' },
      { day: 'Day 3', focus: 'Circuit Breaker & Retry Budgets', minutes: 20, task: 'Configure exponential backoff with decorrelated jitter to avoid retry storms.' },
      { day: 'Day 4', focus: 'P99 Latency & Tail Amplification', minutes: 25, task: 'Calculate hedging and tied-request queue bounds under 100k QPS.' },
      { day: 'Day 5', focus: 'Database Indexing & Query Execution Plans', minutes: 30, task: 'Analyze EXPLAIN ANALYZE output for slow composite index queries.' },
      { day: 'Day 6', focus: 'Concise Technical Framing', minutes: 15, task: 'Record a 2-minute elevator pitch for high-throughput service architecture.' },
      { day: 'Day 7', focus: 'Full Mock Interview Retrial', minutes: 45, task: 'Complete an end-to-end simulation focusing on distributed consensus and resilience.' },
    ],
  },

  // 2. Data Science & Machine Learning
  {
    id: 'data-ml',
    name: 'Data Science & Machine Learning',
    roleMatches: ['data', 'machine learning', 'ml', 'ai', 'data scientist', 'data engineer', 'deep learning', 'nlp', 'computer vision'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Statistical & ML Rigor', description: 'Formulates appropriate loss functions, evaluation metrics, and feature representations.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Model Evaluation & Bias Trade-offs', description: 'Understands precision/recall trade-offs, data drift, overfitting, and validation splits.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Feature Engineering & Pipeline Design', description: 'Handles missing values, class imbalance, streaming pipelines, and production constraints.', weight: 0.20 },
      { dimension: 'communication', label: 'Insight Articulation', description: 'Translates statistical findings and model uncertainty into actionable business guidance.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Production MLOps & Tooling', description: 'Familiarity with model serving, monitoring, feature stores, and versioning.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'data-1',
        position: 1,
        topic: 'Problem Formulation & Metric Selection',
        text: 'How do you formulate a production machine learning problem when the business metric is revenue retention but training data suffers from 98% class imbalance?',
        guidance: 'Look for precision/recall, PR-AUC, F-beta, cost-sensitive learning, and stratified sampling.',
        expectedKeywords: ['precision', 'recall', 'f1', 'auc', 'class imbalance', 'sampling', 'loss function'],
      },
      {
        id: 'data-2',
        position: 2,
        topic: 'Feature Engineering & Leakage',
        text: 'Walk me through how you identify and eliminate subtle target leakage in historical time-series datasets before training predictive models.',
        guidance: 'Look for temporal splits, rolling windows, out-of-fold target encoding, and pipeline serialization.',
        expectedKeywords: ['data leakage', 'time series', 'temporal split', 'cross-validation', 'feature engineering'],
      },
      {
        id: 'data-3',
        position: 3,
        topic: 'Model Serving & Latency Constraints',
        text: 'Your deep learning model achieves superior offline benchmark accuracy but requires 350ms inference time when the online production budget is under 40ms. How do you optimize it?',
        guidance: 'Look for quantization, distillation, ONNX runtime, pruning, caching, and batch inference.',
        expectedKeywords: ['quantization', 'distillation', 'pruning', 'onnx', 'latency', 'inference', 'caching'],
      },
      {
        id: 'data-4',
        position: 4,
        topic: 'Data Drift & Continuous Monitoring',
        text: 'How do you detect covariate shift and concept drift in live production inference streams before downstream performance metrics degrade?',
        guidance: 'Look for KS-tests, Population Stability Index (PSI), Jensen-Shannon divergence, and ground truth feedback loops.',
        expectedKeywords: ['drift', 'covariate shift', 'psi', 'monitoring', 'distribution', 'feedback loop'],
      },
      {
        id: 'data-5',
        position: 5,
        topic: 'Business Impact & Stakeholder Buy-in',
        text: 'Describe how you convince business stakeholders to trust a model recommendation when its predictions contradict traditional operational heuristics.',
        guidance: 'Look for SHAP/LIME explainability, shadow deployments, A/B testing, and phased rollouts.',
        expectedKeywords: ['shap', 'explainability', 'a/b test', 'shadow deployment', 'stakeholders', 'impact'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'Evaluation Metrics under Imbalance', minutes: 25, task: 'Derive ROC-AUC vs PR-AUC curves for a 1:50 imbalanced churn dataset.' },
      { day: 'Day 2', focus: 'Explainability & SHAP Values', minutes: 30, task: 'Interpret global vs local feature importance using TreeSHAP on sample predictions.' },
      { day: 'Day 3', focus: 'Model Distillation & Quantization', minutes: 25, task: 'Benchmark int8 quantization speedup vs FP32 baseline on ONNX runtime.' },
      { day: 'Day 4', focus: 'Data Drift & PSI Calculation', minutes: 25, task: 'Calculate Population Stability Index across 10 feature distributions.' },
      { day: 'Day 5', focus: 'A/B Testing Power Analysis', minutes: 30, task: 'Compute sample size required to detect a 2% lift in conversion with 80% power.' },
      { day: 'Day 6', focus: 'Translating AI to Non-Technical Leaders', minutes: 20, task: 'Record a 3-minute executive brief explaining model trade-offs.' },
      { day: 'Day 7', focus: 'Full MLOps Simulation', minutes: 45, task: 'Complete an end-to-end data science system design interview.' },
    ],
  },

  // 3. Product Management
  {
    id: 'product',
    name: 'Product Management',
    roleMatches: ['product', 'pm', 'product manager', 'cpo', 'head of product', 'product owner'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Discovery & Market Sizing', description: 'Defines user personas, TAM/SAM, competitive moats, and core user journey pain points.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Prioritization & Strategic Rationale', description: 'Applies RICE/MoSCoW frameworks, ROI trade-offs, and clear MVP feature scoping.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Execution & Go-To-Market', description: 'Coordinates cross-functional roadmaps, GTM launches, and post-launch mitigation.', weight: 0.20 },
      { dimension: 'communication', label: 'Cross-functional Influence & Alignment', description: 'Unites engineering, design, and executive leadership behind a shared product vision.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Metrics & Data-Driven Growth', description: 'Tracks North Star metrics, activation funnels, retention cohorts, and unit economics.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'prod-1',
        position: 1,
        topic: 'Product Strategy & Vision',
        text: 'How do you define the product vision and North Star metric for a B2B SaaS tool expanding from mid-market customers into enterprise accounts?',
        guidance: 'Look for customer segmentation, ACV, enterprise compliance needs, and retention metrics.',
        expectedKeywords: ['north star', 'retention', 'enterprise', 'segmentation', 'churn', 'acv', 'user journey'],
      },
      {
        id: 'prod-2',
        position: 2,
        topic: 'Prioritization Frameworks',
        text: 'Your engineering lead estimates a critical technical debt refactor at 3 sprints, while your sales lead demands an enterprise SSO feature to close a $500k deal. How do you resolve this conflict?',
        guidance: 'Look for cost of delay, RICE scoring, phased delivery, and objective customer impact analysis.',
        expectedKeywords: ['prioritization', 'rice', 'trade-off', 'cost of delay', 'stakeholders', 'technical debt'],
      },
      {
        id: 'prod-3',
        position: 3,
        topic: 'Customer Discovery & Validation',
        text: 'Walk me through how you conduct user discovery interviews to validate a high-risk feature hypothesis before committing engineering resources.',
        guidance: 'Look for Mom Test methodology, open-ended questions, behavioral observation, and prototype testing.',
        expectedKeywords: ['discovery', 'interviews', 'hypothesis', 'prototype', 'validation', 'user feedback'],
      },
      {
        id: 'prod-4',
        position: 4,
        topic: 'Product Analytics & Root Cause Analysis',
        text: 'A core funnel onboarding metric dropped by 18% following last week’s mobile release. Walk me through your step-by-step investigation to isolate the root cause.',
        guidance: 'Look for segmentation by OS/country/source, funnel drop-off analysis, session recordings, and QA rollbacks.',
        expectedKeywords: ['funnel', 'drop-off', 'segmentation', 'root cause', 'cohort', 'analytics', 'telemetry'],
      },
      {
        id: 'prod-5',
        position: 5,
        topic: 'Go-to-Market & Launch Strategy',
        text: 'Describe how you plan and coordinate an international product launch across marketing, sales enablement, customer support, and legal teams.',
        guidance: 'Look for beta cohorts, support training, marketing collateral, feedback channels, and success criteria.',
        expectedKeywords: ['gtm', 'launch', 'sales enablement', 'beta', 'marketing', 'support', 'feedback loop'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'North Star Metric Hierarchy', minutes: 25, task: 'Deconstruct a business model into input and output metrics tree.' },
      { day: 'Day 2', focus: 'RICE Prioritization Matrix', minutes: 25, task: 'Score 5 competing product initiatives with confidence and reach estimations.' },
      { day: 'Day 3', focus: 'User Interview Script Design', minutes: 20, task: 'Draft a 10-question user discovery guide avoiding leading questions.' },
      { day: 'Day 4', focus: 'Funnel Diagnostic Teardown', minutes: 25, task: 'Analyze drop-offs across a 4-step onboarding funnel using cohort cohorts.' },
      { day: 'Day 5', focus: 'Executive Pitch Deck Outline', minutes: 30, task: 'Structure a 5-slide product investment case with TAM and competitive moats.' },
      { day: 'Day 6', focus: 'Objection Handling with Engineering', minutes: 20, task: 'Roleplay defending product requirements against engineering pushback.' },
      { day: 'Day 7', focus: 'Full PM Case Study Simulation', minutes: 45, task: 'Deliver an end-to-end product design and execution case interview.' },
    ],
  },

  // 4. UI/UX & Product Design
  {
    id: 'design',
    name: 'UI/UX & Product Design',
    roleMatches: ['design', 'designer', 'ux', 'ui', 'product designer', 'ux researcher', 'interaction designer'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Information Architecture & Systems', description: 'Creates scalable design systems, token architectures, and intuitive navigation hierarchies.', weight: 0.25 },
      { dimension: 'reasoning', label: 'User-Centered Rationale', description: 'Backs design decisions with usability heuristics, accessibility (WCAG), and cognitive psychology.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Interaction Design & Edge Cases', description: 'Addresses empty states, responsive layouts, high-latency states, and destructive flows.', weight: 0.20 },
      { dimension: 'communication', label: 'Design Critique & Engineering Handoff', description: 'Articulates design intent clearly with design tokens, specs, and prototype walkthroughs.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Design Tooling & Prototyping', description: 'Proficiency in Figma components, auto-layout, design tokens, and user testing platforms.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'des-1',
        position: 1,
        topic: 'Design Systems & Scalability',
        text: 'How do you architect a multi-brand, cross-platform design system token hierarchy supporting both light/dark themes and high-contrast accessibility standards?',
        guidance: 'Look for global/alias/component tokens, WCAG 2.1 AA/AAA contrast ratios, and developer sync.',
        expectedKeywords: ['design tokens', 'design system', 'wcag', 'accessibility', 'contrast', 'figma', 'tokens'],
      },
      {
        id: 'des-2',
        position: 2,
        topic: 'User Research & Usability Testing',
        text: 'Walk me through how you structured a usability study for a complex enterprise workflow with high cognitive load. What heuristics did you evaluate?',
        guidance: 'Look for Nielsen Norman heuristics, task completion rate, time on task, and think-aloud protocols.',
        expectedKeywords: ['usability testing', 'heuristics', 'cognitive load', 'task completion', 'user research'],
      },
      {
        id: 'des-3',
        position: 3,
        topic: 'Complex Interaction Design',
        text: 'How do you design a high-frequency financial or data filtering interface that enables power users to execute actions rapidly without overwhelming novice users?',
        guidance: 'Look for progressive disclosure, keyboard shortcuts, inline filters, and clear visual hierarchy.',
        expectedKeywords: ['progressive disclosure', 'visual hierarchy', 'shortcuts', 'filters', 'interaction design'],
      },
      {
        id: 'des-4',
        position: 4,
        topic: 'Engineering Collaboration & Handoff',
        text: 'Describe how you handle discrepancies when implemented frontend components diverge from design specifications due to technical constraints.',
        guidance: 'Look for empathetic compromise, inspection of component props, and shared token libraries.',
        expectedKeywords: ['handoff', 'design tokens', 'frontend', 'specs', 'collaboration', 'trade-offs'],
      },
      {
        id: 'des-5',
        position: 5,
        topic: 'Data-Informed Design Iteration',
        text: 'When qualitative user feedback clashes directly with quantitative click-through analytics on a checkout page redesign, how do you decide which direction to pursue?',
        guidance: 'Look for triangulation, A/B test variations, session replays, and intentional friction.',
        expectedKeywords: ['qualitative', 'quantitative', 'a/b testing', 'heatmaps', 'analytics', 'user intent'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'Design Token Taxonomy', minutes: 25, task: 'Construct a semantic token mapping for typography, spacing, and surface elevations.' },
      { day: 'Day 2', focus: 'WCAG 2.1 AA Compliance Audit', minutes: 25, task: 'Audit a form interface for keyboard focus rings, color contrast, and aria labels.' },
      { day: 'Day 3', focus: 'Progressive Disclosure Wireframing', minutes: 30, task: 'Sketch a data table showing 20 columns with progressive disclosure and pin controls.' },
      { day: 'Day 4', focus: 'Empty & Degraded State Design', minutes: 20, task: 'Design 3 graceful states: zero results, network timeout, and permission denied.' },
      { day: 'Day 5', focus: 'Design Critique Defense', minutes: 25, task: 'Record a 5-minute rationale defending a controversial navigation restructuring.' },
      { day: 'Day 6', focus: 'Figma Auto-Layout & Variants', minutes: 20, task: 'Build a responsive button and card component system with interactive states.' },
      { day: 'Day 7', focus: 'Full Portfolio Design Presentation', minutes: 45, task: 'Deliver an end-to-end design case study presentation.' },
    ],
  },

  // 5. Marketing & Growth
  {
    id: 'marketing',
    name: 'Marketing & Growth',
    roleMatches: ['marketing', 'growth', 'brand', 'content', 'seo', 'sem', 'demand gen', 'performance marketing'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Channel Strategy & CAC/LTV Economics', description: 'Understands customer acquisition channels, blended CAC, payback periods, and attribution.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Conversion Funnel Optimization', description: 'Applies rigorous A/B testing, positioning frameworks, and lifecycle email segmentation.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Budget Allocation & Scaling', description: 'Optimizes campaign spend across paid search, social, organic SEO, and viral loops.', weight: 0.20 },
      { dimension: 'communication', label: 'Copywriting & Brand Messaging', description: 'Crafts compelling value propositions, case studies, and clear audience messaging.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'MarTech & Attribution Modeling', description: 'Familiarity with Google Analytics, CRM pipelines, pixel tracking, and multi-touch attribution.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'mkt-1',
        position: 1,
        topic: 'Growth Strategy & Channel Economics',
        text: 'How do you design an omni-channel acquisition strategy that scales customer acquisition while maintaining a payback period under 8 months?',
        guidance: 'Look for blended CAC, channel saturation points, organic viral loops, and LTV/CAC ratios.',
        expectedKeywords: ['cac', 'ltv', 'payback period', 'channels', 'acquisition', 'conversion', 'roi'],
      },
      {
        id: 'mkt-2',
        position: 2,
        topic: 'Attribution & Measurement',
        text: 'With privacy changes and third-party cookie deprecation, how do you construct a reliable attribution model for high-consideration B2B enterprise purchases?',
        guidance: 'Look for first-touch/last-touch vs W-shaped attribution, marketing mix modeling, and self-reported attribution.',
        expectedKeywords: ['attribution', 'multi-touch', 'marketing mix modeling', 'cookies', 'conversion', 'analytics'],
      },
      {
        id: 'mkt-3',
        position: 3,
        topic: 'Positioning & Messaging',
        text: 'Walk me through how you would reposition an established product facing intense competition from low-cost alternative providers in the market.',
        guidance: 'Look for category creation, differentiated value propositions, customer interviews, and proof points.',
        expectedKeywords: ['positioning', 'value proposition', 'differentiation', 'messaging', 'competitive advantage'],
      },
      {
        id: 'mkt-4',
        position: 4,
        topic: 'Lifecycle Marketing & Churn Prevention',
        text: 'What lifecycle marketing triggers and automated nurture sequences do you deploy when user engagement drops between day 14 and day 30?',
        guidance: 'Look for behavioral segmentation, educational content, re-engagement incentives, and product telemetry.',
        expectedKeywords: ['lifecycle', 'nurture sequence', 'retention', 'churn', 'segmentation', 'email marketing'],
      },
      {
        id: 'mkt-5',
        position: 5,
        topic: 'Experimentation & A/B Testing',
        text: 'Describe an experimentation framework you built. What was a counter-intuitive finding from an A/B test that changed your marketing strategy?',
        guidance: 'Look for sample size calculation, statistical significance, hypothesis rigor, and learnings.',
        expectedKeywords: ['a/b testing', 'hypothesis', 'statistical significance', 'experiment', 'conversion rate'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'CAC Payback & Unit Economics', minutes: 25, task: 'Calculate blended CAC, organic lift, and payback curves across 3 spend tiers.' },
      { day: 'Day 2', focus: 'Multi-Touch Attribution Modeling', minutes: 30, task: 'Compare linear, time-decay, and position-based attribution on a 6-touch journey.' },
      { day: 'Day 3', focus: 'Value Proposition Canvas', minutes: 20, task: 'Draft a one-page positioning brief targeting enterprise CFO buyers.' },
      { day: 'Day 4', focus: 'Lifecycle Nurture Funnel Blueprint', minutes: 25, task: 'Design an automated 4-stage onboarding sequence based on user milestones.' },
      { day: 'Day 5', focus: 'A/B Test Hypothesis & Sample Size', minutes: 25, task: 'Calculate required sample size and MDE for a landing page headline test.' },
      { day: 'Day 6', focus: 'Brand Storytelling & Pitch', minutes: 20, task: 'Record a 2-minute product narrative contrasting old way vs new way.' },
      { day: 'Day 7', focus: 'Full Growth Marketing Interview', minutes: 45, task: 'Deliver an end-to-end growth strategy and budget allocation plan.' },
    ],
  },

  // 6. Sales & Business Development
  {
    id: 'sales',
    name: 'Sales & Business Development',
    roleMatches: ['sales', 'account executive', 'ae', 'bdr', 'sdr', 'business development', 'sales director', 'enterprise sales'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Discovery & MEDDPICC Qualification', description: 'Identifies economic buyer, decision criteria, metrics, and pain points with structured methodology.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Commercial Negotiation & Deal Architecture', description: 'Negotiates contract value, multi-year terms, discounts, and mutual close plans.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Objection Handling & Competition', description: 'Overcomes budget freezes, security hurdles, incumbent entrenchment, and stakeholder skepticism.', weight: 0.20 },
      { dimension: 'communication', label: 'Executive Presence & Active Listening', description: 'Speaks with conviction, commands room authority, and matches executive conversational cadence.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Pipeline Discipline & CRM Forecasting', description: 'Maintains accurate weighted pipeline forecasts, stage velocity, and territory planning.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'sal-1',
        position: 1,
        topic: 'Deal Qualification & Methodology',
        text: 'Walk me through how you apply MEDDPICC or a structured qualification framework during your initial discovery meeting with a Fortune 500 prospect.',
        guidance: 'Look for Economic Buyer, Metrics, Decision Criteria/Process, Identify Pain, and Champion.',
        expectedKeywords: ['meddpicc', 'economic buyer', 'champion', 'decision criteria', 'pain points', 'qualification', 'metrics'],
      },
      {
        id: 'sal-2',
        position: 2,
        topic: 'Overcoming Budget & Incumbent Objections',
        text: 'Your enterprise prospect informs you that your solution is 40% more expensive than their existing legacy vendor and all new software budgets are frozen. How do you respond?',
        guidance: 'Look for ROI business case, cost of inaction, risk mitigation, and champion enablement.',
        expectedKeywords: ['objection', 'cost of inaction', 'roi', 'value proposition', 'champion', 'budget', 'business case'],
      },
      {
        id: 'sal-3',
        position: 3,
        topic: 'Multi-Threaded Stakeholder Management',
        text: 'How do you navigate a complex deal when the VP of Engineering loves your technical architecture, but the Head of InfoSec is stalling the procurement process with security audits?',
        guidance: 'Look for multi-threading, security compliance collateral (SOC2/ISO), and executive alignment.',
        expectedKeywords: ['stakeholders', 'infosec', 'multi-threading', 'security', 'procurement', 'champion'],
      },
      {
        id: 'sal-4',
        position: 4,
        topic: 'Commercial Negotiation & Closing',
        text: 'On the final day of the fiscal quarter, a procurement manager demands an additional 25% discount to sign today. How do you protect contract value while securing the close?',
        guidance: 'Look for give-gets (multi-year commitment, upfront payment, case study rights) rather than unreciprocated discounting.',
        expectedKeywords: ['negotiation', 'give-get', 'discount', 'contract value', 'closing', 'multi-year', 'terms'],
      },
      {
        id: 'sal-5',
        position: 5,
        topic: 'Pipeline Velocity & Territory Strategy',
        text: 'Describe how you build and maintain a 3.5x pipeline coverage ratio in a greenfield territory with zero inbound lead flow.',
        guidance: 'Look for outbound prospecting, account mapping, executive networking, and event strategy.',
        expectedKeywords: ['pipeline', 'prospecting', 'outbound', 'territory', 'coverage ratio', 'quota'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'MEDDPICC Discovery Questioning', minutes: 25, task: 'Draft 5 high-impact questions to uncover the Economic Buyer and Decision Process.' },
      { day: 'Day 2', focus: 'Cost of Inaction (COI) Business Case', minutes: 30, task: 'Build a spreadsheet calculating financial loss of doing nothing over 12 months.' },
      { day: 'Day 3', focus: 'Objection Handling Roleplay', minutes: 20, task: 'Practice responding to "We have no budget right now" using the Feel-Felt-Found framework.' },
      { day: 'Day 4', focus: 'Give-Get Negotiation Matrix', minutes: 25, task: 'Create a list of 6 non-monetary concessions to trade for discount requests.' },
      { day: 'Day 5', focus: 'Executive Elevator Discovery', minutes: 20, task: 'Record a 90-second discovery hook tailored for a Chief Information Security Officer.' },
      { day: 'Day 6', focus: 'Mutual Action Plan (MAP) Creation', minutes: 25, task: 'Draft a mutual action plan timeline with defined milestones leading to signature.' },
      { day: 'Day 7', focus: 'Full Enterprise Sales Simulation', minutes: 45, task: 'Conduct a comprehensive discovery and negotiation simulation.' },
    ],
  },

  // 7. Finance & Accounting
  {
    id: 'finance',
    name: 'Finance & Accounting',
    roleMatches: ['finance', 'accounting', 'accountant', 'cfo', 'controller', 'fp&a', 'financial analyst', 'audit'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Financial Modeling & GAAP/IFRS Standards', description: 'Understands financial statements, cash flow modeling, revenue recognition, and accounting standards.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Variance Analysis & Capital Allocation', description: 'Analyzes budget vs actual variances, working capital optimization, and NPV/IRR hurdle rates.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Risk Management & Audit Controls', description: 'Identifies internal control weaknesses, SOX compliance gaps, and financial exposures.', weight: 0.20 },
      { dimension: 'communication', label: 'Executive Financial Storytelling', description: 'Presents financial insights clearly to board members and operational business leaders.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'ERP & Financial Tooling', description: 'Proficiency in Excel modeling, ERP systems (NetSuite/SAP), and budgeting software.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'fin-1',
        position: 1,
        topic: 'Financial Statement Interconnection',
        text: 'Walk me through how a $10 million equipment purchase funded with 50% debt and 50% cash impacts the Income Statement, Balance Sheet, and Cash Flow Statement across year one.',
        guidance: 'Look for depreciation expense, interest expense, cash outflow in investing activities, and debt liability.',
        expectedKeywords: ['income statement', 'balance sheet', 'cash flow', 'depreciation', 'debt', 'working capital', 'capex'],
      },
      {
        id: 'fin-2',
        position: 2,
        topic: 'Revenue Recognition & ASC 606',
        text: 'How do you apply ASC 606 revenue recognition criteria to a multi-year software contract that bundles licensing, continuous cloud updates, and professional onboarding services?',
        guidance: 'Look for performance obligations, transaction price allocation, and point-in-time vs over-time recognition.',
        expectedKeywords: ['asc 606', 'revenue recognition', 'performance obligation', 'contract', 'gaap', 'compliance'],
      },
      {
        id: 'fin-3',
        position: 3,
        topic: 'Variance Analysis & Forecasting',
        text: 'Your Q3 financial close reveals that operating expenditures exceeded budget by 14% while revenue missed forecast by 5%. How do you investigate the root drivers and adjust the forecast?',
        guidance: 'Look for volume/price variance, headcount costs, one-off charges, and scenario modeling.',
        expectedKeywords: ['variance', 'budget', 'forecast', 'opex', 'operating expenditure', 'scenario planning'],
      },
      {
        id: 'fin-4',
        position: 4,
        topic: 'Capital Allocation & Valuation',
        text: 'When evaluating two mutually exclusive capital investment projects with differing lifespans and cash flow timing, what metrics beyond simple Payback and IRR do you evaluate?',
        guidance: 'Look for Net Present Value (NPV), Modified IRR (MIRR), equivalent annual annuity, and sensitivity analysis.',
        expectedKeywords: ['npv', 'irr', 'discount rate', 'cash flow', 'hurdle rate', 'capital allocation', 'sensitivity'],
      },
      {
        id: 'fin-5',
        position: 5,
        topic: 'Internal Controls & Audit Readiness',
        text: 'Describe how you design internal controls over financial reporting to prevent unauthorized wire transfers and ensure segregation of duties in a rapidly growing company.',
        guidance: 'Look for dual authorization, segregation of duties, vendor verification, and SOX 404 compliance.',
        expectedKeywords: ['internal controls', 'segregation of duties', 'audit', 'sox', 'reconciliation', 'compliance'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: '3-Statement Financial Modeling', minutes: 30, task: 'Build a dynamic 3-statement model linking working capital and debt schedules.' },
      { day: 'Day 2', focus: 'ASC 606 5-Step Revenue Framework', minutes: 25, task: 'Evaluate a SaaS bundle contract and allocate transaction prices across obligations.' },
      { day: 'Day 3', focus: 'Price-Volume-Mix Variance Analysis', minutes: 25, task: 'Deconstruct a $2M revenue variance into volume, price, and mix components.' },
      { day: 'Day 4', focus: 'Working Capital & Cash Conversion Cycle', minutes: 20, task: 'Calculate DSO, DIO, and DPO to optimize free cash flow.' },
      { day: 'Day 5', focus: 'DCF & Sensitivity Table Modeling', minutes: 30, task: 'Create a DCF valuation model with a two-variable sensitivity matrix on WACC and growth.' },
      { day: 'Day 6', focus: 'CFO Board Deck Summary', minutes: 20, task: 'Draft a 3-bullet executive summary explaining margin compression to the board.' },
      { day: 'Day 7', focus: 'Full Corporate Finance Simulation', minutes: 45, task: 'Deliver an end-to-end financial analysis and strategic advisory presentation.' },
    ],
  },

  // 8. Human Resources & People Operations
  {
    id: 'hr',
    name: 'Human Resources & People Ops',
    roleMatches: ['hr', 'human resources', 'people', 'recruiter', 'talent', 'people ops', 'talent acquisition'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Employment Law & Labor Compliance', description: 'Understands labor laws, FLSA classification, EEOC compliance, and disciplinary protocols.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Conflict Resolution & Employee Relations', description: 'Navigates workplace investigations, harassment allegations, and fair grievance handling.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Talent Strategy & Retention', description: 'Addresses employee turnover, compensation benchmarking, performance management, and DEI.', weight: 0.20 },
      { dimension: 'communication', label: 'Empathetic & Objective Communication', description: 'Delivers difficult feedback, termination notices, and policy changes with dignity and tact.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'HR Tech & People Analytics', description: 'Proficiency in HRIS (Workday/BambooHR), eNPS surveys, and retention metrics.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'hr-1',
        position: 1,
        topic: 'Workplace Investigation & Compliance',
        text: 'An employee reports feeling discriminated against and retaliated upon by their direct manager after taking medical leave. Walk me through your step-by-step investigation protocol.',
        guidance: 'Look for documentation, impartial witness interviews, retaliation protection, timeline construction, and legal review.',
        expectedKeywords: ['investigation', 'compliance', 'documentation', 'retaliation', 'confidentiality', 'employee relations'],
      },
      {
        id: 'hr-2',
        position: 2,
        topic: 'Performance Management & PIPs',
        text: 'A senior leader wants to immediately terminate a poor-performing employee without prior written warnings. How do you counsel the leader while mitigating legal and morale risks?',
        guidance: 'Look for Performance Improvement Plan (PIP), objective metrics, progressive discipline, and severance evaluation.',
        expectedKeywords: ['performance improvement plan', 'pip', 'documentation', 'progressive discipline', 'risk mitigation'],
      },
      {
        id: 'hr-3',
        position: 3,
        topic: 'Compensation & Total Rewards',
        text: 'How do you design a compensation philosophy and equity leveling framework that remains competitive in high-cost tech markets while maintaining internal pay equity?',
        guidance: 'Look for salary bands, market benchmark data (Radford/Pave), compa-ratio analysis, and equity vesting.',
        expectedKeywords: ['compensation', 'pay equity', 'salary bands', 'benchmarking', 'equity', 'leveling', 'total rewards'],
      },
      {
        id: 'hr-4',
        position: 4,
        topic: 'Retention & Culture Analytics',
        text: 'Your annual employee engagement survey indicates that engineering voluntary turnover has spiked by 22% and eNPS dropped to -15. How do you identify root drivers and take corrective action?',
        guidance: 'Look for exit interview patterns, stay interviews, manager effectiveness scores, and transparent action plans.',
        expectedKeywords: ['enps', 'turnover', 'retention', 'exit interviews', 'engagement', 'action plan'],
      },
      {
        id: 'hr-5',
        position: 5,
        topic: 'Organizational Restructuring',
        text: 'Describe how you plan and execute a workforce restructuring or reduction in force (RIF) to ensure compliance with WARN Act regulations and preserve company dignity.',
        guidance: 'Look for selection criteria justification, WARN notices, severance packages, manager scripts, and alumni support.',
        expectedKeywords: ['workforce planning', 'restructuring', 'compliance', 'severance', 'communication', 'support'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'Workplace Investigation Protocol', minutes: 25, task: 'Draft an investigation plan with witness interview questions for a grievance claim.' },
      { day: 'Day 2', focus: 'FLSA & Labor Law Compliance', minutes: 25, task: 'Audit job descriptions for exempt vs non-exempt status under FLSA guidelines.' },
      { day: 'Day 3', focus: 'Measurable PIP Development', minutes: 25, task: 'Create a 60-day Performance Improvement Plan with clear, measurable milestone metrics.' },
      { day: 'Day 4', focus: 'Compa-Ratio & Band Distribution', minutes: 20, task: 'Calculate compa-ratios across an engineering department to identify pay compression.' },
      { day: 'Day 5', focus: 'Difficult Conversation Roleplay', minutes: 25, task: 'Record a manager counseling session on handling employee performance issues.' },
      { day: 'Day 6', focus: 'Stay Interview Framework', minutes: 20, task: 'Draft a 5-question stay interview guide for high-potential critical talent.' },
      { day: 'Day 7', focus: 'Full People Operations Case Study', minutes: 45, task: 'Deliver an end-to-end talent strategy and crisis management simulation.' },
    ],
  },

  // 9. Operations & Supply Chain
  {
    id: 'operations',
    name: 'Operations & Supply Chain',
    roleMatches: ['operations', 'supply chain', 'logistics', 'coo', 'procurement', 'inventory', 'warehouse', 'fulfillment'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Supply Chain Architecture & Lead Time', description: 'Understands demand forecasting, EOQ, safety stock formulas, and global freight networks.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Process Optimization & Lean/Six Sigma', description: 'Eliminates bottlenecks, reduces waste, and streamlines cycle times using DMAIC principles.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Disruption & Contingency Management', description: 'Mitigates port congestion, single-source supplier risks, and fulfillment surges.', weight: 0.20 },
      { dimension: 'communication', label: 'Vendor Negotiation & S&OP Coordination', description: 'Aligns sales and operations forecasts and negotiates SLA contracts with logistics partners.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'WMS/TMS & Operational Metrics', description: 'Proficiency in warehouse management systems, OTIF metrics, and inventory turnover ratios.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'ops-1',
        position: 1,
        topic: 'Inventory Optimization & Safety Stock',
        text: 'How do you calculate optimal safety stock and reorder points for high-value components with fluctuating supplier lead times and seasonal demand spikes?',
        guidance: 'Look for standard deviation of demand/lead time, service level z-scores, EOQ, and carrying cost trade-offs.',
        expectedKeywords: ['safety stock', 'reorder point', 'lead time', 'inventory', 'eoq', 'service level', 'demand forecast'],
      },
      {
        id: 'ops-2',
        position: 2,
        topic: 'Supply Chain Disruption & Resilience',
        text: 'Your primary overseas tier-1 supplier announces an unexpected 6-week factory shutdown due to regulatory halts. What immediate actions do you take to prevent stockouts?',
        guidance: 'Look for secondary sourcing, safety stock drawdown, production reallocation, and air freight triage.',
        expectedKeywords: ['mitigation', 'stockout', 'secondary supplier', 'lead time', 'freight', 'contingency', 'triage'],
      },
      {
        id: 'ops-3',
        position: 3,
        topic: 'Warehouse Process Optimization & DMAIC',
        text: 'Fulfillment order cycle times in your distribution center increased by 30% over the last quarter. Walk me through how you apply Lean/Six Sigma principles to identify and eliminate the bottleneck.',
        guidance: 'Look for value stream mapping, 5 Whys, spaghetti diagrams, time-and-motion studies, and automated sorting.',
        expectedKeywords: ['lean', 'six sigma', 'bottleneck', 'cycle time', 'value stream mapping', 'efficiency', 'warehouse'],
      },
      {
        id: 'ops-4',
        position: 4,
        topic: 'Sales & Operations Planning (S&OP)',
        text: 'Describe how you conduct monthly S&OP meetings when marketing’s promotional forecast predicts 50% growth but production capacity can only support 20% expansion.',
        guidance: 'Look for capacity planning, inventory pre-build, outsourced contract manufacturing, and executive escalation.',
        expectedKeywords: ['s&op', 'capacity', 'forecasting', 'alignment', 'trade-offs', 'fulfillment'],
      },
      {
        id: 'ops-5',
        position: 5,
        topic: 'Vendor SLA Management & Quality Control',
        text: 'How do you structure vendor contracts and audit mechanisms to hold 3PL logistics providers accountable to 99.5% On-Time In-Full (OTIF) delivery SLAs?',
        guidance: 'Look for OTIF metrics, liquidated damages, quarterly business reviews (QBRs), and root-cause chargebacks.',
        expectedKeywords: ['otif', 'sla', 'vendor management', '3pl', 'audit', 'kpis', 'contracts'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'Safety Stock & Z-Score Modeling', minutes: 25, task: 'Calculate safety stock for a 95% vs 99% service level given variable lead times.' },
      { day: 'Day 2', focus: 'Value Stream Mapping (VSM)', minutes: 30, task: 'Map value-added vs non-value-added time across a 5-step packaging line.' },
      { day: 'Day 3', focus: 'Dual-Sourcing Risk Matrix', minutes: 25, task: 'Create a supplier risk scoring model evaluating geopolitical, financial, and quality factors.' },
      { day: 'Day 4', focus: 'Warehouse Slotting & Pick Path Optimization', minutes: 20, task: 'Optimize product slotting based on SKU velocity to minimize picker travel distance.' },
      { day: 'Day 5', focus: 'S&OP Reconciliation Scenario Planning', minutes: 25, task: 'Draft an S&OP resolution brief balancing marketing demand vs factory capacity.' },
      { day: 'Day 6', focus: '3PL QBR Presentation Outline', minutes: 20, task: 'Structure a quarterly review agenda addressing freight damages and SLA remedies.' },
      { day: 'Day 7', focus: 'Full Supply Chain Simulation', minutes: 45, task: 'Deliver an end-to-end operational bottleneck resolution and logistics strategy.' },
    ],
  },

  // 10. Customer Success & Support
  {
    id: 'customer-success',
    name: 'Customer Success & Support',
    roleMatches: ['customer success', 'csm', 'support', 'customer support', 'client success', 'account manager'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Onboarding & Time-to-Value (TTV)', description: 'Guides complex customer implementations, milestones, and rapid adoption.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Churn Risk Detection & Health Scoring', description: 'Analyzes user telemetry, feature adoption, and sentiment to intervene before renewal.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'De-escalation & Incident Communication', description: 'Calms irate enterprise executives during critical service outages and bugs.', weight: 0.20 },
      { dimension: 'communication', label: 'Active Listening & Empathy', description: 'Communicates clearly under stress, translating technical issues into business impact.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Net Revenue Retention (NRR) & Expansion', description: 'Identifies upsell/cross-sell opportunities and drives customer advocacy.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'cs-1',
        position: 1,
        topic: 'Executive De-escalation & Outage Communication',
        text: 'A high-profile enterprise customer contacts you furious because a critical system bug halted their operations on their biggest sales day. How do you manage the call and restore trust?',
        guidance: 'Look for active listening, empathetic acknowledgment, root-cause transparency, dedicated incident updates, and RCA/SLA credits.',
        expectedKeywords: ['de-escalation', 'empathy', 'communication', 'root cause', 'incident', 'transparency', 'sla'],
      },
      {
        id: 'cs-2',
        position: 2,
        topic: 'Health Scoring & Proactive Churn Intervention',
        text: 'Your customer health model flags an enterprise account as high churn risk: login volume dropped 40% and their executive sponsor just left the company. What is your 30-day playbook?',
        guidance: 'Look for multi-threading, re-onboarding new stakeholders, value audit presentation, and targeted training.',
        expectedKeywords: ['health score', 'churn', 'multi-threading', 'stakeholder', 'playbook', 'retention', 'adoption'],
      },
      {
        id: 'cs-3',
        position: 3,
        topic: 'Time-to-Value & Onboarding Friction',
        text: 'How do you design a high-touch customer onboarding journey that reduces Time-to-Value (TTV) from 90 days down to 30 days for complex enterprise deployments?',
        guidance: 'Look for milestone tracking, quick wins, implementation checklists, and executive cadence.',
        expectedKeywords: ['onboarding', 'time-to-value', 'milestones', 'implementation', 'adoption', 'metrics'],
      },
      {
        id: 'cs-4',
        position: 4,
        topic: 'Executive Business Reviews (EBR / QBR)',
        text: 'Walk me through how you structure an Executive Business Review (EBR) with customer leadership to demonstrate measurable ROI and set up contract renewal.',
        guidance: 'Look for business outcomes vs feature usage, ROI quantification, future roadmap alignment, and partnership review.',
        expectedKeywords: ['qbr', 'ebr', 'roi', 'renewal', 'outcomes', 'business value', 'metrics'],
      },
      {
        id: 'cs-5',
        position: 5,
        topic: 'Expansion & Net Revenue Retention',
        text: 'Customer Success is not traditional sales, yet NRR is a primary KPI. How do you identify and nurture organic account expansion opportunities during regular touchpoints?',
        guidance: 'Look for uncovering new department pain points, usage tier limits, and collaborating with Account Executives.',
        expectedKeywords: ['nrr', 'expansion', 'upsell', 'retention', 'account executive', 'value'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'Outage Communication & RCA Design', minutes: 25, task: 'Draft a customer-facing incident post-mortem explaining an outage with remediation steps.' },
      { day: 'Day 2', focus: 'Customer Health Score Matrix', minutes: 25, task: 'Build a weighted health rubric combining telemetry, NPS, and support ticket frequency.' },
      { day: 'Day 3', focus: 'Executive De-escalation Roleplay', minutes: 20, task: 'Record a 3-minute response addressing an angry customer demanding contract termination.' },
      { day: 'Day 4', focus: '30-Day Churn Rescue Playbook', minutes: 25, task: 'Create a step-by-step action plan to re-engage a disengaged executive account.' },
      { day: 'Day 5', focus: 'EBR Deck Framework', minutes: 30, task: 'Outline an 8-slide Quarterly Business Review deck emphasizing customer business impact.' },
      { day: 'Day 6', focus: 'Expansion Opportunity Qualification', minutes: 20, task: 'Draft discovery questions to uncover cross-department software expansion needs.' },
      { day: 'Day 7', focus: 'Full Customer Success Case Simulation', minutes: 45, task: 'Deliver an end-to-end customer renewal and expansion presentation.' },
    ],
  },

  // 11. Healthcare & Clinical Practice
  {
    id: 'healthcare',
    name: 'Healthcare & Clinical Practice',
    roleMatches: ['health', 'healthcare', 'nurse', 'nursing', 'doctor', 'medical', 'clinical', 'hospital', 'patient', 'physician'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Clinical Protocols & Patient Safety', description: 'Demonstrates deep adherence to clinical guidelines, medication safety, and infection control.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Triage & Diagnostic Critical Thinking', description: 'Prioritizes acuity, recognizes deteriorating vitals, and formulates rapid interventions.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Emergency Response & Resource Allocation', description: 'Acts decisively under pressure, manages cardiac/respiratory arrests, and resolves bedside crises.', weight: 0.20 },
      { dimension: 'communication', label: 'Patient & Interdisciplinary Communication (SBAR)', description: 'Communicates clearly using SBAR protocols with physicians, patients, and families.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Ethics & Regulatory Compliance (HIPAA)', description: 'Maintains strict confidentiality, patient dignity, and regulatory compliance standards.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'hc-1',
        position: 1,
        topic: 'Acuity Triage & Prioritization',
        text: 'You have four patients on your floor: one post-op complaining of 8/10 incision pain, one with suddenly dropping O2 saturation to 88%, one waiting for discharge instructions, and one with a missed medication dose. How do you triage your immediate actions?',
        guidance: 'Look for ABCs (Airway, Breathing, Circulation), immediate hypoxia intervention, delegation, and structured clinical safety.',
        expectedKeywords: ['triage', 'airway', 'breathing', 'oxygen', 'saturation', 'patient safety', 'prioritization', 'abcs'],
      },
      {
        id: 'hc-2',
        position: 2,
        topic: 'Medication Safety & Error Prevention',
        text: 'Walk me through your verification process when administering a high-alert medication. What steps do you take if a physician order appears contraindicated based on lab values?',
        guidance: 'Look for 5/6 rights of medication administration, independent double-checks, holding the dose, and professional physician clarification.',
        expectedKeywords: ['medication administration', 'rights', 'contraindication', 'verification', 'physician', 'patient safety', 'lab values'],
      },
      {
        id: 'hc-3',
        position: 3,
        topic: 'Interdisciplinary Handoff & SBAR',
        text: 'A patient under your care exhibits early signs of septic shock (tachycardia, tachypnea, rising temperature, subtle confusion). How do you deliver a structured SBAR communication to the attending physician?',
        guidance: 'Look for Situation, Background, Assessment, Recommendation framework with concrete vitals and clear requests.',
        expectedKeywords: ['sbar', 'situation', 'background', 'assessment', 'recommendation', 'sepsis', 'vitals', 'physician'],
      },
      {
        id: 'hc-4',
        position: 4,
        topic: 'Patient & Family De-escalation',
        text: 'Describe how you handle an emotional, distressed family member who demands an unapproved medical intervention and accuses the clinical staff of neglect.',
        guidance: 'Look for active listening, validation of emotions, calm de-escalation, clear boundary setting, and involving charge nurse or patient advocate.',
        expectedKeywords: ['de-escalation', 'empathy', 'active listening', 'patient advocate', 'communication', 'compassion'],
      },
      {
        id: 'hc-5',
        position: 5,
        topic: 'Ethical Dilemmas & Patient Advocacy',
        text: 'Describe a situation where you had to advocate for a patient’s wishes against family pressure or complex institutional barriers. How did you navigate the ethical considerations?',
        guidance: 'Look for patient autonomy, informed consent, advance directives, ethics committee consultation, and professional courage.',
        expectedKeywords: ['patient advocacy', 'ethics', 'autonomy', 'informed consent', 'advance directives', 'compliance'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'SBAR Structured Clinical Handoff', minutes: 25, task: 'Practice delivering 3 SBAR clinical updates for deteriorating patient scenarios.' },
      { day: 'Day 2', focus: 'Emergency Triage & Acuity Scoring', minutes: 30, task: 'Classify 6 multi-patient floor scenarios using Emergency Severity Index (ESI) principles.' },
      { day: 'Day 3', focus: 'High-Alert Medication Safety Checks', minutes: 20, task: 'Review institutional double-check protocols for insulin, heparin, and opioids.' },
      { day: 'Day 4', focus: 'Early Sepsis & Shock Recognition', minutes: 25, task: 'Identify subtle clinical warning signs of SIRS and septic shock from lab trends.' },
      { day: 'Day 5', focus: 'Bedside De-escalation & Boundary Setting', minutes: 20, task: 'Roleplay calming a distressed family member expressing acute frustration.' },
      { day: 'Day 6', focus: 'Ethical Advocacy & Informed Consent', minutes: 20, task: 'Analyze a case study involving conflicting advance directives and surrogate decisions.' },
      { day: 'Day 7', focus: 'Full Clinical Interview Simulation', minutes: 45, task: 'Deliver an end-to-end clinical judgment and patient management case interview.' },
    ],
  },

  // 12. Education & Teaching
  {
    id: 'education',
    name: 'Education & Teaching',
    roleMatches: ['education', 'teacher', 'teaching', 'instructor', 'professor', 'curriculum', 'instructional designer'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Pedagogical Methodology & Curriculum Design', description: 'Understands differentiated instruction, scaffolding, backward design, and learning objectives.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Assessment & Student Learning Evidence', description: 'Designs formative/summative assessments, rubric grading, and data-informed reteaching.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Classroom Management & Engagement', description: 'Maintains positive behavioral interventions, restorative practices, and inclusive climates.', weight: 0.20 },
      { dimension: 'communication', label: 'Parent & Stakeholder Partnership', description: 'Communicates student progress, IEP/504 accommodations, and constructive feedback.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Educational Tech & Inclusion (IEP/504)', description: 'Adapts instruction for neurodiverse learners, English language learners, and modern LMS tools.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'edu-1',
        position: 1,
        topic: 'Differentiated Instruction & Scaffolding',
        text: 'How do you structure a core lesson so that gifted advanced students remain challenged while struggling students and English language learners master foundational standards?',
        guidance: 'Look for tiered assignments, multimodal instruction, flexible grouping, and scaffolding tools.',
        expectedKeywords: ['differentiation', 'scaffolding', 'ell', 'accommodations', 'learning objectives', 'engagement'],
      },
      {
        id: 'edu-2',
        position: 2,
        topic: 'Classroom Management & Restorative Culture',
        text: 'A student consistently interrupts instruction and exhibits disengaged, confrontational behavior. Walk me through your proactive management and restorative discipline approach.',
        guidance: 'Look for building rapport, understanding root causes, PBIS, restorative conversations, and clear expectations.',
        expectedKeywords: ['classroom management', 'restorative', 'pbis', 'expectations', 'rapport', 'behavioral'],
      },
      {
        id: 'edu-3',
        position: 3,
        topic: 'Formative Assessment & Reteaching',
        text: 'Your mid-unit formative assessment shows that 45% of students failed to grasp a key conceptual standard. How do you pivot your upcoming curriculum and instructional plans?',
        guidance: 'Look for error analysis, targeted small-group reteaching, alternative explanations, and re-assessment.',
        expectedKeywords: ['formative assessment', 'reteaching', 'small group', 'data-driven', 'curriculum', 'intervention'],
      },
      {
        id: 'edu-4',
        position: 4,
        topic: 'Special Education & IEP Compliance',
        text: 'How do you collaborate with special education specialists and speech pathologists to implement and document legally mandated IEP and 504 plan accommodations?',
        guidance: 'Look for fidelity of implementation, progress monitoring, documentation, and inclusive culture.',
        expectedKeywords: ['iep', '504', 'accommodations', 'special education', 'documentation', 'inclusion'],
      },
      {
        id: 'edu-5',
        position: 5,
        topic: 'Parent & Community Partnership',
        text: 'Describe how you handle a confrontational meeting with parents who dispute their child’s academic grade and accuse the curriculum of bias.',
        guidance: 'Look for objective rubric evidence, student work samples, active listening, and collaborative solutions.',
        expectedKeywords: ['parents', 'rubric', 'student work', 'communication', 'collaboration', 'evidence'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'Backward Design (UbD) Planning', minutes: 25, task: 'Design a 3-stage lesson plan defining desired results, assessment evidence, and learning plan.' },
      { day: 'Day 2', focus: 'Tiered Differentiation Strategies', minutes: 30, task: 'Create 3 tiered versions of a complex task accommodating diverse learning levels.' },
      { day: 'Day 3', focus: 'Formative Assessment Check-ins', minutes: 20, task: 'Draft 4 quick formative check-for-understanding techniques (exit tickets, polling).' },
      { day: 'Day 4', focus: 'Restorative Conversation Framework', minutes: 20, task: 'Roleplay a 5-step restorative chat with a student exhibiting disruptive behavior.' },
      { day: 'Day 5', focus: 'IEP Accommodation Tracking System', minutes: 25, task: 'Build a progress-monitoring checklist for testing and seating accommodations.' },
      { day: 'Day 6', focus: 'Parent Conference Scripting', minutes: 20, task: 'Draft an email addressing academic decline with actionable home support recommendations.' },
      { day: 'Day 7', focus: 'Full Teaching Demonstration Simulation', minutes: 45, task: 'Deliver an end-to-end pedagogical and classroom management case interview.' },
    ],
  },

  // 13. Legal & Compliance
  {
    id: 'legal',
    name: 'Legal & Regulatory Compliance',
    roleMatches: ['legal', 'lawyer', 'counsel', 'compliance', 'attorney', 'general counsel', 'paralegal'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Statutory Analysis & Contract Law', description: 'Interprets statutory provisions, liability indemnities, warranties, and jurisdiction clauses.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Risk Calibration & Business Trade-offs', description: 'Balances legal exposure against commercial velocity and executive risk tolerance.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Regulatory Investigations & Privacy', description: 'Handles GDPR/CCPA enforcement, internal audits, subpoenas, and whistleblower claims.', weight: 0.20 },
      { dimension: 'communication', label: 'Plain-English Executive Counseling', description: 'Translates complex statutory doctrines into concise, actionable executive business guidance.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Corporate Governance & Ethics', description: 'Maintains board minutes, conflicts of interest oversight, and ethical fiduciary duties.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'leg-1',
        position: 1,
        topic: 'Contract Negotiation & Risk Allocation',
        text: 'During high-stakes enterprise SaaS negotiations, a customer refuses your standard limitation of liability and demands unlimited liability for data breaches and IP infringement. How do you negotiate?',
        guidance: 'Look for super-caps, insurance coverage tying, carve-out limitations, and mutual reciprocity.',
        expectedKeywords: ['limitation of liability', 'indemnification', 'super-cap', 'data breach', 'risk allocation', 'negotiation'],
      },
      {
        id: 'leg-2',
        position: 2,
        topic: 'Data Privacy & Cross-Border Transfers',
        text: 'How do you counsel product and engineering teams on deploying AI features that process EU user data to ensure compliance with GDPR Article 28 and cross-border transfer standards?',
        guidance: 'Look for Standard Contractual Clauses (SCCs), Data Protection Impact Assessments (DPIA), and user consent mechanisms.',
        expectedKeywords: ['gdpr', 'privacy', 'dpia', 'standard contractual clauses', 'consent', 'compliance', 'data transfer'],
      },
      {
        id: 'leg-3',
        position: 3,
        topic: 'Regulatory Inquiry & Subpoena Response',
        text: 'Your company receives a formal regulatory inquiry and document subpoena from the SEC or FTC regarding advertising representations. What are your immediate first 72 hours of actions?',
        guidance: 'Look for litigation holds, preserving document spoliation, outside counsel retention, and executive briefing.',
        expectedKeywords: ['litigation hold', 'subpoena', 'regulatory', 'preservation', 'outside counsel', 'audit'],
      },
      {
        id: 'leg-4',
        position: 4,
        topic: 'Internal Investigations & Whistleblowers',
        text: 'An anonymous whistleblower submits an internal hotline report alleging bribery or accounting manipulation by an overseas regional sales VP. How do you structure the investigation?',
        guidance: 'Look for attorney-client privilege protection, independent forensic audits, non-retaliation, and board audit committee reporting.',
        expectedKeywords: ['whistleblower', 'investigation', 'attorney-client privilege', 'audit committee', 'forensic', 'compliance'],
      },
      {
        id: 'leg-5',
        position: 5,
        topic: 'Business Counseling & Commercial Pragmatism',
        text: 'How do you advise a CEO who wants to proceed with a business initiative where the regulatory statute is ambiguous and conservative outside counsel advises against it?',
        guidance: 'Look for risk-spectrum analysis, mitigating operational controls, probability of enforcement, and clear business trade-offs.',
        expectedKeywords: ['risk assessment', 'statutory ambiguity', 'business judgment', 'mitigation', 'counseling'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'Limitation of Liability & Super-Caps', minutes: 25, task: 'Draft contract clause language establishing capped liability for data security incidents.' },
      { day: 'Day 2', focus: 'DPIA Privacy Assessment Blueprint', minutes: 30, task: 'Conduct a Data Protection Impact Assessment for a generative AI product integration.' },
      { day: 'Day 3', focus: 'Litigation Hold Protocol', minutes: 20, task: 'Draft a comprehensive litigation hold memo instructing IT and executives on spoliation prevention.' },
      { day: 'Day 4', focus: 'Whistleblower Investigation Plan', minutes: 25, task: 'Map an investigation workflow protecting privilege and documenting evidence chains.' },
      { day: 'Day 5', focus: 'Plain-Language Executive Memo', minutes: 25, task: 'Write a 1-page executive brief summarizing compliance risks without legal jargon.' },
      { day: 'Day 6', focus: 'Contract Redline Negotiation', minutes: 20, task: 'Redline a 3-page master services agreement indemnification clause.' },
      { day: 'Day 7', focus: 'Full Legal Advisory Simulation', minutes: 45, task: 'Deliver an end-to-end commercial contract negotiation and regulatory risk advisory.' },
    ],
  },

  // 14. General Management & Executive Leadership
  {
    id: 'leadership',
    name: 'Executive Leadership & General Management',
    roleMatches: ['ceo', 'director', 'vp', 'executive', 'founder', 'general manager', 'gm', 'leadership', 'manager'],
    competencies: [
      { dimension: 'technical_accuracy', label: 'Strategic Vision & Resource Allocation', description: 'Sets long-term strategic direction, capital allocation, and competitive positioning.', weight: 0.25 },
      { dimension: 'reasoning', label: 'Decision-Making Under Uncertainty', description: 'Evaluates probabilistic outcomes, asymmetric risks, and fast one-way vs two-way door choices.', weight: 0.25 },
      { dimension: 'problem_solving', label: 'Crisis Management & Organizational Resilience', description: 'Navigates market downturns, talent flight, operational emergencies, and pivoting.', weight: 0.20 },
      { dimension: 'communication', label: 'Inspirational Alignment & Board Governance', description: 'Rallies diverse teams, builds trust, and maintains disciplined board reporting.', weight: 0.15 },
      { dimension: 'role_relevance', label: 'Operational Rhythm & Talent Density', description: 'Fosters high performance culture, OKR cadences, and continuous leadership development.', weight: 0.15 },
    ],
    defaultQuestions: [
      {
        id: 'lead-1',
        position: 1,
        topic: 'Strategic Capital & Resource Allocation',
        text: 'You have capital budget to invest in either scaling your core cash-cow business line with 15% predictable growth, or launching a high-risk emerging venture with 10x potential. How do you evaluate and allocate?',
        guidance: 'Look for portfolio theory, core vs venture horizons, risk mitigation, and capital hurdle rates.',
        expectedKeywords: ['capital allocation', 'portfolio', 'growth', 'risk', 'trade-offs', 'roi', 'horizon'],
      },
      {
        id: 'lead-2',
        position: 2,
        topic: 'Turnaround & Culture Transformation',
        text: 'You take over an underperforming division characterized by low morale, missed targets, and cross-functional silos. What is your 90-day turnaround playbook?',
        guidance: 'Look for listening tours, quick wins, setting transparent KPIs, talent calibration, and clear accountability.',
        expectedKeywords: ['turnaround', 'culture', 'accountability', 'kpis', 'morale', 'leadership', 'alignment'],
      },
      {
        id: 'lead-3',
        position: 3,
        topic: 'Crisis Leadership & Downside Mitigation',
        text: 'A sudden economic downturn cuts company revenue by 35% in one quarter. How do you lead through emergency cost reductions while protecting company morale and core competencies?',
        guidance: 'Look for transparent communication, cutting non-labor expenses first, equitable executive pay cuts, and decisive execution.',
        expectedKeywords: ['crisis', 'downturn', 'cost reduction', 'transparency', 'morale', 'resilience', 'communication'],
      },
      {
        id: 'lead-4',
        position: 4,
        topic: 'Executive Hiring & Talent Density',
        text: 'How do you assess, recruit, and retain senior executive leaders who possess far deeper domain expertise than yourself in their respective functional areas?',
        guidance: 'Look for reference checking, cultural alignment, empowering autonomy, and rigorous accountability.',
        expectedKeywords: ['executive hiring', 'talent density', 'autonomy', 'accountability', 'culture', 'retention'],
      },
      {
        id: 'lead-5',
        position: 5,
        topic: 'Board Governance & Stakeholder Alignment',
        text: 'Describe how you handle a polarized board of directors where major investors disagree fundamentally on company strategy and exit timelines.',
        guidance: 'Look for one-on-one pre-briefs, transparent data grounding, aligning on fiduciary duty, and driving consensus.',
        expectedKeywords: ['board of directors', 'governance', 'consensus', 'investors', 'fiduciary', 'alignment'],
      },
    ],
    drillPlan: [
      { day: 'Day 1', focus: 'Strategic Horizon Planning (3 Horizons)', minutes: 30, task: 'Map corporate initiatives across Horizon 1 (core), 2 (emerging), and 3 (future).' },
      { day: 'Day 2', focus: '90-Day Executive Turnaround Plan', minutes: 25, task: 'Draft a 30-60-90 day milestone framework for entering a troubled organization.' },
      { day: 'Day 3', focus: 'Crisis Communication Town Hall', minutes: 20, task: 'Record a 4-minute transparent address announcing structural budget adjustments.' },
      { day: 'Day 4', focus: 'Executive Leveling & Scorecard Design', minutes: 25, task: 'Build an executive interview scorecard evaluating leadership competencies.' },
      { day: 'Day 5', focus: 'Board Memo & Strategy Narrative', minutes: 30, task: 'Write a 2-page board memorandum recommending a strategic acquisition or pivot.' },
      { day: 'Day 6', focus: 'Decision Matrix for High-Stakes Dilemmas', minutes: 20, task: 'Apply a one-way vs two-way door decision framework to a risky expansion.' },
      { day: 'Day 7', focus: 'Full Executive Leadership Simulation', minutes: 45, task: 'Deliver an end-to-end organizational strategy and crisis governance case presentation.' },
    ],
  },
];

// Helper to find the best matching role family for any arbitrary role string
export function findRoleFamily(roleTitle: string): RoleFamily {
  if (!roleTitle) return ROLE_FAMILIES[0]; // fallback to Software Engineering
  const normalized = roleTitle.toLowerCase();

  for (const family of ROLE_FAMILIES) {
    if (family.roleMatches.some((match) => normalized.includes(match))) {
      return family;
    }
  }

  // Fallback to Software Engineering if no keyword matched
  return ROLE_FAMILIES[0];
}

// Helper to generate dynamic questions adapted to user's confirmed resume skills
export function getTailoredQuestions(roleTitle: string, candidateSkills: string[] = []): RoleQuestion[] {
  const family = findRoleFamily(roleTitle);
  const baseQuestions = family.defaultQuestions;

  if (!candidateSkills || candidateSkills.length === 0) {
    return baseQuestions;
  }

  // Inject confirmed candidate skills into the first 2 questions if applicable
  const primarySkill = candidateSkills[0];
  const secondarySkill = candidateSkills[1] || candidateSkills[0];

  return baseQuestions.map((q, idx) => {
    if (idx === 0 && primarySkill) {
      return {
        ...q,
        text: `Given your background with ${primarySkill}, ${q.text.charAt(0).toLowerCase() + q.text.slice(1)}`,
        expectedKeywords: [...q.expectedKeywords, primarySkill.toLowerCase()],
      };
    }
    if (idx === 1 && secondarySkill && secondarySkill !== primarySkill) {
      return {
        ...q,
        text: `Specifically drawing on your experience in ${secondarySkill}, ${q.text.charAt(0).toLowerCase() + q.text.slice(1)}`,
        expectedKeywords: [...q.expectedKeywords, secondarySkill.toLowerCase()],
      };
    }
    return q;
  });
}
