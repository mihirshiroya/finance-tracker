import React, { useEffect, useState, useCallback, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ChartNoAxesColumnDecreasing,
  Settings,
  Landmark,
  TrendingDown,
  PiggyBank,
  Plus,
  Donut,
  ArrowDownNarrowWide,
  SlidersHorizontal,
  Download,
  TriangleAlert,
  Loader2,
  Trash2,
} from "lucide-react";
import CategoriesChart from "./CategoriesChart";
import { DollarSign, BadgeIndianRupee, Euro } from "lucide-react";
import { getCurrencyIcon } from "../utils/GetCurrency";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

// RTK Query hooks
import {
  useGetBudgetByMonthYearQuery,
  useCreateBudgetMutation,
  useUpdateBudgetMutation,
  useAddCategoryMutation,
  useUpdateCategorySpendingMutation,
  useRemoveCategoryMutation,
} from "../Api/budgetApi";

function getTailwindHexColor(twColor) {
  const map = {
    "emerald-500": "#10b981",
    "blue-500": "#3b82f6",
    "red-500": "#ef4444",
    "purple-500": "#8b5cf6",
    "orange-500": "#f97316",
    "teal-500": "#14b8a6",
    "cyan-500": "#06b6d4",
    "gray-500": "#6b7280",
  };
  return map[twColor] || "#a3a3a3"; // fallback to gray
}

const currencyOptions = [
  {
    label: "USD - US Dollar",
    value: "usd",
    icon: <DollarSign className="w-4 h-4 mr-2" />,
  },
  {
    label: "INR - Indian Rupee",
    value: "inr",
    icon: <BadgeIndianRupee className="w-4 h-4 mr-2" />,
  },
  {
    label: "EUR - Euro",
    value: "eur",
    icon: <Euro className="w-4 h-4 mr-2" />,
  },
];

const getCurrencyIcon2 = (currencyValue) => {
  const option = currencyOptions.find((opt) => opt.value === currencyValue);
  return option?.icon || null; // return null if not found
};
const Budgets = () => {
  const dispatch = useDispatch();

  // Local state for UI
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(
    currentDate.getMonth() + 1
  );
  const currency = useSelector((state) => state.auth.user.currency);
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());

  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [tempBudget, setTempBudget] = useState(0);
  const [editedCategories, setEditedCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryLimit, setNewCategoryLimit] = useState("");

  // Local state for slider values to enable smooth UI updates
  const [localSliderValues, setLocalSliderValues] = useState({});

  // Debounce timer ref
  const debounceTimerRef = useRef(null);

  // RTK Query hooks
  const {
    data: budgetData,
    isLoading: isFetching,
    error: fetchError,
    refetch,
  } = useGetBudgetByMonthYearQuery({
    month: selectedMonth,
    year: selectedYear,
  });

  const [createBudget, { isLoading: isCreating }] = useCreateBudgetMutation();
  const [updateBudget, { isLoading: isUpdating }] = useUpdateBudgetMutation();
  const [addCategory, { isLoading: isAddingCategory }] =
    useAddCategoryMutation();
  const [updateCategorySpending] = useUpdateCategorySpendingMutation();
  const [removeCategory, { isLoading: isRemovingCategory }] =
    useRemoveCategoryMutation();

  // Debug logging
  useEffect(() => {
    console.log("Budget Data:", budgetData);
    console.log("Is Fetching:", isFetching);
    console.log("Fetch Error:", fetchError);
    console.log("Selected Month/Year:", selectedMonth, selectedYear);
  }, [budgetData, isFetching, fetchError, selectedMonth, selectedYear]);

  // Extract data from RTK Query response with proper fallbacks
  const totalBudget = budgetData?.data?.totalBudget || budgetData?.budget || 0;
  const categories = budgetData?.data?.categories || [];

  // Calculate derived values - use local slider values if available, otherwise use server data
  const categoriesWithLocalValues = categories.map((cat, index) => ({
    ...cat,
    spent:
      localSliderValues[index] !== undefined
        ? localSliderValues[index]
        : cat.spent || 0,
  }));

  const chartData = categoriesWithLocalValues.map((category) => ({
    name: category.name,
    value: category.spent || 0,
    fill: getTailwindHexColor(category.color), // convert tailwind color to hex
  }));

  const spent = categoriesWithLocalValues.reduce(
    (sum, cat) => sum + (cat.spent || 0),
    0
  );
  const remaining = totalBudget - spent;

  // Calculate budget alerts using local values
  const budgetAlerts = categoriesWithLocalValues
    .filter((cat) => cat.spent > cat.limit * 0.9) // Alert when 90% of limit is reached
    .map((cat) => ({
      message: `${cat.name} is ${
        cat.spent > cat.limit ? "over budget" : "near limit"
      }`,
      time: new Date().toLocaleTimeString(),
    }));

  // Initialize local slider values when categories change
  useEffect(() => {
    if (categories.length > 0) {
      const initialValues = {};
      categories.forEach((cat, index) => {
        if (localSliderValues[index] === undefined) {
          initialValues[index] = cat.spent || 0;
        }
      });
      if (Object.keys(initialValues).length > 0) {
        setLocalSliderValues((prev) => ({ ...prev, ...initialValues }));
      }
    }
  }, [categories]);

  // Reset local slider values when month/year changes
  useEffect(() => {
    setLocalSliderValues({});
  }, [selectedMonth, selectedYear]);

  // Debounced API call function
  const debouncedUpdateSpending = useCallback(
    async (index, value) => {
      const category = categories[index];
      if (!category) return;

      try {
        await updateCategorySpending({
          month: selectedMonth,
          year: selectedYear,
          categoryName: category.name,
          spent: value,
        }).unwrap();

        // Refetch to sync with server
        refetch();
      } catch (error) {
        console.error("Failed to update category spending:", error);
        // Revert local value on error
        setLocalSliderValues((prev) => ({
          ...prev,
          [index]: category.spent || 0,
        }));
      }
    },
    [categories, selectedMonth, selectedYear, updateCategorySpending, refetch]
  );

  // Handle slider changes with debouncing
  const handleSliderChange = useCallback(
    (index, value) => {
      const newSpent = parseInt(value);

      // Update local state immediately for smooth UI
      setLocalSliderValues((prev) => ({
        ...prev,
        [index]: newSpent,
      }));

      // Clear existing timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // Set new timer for API call
      debounceTimerRef.current = setTimeout(() => {
        debouncedUpdateSpending(index, newSpent);
      }, 500); // 500ms debounce delay
    },
    [debouncedUpdateSpending]
  );

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Handle budget adjustment
  const handleBudgetSubmit = async () => {
    try {
      const budgetDataToSend = {
        month: selectedMonth,
        year: selectedYear,
        totalBudget: tempBudget,
        categories: categories,
      };

      await updateBudget(budgetDataToSend).unwrap();

      setIsAdjustModalOpen(false);
      refetch();
    } catch (error) {
      console.error("Failed to update budget:", error);
    }
  };

  // Handle category limit updates
  const handleSaveCategories = async () => {
    const newTotal = editedCategories.reduce(
      (sum, c) => sum + (c.limit || 0),
      0
    );
    if (newTotal > totalBudget) {
      alert("Total of all category limits cannot exceed total budget.");
      return;
    }

    try {
      const budgetDataToSend = {
        month: selectedMonth,
        year: selectedYear,
        totalBudget: totalBudget,
        categories: editedCategories,
      };

      await updateBudget(budgetDataToSend).unwrap();
      setIsCategoryModalOpen(false);
      refetch();
    } catch (error) {
      console.error("Failed to update categories:", error);
    }
  };

  // Handle category deletion
  const handleDeleteCategory = async (categoryName) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete the "${categoryName}" category? This action cannot be undone.`
    );

    if (!confirmDelete) return;

    try {
      await removeCategory({
        month: selectedMonth,
        year: selectedYear,
        categoryName: categoryName,
      }).unwrap();

      // Update local edited categories state
      setEditedCategories((prev) =>
        prev.filter((cat) => cat.name !== categoryName)
      );

      // Refetch to sync with server
      refetch();
    } catch (error) {
      console.error("Failed to delete category:", error);
      alert("Failed to delete category. Please try again.");
    }
  };

  // Handle adding new category
  const handleAddCategory = async () => {
    const parsedLimit = parseInt(newCategoryLimit);

    if (!newCategoryName.trim() || !newCategoryLimit || parsedLimit <= 0) {
      alert("Please enter a valid name and limit.");
      return;
    }

    const currentTotalLimits = categories.reduce(
      (sum, cat) => sum + (cat.limit || 0),
      0
    );
    const newTotal = currentTotalLimits + parsedLimit;

    if (newTotal > totalBudget) {
      alert("Adding this category will exceed your total budget.");
      return;
    }

    try {
      const newCategory = {
        name: newCategoryName.trim(),
        color: getRandomColor(),
        spent: 0,
        limit: parsedLimit,
      };

      await addCategory({
        month: selectedMonth,
        year: selectedYear,
        categoryData: newCategory,
      }).unwrap();

      setIsAddCategoryModalOpen(false);
      setNewCategoryName("");
      setNewCategoryLimit("");
      refetch();
    } catch (error) {
      console.error("Failed to add category:", error);
    }
  };

  const getRandomColor = () => {
    const colors = ["emerald", "blue", "red", "purple", "orange", "teal"];
    return `${colors[Math.floor(Math.random() * colors.length)]}-500`;
  };

  // Handle month/year selection
  const handleMonthYearChange = (month, year) => {
    setSelectedMonth(month);
    setSelectedYear(year);
    // Reset local slider values when changing month/year
    setLocalSliderValues({});
  };

  // Handle creating new budget with minimal data
  const handleCreateBudget = async () => {
    try {
      // Only send userId, month, and year - backend will handle defaults
      const budgetDataToSend = {
        month: selectedMonth,
        year: selectedYear,
      };

      await createBudget(budgetDataToSend).unwrap();
      refetch();
    } catch (error) {
      console.error("Failed to create budget:", error);
    }
  };

  // Check if we should show the "no data" state
  const shouldShowNoData =
    (!budgetData ||
      !budgetData?.data ||
      !budgetData?.data?.categories?.length) &&
    !isFetching &&
    (!budgetData?.data || fetchError?.status === 404);

  // Error state (excluding 404 which is handled as "no data")
  if (fetchError && fetchError.status !== 404) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-600 mb-2">Error loading budget data</p>
          <p className="text-sm text-gray-600 mb-4">
            {fetchError.message || "Something went wrong"}
          </p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Loading state
  if (isFetching) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading budget data...</span>
      </div>
    );
  }

  // Show empty state if no data and not loading
  if (fetchError && fetchError.status == 404) {
    return (
      <div className="w-full bg-transparent p-4 lg:px-8 py-4 space-y-6">
        <div className="bg-transparent rounded-lg">
          <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
            {/* Icon + Title */}
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary-600 text-2xl">
                <ChartNoAxesColumnDecreasing />
              </span>
              <h1 className="font-bold text-2xl text-gray-800">Budgets</h1>

              {/* Month/Year Selector */}
              <div className="flex items-center gap-2 ml-4">
                <select
                  value={selectedMonth}
                  onChange={(e) =>
                    handleMonthYearChange(
                      parseInt(e.target.value),
                      selectedYear
                    )
                  }
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {new Date(0, i).toLocaleString("default", {
                        month: "numeric",
                      })}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedYear}
                  onChange={(e) =>
                    handleMonthYearChange(
                      selectedMonth,
                      parseInt(e.target.value)
                    )
                  }
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                >
                  {Array.from({ length: 5 }, (_, i) => (
                    <option key={2024 + i} value={2024 + i}>
                      {2024 + i}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <p className="text-gray-600 mb-4">
                No budget data found for{" "}
                {new Date(0, selectedMonth - 1).toLocaleString("default", {
                  month: "long",
                })}{" "}
                {selectedYear}
              </p>
              <button
                onClick={handleCreateBudget}
                className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900"
                disabled={isCreating}
              >
                {isCreating ? "Creating..." : "Create Budget"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="w-full bg-transparent p-4 lg:px-10 py-4 space-y-6">
        <div className="bg-transparent rounded-lg">
          <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
            {/* Icon + Title */}
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary-600 text-2xl">
                <ChartNoAxesColumnDecreasing />
              </span>

              <div class="relative inline-block pb-1">
                <h1 className="font-bold text-2xl text-gray-800">Budgets</h1>

                <span class="absolute bottom-[-2px] left-0 w-1/2 h-[4px] bg-blue-600"></span>

                <span class="absolute bottom-0 left-1/2 translate-x-full translate-y-1/2 w-2 h-2 bg-blue-600 rounded-full"></span>
              </div>
              {/* Month/Year Selector */}
              <div className="flex items-center gap-2 ml-4">
                <select
                  value={selectedMonth}
                  onChange={(e) =>
                    handleMonthYearChange(
                      parseInt(e.target.value),
                      selectedYear
                    )
                  }
                  className="border border-gray-300 rounded-lg px-3 py-2 font-bold text-lg text-gray-800"
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {new Date(0, i).toLocaleString("default", {
                        month: "2-digit",
                      })}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedYear}
                  onChange={(e) =>
                    handleMonthYearChange(
                      selectedMonth,
                      parseInt(e.target.value)
                    )
                  }
                  className="border border-gray-300 rounded-lg px-3 py-2 font-bold text-lg text-gray-800"
                >
                  {Array.from({ length: 5 }, (_, i) => (
                    <option key={2024 + i} value={2024 + i}>
                      {2024 + i}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2 sm:gap-3 md:gap-4 items-center mt-4">
              {/* Adjust Budgets */}
              <button
                onClick={() => {
                  setTempBudget(totalBudget);
                  setIsAdjustModalOpen(true);
                }}
                disabled={isUpdating}
                className="flex items-center justify-center gap-2 bg-white text-black border border-black px-4 py-3 rounded-lg transition duration-200 disabled:opacity-50"
              >
                <span className="material-symbols-outlined">
                  <SlidersHorizontal />
                </span>
                <span className="hidden sm:inline font-bold">Adjust Budgets</span>
              </button>

              {/* Export Report */}
              <button
                onClick={() => {
                  /* TODO: Implement export */
                }}
                className="flex items-center justify-center gap-2 bg-white text-black border border-black px-4 py-3 rounded-lg transition duration-200"
              >
                <span className="material-symbols-outlined">
                  <Download />
                </span>
                <span className="hidden sm:inline font-bold">Export Report</span>
              </button>

              {/* Add Category */}
              <button
                onClick={() => setIsAddCategoryModalOpen(true)}
                disabled={isAddingCategory}
                className="bg-black text-white px-4 py-3 rounded-lg hover:bg-gray-900 transition duration-200 flex items-center gap-2 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-sm">
                  <Plus />
                </span>
                <span className="hidden sm:inline font-bold">Add Category</span>
              </button>
            </div>
          </div>

          {/* Budget Summary Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <div className="bg-gradient-to-r from-green-50 to-green-100 rounded-lg p-4 border border-green-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-lg text-primary-700 font-bold mb-3">
                    Total Budget
                  </p>
                  <p className="text-2xl font-bold text-primary-800">
                    <span className="flex flex-row justify-center items-center">
                      {getCurrencyIcon(currency)} {totalBudget.toLocaleString()}
                    </span>
                  </p>
                </div>
                <span className="material-symbols-outlined text-primary-600 text-3xl">
                  <Landmark />
                </span>
              </div>
            </div>
            <div className="bg-gradient-to-r from-red-50 to-red-100 rounded-lg p-4 border border-red-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-lg text-primary-700 font-bold mb-3">
                    Spent This Month
                  </p>
                  <p className="text-2xl font-bold text-green-800">
                    <span>
                      <span className="flex flex-row justify-start items-start">
                        {getCurrencyIcon(currency)}
                        {spent.toLocaleString()}
                      </span>
                    </span>
                  </p>
                </div>
                <span className="material-symbols-outlined text-green-600 text-3xl">
                  <TrendingDown />
                </span>
              </div>
            </div>
            <div className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4 border border-blue-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-lg text-primary-700 font-bold mb-3">
                    Remaining
                  </p>
                  <p className="text-2xl font-bold text-blue-800">
                    <span className="flex flex-row justify-center items-center">
                      {getCurrencyIcon(currency)}
                      {remaining.toLocaleString()}
                    </span>
                  </p>
                </div>
                <span className="material-symbols-outlined text-blue-600 text-3xl">
                  <PiggyBank />
                </span>
              </div>
            </div>
          </div>

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Budget Categories */}
            <div className="space-y-6">
              <div className="w-full flex items-center justify-between">
                <h1 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                  <span className="material-symbols-outlined text-gray-600">
                    <ArrowDownNarrowWide />
                  </span>
                  <span className="font-bold text-2xl text-gray-800">
                    Budget Categories
                  </span>
                </h1>
                <button
                  onClick={() => {
                    setEditedCategories([...categories]);
                    setIsCategoryModalOpen(true);
                  }}
                  className="text-sm text-gray-700 flex items-center gap-2 hover:underline"
                >
                  <SlidersHorizontal size={20} />
                </button>
              </div>

              <div className="space-y-4">
                {categories.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500 mb-4">No categories found</p>
                    <button
                      onClick={() => setIsAddCategoryModalOpen(true)}
                      className="bg-black text-white px-4 py-2 rounded-lg hover:bg-gray-900"
                    >
                      Add First Category
                    </button>
                  </div>
                ) : (
                  categoriesWithLocalValues.map((cat, idx) => {
                    const categorySpent = cat.spent || 0;
                    const categoryLimit = cat.limit || 0;
                    const percent =
                      categoryLimit > 0
                        ? (categorySpent / categoryLimit) * 100
                        : 0;
                    const categoryRemaining = categoryLimit - categorySpent;
                    const isOver = categoryRemaining < 0;

                    const tailwindColors = {
                      "emerald-500": "#10B981",
                      "blue-500": "#3B82F6",
                      "red-500": "#EF4444",
                      "purple-500": "#8B5CF6",
                      "orange-500": "#F97316",
                      "teal-500": "#14B8A6",
                    };

                    const bgColor = tailwindColors[cat.color] || "#E5E7EB";
                    const lightBg = `${bgColor}1A`;

                    return (
                      <div
                        key={idx}
                        className={`rounded-lg p-4 transition-colors duration-200 hover:shadow`}
                        style={{ backgroundColor: lightBg }}
                      >
                        <div className="flex justify-between items-center mb-2">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{
                                backgroundColor: tailwindColors[cat.color],
                              }}
                            ></div>
                            <span className="font-medium text-gray-800">
                              {cat.name}
                            </span>
                            {isOver && (
                              <span className="bg-red-100 text-red-700 text-xs px-2 py-1 rounded-full">
                                Overspent
                              </span>
                            )}
                          </div>
                          <div className="text-right">
                            <p
                              className={`font-bold ${
                                isOver ? "text-red-600" : "text-gray-800"
                              }`}
                            >
                              <span className="flex flex-row items-center justify-center">
                                {getCurrencyIcon2(currency)} {categorySpent} /{" "}
                                {getCurrencyIcon2(currency)}
                                {categoryLimit}
                              </span>
                            </p>
                            <p
                              className={`text-xs ${
                                isOver ? "text-red-600" : "text-green-600"
                              }`}
                            >
                              {isOver
                                ? `$${Math.abs(categoryRemaining)} over budget`
                                : `$${categoryRemaining} remaining`}
                            </p>
                          </div>
                        </div>

                        <input
                          type="range"
                          min={0}
                          max={categoryLimit} // Fixed: max is now exactly the limit
                          value={categorySpent}
                          onChange={(e) =>
                            handleSliderChange(idx, e.target.value)
                          }
                          className="w-full mt-2 accent-current"
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Budget Overview and Alerts */}
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-600">
                  <Donut />
                </span>
                <span>
                  <span className="font-bold text-2xl text-gray-800">
                    Budget Overview
                  </span>
                </span>
              </h2>

              <div className="bg-gray-50 rounded-lg flex flex-col items-center justify-center min-h-[400px]">
                <div className="w-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        dataKey="value"
                        label={({ name, value }) => `${name}: $${value}`}
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => [
                          `$${value.toLocaleString()}`,
                          "Spent",
                        ]}
                        contentStyle={{
                          backgroundColor: "white",
                          border: "1px solid #e2e8f0",
                          borderRadius: "8px",
                          boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                <h1 className="font-semibold text-yellow-800 mb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined">
                    <TriangleAlert />
                  </span>
                  <div>
                    <span className="font-bold text-2xl text-yellow-800">
                      Budget Alerts
                    </span>
                  </div>
                </h1>
                <div className="space-y-2">
                  {budgetAlerts.length === 0 ? (
                    <p className="text-sm text-gray-600">
                      No alerts currently.
                    </p>
                  ) : (
                    budgetAlerts.map((alert, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="text-yellow-700">{alert.message}</span>
                        <span className="text-xs text-yellow-600 bg-yellow-100 px-2 py-1 rounded">
                          {alert.time}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Adjust Budget Modal */}
        {isAdjustModalOpen && (
          <div className="fixed inset-0 z-50 bg-black bg-opacity-30 flex items-center justify-center">
            <div className="bg-white rounded-xl p-6 w-[90%] max-w-md shadow-lg space-y-4">
              <h2 className="text-lg font-semibold text-gray-800">
                Adjust Total Budget
              </h2>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  New Total Budget ($)
                </label>
                <input
                  type="number"
                  value={tempBudget}
                  onChange={(e) => setTempBudget(Number(e.target.value))}
                  min={0}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-600"
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  onClick={() => setIsAdjustModalOpen(false)}
                  className="px-4 py-2 text-sm rounded-md border"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBudgetSubmit}
                  disabled={isUpdating || isCreating}
                  className="px-4 py-2 text-sm bg-black text-white rounded-md disabled:opacity-50"
                >
                  {isUpdating || isCreating ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Category Limits Modal */}
        {isCategoryModalOpen && (
          <div className="fixed inset-0 z-50 bg-black bg-opacity-40 flex items-center justify-center">
            <div className="bg-white p-6 rounded-lg w-[90%] max-w-lg shadow-lg">
              <h3 className="text-lg font-semibold mb-4">
                Adjust Category Limits
              </h3>
              <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                {editedCategories.map((cat, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg"
                  >
                    {/* Category name and input */}
                    <div className="flex-1 space-y-1">
                      <label className="text-sm font-medium text-gray-700 block">
                        {cat.name}
                      </label>
                      <input
                        type="number"
                        className="w-full border border-gray-300 rounded-lg px-3 py-2"
                        value={cat.limit || 0}
                        min={0}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          const updated = [...editedCategories];
                          updated[idx] = {
                            ...updated[idx],
                            limit: isNaN(val) ? 0 : val,
                          };
                          setEditedCategories(updated);
                        }}
                      />
                    </div>

                    {/* Delete button */}
                    <button
                      onClick={() => handleDeleteCategory(cat.name)}
                      disabled={isRemovingCategory}
                      className="flex items-center justify-center w-10 h-10 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                      title="Delete Category"
                    >
                      {isRemovingCategory ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>

              {/* Footer Buttons */}
              <div className="flex justify-end gap-2 pt-4">
                <button
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 text-sm border rounded"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveCategories}
                  disabled={isUpdating}
                  className="px-4 py-2 text-sm bg-black text-white rounded disabled:opacity-50"
                >
                  {isUpdating ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Add Category Modal */}
        {isAddCategoryModalOpen && (
          <div className="fixed inset-0 z-50 bg-black bg-opacity-40 flex items-center justify-center">
            <div className="bg-white p-6 rounded-lg w-[90%] max-w-md shadow-lg space-y-4">
              <h3 className="text-lg font-semibold">Add New Category</h3>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Category Name
                </label>
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-600"
                  placeholder="e.g., Travel"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Budget Limit ($)
                </label>
                <input
                  type="number"
                  value={newCategoryLimit}
                  onChange={(e) => setNewCategoryLimit(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-600"
                  min={1}
                  placeholder="e.g., 500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  onClick={() => {
                    setIsAddCategoryModalOpen(false);
                    setNewCategoryName("");
                    setNewCategoryLimit("");
                  }}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddCategory}
                  disabled={isAddingCategory}
                  className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-900 disabled:opacity-50"
                >
                  {isAddingCategory ? "Adding..." : "Add Category"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Budgets;
