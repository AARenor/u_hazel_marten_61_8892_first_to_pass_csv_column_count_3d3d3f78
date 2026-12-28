// main.ts — entry for the make.fun bounty "First to pass: CSV column count".
//
// Reads the one <id>.in file of the input directory and writes <id>.out to the
// output directory: for every line of the input, the number of CSV fields the
// line holds by the brief's scanner, as a plain decimal integer followed by LF.
// Plain JavaScript in a .ts file (Node 22 runs it as it is), CommonJS, standard
// library only. Outside a container the input and output directories come from
// MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR, falling back to /input and /output.

const fs = require('node:fs');
const path = require('node:path');

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR || '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The field count of one line, by the brief's scanner taken to the letter:
// a double-quote toggles the in-quotes flag wherever it stands, EXCEPT a
// double-quote immediately followed by another double-quote while inside
// quotes, which consumes both as one literal quote and leaves the flag on.
// A comma ends a field only while the flag is off, so the count is one more
// than the number of commas outside quotes. An empty line has one field.
// One linear pass per line: no recursion and no per-character calls, so a
// line with tens of thousands of signs stays flat in time and stack.
function countFields(line) {
  const n = line.length;
  let inQuotes = false;
  let count = 1;
  let i = 0;
  while (i < n) {
    const c = line.charCodeAt(i);
    if (c === 34) { // U+0022 double-quote
      if (inQuotes && i + 1 < n && line.charCodeAt(i + 1) === 34) {
        i += 2; // doubled quote inside quotes: one literal quote, flag stays on
        continue;
      }
      inQuotes = !inQuotes;
    } else if (c === 44 && !inQuotes) { // U+002C comma outside quotes
      count += 1;
    }
    i += 1;
  }
  return count;
}

// The lines of the file: a line ends at an LF and nowhere else, every line
// ends with an LF (the last one too), and an empty line may stand anywhere,
// also last. The text is split at LF and the empty piece after the final LF
// is dropped; nothing is trimmed, so a trailing empty line keeps its line.
function linesOf(text) {
  const lines = text.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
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
  const lines = linesOf(text);

  let out = '';
  if (lines.length > 0) {
    const counts = new Array(lines.length);
    for (let i = 0; i < lines.length; i++) counts[i] = countFields(lines[i]);
    out = counts.join('\n') + '\n';
  }
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUTPUT_DIR, id + '.out'), out);
}

main();
