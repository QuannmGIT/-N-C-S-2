import { Router } from "express";
import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import Article from "../models/Article.js";
import { ApiError } from "../handler/error.js";
import {
  extractBuffer,
  loadOptimizedBinaryImage,
  optimizeImageBuffer,
  optimizeInlineHtmlImages,
  serveCachedImage,
  invalidateArticleImage,
} from "../lib/imageOptimizer.js";
import { CATEGORIES, PRODUCTS, ARTICLES } from "../database/seed.js";
import { rankProductsByQuery, rankArticlesByQuery } from "../lib/fuzzySearch.js";
import { sanitizeArticleHtml } from "../lib/sanitizeHtml.js";
import { requireVerifiedAccount, acquireAccountPostSlot } from "../lib/postGuard.js";

const catalogRouter = Router();

const PUBLIC_ROOT = path.resolve(import.meta.dirname, "../../../electrical-store/public");
const DIST_ROOT = path.resolve(import.meta.dirname, "../../../electrical-store/dist");

function resolveSafeAssetPath(rootDir, relativeCleanPath) {
  const resolved = path.resolve(rootDir, relativeCleanPath);
  if (resolved !== rootDir && !resolved.startsWith(rootDir + path.sep)) {
    return null;
  }
  return resolved;
}

function toBuffer(data) {
  if (!data) return null;
  if (Buffer.isBuffer(data)) return data;
  if (typeof data.value === "function") {
    const val = data.value(true);
    if (Buffer.isBuffer(val)) return val;
  }
  if (Buffer.isBuffer(data.buffer)) return data.buffer;
  if (data.buffer && (data.buffer instanceof ArrayBuffer || ArrayBuffer.isView(data.buffer))) {
    return Buffer.from(data.buffer);
  }
  try {
    return Buffer.from(data);
  } catch {
    return null;
  }
}

// GET /api/categories
catalogRouter.get("/categories", async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.json(CATEGORIES.map((c) => ({
        key: c.key,
        name: c.name,
        img: c.img,
        productCount: PRODUCTS.filter((p) => p.category === c.key).length,
      })));
    }

    const categories = await Category.find().sort({ order: 1 }).lean();
    const result = await Promise.all(
      categories.map(async (c) => {
        const count = await Product.countDocuments({
          categoryKey: c.key,
          isDeleted: { $ne: true },
          stock: { $gt: 0 },
        });
        return { key: c.key, name: c.name, img: c.img, productCount: count };
      })
    );
    res.json(result);
  } catch (err) {
    // Fallback seed
    res.json(CATEGORIES.map((c) => ({
      key: c.key,
      name: c.name,
      img: c.img,
      productCount: PRODUCTS.filter((p) => p.category === c.key).length,
    })));
  }
});

// GET /api/products/:slug/image - Phục vụ ảnh WebP qua bộ nhớ đệm LRU + ETag + hỗ trợ ?w=...
catalogRouter.get("/products/:slug/image", async (req, res, next) => {
  try {
    const { slug } = req.params;
    await serveCachedImage(req, res, {
      cacheNamespace: "prod",
      slug,
      width: req.query.w,
      loader: async () => {
        let prod = null;
        try {
          if (mongoose.connection.readyState === 1) {
            const query = mongoose.Types.ObjectId.isValid(slug)
              ? { $or: [{ slug }, { _id: slug }] }
              : { slug };
            prod = await Product.findOne(query).select("imageData img").lean();
          }
        } catch {
          // Tiếp tục xuống cơ chế fallback nếu chưa kết nối được DB
        }

        // 1. Dữ liệu nhị phân từ MongoDB (BinData)
        if (prod?.imageData?.data) {
          const buf = extractBuffer(prod.imageData.data);
          if (buf && buf.length > 0) {
            const ct = prod.imageData.contentType || "image/webp";
            if (ct !== "image/webp" && ct !== "image/svg+xml") {
              return optimizeImageBuffer(buf, ct, "product");
            }
            return { data: buf, contentType: ct };
          }
        }

        // 2. Ảnh Base64 nếu có
        if (prod?.img && prod.img.startsWith("data:")) {
          return loadOptimizedBinaryImage(prod.img, "product");
        }

        // 3. Fallback đọc file ảnh vật lý từ đĩa và nén WebP vào cache
        const seedProd = PRODUCTS.find((p) => p.slug === slug);
        const candidatePaths = [
          prod?.img && !prod.img.includes("/image") ? prod.img : null,
          seedProd?.img,
          `/assets/products/${slug}.png`,
          `/assets/products/${slug}.jpg`,
        ].filter(Boolean);

        for (const relPath of candidatePaths) {
          const clean = relPath.replace(/^\/+/, "").split("?")[0];
          const possibleFilePaths = [
            resolveSafeAssetPath(PUBLIC_ROOT, clean),
            resolveSafeAssetPath(DIST_ROOT, clean),
          ].filter(Boolean);
          for (const fullPath of possibleFilePaths) {
            if (fs.existsSync(fullPath)) {
              const fileBuf = fs.readFileSync(fullPath);
              const ext = path.extname(fullPath).toLowerCase();
              const contentType =
                ext === ".jpg" || ext === ".jpeg"
                  ? "image/jpeg"
                  : ext === ".webp"
                  ? "image/webp"
                  : "image/png";
              return optimizeImageBuffer(fileBuf, contentType, "product");
            }
          }
        }

        return null;
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products
catalogRouter.get("/products", async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(48, Math.max(1, parseInt(req.query.limit) || 12));
    const { category, q, sort } = req.query;

    if (mongoose.connection.readyState !== 1) {
      let filtered = [...PRODUCTS];
      if (category && category !== "all") {
        filtered = filtered.filter((p) => p.category === category);
      }
      if (q && q.trim()) {
        filtered = rankProductsByQuery(filtered, q);
      }
      if (sort === "price-asc") filtered.sort((a, b) => a.price - b.price);
      else if (sort === "price-desc") filtered.sort((a, b) => b.price - a.price);
      else if (sort === "name") filtered.sort((a, b) => a.name.localeCompare(b.name));

      const total = filtered.length;
      const items = filtered.slice((page - 1) * limit, page * limit).map((p) => ({
        slug: p.slug,
        name: p.name,
        category: p.category,
        brand: p.brand,
        specs: p.specs,
        img: `/api/products/${p.slug}/image`,
        price: p.price,
        oldPrice: p.oldPrice ?? null,
        badge: p.badge ?? null,
        stock: p.stock ?? 20,
      }));
      return res.json({
        items,
        total,
        page,
        limit,
        pages: Math.max(1, Math.ceil(total / limit)),
      });
    }

    const filter = { isDeleted: { $ne: true }, stock: { $gt: 0 } };
    if (category && category !== "all") {
      filter.categoryKey = category;
    }

    if (q && q.trim()) {
      const allRows = await Product.find(filter)
        .select("-imageData.data")
        .sort({ _id: 1 })
        .lean();

      let ranked = rankProductsByQuery(allRows, q);
      if (sort === "price-asc") ranked = [...ranked].sort((a, b) => a.price - b.price);
      else if (sort === "price-desc") ranked = [...ranked].sort((a, b) => b.price - a.price);
      else if (sort === "name") ranked = [...ranked].sort((a, b) => a.name.localeCompare(b.name));

      const total = ranked.length;
      const items = ranked.slice((page - 1) * limit, page * limit).map((r) => ({
        slug: r.slug,
        name: r.name,
        category: r.categoryKey,
        brand: r.brand,
        specs: r.specs,
        img: r.img && r.img.startsWith("/api/products/") ? r.img : `/api/products/${r.slug}/image`,
        price: r.price,
        oldPrice: r.oldPrice ?? null,
        badge: r.badge ?? null,
        stock: r.stock,
      }));

      return res.json({
        items,
        total,
        page,
        limit,
        pages: Math.max(1, Math.ceil(total / limit)),
      });
    }

    let sortOption = { _id: 1 };
    if (sort === "price-asc") sortOption = { price: 1, _id: 1 };
    else if (sort === "price-desc") sortOption = { price: -1, _id: 1 };
    else if (sort === "name") sortOption = { name: 1, _id: 1 };

    const total = await Product.countDocuments(filter);
    const rows = await Product.find(filter)
      .select("-imageData.data")
      .sort(sortOption)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const items = rows.map((r) => ({
      slug: r.slug,
      name: r.name,
      category: r.categoryKey,
      brand: r.brand,
      specs: r.specs,
      img: r.img && r.img.startsWith("/api/products/") ? r.img : `/api/products/${r.slug}/image`,
      price: r.price,
      oldPrice: r.oldPrice ?? null,
      badge: r.badge ?? null,
      stock: r.stock,
    }));

    res.json({
      items,
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:slug
catalogRouter.get("/products/:slug", async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      const p = PRODUCTS.find((item) => item.slug === req.params.slug);
      if (!p) return next(ApiError.notFound("Product not found"));
      return res.json({
        slug: p.slug,
        name: p.name,
        category: p.category,
        brand: p.brand,
        specs: p.specs,
        img: `/api/products/${p.slug}/image`,
        price: p.price,
        oldPrice: p.oldPrice ?? null,
        badge: p.badge ?? null,
        stock: p.stock ?? 20,
      });
    }

    const r = await Product.findOne({
      slug: req.params.slug,
      isDeleted: { $ne: true },
      stock: { $gt: 0 },
    })
      .select("-imageData.data")
      .lean();
    if (!r) return next(ApiError.notFound("Product not found"));
    res.json({
      slug: r.slug,
      name: r.name,
      category: r.categoryKey,
      brand: r.brand,
      specs: r.specs,
      img: `/api/products/${r.slug}/image`,
      price: r.price,
      oldPrice: r.oldPrice ?? null,
      badge: r.badge ?? null,
      stock: r.stock,
    });
  } catch (err) {
    const p = PRODUCTS.find((item) => item.slug === req.params.slug);
    if (p) {
      return res.json({
        slug: p.slug,
        name: p.name,
        category: p.category,
        brand: p.brand,
        specs: p.specs,
        img: `/api/products/${p.slug}/image`,
        price: p.price,
        oldPrice: p.oldPrice ?? null,
        badge: p.badge ?? null,
        stock: p.stock ?? 20,
      });
    }
    next(err);
  }
});

const ARTICLE_STATIC_MAP = {
  "esp32-guide": "assets/posts/esp32 getting started.png",
  "arduino-r3-vs-r4": "assets/posts/r3r4.png",
  "i2c-spi-uart": "assets/posts/uartvsi2cvsspi.png",
  "tflite-esp32": "assets/posts/speechrec.png",
  "iot-power-tips": "assets/posts/optimize.png",
  "pwm-guide": "assets/posts/controlling led.png",
  "smart-home-hub": "assets/posts/esp32homeassistant.png",
  "soldering-101": "assets/posts/soldering.png",
  "mqtt-esp32": "assets/posts/mqtt.png",
  "chatgpt-robot-arm": "assets/posts/chatgpt+esp32.png",
};

// GET /api/articles/:slug/image - Phục vụ ảnh bài viết WebP qua bộ nhớ đệm LRU + ETag + hỗ trợ ?w=...
catalogRouter.get("/articles/:slug/image", async (req, res, next) => {
  try {
    const { slug } = req.params;
    await serveCachedImage(req, res, {
      cacheNamespace: "art",
      slug,
      width: req.query.w,
      loader: async () => {
        let art = null;
        try {
          if (mongoose.connection.readyState === 1) {
            const query = mongoose.Types.ObjectId.isValid(slug)
              ? { $or: [{ slug }, { _id: slug }] }
              : { slug };
            art = await Article.findOne(query).select("imageData img").lean();
          }
        } catch {
          // Tiếp tục xuống cơ chế fallback nếu chưa kết nối được DB
        }

        // 1. Dữ liệu nhị phân từ MongoDB (BinData)
        if (art?.imageData?.data) {
          const buf = extractBuffer(art.imageData.data);
          if (buf && buf.length > 0) {
            const ct = art.imageData.contentType || "image/webp";
            if (ct !== "image/webp" && ct !== "image/svg+xml") {
              return optimizeImageBuffer(buf, ct, "article");
            }
            return { data: buf, contentType: ct };
          }
        }

        // 2. Ảnh Base64 nếu có
        if (art?.img && art.img.startsWith("data:")) {
          return loadOptimizedBinaryImage(art.img, "article");
        }

        // 3. Fallback đọc file ảnh bài viết từ đĩa và nén WebP vào cache
        const seedArt = ARTICLES.find((a) => a.slug === slug);
        const candidatePaths = [
          art?.img && !art.img.includes("/image") ? art.img : null,
          seedArt?.img,
          ARTICLE_STATIC_MAP[slug],
          `/assets/posts/${slug}.png`,
          `/assets/posts/${slug}.jpg`,
        ].filter(Boolean);

        for (const relPath of candidatePaths) {
          const clean = relPath.replace(/^\/+/, "").split("?")[0];
          const possibleFilePaths = [
            resolveSafeAssetPath(PUBLIC_ROOT, clean),
            resolveSafeAssetPath(DIST_ROOT, clean),
          ].filter(Boolean);
          for (const fullPath of possibleFilePaths) {
            if (fs.existsSync(fullPath)) {
              const fileBuf = fs.readFileSync(fullPath);
              const ext = path.extname(fullPath).toLowerCase();
              const contentType =
                ext === ".jpg" || ext === ".jpeg"
                  ? "image/jpeg"
                  : ext === ".webp"
                  ? "image/webp"
                  : "image/png";
              return optimizeImageBuffer(fileBuf, contentType, "article");
            }
          }
        }

        return null;
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/articles
catalogRouter.get("/articles", async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
    const { category, q, sort } = req.query;

    if (mongoose.connection.readyState !== 1) {
      let filtered = [...ARTICLES];
      if (category && category !== "All") {
        filtered = filtered.filter((a) => a.category === category);
      }
      if (q && q.trim()) {
        filtered = rankArticlesByQuery(filtered, q);
      } else if (sort === "oldest") {
        filtered.reverse();
      } else if (sort === "popular") {
        filtered.sort((a, b) => (b.reads || 0) - (a.reads || 0));
      } else if (sort === "shortest") {
        filtered.sort((a, b) => (a.minutes || 5) - (b.minutes || 5));
      }

      const total = filtered.length;
      const items = filtered.slice((page - 1) * limit, page * limit).map((a) => ({
        slug: a.slug,
        title: a.title,
        category: a.category,
        catLabel: a.cat_label ?? a.category,
        catColor: a.cat_color,
        author: a.author,
        avatar: a.avatar || "/assets/icons/userlogo.svg",
        published: a.published,
        minutes: a.minutes ?? 5,
        reads: a.reads || 0,
        img: a.img || ARTICLE_STATIC_MAP[a.slug] ? `/api/articles/${a.slug}/image` : null,
        emoji: a.emoji ?? "🔌",
        gradient: a.gradient,
        excerpt: a.excerpt,
        tags: a.tags ?? [],
        featured: Boolean(a.featured),
      }));
      return res.json({
        items,
        total,
        page,
        limit,
        pages: Math.max(1, Math.ceil(total / limit)),
      });
    }

    const filter = {
      isDeleted: { $ne: true },
      approvalStatus: { $nin: ["pending", "rejected"] },
    };
    if (category && category !== "All") {
      filter.category = category;
    }

    if (q && q.trim()) {
      const allRows = await Article.find(filter)
        .select("-imageData.data")
        .sort({ featured: -1, _id: 1 })
        .lean();

      let ranked = rankArticlesByQuery(allRows, q);
      if (sort === "oldest") ranked = [...ranked].reverse();
      else if (sort === "popular") ranked = [...ranked].sort((a, b) => (b.reads || 0) - (a.reads || 0));
      else if (sort === "shortest") ranked = [...ranked].sort((a, b) => (a.minutes || 5) - (b.minutes || 5));

      const total = ranked.length;
      const items = ranked.slice((page - 1) * limit, page * limit).map((r) => ({
        slug: r.slug,
        title: r.title,
        category: r.category,
        catLabel: r.catLabel ?? r.category,
        catColor: r.catColor,
        author: r.authorName,
        avatar: r.avatar,
        published: r.published,
        minutes: r.minutes,
        reads: r.reads,
        img: (r.img && !r.img.includes("null")) || ARTICLE_STATIC_MAP[r.slug] ? `/api/articles/${r.slug}/image` : null,
        emoji: r.emoji,
        gradient: r.gradient,
        excerpt: r.excerpt,
        tags: r.tags ?? [],
        featured: r.featured,
      }));

      return res.json({
        items,
        total,
        page,
        limit,
        pages: Math.max(1, Math.ceil(total / limit)),
      });
    }

    let sortOption = { featured: -1, _id: -1 };
    if (sort === "oldest") sortOption = { _id: 1 };
    else if (sort === "popular") sortOption = { reads: -1, _id: -1 };
    else if (sort === "shortest") sortOption = { minutes: 1, _id: -1 };

    const total = await Article.countDocuments(filter);
    const rows = await Article.find(filter)
      .select("-imageData.data")
      .sort(sortOption)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const items = rows.map((r) => ({
      slug: r.slug,
      title: r.title,
      category: r.category,
      catLabel: r.catLabel ?? r.category,
      catColor: r.catColor,
      author: r.authorName,
      avatar: r.avatar,
      published: r.published,
      minutes: r.minutes,
      reads: r.reads,
      img: (r.img && !r.img.includes("null")) || ARTICLE_STATIC_MAP[r.slug] ? `/api/articles/${r.slug}/image` : null,
      emoji: r.emoji,
      gradient: r.gradient,
      excerpt: r.excerpt,
      tags: r.tags ?? [],
      featured: r.featured,
    }));

    res.json({
      items,
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    const page = Math.max(1, parseInt(req.query?.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query?.limit) || 10));
    const items = ARTICLES.slice((page - 1) * limit, page * limit).map((a) => ({
      slug: a.slug,
      title: a.title,
      category: a.category,
      catLabel: a.cat_label ?? a.category,
      catColor: a.cat_color,
      author: a.author,
      avatar: a.avatar || "/assets/icons/userlogo.svg",
      published: a.published,
      minutes: a.minutes ?? 5,
      reads: a.reads || 0,
      img: a.img || ARTICLE_STATIC_MAP[a.slug] ? `/api/articles/${a.slug}/image` : null,
      emoji: a.emoji ?? "🔌",
      gradient: a.gradient,
      excerpt: a.excerpt,
      tags: a.tags ?? [],
      featured: Boolean(a.featured),
    }));
    res.json({
      items,
      total: ARTICLES.length,
      page,
      limit,
      pages: Math.max(1, Math.ceil(ARTICLES.length / limit)),
    });
  }
});

function buildTopAuthorsFromSeed(limit) {
  const map = new Map();
  for (const a of ARTICLES) {
    const name = String(a.author || "").trim();
    if (!name) continue;
    const prev = map.get(name) || {
      name,
      count: 0,
      totalReads: 0,
      avatar: a.avatar || "/assets/icons/userlogo.svg",
    };
    prev.count += 1;
    prev.totalReads += Number(a.reads || 0);
    map.set(name, prev);
  }
  return [...map.values()]
    .sort((a, b) => b.count - a.count || b.totalReads - a.totalReads || a.name.localeCompare(b.name))
    .slice(0, limit);
}

// GET /api/articles/authors - Top tác giả đăng nhiều bài nhất theo số liệu thực tế trong MongoDB
catalogRouter.get("/articles/authors", async (req, res) => {
  const limit = Math.min(12, Math.max(1, parseInt(req.query.limit) || 3));
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.json({ items: buildTopAuthorsFromSeed(limit) });
    }

    const rows = await Article.aggregate([
      {
        $match: {
          isDeleted: { $ne: true },
          approvalStatus: { $nin: ["pending", "rejected"] },
          authorName: { $exists: true, $nin: [null, ""] },
        },
      },
      {
        $group: {
          _id: { $trim: { input: "$authorName" } },
          count: { $sum: 1 },
          totalReads: { $sum: { $ifNull: ["$reads", 0] } },
          avatars: { $push: "$avatar" },
        },
      },
      { $match: { _id: { $ne: "" } } },
      { $sort: { count: -1, totalReads: -1, _id: 1 } },
      { $limit: limit },
    ]);

    const items = rows.map((r) => {
      const customAvatar = (r.avatars || []).find(
        (av) => av && av !== "/assets/icons/userlogo.svg"
      );
      return {
        name: r._id,
        count: r.count,
        totalReads: r.totalReads || 0,
        avatar: customAvatar || "/assets/icons/userlogo.svg",
      };
    });

    res.json({ items });
  } catch {
    res.json({ items: buildTopAuthorsFromSeed(limit) });
  }
});

// GET /api/articles/:slug
catalogRouter.get("/articles/:slug", async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      const art = ARTICLES.find((a) => a.slug === req.params.slug);
      if (!art) return next(ApiError.notFound("Article not found"));
      return res.json({
        slug: art.slug,
        title: art.title,
        category: art.category,
        catLabel: art.cat_label ?? art.category,
        catColor: art.cat_color,
        author: art.author,
        avatar: art.avatar || "/assets/icons/userlogo.svg",
        published: art.published,
        minutes: art.minutes ?? 5,
        reads: art.reads || 0,
        img: art.img || ARTICLE_STATIC_MAP[art.slug] ? `/api/articles/${art.slug}/image` : null,
        emoji: art.emoji ?? "🔌",
        gradient: art.gradient,
        excerpt: art.excerpt,
        tags: art.tags ?? [],
        toc: art.toc ?? [],
        content: art.content,
        featured: Boolean(art.featured),
      });
    }

    const r = await Article.findOne({
      slug: req.params.slug,
      isDeleted: { $ne: true },
    })
      .select("-imageData.data")
      .lean();
    if (!r) return next(ApiError.notFound("Article not found"));

    const isUnapproved = r.approvalStatus === "pending" || r.approvalStatus === "rejected";
    if (isUnapproved) {
      const isAdmin = req.session?.role === "admin";
      const isAuthor =
        (r.authorId && req.session?.userId && r.authorId.toString() === req.session.userId) ||
        (r.authorName && req.session?.username && r.authorName === req.session.username);
      if (!isAdmin && !isAuthor) {
        return next(ApiError.notFound("Bài viết đang chờ xét duyệt hoặc không tồn tại"));
      }
    } else {
      await Article.updateOne({ _id: r._id }, { $inc: { reads: 1 } });
      r.reads = (r.reads || 0) + 1;
    }

    res.json({
      slug: r.slug,
      title: r.title,
      category: r.category,
      catLabel: r.catLabel ?? r.category,
      catColor: r.catColor,
      author: r.authorName,
      avatar: r.avatar,
      published: r.published,
      minutes: r.minutes,
      reads: r.reads,
      img: (r.img && !r.img.includes("null")) || ARTICLE_STATIC_MAP[r.slug] ? `/api/articles/${r.slug}/image` : null,
      emoji: r.emoji,
      gradient: r.gradient,
      excerpt: r.excerpt,
      tags: r.tags ?? [],
      toc: r.toc ?? [],
      content: r.contentHtml,
      featured: r.featured,
    });
  } catch (err) {
    const art = ARTICLES.find((a) => a.slug === req.params.slug);
    if (art) {
      return res.json({
        slug: art.slug,
        title: art.title,
        category: art.category,
        catLabel: art.cat_label ?? art.category,
        catColor: art.cat_color,
        author: art.author,
        avatar: art.avatar || "/assets/icons/userlogo.svg",
        published: art.published,
        minutes: art.minutes ?? 5,
        reads: art.reads || 0,
        img: art.img || ARTICLE_STATIC_MAP[art.slug] ? `/api/articles/${art.slug}/image` : null,
        emoji: art.emoji ?? "🔌",
        gradient: art.gradient,
        excerpt: art.excerpt,
        tags: art.tags ?? [],
        toc: art.toc ?? [],
        content: art.content,
        featured: Boolean(art.featured),
      });
    }
    next(err);
  }
});

function extractTocFromHtml(html) {
  if (!html) return [];
  const matches = [...String(html).matchAll(/<h2[^>]*>(.*?)<\/h2>/gi)];
  return matches.map((m) => m[1].replace(/<[^>]+>/g, "").trim()).filter(Boolean);
}

// POST /api/articles (Đăng bài viết mới của người dùng — Bắt buộc có tài khoản & giới hạn 1 bài / 10 phút)
catalogRouter.post("/articles", async (req, res, next) => {
  let releaseSlot = null;
  try {
    const account = await requireVerifiedAccount(req);

    const {
      title,
      category,
      minutes,
      excerpt,
      contentHtml,
      img,
      tags,
    } = req.body ?? {};

    if (!title || !String(title).trim()) {
      return next(ApiError.badRequest("Vui lòng nhập tiêu đề bài viết"));
    }
    if (String(title).trim().length > 180) {
      return next(ApiError.badRequest("Tiêu đề bài viết tối đa 180 ký tự"));
    }
    if (!category || !String(category).trim()) {
      return next(ApiError.badRequest("Vui lòng chọn chuyên mục bài viết"));
    }

    const ALLOWED_BLOG_CATS = [
      "Tutorials",
      "Projects",
      "Reviews",
      "Technical",
      "AI & IoT",
      "Tips & Tricks",
      "Hardware",
      "News",
    ];
    const cleanCategory = ALLOWED_BLOG_CATS.includes(String(category).trim())
      ? String(category).trim()
      : "Tutorials";

    const rawContent =
      contentHtml && String(contentHtml).trim()
        ? String(contentHtml).trim()
        : `<p>${String(excerpt || title).trim()}</p>`;

    const sanitizedHtml = await optimizeInlineHtmlImages(
      sanitizeArticleHtml(rawContent)
    );
    if (!sanitizedHtml) {
      return next(ApiError.badRequest("Nội dung bài viết không hợp lệ"));
    }

    // Kiểm tra và khóa giới hạn 1 bài viết / 10 phút trên mỗi tài khoản
    releaseSlot = await acquireAccountPostSlot(account._id);

    const baseSlug = String(title)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "")
      .slice(0, 80);

    const slug = `${baseSlug || "post"}-${Date.now().toString().slice(-5)}`;

    const now = new Date();
    const dateFormatted = now.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const parsedTags = (
      Array.isArray(tags)
        ? tags
        : typeof tags === "string" && tags.trim()
        ? tags.split(",")
        : []
    )
      .map((t) => String(t).trim().slice(0, 30))
      .filter(Boolean)
      .slice(0, 12);

    const calculatedMinutes =
      Number(minutes) > 0
        ? Math.min(120, Math.max(1, Math.round(Number(minutes))))
        : Math.max(
            2,
            Math.ceil(
              sanitizedHtml
                .replace(/<[^>]+>/g, " ")
                .trim()
                .split(/\s+/).length / 160
            )
          );

    const bin = await loadOptimizedBinaryImage(img, "article");
    const safeExternalImg =
      !bin &&
      typeof img === "string" &&
      (img.startsWith("https://") || img.startsWith("/assets/"))
        ? img.trim().slice(0, 500)
        : null;

    const article = await Article.create({
      slug,
      title: String(title).trim().slice(0, 180),
      category: cleanCategory,
      catLabel: cleanCategory,
      authorName: account.username,
      authorId: account._id,
      avatar: account.avatar || "/assets/icons/userlogo.svg",
      published: dateFormatted,
      minutes: calculatedMinutes,
      reads: 0,
      img: bin ? `/api/articles/${slug}/image` : safeExternalImg,
      imageData: bin || { data: null, contentType: "image/webp" },
      emoji: "🔌",
      excerpt: excerpt ? String(excerpt).trim().slice(0, 500) : "",
      contentHtml: sanitizedHtml,
      tags: parsedTags,
      toc: extractTocFromHtml(sanitizedHtml),
      featured: false,
      approvalStatus: "pending",
      rejectionReason: "",
      reviewedAt: null,
      reviewedBy: "",
      isDeleted: false,
    });

    res.json({ success: true, article, slug: article.slug });
  } catch (err) {
    if (releaseSlot) await releaseSlot();
    next(err);
  }
});

// GET /api/user/articles (Danh sách bài viết của người dùng hiện tại)
catalogRouter.get("/user/articles", async (req, res, next) => {
  try {
    const account = await requireVerifiedAccount(req);

    const query = {
      $or: [
        { authorId: account._id },
        { authorId: null, authorName: account.username },
      ],
      isDeleted: { $ne: true },
    };

    const articles = await Article.find(query)
      .select("-imageData.data")
      .sort({ createdAt: -1 })
      .lean();
    res.json(articles);
  } catch (err) {
    next(err);
  }
});

// PUT /api/user/articles/:id (Cập nhật bài viết của chính tài khoản người dùng)
catalogRouter.put("/user/articles/:id", async (req, res, next) => {
  try {
    const account = await requireVerifiedAccount(req);
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(ApiError.notFound("Không tìm thấy bài viết"));
    }

    const article = await Article.findById(req.params.id);
    if (!article || article.isDeleted) {
      return next(ApiError.notFound("Không tìm thấy bài viết"));
    }

    const isOwner = article.authorId
      ? article.authorId.toString() === account._id.toString()
      : article.authorName === account.username;

    if (!isOwner && account.role !== "admin") {
      return next(ApiError.forbidden("Bạn không có quyền chỉnh sửa bài viết này"));
    }

    const {
      title,
      category,
      minutes,
      excerpt,
      contentHtml,
      img,
      tags,
    } = req.body ?? {};

    if (!title || !String(title).trim()) {
      return next(ApiError.badRequest("Vui lòng nhập tiêu đề bài viết"));
    }
    if (!category || !String(category).trim()) {
      return next(ApiError.badRequest("Vui lòng chọn chuyên mục bài viết"));
    }

    const updateData = {
      title: String(title).trim().slice(0, 180),
      category: String(category).trim(),
      catLabel: String(category).trim(),
      approvalStatus: "pending",
      rejectionReason: "",
      reviewedAt: null,
      reviewedBy: "",
    };
    if (minutes !== undefined) {
      updateData.minutes =
        Number(minutes) > 0 ? Math.min(120, Math.round(Number(minutes))) : 5;
    }
    if (excerpt !== undefined) {
      updateData.excerpt = String(excerpt).trim().slice(0, 500);
    }
    if (contentHtml !== undefined) {
      const sanitized = await optimizeInlineHtmlImages(
        sanitizeArticleHtml(contentHtml)
      );
      if (!sanitized) {
        return next(ApiError.badRequest("Nội dung bài viết không hợp lệ"));
      }
      updateData.contentHtml = sanitized;
      updateData.toc = extractTocFromHtml(sanitized);
    }
    if (img !== undefined) {
      const rawImg = String(img || "").trim();
      if (rawImg) {
        const bin = await loadOptimizedBinaryImage(rawImg, "article");
        if (bin) {
          invalidateArticleImage(article.slug);
          updateData.imageData = bin;
          updateData.img = `/api/articles/${article.slug}/image?v=${Date.now()}`;
        } else if (rawImg.startsWith("https://") || rawImg.startsWith("/")) {
          updateData.img = rawImg.slice(0, 500);
        }
      } else {
        invalidateArticleImage(article.slug);
        updateData.img = null;
        updateData.imageData = { data: null, contentType: "image/webp" };
      }
    }
    if (tags !== undefined) {
      updateData.tags = (
        Array.isArray(tags)
          ? tags
          : typeof tags === "string"
          ? tags.split(",")
          : []
      )
        .map((t) => String(t).trim().slice(0, 30))
        .filter(Boolean)
        .slice(0, 12);
    }

    const updated = await Article.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
    }).select("-imageData.data");
    res.json({ success: true, article: updated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/user/articles/:id (Xóa hoặc ẩn bài viết của người dùng)
catalogRouter.delete("/user/articles/:id", async (req, res, next) => {
  try {
    const account = await requireVerifiedAccount(req);
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(ApiError.notFound("Không tìm thấy bài viết"));
    }

    const article = await Article.findById(req.params.id);
    if (!article) return next(ApiError.notFound("Không tìm thấy bài viết"));

    const isOwner = article.authorId
      ? article.authorId.toString() === account._id.toString()
      : article.authorName === account.username;

    if (!isOwner && account.role !== "admin") {
      return next(ApiError.forbidden("Bạn không có quyền xóa bài viết này"));
    }

    article.isDeleted = true;
    await article.save();
    res.json({ success: true, message: `Đã xóa bài viết ${article.title}` });
  } catch (err) {
    next(err);
  }
});

export default catalogRouter;
