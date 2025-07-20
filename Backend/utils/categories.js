const getDefaultCategories = () => {
  return [
    {
      name: "Food & Dining",
      color: "emerald-500",
      limit: 0,
      spent: 0
    },
    {
      name: "Transportation",
      color: "blue-500",
      limit: 0,
      spent: 0
    },
    {
      name: "Utilities",
      color: "red-500",
      limit: 0,
      spent: 0
    },
    {
      name: "Entertainment",
      color: "purple-500",
      limit: 0,
      spent: 0
    },
    {
      name: "Shopping",
      color: "orange-500",
      limit: 0,
      spent: 0
    },
    {
      name: "Healthcare",
      color: "teal-500",
      limit: 0,
      spent: 0
    },
    {
      name: "Education",
      color: "blue-500",
      limit: 0,
      spent: 0
    },
    {
      name: "Personal Care",
      color: "red-500",
      limit: 0,
      spent: 0
    }
  ];
};

const getRandomColor = () => {
  const colors = [
    "emerald-500", "blue-500", "red-500", "purple-500", 
    "orange-500", "teal-500", "indigo-500", "pink-500",
    "yellow-500", "green-500", "cyan-500", "violet-500"
  ];
  return colors[Math.floor(Math.random() * colors.length)];
};

module.exports = { getDefaultCategories, getRandomColor };