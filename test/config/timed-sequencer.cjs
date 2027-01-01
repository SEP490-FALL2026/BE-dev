const { createRequire } = require('node:module');
const { assignShards, sortByWeight, suiteKey } = require('./suite-shards.cjs');
const suiteSeconds = require('./suite-seconds.json');

// @jest/test-sequencer is nested inside Jest's dependency tree, not hoisted to root node_modules.
let req = createRequire(__filename);
for (const pkg of ['jest', '@jest/core', 'jest-config']) {
  req = createRequire(req.resolve(pkg));
}
const BaseSequencer = req('@jest/test-sequencer').default;

class TimedSequencer extends BaseSequencer {
  shard(tests, { shardIndex, shardCount }) {
    this.sharded = true;
    const byKey = new Map(tests.map((t) => [suiteKey(t.context.config.rootDir, t.path), t]));
    const keys = assignShards([...byKey.keys()], suiteSeconds, shardCount)[shardIndex - 1];
    return keys.map((key) => byKey.get(key));
  }

  sort(tests) {
    if (!this.sharded) return super.sort(tests);
    const byKey = new Map(tests.map((t) => [suiteKey(t.context.config.rootDir, t.path), t]));
    return sortByWeight([...byKey.keys()], suiteSeconds).map(([key]) => byKey.get(key));
  }
}

module.exports = TimedSequencer;
