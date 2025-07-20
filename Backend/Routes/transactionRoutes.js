const express = require("express");
const router = express.Router();
const auth = require("../Middleware/authMiddleware"); // Assuming you have auth middleware
const { body, validationResult } = require("express-validator");
const {
  createTransaction,
  getAllTransactions,
  getTransaction,
  updateTransaction,
  deleteTransaction,
  getTransactionAnalytics,
  getTransactionAll
} = require("../Controllers/transactionController");
const { protect } = require("../Middleware/authMiddleware");

// Validation middleware
const validateTransaction = [
  body("name")
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Name must be between 1 and 100 characters"),
  body("category")
    .isIn([
      "Food & Dining",
      "Transportation",
      "Shopping",
      "Entertainment",
      "Bills & Utilities",
      "Healthcare",
      "Travel",
      "Education",
      "Business",
      "Personal Care",
      "Gifts & Donations",
      "Investment",
      "Other",
    ])
    .withMessage("Invalid category"),
  body("account")
    .trim()
    .isLength({ min: 1 })
    .withMessage("Account is required"),
  body("amount")
    .isFloat({ min: 0.01 })
    .withMessage("Amount must be greater than 0"),
  body("type")
    .isIn(["income", "expense"])
    .withMessage("Type must be income or expense"),
  body("date").optional().isISO8601().withMessage("Invalid date format"),
  body("tags").optional().isArray().withMessage("Tags must be an array"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description must be less than 500 characters"),
];

// Validation middleware for partial updates (PUT requests)
const validatePartialTransaction = [
  body("name")
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Name must be between 1 and 100 characters"),
  body("category")
    .optional()
    .isIn([
      "Food & Dining",
      "Transportation",
      "Shopping",
      "Entertainment",
      "Bills & Utilities",
      "Healthcare",
      "Travel",
      "Education",
      "Business",
      "Personal Care",
      "Gifts & Donations",
      "Investment",
      "Other",
    ])
    .withMessage("Invalid category"),
  body("account")
    .optional()
    .trim()
    .isLength({ min: 1 })
    .withMessage("Account is required"),
  body("amount")
    .optional()
    .isFloat({ min: 0.01 })
    .withMessage("Amount must be greater than 0"),
  body("type")
    .optional()
    .isIn(["income", "expense"])
    .withMessage("Type must be income or expense"),
  body("date").optional().isISO8601().withMessage("Invalid date format"),
  body("tags").optional().isArray().withMessage("Tags must be an array"),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description must be less than 500 characters"),
];

// Additional validation for query parameters
const validateQueryParams = [
  // Validate pagination parameters
  body("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer"),
  body("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),

  // Validate filter parameters
  body("category")
    .optional()
    .isIn([
      "Food & Dining",
      "Transportation",
      "Shopping",
      "Entertainment",
      "Bills & Utilities",
      "Healthcare",
      "Travel",
      "Education",
      "Business",
      "Personal Care",
      "Gifts & Donations",
      "Investment",
      "Other",
    ])
    .withMessage("Invalid category filter"),
  body("type")
    .optional()
    .isIn(["income", "expense"])
    .withMessage("Type filter must be income or expense"),
  body("startDate")
    .optional()
    .isISO8601()
    .withMessage("Invalid start date format"),
  body("endDate").optional().isISO8601().withMessage("Invalid end date format"),

  // Validate sorting parameters
  body("sortBy")
    .optional()
    .isIn(["date", "amount", "name", "category"])
    .withMessage("Invalid sort field"),
  body("sortOrder")
    .optional()
    .isIn(["asc", "desc"])
    .withMessage("Sort order must be asc or desc"),
];

// Validation for analytics period
const validateAnalyticsPeriod = [
  body("period")
    .optional()
    .isIn(["7d", "30d", "90d", "1y"])
    .withMessage("Period must be one of: 7d, 30d, 90d, 1y"),
];

// Check validation results
const checkValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: errors.array(),
    });
  }
  next();
};

// Middleware to validate MongoDB ObjectId
const validateObjectId = (req, res, next) => {
  const { id } = req.params;
  if (!id.match(/^[0-9a-fA-F]{24}$/)) {
    return res.status(400).json({
      success: false,
      message: "Invalid transaction ID format",
    });
  }
  next();
};

// Routes
// Create a new transaction
router.post(
  "/",
  auth.protect,
  validateTransaction,
  checkValidation,
  createTransaction
);

// Get all transactions with filtering and pagination
router.get("/", auth.protect, getAllTransactions);

router.get("/all", auth.protect, getTransactionAll);


// Get transaction analytics (must be before /:id route to avoid conflicts)
router.get(
  "/analytics",
  auth.protect,
  validateAnalyticsPeriod,
  checkValidation,
  getTransactionAnalytics
);

// Get a single transaction by ID
router.get("/:id", validateObjectId, getTransaction);

// Update a transaction
router.put(
  "/:id",
  auth.protect,
  validateObjectId,
  validatePartialTransaction,
  checkValidation,
  updateTransaction
);

// Delete a transaction
router.delete("/:id", auth.protect, validateObjectId, deleteTransaction);

// Additional utility routes

// Get transactions by category
router.get(
  "/category/:category",
  (req, res, next) => {
    const { category } = req.params;
    const validCategories = [
      "Food & Dining",
      "Transportation",
      "Shopping",
      "Entertainment",
      "Bills & Utilities",
      "Healthcare",
      "Travel",
      "Education",
      "Business",
      "Personal Care",
      "Gifts & Donations",
      "Investment",
      "Other",
    ];

    if (!validCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category",
      });
    }

    // Add category to query
    req.query.category = category;
    next();
  },
  getAllTransactions
);

// Get transactions by type
router.get(
  "/type/:type",

  (req, res, next) => {
    const { type } = req.params;
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Type must be income or expense",
      });
    }

    // Add type to query
    req.query.type = type;
    next();
  },
  getAllTransactions
);

// Bulk delete transactions
router.delete("/bulk/:ids", async (req, res) => {
  try {
    const { ids } = req.params;
    const transactionIds = ids.split(",");

    // Validate all IDs
    const invalidIds = transactionIds.filter(
      (id) => !id.match(/^[0-9a-fA-F]{24}$/)
    );
    if (invalidIds.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID format",
        invalidIds,
      });
    }

    // Delete each transaction individually to maintain balance integrity
    const results = [];
    for (const id of transactionIds) {
      req.params.id = id;
      try {
        await deleteTransaction(req, res);
        results.push({ id, success: true });
      } catch (error) {
        results.push({ id, success: false, error: error.message });
      }
    }

    res.status(200).json({
      success: true,
      message: "Bulk delete completed",
      results,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error in bulk delete",
      error: error.message,
    });
  }
});

module.exports = router;
