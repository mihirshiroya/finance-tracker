import React, { useState, useEffect } from "react";
import {
  Home,
  ArrowUpDown,
  PieChart,
  CalendarCheck,
  Menu,
  X,
  LogOutIcon,
  CreditCard,
  Settings,
  FileText,
  MoveUpRight,
  LogOut,
  User,
  ChartNoAxesCombined 
} from "lucide-react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useLogoutMutation } from "../Api/authApi";

const navItems = [
  { name: "Overview", icon: <Home />, path: "/" },
  { name: "Transactions", icon: <ArrowUpDown />, path: "/transactions" },
  { name: "Budgets", icon: <PieChart />, path: "/budgets" },
  {
    name: "Analytics",
    icon: <ChartNoAxesCombined  />,
    path: "/analytics",
  },
];

const profileNavItem = { name: "Profile", icon: <User />, path: "/profile" };

export default function Navbar({ collapsed, setCollapsed }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();
  const [isScrolled, setIsScrolled] = useState(false);

  // Check if the current page is login or register
  const isAuthPage =
    location.pathname === "/login" || location.pathname === "/register";

  // Handle scroll effect for transparency
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      setIsScrolled(scrollTop > 50);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Only render the navbar if we're not on login or register page
  if (isAuthPage) {
    return null;
  }

  const handleProfileClick = () => {
    navigate("/profile");
  };

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      dispatch(clearAuth());
      navigate("/login");
    }
  };

  const avatar =
    "https://ferf1mheo22r9ira.public.blob.vercel-storage.com/avatar-02-albo9B0tWOSLXCVZh9rX9KFxXIVWMr.png";

  return (
    <>
      {/* Top Navbar for md+ screens */}
      <header
        className={`hidden md:block fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled 
            ? "bg-zinc-900/80 backdrop-blur-md border-b border-zinc-800/50" 
            : "bg-zinc-900 border-b border-zinc-800"
        }`}
      >
        <div className="px-4 sm:px-6 md:px-8 lg:px-16">
          <div className="flex items-center justify-between h-24">
            {/* Logo */}
            <div className="flex items-center">
              <h1 className="text-2xl font-extrabold text-white">Finance</h1>
            </div>

            {/* Navigation Items */}
            <nav className="flex items-center space-x-8">
              {navItems.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.path}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-2 px-3 py-2 rounded-md text-xl font-medium transition-colors ${
                      isActive
                        ? "text-[#ff9f30] bg-zinc-800"
                        : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                    }`
                  }
                >
                  <span>{item.name}</span>
                </NavLink>
              ))}
            </nav>

            {/* Profile Section */}
            <div className="flex items-center gap-4">
              <div
                onClick={handleProfileClick}
                className="cursor-pointer flex items-center gap-3 px-3 py-2 hover:bg-zinc-800 rounded-md transition"
              >
                <div className="relative">
                  <img
                    src={avatar}
                    alt="Mihir Shiroya"
                    className="w-8 h-8 rounded-full ring-2 ring-zinc-700 object-cover"
                  />
                  <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-zinc-900" />
                </div>
                <div className="hidden lg:block">
                  <p className="text-sm font-medium text-zinc-100">Mihir Shiroya</p>
                  <p className="text-xs text-zinc-400">Prompt Engineer</p>
                </div>
              </div>
              
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="p-2 text-red-400 hover:text-red-300 hover:bg-zinc-800 rounded-md transition"
                title="Logout"
              >
                <LogOutIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navbar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-zinc-900 border-t border-zinc-800 flex justify-between px-2 py-2 z-50">
        {[...navItems, profileNavItem].map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center flex-1 text-xs transition-colors py-2 ${
                isActive
                  ? "bg-white/10 rounded-t-xl text-[#ffcc00] border-b-3 border-[#ffcc00]"
                  : "text-zinc-400 hover:text-white"
              }`
            }
          >
            <div className="w-5 h-5 mb-1">{item.icon}</div>
          </NavLink>
        ))}
      </nav>

      {/* Spacer for fixed navbar on md+ screens */}
      <div className="hidden md:block h-24"></div>
    </>
  );
}