import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import Article from "../models/Article.js";
import User from "../models/User.js";
import Order from "../models/Order.js";
import {
  CATEGORIES,
  PRODUCTS,
  ARTICLES,
  resolveSeedCostPrice,
} from "./seed.js";
import { renderProjectArticleHtml } from "./projectArticles.js";
import {
  loadOptimizedBinaryImage,
  optimizeImageBuffer,
  clearAllImageCache,
} from "../lib/imageOptimizer.js";

/**
 * Đọc file ảnh từ máy hoặc giải mã Base64 và nén sang WebP tối ưu
 * để lưu trực tiếp vào BSON BinData của MongoDB
 */
export async function loadBinaryImage(imagePath, preset = "product") {
  return loadOptimizedBinaryImage(imagePath, preset);
}

export async function seedMongoDB({ force = false } = {}) {
  try {
    if (force) {
      console.log("🔄 [Seed] Đang làm mới dữ liệu để tạo mới toàn bộ bản sao chuẩn...");
      clearAllImageCache();
      await Category.deleteMany({});
      await Product.deleteMany({});
      await Article.deleteMany({});
    }

    // 0. Seed Admin / Dev user 'gay' / 'mafugay' & Support Admin 'VoltCoreSupport'
    const adminPasswordHash = await bcrypt.hash("mafugay", 10);
    const existingAdmin = await User.findOne({ username: "gay" });
    if (!existingAdmin) {
      await User.create({
        username: "gay",
        email: "dev.admin@voltcore.io",
        password: adminPasswordHash,
        role: "admin",
      });
      console.log("👑 [Seed] Đã tạo tài khoản Dev/Admin: gay / mafugay");
    } else {
      existingAdmin.password = adminPasswordHash;
      existingAdmin.role = "admin";
      await existingAdmin.save();
    }

    const supportPasswordHash = await bcrypt.hash("VoltCore@2026", 12);
    const existingSupportAdmin = await User.findOne({
      $or: [{ email: "voltcoresupport@gmail.com" }, { username: "VoltCoreSupport" }],
    });
    if (!existingSupportAdmin) {
      await User.create({
        username: "VoltCoreSupport",
        email: "voltcoresupport@gmail.com",
        password: supportPasswordHash,
        role: "admin",
      });
      console.log("👑 [Seed] Đã tạo tài khoản Support Admin: VoltCoreSupport (VoltCoreSupport@gmail.com)");
    } else if (existingSupportAdmin.role !== "admin") {
      existingSupportAdmin.role = "admin";
      if (!existingSupportAdmin.password) {
        existingSupportAdmin.password = supportPasswordHash;
      }
      await existingSupportAdmin.save();
    }

    // 1. Seed Categories
    const catCount = await Category.countDocuments();
    if (catCount === 0) {
      const catDocs = CATEGORIES.map((c, index) => ({
        key: c.key,
        name: c.name,
        img: c.img,
        order: index + 1,
      }));
      await Category.insertMany(catDocs);
      console.log(`🌱 [Seed] Đã nạp ${catDocs.length} danh mục vào MongoDB.`);
    }

    // 2. Seed Products
    const prodCount = await Product.countDocuments();
    if (prodCount === 0) {
      const prodDocs = await Promise.all(
        PRODUCTS.map(async (p) => {
          const bin = await loadOptimizedBinaryImage(p.img, "product");
          return {
            slug: p.slug,
            name: p.name,
            categoryKey: p.category,
            brand: p.brand,
            specs: p.specs ?? "",
            img: `/api/products/${p.slug}/image`,
            imageData: bin || { data: null, contentType: "image/webp" },
            costPrice: p.costPrice ?? resolveSeedCostPrice(p.slug, p.price),
            price: p.price,
            oldPrice: p.oldPrice ?? null,
            badge: p.badge ?? null,
            stock: p.stock ?? 0,
          };
        })
      );
      await Product.insertMany(prodDocs);
      console.log(`🌱 [Seed] Đã nạp ${prodDocs.length} linh kiện (đã nén ảnh WebP) vào MongoDB.`);
    }

    // 3. Seed Articles
    const artCount = await Article.countDocuments();
    if (artCount === 0) {
      const artDocs = await Promise.all(
        ARTICLES.map(async (a) => {
          const bin = await loadOptimizedBinaryImage(a.img, "article");
          const renderedContent = await renderProjectArticleHtml(a);
          return {
            slug: a.slug,
            title: a.title,
            category: a.category,
            catLabel: a.cat_label ?? a.category,
            catColor: a.cat_color ?? null,
            authorName: a.author,
            avatar: a.avatar || "/assets/icons/userlogo.svg",
            published: a.published,
            minutes: a.minutes ?? 5,
            reads: a.reads ?? 0,
            img: a.img ? `/api/articles/${a.slug}/image` : null,
            imageData: bin || { data: null, contentType: "image/webp" },
            emoji: a.emoji ?? "🔌",
            gradient: a.gradient ?? null,
            excerpt: a.excerpt ?? "",
            tags: a.tags ?? [],
            toc: a.toc ?? [],
            contentHtml: renderedContent,
            featured: Boolean(a.featured),
            approvalStatus: "approved",
          };
        })
      );
      await Article.insertMany(artDocs);
      console.log(`🌱 [Seed] Đã nạp ${artDocs.length} bài viết (đã nén ảnh WebP) vào MongoDB.`);
    }

    // 4. Migration tự động: đồng bộ dữ liệu ảnh nhị phân trực tiếp vào MongoDB cho các document cũ
    const prodsWithoutBinary = await Product.find({
      $or: [
        { "imageData.data": null },
        { imageData: { $exists: false } },
      ],
    });
    if (prodsWithoutBinary.length > 0) {
      let updatedCount = 0;
      for (const p of prodsWithoutBinary) {
        const seedProd = PRODUCTS.find((sp) => sp.slug === p.slug);
        const bin =
          (await loadOptimizedBinaryImage(p.img, "product")) ||
          (seedProd ? await loadOptimizedBinaryImage(seedProd.img, "product") : null);
        if (bin) {
          p.imageData = bin;
          p.img = `/api/products/${p.slug}/image`;
          await p.save();
          updatedCount++;
        }
      }
      if (updatedCount > 0) {
        console.log(`📸 [Sync Image] Đã lưu nhị phân WebP cho ${updatedCount} ảnh sản phẩm vào MongoDB.`);
      }
    }

    const artsWithoutBinary = await Article.find({
      $or: [
        { "imageData.data": null },
        { imageData: { $exists: false } },
      ],
      img: { $ne: null },
    });
    if (artsWithoutBinary.length > 0) {
      let updatedArtCount = 0;
      for (const a of artsWithoutBinary) {
        const seedArt = ARTICLES.find((sa) => sa.slug === a.slug);
        const bin =
          (await loadOptimizedBinaryImage(a.img, "article")) ||
          (seedArt ? await loadOptimizedBinaryImage(seedArt.img, "article") : null);
        if (bin) {
          a.imageData = bin;
          a.img = `/api/articles/${a.slug}/image`;
          await a.save();
          updatedArtCount++;
        }
      }
      if (updatedArtCount > 0) {
        console.log(`📸 [Sync Image] Đã lưu nhị phân WebP cho ${updatedArtCount} ảnh bài viết vào MongoDB.`);
      }
    }

    // 4b. Tự động nén các ảnh cũ chưa phải WebP trong MongoDB để giảm dung lượng tải
    const unoptimizedProds = await Product.find({
      "imageData.data": { $ne: null },
      "imageData.contentType": { $nin: ["image/webp", "image/svg+xml"] },
    }).select("_id slug imageData");
    for (const p of unoptimizedProds) {
      const opt = await optimizeImageBuffer(p.imageData.data, p.imageData.contentType, "product");
      if (opt?.data) {
        await Product.updateOne({ _id: p._id }, { $set: { imageData: opt } });
      }
    }

    const unoptimizedArts = await Article.find({
      "imageData.data": { $ne: null },
      "imageData.contentType": { $nin: ["image/webp", "image/svg+xml"] },
    }).select("_id slug imageData");
    for (const a of unoptimizedArts) {
      const opt = await optimizeImageBuffer(a.imageData.data, a.imageData.contentType, "article");
      if (opt?.data) {
        await Article.updateOne({ _id: a._id }, { $set: { imageData: opt } });
      }
    }

    // 5. Migration tự động: khởi tạo giá gốc (costPrice) cho mọi sản phẩm & đơn hàng cũ trong MongoDB
    const prodsMissingCost = await Product.find({
      $or: [
        { costPrice: { $exists: false } },
        { costPrice: null },
        { costPrice: { $lte: 0 } },
      ],
      price: { $gt: 0 },
    });
    if (prodsMissingCost.length > 0) {
      let migratedCostCount = 0;
      for (const p of prodsMissingCost) {
        p.costPrice = resolveSeedCostPrice(p.slug, p.price);
        await p.save();
        migratedCostCount++;
      }
      console.log(`💰 [Migration] Đã cập nhật giá gốc (costPrice) cho ${migratedCostCount} linh kiện trong MongoDB.`);
    }

    // Đồng bộ costPrice cho các item trong đơn hàng cũ (nếu chưa có snapshot giá gốc)
    const allProdsForCost = await Product.find().select("slug name costPrice price").lean();
    const costBySlug = {};
    for (const p of allProdsForCost) {
      costBySlug[p.slug] = Number(p.costPrice) > 0 ? Number(p.costPrice) : resolveSeedCostPrice(p.slug, p.price);
    }
    const existingOrders = await Order.find({
      "items.costPrice": { $in: [null, 0] },
    });
    if (existingOrders.length > 0) {
      let migratedOrderCount = 0;
      for (const ord of existingOrders) {
        let changed = false;
        for (const item of ord.items) {
          if ((!item.costPrice || item.costPrice <= 0) && item.price > 0) {
            item.costPrice =
              costBySlug[item.slug] ?? resolveSeedCostPrice(item.slug, item.price);
            changed = true;
          }
        }
        if (changed) {
          await ord.save();
          migratedOrderCount++;
        }
      }
      if (migratedOrderCount > 0) {
        console.log(`📈 [Migration] Đã đồng bộ giá gốc cho ${migratedOrderCount} đơn hàng lịch sử.`);
      }
    }
  } catch (err) {
    console.error("⚠️ [Seed] Lỗi khi nạp seed data vào MongoDB:", err.message);
  }
}
