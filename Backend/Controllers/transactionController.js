const User = require("../Models/User");
const Transaction = require("../Models/Transaction");
const mongoose = require("mongoose");
const { ObjectId } = require("mongodb");

// Helper function to find account by ID and get details
const findAccountById = async (user, accountId, accountType) => {
  console.log("testing", user, accountId, accountType);
  if (accountType === "bankAccount") {
    const bankAccount = user.bankAccounts.find(
      (acc) => acc._id.toString() === accountId.toString()
    );
    return bankAccount
      ? {
        account: bankAccount,
        type: "bankAccount",
        currentBalance: bankAccount.balance,
      }
      : null;
  } else if (accountType === "creditCard") {
    const creditCard = user.creditCards.find(
      (card) => card._id.toString() === accountId.toString()
    );
    return creditCard
      ? {
        account: creditCard,
        type: "creditCard",
        currentBalance: creditCard.balance,
      }
      : null;
  }
  return null;
};

// Helper function to update account balance
const updateAccountBalance = async (
  userId,
  accountId,
  accountType,
  newBalance
) => {
  const updateQuery =
    accountType === "bankAccount"
      ? { "bankAccounts.$.balance": newBalance }
      : { "creditCards.$.balance": newBalance };

  const filterQuery =
    accountType === "bankAccount"
      ? { _id: userId, "bankAccounts._id": accountId }
      : { _id: userId, "creditCards._id": accountId };

  await User.updateOne(filterQuery, updateQuery);

  // Update total balance
  const user = await User.findById(userId);
  const totalBankBalance = user.bankAccounts.reduce(
    (sum, acc) => sum + acc.balance,
    0
  );
  const totalCreditBalance = user.creditCards.reduce(
    (sum, card) => sum + card.balance,
    0
  );

  await User.findByIdAndUpdate(userId, {
    totalBalance: totalBankBalance + totalCreditBalance,
  });
};

// Helper function to validate balance for transaction
const validateBalance = (accountDetails, transactionType, amount) => {
  if (transactionType === "expense") {
    // For bank accounts, balance cannot go negative
    if (
      accountDetails.type === "bankAccount" &&
      accountDetails.currentBalance < amount
    ) {
      return {
        isValid: false,
        message: "Insufficient funds in bank account",
      };
    }
    // For credit cards, you might want to check credit limit instead
    // For now, we'll prevent negative balance for credit cards too
    if (
      accountDetails.type === "creditCard" &&
      accountDetails.currentBalance < amount
    ) {
      return {
        isValid: false,
        message: "Insufficient balance in credit card",
      };
    }
  }
  return { isValid: true };
};

// CREATE Transaction
const createTransaction = async (req, res) => {
  try {
    const {
      name,
      category,
      accountId,
      account,
      accountType,
      amount,
      date,
      type,
      tags,
    } = req.body;
    const userId = req.user._id;

    // Validate required fields
    if (
      !name ||
      !category ||
      !accountId ||
      !accountType ||
      !amount ||
      !type ||
      !account
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Missing required fields: name, category, accountId, accountType, amount, type",
      });
    }

    // Validate accountType
    if (!["bankAccount", "creditCard"].includes(accountType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account type. Must be 'bankAccount' or 'creditCard'",
      });
    }

    // Validate transaction type
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction type. Must be 'income' or 'expense'",
      });
    }

    const transactionAmount = parseFloat(amount);
    if (transactionAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Transaction amount must be greater than 0",
      });
    }

    // Get user details
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Find account details
    const accountDetails = await findAccountById(user, accountId, accountType);
    if (!accountDetails) {
      return res.status(404).json({
        success: false,
        message: `${accountType} not found`,
      });
    }

    // Calculate new balance
    let newBalance;
    if (type === "expense") {
      // Validate balance before deduction
      const validation = validateBalance(
        accountDetails,
        type,
        transactionAmount
      );
      if (!validation.isValid) {
        return res.status(400).json({
          success: false,
          message: validation.message,
        });
      }
      newBalance = accountDetails.currentBalance - transactionAmount;
    } else if (type === "income") {
      newBalance = accountDetails.currentBalance + transactionAmount;
    }

    // Create transaction
    const transaction = new Transaction({
      userId,
      name,
      category,
      accountId,
      account,
      accountType,
      amount: transactionAmount,
      currency: user.currency,
      date: date ? new Date(date) : new Date(),
      type,
      tags: tags || [],
    });

    await transaction.save();

    // Update account balance
    await updateAccountBalance(userId, accountId, accountType, newBalance);

    res.status(201).json({
      success: true,
      message: "Transaction created successfully",
      transaction: transaction,
      newBalance: newBalance,
    });
  } catch (error) {
    console.error("Create transaction error:", error);
    res.status(500).json({
      success: false,
      message: "Error creating transaction",
      error: error.message,
    });
  }
};

// GET All Transactions
const getAllTransactions = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      page = 1,
      limit = 10,
      category,
      type,
      accountId,
      accountType,
      startDate,
      endDate,
      sortBy = "date",
      sortOrder = "desc",
      search, // <- new
    } = req.query;

    const filter = { userId };

    if (category) filter.category = category;
    if (type) filter.type = type;
    if (accountId && accountId !== "all") {
      filter.accountId = new ObjectId(accountId);
    }
    if (accountType) filter.accountType = accountType;

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    // Search by name or note (case-insensitive)
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { note: { $regex: search, $options: "i" } }, // optional
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = { [sortBy]: sortOrder === "desc" ? -1 : 1 };
    console.log("filters" + filter);
    const transactions = await Transaction.find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit));

    const totalTransactions = await Transaction.countDocuments(filter);

    const incomeTransactions = transactions.filter((t) => t.type === "income");
    const expenseTransactions = transactions.filter(
      (t) => t.type === "expense"
    );

    const totalIncome = incomeTransactions.reduce(
      (acc, curr) => acc + curr.amount,
      0
    );
    const totalExpense = expenseTransactions.reduce(
      (acc, curr) => acc + curr.amount,
      0
    );

    const summaryData = {
      totalIncome,
      totalExpense,
      totalTransactions: transactions.length,
      incomeCount: incomeTransactions.length,
      expenseCount: expenseTransactions.length,
    };

    res.status(200).json({
      success: true,
      transactions,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalTransactions / parseInt(limit)),
        totalTransactions,
        hasNext: skip + parseInt(limit) < totalTransactions,
        hasPrev: parseInt(page) > 1,
      },
      summary: summaryData,
    });
  } catch (error) {
    console.error("Get transactions error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching transactions",
      error: error.message,
    });
  }
};


const getTransactionAll = async (req, res) => {
  try {
    const userId = req.user._id;
    const transactions = await Transaction.find({ userId });
    res.status(200).json({
      success: true,
      transactions,
    });
  } catch (error) {
    console.error("Get transactions error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching transactions",
      error: error.message,
    });
  }
};



// GET Single Transaction
const getTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const transaction = await Transaction.findOne({ _id: id, userId });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    res.status(200).json({
      success: true,
      transaction,
    });
  } catch (error) {
    console.error("Get transaction error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching transaction",
      error: error.message,
    });
  }
};

// UPDATE Transaction
const updateTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    const updates = req.body;

    // Find existing transaction
    const existingTransaction = await Transaction.findOne({ _id: id, userId });
    if (!existingTransaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Get user details
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Get current account details
    console.log("before finding", existingTransaction);
    const currentAccountDetails = await findAccountById(
      user,
      existingTransaction.accountId.toString(),
      existingTransaction.accountType
    );

    if (!currentAccountDetails) {
      return res.status(404).json({
        success: false,
        message: "Original account not found",
      });
    }

    // Reverse the original transaction effect
    let currentBalance = currentAccountDetails.currentBalance;
    if (existingTransaction.type === "expense") {
      currentBalance += existingTransaction.amount;
    } else {
      currentBalance -= existingTransaction.amount;
    }

    // If account is changing, update the original account
    if (
      updates.accountId &&
      updates.accountId !== existingTransaction.accountId.toString()
    ) {
      // Update original account balance (reverse the transaction)
      await updateAccountBalance(
        userId,
        existingTransaction.accountId,
        existingTransaction.accountType,
        currentBalance
      );

      // Get new account details
      const newAccountDetails = await findAccountById(
        user,
        updates.accountId,
        updates.accountType || existingTransaction.accountType
      );

      if (!newAccountDetails) {
        return res.status(404).json({
          success: false,
          message: "New account not found",
        });
      }

      currentBalance = newAccountDetails.currentBalance;
    }

    // Apply new transaction values
    const newAmount = updates.amount || existingTransaction.amount;
    const newType = updates.type || existingTransaction.type;
    const newAccountId = updates.accountId || existingTransaction.accountId;
    const newAccountType =
      updates.accountType || existingTransaction.accountType;

    // Validate new transaction
    if (newType === "expense" && currentBalance < newAmount) {
      return res.status(400).json({
        success: false,
        message: "Insufficient funds for updated transaction",
      });
    }

    // Calculate new balance after update
    let newBalance;
    if (newType === "expense") {
      newBalance = currentBalance - newAmount;
    } else {
      newBalance = currentBalance + newAmount;
    }

    // Update transaction
    const updatedTransaction = await Transaction.findOneAndUpdate(
      { _id: id, userId },
      {
        ...updates,
      },
      { new: true, runValidators: true }
    );

    // Update account balance
    await updateAccountBalance(
      userId,
      newAccountId,
      newAccountType,
      newBalance
    );

    res.status(200).json({
      success: true,
      message: "Transaction updated successfully",
      transaction: updatedTransaction,
      newBalance: newBalance,
    });
  } catch (error) {
    console.error("Update transaction error:", error);
    res.status(500).json({
      success: false,
      message: "Error updating transaction",
      error: error.message,
    });
  }
};

// DELETE Transaction
const deleteTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    console.log("Transaction ID:", id);
    const userId = req.user._id;

    // Find transaction
    const transaction = await Transaction.findOne({ _id: id });
    console.log("Transaction found:", transaction);
    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Get user details
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Get account details

    console.log(
      "before passing params",
      transaction.accountId,
      transaction.accountType
    );
    const accountDetails = await findAccountById(
      user,
      transaction.accountId,
      transaction.accountType
    );

    if (!accountDetails) {
      return res.status(404).json({
        success: false,
        message: "Associated account not found",
      });
    }

    // Reverse the transaction effect
    let newBalance = accountDetails.currentBalance;
    if (transaction.type === "expense") {
      newBalance += transaction.amount; // Add back the expense
    } else {
      newBalance -= transaction.amount; // Remove the income
    }

    // Validate that reversal doesn't create negative balance
    if (newBalance < 0 && accountDetails.type === "bankAccount") {
      return res.status(400).json({
        success: false,
        message: "Cannot delete transaction: would result in negative balance",
      });
    }

    // Delete transaction
    await Transaction.findOneAndDelete({ _id: id, userId });

    // Update account balance
    await updateAccountBalance(
      userId,
      transaction.accountId,
      transaction.accountType,
      newBalance
    );

    res.status(200).json({
      success: true,
      message: "Transaction deleted successfully",
      newBalance: newBalance,
    });
  } catch (error) {
    console.error("Delete transaction error:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting transaction",
      error: error.message,
    });
  }
};

// GET Transaction Analytics
const getTransactionAnalytics = async (req, res) => {
  try {
    const userId = req.user._id;
    const { period = "30d" } = req.query;

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();

    switch (period) {
      case "7d":
        startDate.setDate(startDate.getDate() - 7);
        break;
      case "30d":
        startDate.setDate(startDate.getDate() - 30);
        break;
      case "90d":
        startDate.setDate(startDate.getDate() - 90);
        break;
      case "1y":
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
      default:
        startDate.setDate(startDate.getDate() - 30);
    }

    const analytics = await Transaction.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          date: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $facet: {
          categoryBreakdown: [
            {
              $match: {
                type: "expense", // Only include expense transactions
              },
            },
            {
              $group: {
                _id: "$category", // Group by category
                totalAmount: { $sum: "$amount" },
                count: { $sum: 1 },
                avgAmount: { $avg: "$amount" },
              },
            },
            {
              $sort: { totalAmount: -1 }, // Sort by total spent descending
            },
          ],

          typeBreakdown: [
            {
              $group: {
                _id: "$type",
                totalAmount: { $sum: "$amount" },
                count: { $sum: 1 },
              },
            },
          ],
          accountBreakdown: [
            {
              $group: {
                _id: {
                  accountId: "$accountId",
                  accountType: "$accountType",
                },
                totalAmount: { $sum: "$amount" },
                count: { $sum: 1 },
              },
            },
            { $sort: { totalAmount: -1 } },
          ],
          dailyTrends: [
            {
              $group: {
                _id: {
                  date: {
                    $dateToString: { format: "%Y-%m-%d", date: "$date" },
                  },
                  type: "$type",
                },
                amount: { $sum: "$amount" },
              },
            },
            { $sort: { "_id.date": 1 } },
          ],
          topTransactions: [{ $sort: { amount: -1 } }, { $limit: 5 }],
        },
      },
    ]);

    res.status(200).json({
      success: true,
      analytics: analytics[0],
      period,
      dateRange: { startDate, endDate },
    });
  } catch (error) {
    console.error("Get analytics error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching analytics",
      error: error.message,
    });
  }
};

module.exports = {
  createTransaction,
  getAllTransactions,
  getTransaction,
  updateTransaction,
  deleteTransaction,
  getTransactionAnalytics,
  getTransactionAll,
};
