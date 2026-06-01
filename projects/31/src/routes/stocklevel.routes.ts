import { Hono } from "hono";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { StockLevelRepository } from "../domain/repositories/StockLevelRepository";
import { AuditLogRepository } from "../domain/repositories/AuditLogRepository";
import { authMiddleware } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { createRateLimiter } from "../middleware/rateLimiter";

const router = new Hono();
const stockLevelRepo = new StockLevelRepository();
const auditLogRepo = new AuditLogRepository();
const rateLimiter = createRateLimiter(60000, 100);

const createStockLevelSchema = z.object({
  warehouseId: z.string().uuid("Invalid warehouse ID"),
  productId: z.string().uuid("Invalid product ID"),
  quantity: z.number().int("Quantity must be an integer"),
});

const updateStockLevelSchema = z.object({
  quantity: z.number().int("Quantity must be an integer"),
});

const adjustQuantitySchema = z.object({
  adjustment: z.number().int("Adjustment must be an integer"),
});

router.get("/", authMiddleware, rateLimiter, async (c) => {
  try {
    const stockLevels = await stockLevelRepo.findAll();
    return c.json({ data: stockLevels.map((s) => s.toJSON()) });
  } catch (error) {
    throw new AppError("Failed to fetch stock levels", 500);
  }
});

router.get("/warehouse/:warehouseId", authMiddleware, rateLimiter, async (c) => {
  try {
    const warehouseId: string = c.req.param("warehouseId") || "";
    if (!warehouseId) throw new AppError("Warehouse ID is required", 400);

    const stockLevels = await stockLevelRepo.findByWarehouse(warehouseId);
    return c.json({ data: stockLevels.map((s) => s.toJSON()) });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to fetch stock levels by warehouse", 500);
  }
});

router.get("/product/:productId", authMiddleware, rateLimiter, async (c) => {
  try {
    const productId: string = c.req.param("productId") || "";
    if (!productId) throw new AppError("Product ID is required", 400);

    const stockLevels = await stockLevelRepo.findByProduct(productId);
    return c.json({ data: stockLevels.map((s) => s.toJSON()) });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to fetch stock levels by product", 500);
  }
});

router.get("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Stock level ID is required", 400);

    const stockLevel = await stockLevelRepo.findById(id);
    if (!stockLevel) throw new AppError("Stock level not found", 404);

    return c.json({ data: stockLevel.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to fetch stock level", 500);
  }
});

router.post("/", authMiddleware, rateLimiter, async (c) => {
  try {
    const body = await c.req.json();
    const validationResult = createStockLevelSchema.safeParse(body);

    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const existing = await stockLevelRepo.findByWarehouseAndProduct(
      validationResult.data.warehouseId,
      validationResult.data.productId
    );

    if (existing) {
      throw new AppError("Stock level already exists for this warehouse and product", 409);
    }

    const stockLevel = await stockLevelRepo.create({
      id: uuidv4(),
      warehouseId: validationResult.data.warehouseId,
      productId: validationResult.data.productId,
      quantity: validationResult.data.quantity,
    });

    const user = c.get("user");
    await auditLogRepo.create({
      id: uuidv4(),
      entityType: "stock_level",
      entityId: stockLevel.id,
      action: "CREATE",
      changes: JSON.stringify(validationResult.data),
      performedBy: user?.userId || "system",
      timestamp: new Date().toISOString(),
    });

    c.status(201);
    return c.json({ data: stockLevel.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to create stock level", 500);
  }
});

router.put("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Stock level ID is required", 400);

    const body = await c.req.json();
    const validationResult = updateStockLevelSchema.safeParse(body);

    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const stockLevel = await stockLevelRepo.update(id, validationResult.data);
    if (!stockLevel) throw new AppError("Stock level not found", 404);

    const user = c.get("user");
    await auditLogRepo.create({
      id: uuidv4(),
      entityType: "stock_level",
      entityId: stockLevel.id,
      action: "UPDATE",
      changes: JSON.stringify(validationResult.data),
      performedBy: user?.userId || "system",
      timestamp: new Date().toISOString(),
    });

    return c.json({ data: stockLevel.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to update stock level", 500);
  }
});

router.patch("/:id/adjust", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Stock level ID is required", 400);

    const body = await c.req.json();
    const validationResult = adjustQuantitySchema.safeParse(body);

    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const stockLevel = await stockLevelRepo.adjustQuantity(id, validationResult.data.adjustment);
    if (!stockLevel) throw new AppError("Stock level not found or insufficient quantity", 404);

    const user = c.get("user");
    await auditLogRepo.create({
      id: uuidv4(),
      entityType: "stock_level",
      entityId: stockLevel.id,
      action: "ADJUST",
      changes: JSON.stringify({ adjustment: validationResult.data.adjustment }),
      performedBy: user?.userId || "system",
      timestamp: new Date().toISOString(),
    });

    return c.json({ data: stockLevel.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to adjust stock level", 500);
  }
});

router.delete("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Stock level ID is required", 400);

    const deleted = await stockLevelRepo.delete(id);
    if (!deleted) throw new AppError("Stock level not found", 404);

    const user = c.get("user");
    await auditLogRepo.create({
      id: uuidv4(),
      entityType: "stock_level",
      entityId: id,
      action: "DELETE",
      changes: JSON.stringify({ deleted: true }),
      performedBy: user?.userId || "system",
      timestamp: new Date().toISOString(),
    });

    return c.json({ message: "Stock level deleted successfully" });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to delete stock level", 500);
  }
});

export default router;