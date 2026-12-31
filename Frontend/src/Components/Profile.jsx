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

function accountPayload({ _id, alias, lastFour, balance }) {
  return {
    _id: _id?.startsWith("draft-") ? undefined : _id,
    alias,
    lastFour: lastFour || undefined,
    balance,
  };
}

function AliasForm({ type, onAdd }) {
  const [alias, setAlias] = useState("");
  const [lastFour, setLastFour] = useState("");
  const validName = alias.trim() && alias.replace(/[^\p{N}]/gu, "").length <= 4;

  return (
    <form className="mt-6 border rounded-lg p-6 space-y-4" autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        if (validName) onAdd({
          _id: "draft-" + crypto.randomUUID(), alias: alias.trim(), lastFour, balance: 0
        });
      }}>
      <p>Use a nickname. Never enter a full number or security code.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label>{type} nickname
          <input required maxLength={100} value={alias}
            onChange={(event) => setAlias(event.target.value)}
            className="block w-full mt-2 border rounded-md p-2" />
        </label>
        <label>Last four digits (optional)
          <input inputMode="numeric" pattern="[0-9]{4}" maxLength={4}
            value={lastFour} onChange={(event) => setLastFour(event.target.value)}
            className="block w-full mt-2 border rounded-md p-2" />
        </label>
      </div>
      {alias && !validName && <p role="alert">Choose a nickname with at most four digits.</p>}
      <button disabled={!validName} className="bg-blue-600 text-white rounded-md px-4 py-2 disabled:opacity-50">
        Add {type}
      </button>
    </form>
  );
}

export default function Profile() {
  const { data: user, isLoading: loadingUser } = useGetCurrentUserQuery();
  const [updateProfile, { isLoading: updating }] =
    useUpdateUserProfileMutation();
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const currency = useSelector((state) => state.auth.user.currency);

  const [saveError, setSaveError] = useState("");
  const handleSave = async () => {
    setSaveError("");
    const payload = {
      ...formData,
      bankAccounts: accounts.map(accountPayload),
      creditCards: creditCards.map(accountPayload),
    };

    try {
      const result = await updateProfile(payload).unwrap();
      setAccounts(result.user.bankAccounts);
      setCreditCards(result.user.creditCards);
      setOriginalData(formData);
      setIsEditing(false);
      setAddCardModal(false);
      setAddAccountModal(false);
      cancelBalanceEdit();
    } catch {
      setSaveError("Unable to save changes. Check the account nicknames and last four digits.");
    }
  };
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
    setAccounts(user.user.bankAccounts || []);
    setCreditCards(user.user.creditCards || []);
    setAddCardModal(false);
    setAddAccountModal(false);
    setIsEditing(false);
    // Reset balance editing state
    setEditingBalanceId(null);
    setEditingBalanceType(null);
    setBalanceInputValue("");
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
          <div className="relative inline-block pb-1">
            <h1 className="text-3xl font-bold">Profile Settings</h1>

            <span className="absolute bottom-[-2px] left-0 w-1/2 h-[4px] bg-blue-600"></span>

            <span className="absolute bottom-0 left-1/2 translate-x-full translate-y-1/2 w-2 h-2 bg-blue-600 rounded-full"></span>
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
                    <h3 className="font-medium">{account.alias}</h3>
                    {account.lastFour && <p className="text-sm text-gray-600">•••• {account.lastFour}</p>}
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

          {isEditing && addAccountModal && (
            <AliasForm type="Account" onAdd={(account) => {
              setAccounts([...accounts, account]);
              setAddAccountModal(false);
            }} />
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
                    <h3 className="font-medium">{card.alias}</h3>
                    {card.lastFour && <p className="text-sm text-gray-600">•••• {card.lastFour}</p>}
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

          {isEditing && addCardModal && (
            <AliasForm type="Card" onAdd={(card) => {
              setCreditCards([...creditCards, card]);
              setAddCardModal(false);
            }} />
          )}
        </div>

        {saveError && <p role="alert">{saveError}</p>}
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
                disabled={updating || loadingUser}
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
