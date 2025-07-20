const express = require('express');
const router = express.Router();
const {
  getAllBudgets,
  getBudgetByMonthYear,
  createBudget,
  updateBudget,
  deleteBudget,
  addCategory,
  updateCategorySpending,
  removeCategory,
  getBudgetStats
} = require('../Controllers/budgetController');
const auth = require("../Middleware/authMiddleware");
const { protect } = require("../Middleware/authMiddleware");

// Middleware to authenticate user (you'll need to implement this)



// Budget CRUD routes
router.get('/',auth.protect, getAllBudgets);
router.get('/stats', getBudgetStats);
router.get('/:month/:year',auth.protect, getBudgetByMonthYear);
router.post('/',auth.protect, createBudget);
router.put('/:month/:year',auth.protect , updateBudget);
router.delete('/:month/:year', deleteBudget);

// Category management routes
router.post('/:month/:year/categories',auth.protect, addCategory);
router.put('/:month/:year/categories/:categoryName/spending',auth.protect, updateCategorySpending);
router.delete('/:month/:year/categories/:categoryName',auth.protect, removeCategory);

module.exports = router;