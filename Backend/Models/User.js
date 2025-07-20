// models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const validator = require('validator');

// Bank Account Schema
const bankAccountSchema = new mongoose.Schema({
  accountName: {
    type: String,
    required: [true, 'Account name is required'],
    trim: true,
    maxlength: [100, 'Account name cannot exceed 100 characters']
  },
  accountNumber: {
    type: String,
    required: [true, 'Account number is required'],
    trim: true,
    validate: {
      validator: function(v) {
        return /^\d{4,20}$/.test(v); // 4-20 digits only
      },
      message: 'Account number must be 4-20 digits'
    }
  },
  bankName: {
    type: String,
    required: [true, 'Bank name is required'],
    trim: true,
    maxlength: [100, 'Bank name cannot exceed 100 characters']
  },
  routingNumber: {
    type: String,
    trim: true,
    validate: {
      validator: function(v) {
        return !v || /^\d{9}$/.test(v); // 9 digits or empty
      },
      message: 'Routing number must be exactly 9 digits'
    }
  },
  balance: {
    type: Number,
    default: 0,
    min: [0, 'Balance cannot be negative']
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Credit Card Schema
const creditCardSchema = new mongoose.Schema({
  cardNumber: {
    type: String,
    required: [true, 'Card number is required'],
    trim: true,
    validate: {
      validator: function(v) {
        return /^\d{13,19}$/.test(v.replace(/\s/g, '')); // 13-19 digits, spaces allowed
      },
      message: 'Card number must be 13-19 digits'
    }
  },
  cardholderName: {
    type: String,
    required: [true, 'Cardholder name is required'],
    trim: true,
    maxlength: [100, 'Cardholder name cannot exceed 100 characters']
  },
  bankName: {
    type: String,
    required: [true, 'Bank name is required'],
    trim: true,
    maxlength: [100, 'Bank name cannot exceed 100 characters']
  },
  expiryMonth: {
    type: String,
    required: [true, 'Expiry month is required'],
    validate: {
      validator: function(v) {
        return /^(0[1-9]|1[0-2])$/.test(v); // 01-12
      },
      message: 'Expiry month must be in MM format (01-12)'
    }
  },
  expiryYear: {
    type: String,
    required: [true, 'Expiry year is required'],
    validate: {
      validator: function(v) {
        const year = parseInt(v);
        const currentYear = new Date().getFullYear();
        return year >= currentYear && year <= currentYear + 20;
      },
      message: 'Expiry year must be current year or future (max 20 years)'
    }
  },
  cvv: {
    type: String,
    required: [true, 'CVV is required'],
    validate: {
      validator: function(v) {
        return /^\d{3,4}$/.test(v); // 3-4 digits
      },
      message: 'CVV must be 3-4 digits'
    }
  },
  balance: {
    type: Number,
    default: 0,
    min: [0, 'Balance cannot be negative']
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    minlength: [2, 'First name must be at least 2 characters long'],
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    minlength: [2, 'Last name must be at least 2 characters long'],
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email address']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters long'],
    select: false // Don't include password in queries by default
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  currency: {
    type: String,
    default: 'usd',
    enum: ['usd', 'eur', 'gbp', 'jpy', 'cad', 'aud', 'chf', 'cny', 'inr', 'sgd'],
    lowercase: true
  },
  // Bank Accounts Array
  bankAccounts: [bankAccountSchema],
  
  // Credit Cards Array
  creditCards: [creditCardSchema],
  
  emailVerificationToken: {
    type: String,
    select: false
  },
  emailVerificationExpires: {
    type: Date,
    select: false
  },
  passwordResetToken: {
    type: String,
    select: false
  },
  passwordResetExpires: {
    type: Date,
    select: false
  },
  loginAttempts: {
    type: Number,
    default: 0
  },
  lockUntil: {
    type: Date
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  lastLogin: {
    type: Date
  },
  profilePicture: {
    type: String,
    default: null
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      delete ret.password;
      delete ret.emailVerificationToken;
      delete ret.emailVerificationExpires;
      delete ret.passwordResetToken;
      delete ret.passwordResetExpires;
      delete ret.loginAttempts;
      delete ret.lockUntil;
      
      // Remove sensitive card data from response
      if (ret.creditCards) {
        ret.creditCards = ret.creditCards.map(card => ({
          ...card,
          cardNumber: '****' + card.cardNumber.slice(-4), // Mask card number
          cvv: '***' // Mask CVV
        }));
      }
      
      // Remove sensitive account data from response
      if (ret.bankAccounts) {
        ret.bankAccounts = ret.bankAccounts.map(account => ({
          ...account,
          accountNumber: '****' + account.accountNumber.slice(-4) // Mask account number
        }));
      }
      
      return ret;
    }
  }
});

// Indexes for better performance
userSchema.index({ email: 1 });
userSchema.index({ emailVerificationToken: 1 });
userSchema.index({ passwordResetToken: 1 });
userSchema.index({ 'bankAccounts._id': 1 });
userSchema.index({ 'creditCards._id': 1 });

// Virtual for account lock status
userSchema.virtual('isLocked').get(function() {
  return !!(this.lockUntil && this.lockUntil > Date.now());
});

// Virtual for total balance
userSchema.virtual('totalBalance').get(function() {
  const bankBalance = this.bankAccounts.reduce((sum, account) => sum + (account.balance || 0), 0);
  const cardBalance = this.creditCards.reduce((sum, card) => sum + (card.balance || 0), 0);
  return bankBalance + cardBalance;
});

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) return next();

  try {
    // Hash the password with cost of 12
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) return false;
  return await bcrypt.compare(candidatePassword, this.password);
};

// Method to increment login attempts
userSchema.methods.incLoginAttempts = function() {
  const maxAttempts = 5;
  const lockTime = 2 * 60 * 60 * 1000; // 2 hours

  // If we have a previous lock that has expired, restart at 1
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return this.updateOne({
      $unset: { lockUntil: 1 },
      $set: { loginAttempts: 1 }
    });
  }

  const updates = { $inc: { loginAttempts: 1 } };
  
  // Lock the account if we've reached max attempts and it's not locked already
  if (this.loginAttempts + 1 >= maxAttempts && !this.isLocked) {
    updates.$set = { lockUntil: Date.now() + lockTime };
  }

  return this.updateOne(updates);
};

// Method to reset login attempts
userSchema.methods.resetLoginAttempts = function() {
  return this.updateOne({
    $unset: { loginAttempts: 1, lockUntil: 1 }
  });
};

// Method to generate full name
userSchema.methods.getFullName = function() {
  return `${this.firstName} ${this.lastName}`;
};

// Method to add bank account
userSchema.methods.addBankAccount = function(accountData) {
  this.bankAccounts.push(accountData);
  return this.save();
};

// Method to remove bank account
userSchema.methods.removeBankAccount = function(accountId) {
  this.bankAccounts.id(accountId).remove();
  return this.save();
};

// Method to update bank account balance
userSchema.methods.updateBankAccountBalance = function(accountId, newBalance) {
  const account = this.bankAccounts.id(accountId);
  if (account) {
    account.balance = Math.max(0, newBalance); // Ensure balance is not negative
    return this.save();
  }
  throw new Error('Bank account not found');
};

// Method to add credit card
userSchema.methods.addCreditCard = function(cardData) {
  this.creditCards.push(cardData);
  return this.save();
};

// Method to remove credit card
userSchema.methods.removeCreditCard = function(cardId) {
  this.creditCards.id(cardId).remove();
  return this.save();
};

// Method to update credit card balance
userSchema.methods.updateCreditCardBalance = function(cardId, newBalance) {
  const card = this.creditCards.id(cardId);
  if (card) {
    card.balance = Math.max(0, newBalance); // Ensure balance is not negative
    return this.save();
  }
  throw new Error('Credit card not found');
};

// Static method to find by email
userSchema.statics.findByEmail = function(email) {
  return this.findOne({ email: email.toLowerCase() });
};

// Static method to find user for authentication (includes password)
userSchema.statics.findForAuth = function(email) {
  return this.findOne({ email: email.toLowerCase() }).select('+password +loginAttempts +lockUntil');
};

const User = mongoose.models.User || mongoose.model('User', userSchema);
module.exports = User;
