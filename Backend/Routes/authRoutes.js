// routes/authRoutes.js
const express = require('express');
const { body } = require('express-validator');
const {
  register,
  login,
  logout,
  getCurrentUser,
  updateUserData,
  forgotPassword,
  resetPassword,
  authLimiter,
  loginLimiter
} = require('../Controllers/userController');
const { protect } = require('../Middleware/authMiddleware');

const router = express.Router();

// Validation rules
const registerValidation = [
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('First name can only contain letters and spaces'),
    
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('Last name can only contain letters and spaces'),
    
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
    
 
];

const loginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
    
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

const updateUserValidation = [
  // Basic profile fields
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('First name can only contain letters and spaces'),
    
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('Last name can only contain letters and spaces'),
    
  body('currency')
    .optional()
    .isIn(['usd', 'eur', 'gbp', 'jpy', 'cad', 'aud', 'chf', 'cny', 'inr', 'sgd'])
    .withMessage('Invalid currency. Supported currencies: usd, eur, gbp, jpy, cad, aud, chf, cny, inr, sgd'),

  // Bank account operations
  body('bankAccountAction')
    .optional()
    .isIn(['add', 'update', 'delete'])
    .withMessage('Bank account action must be add, update, or delete'),
    
  body('bankAccountId')
    .optional()
    .isMongoId()
    .withMessage('Invalid bank account ID'),
    
  body('bankAccountData.accountName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Account name must be between 1 and 100 characters'),
    
  body('bankAccountData.accountNumber')
    .optional()
    .trim()
    .matches(/^\d{4,20}$/)
    .withMessage('Account number must be 4-20 digits'),
    
  body('bankAccountData.bankName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Bank name must be between 1 and 100 characters'),
    
  body('bankAccountData.routingNumber')
    .optional()
    .trim()
    .matches(/^\d{9}$/)
    .withMessage('Routing number must be exactly 9 digits'),
    
  body('bankAccountData.balance')
    .optional()
    .isNumeric()
    .custom((value) => {
      if (value < 0) {
        throw new Error('Balance cannot be negative');
      }
      return true;
    }),

  // Credit card operations
  body('creditCardAction')
    .optional()
    .isIn(['add', 'update', 'delete'])
    .withMessage('Credit card action must be add, update, or delete'),
    
  body('creditCardId')
    .optional()
    .isMongoId()
    .withMessage('Invalid credit card ID'),
    
  body('creditCardData.cardNumber')
    .optional()
    .trim()
    .matches(/^\d{13,19}$/)
    .withMessage('Card number must be 13-19 digits'),
    
  body('creditCardData.cardholderName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Cardholder name must be between 1 and 100 characters'),
    
  body('creditCardData.expiryMonth')
    .optional()
    .matches(/^(0[1-9]|1[0-2])$/)
    .withMessage('Expiry month must be in MM format (01-12)'),
    
  body('creditCardData.expiryYear')
    .optional()
    .isNumeric()
    .custom((value) => {
      const year = parseInt(value);
      const currentYear = new Date().getFullYear();
      if (year < currentYear || year > currentYear + 20) {
        throw new Error('Expiry year must be current year or future (max 20 years)');
      }
      return true;
    }),
    
  body('creditCardData.cvv')
    .optional()
    .matches(/^\d{3,4}$/)
    .withMessage('CVV must be 3-4 digits'),
    
  body('creditCardData.balance')
    .optional()
    .isNumeric()
    .custom((value) => {
      if (value < 0) {
        throw new Error('Balance cannot be negative');
      }
      return true;
    })
];

const forgotPasswordValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address')
];

const resetPasswordValidation = [
  body('token')
    .notEmpty()
    .withMessage('Reset token is required'),
    
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character')
];

// Routes
router.post('/register', authLimiter, registerValidation, register);
router.post('/login', loginLimiter, loginValidation, login);
router.post('/logout', logout);
router.get('/me', protect, getCurrentUser);
router.put('/update-profile', protect, updateUserValidation, updateUserData);
router.post('/forgot-password', authLimiter, forgotPasswordValidation, forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordValidation, resetPassword);

module.exports = router;