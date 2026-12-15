const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'logs');
const FILE = path.join(DIR, 'app.txt');
const UNAVAILABLE = 'Журнал не записан: файл logs/app.txt недоступен.';
const IS_DIRECTORY = 'Журнал не записан: по пути файла журнала находится папка.';

function note(reason) {
  console.error(reason);
}

function targetIsDirectory() {
  try {
    return fs.statSync(FILE).isDirectory();
  } catch (err) {
    return false;
  }
}

function append(line) {
  if (targetIsDirectory()) {
    note(IS_DIRECTORY);
    return;
  }
  try {
    fs.mkdirSync(DIR, { recursive: true });
  } catch (err) {
    note(UNAVAILABLE);
    return;
  }
  const text = line.endsWith('\n') ? line : `${line}\n`;
  fs.appendFile(FILE, text, (err) => {
    if (!err) return;
    if (err.code === 'EISDIR') note(IS_DIRECTORY);
    else note(UNAVAILABLE);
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
