const authService = require("../services/authService");

const login = async (req, res) => {
  try {
    const result = await authService.login(req.body || {});

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode ? error.message : "An internal server error occurred",
    });
  }
};

const getMe = (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
  });
};

module.exports = { login, getMe };