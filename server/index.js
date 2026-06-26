const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");
require("dotenv").config();

const app = express();

/* ROUTES */
const booksRoutes = require("./routes/books");
const librariesRoutes = require("./routes/libraries");
const layoutRoutes = require("./routes/layout");
const aboutRoutes = require("./routes/about");
const authRoutes = require("./routes/auth");
const userBooksRoutes = require("./routes/userBooks");
const auditRoutes = require("./routes/audit");
const chatRoutes = require("./routes/chat");
const aiAnalyticsRoutes = require("./routes/aiAnalytics");
const uploadRoutes = require("./routes/uploadRoutes");

/* MIDDLEWARE */
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

/* STATIC */
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* TEST */
app.get("/", (req, res) => {
  res.send("BookMind AI backend is running");
});

/* API ROUTES */
app.use("/books", booksRoutes);
app.use("/libraries", librariesRoutes);
app.use("/layout", layoutRoutes);
app.use("/about-content", aboutRoutes);
app.use("/about", aboutRoutes);
app.use("/auth", authRoutes);
app.use("/api/auth", authRoutes);
app.use("/user-books", userBooksRoutes);
app.use("/api/audit", auditRoutes);
app.use("/chat", chatRoutes);
app.use("/api/ai-analytics", aiAnalyticsRoutes);

/* ✅ NEW UPLOAD ROUTES */
app.use("/", uploadRoutes);

/* SERVER */
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});