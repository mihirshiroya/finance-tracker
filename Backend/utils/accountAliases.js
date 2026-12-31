const arrays = ['bankAccounts', 'creditCards'];
const accountFields = new Set(['_id', 'alias', 'lastFour', 'balance']);
const profileFields = new Set(['firstName', 'lastName', 'currency', ...arrays]);

function validAlias(value) {
  return typeof value === 'string' && value.trim().length > 0 &&
    value.length <= 100 && value.replace(/[^\p{N}]/gu, '').length <= 4;
}

function validAccount(account) {
  return account && Object.keys(account).every(key => accountFields.has(key)) &&
    validAlias(account.alias) &&
    (account.lastFour === undefined ||
      (typeof account.lastFour === 'string' && /^\d{4}$/.test(account.lastFour))) &&
    (account.balance === undefined || (Number.isFinite(account.balance) && account.balance >= 0)) &&
    (account._id === undefined || (typeof account._id === 'string' && /^[a-f\d]{24}$/i.test(account._id)));
}

// Reject obsolete form payloads before validation can echo submitted values.
function validateProfile(req, res, next) {
  const data = req.body;
  if (!data || Object.keys(data).some(key => !profileFields.has(key)) ||
      arrays.some(key => key in data && (!Array.isArray(data[key]) || !data[key].every(validAccount)))) {
    return res.status(400).json({
      success: false, message: 'Use only a nickname and optional last four digits for each account.'
    });
  }
  next();
}

// Shared between hydration of unmigrated records and the one-time database cleanup.
function accountAliases(user) {
  const changes = {};
  for (const key of arrays) {
    if (!Array.isArray(user[key])) continue;
    changes[key] = user[key].map(item => {
      const name = [item.alias, item.accountName, item.bankName].find(validAlias);
      const fallback = key === 'creditCards' ? 'Card' : 'Account';
      const result = { alias: name?.trim() || fallback };
      for (const field of ['_id', 'balance', 'createdAt']) {
        if (Object.hasOwn(item, field)) result[field] = item[field];
      }
      const digits = String(item.lastFour ?? item.cardNumber ?? item.accountNumber ?? '').replace(/\D/g, '');
      if (digits.length >= 4) result.lastFour = digits.slice(-4);
      return result;
    });
  }
  return changes;
}

module.exports = { accountAliases, validAlias, validateProfile };
