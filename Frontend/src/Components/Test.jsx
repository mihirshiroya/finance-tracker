import React from "react";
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
} from "lucide-react";
import { useState, useEffect } from "react";
import CategoriesChart from "./CategoriesChart";

const Budgets = () => {
  const [totalBudget, setTotalBudget] = useState(2500);
  const [spent, setSpent] = useState(0);

  const remaining = totalBudget - spent;

  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [tempBudget, setTempBudget] = useState(totalBudget);
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryLimit, setNewCategoryLimit] = useState("");

  const handleSliderChange = (index, value) => {
    const updated = [...categories];
    updated[index].spent = parseInt(value);
    setCategories(updated);
  };

  const handleModalSave = () => {
    const totalLimit = editedCategories.reduce(
      (sum, cat) => sum + cat.limit,
      0
    );
    if (totalLimit > totalBudget) {
      alert("Total category limits exceed total budget.");
      return;
    }
    setCategories(editedCategories);
    setIsCategoryModalOpen(false);
  };

  const initialCategories = [
    {
      id: 1,
      name: "Food & Dining",
      color: "emerald-500",
      spent: 620,
      limit: 800,
    },
    {
      id: 2,
      name: "Transportation",
      color: "blue-500",
      spent: 180,
      limit: 300,
    },
    { id: 3, name: "Utilities", color: "red-500", spent: 275, limit: 250 },
    {
      id: 4,
      name: "Entertainment",
      color: "purple-500",
      spent: 142,
      limit: 200,
    },
    { id: 5, name: "Shopping", color: "orange-500", spent: 95, limit: 150 },
    { id: 6, name: "Healthcare", color: "teal-500", spent: 85, limit: 200 },
  ];

  const [categories, setCategories] = useState(initialCategories);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editedCategories, setEditedCategories] = useState(categories);

  const handleBudgetSubmit = () => {
    setTotalBudget(tempBudget);
    setIsAdjustModalOpen(false);
  };

  const handleSaveCategories = () => {
    const newTotal = editedCategories.reduce((sum, c) => sum + c.limit, 0);
    if (newTotal > totalBudget) {
      alert("Total of all category limits cannot exceed total budget.");
      return;
    }
    setCategories(editedCategories);
    setIsCategoryModalOpen(false);
  };

  const getRandomColor = () => {
    const colors = ["emerald", "blue", "red", "purple", "orange", "teal"];
    return `${colors[Math.floor(Math.random() * colors.length)]}-500`;
  };

  const handleAddCategory = () => {
    const parsedLimit = parseInt(newCategoryLimit);

    if (!newCategoryName.trim() || !newCategoryLimit || parsedLimit <= 0) {
      alert("Please enter a valid name and limit.");
      return;
    }

    // Calculate the total current limits + new one
    const currentTotalLimits = categories.reduce(
      (sum, cat) => sum + cat.limit,
      0
    );
    const newTotal = currentTotalLimits + parsedLimit;

    if (newTotal > totalBudget) {
      alert("Adding this category will exceed your total budget.");
      return;
    }

    const newCategory = {
      id: categories.length + 1,
      name: newCategoryName.trim(),
      color: getRandomColor(),
      spent: 0,
      limit: parsedLimit,
    };

    setCategories([...categories, newCategory]);
    setNewCategoryName("");
    setNewCategoryLimit("");
    setIsAddCategoryModalOpen(false);
  };

  useEffect(() => {
    const totalSpent = categories.reduce((sum, cat) => sum + cat.spent, 0);
    setSpent(totalSpent);
  }, [categories]);

  const getBudgetAlerts = () => {
    const alerts = [];

    categories.forEach((cat) => {
      const percentUsed = (cat.spent / cat.limit) * 100;

      if (percentUsed > 100) {
        alerts.push({
          message: `${cat.name} budget overspent by $${(
            cat.spent - cat.limit
          ).toFixed(2)}`,
          time: "Now", // Optionally use a timestamp
        });
      } else if (percentUsed >= 80) {
        alerts.push({
          message: `${cat.name} budget ${Math.floor(percentUsed)}% used`,
          time: "Now", // You can make this dynamic later
        });
      } else if (percentUsed == 100) {
        alerts.push({
          message: `${cat.name} Budget Limit is Over}`,
          time: "Now", // Optionally use a timestamp
        });
      }
    });

    return alerts;
  };

  return (
    <div>
      <div className="w-full bg-transparent p-4 lg:px-8 py-4 space-y-6">
        <div className="bg-transparent rounded-lg">
          <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
            {/* Icon + Title */}
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary-600 text-2xl">
                <ChartNoAxesColumnDecreasing />
              </span>
              <h1 className="font-bold text-2xl text-gray-800">Budgets</h1>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2 sm:gap-3 md:gap-4 items-center">
              {/* Adjust Budgets */}
              <button
                onClick={() => setIsAdjustModalOpen(true)}
                className="flex items-center justify-center gap-2 bg-white text-black border border-black px-4 py-3 rounded-lg transition duration-200"
              >
                <span className="material-symbols-outlined">
                  <SlidersHorizontal />
                </span>
                <span className="hidden sm:inline">Adjust Budgets</span>
              </button>

              {/* Export Report */}
              <button
                onClick={() => setIsAdjustModalOpen(true)}
                className="flex items-center justify-center gap-2 bg-white text-black border border-black px-4 py-3 rounded-lg transition duration-200"
              >
                <span className="material-symbols-outlined">
                  <Download />
                </span>
                <span className="hidden sm:inline">Export Report</span>
              </button>

              {/* Add Category */}
              <button
                onClick={() => setIsAddCategoryModalOpen(true)}
                className="bg-black text-white px-4 py-3 rounded-lg hover:bg-gray-900 transition duration-200 flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-sm">
                  <Plus />
                </span>
                <span className="hidden sm:inline">Add Category</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <div className="bg-gradient-to-r from-green-50 to-green-100 rounded-lg p-4 border border-green-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-primary-700 font-medium">
                    Total Budget
                  </p>
                  <p className="text-2xl font-bold text-primary-800">
                    ${totalBudget.toLocaleString()}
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
                  <p className="text-sm text-green-700 font-medium">
                    Spent This Month
                  </p>
                  <p className="text-2xl font-bold text-green-800">
                    ${spent.toLocaleString()}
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
                  <p className="text-sm text-blue-700 font-medium">Remaining</p>
                  <p className="text-2xl font-bold text-blue-800">
                    ${remaining.toLocaleString()}
                  </p>
                </div>
                <span className="material-symbols-outlined text-blue-600 text-3xl">
                  <PiggyBank />
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div className="w-full flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary-600">
                    <ArrowDownNarrowWide />
                  </span>
                  Budget Categories
                </h2>
                <button
                  onClick={() => {
                    setEditedCategories([...categories]);
                    setIsCategoryModalOpen(true);
                  }}
                  className="text-sm text-gray-700 flex items-center gap-2 hover:underline"
                >
                  <SlidersHorizontal size={16} />
                </button>
              </div>

              <div className="space-y-4">
                {categories.map((cat, idx) => {
                  const percent = (cat.spent / cat.limit) * 100;
                  const remaining = cat.limit - cat.spent;
                  const isOver = remaining < 0;              

                  // Use Tailwind's color to RGB map (you can extend this list)
                  const tailwindColors = {
                    "emerald-500": "#10B981",
                    "blue-500": "#3B82F6",
                    "red-500": "#EF4444",
                    "purple-500": "#8B5CF6",
                    "orange-500": "#F97316",
                    "teal-500": "#14B8A6",
                  };

                  const bgColor = tailwindColors[cat.color] || "#E5E7EB"; // fallback to gray-200
                  const lightBg = `${bgColor}1A`; // Add opacity for lighter background (hex 10% = 1A)

                  return (
                    <div
                      key={idx}
                      className={`rounded-lg p-4 transition-colors duration-200  hover:shadow`}   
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
                            ${cat.spent} / ${cat.limit}
                          </p>
                          <p
                            className={`text-xs ${
                              isOver ? "text-red-600" : "text-green-600"
                            }`}
                          >
                            {isOver
                              ? `$${Math.abs(remaining)} over budget`
                              : `$${remaining} remaining`}
                          </p>  
                        </div>  
                      </div>  

                      {/* Slider to update spent */}  
                      <input  
                        type="range"
                        min={0}  
                        max={cat.limit}  
                        value={cat.spent}  
                        onChange={(e) =>  
                          handleSliderChange(idx, e.target.value)  
                        }  
                        className="w-full mt-2 accent-current"  
                      />  
                    </div>  
                  );  
                })}  
              </div>  
            </div>  
  
            <div className="space-y-6">  
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-600">
                  <Donut />
                </span>
                Budget Overview
              </h2>

              <div className="bg-gray-50 rounded-lg flex flex-col items-center justify-center min-h-[400px]">
                <CategoriesChart
                  categories={categories}
                  totalBudget={totalBudget}
                />
              </div>

              <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200">
                <h3 className="font-semibold text-yellow-800 mb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined">
                    <TriangleAlert />
                  </span>
                  Budget Alerts
                </h3>
                <div className="space-y-2">
                  {getBudgetAlerts().length === 0 ? (
                    <p className="text-sm text-gray-600">
                      No alerts currently.
                    </p>
                  ) : (
                    getBudgetAlerts().map((alert, idx) => (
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
                  className="px-4 py-2 text-sm bg-black text-white rounded-md"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
        {isCategoryModalOpen && (
          <div className="fixed inset-0 z-50 bg-black bg-opacity-40 flex items-center justify-center">
            <div className="bg-white p-6 rounded-lg w-[90%] max-w-lg shadow-lg">
              <h3 className="text-lg font-semibold mb-4">
                Adjust Category Limits
              </h3>
              <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                {editedCategories.map((cat, idx) => (
                  <div key={idx} className="space-y-1">
                    <label className="text-sm font-medium text-gray-700 block">
                      {cat.name}
                    </label>
                    <input
                      type="number"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2"
                      value={cat.limit}
                      min={0}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        const updated = [...editedCategories];
                        updated[idx].limit = isNaN(val) ? 0 : val;
                        setEditedCategories(updated);
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <button
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 text-sm border rounded"
                >
                  Cancel
                </button>
                <button
                  onClick={handleModalSave}
                  className="px-4 py-2 text-sm bg-black text-white rounded"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {isAddCategoryModalOpen && (
          <div className="fixed inset-0 z-50 bg-black bg-opacity-40 flex items-center justify-center">
            <div className="bg-white p-6 rounded-lg w-[90%] max-w-md shadow-lg space-y-4">
              <h3 className="text-lg font-semibold">Add New Category</h3>

              <div className="space-y-2">
                <label className="block text-sm text-gray-700">
                  Category Name
                </label>
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2"
                  placeholder="e.g., Travel"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm text-gray-700">
                  Budget Limit ($)
                </label>
                <input
                  type="number"
                  value={newCategoryLimit}
                  onChange={(e) => setNewCategoryLimit(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2"
                  min={1}
                  placeholder="e.g., 500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  onClick={() => setIsAddCategoryModalOpen(false)}
                  className="px-4 py-2 text-sm border rounded"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddCategory}
                  className="px-4 py-2 text-sm bg-black text-white rounded"
                >
                  Add Category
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
