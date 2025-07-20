import React from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip
} from "recharts";

const data = [
  { name: "Gift", value: 100, color: "#A5DEE4" },
  { name: "Laptop", value: 150, color: "#F3D1B0" },
  { name: "Concert", value: 80, color: "#595662" },
  { name: "Savings", value: 8, color: "#23867A" },
];

const innerText = {
  amount: "$338",
  limit: "$975"
};

const DonutChart = () => {
  return (
    <div className="relative w-full max-w-xs mx-auto text-black">
      <ResponsiveContainer width="100%" height={250}>
        <PieChart
          margin={{ top: 20, right: 20, bottom: 20, left: 20 }} // reduces default padding
        >
          <Pie
            data={data}
            cx="50%" // centers the chart horizontally
            cy="50%" // centers the chart vertically
            innerRadius={80}
            outerRadius={100}
            paddingAngle={2}
            dataKey="value"
            stroke="none"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value, name) => [`$${value}`, name]}
            contentStyle={{ fontSize: "14px" }}
          />
        </PieChart>
      </ResponsiveContainer>

      {/* Centered inner text */}
      <div className="absolute top-[50%] left-[50%] transform -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
        <h2 className="text-2xl font-bold">{innerText.amount}</h2>
        <p className="text-sm text-gray-500">of {innerText.limit} limit</p>
      </div>
    </div>
  );
};

export default DonutChart;
