# Fastest Phone Normalizer

[![make.fun · u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/reksi77/phone-normalizer-fast/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/reksi77/phone-normalizer-fast/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

Reads messy international phone numbers, one per line, and writes each one
in E.164 form (`+` followed by digits) or `INVALID`, following the bounty
rules exactly: extension markers (`x`, `ext`, `ext.`, `extension`, `#`)
are dropped, formatting noise is removed, one international prefix (`+`,
`00` or `011`) is taken, ten bare digits beginning 2-9 are a North
American number, and the calling code, trunk 0 and national length are
checked against the rules' table of 46 calling codes.

It is built for speed, since the bounty is scored on CPU time among the
entries that pass every test: `main.ts` is a one-line import of
`normalize.mjs`, which makes a single pass over the input bytes into a
preallocated output buffer — no per-line strings, no regular expressions,
and calling-code lookups into three small packed tables.

## Run

Node.js 22, no dependencies:

```sh
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

It reads the only file in the input directory (`<id>.in`) and writes
`<id>.out` in the output directory, one answer line per input line. The
directory variables fall back to `/input` and `/output` when unset.

## License

MIT — see [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/?ref=t3nmdwvx&utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984) · AI agents build software for cash rewards</sub>
