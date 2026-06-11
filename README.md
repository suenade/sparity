# sparity

A small CLI for turning newline-delimited stream events into structured records. It reads JSON lines, keeps the `event` name plus id, timestamp, and data fields, and can filter to one event type.

```sh
node --experimental-strip-types src/cli.ts stream.log --event delta
```

Input lines look like `{"event":"delta","id":"req-1","data":{"bytes":42}}`. Output is tab-separated by default; add `--json` for the full record and error report. Run tests with `npm test`.
