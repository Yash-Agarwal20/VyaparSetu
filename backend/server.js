const dns = require("dns");

dns.setServers(["8.8.8.8", "1.1.1.1"]);

const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const staffRoutes = require("./controllers/staffRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const staffTransactionRoutes = require("./routes/staffTransactionRoutes");
const salaryRoutes = require("./routes/salaryRoutes");
const customerRoutes = require("./routes/customerRoutes");
const supplierRoutes = require("./routes/supplierRoutes");
const stockReceiptRoutes = require("./routes/stockReceiptRoutes");
const stockCheckRoutes = require("./routes/stockCheckRoutes");
const seasonRoutes = require("./routes/seasonRoutes");
const productRoutes = require("./routes/productRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const reportRoutes = require("./routes/reportRoutes");
const authRoutes = require("./routes/authRoutes");
const requireAuth = require("./middleware/authMiddleware");

const connectDB = require("./config/db");


const app = express();

connectDB();

const allowedOrigins = new Set(
  (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

if (process.env.NODE_ENV !== "production") {
  allowedOrigins.add("http://localhost:5173");
  allowedOrigins.add("http://127.0.0.1:5173");
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients such as health checks and command-line tools.
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
  })
);
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api", requireAuth);
app.use("/api/staff", staffRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/staff-transactions", staffTransactionRoutes);
app.use("/api/salary", salaryRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/stock-receipts", stockReceiptRoutes);
app.use("/api/stock-checks", stockCheckRoutes);
app.use("/api/seasons", seasonRoutes);
app.use("/api/products", productRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);

app.get("/", (req, res) => {
  res.json({
    message: "VyaparSetu API is running",
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
