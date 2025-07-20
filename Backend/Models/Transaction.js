const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  category: {
    type: String,
    required: true,
    enum: [
      'Food & Dining', 'Transportation', 'Shopping', 'Entertainment',
      'Bills & Utilities', 'Healthcare', 'Travel', 'Education',
      'Business', 'Personal Care', 'Gifts & Donations', 'Investment',
      'Other'
    ]
  },
  account: {
    type: String,
    required: true,
    trim: true
  },
  accountId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  accountType: {
    type: String,
    required: true,
    enum: ['bankAccount', 'creditCard']
  },
  amount: {
    type: Number,
    required: true,
    min: 0.01
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  type: {
    type: String,
    required: true,
    enum: ['income', 'expense']
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: 30
  }],

}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better performance
transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, category: 1 });
transactionSchema.index({ userId: 1, type: 1 });
transactionSchema.index({ userId: 1, account: 1 });

// Virtual for formatted amount
transactionSchema.virtual('formattedAmount').get(function() {
  return `$${this.amount.toFixed(2)}`;
});

module.exports = mongoose.model('Transaction', transactionSchema);
