const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'logs');
const FILE = path.join(DIR, 'app.txt');

function ensureDir() {
  try { fs.mkdirSync(DIR, { recursive: true }); } catch (err) { /* ignore */ }
}

function append(line) {
  ensureDir();
  const text = line.endsWith('\n') ? line : `${line}\n`;
  fs.appendFile(FILE, text, (err) => {
    if (err) console.error(`[fileLog] ${err.message}`);
  });
}

function writeLog(message) {
  const line = String(message);
  console.log(line);
  append(line);
}

function writeError(message) {
  const line = String(message);
  console.error(line);
  append(line);
}

module.exports = { writeLog, writeError, FILE };
