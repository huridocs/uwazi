import {
  csvIntegrityHelpText,
  findCsvIntegrityProblems,
  parseCsvIntegrityArgs,
  printCsvIntegrityResult,
} from './checkCsvIntegrity.js';

const main = async () => {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(`${csvIntegrityHelpText}\n`);
    return;
  }

  const result = await findCsvIntegrityProblems(parseCsvIntegrityArgs(argv));
  printCsvIntegrityResult(result);
  process.exit(result.exitCode);
};

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
