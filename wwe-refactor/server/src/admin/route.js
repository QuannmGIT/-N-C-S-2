import { Router } from "express";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Article from "../models/Article.js";
import Order from "../models/Order.js";
import PaymentSetting from "../models/PaymentSetting.js";
import ContactMessage, { CONTACT_STATUSES } from "../models/ContactMessage.js";
import { ApiError } from "../handler/error.js";
import fixedWindowLimiter from "../handler/rate-limit.js";
import { sanitizeArticleHtml, sanitizePlainText } from "../lib/sanitizeHtml.js";
import { seedMongoDB } from "../database/seed-mongo.js";
import {
  loadOptimizedBinaryImage,
  optimizeInlineHtmlImages,
  invalidateProductImage,
  invalidateArticleImage,
} from "../lib/imageOptimizer.js";
import { resolveSeedCostPrice } from "../database/seed.js";
import {
  getEffectivePaymentConfig,
  fetchRecentBankTransactions,
} from "../orders/paymentVerifier.js";

const adminRouter = Router();

const adminLoginLimiter = fixedWindowLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: "Quá nhiều lần đăng nhập Admin thất bại, vui lòng thử lại sau 15 phút.",
});

function regenerateSession(req) {
  return new Promise((resolve, reject) =>
    req.session.regenerate((err) => (err ? reject(err) : resolve()))
  );
}

function requireAdmin(req, res, next) {
  if (req.session?.role !== "admin") {
    return next(ApiError.forbidden("Yêu cầu quyền Dev/Admin"));
  }
  next();
}

/**
 * 1. Đăng nhập dành riêng cho Dev / Admin (có Rate Limit + chống Session Fixation)
 */
adminRouter.post("/login", adminLoginLimiter, async (req, res, next) => {
  try {
    const { username, password } = req.body ?? {};
    if (!username || !password) {
      return next(ApiError.badRequest("Vui lòng nhập tài khoản và mật khẩu"));
    }

    const rawIdentity = String(username).trim();
    const admin = rawIdentity.includes("@")
      ? await User.findOne({ email: rawIdentity.toLowerCase() })
      : await User.findOne({
          username: { $regex: `^${rawIdentity.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
        });
    if (!admin || admin.role !== "admin") {
      return next(ApiError.unauthorized("Tài khoản không có quyền Admin"));
    }

    const isMatch = await bcrypt.compare(String(password), admin.password);
    if (!isMatch) {
      return next(ApiError.unauthorized("Mật khẩu không chính xác"));
    }

    // Xoay vòng Session ID trước khi gán quyền Admin (chống Session Fixation)
    await regenerateSession(req);
    req.session.userId = admin._id.toString();
    req.session.username = admin.username;
    req.session.role = "admin";

    res.json({
      success: true,
      username: admin.username,
      role: admin.role,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 2. Đăng xuất Admin
 */
adminRouter.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

/**
 * 3. Kiểm tra phiên đăng nhập Admin hiện tại
 */
adminRouter.get("/me", async (req, res) => {
  if (req.session?.role !== "admin") {
    return res.json({ loggedIn: false });
  }
  res.json({
    loggedIn: true,
    username: req.session.username,
    role: req.session.role,
  });
});

/**
 * 4. Thống kê hệ thống dành cho Dev Dashboard
 */
adminRouter.get("/stats", requireAdmin, async (req, res, next) => {
  try {
    const [
      userCount,
      googleUserCount,
      productCount,
      catCount,
      articleCount,
      pendingArticleCount,
      contactCount,
      newContactCount,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ googleId: { $ne: null } }),
      Product.countDocuments(),
      Category.countDocuments(),
      Article.countDocuments(),
      Article.countDocuments({ approvalStatus: "pending", isDeleted: { $ne: true } }),
      ContactMessage.countDocuments(),
      ContactMessage.countDocuments({ status: "new" }),
    ]);

    const memUsage = process.memoryUsage();

    res.json({
      database: {
        status:
          mongoose.connection.readyState === 1 ? "Connected" : "Disconnected",
        name: mongoose.connection.name || "voltcore_db",
        host: mongoose.connection.host || "Atlas Cluster",
      },
      counts: {
        users: userCount,
        googleUsers: googleUserCount,
        products: productCount,
        categories: catCount,
        articles: articleCount,
        pendingArticles: pendingArticleCount,
        contacts: contactCount,
        newContacts: newContactCount,
      },
      system: {
        nodeVersion: process.version,
        uptimeSeconds: Math.floor(process.uptime()),
        memoryRssMb: (memUsage.rss / 1024 / 1024).toFixed(1),
        memoryHeapMb: (memUsage.heapUsed / 1024 / 1024).toFixed(1),
        platform: process.platform,
        googleOauthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 5. Danh sách toàn bộ người dùng
 */
adminRouter.get("/users", requireAdmin, async (req, res, next) => {
  try {
    const users = await User.find()
      .select("username email role googleId avatar createdAt")
      .sort({ createdAt: -1 })
      .lean();

    res.json(
      users.map((u) => ({
        id: u._id.toString(),
        username: u.username,
        email: u.email,
        role: u.role,
        isGoogleUser: Boolean(u.googleId),
        avatar: u.avatar || null,
        createdAt: u.createdAt,
      })),
    );
  } catch (err) {
    next(err);
  }
});

/**
 * 6. Xóa người dùng (Không cho phép xóa admin 'gay')
 */
adminRouter.delete("/users/:id", requireAdmin, async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return next(ApiError.notFound("Không tìm thấy người dùng"));
    if (
      target.username === "gay" ||
      target.email === "voltcoresupport@gmail.com" ||
      String(target.username).toLowerCase() === "voltcoresupport"
    ) {
      return next(ApiError.badRequest("Không được phép xóa tài khoản Quản trị hệ thống"));
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: `Đã xóa người dùng @${target.username}` });
  } catch (err) {
    next(err);
  }
});

/**
 * 7. Danh sách toàn bộ linh kiện trong kho (Bao gồm cả linh kiện đã ẩn & giá gốc)
 */
adminRouter.get("/products", requireAdmin, async (req, res, next) => {
  try {
    const products = await Product.find()
      .select("-imageData.data")
      .sort({ createdAt: -1 })
      .lean();
    res.json(
      products.map((p) => ({
        ...p,
        costPrice:
          Number(p.costPrice) > 0
            ? Number(p.costPrice)
            : resolveSeedCostPrice(p.slug, p.price),
      }))
    );
  } catch (err) {
    next(err);
  }
});

/**
 * 8. Thêm linh kiện mới vào MongoDB (bao gồm giá gốc costPrice)
 */
adminRouter.post("/products", requireAdmin, async (req, res, next) => {
  try {
    const {
      name,
      categoryKey,
      brand,
      costPrice,
      price,
      oldPrice,
      stock,
      specs,
      img,
      badge,
    } = req.body ?? {};

    if (!name || !categoryKey || price === undefined || price === "") {
      return next(ApiError.badRequest("Vui lòng điền tên, danh mục và giá sản phẩm"));
    }

    const numPrice = Number(price);
    const numCostPrice =
      costPrice !== undefined && costPrice !== "" && costPrice !== null
        ? Number(costPrice)
        : Math.round(numPrice * 0.65);
    const numStock = stock !== undefined && stock !== "" ? Number(stock) : 0;

    if (numPrice < 0) {
      return next(ApiError.badRequest("Giá bán sản phẩm không thể âm (phải >= 0)"));
    }
    if (numCostPrice < 0 || Number.isNaN(numCostPrice)) {
      return next(ApiError.badRequest("Giá gốc sản phẩm không thể âm (phải >= 0)"));
    }
    if (numStock < 0) {
      return next(ApiError.badRequest("Số lượng tồn kho không thể âm (phải >= 0)"));
    }

    if (!img || !String(img).trim()) {
      return next(ApiError.badRequest("Vui lòng tải lên ảnh sản phẩm từ máy tính"));
    }

    const baseSlug = String(name)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");

    const slug = `${baseSlug || "item"}-${Date.now().toString().slice(-4)}`;

    // Khi số lượng về 0 thì sản phẩm phải bị ẩn đi khỏi cửa hàng
    const shouldHide = numStock <= 0;

    const bin = await loadOptimizedBinaryImage(img, "product");

    const product = await Product.create({
      slug,
      name: String(name).trim(),
      categoryKey: String(categoryKey).trim(),
      brand: brand ? String(brand).trim() : "VoltCore",
      specs: specs ? String(specs).trim() : "",
      img: `/api/products/${slug}/image`,
      imageData: bin || { data: null, contentType: "image/webp" },
      costPrice: numCostPrice,
      price: numPrice,
      oldPrice: oldPrice ? Number(oldPrice) : null,
      stock: numStock,
      badge: badge || null,
      isDeleted: shouldHide,
    });
    invalidateProductImage(slug);

    res.json({ success: true, product });
  } catch (err) {
    next(err);
  }
});

/**
 * 9. Cập nhật thông tin linh kiện (Tên, danh mục, giá gốc, giá bán, tồn kho, ảnh, specs)
 */
adminRouter.put("/products/:id", requireAdmin, async (req, res, next) => {
  try {
    const { name, categoryKey, brand, costPrice, price, oldPrice, stock, specs, img } =
      req.body ?? {};
    if (!name || !categoryKey || price === undefined || price === "") {
      return next(ApiError.badRequest("Vui lòng điền đủ tên, danh mục và giá sản phẩm"));
    }

    const numPrice = Number(price);
    const numStock = stock !== undefined && stock !== "" ? Number(stock) : 0;

    if (numPrice < 0) {
      return next(ApiError.badRequest("Giá bán sản phẩm không thể âm (phải >= 0)"));
    }
    if (numStock < 0) {
      return next(ApiError.badRequest("Số lượng tồn kho không thể âm (phải >= 0)"));
    }

    const updateData = {
      name: String(name).trim(),
      categoryKey: String(categoryKey).trim(),
      price: numPrice,
      stock: numStock,
    };
    if (costPrice !== undefined && costPrice !== "" && costPrice !== null) {
      const numCostPrice = Number(costPrice);
      if (numCostPrice < 0 || Number.isNaN(numCostPrice)) {
        return next(ApiError.badRequest("Giá gốc sản phẩm không thể âm (phải >= 0)"));
      }
      updateData.costPrice = numCostPrice;
    }
    if (brand !== undefined) updateData.brand = String(brand).trim();
    if (specs !== undefined) updateData.specs = String(specs).trim();
    if (img !== undefined && String(img).trim()) {
      const rawImg = String(img).trim();
      const bin = await loadOptimizedBinaryImage(rawImg, "product");
      if (bin) {
        updateData.imageData = bin;
        const existing = await Product.findById(req.params.id).select("slug");
        if (existing) {
          invalidateProductImage(existing.slug);
          updateData.img = `/api/products/${existing.slug}/image?v=${Date.now()}`;
        } else {
          updateData.img = rawImg;
        }
      } else {
        updateData.img = rawImg;
      }
    }
    if (oldPrice !== undefined) updateData.oldPrice = oldPrice ? Number(oldPrice) : null;

    // Khi số lượng về 0 thì sản phẩm phải bị ẩn đi khỏi cửa hàng
    if (numStock <= 0) {
      updateData.isDeleted = true;
    }

    const product = await Product.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (!product) return next(ApiError.notFound("Không tìm thấy sản phẩm"));
    res.json({ success: true, product });
  } catch (err) {
    next(err);
  }
});

/**
 * 10. Bật/Tắt ẩn linh kiện (Xóa mềm - Ẩn khỏi cửa hàng, trang quản lý vẫn thấy)
 */
adminRouter.patch("/products/:id/toggle-hide", requireAdmin, async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return next(ApiError.notFound("Không tìm thấy sản phẩm"));
    product.isDeleted = !product.isDeleted;
    await product.save();
    res.json({
      success: true,
      isDeleted: product.isDeleted,
      message: product.isDeleted
        ? `Đã ẩn "${product.name}" khỏi cửa hàng (Admin vẫn thấy)`
        : `Đã khôi phục "${product.name}" hiển thị trên cửa hàng`,
      product,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 11. Xóa vĩnh viễn linh kiện khỏi MongoDB
 */
adminRouter.delete("/products/:id", requireAdmin, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return next(ApiError.notFound("Không tìm thấy sản phẩm"));
    res.json({ success: true, message: `Đã xóa vĩnh viễn ${product.name}` });
  } catch (err) {
    next(err);
  }
});

/**
 * 12. Reset hoặc Nạp lại dữ liệu mẫu (Seed Data)
 */
adminRouter.post("/reset-seed", requireAdmin, async (req, res, next) => {
  try {
    await seedMongoDB();
    res.json({ success: true, message: "Đã nạp lại dữ liệu MongoDB thành công" });
  } catch (err) {
    next(err);
  }
});

/**
 * 13. Danh sách toàn bộ bài viết Blog (Ưu tiên bài chờ duyệt lên đầu, bao gồm cả bài đã ẩn / từ chối)
 */
adminRouter.get("/articles", requireAdmin, async (req, res, next) => {
  try {
    const articles = await Article.find()
      .select("-imageData.data")
      .sort({ createdAt: -1 })
      .lean();

    const normalized = articles.map((a) => ({
      ...a,
      approvalStatus: a.approvalStatus || "approved",
      rejectionReason: a.rejectionReason || "",
    }));

    normalized.sort((a, b) => {
      const aPending = a.approvalStatus === "pending" ? 0 : 1;
      const bPending = b.approvalStatus === "pending" ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    res.json(normalized);
  } catch (err) {
    next(err);
  }
});

/**
 * 13b. Xét duyệt bài viết Blog (Approve / Reject / Pending)
 */
adminRouter.patch("/articles/:id/review", requireAdmin, async (req, res, next) => {
  try {
    const { status, reason } = req.body ?? {};
    if (!["approved", "rejected", "pending"].includes(status)) {
      return next(ApiError.badRequest("Trạng thái xét duyệt không hợp lệ"));
    }

    const article = await Article.findById(req.params.id);
    if (!article) return next(ApiError.notFound("Không tìm thấy bài viết"));

    article.approvalStatus = status;
    article.reviewedAt = new Date();
    article.reviewedBy = req.session?.username || "admin";

    if (status === "approved") {
      article.rejectionReason = "";
      article.isDeleted = false;
      if (!article.published) {
        article.published = new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      }
    } else if (status === "rejected") {
      article.rejectionReason = reason ? String(reason).trim() : "";
    }

    await article.save();

    res.json({
      success: true,
      approvalStatus: article.approvalStatus,
      article,
      message:
        status === "approved"
          ? `Đã duyệt và cho phép hiển thị bài viết "${article.title}" trên Blog!`
          : status === "rejected"
          ? `Đã từ chối bài viết "${article.title}"`
          : `Đã chuyển "${article.title}" về trạng thái chờ duyệt`,
    });
  } catch (err) {
    next(err);
  }
});

function extractTocFromHtml(html) {
  if (!html) return [];
  const matches = [...String(html).matchAll(/<h2[^>]*>(.*?)<\/h2>/gi)];
  return matches.map((m) => m[1].replace(/<[^>]+>/g, "").trim()).filter(Boolean);
}

/**
 * 14. Tạo bài viết mới lên Blog
 */
adminRouter.post("/articles", requireAdmin, async (req, res, next) => {
  try {
    const {
      title,
      category,
      authorName,
      minutes,
      excerpt,
      contentHtml,
      img,
      featured,
      tags,
    } = req.body ?? {};

    if (!title || !String(title).trim()) {
      return next(ApiError.badRequest("Vui lòng nhập tiêu đề bài viết"));
    }
    if (!category || !String(category).trim()) {
      return next(ApiError.badRequest("Vui lòng chọn chuyên mục bài viết"));
    }

    const baseSlug = String(title)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");

    const slug = `${baseSlug || "post"}-${Date.now().toString().slice(-4)}`;

    const now = new Date();
    const dateFormatted = now.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const parsedTags = Array.isArray(tags)
      ? tags
      : typeof tags === "string" && tags.trim()
      ? tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [];

    const rawContentHtml =
      contentHtml && String(contentHtml).trim()
        ? String(contentHtml).trim()
        : `<p>${String(excerpt || title).trim()}</p>`;
    const finalContentHtml = await optimizeInlineHtmlImages(
      sanitizeArticleHtml(rawContentHtml)
    );

    const bin = await loadOptimizedBinaryImage(img, "article");

    const article = await Article.create({
      slug,
      title: String(title).trim(),
      category: String(category).trim(),
      catLabel: String(category).trim(),
      authorName: authorName ? String(authorName).trim() : req.session.username || "VoltCore Dev Team",
      published: dateFormatted,
      minutes: Number(minutes) > 0 ? Number(minutes) : 5,
      reads: 0,
      img: bin ? `/api/articles/${slug}/image` : (img && String(img).trim() ? String(img).trim() : null),
      imageData: bin || { data: null, contentType: "image/webp" },
      emoji: "🔌",
      excerpt: excerpt ? String(excerpt).trim() : "",
      contentHtml: finalContentHtml,
      tags: parsedTags,
      toc: extractTocFromHtml(finalContentHtml),
      featured: Boolean(featured),
      isDeleted: false,
    });
    invalidateArticleImage(slug);

    res.json({ success: true, article });
  } catch (err) {
    next(err);
  }
});

/**
 * 15. Cập nhật bài viết Blog
 */
adminRouter.put("/articles/:id", requireAdmin, async (req, res, next) => {
  try {
    const {
      title,
      category,
      authorName,
      minutes,
      excerpt,
      contentHtml,
      img,
      featured,
      tags,
    } = req.body ?? {};

    if (!title || !String(title).trim()) {
      return next(ApiError.badRequest("Vui lòng nhập tiêu đề bài viết"));
    }
    if (!category || !String(category).trim()) {
      return next(ApiError.badRequest("Vui lòng chọn chuyên mục bài viết"));
    }

    const updateData = {
      title: String(title).trim(),
      category: String(category).trim(),
      catLabel: String(category).trim(),
    };
    if (authorName !== undefined) updateData.authorName = String(authorName).trim();
    if (minutes !== undefined) updateData.minutes = Number(minutes) > 0 ? Number(minutes) : 5;
    if (excerpt !== undefined) updateData.excerpt = String(excerpt).trim();
    if (contentHtml !== undefined) {
      updateData.contentHtml = await optimizeInlineHtmlImages(
        sanitizeArticleHtml(contentHtml)
      );
      updateData.toc = extractTocFromHtml(updateData.contentHtml);
    }
    if (img !== undefined) {
      const rawImg = String(img).trim();
      if (rawImg) {
        const bin = await loadOptimizedBinaryImage(rawImg, "article");
        if (bin) {
          updateData.imageData = bin;
          const existing = await Article.findById(req.params.id).select("slug");
          if (existing) {
            invalidateArticleImage(existing.slug);
            updateData.img = `/api/articles/${existing.slug}/image?v=${Date.now()}`;
          } else {
            updateData.img = rawImg;
          }
        } else {
          updateData.img = rawImg;
        }
      } else {
        const existing = await Article.findById(req.params.id).select("slug");
        if (existing) invalidateArticleImage(existing.slug);
        updateData.img = null;
        updateData.imageData = { data: null, contentType: "image/webp" };
      }
    }
    if (featured !== undefined) updateData.featured = Boolean(featured);
    if (tags !== undefined) {
      updateData.tags = Array.isArray(tags)
        ? tags
        : typeof tags === "string"
        ? tags.split(",").map((t) => t.trim()).filter(Boolean)
        : [];
    }

    const article = await Article.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (!article) return next(ApiError.notFound("Không tìm thấy bài viết"));
    res.json({ success: true, article });
  } catch (err) {
    next(err);
  }
});

/**
 * 16. Bật/Tắt ẩn bài viết Blog (Xóa mềm - Ẩn khỏi Blog, admin vẫn thấy)
 */
adminRouter.patch("/articles/:id/toggle-hide", requireAdmin, async (req, res, next) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return next(ApiError.notFound("Không tìm thấy bài viết"));
    article.isDeleted = !article.isDeleted;
    await article.save();
    res.json({
      success: true,
      isDeleted: article.isDeleted,
      message: article.isDeleted
        ? `Đã ẩn bài viết "${article.title}" khỏi Blog (Admin vẫn thấy)`
        : `Đã khôi phục hiển thị "${article.title}" trên Blog`,
      article,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 17. Xóa vĩnh viễn bài viết khỏi MongoDB
 */
adminRouter.delete("/articles/:id", requireAdmin, async (req, res, next) => {
  try {
    const article = await Article.findByIdAndDelete(req.params.id);
    if (!article) return next(ApiError.notFound("Không tìm thấy bài viết"));
    res.json({ success: true, message: `Đã xóa bài viết ${article.title}` });
  } catch (err) {
    next(err);
  }
});

/**
 * 18. Quản lý doanh thu, giá vốn & lợi nhuận danh sách đơn hàng cho Dev/Admin
 */
adminRouter.get("/revenue", requireAdmin, async (req, res, next) => {
  try {
    const [orders, allProducts] = await Promise.all([
      Order.find().sort({ createdAt: -1 }).lean(),
      Product.find().select("slug name costPrice price").lean(),
    ]);

    const costBySlug = {};
    const costByName = {};
    for (const p of allProducts) {
      const resolvedCost =
        Number(p.costPrice) > 0
          ? Number(p.costPrice)
          : resolveSeedCostPrice(p.slug, p.price);
      if (p.slug) costBySlug[p.slug] = resolvedCost;
      if (p.name) costByName[p.name] = resolvedCost;
    }

    let totalRevenue = 0;
    let totalGoodsRevenue = 0;
    let totalCost = 0;
    let totalProfit = 0;
    let pendingRevenue = 0;
    let pendingProfit = 0;
    let paidOrdersCount = 0;
    let unpaidOrdersCount = 0;
    let cancelledOrdersCount = 0;
    let vietqrRevenue = 0;
    let codRevenue = 0;

    const productSalesMap = {};

    const enrichedOrders = orders.map((ord) => {
      let orderGoodsRevenue = 0;
      let orderCost = 0;

      const enrichedItems = Array.isArray(ord.items)
        ? ord.items.map((item) => {
            const qty = Math.max(1, Number(item.quantity || item.qty) || 1);
            const unitPrice = Number(item.price) || 0;
            const unitCost =
              Number(item.costPrice) > 0
                ? Number(item.costPrice)
                : costBySlug[item.slug] !== undefined
                ? costBySlug[item.slug]
                : costByName[item.name] !== undefined
                ? costByName[item.name]
                : resolveSeedCostPrice(item.slug, unitPrice);

            orderGoodsRevenue += unitPrice * qty;
            orderCost += unitCost * qty;

            return {
              ...item,
              costPrice: unitCost,
              profit: (unitPrice - unitCost) * qty,
            };
          })
        : [];

      const discount = Number(ord.discount) || 0;
      const netGoodsRevenue = Math.max(0, orderGoodsRevenue - discount);
      const orderProfit = netGoodsRevenue - orderCost;

      if (ord.paymentStatus === "PAID") {
        totalRevenue += ord.totalAmount || 0;
        totalGoodsRevenue += netGoodsRevenue;
        totalCost += orderCost;
        totalProfit += orderProfit;
        paidOrdersCount += 1;

        if (ord.paymentMethod === "BANK_TRANSFER") {
          vietqrRevenue += ord.totalAmount || 0;
        } else if (ord.paymentMethod === "COD") {
          codRevenue += ord.totalAmount || 0;
        }

        // Tích lũy doanh số & lợi nhuận sản phẩm đã thanh toán
        for (const item of enrichedItems) {
          const key = item.slug || item.name;
          const qty = Math.max(1, Number(item.quantity || item.qty) || 1);
          const unitPrice = Number(item.price) || 0;
          const unitCost = Number(item.costPrice) || 0;
          if (!productSalesMap[key]) {
            productSalesMap[key] = {
              name: item.name,
              slug: item.slug,
              image: item.image,
              costPrice: unitCost,
              unitPrice,
              quantity: 0,
              revenue: 0,
              totalCost: 0,
              profit: 0,
            };
          }
          productSalesMap[key].quantity += qty;
          productSalesMap[key].revenue += unitPrice * qty;
          productSalesMap[key].totalCost += unitCost * qty;
          productSalesMap[key].profit += (unitPrice - unitCost) * qty;
        }
      } else if (ord.status === "CANCELLED") {
        cancelledOrdersCount += 1;
      } else {
        pendingRevenue += ord.totalAmount || 0;
        pendingProfit += orderProfit;
        unpaidOrdersCount += 1;
      }

      return {
        ...ord,
        items: enrichedItems,
        totalCost: orderCost,
        profit: orderProfit,
      };
    });

    const topProducts = Object.values(productSalesMap)
      .sort((a, b) => b.profit - a.profit || b.revenue - a.revenue)
      .slice(0, 8);

    const profitMargin =
      totalGoodsRevenue > 0
        ? Number(((totalProfit / totalGoodsRevenue) * 100).toFixed(1))
        : 0;

    res.json({
      summary: {
        totalRevenue,
        totalGoodsRevenue,
        totalCost,
        totalProfit,
        profitMargin,
        pendingRevenue,
        pendingProfit,
        totalOrders: enrichedOrders.length,
        paidOrdersCount,
        unpaidOrdersCount,
        cancelledOrdersCount,
        vietqrRevenue,
        codRevenue,
        aov: paidOrdersCount > 0 ? Math.round(totalRevenue / paidOrdersCount) : 0,
        avgProfitPerOrder:
          paidOrdersCount > 0 ? Math.round(totalProfit / paidOrdersCount) : 0,
      },
      orders: enrichedOrders,
      topProducts,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 19. Cập nhật trạng thái đơn hàng & gạch nợ thanh toán
 */
adminRouter.patch("/orders/:id/status", requireAdmin, async (req, res, next) => {
  try {
    const { status, paymentStatus, note } = req.body ?? {};
    const order = await Order.findById(req.params.id);
    if (!order) return next(ApiError.notFound("Không tìm thấy đơn hàng"));

    if (status && ["PENDING", "CONFIRMED", "SHIPPING", "COMPLETED", "CANCELLED"].includes(status)) {
      order.status = status;
    }
    if (paymentStatus && ["UNPAID", "PAID"].includes(paymentStatus)) {
      order.paymentStatus = paymentStatus;
    }

    order.statusHistory.push({
      status: order.status,
      changedAt: new Date(),
      note: note || `Admin cập nhật: Trạng thái ${order.status}, Thanh toán ${order.paymentStatus}`,
    });

    await order.save();
    res.json({ success: true, order });
  } catch (err) {
    next(err);
  }
});

/**
 * 20. Xóa đơn hàng
 */
adminRouter.delete("/orders/:id", requireAdmin, async (req, res, next) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order) return next(ApiError.notFound("Không tìm thấy đơn hàng"));
    res.json({ success: true, message: `Đã xóa đơn hàng ${order.orderCode}` });
  } catch (err) {
    next(err);
  }
});

/**
 * 21. Đọc & Cập nhật cấu hình đối soát thanh toán VietQR tự động (SePay / Casso / Google Apps Script)
 */
adminRouter.get("/payment-settings", requireAdmin, async (req, res, next) => {
  try {
    const cfg = await getEffectivePaymentConfig();
    res.json({
      ...cfg,
      envConfigured: {
        sepay: Boolean(process.env.SEPAY_API_TOKEN && process.env.SEPAY_API_TOKEN.trim()),
        casso: Boolean(process.env.CASSO_API_KEY && process.env.CASSO_API_KEY.trim()),
        appsScript: Boolean(
          process.env.PAYMENT_SHEET_API_URL && process.env.PAYMENT_SHEET_API_URL.trim()
        ),
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.put("/payment-settings", requireAdmin, async (req, res, next) => {
  try {
    const {
      enabled = true,
      provider = "sepay",
      bankId = "MB",
      bankName = "MB Bank (Quân Đội)",
      bankBin = "970422",
      accountNo = "33669917012007",
      accountName = "NGO MINH QUAN",
      sepayApiToken = "",
      cassoApiKey = "",
      sheetScriptUrl = "",
      webhookSecret = "",
    } = req.body ?? {};

    const validProviders = ["sepay", "casso", "apps_script", "webhook_only"];
    const cleanProvider = validProviders.includes(provider) ? provider : "sepay";

    await PaymentSetting.findOneAndUpdate(
      { key: "default" },
      {
        key: "default",
        enabled: Boolean(enabled),
        provider: cleanProvider,
        bankId: String(bankId || "MB").trim(),
        bankName: String(bankName || "MB Bank (Quân Đội)").trim(),
        bankBin: String(bankBin || "970422").trim(),
        accountNo: String(accountNo || "33669917012007").trim(),
        accountName: String(accountName || "NGO MINH QUAN").trim(),
        sepayApiToken: String(sepayApiToken || "").trim(),
        cassoApiKey: String(cassoApiKey || "").trim(),
        sheetScriptUrl: String(sheetScriptUrl || "").trim(),
        webhookSecret: String(webhookSecret || "").trim(),
      },
      { upsert: true, new: true }
    );

    const updatedCfg = await getEffectivePaymentConfig();
    res.json({
      success: true,
      message: "Đã lưu cấu hình tự động kiểm tra thanh toán VietQR!",
      settings: updatedCfg,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/payment-settings/test", requireAdmin, async (req, res) => {
  try {
    const { transactions, gateway, configured } = await fetchRecentBankTransactions({
      bypassCache: true,
    });
    if (!configured) {
      return res.json({
        success: false,
        configured: false,
        message:
          "Chưa điền API Token (SePay / Casso) hoặc URL Google Apps Script. Hiện hệ thống đang ở chế độ chờ nhận Webhook / Admin gạch nợ.",
      });
    }
    res.json({
      success: true,
      configured: true,
      gateway,
      transactionCount: transactions.length,
      sampleTransactions: transactions.slice(0, 3),
      message: `Kết nối ${gateway} thành công! Đọc được ${transactions.length} giao dịch tiền vào gần nhất.`,
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err?.message || "Không thể kết nối tới API ngân hàng. Vui lòng kiểm tra lại Token / URL!",
    });
  }
});

/**
 * 22. Quản trị Liên hệ & Hỗ trợ Kỹ thuật (VoltCoreSupport@gmail.com)
 */
adminRouter.get("/contacts", requireAdmin, async (req, res, next) => {
  try {
    const statusFilter = sanitizePlainText(req.query.status || "all", 20);
    const topicFilter = sanitizePlainText(req.query.topic || "all", 40);
    const search = sanitizePlainText(req.query.search || "", 80);

    const query = {};
    if (statusFilter !== "all" && CONTACT_STATUSES.includes(statusFilter)) {
      query.status = statusFilter;
    }
    if (topicFilter !== "all") {
      query.topic = topicFilter;
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(escaped, "i");
      query.$or = [
        { ticketCode: re },
        { fullName: re },
        { email: re },
        { phone: re },
        { orderCode: re },
        { message: re },
      ];
    }

    const [items, totalCount, newCount, inProgressCount, resolvedCount] =
      await Promise.all([
        ContactMessage.find(query).sort({ createdAt: -1 }).limit(300).lean(),
        ContactMessage.countDocuments(),
        ContactMessage.countDocuments({ status: "new" }),
        ContactMessage.countDocuments({ status: "in_progress" }),
        ContactMessage.countDocuments({ status: "resolved" }),
      ]);

    res.json({
      recipientInbox: "VoltCoreSupport@gmail.com",
      summary: {
        total: totalCount,
        new: newCount,
        inProgress: inProgressCount,
        resolved: resolvedCount,
      },
      items,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/contacts/:id/status", requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(ApiError.badRequest("Mã yêu cầu liên hệ không hợp lệ"));
    }

    const status = sanitizePlainText(req.body?.status || "", 20);
    if (!CONTACT_STATUSES.includes(status)) {
      return next(ApiError.badRequest("Trạng thái xử lý không hợp lệ"));
    }

    const update = {
      status,
      handledBy: req.session?.username || "VoltCoreSupport",
      handledAt: new Date(),
    };
    if (req.body?.adminNote !== undefined) {
      update.adminNote = sanitizePlainText(req.body.adminNote, 1000);
    }

    const updated = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { returnDocument: "after" }
    ).lean();

    if (!updated) {
      return next(ApiError.notFound("Không tìm thấy yêu cầu liên hệ"));
    }

    res.json({
      success: true,
      message: `Đã cập nhật trạng thái phiếu ${updated.ticketCode}`,
      item: updated,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete("/contacts/:id", requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(ApiError.badRequest("Mã yêu cầu liên hệ không hợp lệ"));
    }

    const deleted = await ContactMessage.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return next(ApiError.notFound("Không tìm thấy yêu cầu liên hệ"));
    }

    res.json({
      success: true,
      message: `Đã xóa phiếu liên hệ ${deleted.ticketCode}`,
    });
  } catch (err) {
    next(err);
  }
});

export default adminRouter;
