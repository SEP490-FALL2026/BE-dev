const path = require('node:path');

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function suiteKey(rootDir, file, pathApi = path) {
  return pathApi.relative(rootDir, file).split(pathApi.sep).join('/');
}

function isValidSeconds(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function medianWeight(files, seconds) {
  const measured = files
    .map((file) => seconds[file])
    .filter(isValidSeconds)
    .sort((a, b) => a - b);
  if (measured.length === 0) return 1;
  const mid = Math.floor(measured.length / 2);
  return measured.length % 2 === 1 ? measured[mid] : (measured[mid - 1] + measured[mid]) / 2;
}

function sortByWeight(files, seconds) {
  const fallback = medianWeight(files, seconds);
  const weightOf = (file) => (isValidSeconds(seconds[file]) ? seconds[file] : fallback);
  return [...files].sort((a, b) => weightOf(b) - weightOf(a) || byCodeUnit(a, b)).map((file) => [file, weightOf(file)]);
}

function assignShards(files, seconds, shardCount) {
  if (!Number.isInteger(shardCount) || shardCount < 1) {
    throw new RangeError(`shardCount must be a positive integer, got ${shardCount}`);
  }
  const shards = Array.from({ length: shardCount }, () => []);
  const totals = new Array(shardCount).fill(0);
  for (const [file, weight] of sortByWeight(files, seconds)) {
    let target = 0;
    for (let i = 1; i < shardCount; i += 1) {
      if (totals[i] < totals[target]) target = i;
    }
    shards[target].push(file);
    totals[target] += weight;
  }
  return shards;
}

module.exports = { assignShards, sortByWeight, suiteKey };
