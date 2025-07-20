import { useEffect, useState, useRef } from "react";
import {
  CircleUser,
  SlidersHorizontal,
  Pencil,
  DollarSign,
  BadgeIndianRupee,
  Euro,
  CreditCard,
  Building,
  Plus,
  Trash2,
  Minus,
  Moon,
  Sun,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import {
  useLogoutMutation,
  useUpdateUserProfileMutation,
  useGetCurrentUserQuery,
} from "../Api/authApi";
import { getCurrencyIcon } from "../utils/GetCurrency";

// Currency Options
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

const CurrencyDropdown = ({ value, onChange, disabled }) => {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selected = currencyOptions.find((opt) => opt.value === value);

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => !disabled && setOpen(!open)}
        className={`flex items-center justify-between w-full p-3 border ${
          disabled ? "border-gray-300 bg-gray-100" : "border-blue-500"
        } rounded-lg transition-colors`}
      >
        <div className="flex items-center">
          {selected?.icon}
          <span>{selected?.label}</span>
        </div>
        {!disabled && <span className="text-gray-400">▼</span>}
      </button>
      {open && (
        <div className="absolute z-10 mt-2 w-full bg-white border border-gray-200 rounded-lg shadow-md">
          {currencyOptions.map((option) => (
            <div
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className="flex items-center px-4 py-2 hover:bg-gray-100 cursor-pointer"
            >
              {option.icon}
              <span>{option.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ThemeSwitcher = () => {
  const [darkMode, setDarkMode] = useState(false);

  return (
    <button
      className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 w-10"
      onClick={() => setDarkMode(!darkMode)}
    >
      {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
};

const currencyOptions2 = [
  {
    label: "USD - US Dollar",
    value: "usd",
    icon: <DollarSign className="w-4 h-4 mx-2" />,
  },
  {
    label: "INR - Indian Rupee",
    value: "inr",
    icon: <BadgeIndianRupee className="w-4 h-4 mx-2" />,
  },
  {
    label: "EUR - Euro",
    value: "eur",
    icon: <Euro className="w-4 h-4 mx-2" />,
  },
];

const getCurrencyIcon2 = (currencyValue) => {
  const option = currencyOptions.find((opt) => opt.value === currencyValue);
  return option?.icon || null; // return null if not found
};

export default function Profile() {
  const { data: user, isLoading: loadingUser } = useGetCurrentUserQuery();
  const [updateProfile, { isLoading: updating }] =
    useUpdateUserProfileMutation();
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const currency = useSelector((state) => state.auth.user.currency);

  const handleSave = async () => {
    const payload = {
      ...formData,
      bankAccounts: accounts.map((acc) => ({
        accountName: acc.accountName,
        accountNumber: acc.accountNumber,
        bankName: acc.bankName,
        routingNumber: acc.routingNumber || "",
        balance: acc.balance || 0,
      })),
      creditCards: creditCards.map((card) => ({
        cardNumber: card.cardNumber,
        cardholderName: card.cardholderName,
        bankName: card.bankName,
        expiryMonth: card.expiryMonth,
        expiryYear: card.expiryYear,
        cvv: card.cvv,
        balance: card.balance || 0,
      })),
    };

    try {
      await updateProfile(payload).unwrap();
      setOriginalData(formData);
      setIsEditing(false);
      setEditingBalanceId(null);
      setBalanceInputValues({});
    } catch (err) {
      console.error("Update failed:", err);
    }
  };
  useEffect(() => {
    if (user?.user) {
      const { firstName, lastName, currency } = user.user;
      const fallbackCurrency = currency || "USD - US Dollar";
      setFormData({ firstName, lastName, currency: fallbackCurrency });
      setOriginalData({ firstName, lastName, currency: fallbackCurrency });
      const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
        `${firstName} ${lastName}`
      )}&background=000000&color=ffffff&size=160`;
      setCurrentProfilePic(avatarUrl);
      setAccounts(user.user.bankAccounts || []);
      setCreditCards(user.user.creditCards || []);
    }
  }, [user]);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    currency: "usd",
  });
  const [originalData, setOriginalData] = useState(null);
  const [currentProfilePic, setCurrentProfilePic] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [addAccountModal, setAddAccountModal] = useState(false);
  const [addCardModal, setAddCardModal] = useState(false);

  // Account and Card Management State
  const [accounts, setAccounts] = useState([]);
  const [creditCards, setCreditCards] = useState([]);

  // Balance management state - separate for each account/card
  const [editingBalanceId, setEditingBalanceId] = useState(null);
  const [editingBalanceType, setEditingBalanceType] = useState(null);
  const [balanceInputValue, setBalanceInputValue] = useState("");

  // Form states for adding accounts and cards
  const [newAccount, setNewAccount] = useState({
    accountName: "",
    accountNumber: "",
    bankName: "",
    routingNumber: "",
  });

  const [newCard, setNewCard] = useState({
    cardNumber: "",
    expiryMonth: "",
    expiryYear: "",
    bankName: "",
    cvv: "",
    cardholderName: "",
  });

  useEffect(() => {
    if (user?.user) {
      const { firstName, lastName, currency } = user.user;
      const fallbackCurrency = currency || "usd";
      setFormData({ firstName, lastName, currency: fallbackCurrency });
      setOriginalData({ firstName, lastName, currency: fallbackCurrency });

      const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
        `${firstName} ${lastName}`
      )}&background=000000&color=ffffff&size=160`;
      setCurrentProfilePic(avatarUrl);

      setAccounts(user.user.bankAccounts || []);
      setCreditCards(user.user.creditCards || []);
    }
  }, []);

  // Calculate total balance from all accounts and cards
  const getTotalBalance = () => {
    const accountsTotal = accounts.reduce(
      (sum, account) => sum + (account.balance || 0),
      0
    );
    const cardsTotal = creditCards.reduce(
      (sum, card) => sum + (card.balance || 0),
      0
    );
    return accountsTotal + cardsTotal;
  };

  const handleLogout = async () => {
    console.log("Logging out...");
    // Implement logout logic
  };

  const handleCancel = () => {
    setFormData(originalData);
    setIsEditing(false);
    // Reset balance editing state
    setEditingBalanceId(null);
    setEditingBalanceType(null);
    setBalanceInputValue("");
  };

  // Account Management Functions
  const handleAddAccount = () => {
    if (
      newAccount.accountName &&
      newAccount.accountNumber &&
      newAccount.bankName
    ) {
      const accountWithBalance = { ...newAccount, id: Date.now(), balance: 0 };
      setAccounts([...accounts, accountWithBalance]);
      setNewAccount({
        accountName: "",
        accountNumber: "",
        bankName: "",
        routingNumber: "",
      });
    }
    setAddAccountModal(false);
  };

  const handleRemoveAccount = (_id) => {
    setAccounts(accounts.filter((account) => account._id !== _id));
    // Reset balance editing if this account was being edited
    if (editingBalanceId === _id && editingBalanceType === "account") {
      setEditingBalanceId(null);
      setEditingBalanceType(null);
      setBalanceInputValue("");
    }
  };

  const handleAddCard = () => {
    if (
      newCard.cardNumber &&
      newCard.expiryMonth &&
      newCard.expiryYear &&
      newCard.cvv &&
      newCard.cardholderName &&
      newCard.bankName
    ) {
      const cardWithBalance = { ...newCard, id: Date.now(), balance: 0 };
      setCreditCards([...creditCards, cardWithBalance]);
      setNewCard({
        cardNumber: "",
        expiryMonth: "",
        expiryYear: "",
        cvv: "",
        cardholderName: "",
      });
      setAddCardModal(false);
    }
  };

  const handleRemoveCard = (_id) => {
    setCreditCards(creditCards.filter((card) => card._id !== _id));
    // Reset balance editing if this card was being edited
    if (editingBalanceId === _id && editingBalanceType === "card") {
      setEditingBalanceId(null);
      setEditingBalanceType(null);
      setBalanceInputValue("");
    }
  };

  // Balance Management Functions - Fixed to work with specific accounts/cards
  const toggleBalanceInput = (type, id) => {
    if (editingBalanceId === id && editingBalanceType === type) {
      // If clicking on the same item, close it
      setEditingBalanceId(null);
      setEditingBalanceType(null);
      setBalanceInputValue("");
    } else {
      // Open for this specific item
      setEditingBalanceId(id);
      setEditingBalanceType(type);
      setBalanceInputValue("");
    }
  };

  const handleAddBalance = () => {
    const amount = Number.parseFloat(balanceInputValue || "0");
    if (amount > 0 && editingBalanceId && editingBalanceType) {
      if (editingBalanceType === "account") {
        setAccounts((prev) =>
          prev.map((acc) =>
            acc._id === editingBalanceId
              ? { ...acc, balance: (acc.balance || 0) + amount }
              : acc
          )
        );
      } else if (editingBalanceType === "card") {
        setCreditCards((prev) =>
          prev.map((card) =>
            card._id === editingBalanceId
              ? { ...card, balance: (card.balance || 0) + amount }
              : card
          )
        );
      }

      // Clear the input and close the editing state
      setBalanceInputValue("");
      setEditingBalanceId(null);
      setEditingBalanceType(null);
    }
  };

  const handleRemoveBalance = () => {
    const amount = Number.parseFloat(balanceInputValue || "0");
    if (amount > 0 && editingBalanceId && editingBalanceType) {
      if (editingBalanceType === "account") {
        setAccounts((prev) =>
          prev.map((acc) =>
            acc._id === editingBalanceId
              ? { ...acc, balance: Math.max(0, (acc.balance || 0) - amount) }
              : acc
          )
        );
      } else if (editingBalanceType === "card") {
        setCreditCards((prev) =>
          prev.map((card) =>
            card._id === editingBalanceId
              ? { ...card, balance: Math.max(0, (card.balance || 0) - amount) }
              : card
          )
        );
      }

      // Clear the input and close the editing state
      setBalanceInputValue("");
      setEditingBalanceId(null);
      setEditingBalanceType(null);
    }
  };

  const cancelBalanceEdit = () => {
    setEditingBalanceId(null);
    setEditingBalanceType(null);
    setBalanceInputValue("");
  };

  return (
    <div className="w-full mx-auto bg-transparent p-4 lg:px-10 py-4 space-y-6">
      <div className="w-full flex justify-between mb-8">
        <div>
          <div class="relative inline-block pb-1">
            <h1 className="text-3xl font-bold">Profile Settings</h1>

            <span class="absolute bottom-[-2px] left-0 w-1/2 h-[4px] bg-blue-600"></span>

            <span class="absolute bottom-0 left-1/2 translate-x-full translate-y-1/2 w-2 h-2 bg-blue-600 rounded-full"></span>
          </div>

          <p className="text-gray-600 mt-3">
            Manage your account settings and preferences
          </p>
        </div>
        <ThemeSwitcher />
      </div>

      <div className="space-y-8">
        {/* Total Balance Display */}
        {/* <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-medium opacity-90">Total Balance</h2>
              <p className="text-3xl font-bold">${getTotalBalance().toFixed(2)}</p>
            </div>
            <div className="text-right">
              <p className="text-sm opacity-90">{accounts.length} Accounts</p>
              <p className="text-sm opacity-90">{creditCards.length} Cards</p>
            </div>
          </div>
        </div> */}

        {/* User Information Section */}
        <div className="bg-transparent rounded-lg">
          <div className="w-full flex justify-between items-center mb-6">
            <div className="flex flex-row">
              <CircleUser className="w-6 h-6 mr-3" />
              <h2 className="text-xl font-semibold">User Information</h2>
            </div>
            <button
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-3"
              onClick={() => setIsEditing(!isEditing)}
            >
              <Pencil className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2 flex items-center space-x-6">
              <img
                src={currentProfilePic || "/placeholder.svg?height=80&width=80"}
                alt="Profile"
                className="w-20 h-20 rounded-full object-cover"
              />
              <div>
                <h3 className="font-medium">Profile Picture</h3>
                <p className="text-sm text-gray-600">
                  Auto-generated from your name
                </p>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                First Name
              </label>
              <input
                type="text"
                value={formData.firstName}
                onChange={(e) =>
                  setFormData({ ...formData, firstName: e.target.value })
                }
                readOnly={!isEditing}
                className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2 ${
                  isEditing ? "border-blue-500" : "border-gray-300"
                }`}
              />
            </div>

            <div>
              <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Last Name
              </label>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) =>
                  setFormData({ ...formData, lastName: e.target.value })
                }
                readOnly={!isEditing}
                className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2 ${
                  isEditing ? "border-blue-500" : "border-gray-300"
                }`}
              />
            </div>
          </div>
        </div>

        {/* Preferences Section */}
        <div className="bg-transparent rounded-lg">
          <div className="flex items-center mb-6">
            <SlidersHorizontal className="w-6 h-6 mr-3" />
            <h2 className="text-xl font-semibold">Preferences</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Currency
              </label>
              <div className="mt-2">
                <CurrencyDropdown
                  value={formData.currency}
                  onChange={(val) =>
                    setFormData({ ...formData, currency: val })
                  }
                  disabled={!isEditing}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bank Accounts Section */}
        <div className="bg-transparent rounded-lg">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center">
              <Building className="w-6 h-6 mr-3" />
              <h2 className="text-xl font-semibold">Bank Accounts</h2>
            </div>
            {isEditing && (
              <button
                onClick={() => setAddAccountModal(true)}
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-blue-500 text-white hover:bg-blue-600"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Account
              </button>
            )}
          </div>

          {/* Account List */}
          <div className="space-y-4">
            {accounts.map((account) => (
              <div
                key={account._id}
                className="border border-gray-200 rounded-lg p-4"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h3 className="font-medium">{account.accountName}</h3>
                    <p className="text-sm text-gray-600">{account.bankName}</p>
                    <p className="text-sm text-gray-500">
                      ****{account.accountNumber.slice(-4)}
                    </p>
                    <p className="text-lg font-semibold text-green-600 mt-2 flex flex-row justify-start items-center">
                      Balance: {getCurrencyIcon2(currency)}
                      {(account.balance || 0).toFixed(2)}
                    </p>
                  </div>
                  {isEditing && (
                    <div className="flex items-center space-x-2">
                      <button
                        className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-3"
                        onClick={() =>
                          toggleBalanceInput("account", account._id)
                        }
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-3 text-red-500 hover:text-red-700"
                        onClick={() => handleRemoveAccount(account._id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Balance Management Form - Only show for the specific account being edited */}
                {isEditing &&
                  editingBalanceId === account._id &&
                  editingBalanceType === "account" && (
                    <div className="border-t pt-4 mt-4">
                      <div className="flex items-center space-x-4">
                        <div className="flex-1">
                          <input
                            type="number"
                            value={balanceInputValue}
                            onChange={(e) =>
                              setBalanceInputValue(e.target.value)
                            }
                            placeholder="Enter amount"
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          />
                        </div>
                        <button
                          onClick={handleAddBalance}
                          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-green-500 text-white hover:bg-green-600"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        <button
                          onClick={handleRemoveBalance}
                          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-red-500 text-white hover:bg-red-600"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <button
                          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
                          onClick={cancelBalanceEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>

          {/* Add Account Form */}
          {addAccountModal && (
            <div className="mt-6 border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-medium mb-4">Add New Account</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Account Name
                  </label>
                  <input
                    type="text"
                    value={newAccount.accountName}
                    onChange={(e) =>
                      setNewAccount({
                        ...newAccount,
                        accountName: e.target.value,
                      })
                    }
                    placeholder="My Checking Account"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={newAccount.bankName}
                    onChange={(e) =>
                      setNewAccount({
                        ...newAccount,
                        bankName: e.target.value,
                      })
                    }
                    placeholder="Bank of America"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={newAccount.accountNumber}
                    onChange={(e) =>
                      setNewAccount({
                        ...newAccount,
                        accountNumber: e.target.value,
                      })
                    }
                    placeholder="1234567890"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Routing Number
                  </label>
                  <input
                    type="text"
                    value={newAccount.routingNumber}
                    onChange={(e) =>
                      setNewAccount({
                        ...newAccount,
                        routingNumber: e.target.value,
                      })
                    }
                    placeholder="021000021"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                  />
                </div>
              </div>
              <div className="flex justify-end mt-4">
                <button
                  onClick={handleAddAccount}
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-blue-500 text-white hover:bg-blue-600"
                >
                  Add Account
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Credit Cards Section */}
        <div className="bg-transparent rounded-lg">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center">
              <CreditCard className="w-6 h-6 mr-3" />
              <h2 className="text-xl font-semibold">Credit Cards</h2>
            </div>
            {isEditing && (
              <button
                onClick={() => setAddCardModal(true)}
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-blue-500 text-white hover:bg-blue-600"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Card
              </button>
            )}
          </div>

          {/* Credit Card List */}
          <div className="space-y-4">
            {creditCards.map((card) => (
              <div
                key={card._id}
                className="border border-gray-200 rounded-lg p-4"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h3 className="font-medium">{card.cardholderName}</h3>
                    <p className="text-sm text-gray-600">
                      ****{card.cardNumber.slice(-4)}
                    </p>
                    <p className="text-sm text-gray-500">
                      Expires {card.expiryMonth}/{card.expiryYear}
                    </p>
                    <p className="text-lg font-semibold text-green-600 mt-2 flex flex-row items-center justify-start">
                      Balance: {getCurrencyIcon2(currency)}
                      {(card.balance || 0).toFixed(2)}
                    </p>
                  </div>
                  {isEditing && (
                    <div className="flex items-center space-x-2">
                      <button
                        className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-3"
                        onClick={() => toggleBalanceInput("card", card._id)}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-3 text-red-500 hover:text-red-700"
                        onClick={() => handleRemoveCard(card._id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Balance Management Form - Only show for the specific card being edited */}
                {isEditing &&
                  editingBalanceId === card._id &&
                  editingBalanceType === "card" && (
                    <div className="border-t pt-4 mt-4">
                      <div className="flex items-center space-x-4">
                        <div className="flex-1">
                          <input
                            type="number"
                            value={balanceInputValue}
                            onChange={(e) =>
                              setBalanceInputValue(e.target.value)
                            }
                            placeholder="Enter amount"
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          />
                        </div>
                        <button
                          onClick={handleAddBalance}
                          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-green-500 text-white hover:bg-green-600"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        <button
                          onClick={handleRemoveBalance}
                          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-red-500 text-white hover:bg-red-600"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <button
                          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
                          onClick={cancelBalanceEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>

          {/* Add Credit Card Form */}
          {addCardModal && (
            <div className="mt-6 border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-medium mb-4">Add New Credit Card</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="">
                  <div>
                    <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                      Cardholder Name
                    </label>
                    <input
                      type="text"
                      value={newCard.cardholderName}
                      onChange={(e) =>
                        setNewCard({
                          ...newCard,
                          cardholderName: e.target.value,
                        })
                      }
                      placeholder="John Doe"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={newCard.bankName}
                    onChange={(e) =>
                      setNewCard({
                        ...newCard,
                        bankName: e.target.value,
                      })
                    }
                    placeholder="Bank of America"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                  />
                </div>
                <div className="">
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Card Number
                  </label>
                  <input
                    type="text"
                    value={newCard.cardNumber}
                    onChange={(e) =>
                      setNewCard({ ...newCard, cardNumber: e.target.value })
                    }
                    placeholder="1234 5678 9012 3456"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Expiry Month
                  </label>
                  <input
                    type="text"
                    value={newCard.expiryMonth}
                    onChange={(e) =>
                      setNewCard({ ...newCard, expiryMonth: e.target.value })
                    }
                    placeholder="12"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Expiry Year
                  </label>
                  <input
                    type="text"
                    value={newCard.expiryYear}
                    onChange={(e) =>
                      setNewCard({ ...newCard, expiryYear: e.target.value })
                    }
                    placeholder="2025"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    CVV
                  </label>
                  <input
                    type="text"
                    value={newCard.cvv}
                    onChange={(e) =>
                      setNewCard({ ...newCard, cvv: e.target.value })
                    }
                    placeholder="123"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
                  />
                </div>
              </div>
              <div className="flex justify-end mt-4">
                <button
                  onClick={handleAddCard}
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-blue-500 text-white hover:bg-blue-600"
                >
                  Add Card
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end space-x-4 pt-6">
          {isEditing && (
            <>
              <button
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
                onClick={handleCancel}
              >
                Cancel
              </button>
              <button
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 bg-black text-white hover:bg-gray-800"
                onClick={handleSave}
              >
                Save Changes
              </button>
            </>
          )}
        </div>

        <div>
          <button
            onClick={handleLogout}
            className="md:hidden inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 bg-transparent"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
