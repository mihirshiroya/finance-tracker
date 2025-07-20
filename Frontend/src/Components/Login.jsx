import { useState, useEffect } from "react"
import { Eye, EyeOff, DollarSign, Mail, Lock, ArrowRight, AlertCircle } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useSelector, useDispatch } from "react-redux"
import { useLoginMutation } from "../Api/authApi"
import { clearError } from "../Slices/authSlice"

export default function LoginForm({ onToggle }) {
  const [showPassword, setShowPassword] = useState(false)
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  })
  const [formErrors, setFormErrors] = useState({})

  const navigate = useNavigate()
  const dispatch = useDispatch()
  
  // Redux state and mutations
  const { loading, error, isAuthenticated } = useSelector(state => state.auth)
  const [loginUser, { isLoading, isSuccess, isError, error: loginError }] = useLoginMutation()

  // Debug: Log authentication state changes
  useEffect(() => {
    console.log('Auth state changed:', { isAuthenticated, loading, error })
  }, [isAuthenticated, loading, error])

  // Clear errors when component mounts
  useEffect(() => {
    dispatch(clearError())
  }, [dispatch])

  // Handle successful login redirect
  useEffect(() => {
    console.log('Login success effect triggered:', { isSuccess, isAuthenticated })
    if (isSuccess && isAuthenticated) {
      console.log('Login was successful, redirecting to dashboard...')
      // Small delay to ensure DOM updates
      setTimeout(() => {
        navigate("/", { replace: true })
      }, 50)
    }
  }, [isSuccess, isAuthenticated, navigate])

  const validateForm = () => {
    const errors = {}

    if (!formData.email) {
      errors.email = "Email is required"
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errors.email = "Please enter a valid email address"
    }

    if (!formData.password) {
      errors.password = "Password is required"
    } else if (formData.password.length < 6) {
      errors.password = "Password must be at least 6 characters"
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormErrors({})
    dispatch(clearError())

    if (!validateForm()) return

    try {
      console.log('Attempting login...')
      const result = await loginUser({
        email: formData.email,
        password: formData.password,
        rememberMe: formData.rememberMe
      }).unwrap()
      
      console.log('Login successful:', result)
      console.log('Current auth state after login:', { isAuthenticated, loading })
      
      // Force navigation if needed (temporary debug)
      setTimeout(() => {
        console.log('Delayed auth state check:', { isAuthenticated, loading })
        if (isAuthenticated) {
          console.log('Force navigating to dashboard...')
          navigate("/", { replace: true })
        }
      }, 100)
      
    } catch (err) {
      console.error('Login failed:', err)
    }
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }))

    // Clear field-specific errors
    if (formErrors[name]) {
      setFormErrors((prev) => ({
        ...prev,
        [name]: undefined,
      }))
    }
  }

  const handleForgotPassword = () => {
    navigate("/forgot-password")
  }

  // Get error message from either Redux state or mutation error
  const getErrorMessage = () => {
    if (error) return error
    if (loginError?.data?.message) return loginError.data.message
    if (loginError?.message) return loginError.message
    return null
  }

  const errorMessage = getErrorMessage()

  return (
    <div className="w-full h-screen flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 to-teal-50">
      <div className="min-w-[400px] bg-white/80 backdrop-blur-sm rounded-2xl shadow-2xl border-0 overflow-hidden">
        <div className="px-8 pt-8 pb-6 space-y-4">
          <div className="flex items-center justify-center">
            <div className="bg-gradient-to-r from-emerald-500 to-teal-600 p-3 rounded-full">
              <DollarSign className="h-8 w-8 text-white" />
            </div>
          </div>
          <div className="text-center space-y-2">
            <h1 className="text-2xl font-bold text-gray-900">Welcome Back</h1>
            <p className="text-gray-600">Sign in to your FinanceTracker account</p>
          </div>
        </div>

        <div className="px-8 pb-8 space-y-6">

          {errorMessage && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center space-x-2">
              <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
              <span className="text-red-700 text-sm">{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  className={`w-full pl-10 pr-4 py-3 h-12 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                    formErrors.email
                      ? "border-red-300 focus:ring-red-500 focus:border-red-500"
                      : "border-gray-200 focus:ring-emerald-500 focus:border-emerald-500"
                  }`}
                  required
                  disabled={isLoading}
                />
              </div>
              {formErrors.email && (
                <p className="text-red-600 text-sm flex items-center space-x-1">
                  <AlertCircle className="h-4 w-4" />
                  <span>{formErrors.email}</span>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  className={`w-full pl-10 pr-10 py-3 h-12 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                    formErrors.password
                      ? "border-red-300 focus:ring-red-500 focus:border-red-500"
                      : "border-gray-200 focus:ring-emerald-500 focus:border-emerald-500"
                  }`}
                  required
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  disabled={isLoading}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {formErrors.password && (
                <p className="text-red-600 text-sm flex items-center space-x-1">
                  <AlertCircle className="h-4 w-4" />
                  <span>{formErrors.password}</span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formData.rememberMe}
                  onChange={handleChange}
                  className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 focus:ring-2"
                  disabled={isLoading}
                />
                <span className="text-gray-600">Remember me</span>
              </label>
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-emerald-600 hover:text-emerald-700 font-medium transition-colors"
                disabled={isLoading}
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 disabled:from-gray-400 disabled:to-gray-500 text-white font-medium rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 transform hover:scale-[1.02] active:scale-[0.98] disabled:transform-none disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="text-center">
            <span className="text-gray-600">Don't have an account? </span>
            <button
              onClick={() => navigate("/register")}
              className="text-emerald-600 hover:text-emerald-700 font-medium transition-colors"
              disabled={isLoading}
            >
              Sign up
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}