// SPDX-License-Identifier: MIT
// Fastest Phone Normalizer: one pass over the input bytes, no strings per
// line. Reads the single file in MAKEFUN_INPUT_DIR (fallback /input),
// writes one E.164 number or INVALID per input line to MAKEFUN_OUTPUT_DIR
// (fallback /output), following the seven steps and the 46-code table in
// the bounty rules exactly.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

function normalize() {
  const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const name = readdirSync(inDir)[0];
  const buf = readFileSync(inDir + "/" + name);
  const outName = name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out";

  // Calling-code table, packed per code: bits 6..11 of the value are the
  // allowed national-number lengths, bit 12 = trunk 0 dropped, bit 13 =
  // Italy (+39, national number may keep a leading 0), bit 14 = +1
  // (national number must begin 2-9). No code is a prefix of another, so
  // trying 1, then 2, then 3 digits finds the only possible match.
  const TRUNK = 1 << 12, ITALY = 1 << 13, NANP = 1 << 14;
  const lens = (...ls) => ls.reduce((m, l) => m | (1 << l), 0);
  const table = [
    [1, NANP | lens(10)],
    [20, TRUNK | lens(8, 9, 10)], [27, TRUNK | lens(9)],
    [30, lens(10)], [31, TRUNK | lens(9)], [32, TRUNK | lens(8, 9)],
    [33, TRUNK | lens(9)], [34, lens(9)], [39, ITALY | lens(6, 7, 8, 9, 10, 11)],
    [40, TRUNK | lens(9)], [41, TRUNK | lens(9)], [44, TRUNK | lens(9, 10)],
    [45, lens(8)], [46, TRUNK | lens(7, 8, 9)], [47, lens(8)],
    [48, lens(9)], [49, TRUNK | lens(6, 7, 8, 9, 10, 11)],
    [51, TRUNK | lens(8, 9)], [52, lens(10)], [55, TRUNK | lens(10, 11)],
    [56, lens(9)],
    [60, TRUNK | lens(8, 9, 10)], [61, TRUNK | lens(9)],
    [64, TRUNK | lens(8, 9, 10)], [65, lens(8)], [66, TRUNK | lens(8, 9)],
    [81, TRUNK | lens(9, 10)], [82, TRUNK | lens(8, 9, 10)],
    [84, TRUNK | lens(9, 10)], [86, TRUNK | lens(10, 11)],
    [90, TRUNK | lens(10)], [91, TRUNK | lens(10)], [92, TRUNK | lens(9, 10)],
    [94, TRUNK | lens(9)],
    [212, TRUNK | lens(9)], [234, TRUNK | lens(8, 10)], [254, TRUNK | lens(9)],
    [351, lens(9)], [353, TRUNK | lens(7, 8, 9)], [380, TRUNK | lens(9)],
    [420, lens(9)], [852, lens(8)], [886, TRUNK | lens(8, 9)],
    [966, TRUNK | lens(9)], [971, TRUNK | lens(8, 9)], [972, TRUNK | lens(8, 9)],
  ];
  // One lookup by the first three digits (missing digits read as 0):
  // every completion of a shorter code points at that code, with its
  // length in bits 15-16. No code is a prefix of another, so no slot
  // is claimed twice.
  const byFirst3 = new Int32Array(1000);
  for (const [code, packed] of table) {
    const codeLen = code < 10 ? 1 : code < 100 ? 2 : 3;
    const base = code * (codeLen === 1 ? 100 : codeLen === 2 ? 10 : 1);
    const span = codeLen === 1 ? 100 : codeLen === 2 ? 10 : 1;
    for (let k = 0; k < span; k++) byFirst3[base + k] = packed | (codeLen << 15);
  }

  const len = buf.length;
  // Output is usually smaller than the input; start with room to spare and
  // grow if a run of short lines (an empty line becomes "INVALID\n") needs
  // more. The check is once per line, before writing that line's answer.
  let out = Buffer.allocUnsafe(len + 65536);
  const digits = new Uint8Array(64);
  let o = 0;
  let i = 0;

  while (i < len) {
    if (o + 16 > out.length) {
      const bigger = Buffer.allocUnsafe(out.length * 2);
      out.copy(bigger, 0, 0, o);
      out = bigger;
    }
    // Scan one line: collect digits, note a leading +, drop a good
    // extension tail, flag anything else. A bad line skips straight to
    // its LF with indexOf.
    let nd = 0;
    let plus = false;
    let bad = false;
    let lineDone = false;                               // i already past the LF
    for (;;) {
      if (i >= len) break;
      const c = buf[i];
      if (c === 10) { i++; break; }                    // LF: line done
      if (c >= 48 && c <= 57) { digits[nd++] = c - 48; i++; continue; }
      if (c === 43) {                                   // +
        if (plus || nd > 0) { bad = true; break; }
        plus = true; i++; continue;
      }
      if (c === 32 || c === 9 || c === 45 || c === 46 ||
          c === 47 || c === 40 || c === 41) { i++; continue; }  // noise
      if (c === 13 && (i + 1 >= len || buf[i + 1] === 10)) {
        i += i + 1 < len ? 2 : 1; break;                // CR LF (or CR at EOF)
      }
      if (c === 35 || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
        // Step 1: first letter or # starts the tail; it must be exactly a
        // marker (x, ext, ext., extension, #), blanks, 1-6 digits, blanks.
        let e = buf.indexOf(10, i);
        if (e === -1) e = len;
        let end = e;
        if (end > i && buf[end - 1] === 13) end--;      // CR of CR LF
        let p = i;
          if (c === 35) {
          p++;
        } else if ((c | 32) === 120) {                  // x
          p++;
        } else if ((c | 32) === 101 && p + 2 < end &&
                   (buf[p + 1] | 32) === 120 && (buf[p + 2] | 32) === 116) {
          // ext, ext. or extension
          if (p + 8 < end &&
              (buf[p + 3] | 32) === 101 && (buf[p + 4] | 32) === 110 &&
              (buf[p + 5] | 32) === 115 && (buf[p + 6] | 32) === 105 &&
              (buf[p + 7] | 32) === 111 && (buf[p + 8] | 32) === 110) {
            p += 9;                                     // extension
          } else {
            p += 3;                                     // ext
            if (p < end && buf[p] === 46) p++;          // ext.
          }
        } else {
          bad = true;
        }
        if (!bad) {
          while (p < end && (buf[p] === 32 || buf[p] === 9)) p++;
          let extDigits = 0;
          while (p < end && buf[p] >= 48 && buf[p] <= 57) { p++; extDigits++; }
          while (p < end && (buf[p] === 32 || buf[p] === 9)) p++;
          if (extDigits < 1 || extDigits > 6 || p !== end) bad = true;
        }
        i = e < len ? e + 1 : len;
        lineDone = true;
        break;
      }
      bad = true;                                       // any other character
      break;
    }
    if (bad && !lineDone) {
      // Skip to just past this line's LF (the scan stopped early).
      const e = buf.indexOf(10, i);
      i = e === -1 ? len : e + 1;
    }

    // Steps 3-7 on the collected digits.
    let start = -1;                                     // index of calling code
    if (!bad && nd > 0) {
      if (plus) {
        start = 0;
      } else if (digits[0] === 0) {
        if (nd >= 2 && digits[1] === 0) start = 2;      // 00
        else if (nd >= 3 && digits[1] === 1 && digits[2] === 1) start = 3; // 011
      } else if (nd === 10 && digits[0] >= 2) {
        // Ten digits, first 2-9, no prefix: North American national number.
        out[o++] = 43; out[o++] = 49;                   // +1
        for (let k = 0; k < 10; k++) out[o++] = digits[k] + 48;
        out[o++] = 10;
        continue;
      } else {
        start = 0;
      }
    }

    let ok = false;
    let natStart = 0;
    let codeEnd = 0;
    if (start >= 0 && start < nd) {
      const rem = nd - start;
      const key = digits[start] * 100 +
        (rem > 1 ? digits[start + 1] * 10 : 0) +
        (rem > 2 ? digits[start + 2] : 0);
      const packed = byFirst3[key];
      if (packed) {
        const codeLen = packed >> 15;
        codeEnd = start + codeLen;
        natStart = codeEnd;
        if ((packed & TRUNK) && natStart < nd && digits[natStart] === 0) natStart++;
        const natLen = nd - natStart;
        if (natLen >= 6 && natLen <= 11 && (packed >> natLen) & 1) {
          const first = digits[natStart];
          ok = (packed & ITALY) !== 0 ||
               ((packed & NANP) !== 0 ? first >= 2 : first !== 0);
        }
      }
    }

    if (ok) {
      out[o++] = 43;                                    // +
      for (let k = start; k < codeEnd; k++) out[o++] = digits[k] + 48;
      for (let k = natStart; k < nd; k++) out[o++] = digits[k] + 48;
      out[o++] = 10;
    } else {
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;  // INVALID\n
    }
  }

  writeFileSync(outDir + "/" + outName, out.subarray(0, o));
}

normalize();
