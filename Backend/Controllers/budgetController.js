const Budget = require('../Models/Budget');
const { getDefaultCategories, getRandomColor } = require('../utils/categories');

// Helper function to validate month and year
const validateMonthYear = (month, year) => {
  const monthNum = parseInt(month);
  const yearNum = parseInt(year);
  
  if (isNaN(monthNum) || monthNum < 0 || monthNum > 11) {
    throw new Error('Month must be a number between 0 and 11');
  }
  
  if (isNaN(yearNum) || yearNum < 2020 || yearNum > 2050) {
    throw new Error('Year must be between 2020 and 2050');
  }
  
  return { month: monthNum, year: yearNum };
};

// Get all budgets for a user
const getAllBudgets = async (req, res) => {
  try {
    const { page = 1, limit = 12, year } = req.query;
    const userId = req.user.id;
    
    const query = { userId };
    if (year) {
      query.year = parseInt(year);
    }
    
    const budgets = await Budget.find(query)
      .sort({ year: -1, month: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('userId', 'name email');
    
    const total = await Budget.countDocuments(query);
    
    res.json({
      success: true,
      data: budgets,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching budgets',
      error: error.message
    });
  }
};

// Get budget by month and year
const getBudgetByMonthYear = async (req, res) => {
  try {
    const { month, year } = validateMonthYear(req.params.month, req.params.year);
    const userId = req.user.id;
    
    const budget = await Budget.findOne({ userId, month, year })
      .populate('userId', 'name email');
    
    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found for this month and year'
      });
    }
    
    const alerts = budget.getBudgetAlerts();
    const totalBudget = budget.totalBudget;
    const totalSpent = budget.categories.reduce((sum, cat) => sum + cat.spent, 0);
    const remainingBudget = totalBudget - totalSpent;
    
    res.json({
      success: true,
      data: {
        ...budget.toObject(),
        alerts,
        totalSpent,
        remainingBudget,
      }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Create new budget
const createBudget = async (req, res) => {
  try {
    const { month, year } = req.body;
    const userId = req.user.id;
    
    // Validate month and year
    const { month: validMonth, year: validYear } = validateMonthYear(month, year);
    
    // Check if budget already exists for this month/year
    const existingBudget = await Budget.findOne({ 
      userId, 
      month: validMonth, 
      year: validYear
    });
    
    if (existingBudget) {
      return res.status(400).json({
        success: false,
        message: 'Budget already exists for this month and year'
      });
    }
    
    // Use provided categories or default ones
    let budgetCategories =  getDefaultCategories();
    
   
    const budget = new Budget({
      userId,
      month: validMonth,
      year: validYear,
      categories: budgetCategories,
      totalBudget: 0
    });
    
    await budget.save();
    
    res.status(201).json({
      success: true,
      message: 'Budget created successfully',
      data: budget
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error creating budget',
      error: error.message
    });
  }
};

// Update budget
const updateBudget = async (req, res) => {
  try {
    const { month, year } = validateMonthYear(req.params.month, req.params.year);
    const userId = req.user.id;
    const { totalBudget, categories } = req.body;
    
    const budget = await Budget.findOne({ userId, month, year });
    
    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }
    
    // Update total budget if provided
    if (totalBudget !== undefined) {
      budget.totalBudget = totalBudget;
    }
    
    // Update categories if provided
    if (categories) {
      // Validate category limits against total budget
      const totalCategoryLimits = categories.reduce((sum, cat) => sum + cat.limit, 0);
      if (totalCategoryLimits > budget.totalBudget) {
        return res.status(400).json({
          success: false,
          message: 'Total category limits exceed total budget'
        });
      }
      
      budget.categories = categories;
    }
    
    await budget.save();
    
    res.json({
      success: true,
      message: 'Budget updated successfully',
      data: budget
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error updating budget',
      error: error.message
    });
  }
};

// Delete budget
const deleteBudget = async (req, res) => {
  try {
    const { month, year } = validateMonthYear(req.params.month, req.params.year);
    const userId = req.user.id;
    
    const budget = await Budget.findOneAndDelete({ userId, month, year });
    
    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Budget deleted successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error deleting budget',
      error: error.message
    });
  }
};

// Add category to budget
const addCategory = async (req, res) => {
  try {
    const { month, year } = validateMonthYear(req.params.month, req.params.year);
    const userId = req.user.id;
    const { name, limit, color } = req.body;
    
    if (!name || !limit) {
      return res.status(400).json({
        success: false,
        message: 'Category name and limit are required'
      });
    }
    
    const budget = await Budget.findOne({ userId, month, year });
    
    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }
    
    // Check if category already exists
    const existingCategory = budget.categories.find(cat => 
      cat.name.toLowerCase() === name.toLowerCase()
    );
    
    if (existingCategory) {
      return res.status(400).json({
        success: false,
        message: 'Category already exists'
      });
    }
    
    // Check if adding this category will exceed total budget
    const currentTotalLimits = budget.categories.reduce((sum, cat) => sum + cat.limit, 0);
    if (currentTotalLimits + limit > budget.totalBudget) {
      return res.status(400).json({
        success: false,
        message: 'Adding this category will exceed total budget'
      });
    }
    
    const newCategory = {
      name: name.trim(),
      limit,
      spent: 0,
      color: color || getRandomColor()
    };
    
    budget.categories.push(newCategory);
    await budget.save();
    
    res.json({
      success: true,
      message: 'Category added successfully',
      data: budget
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error adding category',
      error: error.message
    });
  }
};

// Update category spending
const updateCategorySpending = async (req, res) => {
  try {
    const { month, year } = validateMonthYear(req.params.month, req.params.year);
    const userId = req.user.id;
    const { categoryName } = req.params;
    const { spent } = req.body;
    
    if (spent === undefined || spent < 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid spent amount is required'
      });
    }
    
    const budget = await Budget.findOne({ userId, month, year });
    
    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }
    
    const category = budget.categories.find(cat => 
      cat.name.toLowerCase() === categoryName.toLowerCase()
    );
    
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }
    
    category.spent = spent;
    await budget.save();
    
    res.json({
      success: true,
      message: 'Category spending updated successfully',
      data: budget
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error updating category spending',
      error: error.message
    });
  }
};

// Remove category from budget
const removeCategory = async (req, res) => {
  try {
    const { month, year } = validateMonthYear(req.params.month, req.params.year);
    const userId = req.user.id;
    const { categoryName } = req.params;
    
    const budget = await Budget.findOne({ userId, month, year });
    
    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }
    
    const categoryIndex = budget.categories.findIndex(cat => 
      cat.name.toLowerCase() === categoryName.toLowerCase()
    );
    
    if (categoryIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }
    
    budget.categories.splice(categoryIndex, 1);
    await budget.save();
    
    res.json({
      success: true,
      message: 'Category removed successfully',
      data: budget
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error removing category',
      error: error.message
    });
  }
};

// Get budget statistics
const getBudgetStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const { year } = req.query;
    
    const matchQuery = { userId };
    if (year) {
      matchQuery.year = parseInt(year);
    }
    
    const stats = await Budget.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: null,
          totalBudgets: { $sum: 1 },
          totalBudgetAmount: { $sum: '$totalBudget' },
          totalSpentAmount: { $sum: '$totalSpent' },
          avgBudgetAmount: { $avg: '$totalBudget' },
          avgSpentAmount: { $avg: '$totalSpent' }
        }
      }
    ]);
    
    const result = stats[0] || {
      totalBudgets: 0,
      totalBudgetAmount: 0,
      totalSpentAmount: 0,
      avgBudgetAmount: 0,
      avgSpentAmount: 0
    };
    
    result.totalRemaining = result.totalBudgetAmount - result.totalSpentAmount;
    result.spendingRate = result.totalBudgetAmount > 0 ? 
      (result.totalSpentAmount / result.totalBudgetAmount) * 100 : 0;
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching budget statistics',
      error: error.message
    });
  }
};

module.exports = {
  getAllBudgets,
  getBudgetByMonthYear,
  createBudget,
  updateBudget,
  deleteBudget,
  addCategory,
  updateCategorySpending,
  removeCategory,
  getBudgetStats
};