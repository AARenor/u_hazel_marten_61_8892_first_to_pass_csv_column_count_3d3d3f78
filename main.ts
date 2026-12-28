// main.ts — entry for the make.fun bounty "First to pass: CSV column count".
//
// Reads the one <id>.in file of the input directory and writes <id>.out to the
// output directory: for every line of the input, the number of CSV fields the
// line holds by the brief's scanner, as a plain decimal integer followed by LF.
// Plain JavaScript in a .ts file (Node 22 runs it as it is), CommonJS, standard
// library only. Outside a container the input and output directories come from
// MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR, falling back to /input and /output.
//
// The whole file is scanned in one pass: a line ends at an LF and nowhere else,
// the in-quotes flag starts off again at every line, and each line's count is
// emitted when its LF arrives. No array of lines is built, nothing is trimmed,
// and a trailing empty line keeps its line.

const fs = require('node:fs');
const path = require('node:path');

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR || '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The field counts of the whole file, one per line, by the brief's scanner
// taken to the letter: a double-quote toggles the in-quotes flag wherever it
// stands, EXCEPT a double-quote immediately followed by another double-quote
// while inside quotes, which consumes both as one literal quote and leaves the
// flag on. A comma ends a field only while the flag is off, so a line's count
// is one more than its commas outside quotes. An empty line has one field.
// One linear pass over the text: no recursion and no per-character calls, so
// a line with tens of thousands of signs stays flat in time and stack.
function countAll(text) {
  const counts = [];
  const n = text.length;
  let inQuotes = false;
  let count = 1;
  let i = 0;
  while (i < n) {
    const c = text.charCodeAt(i);
    if (c === 10) { // LF: this line ends, the next starts with the flag off
      counts.push(count);
      count = 1;
      inQuotes = false;
      i += 1;
      continue;
    }
    if (c === 34) { // U+0022 double-quote
      if (inQuotes && i + 1 < n && text.charCodeAt(i + 1) === 34) {
        i += 2; // doubled quote inside quotes: one literal quote, flag stays on
        continue;
      }
      inQuotes = !inQuotes;
    } else if (c === 44 && !inQuotes) { // U+002C comma outside quotes
      count += 1;
    }
    i += 1;
  }
  // Every line ends with an LF, so each was pushed above; if a file ever lacks
  // its final LF, its last line is still counted here rather than dropped.
  if (n > 0 && text.charCodeAt(n - 1) !== 10) counts.push(count);
  return counts;
}

function main() {
  const names = [];
  for (const name of fs.readdirSync(INPUT_DIR)) {
    let isFile = false;
    try {
      // statSync, not lstatSync: an input file may reach the directory as a
      // link, and its answer must still be written.
      isFile = fs.statSync(path.join(INPUT_DIR, name)).isFile();
    } catch {
      isFile = false;
    }
    if (isFile) names.push(name);
  }
  // The input directory holds exactly one file, <id>.in; the answer file is
  // <id>.out with the same <id>.
  let inputName = null;
  for (const name of names) {
    if (name.endsWith('.in')) {
      inputName = name;
      break;
    }
  }
  if (inputName === null) {
    if (names.length !== 1) {
      throw new Error('expected one .in file in ' + INPUT_DIR + ', found ' + names.length + ' files');
    }
    inputName = names[0];
  }
  const id = inputName.endsWith('.in') ? inputName.slice(0, -'.in'.length) : inputName;

  const text = fs.readFileSync(path.join(INPUT_DIR, inputName), 'utf8');
  const counts = countAll(text);
  const out = counts.length > 0 ? counts.join('\n') + '\n' : '';
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUTPUT_DIR, id + '.out'), out);
}

main();
