// middleware/authMiddleware.js
const jwt = require("jsonwebtoken");
const User = require("../Models/User");

// Protect routes middleware
const protect = async (req, res, next) => {
  try {
    let token;


    // Check for token in httpOnly cookie first
    if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }
    // Fallback to Authorization header if no cookie
    else if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    // Make sure token exists
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authorized to access this route - no token provided",
      });
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get user from token - handle both _id and id
      const userId = decoded.id || decoded._id;

      const user = await User.findById(userId);

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Not authorized, user not found",
        });
      }


      // Set user in request object
      req.user = user;

      next();
    } catch (jwtError) {
      console.error("JWT verification error:", jwtError.name);
      return res.status(401).json({
        success: false,
        message: "Not authorized, token failed",
      });
    }
  } catch (error) {
    console.error("Auth middleware error:", error.name);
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
      }
    }

    next();
  } catch (error) {
    console.error("Optional auth middleware error:", error.name);
    next();
  }
};

module.exports = {
  protect,
  adminOnly,
  optionalAuth,
};
