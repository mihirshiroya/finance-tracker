// icons.js or utils/currency.js
import { DollarSign, BadgeIndianRupee, Euro } from "lucide-react";

export const currencyOptions = [
  {
    label: "USD - US Dollar",
    value: "usd",
    icon: <DollarSign className="w-8 h-8 mr-2" />,
  },
  {
    label: "INR - Indian Rupee",
    value: "inr",
    icon: <BadgeIndianRupee className="w-8 h-8 mr-2" />,
  },
  {
    label: "EUR - Euro",
    value: "eur",
    icon: <Euro className="w-8 h-8 mr-2" />,
  },
];

export const getCurrencyIcon = (currencyValue) => {
  const option = currencyOptions.find((opt) => opt.value === currencyValue);
  return option?.icon || null; // return null if not found
};
