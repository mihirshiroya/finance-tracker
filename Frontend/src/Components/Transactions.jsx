import {
  CreditCard,
  Search,
  ChevronRight,
  ChevronLeft,
  Pencil,
  Trash,
  Upload,
  Download,
  ChevronDown,
  Landmark,
  ArrowDownNarrowWide,
  ArrowDownIcon as CalendarArrowDown,
  TrendingUp,
  TrendingDown,
  EllipsisVertical,
  Plus,
  Minus,
  Loader2,
} from "lucide-react";
import { useState, useEffect, useRef, useMemo } from "react";
import Papa from "papaparse";
import { useSelector, useDispatch } from "react-redux";
import {
  useGetAllTransactionsQuery,
  useCreateTransactionMutation,
  useUpdateTransactionMutation,
  useDeleteTransactionMutation,
  useGetTransactionAllQuery,
} from "../Api/transactionApi";
import { useNavigate } from "react-router-dom";
import { getCurrencyIcon } from "../utils/GetCurrency";

const TagsInput = ({ tags = [], onChange, placeholder = "Add tags..." }) => {
  const [inputValue, setInputValue] = useState("");
  const navigate = useNavigate();

  const addTag = (tag) => {
    const trimmedTag = tag.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      onChange([...tags, trimmedTag]);
    }
    setInputValue("");
  };

  const removeTag = (tagToRemove) => {
    onChange(tags.filter((tag) => tag !== tagToRemove));
  };

  const addTransaction = () => {
    // Validate required fields
    if (!selectedTransaction.name || !selectedTransaction.amount) {
      alert("Please fill in all required fields (Name and Amount)");
      return;
    }
    // Add the new transaction
    setTransactions((prev) => [selectedTransaction, ...prev]);
    closeModal();
  };
  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addTag(inputValue);
    } else if (e.key === "Backspace" && !inputValue && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  };

  const handleAddClick = () => {
    addTag(inputValue);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2 min-h-[2rem]">
        {tags.map((tag, index) => (
          <span
            key={index}
            className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 text-sm px-3 py-1 rounded-full"
          >
            #{tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="ml-1 text-blue-600 hover:text-blue-800 focus:outline-none"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        />
        <button
          type="button"
          onClick={handleAddClick}
          disabled={!inputValue.trim()}
          className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
        >
          Add
        </button>
      </div>
      <p className="text-xs text-gray-500">
        Press Enter to add a tag, or click the × to remove
      </p>
    </div>
  );
};

const Transactions = () => {
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [modalType, setModalType] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const transactionsPerPage = 10;
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [selectedAccount, setSelectedAccount] = useState("All Accounts");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [openDropdownIndex, setOpenDropdownIndex] = useState(null);
  const fileInputRef = useRef(null);
  const [allTxns, setAllTxns] = useState([]);
  const currency = useSelector((state) => state.auth.user.currency);
  const categories = [
    "Food & Dining",
    "Transportation",
    "Shopping",
    "Income",
    "Bills & Utilities",
    "Entertainment",
    "Healthcare",
    "Travel",
    "Education",
    "Business",
    "Personal Care",
    "Gifts & Donations",
    "Investment",
    "Other",
  ];

  const { user } = useSelector((state) => state.auth);

  // Create dynamic account options from Redux store
  const accountOptions = useMemo(() => {
    const options = [{ label: "All Accounts", value: "all" }];

    // Add bank accounts
    if (user?.bankAccounts?.length > 0) {
      user.bankAccounts.forEach((account) => {
        options.push({
          label: account.alias + (account.lastFour ? " •••• " + account.lastFour : ""),
          value: account._id,
          accountType: "bankAccount",
        });
      });
    }

    // Add credit cards
    if (user?.creditCards?.length > 0) {
      user.creditCards.forEach((card) => {
        options.push({
          label: card.alias + (card.lastFour ? " •••• " + card.lastFour : "") + " - Credit Card",
          value: card._id,
          accountType: "creditCard",
        });
      });
    }

    return options;
  }, [user]);

  console.log(`accountOptions: ${JSON.stringify(accountOptions)}`);

  const addTransaction = async () => {
    if (!selectedTransaction?.name || !selectedTransaction?.amount) {
      alert("Please fill in all required fields (Name and Amount)");
      return;
    }

    try {
      const transactionPayload = {
        ...selectedTransaction,
        tags: selectedTransaction.tags || [], // Fallback to empty array if tags is undefined
      };
      const response = await createTransaction(transactionPayload).unwrap(); // unwrap to get raw response or catch error
      setTransactions((prev) => [response, ...prev]); // Add newly created transaction to local state
      closeModal(); // Close modal if you have one
    } catch (err) {
      console.error("Error creating transaction:", err);
      alert("Failed to create transaction. Please try again.");
    }
  };

  const editTransaction = async () => {
    if (!selectedTransaction?.name || !selectedTransaction?.amount) {
      alert("Please fill in all required fields (Name and Amount)");
      return;
    }

    try {
      const transactionPayload = {
        ...selectedTransaction,
        tags: selectedTransaction.tags || [], // Ensure tags is an array
      };

      const response = await updateTransaction(transactionPayload).unwrap(); // RTK Query mutation
      setTransactions(
        (prev) => prev.map((txn) => (txn._id === response._id ? response : txn)) // Update existing txn in local state
      );
      closeModal(); // Close modal if applicable
    } catch (err) {
      console.error("Error updating transaction:", err);
      alert("Failed to update transaction. Please try again.");
    }
  };

  // RTK Query hooks
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const generatePaginationButtons = () => {
    const buttons = [];
    const maxVisibleButtons = 5;

    let startPage = Math.max(
      1,
      currentPage - Math.floor(maxVisibleButtons / 2)
    );
    let endPage = Math.min(totalPages, startPage + maxVisibleButtons - 1);

    if (endPage - startPage + 1 < maxVisibleButtons) {
      startPage = Math.max(1, endPage - maxVisibleButtons + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      buttons.push(
        <button
          key={i}
          onClick={() => handlePageChange(i)}
          className={`px-4 py-2 rounded-lg transition-colors ${
            currentPage === i
              ? "bg-black text-white"
              : "border border-gray-200 hover:bg-gray-50"
          }`}
        >
          {i}
        </button>
      );
    }

    return buttons;
  };
  const {
    data: transactionData,
    isLoading: loadingTransactions,
    error,
    refetch,
  } = useGetAllTransactionsQuery({
    page: currentPage,
    limit: transactionsPerPage,
    category:
      selectedCategory !== "All Categories" ? selectedCategory : undefined,
    accountId: selectedAccount !== "All Accounts" ? selectedAccount : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    search: debouncedSearch || undefined,
  });

  const {
    data: allTxnsData,
    isLoading: loadingAllTxns,
    error: txnsError,
  } = useGetTransactionAllQuery();

  const totalTransactions = transactionData?.pagination?.totalTransactions || 0;
  const totalPages = transactionData?.pagination?.totalPages || 1;
  const hasNext = transactionData?.pagination?.hasNext || false;
  const hasPrev = transactionData?.pagination?.hasPrev || false;

  const getAccountLabel = (value) => {
    if (value === "All Accounts") return "All Accounts";
    const match = accountOptions.find((acc) => acc.value === value);
    return match?.label || value; // fallback to value if no match
  };

  const [createTransaction, { isLoading: isCreating }] =
    useCreateTransactionMutation();
  const [updateTransaction, { isLoading: isUpdating }] =
    useUpdateTransactionMutation();
  const [deleteTransaction, { isLoading: deleting }] =
    useDeleteTransactionMutation();

  const dispatch = useDispatch();

  useEffect(() => {
    if (transactionData?.transactions) {
      setTransactions(transactionData.transactions);
      setPagination({
        total: transactionData.pagination?.total || 0,
        totalPages: transactionData.pagination?.totalPages || 1,
      });
    }
  }, [transactionData]);

  useEffect(() => {
    if (allTxnsData) {
      setAllTxns(allTxnsData);
    }
    console.log("allTxnsData", allTxnsData);
  }, [allTxnsData]); // <-- Fix: add dependency here

  const newTransactionTemplate = {
    name: "",
    category: "Food & Dining",
    account: "Chase Checking",
    amount: "",
    date: new Date().toISOString().split("T")[0],
    type: "expense",
    tags: [],
  };

  // Debounced search effect
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm.toLowerCase());
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedAccount, startDate, endDate, debouncedSearch]);

  const openAddModal = () => {
    setSelectedTransaction({ ...newTransactionTemplate });
    setModalType("add");
  };

  const openModal = (transaction, type) => {
    setSelectedTransaction(transaction);
    setModalType(type);
  };

  const closeModal = () => {
    setSelectedTransaction(null);
    setModalType(null);
  };

  const handleDelete = async () => {
    if (!selectedTransaction?._id) return;

    try {
      await deleteTransaction(selectedTransaction._id).unwrap();
      closeModal(); // Close the modal after successful deletion
    } catch (error) {
      console.error("Failed to delete transaction:", error);
      // You can add toast/error message here
    }
  };

  const handleAddTransaction = async () => {
    if (!selectedTransaction.name || !selectedTransaction.amount) {
      alert("Please fill in all required fields (Name and Amount)");
      return;
    }

    try {
      await createTransaction(selectedTransaction).unwrap();
      closeModal();
      refetch();
    } catch (error) {
      console.error("Failed to create transaction:", error);
      alert("Failed to create transaction. Please try again.");
    }
  };

  const handleUpdateTransaction = async () => {
    if (!selectedTransaction.name || !selectedTransaction.amount) {
      alert("Please fill in all required fields (Name and Amount)");
      return;
    }

    try {
      await updateTransaction({
        id: selectedTransaction._id,
        ...selectedTransaction,
      }).unwrap();
      closeModal();
      refetch();
    } catch (error) {
      console.error("Failed to update transaction:", error);
      alert("Failed to update transaction. Please try again.");
    }
  };

  const handleDeleteTransaction = async () => {
    try {
      await deleteTransaction(selectedTransaction._id).unwrap();
      closeModal();
      refetch();
    } catch (error) {
      console.error("Failed to delete transaction:", error);
      alert("Failed to delete transaction. Please try again.");
    }
  };

  const handleExport = () => {
    console.log("all txns", allTxns);
    if (!allTxns.transactions) {
      alert("No transactions to export.");
      return;
    }

    const exportData = allTxns.transactions.map((t) => ({
      name: t.name,
      category: t.category,
      account: t.account,
      amount: t.amount,
      date: t.date,
      type: t.type,
      tags: t.tags.join(";"),
    }));

    const csv = Papa.unparse(exportData);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "transactions.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const importedData = results.data || [];
        if (!Array.isArray(importedData) || importedData.length === 0) {
          alert("Invalid or empty CSV file.");
          return;
        }

        const validTransactions = importedData
          .map((item) => {
            const {
              name,
              category,
              account,
              amount,
              date,
              type,
              tags = "",
            } = item;
            if (!name || !category || !account || !amount || !date || !type) {
              return null;
            }
            return {
              name: name.trim(),
              category: category.trim(),
              account: account.trim(),
              amount: amount.trim(),
              date: date.trim(),
              type:
                type.trim().toLowerCase() === "income" ? "income" : "expense",
              tags: tags ? tags.split(";").map((tag) => tag.trim()) : [],
            };
          })
          .filter(Boolean);

        if (validTransactions.length === 0) {
          alert("No valid transactions found in file.");
          return;
        }

        try {
          // Create transactions one by one
          for (const transaction of validTransactions) {
            await createTransaction(transaction).unwrap();
          }
          alert("Transactions imported successfully.");
          refetch();
        } catch (error) {
          console.error("Failed to import transactions:", error);
          alert("Failed to import some transactions. Please try again.");
        }
      },
      error: (error) => {
        alert("Failed to parse CSV file.");
        console.error("CSV Parse Error:", error);
      },
    });
    e.target.value = null;
  };

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
  };

  const handleAccountSelect = (account) => {
    setSelectedAccount(account);
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const toggleDropdown = (index) => {
    setOpenDropdownIndex((prev) => (prev === index ? null : index));
  };

  const formatAmount = (amount) => {
    // Handle both string and number formats
    if (typeof amount === "string" && amount.startsWith("$")) {
      return amount;
    }
    return `${parseFloat(amount).toFixed(2)}`;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  if (loadingTransactions) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        <span className="ml-2 text-gray-600">Loading transactions...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-600 mb-4">Failed to load transactions</p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:px-10 py-4 space-y-6">
      <div className="w-full mx-auto bg-[#f6f6f2]">
        <div className="bg-transparent rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-primary-600 to-primary-700">
            <div className="flex flex-row justify-between items-start lg:items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="bg-[#ff9f30] p-3 rounded-full">
                  <CreditCard className="text-black w-6 h-6" />
                </div>
                <div>
                  <div class="relative inline-block pb-1">
                    <h1 className="font-bold text-2xl text-black">
                      Transactions
                    </h1>
                    <span class="absolute bottom-[-2px] left-0 w-1/2 h-[4px] bg-blue-600"></span>

                    <span class="absolute bottom-0 left-1/2 translate-x-full translate-y-1/2 w-2 h-2 bg-blue-600 rounded-full"></span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 px-2">
                <button
                  onClick={openAddModal}
                  disabled={isCreating}
                  className="flex flex-row font-extrabold items-center justify-between bg-yellow-300 border-2 border-black shadow-[4px_4px_0_0_#000] px-6 py-3 text-black rounded-lg hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_0_#000] transition-transform"
                >
                  {isCreating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-6 h-6" />
                  )}
                  <span className="hidden md:block md:ml-2">
                    Add Transaction
                  </span>
                </button>
                <button
                  onClick={handleExport}
                  className="flex flex-row items-center justify-between bg-yellow-300 border-2 border-black shadow-[4px_4px_0_0_#000] px-6 py-3 font-bold text-black rounded-lg hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_0_#000] transition-transform"
                >
                  <Download className="w-6 h-6" />
                  <span className="hidden md:block md:ml-2">Export CSV</span>
                </button>
                <input
                  type="file"
                  accept=".csv"
                  ref={fileInputRef}
                  onChange={handleImport}
                  style={{ display: "none" }}
                />
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-6">
            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Search */}
              <div className="flex flex-row items-center justify-center relative">
                <input
                  type="text"
                  placeholder="Search transactions..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-white pl-12 pr-4 py-3 border-2 border-black shadow-[3px_3px_0_0_#000] rounded-lg font-semibold text-black placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-yellow-400 transition-all"
                />
                <span className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500">
                  <Search className="w-5 h-5" />
                </span>
              </div>

              {/* Category */}
              <details className="relative">
                <summary className="flex items-center justify-between w-full px-4 py-3 bg-white border-2 border-black rounded-lg shadow-[3px_3px_0_0_#000] font-semibold text-black cursor-pointer hover:bg-yellow-50 transition-all">
                  <span className="flex items-center gap-2">
                    <ArrowDownNarrowWide className="w-4 h-4 text-black" />
                    {selectedCategory}
                  </span>
                  <ChevronDown className="w-4 h-4 text-black" />
                </summary>
                <div className="absolute top-full left-0 right-0 bg-white border-2 border-black rounded-lg mt-1 shadow-[3px_3px_0_0_#000] z-10 max-h-60 overflow-auto">
                  <div className="p-2 space-y-1">
                    {[
                      "All Categories",
                      "Food & Dining",
                      "Transportation",
                      "Shopping",
                      "Income",
                      "Bills & Utilities",
                      "Entertainment",
                      "Healthcare",
                      "Travel",
                      "Education",
                      "Business",
                      "Personal Care",
                      "Gifts & Donations",
                      "Investment",
                      "Other",
                    ].map((cat) => (
                      <div
                        key={cat}
                        className={`px-3 py-2 rounded-md cursor-pointer hover:bg-yellow-100 transition-all ${
                          selectedCategory === cat
                            ? "bg-yellow-200 font-bold"
                            : ""
                        }`}
                        onClick={() => handleCategorySelect(cat)}
                      >
                        {cat}
                      </div>
                    ))}
                  </div>
                </div>
              </details>

              {/* Account */}
              <details className="relative">
                <summary className="flex items-center justify-between w-full px-4 py-3 bg-white border-2 border-black rounded-lg shadow-[3px_3px_0_0_#000] font-semibold text-black cursor-pointer hover:bg-yellow-50 transition-all">
                  <span className="flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-black" />
                    {getAccountLabel(selectedAccount)}
                  </span>
                  <ChevronDown className="w-4 h-4 text-black" />
                </summary>
                <div className="absolute top-full left-0 right-0 bg-white border-2 border-black rounded-lg mt-1 shadow-[3px_3px_0_0_#000] z-10 max-h-60 overflow-auto">
                  <div className="p-2 space-y-1">
                    {accountOptions.map((acc) => (
                      <div
                        key={acc.value}
                        className={`px-3 py-2 rounded-md cursor-pointer hover:bg-yellow-100 transition-all ${
                          selectedAccount === acc.value
                            ? "bg-yellow-200 font-bold"
                            : ""
                        }`}
                        onClick={() => handleAccountSelect(acc.value)}
                      >
                        {acc.label}
                      </div>
                    ))}
                  </div>
                </div>
              </details>

              {/* Date Range */}
              <details className="relative">
                <summary className="flex items-center justify-between w-full px-4 py-3 bg-white border-2 border-black rounded-lg shadow-[3px_3px_0_0_#000] font-semibold text-black cursor-pointer hover:bg-yellow-50 transition-all">
                  <span className="flex items-center gap-2">
                    <CalendarArrowDown className="w-4 h-4 text-black" />
                    Date Range
                  </span>
                  <ChevronDown className="w-4 h-4 text-black" />
                </summary>
                <div className="absolute top-full left-0 right-0 bg-white border-2 border-black rounded-lg mt-1 shadow-[3px_3px_0_0_#000] z-10 p-4 space-y-3">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 border-2 border-black rounded-md shadow-[2px_2px_0_0_#000] focus:outline-none focus:ring-2 focus:ring-yellow-400"
                  />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 border-2 border-black rounded-md shadow-[2px_2px_0_0_#000] focus:outline-none focus:ring-2 focus:ring-yellow-400"
                  />
                </div>
              </details>
            </div>

            {/* Transaction Table */}
            {/* Container with proper horizontal scroll containment */}
            <div className="overflow-x-auto overflow-y-visible">
              <div className="min-w-[800px]">
                {/* Header */}
                <div className="bg-gray-600 rounded-t-xl p-1">
                  <div className="grid grid-cols-12 gap-4 px-6 py-4 text-sm font-semibold text-white uppercase tracking-wide">
                    <div className="col-span-4">Transaction</div>
                    <div className="col-span-2">Category</div>
                    <div className="col-span-2">Account</div>
                    <div className="col-span-2">Amount</div>
                    <div className="col-span-1">Date</div>
                    <div className="col-span-1">Actions</div>
                  </div>
                </div>

                <div className="space-y-2">
                  {transactions.length === 0 ? (
                    <div className="h-[300px] flex flex-row items-center justify-center text-center text-gray-500 font-medium py-10">
                      No transactions found for the selected filters.
                    </div>
                  ) : (
                    transactions.map((transaction, i) => (
                      <div
                        key={transaction._id}
                        className="bg-white border border-gray-100 rounded-xl p-6 hover:shadow-md transition-all duration-200 group"
                      >
                        <div className="grid grid-cols-12 gap-4 items-center">
                          {/* Transaction name and icon */}
                          <div className="col-span-4 flex items-center gap-4">
                            <div
                              className={`p-3 border-2 border-black rounded-full ${
                                transaction.type === "income"
                                  ? "bg-[#00b353]"
                                  : "bg-[#e43e2b]"
                              }`}
                            >
                              <span className="text-white">
                                {transaction.type === "income" ? (
                                  <TrendingUp className="w-6 h-6" />
                                ) : (
                                  <TrendingDown className="w-6 h-6" />
                                )}
                              </span>
                            </div>
                            <div>
                              <h3 className="font-black text-black text-lg">
                                {transaction.name}
                              </h3>
                              <div className="flex flex-wrap gap-2 mt-2">
                                {transaction.tags?.map((tag, tagIndex) => (
                                  <span
                                    key={tagIndex}
                                    className="bg-[#ff88e8] border-2 border-black text-black text-xs px-2 py-1 font-bold"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* Category */}
                          <div className="col-span-2">
                            <span className="inline-flex items-center px-3 py-2 border-2 border-black text-xs font-black bg-[#89afff] text-black">
                              {transaction.category}
                            </span>
                          </div>

                          {/* Account */}
                          <div className="col-span-2 text-black font-bold text-sm">
                            {transaction.account}
                          </div>

                          {/* Amount */}
                          <div className="col-span-2">
                            <span
                              className={`flex items-center gap-2 font-black text-xl ${
                                transaction.type === "income"
                                  ? "text-[#00b353]"
                                  : "text-[#e43e2b]"
                              }`}
                            >
                              {transaction.type === "income" ? (
                                <Plus className="w-5 h-5" />
                              ) : (
                                <Minus className="w-5 h-5" />
                              )}
                              <div className="flex flex-row items-center">
                                {getCurrencyIcon(currency)}{" "}
                                {formatAmount(transaction.amount)}
                              </div>
                            </span>
                          </div>

                          {/* Date */}
                          <div className="col-span-1 text-black font-bold text-sm">
                            {formatDate(transaction.date)}
                          </div>

                          {/* Actions */}
                          <div className="col-span-1">
                            <div className="relative">
                              <button
                                className="p-2 bg-[#ffca00] border-2 border-black hover:bg-[#ff9f30] hover:shadow-[4px_4px_0px_0px_#000000] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all"
                                onClick={() => toggleDropdown(i)}
                              >
                                <EllipsisVertical className="w-4 h-4 text-black" />
                              </button>
                              {/* Dropdown positioned to prevent overflow issues */}
                              {openDropdownIndex === i && (
                                <div className="absolute right-0 top-full bg-white border-4 border-black shadow-[8px_8px_0px_0px_#000000] z-10 min-w-[160px] mt-2">
                                  <div className="p-2 space-y-2">
                                    <button
                                      onClick={() => {
                                        openModal(transaction, "edit");
                                        setOpenDropdownIndex(null);
                                      }}
                                      className="w-full text-left px-3 py-2 bg-[#25a9a2] border-2 border-black hover:bg-[#89afff] font-bold flex items-center gap-2 transition-colors"
                                    >
                                      <Pencil className="text-black w-4 h-4" />
                                      EDIT
                                    </button>
                                    <button
                                      onClick={() => {
                                        openModal(transaction, "delete");
                                        setOpenDropdownIndex(null);
                                      }}
                                      className="w-full text-left px-3 py-2 bg-[#ff4c2e] border-2 border-black hover:bg-[#e43e2b] font-bold flex items-center gap-2 transition-colors"
                                    >
                                      <Trash className="text-black w-4 h-4" />
                                      DELETE
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mt-8 pt-6 border-t border-gray-200 gap-4">
                <div className="text-sm text-gray-600 font-medium">
                  Showing {(currentPage - 1) * transactionsPerPage + 1} to{" "}
                  {Math.min(
                    currentPage * transactionsPerPage,
                    totalTransactions
                  )}{" "}
                  of {totalTransactions} transactions
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    className="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    disabled={!hasPrev}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {generatePaginationButtons()}

                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    className="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    disabled={!hasNext}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
           
          </div>
        </div>
      </div>
    </div>
  );
};

export default Transactions;
