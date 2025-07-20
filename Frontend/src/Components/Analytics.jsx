import { useState } from "react";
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
import { useGetTransactionAnalyticsQuery } from "../Api/transactionApi";
import { getCurrencyIcon } from "../utils/GetCurrency";
import { Plus, Minus, DollarSign, BadgeIndianRupee, Euro } from "lucide-react";
import {useSelector} from "react-redux"

const COLORS = [
  "#8b5cf6",
  "#06b6d4",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
];

export const currencyOptions = [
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

export const getCurrencyIcon2 = (currencyValue) => {
  const option = currencyOptions.find((opt) => opt.value === currencyValue);
  return option?.icon || null; // return null if not found
};

export default function Analytics() {
  const [selectedPeriod, setSelectedPeriod] = useState("30d");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
 const currency = useSelector((state) => state.auth.user.currency);

  // Fetch analytics data using RTK Query
  const {
    data: analyticsData,
    isLoading,
    error,
    refetch,
  } = useGetTransactionAnalyticsQuery(selectedPeriod);

  const periodOptions = [
    { value: "7d", label: "7 days" },
    { value: "30d", label: "30 days" },
    { value: "90d", label: "90 days" },
    { value: "1y", label: "1 year" },
  ];

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f6f6f2] p-4 md:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-lg text-gray-600">
              Loading analytics...
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-[#f6f6f2] p-4 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col items-center justify-center h-64">
            <div className="text-red-600 text-lg font-semibold mb-2">
              Error loading analytics
            </div>
            <p className="text-gray-600 mb-4">
              {error?.data?.message || "Failed to load analytics data"}
            </p>
            <button
              onClick={() => refetch()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // No data state
  if (!analyticsData?.analytics) {
    return (
      <div className="min-h-screen bg-[#f6f6f2] p-4 md:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col items-center justify-center h-64">
            <div className="text-gray-600 text-lg font-semibold mb-2">
              No Data Available
            </div>
            <p className="text-gray-500">
              No analytics data found for the selected period
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { analytics } = analyticsData;

  // Calculate total amounts
  const totalIncome =
    analytics.typeBreakdown?.find((item) => item._id === "income")
      ?.totalAmount || 0;
  const totalExpense =
    analytics.typeBreakdown?.find((item) => item._id === "expense")
      ?.totalAmount || 0;
  const totalTransactions =
    analytics.typeBreakdown?.reduce((sum, item) => sum + item.count, 0) || 0;
  const avgTransactionAmount =
    totalTransactions > 0
      ? (totalIncome + totalExpense) / totalTransactions
      : 0;

  // Prepare chart data
  const categoryChartData =
    analytics.categoryBreakdown?.map((item) => ({
      category: item._id,
      amount: item.totalAmount,
      count: item.count,
      avgAmount: item.avgAmount,
    })) || [];

  const accountChartData =
    analytics.accountBreakdown?.map((item, index) => ({
      account:
        item._id.accountType === "bankAccount" ? "Bank Account" : "Credit Card",
      amount: item.totalAmount,
      count: item.count,
      fill: COLORS[index % COLORS.length],
    })) || [];

  const dailyTrendsData =
    analytics.dailyTrends?.map((item) => ({
      date: new Date(item._id.date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      amount: item.amount,
      type: item._id.type,
    })) || [];

  const handlePeriodChange = (newPeriod) => {
    setSelectedPeriod(newPeriod);
    setIsDropdownOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f6f6f2] p-4 lg:px-10 py-4">
      <div className=" mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div class="relative inline-block pb-1">
              <h1 className="text-3xl font-bold text-gray-900">
                Financial Analytics
              </h1>

              <span class="absolute bottom-[-2px] left-0 w-1/2 h-[4px] bg-blue-600"></span>

              <span class="absolute bottom-0 left-1/2 translate-x-full translate-y-1/2 w-2 h-2 bg-blue-600 rounded-full"></span>
            </div>

            <p className="text-gray-600 mt-3">
              Overview for the last {selectedPeriod}
              {analyticsData.dateRange && (
                <span className="ml-2 text-sm text-gray-500">
                  (
                  {new Date(
                    analyticsData.dateRange.startDate
                  ).toLocaleDateString()}{" "}
                  -{" "}
                  {new Date(
                    analyticsData.dateRange.endDate
                  ).toLocaleDateString()}
                  )
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Custom Select Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center justify-between w-32 px-3 py-2 text-sm bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <span>
                  {
                    periodOptions.find(
                      (option) => option.value === selectedPeriod
                    )?.label
                  }
                </span>
                <svg
                  className="w-4 h-4 ml-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>
              {isDropdownOpen && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg">
                  {periodOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => handlePeriodChange(option.value)}
                      className="block w-full px-3 py-2 text-sm text-left hover:bg-gray-100 focus:outline-none focus:bg-gray-100"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button className="flex items-center px-3 py-2 text-sm bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
              <svg
                className="w-4 h-4 mr-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              Export
            </button>
          </div>
        </div>

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-gradient-to-r from-green-500 to-green-300 text-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium opacity-90">Total Income</p>
                <div className="text-2xl font-bold mt-2 flex flex-row items-start justify-start">
                  {getCurrencyIcon(currency)}
                  {totalIncome.toLocaleString()}
                </div>
                <div className="flex items-center text-sm opacity-90 mt-1">
                  <svg
                    className="w-4 h-4 mr-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 17l9.2-9.2M17 17V7H7"
                    />
                  </svg>
                  Income overview
                </div>
              </div>
              <svg
                className="w-8 h-8 opacity-80"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1"
                />
              </svg>
            </div>
          </div>

          <div className="bg-gradient-to-r from-red-500 to-red-300 text-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium opacity-90">Total Expenses</p>
                <div className="text-2xl font-bold mt-2 flex flex-row justify-start items-start">
                  {getCurrencyIcon(currency)}
                  {totalExpense.toLocaleString()}
                </div>
                <div className="flex items-center text-sm opacity-90 mt-1">
                  <svg
                    className="w-4 h-4 mr-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 11l-3-3m0 6l3-3m-3 3H7"
                    />
                  </svg>
                  Expense overview
                </div>
              </div>
              <svg
                className="w-8 h-8 opacity-80"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            </div>
          </div>

          <div className="bg-gradient-to-r from-blue-500 to-blue-300 text-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium opacity-90">
                  Total Transactions
                </p>
                <div className="text-2xl font-bold mt-2">
                  {totalTransactions}
                </div>
                <div className="flex items-center text-sm opacity-90 mt-1">
                  <svg
                    className="w-4 h-4 mr-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                    />
                  </svg>
                  Total count
                </div>
              </div>
              <svg
                className="w-8 h-8 opacity-80"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                />
              </svg>
            </div>
          </div>

          <div className="bg-gradient-to-r from-purple-500 to-purple-300 text-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium opacity-90">
                  Avg Transaction
                </p>
                <div className="text-2xl font-bold mt-2 flex flex-row justify-start items-start">
                  {getCurrencyIcon(currency)}
                  {avgTransactionAmount.toFixed(0)}
                </div>
                <div className="flex items-center text-sm opacity-90 mt-1">
                  <svg
                    className="w-4 h-4 mr-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 17l9.2-9.2M17 17V7H7"
                    />
                  </svg>
                  Average amount
                </div>
              </div>
              <svg
                className="w-8 h-8 opacity-80"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Category Breakdown */}
          <div className="bg-white rounded-lg shadow-lg border-0 p-6">
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <div className="h-2 w-2 bg-purple-500 rounded-full"></div>
                Spending by Category
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                Breakdown of transactions by category
              </p>
            </div>
            {categoryChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 12 }}
                    stroke="#64748b"
                  />
                  <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "white",
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    }}
                    formatter={(value, name) => [
                      `${value.toLocaleString()}`,
                      name === "amount" ? "Amount" : name,
                    ]}
                  />
                  <Bar dataKey="amount" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-500">
                No category data available
              </div>
            )}
          </div>

          {/* Account Breakdown */}
          <div className="bg-white rounded-lg shadow-lg border-0 p-6">
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <div className="h-2 w-2 bg-cyan-500 rounded-full"></div>
                Account Distribution
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                Transaction distribution across accounts
              </p>
            </div>
            {accountChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={accountChartData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    dataKey="amount"
                    label={({ account, amount }) => `${account}: $${amount}`}
                  >
                    {accountChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [
                      `${value.toLocaleString()}`,
                      "Amount",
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
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-500">
                No account data available
              </div>
            )}
          </div>
        </div>

        {/* Daily Trends and Top Transactions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Daily Trends */}
          <div className="lg:col-span-2 bg-white rounded-lg shadow-lg border-0 p-6">
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <div className="h-2 w-2 bg-green-500 rounded-full"></div>
                Daily Trends
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                Daily transaction trends over time
              </p>
            </div>
            {dailyTrendsData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={dailyTrendsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                    stroke="#64748b"
                  />
                  <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "white",
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    }}
                    formatter={(value) => [
                      `${value.toLocaleString()}`,
                      "Amount",
                    ]}
                  />
                  <Bar dataKey="amount" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-500">
                No daily trends data available
              </div>
            )}
          </div>

          {/* Top Transactions */}
          <div className="bg-white rounded-lg shadow-lg border-0 p-6">
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <div className="h-2 w-2 bg-orange-500 rounded-full"></div>
                Recent Transactions
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                Latest transaction activity
              </p>
            </div>
            <div className="space-y-4">
              {analytics.topTransactions &&
              analytics.topTransactions.length > 0 ? (
                analytics.topTransactions
                  .slice(0, 3)
                  .map((transaction, index) => (
                    <div
                      key={transaction._id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div className="flex-1">
                        <div className="font-medium text-sm text-gray-900">
                          {transaction.name}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {transaction.account}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            {transaction.category}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              transaction.type === "income"
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {transaction.type}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div
                          className={`font-semibold ${
                            transaction.type === "income"
                              ? "text-green-600"
                              : "text-red-600"
                          }`}
                        >
                          <span className="flex flex-row items-center justify-center">
                            {transaction.type === "income" ? (
                              <Plus className="h-4 w-4 mr-2" />
                            ) : (
                              <Minus className="h-4 w-4 mr-2" />
                            )}{" "}
                            {getCurrencyIcon2(currency)} {transaction.amount}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(transaction.date).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ))
              ) : (
                <div className="flex items-center justify-center h-32 text-gray-500">
                  No recent transactions
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
