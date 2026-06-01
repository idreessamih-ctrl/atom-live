import { Hono } from "hono";
import authRoutes from "./auth.routes";
import warehouseRoutes from "./warehouse.routes";
import productRoutes from "./product.routes";
import stockLevelRoutes from "./stocklevel.routes";
import auditLogRoutes from "./auditlog.routes";

const router = new Hono();

router.route("/auth", authRoutes);
router.route("/warehouses", warehouseRoutes);
router.route("/products", productRoutes);
router.route("/stock-levels", stockLevelRoutes);
router.route("/audit-logs", auditLogRoutes);

export default router;