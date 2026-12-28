import { describe, expect, it } from 'vitest';
import { convertToTestResults, parseSlitherReport } from '../../../scripts/utils/slither-results.js';
import { serializeTestResultsCsv } from '../../support/report/serialize-test-results.js';

const detector = (check: string, impact: string) => ({
  check,
  impact,
  confidence: 'Medium',
  description: `${check}, with a "quote"\n`,
  elements: [],
});

const report = (results: object) => JSON.stringify({ success: true, error: null, results });

describe('slither results', () => {
  it('reads findings from results.detectors', () => {
    const parsed = parseSlitherReport(report({ detectors: [detector('arbitrary-send-eth', 'High')] }));
    expect(parsed.detectors).toHaveLength(1);
  });

  it('accepts the empty results object Slither writes when nothing is found', () => {
    expect(parseSlitherReport(report({})).detectors).toEqual([]);
  });

  it('fails every High impact finding and keeps ids unique', () => {
    const detectors = [detector('same', 'High'), detector('same', 'Low')];
    const results = convertToTestResults(parseSlitherReport(report({ detectors })));
    const findings = results.filter((r) => r.testId.startsWith('slither-finding-'));
    expect(findings.map((r) => [r.testId, r.status])).toEqual([
      ['slither-finding-1-same', 'failed'],
      ['slither-finding-2-same', 'passed'],
    ]);
  });

  it('quotes CSV fields that hold commas, quotes or line breaks', () => {
    const csv = serializeTestResultsCsv([{ testId: 'id', status: 'failed', error: 'a, "b"\nc' }]);
    expect(csv).toContain('id,failed,,"a, ""b""\nc",');
  });
});
