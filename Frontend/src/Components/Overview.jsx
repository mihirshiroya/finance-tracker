import React from "react";
import { ChevronRight } from "lucide-react";
import DonutChart from "./DonutChart";
import CategoriesChart from "./CategoriesChart";
import { useGetAllTransactionsQuery } from "../Api/transactionApi";
import { useGetBudgetByMonthYearQuery } from "../Api/budgetApi";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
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
import { DollarSign, BadgeIndianRupee, Euro, Plus, Minus } from "lucide-react";
import { getCurrencyIcon } from "../utils/GetCurrency";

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

const Overview = () => {
  const { data, isLoading, isError } = useGetAllTransactionsQuery();
  const transactions = data?.transactions || [];
  const summary = data?.summary || {};
  const totalBalance = useSelector((state) => state.auth.user.totalBalance);
  const navigate = useNavigate();
  const currency = useSelector((state) => state.auth.user.currency);

  // Get current month and year for budget data
  const currentDate = new Date();
  const currentMonth = currentDate.getMonth() + 1;
  const currentYear = currentDate.getFullYear();

  // Fetch budget data for current month
  const {
    data: budgetData,
    isLoading: isBudgetLoading,
    isError: isBudgetError,
  } = useGetBudgetByMonthYearQuery({
    month: currentMonth,
    year: currentYear,
  });

  // Extract budget data with proper fallbacks
  const totalBudget = budgetData?.data?.totalBudget || budgetData?.budget || 0;
  const budgetCategories = budgetData?.data?.categories || [];

  // Calculate total spent from categories
  const totalSpent = budgetCategories.reduce(
    (sum, cat) => sum + (cat.spent || 0),
    0
  );
  const remainingBudget = totalBudget - totalSpent;

  const chartData = budgetCategories.map((category) => ({
    name: category.name,
    value: category.spent || 0,
    fill: getTailwindHexColor(category.color), // convert tailwind color to hex
  }));

  return (
    <div className="h-full w-full flex flex-col items-center justify-start bg-[#f6f6f2] p-4 lg:px-10 py-4 space-y-6">
      {/* Header */}
      <div className="w-full">
        <div class="relative inline-block pb-1">
          <h1 className="font-extrabold text-4xl">Overview</h1>

          <span class="absolute bottom-[-2px] left-0 w-1/2 h-[4px] bg-blue-600"></span>

          <span class="absolute bottom-0 left-1/2 translate-x-full translate-y-1/2 w-2 h-2 bg-blue-600 rounded-full"></span>
        </div>
      </div>

      {/* Cards Container */}
      <div className="w-full flex flex-col md:flex-row gap-4">
        <div
          className="
    p-6 
    bg-yellow-300 
    border-4 border-black 
   
    hover:translate-x-[4px] hover:translate-y-[4px] 
    transition-all duration-200 
    rounded-tr-2xl
    rounded-bl-2xl
    w-full md:w-1/3
  "
        >
          <h4 className="text-black mb-4 text-lg font-semibold">
            Current Balance
          </h4>
          <h1 className="text-black text-4xl font-extrabold">
            <span className="flex flex-row items-start gap-1">
              {getCurrencyIcon(currency)} {totalBalance}
            </span>
          </h1>
        </div>

        <div className="  p-6 
    bg-white
    border-4 border-black 
   
    hover:translate-x-[4px] hover:translate-y-[4px] 
    transition-all duration-200 
    rounded-tr-2xl
    rounded-bl-2xl
    w-full md:w-1/3">
          <h4 className="text-black mb-4">Income</h4>
          <h1 className="text-black text-4xl font-extrabold">
            <span className="flex flex-row items-start">
              {getCurrencyIcon(currency)} {summary.totalIncome}
            </span>
          </h1>
        </div>
        <div className="  p-6 
    bg-white
    border-4 border-black 
   
    hover:translate-x-[4px] hover:translate-y-[4px] 
    transition-all duration-200 
    rounded-tr-2xl
    rounded-bl-2xl
    w-full md:w-1/3">
          <h4 className="text-black mb-4">Expenses</h4>
          <h1 className="text-black text-4xl font-extrabold">
            <span className="flex flex-row items-start">
              {getCurrencyIcon(currency)} {summary.totalExpense}
            </span>
          </h1>
        </div>
      </div>

      {/* Main Grid Layout */}
      <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Budgets */}
        <div className="flex flex-col w-full bg-white rounded-t-lg px-6 py-8 space-y-4">
          <div className="flex justify-between items-center">
            <h1 className="font-bold text-xl">Budgets</h1>
            <div className="flex items-center gap-1 cursor-pointer">
              <button
                className="flex flex-row items-center justify-center"
                onClick={() => navigate("/budgets")}
              >
                <span className="font-extralight">View More</span>
                <ChevronRight className="w-4 h-4 text-black" />
              </button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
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

            <div className="grid grid-cols-1 w-full gap-4">
              {isBudgetLoading ? (
                <div className="flex items-center justify-center py-8">
                  <p className="text-gray-500">Loading budget data...</p>
                </div>
              ) : isBudgetError || budgetCategories.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <p className="text-gray-500 mb-4">No budget data found</p>
                  <button
                    onClick={() => navigate("/budgets")}
                    className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 text-sm"
                  >
                    Create Budget
                  </button>
                </div>
              ) : (
                budgetCategories.slice(0, 4).map((category, idx) => {
                  const spent = category.spent || 0;
                  const limit = category.limit || 0;
                  const percentage = limit > 0 ? (spent / limit) * 100 : 0;
                  const isOverBudget = spent > limit;

                  // Color mapping for different categories
                  const colorMap = {
                    "emerald-500": "border-emerald-600",
                    "blue-500": "border-blue-600",
                    "red-500": "border-red-600",
                    "purple-500": "border-purple-600",
                    "orange-500": "border-orange-600",
                    "teal-500": "border-teal-600",
                    "cyan-500": "border-cyan-400",
                    "gray-500": "border-gray-700",
                  };

                  const borderColor =
                    colorMap[category.color] || "border-gray-400";

                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-between pl-3 py-3 rounded-md bg-[#f8f5f0] border-l-4 ${borderColor}`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <p className="text-sm text-gray-600">
                            {category.name}
                          </p>
                          {isOverBudget && (
                            <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">
                              Over
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <p
                            className={`font-bold ${
                              isOverBudget ? "text-red-600" : "text-black"
                            }`}
                          >
                            <div className="flex flex-row justify-center items-center">
                              {getCurrencyIcon(currency)} {spent.toFixed(2)}
                            </div>
                          </p>
                        </div>
                        {/* Progress bar */}
                        <div className="w-full bg-gray-200 rounded-full h-1.5 mt-2">
                          <div
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              isOverBudget
                                ? "bg-red-500"
                                : percentage > 80
                                ? "bg-yellow-500"
                                : "bg-green-500"
                            }`}
                            style={{
                              width: `${Math.min(percentage, 100)}%`,
                            }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Transactions */}
        <div className="flex flex-col w-full bg-white rounded-t-lg px-6 py-8 space-y-6">
          <div className="flex justify-between items-center">
            <h1 className="font-bold text-xl">Recent Transactions</h1>
            <div className="flex items-center gap-1 cursor-pointer">
              <button
                className="flex flex-row items-center justify-center"
                onClick={() => navigate("/transactions")}
              >
                <span className="font-extralight">View More</span>
                <ChevronRight className="w-4 h-4 text-black" />
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {isLoading && <p>Loading transactions...</p>}
            {isError && (
              <p className="text-red-500">Failed to load transactions.</p>
            )}
            {!isLoading && !isError && transactions.length === 0 && (
              <p>No transactions found.</p>
            )}

            {!isLoading &&
              !isError &&
              transactions.slice(0, 5).map((txn) => (
                <div
                  key={txn._id}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center">
                    <img
                      src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSUepaBdMZtoy5GmiKF_v1vkRbwo3MgxAiIwcaztDaqiYwLdV58jhq19hUX00btfdkBUF8&usqp=CAU"
                      alt="Transaction Icon"
                      className="h-12 w-12 rounded-full object-cover mr-4"
                    />
                    <div>
                      <h1 className="font-bold text-xl">{txn.name}</h1>
                      <p className="text-sm text-gray-500">{txn.category}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <h1
                      className={`text-xl font-bold mb-1 ${
                        txn.type === "income"
                          ? "text-emerald-600"
                          : "text-red-500"
                      }`}
                    >
                      <span className="flex flex-row items-center justify-between">
                        <div className="flex flex-row items-center">
                          {txn.type === "income" ? (
                            <Plus className="w-4 h-4 mr-1" />
                          ) : (
                            <Minus className="w-4 h-4 mr-1" />
                          )}
                          {getCurrencyIcon(currency)}
                        </div>
                        <div>{txn.amount.toFixed(2)}</div>
                      </span>
                    </h1>
                    <h1 className="text-sm text-gray-500">
                      {new Date(txn.date).toLocaleDateString()}
                    </h1>
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Recurring Bills */}
        {/* <div className="flex flex-col w-full bg-white rounded-lg px-6 py-8 space-y-4">
          <div className="flex justify-between items-center">
            <h1 className="font-bold text-xl">Recurring Bills</h1>
            <div className="flex items-center gap-1 cursor-pointer">
              <span className="font-extralight">See Details</span>
              <ChevronRight className="w-4 h-4 text-black" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {[
              { label: "Paid Bills", amount: "$190.00", color: "border-teal-600" },
              { label: "Total Upcoming", amount: "$194.98", color: "border-cyan-400" },
              { label: "Due Soon", amount: "$59.98", color: "border-gray-700" },
            ].map((item, idx) => (
              <div
                key={idx}
                className={`flex items-center pl-3 py-3 rounded-md bg-[#f8f5f0] border-l-4 ${item.color}`}
              >
                <div className="w-full flex justify-between pr-6">
                  <p className="text-gray-600 text-lg">{item.label}</p>
                  <p className="font-bold text-black">{item.amount}</p>
                </div>
              </div>
            ))}
          </div>
        </div> */}
      </div>
    </div>
  );
};

export default Overview;
