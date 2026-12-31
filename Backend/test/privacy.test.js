const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');
const { accountAliases, validateProfile } = require('../utils/accountAliases');
const { purgeAccountData } = require('../scripts/purgeAccountData');

const oldCard = {
  _id: new mongoose.Types.ObjectId(), balance: 204, cardNumber: '0000 0000 0000 0012',
  cvv: '098', bankName: 'Travel', cardholderName: 'Example', expiryMonth: '03', expiryYear: '2030'
};
const oldAccount = {
  _id: new mongoose.Types.ObjectId(), accountName: 'Savings', balance: 27,
  accountNumber: '000098765', routingNumber: '000000000'
};

test('normalization retains only aliases, suffixes and accounting metadata', () => {
  const cleaned = accountAliases({ creditCards: [oldCard], bankAccounts: [oldAccount] });
  assert.deepEqual(cleaned, {
    creditCards: [{ _id: oldCard._id, balance: 204, alias: 'Travel', lastFour: '0012' }],
    bankAccounts: [{ _id: oldAccount._id, balance: 27, alias: 'Savings', lastFour: '8765' }]
  });
  assert.deepEqual(accountAliases(cleaned), cleaned);
});

test('rejects old form fields and number-shaped aliases without echoing them', () => {
  for (const body of [
    { creditCardData: oldCard }, { cvv: '098' }, { creditCards: [{ alias: 'Travel', cvv: '098' }] },
    { creditCards: [{ alias: oldCard.cardNumber }] }, { bankAccounts: [{ alias: 'Bank', lastFour: '012345' }] },
    { bankAccounts: [{ alias: 'Bank', routingNumber: '000000000' }] }
  ]) {
    let status;
    validateProfile({ body }, {
      status(code) { status = code; return this; },
      json(data) { assert.doesNotMatch(JSON.stringify(data), /\d{3}/); }
    }, () => assert.fail('accepted private data'));
    assert.equal(status, 400);
  }
});

test('profile API and cleanup against isolated MongoDB', {
  skip: !process.env.TEST_MONGO_URI && 'Set TEST_MONGO_URI to run MongoDB integration'
}, async t => {
  const dbName = 'privacy_test_' + randomUUID().replaceAll('-', '');
  await mongoose.connect(process.env.TEST_MONGO_URI, { dbName });
  t.after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const users = mongoose.connection.db.collection('users');
  const profile = { firstName: 'Test', lastName: 'Example', email: 'demo@example.com', password: randomUUID() };
  const { insertedId } = await users.insertOne({ ...profile, creditCards: [oldCard], bankAccounts: [oldAccount] });
  const other = await users.insertOne({ ...profile, email: 'other@example.com' });
  process.env.JWT_SECRET = randomUUID();
  const app = express();
  app.use(express.json(), require('../Routes/authRoutes'));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => server.close());
  async function request(id, payload) {
    const route = payload ? 'update-profile' : 'me';
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/' + route, {
      method: payload ? 'PUT' : 'GET',
      headers: { authorization: 'Bearer ' + jwt.sign({ id }, process.env.JWT_SECRET), 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const text = await response.text();
    assert.doesNotMatch(text, /cvv|cardNumber|accountNumber|routingNumber|cardholderName|expiryMonth/);
    return { status: response.status, user: JSON.parse(text).user };
  }
  const registration = await fetch('http://127.0.0.1:' + server.address().port + '/register', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...profile, email: 'new@example.com', creditCards: [oldCard] })
  });
  assert.equal(registration.status, 400);
  assert.match(await registration.text(), /Unexpected registration fields/);
  assert.equal((await request(insertedId)).user.creditCards[0].lastFour, '0012');
  assert.equal((await request(insertedId, { creditCards: [oldCard] })).status, 400);
  assert.equal(await purgeAccountData(users), 1);
  assert.equal(await purgeAccountData(users, true), 1);
  assert.equal(await purgeAccountData(users, true), 0);
  const stored = await users.findOne({ _id: insertedId });
  assert.deepEqual(stored.creditCards, accountAliases({ creditCards: [oldCard] }).creditCards);
  const newCard = { alias: 'Everyday', balance: 11 };
  const { user } = await request(other.insertedId, { creditCards: [newCard] });
  assert.equal(user.creditCards[0].alias, 'Everyday');
  assert.equal((await request(insertedId, { creditCards: [{ ...newCard, _id: user.creditCards[0]._id }] })).status, 400);
  const edited = await request(insertedId, { creditCards: [{ ...newCard, _id: oldCard._id }] });
  assert.equal(edited.user.creditCards[0]._id, oldCard._id.toString());
});
