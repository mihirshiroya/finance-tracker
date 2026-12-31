const { MongoClient } = require('mongodb');
const { isDeepStrictEqual } = require('node:util');
const { accountAliases } = require('../utils/accountAliases');

async function purgeAccountData(users, apply = false) {
  let affected = 0;
  const projection = { bankAccounts: 1, creditCards: 1 };
  for await (const { _id, ...original } of users.find({}, { projection })) {
    const aliases = accountAliases(original);
    if (Object.keys(original).length !== Object.keys(aliases).length) {
      throw new Error('Malformed account list');
    }
    if (isDeepStrictEqual(aliases, original)) continue;
    affected++;
    if (apply) {
      // Compare against the exact version read so concurrent writes cannot be lost.
      const result = await users.updateOne({ _id, ...original }, { $set: aliases });
      if (!result.matchedCount) throw new Error('Concurrent profile change');
    }
  }
  return affected;
}

async function main() {
  if (!process.env.MONGO_URI) throw new Error('Missing MONGO_URI');
  const client = new MongoClient(process.env.MONGO_URI);
  const apply = process.argv.includes('--apply');
  try {
    const users = client.db().collection('users');
    const count = await purgeAccountData(users, apply);
    console.log(apply ? 'Profiles cleaned' : 'Profiles requiring cleanup', count);
    if (apply && await purgeAccountData(users)) throw new Error('Cleanup incomplete');
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error('Cleanup failed. Check MONGO_URI, profile data shape and concurrent writes before retrying.');
    process.exitCode = 1;
  });
}

module.exports = { purgeAccountData };
