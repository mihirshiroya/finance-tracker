// models/Budget.js
const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  month: { 
    type: Number, 
    required: true,
    min: 0,
    max: 11
  }, // 0 - 11 (January = 0, December = 11)
  year: { 
    type: Number, 
    required: true,
    min: 2020,
    max: 2050
  },
  totalBudget: { 
    type: Number, 
    required: true,
    min: 0
  },
  totalSpent: { 
    type: Number, 
    default: 0,
    min: 0
  },
  categories: [
    {
      name: { 
        type: String, 
        required: true,
        trim: true
      },
      limit: { 
        type: Number, 
        required: true,
        min: 0
      },
      spent: { 
        type: Number, 
        default: 0,
        min: 0
      },
      color: { 
        type: String, 
        default: 'gray-500'
      },
    }
  ],
}, { 
  timestamps: true 
});

// Create compound index for efficient queries
budgetSchema.index({ userId: 1, month: 1, year: 1 }, { unique: true });

// Virtual for remaining budget
budgetSchema.virtual('remainingBudget').get(function() {
  return this.totalBudget - this.totalSpent;
});

// Method to calculate total spent from categories
budgetSchema.methods.calculateTotalSpent = function() {
  const totalSpent = this.categories.reduce((sum, category) => sum + category.spent, 0);
  this.totalSpent = totalSpent;
  return totalSpent;
};

// Method to get budget alerts
budgetSchema.methods.getBudgetAlerts = function() {
  const alerts = [];
  
  this.categories.forEach(category => {
    const percentUsed = (category.spent / category.limit) * 100;
    
    if (percentUsed > 100) {
      alerts.push({
        type: 'overspent',
        category: category.name,
        message: `${category.name} budget overspent by $${(category.spent - category.limit).toFixed(2)}`,
        severity: 'high'
      });
    } else if (percentUsed >= 90) {
      alerts.push({
        type: 'warning',
        category: category.name,
        message: `${category.name} budget ${Math.floor(percentUsed)}% used`,
        severity: 'medium'
      });
    } else if (percentUsed >= 75) {
      alerts.push({
        type: 'caution',
        category: category.name,
        message: `${category.name} budget ${Math.floor(percentUsed)}% used`,
        severity: 'low'
      });
    }
  });
  
  return alerts;
};

// Pre-save middleware to calculate total spent
budgetSchema.pre('save', function(next) {
  this.calculateTotalSpent();
  next();
});

const Budget = mongoose.model('Budget', budgetSchema);

module.exports = Budget;

