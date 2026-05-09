import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { formatSummary, parseStream } from './parser.ts';

export type CliIo = {
  out: (line: string) => void;
  err: (line: string) => void;
};

const USAGE = `Usage: sparity <stream.log> [options]

Parse newline-delimited stream events.

Options:
  --event <name>   keep only matching event names
  --limit <n>      print at most n records
  --json           emit records, errors, and stats as JSON
  --strict         exit 1 when any line fails to parse
  -h, --help       show this help
`;

function numberFlag(value: string | undefined): number | undefined | null {
  if (value === undefined) return undefined;
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed > 0 ? parsed : null;
}

export async function runCli(argv: string[], io: CliIo = { out: console.log, err: console.error }): Promise<number> {
  let values: {
    event?: string;
    json?: boolean;
    strict?: boolean;
    limit?: string;
    help?: boolean;
  };
  let positionals: string[];

  try {
    const parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        event: { type: 'string' },
        json: { type: 'boolean', default: false },
        strict: { type: 'boolean', default: false },
        limit: { type: 'string' },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
    values = parsed.values;
    positionals = parsed.positionals;
  } catch (error) {
    io.err(error instanceof Error ? error.message : String(error));
    io.err(USAGE);
    return 2;
  }

  if (values.help) {
    io.out(USAGE);
    return 0;
  }
  if (positionals.length === 0) {
    io.err(USAGE);
    return 2;
  }

  const limit = numberFlag(values.limit);
  if (limit === null) {
    io.err('--limit must be a positive integer');
    return 2;
  }

  const file = positionals[0];
  let input: string;
  try {
    input = await readFile(file, 'utf8');
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    io.err(`cannot read ${file}: ${reason}`);
    return 2;
  }

  const result = parseStream(input, { event: values.event });
  const records = limit === undefined ? result.records : result.records.slice(0, limit);

  if (values.json) {
    io.out(JSON.stringify({ records, errors: result.errors, stats: result.stats }, null, 2));
  } else {
    for (const record of records) {
      io.out(`${record.line}\t${record.event}\t${record.id ?? '-'}\t${record.ts ?? '-'}`);
    }
    for (const error of result.errors) {
      io.err(`line ${error.line}: ${error.message}`);
    }
    io.err(formatSummary(result));
  }

  if (values.strict && result.errors.length > 0) return 1;
  return 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  }).catch((error) => {
    console.error(error);
    process.exitCode = 2;
  });
}
