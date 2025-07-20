// CategoriesChart.jsx
import React from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { getCurrencyIcon } from "../utils/GetCurrency";
import { DollarSign, BadgeIndianRupee, Euro } from "lucide-react";
import { useSelector } from "react-redux";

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

export const getCurrencyIcon2 = (currencyValue) => {
  const option = currencyOptions.find((opt) => opt.value === currencyValue);
  return option?.icon || null; // return null if not found
};


const CategoriesChart = ({ categories, totalBudget }) => {
  const totalSpent = categories.reduce((sum, c) => sum + c.spent, 0);
  const unused = Math.max(totalBudget - totalSpent, 0);
   const currency = useSelector((state) => state.auth.user.currency);
  const chartData = [
    ...categories.map((c) => ({
      name: c.name,
      value: c.spent,
      color: tailwindToHex(c.color),
    })),
    {
      name: "Unused",
      value: unused,
      color: "#E5E7EB", // light gray
    },
  ];

  return (
    <div className="relative w-full mx-auto text-black h-full">
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={70}
            outerRadius={100}
            paddingAngle={1}
            dataKey="value"
            stroke="none"
            label={({ name, percent }) =>
              percent > 0.05 ? `${name}: ${(percent * 100).toFixed(0)}%` : ""
            }
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value, name) => [`$${value}`, name]}
            contentStyle={{ fontSize: "14px" }}
          />
        </PieChart>
      </ResponsiveContainer>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <p className="text-2xl font-bold text-gray-800">
          <span className="flex flex-row items-center justify-center">
             {getCurrencyIcon2(currency)}    {totalSpent}
          </span>
          </p>
        <p className="text-sm text-gray-500"><span className="flex flex-row items-center justify-center">
        of   {getCurrencyIcon2(currency)}  {totalBudget} used
          </span> </p>
        <p className="text-xs text-gray-400">
          {((totalSpent / totalBudget) * 100).toFixed(1)}% of budget
        </p>
      </div>
    </div>
  );
};

// Convert tailwind-like color (e.g. 'emerald-500') to hex
const tailwindToHex = (colorName) => {
  const colorMap = {
    "emerald-500": "#10B981",
    "blue-500": "#3B82F6",
    "red-500": "#EF4444",
    "purple-500": "#8B5CF6",
    "orange-500": "#F97316",
    "teal-500": "#14B8A6",
  };
  return colorMap[colorName] || "#000000"; // fallback to black
};

export default CategoriesChart;
