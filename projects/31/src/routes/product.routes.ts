import { Hono } from "hono";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { ProductRepository } from "../domain/repositories/ProductRepository";
import { authMiddleware } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { createRateLimiter } from "../middleware/rateLimiter";

const router = new Hono();
const productRepo = new ProductRepository();
const rateLimiter = createRateLimiter(60000, 100);

const createProductSchema = z.object({
  sku: z.string().min(1, "SKU is required").max(100),
  name: z.string().min(1, "Name is required").max(255),
  description: z.string().nullable().optional(),
  unitOfMeasure: z.string().max(50).optional().default("unit"),
  unitPrice: z.number().min(0, "Unit price must be non-negative"),
  reorderPoint: z.number().int().min(0).optional().default(0),
});

const updateProductSchema = z.object({
  sku: z.string().min(1).max(100).optional(),
  name: z.string().min(1).max(255).optional(),
  description: z.string().nullable().optional(),
  unitOfMeasure: z.string().max(50).optional(),
  unitPrice: z.number().min(0).optional(),
  reorderPoint: z.number().int().min(0).optional(),
});

router.get("/", authMiddleware, rateLimiter, async (c) => {
  try {
    const products = await productRepo.findAll();
    return c.json({ data: products.map((p) => p.toJSON()) });
  } catch (error) {
    throw new AppError("Failed to fetch products", 500);
  }
});

router.get("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Product ID is required", 400);

    const product = await productRepo.findById(id);
    if (!product) throw new AppError("Product not found", 404);

    return c.json({ data: product.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to fetch product", 500);
  }
});

router.post("/", authMiddleware, rateLimiter, async (c) => {
  try {
    const body = await c.req.json();
    const validationResult = createProductSchema.safeParse(body);

    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const existingProduct = await productRepo.findBySku(validationResult.data.sku);
    if (existingProduct) {
      throw new AppError("Product with this SKU already exists", 409);
    }

    const product = await productRepo.create({
      id: uuidv4(),
      sku: validationResult.data.sku,
      name: validationResult.data.name,
      description: validationResult.data.description || null,
      unitOfMeasure: validationResult.data.unitOfMeasure || "unit",
      unitPrice: validationResult.data.unitPrice,
      reorderPoint: validationResult.data.reorderPoint || 0,
    });

    c.status(201);
    return c.json({ data: product.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to create product", 500);
  }
});

router.put("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Product ID is required", 400);

    const body = await c.req.json();
    const validationResult = updateProductSchema.safeParse(body);

    if (!validationResult.success) {
      throw new AppError(
        validationResult.error.issues.map((e) => e.message).join(", "),
        400
      );
    }

    const product = await productRepo.update(id, validationResult.data);
    if (!product) throw new AppError("Product not found", 404);

    return c.json({ data: product.toJSON() });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to update product", 500);
  }
});

router.delete("/:id", authMiddleware, rateLimiter, async (c) => {
  try {
    const id: string = c.req.param("id") || "";
    if (!id) throw new AppError("Product ID is required", 400);

    const deleted = await productRepo.delete(id);
    if (!deleted) throw new AppError("Product not found", 404);

    return c.json({ message: "Product deleted successfully" });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to delete product", 500);
  }
});

export default router;