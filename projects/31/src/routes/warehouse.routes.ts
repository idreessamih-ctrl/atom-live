import { Hono } from "hono";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { WarehouseRepository } from "../domain/repositories/WarehouseRepository";
import { authMiddleware } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { createRateLimiter } from "../middleware/rateLimiter";

const router = new Hono();
const warehouseRepo = new WarehouseRepository();
const rateLimiter = createRateLimiter(60000, 100);

const createWarehouseSchema = z.object({
  name: z.string().min(1, "Name is required").max(255),
  location: z.string().min(1, "Location is required").max(500),
  capacity: z.number().int().positive("Capacity must be positive"),
});

const updateWarehouseSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  location: z.string().min(1).max(500).optional(),
  capacity: z.number().int().positive().optional(),
});

router.get("/", authMiddleware, rateLimiter, async (c) => {
  try {
    const warehouses = await warehouseRepo.findAll();
    return c.json({ data: warehouses.map((w) => w.toJSON()) });
  } catch (error) {
    throw new AppError("Failed to fetch warehouses", 500);
  }
});

router.get("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Warehouse ID is required", 400);

    const warehouse = await warehouseRepo.findById(id);
    if (!warehouse) throw new AppError("Warehouse not found", 404);

    return c.json({ data: warehouse.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to fetch warehouse", 500);
  }
});

router.post("/", authMiddleware, rateLimiter, async (c) => {
  try {
    const body = await c.req.json();
    const validationResult = createWarehouseSchema.safeParse(body);

    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const warehouse = await warehouseRepo.create({
      id: uuidv4(),
      name: validationResult.data.name,
      location: validationResult.data.location,
      capacity: validationResult.data.capacity,
    });

    c.status(201);
    return c.json({ data: warehouse.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to create warehouse", 500);
  }
});

router.put("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Warehouse ID is required", 400);

    const body = await c.req.json();
    const validationResult = updateWarehouseSchema.safeParse(body);

    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const warehouse = await warehouseRepo.update(id, validationResult.data);
    if (!warehouse) throw new AppError("Warehouse not found", 404);

    return c.json({ data: warehouse.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to update warehouse", 500);
  }
});

router.delete("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Warehouse ID is required", 400);

    const deleted = await warehouseRepo.delete(id);
    if (!deleted) throw new AppError("Warehouse not found", 404);

    return c.json({ message: "Warehouse deleted successfully" });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to delete warehouse", 500);
  }
});

export default router;