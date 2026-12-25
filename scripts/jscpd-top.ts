import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

interface JscpdFile {
  name: string;
  start: number;
  end: number;
}

interface JscpdDuplicate {
  firstFile: JscpdFile;
  secondFile: JscpdFile;
  lines: number;
  tokens: number;
  kind?: string;
  similarity?: number;
}

interface JscpdReport {
  duplicates?: JscpdDuplicate[];
  statistics?: {
    total?: {
      duplicatedLines?: number;
      percentage?: number;
    };
  };
}

const REPORT_PATH = resolve('report/jscpd-report.json');
const TOP_LIMIT = 10;
const SHOW_ALL = process.argv.includes('--all');

function runScan(): number | null {
  mkdirSync(dirname(REPORT_PATH), { recursive: true });
  rmSync(REPORT_PATH, { force: true });

  const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

  const result = spawnSync(command, ['exec', 'jscpd', '.', '--reporters', 'json', '--output', 'report'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.error) {
    console.error('Failed to execute jscpd:', result.error.message);
    return null;
  }

  if (!existsSync(REPORT_PATH)) {
    console.error(`Report was not generated: ${REPORT_PATH}`);
    return null;
  }

  return result.status ?? 1;
}

function readReport(): JscpdReport | null {
  try {
    return JSON.parse(readFileSync(REPORT_PATH, 'utf8')) as JscpdReport;
  } catch (error) {
    console.error('Unable to read jscpd report:', error);
    return null;
  }
}

function sortDuplicates(duplicates: JscpdDuplicate[]): JscpdDuplicate[] {
  return [...duplicates].sort((a, b) => b.lines - a.lines || b.tokens - a.tokens);
}

function printSummary(report: JscpdReport): void {
  const { duplicates = [], statistics } = report;

  console.log('\nDuplication Summaries');
  console.log(`Total clones: ${duplicates.length}`);
  console.log(`Duplicated lines: ${statistics?.total?.duplicatedLines ?? 'N/A'}`);
  console.log(`Duplication: ${statistics?.total?.percentage?.toFixed(2) ?? 'N/A'}%`);
}

function printDuplicate(clone: JscpdDuplicate, index: number): void {
  const { firstFile, secondFile, lines, tokens, kind, similarity } = clone;

  console.log(`\n#${index + 1} [${lines} lines, ${tokens} tokens]`);

  if (kind) console.log(`Kind: ${kind}`);
  if (similarity !== undefined) {
    console.log(`Similarity: ${(similarity * 100).toFixed(2)}%`);
  }

  console.log(`File 1: ${firstFile.name}:${firstFile.start}-${firstFile.end}`);
  console.log(`File 2: ${secondFile.name}:${secondFile.start}-${secondFile.end}`);
}

function printDuplicates(duplicates: JscpdDuplicate[]): void {
  duplicates.forEach((duplicate, index) => {
    printDuplicate(duplicate, index);
  });
}

function printUsage(): void {
  console.log('Options:');
  console.log('  --all    Display all detected duplicates');
  console.log(`  Default  Display top ${TOP_LIMIT} duplicates`);
  console.log(`  Report   ${REPORT_PATH}`);
}

function main(): void {
  console.log('Starting jscpd full scan...\n');

  const scanStatus = runScan();

  if (scanStatus === null) {
    process.exitCode = 1;
    return;
  }

  const report = readReport();

  if (!report) {
    process.exitCode = 1;
    return;
  }

  const duplicates = sortDuplicates(report.duplicates ?? []);

  printSummary(report);

  if (duplicates.length === 0) {
    console.log('\nNo duplicated code found.');
  } else {
    const results = SHOW_ALL ? duplicates : duplicates.slice(0, TOP_LIMIT);

    console.log(`\n${SHOW_ALL ? 'All' : 'Top 10'} Code Duplications`);
    printDuplicates(results);
  }

  printUsage();

  // Preserve jscpd's exit status, including threshold failures.
  // uncomment this if want to integrate to pre-commit hooks, and remove hardcoded exitCode 0
  process.exitCode = scanStatus;
  // process.exitCode = 0;
}

main();
