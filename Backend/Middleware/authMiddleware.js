// middleware/authMiddleware.js
const jwt = require("jsonwebtoken");
const User = require("../Models/User");

// Protect routes middleware
const protect = async (req, res, next) => {
  try {
    let token;

    // Debug: Log all cookies
    console.log("All cookies:", req.cookies);

    // Check for token in httpOnly cookie first
    if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
      console.log("Token found in cookie:", token ? "Yes" : "No");
    }
    // Fallback to Authorization header if no cookie
    else if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
      console.log("Token found in header:", token ? "Yes" : "No");
    }

    // Make sure token exists
    if (!token) {
      console.log("No token found");
      return res.status(401).json({
        success: false,
        message: "Not authorized to access this route - no token provided",
      });
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      console.log("Token decoded successfully:", decoded);

      // Get user from token - handle both _id and id
      const userId = decoded.id || decoded._id;
      console.log("Looking for user with ID:", userId);

      const user = await User.findById(userId);

      if (!user) {
        console.log("User not found with ID:", userId);
        return res.status(401).json({
          success: false,
          message: "Not authorized, user not found",
        });
      }

      console.log("User found:", user._id);

      // Set user in request object
      req.user = user;

      next();
    } catch (jwtError) {
      console.error("JWT verification error:", jwtError);
      return res.status(401).json({
        success: false,
        message: "Not authorized, token failed",
      });
    }
  } catch (error) {
    console.error("Auth middleware error:", error);
    res.status(500).json({
      success: false,
      message: "Server error in authentication",
    });
  }
};

// Admin role middleware
const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    return res.status(403).json({
      success: false,
      message: "Access denied. Admin role required.",
    });
  }
};

// Optional auth middleware (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
  try {
    let token;

    if (req.cookies.token) {
      token = req.cookies.token;
    } else if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId);

        if (user && !user.isLocked) {
          req.user = {
            userId: user._id,
            email: user.email,
            role: user.role,
          };
        }
      } catch (error) {
        // Token invalid, but we continue without user
        console.log("Optional auth failed:", error.message);
      }
    }

    next();
  } catch (error) {
    console.error("Optional auth middleware error:", error);
    next();
  }
};

module.exports = {
  protect,
  adminOnly,
  optionalAuth,
};
