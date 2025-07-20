import React from "react";
import {
  ReceiptText,
  CalendarDays,
  Clock,
  Bell,
  Pencil,
  Trash,
  Plus,
  Calendar,
  History,
  Receipt
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";

const Modal = ({ title, bill, setBill, onClose, onSave }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-40 flex justify-center items-center">
      <div className="bg-white w-full max-w-md rounded-xl p-6 shadow-xl">
        <h2 className="text-xl font-bold mb-4">{title}</h2>
        <div className="space-y-4">
          <input
            type="text"
            value={bill.name}
            onChange={(e) => setBill({ ...bill, name: e.target.value })}
            className="w-full border px-4 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Bill Name"
          />
          <input
            type="number"
            value={bill.amount.toString().replace("$", "").replace(",", "")}
            onChange={(e) => setBill({ ...bill, amount: e.target.value })}
            className="w-full border px-4 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Amount"
          />
          <input
            type="date"
            value={bill.nextDue}
            onChange={(e) => setBill({ ...bill, nextDue: e.target.value })}
            className="w-full border px-4 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={bill.category}
            onChange={(e) => setBill({ ...bill, category: e.target.value })}
            className="w-full border px-4 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option>Subscriptions</option>
            <option>Utilities</option>
            <option>Rent</option>
            <option>Loan EMIs</option>
          </select>
          <select
            value={bill.frequency}
            onChange={(e) => setBill({ ...bill, frequency: e.target.value })}
            className="w-full border px-4 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option>Monthly</option>
            <option>Weekly</option>
            <option>Quarterly</option>
            <option>Yearly</option>
          </select>
          <select
            value={bill.status}
            onChange={(e) => setBill({ ...bill, status: e.target.value })}
            className="w-full border px-4 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option>Upcoming</option>
            <option>Due Soon</option>
            <option>Paid</option>
            <option>Overdue</option>
          </select>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={bill.autoPay}
              onChange={(e) => setBill({ ...bill, autoPay: e.target.checked })}
              className="w-4 h-4"
            />
            <label className="text-sm text-gray-600">Auto-Pay Enabled</label>
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

export const RecurringBills = () => {
  const categoryColors = {
    Subscriptions: "bg-red-100 text-red-800",
    Utilities: "bg-yellow-100 text-yellow-800",
    Rent: "bg-blue-100 text-blue-800",
    "Loan EMIs": "bg-purple-100 text-purple-800",
  };

  const getCurrentDate = () => {
    const now = new Date();
    return now.toISOString().split("T")[0];
  };

  const getEndOfMonth = () => {
    const now = new Date();
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return endOfMonth.toISOString().split("T")[0];
  };

  const getPreviousMonth = () => {
    const now = new Date();
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return prevMonth;
  };

  const getDaysUntilDate = (dateString) => {
    const today = new Date();
    const targetDate = new Date(dateString);
    const diffTime = targetDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getNextDueDate = (frequency, currentDate) => {
    const date = new Date(currentDate);
    switch (frequency) {
      case "Weekly":
        date.setDate(date.getDate() + 7);
        break;
      case "Monthly":
        date.setMonth(date.getMonth() + 1);
        break;
      case "Quarterly":
        date.setMonth(date.getMonth() + 3);
        break;
      case "Yearly":
        date.setFullYear(date.getFullYear() + 1);
        break;
      default:
        date.setMonth(date.getMonth() + 1);
    }
    return date.toISOString().split("T")[0];
  };

  const [showAddModal, setShowAddModal] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("All Categories");
  const [newBill, setNewBill] = useState({
    name: "",
    amount: "",
    frequency: "Monthly",
    nextDue: "",
    category: "Subscriptions",
    status: "Upcoming",
    autoPay: false,
  });

  // Initialize with current month data
  const initialBills = [
    {
      id: 1,
      name: "Netflix Subscription",
      amount: "$15.99",
      frequency: "Monthly",
      nextDue: "2025-07-15",
      category: "Subscriptions",
      status: "Upcoming",
      autoPay: true,
      categoryColor: "bg-red-100 text-red-800",
      lastPaid: null,
    },
    {
      id: 2,
      name: "Electricity Bill",
      amount: "$89.50",
      frequency: "Monthly",
      nextDue: "2025-07-05",
      category: "Utilities",
      status: "Due Soon",
      autoPay: false,
      categoryColor: "bg-yellow-100 text-yellow-800",
      lastPaid: null,
    },
    {
      id: 3,
      name: "Rent Payment",
      amount: "$1,200.00",
      frequency: "Monthly",
      nextDue: "2025-07-01",
      category: "Rent",
      status: "Overdue",
      autoPay: true,
      categoryColor: "bg-blue-100 text-blue-800",
      lastPaid: null,
    },
    {
      id: 4,
      name: "Internet Bill",
      amount: "$59.99",
      frequency: "Monthly",
      nextDue: "2025-07-10",
      category: "Utilities",
      status: "Upcoming",
      autoPay: true,
      categoryColor: "bg-yellow-100 text-yellow-800",
      lastPaid: null,
    },
    {
      id: 5,
      name: "Car Loan EMI",
      amount: "$425.00",
      frequency: "Monthly",
      nextDue: "2025-07-20",
      category: "Loan EMIs",
      status: "Upcoming",
      autoPay: false,
      categoryColor: "bg-purple-100 text-purple-800",
      lastPaid: null,
    },
  ];

  // Payment history with recent data
  const initialPaymentHistory = [
    {
      id: 1,
      name: "Netflix Subscription",
      amount: "$15.99",
      date: "2025-06-15",
      status: "Paid",
      category: "Subscriptions",
      paymentType: "Manual",
    },
    {
      id: 2,
      name: "Electricity Bill",
      amount: "$92.30",
      date: "2025-06-18",
      status: "Paid",
      category: "Utilities",
      paymentType: "Manual",
    },
    {
      id: 3,
      name: "Rent Payment",
      amount: "$1,200.00",
      date: "2025-06-01",
      status: "Paid",
      category: "Rent",
      paymentType: "Auto-Pay",
    },
    {
      id: 4,
      name: "Internet Bill",
      amount: "$59.99",
      date: "2025-06-10",
      status: "Paid",
      category: "Utilities",
      paymentType: "Auto-Pay",
    },
    {
      id: 5,
      name: "Car Loan EMI",
      amount: "$425.00",
      date: "2025-06-20",
      status: "Paid",
      category: "Loan EMIs",
      paymentType: "Manual",
    },
  ];

  const [bills, setBills] = useState(initialBills);
  const [paymentHistory, setPaymentHistory] = useState(initialPaymentHistory);
  const [showModal, setShowModal] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);
  const [notifications, setNotifications] = useState([]);

  // Auto-pay functionality
const processAutoPay = (bill) => {
  const today = getCurrentDate();

  // Avoid duplicate auto-pays for the same day
  if (bill.lastPaid === today) return;

  const paymentRecord = {
    id: Date.now(),
    name: bill.name,
    amount: bill.amount,
    date: today,
    status: "Paid",
    category: bill.category,
    paymentType: "Auto-Pay",
  };

  setPaymentHistory(prev => [paymentRecord, ...prev]);

  const nextDue = getNextDueDate(bill.frequency, bill.nextDue);

  setBills(prev => prev.map(b =>
    b.id === bill.id
      ? {
          ...b,
          status: "Paid",        // 🔥 ensure status updates
          nextDue: nextDue,
          lastPaid: today        // 🔥 mark it as paid today
        }
      : b
  ));

  setNotifications(prev => [
    ...prev,
    {
      id: Date.now(),
      message: `Auto-pay processed for ${bill.name} - ${bill.amount}`,
      type: "success",
      timestamp: new Date().toISOString()
    }
  ]);
};


  // Update bill status and handle auto-pay
useEffect(() => {
  const updateBillStatus = () => {
    const today = getCurrentDate();

    setBills(prevBills =>
      prevBills.map(bill => {
        const daysUntil = getDaysUntilDate(bill.nextDue);

        // Prevent duplicate auto-payments
        if (daysUntil < 0 && bill.autoPay && bill.lastPaid !== today) {
          processAutoPay(bill);
          return { ...bill, status: "Paid", lastPaid: today };
        }

        let newStatus = bill.status;
        if (bill.status !== "Paid") {
          if (daysUntil < 0) newStatus = "Overdue";
          else if (daysUntil <= 5) newStatus = "Due Soon";
          else newStatus = "Upcoming";
        }

        return { ...bill, status: newStatus };
      })
    );
  };

  updateBillStatus();
  const interval = setInterval(updateBillStatus, 60000);
  return () => clearInterval(interval);
}, []);


  // Calculate totals - only include unpaid bills
  const calculatedTotals = useMemo(() => {
    const paidBills = paymentHistory
      .filter((payment) => {
        const paymentDate = new Date(payment.date);
        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();
        return (
          paymentDate.getMonth() === currentMonth &&
          paymentDate.getFullYear() === currentYear
        );
      })
      .reduce((total, payment) => {
        return (
          total + parseFloat(payment.amount.replace("$", "").replace(",", ""))
        );
      }, 0);

    const endOfMonth = getEndOfMonth();
    const upcomingBills = bills
      .filter((bill) => bill.nextDue <= endOfMonth && bill.status !== "Paid")
      .reduce((total, bill) => {
        return (
          total + parseFloat(bill.amount.replace("$", "").replace(",", ""))
        );
      }, 0);

    const dueSoonBills = bills
      .filter(
        (bill) => getDaysUntilDate(bill.nextDue) <= 5 && bill.status !== "Paid"
      )
      .reduce((total, bill) => {
        return (
          total + parseFloat(bill.amount.replace("$", "").replace(",", ""))
        );
      }, 0);

    return {
      paid: paidBills,
      upcoming: upcomingBills,
      dueSoon: dueSoonBills,
    };
  }, [bills, paymentHistory]);

  // Calculate dynamic spending trends
  const spendingTrends = useMemo(() => {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const previousMonth = new Date().getMonth() - 1;
    const previousYear = previousMonth < 0 ? currentYear - 1 : currentYear;
    const prevMonth = previousMonth < 0 ? 11 : previousMonth;

    // Calculate current month spending by category (from payment history)
    const currentMonthSpending = {};
    paymentHistory
      .filter((payment) => {
        const paymentDate = new Date(payment.date);
        return (
          paymentDate.getMonth() === currentMonth &&
          paymentDate.getFullYear() === currentYear
        );
      })
      .forEach((payment) => {
        const amount = parseFloat(
          payment.amount.replace("$", "").replace(",", "")
        );
        if (currentMonthSpending[payment.category]) {
          currentMonthSpending[payment.category] += amount;
        } else {
          currentMonthSpending[payment.category] = amount;
        }
      });

    // Calculate previous month spending by category
    const previousMonthSpending = {};
    paymentHistory
      .filter((payment) => {
        const paymentDate = new Date(payment.date);
        return (
          paymentDate.getMonth() === prevMonth &&
          paymentDate.getFullYear() === previousYear
        );
      })
      .forEach((payment) => {
        const amount = parseFloat(
          payment.amount.replace("$", "").replace(",", "")
        );
        if (previousMonthSpending[payment.category]) {
          previousMonthSpending[payment.category] += amount;
        } else {
          previousMonthSpending[payment.category] = amount;
        }
      });

    // Get all unique categories
    const allCategories = new Set([
      ...Object.keys(currentMonthSpending),
      ...Object.keys(previousMonthSpending),
    ]);

    // Calculate trends for each category
    return Array.from(allCategories)
      .map((category) => {
        const currentAmount = currentMonthSpending[category] || 0;
        const previousAmount = previousMonthSpending[category] || 0;

        let change = 0;
        let trend = "stable";

        if (previousAmount > 0) {
          change = ((currentAmount - previousAmount) / previousAmount) * 100;
          trend = change > 5 ? "up" : change < -5 ? "down" : "stable";
        } else if (currentAmount > 0) {
          change = 100;
          trend = "up";
        }

        return {
          category,
          amount: `$${currentAmount.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`,
          change:
            change === 0
              ? "0%"
              : change > 0
              ? `+${change.toFixed(1)}%`
              : `${change.toFixed(1)}%`,
          trend: trend,
        };
      })
      .filter(
        (trend) =>
          parseFloat(trend.amount.replace("$", "").replace(",", "")) > 0
      );
  }, [paymentHistory]);

  // Filter bills based on category - only show unpaid bills
  const filteredBills = useMemo(() => {
  const unpaidBills = bills.filter(bill => bill.status !== "Paid");
  if (categoryFilter === "All Categories") {
    return unpaidBills;
  }
  return unpaidBills.filter(bill => bill.category === categoryFilter);
}, [bills, categoryFilter]);


  const formatAmount = (amount) => {
    const numericAmount = parseFloat(amount.toString().replace(/[$,]/g, ""));
    return `$${numericAmount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const handleEdit = (bill) => {
    setSelectedBill({ ...bill });
    setShowModal(true);
  };

  const handleSave = () => {
    if (!selectedBill) return;

    const updatedBill = {
      ...selectedBill,
      amount: formatAmount(selectedBill.amount),
      categoryColor:
        categoryColors[selectedBill.category] || "bg-gray-100 text-gray-800",
    };

    setBills((prev) =>
      prev.map((bill) => (bill.id === selectedBill.id ? updatedBill : bill))
    );
    setShowModal(false);
    setSelectedBill(null);
  };

  const handleAddBill = () => {
    if (!newBill.name || !newBill.amount || !newBill.nextDue) {
      alert("Please fill in all required fields");
      return;
    }

    const nextId =
      bills.length > 0 ? Math.max(...bills.map((b) => b.id)) + 1 : 1;
    const newBillData = {
      ...newBill,
      id: nextId,
      amount: formatAmount(newBill.amount),
      categoryColor:
        categoryColors[newBill.category] || "bg-gray-100 text-gray-800",
    };

    setBills((prev) => [...prev, newBillData]);
    setNewBill({
      name: "",
      amount: "",
      frequency: "Monthly",
      nextDue: "",
      category: "Subscriptions",
      status: "Upcoming",
      autoPay: false,
    });
    setShowAddModal(false);
  };

  const handleDelete = (billId) => {
    if (window.confirm("Are you sure you want to delete this bill?")) {
      setBills((prev) => prev.filter((b) => b.id !== billId));
    }
  };

  const handleMarkAsPaid = (billId) => {
    const bill = bills.find((b) => b.id === billId);
    if (bill) {
      const paymentRecord = {
        id: Date.now(),
        name: bill.name,
        amount: bill.amount,
        date: getCurrentDate(),
        status: "Paid",
        category: bill.category,
        paymentType: "Manual",
      };

      // 1. Add to history
      setPaymentHistory((prev) => [paymentRecord, ...prev]);

      // 2. Update bill: set status to "Paid" immediately
      setBills((prev) =>
        prev.map((b) =>
          b.id === billId
            ? {
                ...b,
                status: "Paid", // 🔥 Critical line to remove it from upcoming list
                nextDue: getNextDueDate(bill.frequency, bill.nextDue),
              }
            : b
        )
      );

      // 3. Optional: show notification
      setNotifications((prev) => [
        ...prev,
        {
          id: Date.now(),
          message: `Marked ${bill.name} as Paid`,
          type: "success",
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  };

  // Clear notifications after 5 seconds
  useEffect(() => {
    if (notifications.length > 0) {
      const timer = setTimeout(() => {
        setNotifications((prev) => prev.slice(1));
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [notifications]);

  return (
    <div>
      {/* Notifications */}
      {notifications.length > 0 && (
        <div className="fixed top-4 right-4 z-50 space-y-2">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className={`p-4 rounded-lg shadow-lg ${
                notification.type === "success"
                  ? "bg-green-100 text-green-800 border border-green-200"
                  : "bg-red-100 text-red-800 border border-red-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4" />
                <span className="text-sm font-medium">
                  {notification.message}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="w-full mx-auto bg-transparent rounded-lg p-4 lg:px-8 py-4 space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="font-bold text-2xl">
            <div className="w-full flex flex-row justify-center items-center">
              <span><Receipt className=" mr-3"/></span> Recurring Bills -{" "} {new Date().toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
            </div>
            
           
          </h1>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddModal(true)}
              className="bg-black text-white px-4 py-3 rounded-lg hover:bg-gray-900 transition duration-200 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Bill</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              label: "Paid This Month",
              amount: `$${calculatedTotals.paid.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`,
              color: "border-emerald-500",
              bgColor: "bg-emerald-50",
              icon: <ReceiptText className="text-emerald-600 w-6 h-6" />,
            },
            {
              label: "Total Upcoming",
              amount: `$${calculatedTotals.upcoming.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`,
              color: "border-blue-500",
              bgColor: "bg-blue-50",
              icon: <CalendarDays className="text-blue-600 w-6 h-6" />,
            },
            {
              label: "Due Soon",
              amount: `$${calculatedTotals.dueSoon.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`,
              color: "border-orange-500",
              bgColor: "bg-orange-50",
              icon: <Clock className="text-orange-600 w-6 h-6" />,
            },
          ].map((item, idx) => (
            <div
              key={idx}
              className={`flex items-center bg-gradient-to-r from-green-50 to-green-100 rounded-lg p-4 border border-green-200`}
            >
              <div className="mr-3">{item.icon}</div>
              <div className="w-full flex justify-between pr-4">
                <p className="text-gray-600 text-base font-medium">
                  {item.label}
                </p>
                <p className="font-bold text-lg">{item.amount}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-transparent rounded-lg">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-semibold text-lg">Upcoming Bills</h2>
            <div className="flex gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-4 py-3 border bg-white border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option>All Categories</option>
                <option>Utilities</option>
                <option>Rent</option>
                <option>Subscriptions</option>
                <option>Loan EMIs</option>
              </select>
            </div>
          </div>

          <div className="space-y-4">
            {filteredBills.map((bill) => (
              <div
                key={bill.id}
                className={`bg-white rounded-lg px-4 py-6 border-2 shadow-sm ${
                  bill.status === "Overdue"
                    ? "border-red-300 bg-red-50"
                    : bill.status === "Due Soon"
                    ? "border-orange-300 bg-orange-50"
                    : "border-gray-200"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <h3 className="font-semibold text-lg text-gray-800">
                        {bill.name}
                      </h3>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${bill.categoryColor}`}
                      >
                        {bill.category}
                      </span>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          bill.status === "Due Soon"
                            ? "bg-orange-100 text-orange-800"
                            : bill.status === "Overdue"
                            ? "bg-red-100 text-red-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {bill.status}
                      </span>
                      {bill.autoPay && (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Auto-Pay
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                      <span className="flex items-center gap-1">
                        <Clock size={14} />
                        {bill.frequency}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar size={14} />
                        Next: {bill.nextDue}
                      </span>
                      <span className="text-xs">
                        ({getDaysUntilDate(bill.nextDue)} days)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 flex-wrap">
                    <p className="text-lg font-bold">{bill.amount}</p>

                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        className="sr-only peer"
                        checked={bill.autoPay}
                        onChange={() =>
                          setBills((prev) =>
                            prev.map((b) =>
                              b.id === bill.id
                                ? { ...b, autoPay: !b.autoPay }
                                : b
                            )
                          )
                        }
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:bg-blue-500 relative after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
                      <span className="ml-2 text-sm text-gray-600">
                        Auto-Pay
                      </span>
                    </label>

                    <button
                      onClick={() => handleMarkAsPaid(bill.id)}
                      className="px-3 py-1 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors"
                    >
                      Mark Paid
                    </button>

                    <button
                      onClick={() => handleEdit(bill)}
                      className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                    >
                      <Pencil size={18} />
                    </button>
                    <button
                      onClick={() => handleDelete(bill.id)}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash size={18} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex flex-row items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">Payment History</h3>
              <button className="p-2 text-black hover:bg-gray-100 rounded-lg">
                <History />
              </button>
            </div>

            <div className="space-y-3">
              {paymentHistory.map((payment, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between py-2 border-b border-gray-100 last:border-b-0"
                >
                  <div>
                    <p className="font-medium text-gray-900">{payment.name}</p>
                    <p className="text-sm text-gray-500">
                      {new Date(payment.date).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{payment.amount}</p>
                    <span className="text-xs text-green-600 bg-green-100 px-2 py-1 rounded-full">
                      {payment.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="font-semibold text-lg mb-4">Spending Trends</h3>
            <div className="space-y-4">
              {spendingTrends.map((trend, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-3 h-3 rounded-full ${
                        trend.trend === "up"
                          ? "bg-red-500"
                          : trend.trend === "down"
                          ? "bg-green-500"
                          : "bg-gray-400"
                      }`}
                    ></div>
                    <span className="text-gray-700">{trend.category}</span>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{trend.amount}</p>
                    <p
                      className={`text-sm ${
                        trend.trend === "up"
                          ? "text-red-600"
                          : trend.trend === "down"
                          ? "text-green-600"
                          : "text-gray-500"
                      }`}
                    >
                      {trend.change}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showModal && selectedBill && (
        <Modal
          title="Edit Bill"
          bill={selectedBill}
          setBill={setSelectedBill}
          onClose={() => {
            setShowModal(false);
            setSelectedBill(null);
          }}
          onSave={handleSave}
        />
      )}

      {showAddModal && (
        <Modal
          title="Add New Bill"
          bill={newBill}
          setBill={setNewBill}
          onClose={() => setShowAddModal(false)}
          onSave={handleAddBill}
        />
      )}
    </div>
  );
};

export default RecurringBills;
