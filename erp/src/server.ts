import express from "express";
import { authenticate } from "./middleware/auth";
import { userRoutes } from "./routes/userRoutes";
import { healthRoutes } from "./routes/healthRoutes";
import { errorHandler } from "./middleware/errorHandler";

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Public routes
app.use("/health", healthRoutes);

// Protected routes (require authentication)
app.use("/api/users", authenticate, userRoutes);

// Global error handler (must be last)
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

export default app;