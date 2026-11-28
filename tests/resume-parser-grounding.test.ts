import { describe, it, expect } from 'vitest';
import {
  extractDocumentText,
  groundAgainstText,
  normalizeForGrounding,
  EmptyTextLayerError,
} from '../supabase/functions/parse-resume/extractText';

describe('Grounded Resume Parser & Skill Extraction (Prompt 6.1 Part B)', () => {
  const RESUME_ALICE = `
Alice Martin
Email: alice.martin@example.com
Staff Infrastructure Engineer

Summary:
Proven track record designing large-scale distributed databases and event streaming systems.

Core Technical Skills:
Go, Kubernetes, Apache Kafka, Distributed Caching, CockroachDB, gRPC, Terraform, Linux eBPF.

Professional Experience:
Staff Engineer at CloudScale Inc.
- Architected a multi-region Kafka event bus processing 10B events daily with zero data loss.
- Migrated 400 microservices to Kubernetes clusters across AWS and GCP using Terraform.
`;

  const RESUME_BOB = `
Bob Henderson
Email: bob.henderson@example.com
Lead Frontend & Web Architect

Summary:
Specialist in modern web performance, progressive rendering, and component design systems.

Key Competencies:
React, TypeScript, Next.js, WebGL, TailwindCSS, GraphQL, Playwright, WebSockets.

Selected Projects:
- Built a real-time collaborative canvas application using WebGL and WebSockets.
- Optimized core web vitals across enterprise dashboards, improving LCP by 45%.
`;

  const SCANNED_EMPTY_PDF_BINARY = `%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF`;

  describe('Document Text Layer Extraction', () => {
    it('extracts plain text accurately and computes deterministic word count and hash', () => {
      const { text, wordCount, hash } = extractDocumentText({
        fileName: 'alice_resume.txt',
        directText: RESUME_ALICE,
      });

      expect(text).toContain('Alice Martin');
      expect(text).toContain('Apache Kafka');
      expect(wordCount).toBeGreaterThan(40);
      expect(hash).toBeDefined();
    });

    it('throws EmptyTextLayerError when PDF has no readable text layer (scanned document)', () => {
      const base64Scanned = btoa(SCANNED_EMPTY_PDF_BINARY);
      expect(() => {
        extractDocumentText({
          fileName: 'scanned_document.pdf',
          base64Content: base64Scanned,
        });
      }).toThrowError(EmptyTextLayerError);
    });
  });

  describe('Strict Substring Grounding Rule', () => {
    it('rejects any skill not present in the extracted document text (e.g. Python on non-Python resume)', () => {
      // Alice's resume has Go and Kafka, but ZERO mentions of Python
      const candidateSkills = ['Go', 'Apache Kafka', 'Kubernetes', 'Python', 'Machine Learning'];

      const grounded = groundAgainstText(candidateSkills, RESUME_ALICE);

      // Must include Go and Kafka
      expect(grounded).toContain('Go');
      expect(grounded).toContain('Apache Kafka');
      expect(grounded).toContain('Kubernetes');

      // CRITICAL REQUIREMENT: Must strictly reject Python and Machine Learning
      expect(grounded).not.toContain('Python');
      expect(grounded).not.toContain('Machine Learning');
    });

    it('asserts two different resumes produce completely distinct grounded skills matching each file', () => {
      const skillsAlice = groundAgainstText(
        ['Go', 'Kafka', 'React', 'Kubernetes'],
        RESUME_ALICE
      );
      const skillsBob = groundAgainstText(
        ['Go', 'Kafka', 'React', 'TypeScript', 'WebGL'],
        RESUME_BOB
      );

      // Alice has Go and Kafka, but not React
      expect(skillsAlice).toContain('Go');
      expect(skillsAlice).not.toContain('React');

      // Bob has React and WebGL, but not Go
      expect(skillsBob).toContain('React');
      expect(skillsBob).toContain('WebGL');
      expect(skillsBob).not.toContain('Go');

      // Outputs must differ completely based on the source file
      expect(skillsAlice).not.toEqual(skillsBob);
    });

    it('normalizes text reliably for robust case-insensitive and punctuation-free matching', () => {
      const norm1 = normalizeForGrounding('Apache Kafka');
      const norm2 = normalizeForGrounding('apache-kafka');
      expect(norm1).toBe('apachekafka');
      expect(norm2).toBe('apachekafka');
    });
  });
});
