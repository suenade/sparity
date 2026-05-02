export type EventRecord = {
  line: number;
  event: string;
  id: string | null;
  ts: string | null;
  data: Record<string, unknown> | null;
  raw: string;
};

export type ParseError = {
  line: number;
  message: string;
  raw: string;
};

export type ParseStats = {
  totalLines: number;
  blankLines: number;
  comments: number;
  parsed: number;
  skipped: number;
  invalid: number;
  matched: number;
};

export type ParseOptions = {
  event?: string;
};

export type ParseResult = {
  records: EventRecord[];
  errors: ParseError[];
  stats: ParseStats;
};

export type LineResult =
  | { ok: true; record: EventRecord }
  | { ok: false; error: ParseError };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringField(payload: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === 'string' && value.length > 0) return value;
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return null;
}

function eventName(payload: Record<string, unknown>): string | null {
  return stringField(payload, ['event', 'type', 'kind']);
}

export function parseLine(raw: string, line: number): LineResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: { line, message: 'empty line', raw } };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: { line, message: 'invalid json', raw } };
  }

  if (!isObject(payload)) {
    return { ok: false, error: { line, message: 'event must be a json object', raw } };
  }

  const event = eventName(payload);
  if (event === null) {
    return { ok: false, error: { line, message: 'missing event name', raw } };
  }

  const data = isObject(payload.data) ? payload.data : null;
  return {
    ok: true,
    record: {
      line,
      event,
      id: stringField(payload, ['id', 'request_id', 'requestId']),
      ts: stringField(payload, ['ts', 'timestamp', 'time']),
      data,
      raw,
    },
  };
}

export function parseStream(input: string, options: ParseOptions = {}): ParseResult {
  const records: EventRecord[] = [];
  const errors: ParseError[] = [];
  const stats: ParseStats = {
    totalLines: 0,
    blankLines: 0,
    comments: 0,
    parsed: 0,
    skipped: 0,
    invalid: 0,
    matched: 0,
  };

  const lines = input.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const line = index + 1;
    stats.totalLines += 1;
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      stats.blankLines += 1;
      continue;
    }
    if (trimmed.startsWith('#')) {
      stats.comments += 1;
      continue;
    }

    const result = parseLine(raw, line);
    if (!result.ok) {
      stats.invalid += 1;
      errors.push(result.error);
      continue;
    }

    stats.parsed += 1;
    if (options.event !== undefined && result.record.event !== options.event) {
      stats.skipped += 1;
      continue;
    }

    stats.matched += 1;
    records.push(result.record);
  }

  return { records, errors, stats };
}

export function formatSummary(result: ParseResult): string {
  const { stats } = result;
  return `lines=${stats.totalLines} matched=${stats.matched} parsed=${stats.parsed} skipped=${stats.skipped} invalid=${stats.invalid}`;
}
