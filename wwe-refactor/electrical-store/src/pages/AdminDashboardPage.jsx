import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, apiGet } from "../lib/api.js";
import { vnd } from "../lib/format.js";
import { sanitizeRichHtml } from "../lib/sanitizeHtml.js";
import { compressImageFile } from "../lib/imageOptimize.js";
import ArticleContentBuilder from "../components/ArticleContentBuilder.jsx";

const MONO = "'JetBrains Mono', monospace";

const CATEGORY_MAP = {
  iot: "IoT & Wireless",
  robotics: "Robotics",
  displays: "Displays",
  tools: "Tools",
};

const BLOG_CATEGORIES = [
  "Tutorials",
  "Projects",
  "Reviews",
  "Technical",
  "AI & IoT",
  "Tips & Tricks",
  "Hardware",
  "News",
];

export default function AdminDashboardPage({ defaultTab = "products" }) {
  const navigate = useNavigate();
  const [adminUser, setAdminUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [prevDefaultTab, setPrevDefaultTab] = useState(defaultTab);
  if (defaultTab && defaultTab !== prevDefaultTab) {
    setPrevDefaultTab(defaultTab);
    setActiveTab(defaultTab);
  }

  // Dữ liệu bảng điều khiển
  const [stats, setStats] = useState(null);
  const [userList, setUserList] = useState([]);
  const [productList, setProductList] = useState([]);
  const [articleList, setArticleList] = useState([]);
  const [actionAlert, setActionAlert] = useState(null);

  // Quản lý doanh thu & đơn hàng
  const [revenueData, setRevenueData] = useState(null);
  const [revenueFilter, setRevenueFilter] = useState({
    status: "all",
    paymentMethod: "all",
    search: "",
  });
  const [revenueLoading, setRevenueLoading] = useState(false);

  // Cấu hình cổng Auto-Check thanh toán VietQR (SePay / Casso / Google Apps Script)
  const [showGatewayPanel, setShowGatewayPanel] = useState(false);
  const [paymentSettings, setPaymentSettings] = useState({
    enabled: true,
    provider: "sepay",
    bankId: "MB",
    bankName: "MB Bank (Quân Đội)",
    bankBin: "970422",
    accountNo: "33669917012007",
    accountName: "NGO MINH QUAN",
    sepayApiToken: "",
    cassoApiKey: "",
    sheetScriptUrl: "",
    webhookSecret: "",
    hasActivePollingGateway: false,
  });
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const [gatewayTestResult, setGatewayTestResult] = useState(null);

  // Bộ lọc & modal kiểm duyệt bài viết Blog
  const [articleStatusFilter, setArticleStatusFilter] = useState("all");
  const [reviewingArticle, setReviewingArticle] = useState(null);
  const [rejectReasonInput, setRejectReasonInput] = useState("");
  const [reviewBusyId, setReviewBusyId] = useState(null);

  // Modal chỉnh sửa bài viết Blog
  const [editingArticle, setEditingArticle] = useState(null);
  const [editArticleForm, setEditArticleForm] = useState({
    title: "",
    category: "Tutorials",
    authorName: "VoltCore Dev Team",
    minutes: "5",
    excerpt: "",
    contentHtml: "",
    tags: "",
    img: "",
    featured: false,
  });
  const [editArticleUploadedFileInfo, setEditArticleUploadedFileInfo] = useState(null);
  const [editArticleBusy, setEditArticleBusy] = useState(false);

  // Form thêm sản phẩm mới
  const [prodForm, setProdForm] = useState({
    name: "",
    categoryKey: "iot",
    brand: "VoltCore",
    costPrice: "",
    price: "",
    oldPrice: "",
    stock: "20",
    specs: "",
    badge: "",
    img: "", // Base64 data URL tải lên từ máy tính
  });
  const [uploadedFileInfo, setUploadedFileInfo] = useState(null);
  const [formBusy, setFormBusy] = useState(false);

  // Modal chỉnh sửa sản phẩm
  const [editingProduct, setEditingProduct] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    categoryKey: "iot",
    brand: "VoltCore",
    costPrice: "",
    price: "",
    oldPrice: "",
    stock: "20",
    specs: "",
    img: "",
  });
  const [editUploadedFileInfo, setEditUploadedFileInfo] = useState(null);
  const [editBusy, setEditBusy] = useState(false);

  // Quản trị Hộp thư Liên hệ & Hỗ trợ Kỹ thuật (VoltCoreSupport@gmail.com)
  const [contactData, setContactData] = useState({
    recipientInbox: "VoltCoreSupport@gmail.com",
    summary: { total: 0, new: 0, inProgress: 0, resolved: 0 },
    items: [],
  });
  const [contactFilter, setContactFilter] = useState({
    status: "all",
    topic: "all",
    search: "",
  });
  const [contactLoading, setContactLoading] = useState(false);
  const [contactBusyId, setContactBusyId] = useState(null);
  const [contactNotes, setContactNotes] = useState({});

  const showNotification = useCallback((msg, type = "success") => {
    setActionAlert({ msg, type });
    setTimeout(() => setActionAlert(null), 4000);
  }, []);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, prodsRes, articlesRes, revenueRes, payCfgRes, contactsRes] =
        await Promise.all([
          api("/api/admin/stats"),
          api("/api/admin/users"),
          api("/api/admin/products"),
          api("/api/admin/articles"),
          api("/api/admin/revenue"),
          api("/api/admin/payment-settings"),
          api("/api/admin/contacts"),
        ]);

      if (statsRes.ok) setStats(statsRes.data);
      if (usersRes.ok) setUserList(usersRes.data);
      if (prodsRes.ok) setProductList(Array.isArray(prodsRes.data) ? prodsRes.data : []);
      if (articlesRes.ok) setArticleList(Array.isArray(articlesRes.data) ? articlesRes.data : []);
      if (revenueRes.ok) setRevenueData(revenueRes.data);
      if (payCfgRes.ok && payCfgRes.data) {
        setPaymentSettings((prev) => ({ ...prev, ...payCfgRes.data }));
      }
      if (contactsRes.ok && contactsRes.data) {
        setContactData(contactsRes.data);
        const noteInit = {};
        for (const c of contactsRes.data.items || []) {
          noteInit[c._id] = c.adminNote || "";
        }
        setContactNotes(noteInit);
      }
    } catch {
      showNotification("Không thể nạp dữ liệu thống kê", "error");
    } finally {
      setLoading(false);
    }
  }, [showNotification]);

  // 1. Kiểm tra xác thực Admin
  useEffect(() => {
    document.title = "Dev & Admin Dashboard - VoltCore";
    api("/api/admin/me").then((res) => {
      if (!res.ok || !res.data?.loggedIn) {
        navigate("/admin/login");
      } else {
        setAdminUser(res.data);
        loadAllData();
      }
    });
  }, [navigate, loadAllData]);

  const fetchRevenueData = async () => {
    try {
      setRevenueLoading(true);
      const res = await api("/api/admin/revenue");
      if (res.ok) setRevenueData(res.data);
    } catch {
      showNotification("Không thể tải dữ liệu doanh thu", "error");
    } finally {
      setRevenueLoading(false);
    }
  };

  const fetchContactsData = useCallback(
    async (overrideFilter) => {
      const f = overrideFilter || contactFilter;
      try {
        setContactLoading(true);
        const res = await apiGet("/api/admin/contacts", {
          status: f.status !== "all" ? f.status : undefined,
          topic: f.topic !== "all" ? f.topic : undefined,
          search: f.search.trim() || undefined,
        });
        if (res.ok && res.data) {
          setContactData(res.data);
          setContactNotes((prev) => {
            const next = { ...prev };
            for (const c of res.data.items || []) {
              if (next[c._id] === undefined) next[c._id] = c.adminNote || "";
            }
            return next;
          });
        }
      } catch {
        showNotification("Không thể tải danh sách liên hệ", "error");
      } finally {
        setContactLoading(false);
      }
    },
    [contactFilter, showNotification]
  );

  const handleUpdateContactStatus = async (contactId, nextStatus) => {
    try {
      setContactBusyId(contactId);
      const res = await api(`/api/admin/contacts/${contactId}/status`, {
        method: "PATCH",
        body: {
          status: nextStatus,
          adminNote: contactNotes[contactId] ?? "",
        },
      });
      if (res.ok && res.data?.item) {
        showNotification(res.data.message || "Đã cập nhật trạng thái phiếu");
        await fetchContactsData();
      } else {
        showNotification(res.data?.error || "Không thể cập nhật trạng thái", "error");
      }
    } catch {
      showNotification("Lỗi kết nối khi cập nhật phiếu liên hệ", "error");
    } finally {
      setContactBusyId(null);
    }
  };

  const handleDeleteContact = async (contactId, ticketCode) => {
    if (!window.confirm(`Xóa vĩnh viễn phiếu liên hệ ${ticketCode}?`)) return;
    try {
      setContactBusyId(contactId);
      const res = await api(`/api/admin/contacts/${contactId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showNotification(res.data?.message || `Đã xóa ${ticketCode}`);
        await fetchContactsData();
      } else {
        showNotification(res.data?.error || "Không thể xóa phiếu liên hệ", "error");
      }
    } catch {
      showNotification("Lỗi kết nối khi xóa phiếu liên hệ", "error");
    } finally {
      setContactBusyId(null);
    }
  };

  const handleSavePaymentSettings = async (e) => {
    e.preventDefault();
    try {
      setGatewayBusy(true);
      setGatewayTestResult(null);
      const res = await api("/api/admin/payment-settings", {
        method: "PUT",
        body: paymentSettings,
      });
      if (res.ok) {
        if (res.data?.settings) {
          setPaymentSettings((prev) => ({ ...prev, ...res.data.settings }));
        }
        showNotification("Đã lưu cấu hình Auto-Check thanh toán VietQR!");
      } else {
        showNotification(res.data?.error || "Không thể lưu cấu hình", "error");
      }
    } catch {
      showNotification("Lỗi kết nối khi lưu cấu hình thanh toán", "error");
    } finally {
      setGatewayBusy(false);
    }
  };

  const handleTestPaymentGateway = async () => {
    try {
      setGatewayBusy(true);
      setGatewayTestResult(null);
      await api("/api/admin/payment-settings", {
        method: "PUT",
        body: paymentSettings,
      });
      const res = await api("/api/admin/payment-settings/test", {
        method: "POST",
        body: {},
      });
      if (res.ok && res.data?.success) {
        setGatewayTestResult({ ok: true, msg: res.data.message });
        setPaymentSettings((prev) => ({ ...prev, hasActivePollingGateway: true }));
        showNotification(res.data.message);
      } else {
        const msg = res.data?.message || res.data?.error || "Chưa kết nối được API ngân hàng";
        setGatewayTestResult({ ok: false, msg });
        showNotification(msg, "error");
      }
    } catch {
      setGatewayTestResult({ ok: false, msg: "Lỗi kết nối khi kiểm tra cổng thanh toán" });
    } finally {
      setGatewayBusy(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId, status, paymentStatus) => {
    try {
      const res = await api(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        body: { status, paymentStatus },
      });
      if (res.ok) {
        showNotification("Cập nhật trạng thái đơn hàng thành công!");
        fetchRevenueData();
      } else {
        showNotification(res.data?.error || "Cập nhật thất bại", "error");
      }
    } catch {
      showNotification("Lỗi kết nối khi cập nhật đơn hàng", "error");
    }
  };

  const handleDeleteOrder = async (orderId, orderCode) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa đơn hàng ${orderCode}?`)) return;
    try {
      const res = await api(`/api/admin/orders/${orderId}`, { method: "DELETE" });
      if (res.ok) {
        showNotification(`Đã xóa đơn hàng ${orderCode}`);
        fetchRevenueData();
      } else {
        showNotification(res.data?.error || "Không thể xóa đơn hàng", "error");
      }
    } catch {
      showNotification("Lỗi kết nối khi xóa đơn hàng", "error");
    }
  };

  const handleLogout = async () => {
    await api("/api/admin/logout", {});
    navigate("/admin/login");
  };

  /**
   * Helper xử lý tối ưu hóa ảnh từ máy tính (nén sang WebP giữ nền trong suốt & lưu vào MongoDB)
   */
  const handleImageFileChange = async (file, callback) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showNotification("Vui lòng chọn file định dạng hình ảnh (PNG, JPG, WEBP)", "error");
      return;
    }

    try {
      const optimized = await compressImageFile(file, {
        maxWidth: 800,
        maxHeight: 800,
        quality: 0.82,
      });
      callback(optimized.dataUrl, {
        name: file.name,
        sizeKb: optimized.sizeKb,
        originalSizeKb: optimized.originalSizeKb,
        dimensions: `${optimized.width}×${optimized.height}px (WebP)`,
      });
    } catch {
      showNotification("Không thể đọc hoặc tối ưu file ảnh này", "error");
    }
  };

  const handleDeleteUser = async (id, uname) => {
    if (!window.confirm(`Bạn có chắc muốn xóa người dùng @${uname} khỏi MongoDB?`)) return;
    try {
      const res = await api(`/api/admin/users/${id}`, { method: "DELETE" });
      if (res.ok) {
        showNotification(`Đã xóa thành công @${uname}`);
        setUserList((prev) => prev.filter((u) => u.id !== id));
      } else {
        showNotification(res.data?.error || "Không thể xóa", "error");
      }
    } catch {
      showNotification("Lỗi kết nối khi xóa user", "error");
    }
  };

  // Thêm linh kiện mới kèm ảnh tải từ máy tính
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    if (!prodForm.img) {
      showNotification("Vui lòng tải lên ảnh sản phẩm từ máy tính trước khi lưu!", "error");
      return;
    }

    const numPrice = Number(prodForm.price);
    const numCostPrice =
      prodForm.costPrice !== "" ? Number(prodForm.costPrice) : Math.round(numPrice * 0.65);
    const numStock = prodForm.stock !== "" ? Number(prodForm.stock) : 0;

    if (numPrice < 0) {
      showNotification("Giá bán sản phẩm không thể âm (phải >= 0)!", "error");
      return;
    }
    if (numCostPrice < 0) {
      showNotification("Giá gốc sản phẩm không thể âm (phải >= 0)!", "error");
      return;
    }
    if (numStock < 0) {
      showNotification("Số lượng tồn kho không thể âm (phải >= 0)!", "error");
      return;
    }

    setFormBusy(true);
    try {
      const res = await api("/api/admin/products", {
        ...prodForm,
        costPrice: numCostPrice,
        price: numPrice,
        oldPrice: prodForm.oldPrice ? Number(prodForm.oldPrice) : null,
        stock: numStock,
      });

      if (res.ok) {
        showNotification(
          numStock <= 0
            ? `Đã thêm linh kiện "${prodForm.name}". Do tồn kho = 0, sản phẩm đã tự động bị ẩn khỏi cửa hàng!`
            : `Đã thêm linh kiện "${prodForm.name}" (Giá gốc: ${vnd(numCostPrice)}) vào Database!`
        );
        setProdForm({
          name: "",
          categoryKey: "iot",
          brand: "VoltCore",
          costPrice: "",
          price: "",
          oldPrice: "",
          stock: "20",
          specs: "",
          badge: "",
          img: "",
        });
        setUploadedFileInfo(null);
        loadAllData();
      } else {
        showNotification(res.data?.error || "Lỗi tạo sản phẩm", "error");
      }
    } catch {
      showNotification("Không thể kết nối máy chủ", "error");
    } finally {
      setFormBusy(false);
    }
  };

  // Mở modal chỉnh sửa
  const handleOpenEdit = (p) => {
    setEditingProduct(p);
    setEditUploadedFileInfo(null);
    setEditForm({
      name: p.name || "",
      categoryKey: p.categoryKey || p.category || "iot",
      brand: p.brand || "VoltCore",
      costPrice:
        p.costPrice !== undefined && p.costPrice !== null
          ? p.costPrice
          : Math.round((Number(p.price) || 0) * 0.65),
      price: p.price !== undefined ? p.price : "",
      oldPrice: p.oldPrice !== undefined && p.oldPrice !== null ? p.oldPrice : "",
      stock: p.stock !== undefined ? p.stock : 20,
      specs: p.specs || "",
      img: p.img || "",
    });
  };

  // Lưu chỉnh sửa sản phẩm
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;

    const numPrice = Number(editForm.price);
    const numCostPrice =
      editForm.costPrice !== "" ? Number(editForm.costPrice) : Math.round(numPrice * 0.65);
    const numStock = editForm.stock !== "" ? Number(editForm.stock) : 0;

    if (numPrice < 0) {
      showNotification("Giá bán sản phẩm không thể âm (phải >= 0)!", "error");
      return;
    }
    if (numCostPrice < 0) {
      showNotification("Giá gốc sản phẩm không thể âm (phải >= 0)!", "error");
      return;
    }
    if (numStock < 0) {
      showNotification("Số lượng tồn kho không thể âm (phải >= 0)!", "error");
      return;
    }

    setEditBusy(true);
    const id = editingProduct._id || editingProduct.id;
    const autoHide = numStock <= 0;

    try {
      const res = await api(`/api/admin/products/${id}`, {
        method: "PUT",
        data: {
          ...editForm,
          costPrice: numCostPrice,
          price: numPrice,
          oldPrice: editForm.oldPrice ? Number(editForm.oldPrice) : null,
          stock: numStock,
        },
      });

      if (res.ok) {
        showNotification(
          autoHide
            ? `Đã cập nhật linh kiện "${editForm.name}". Do tồn kho = 0, sản phẩm đã tự động bị ẩn khỏi cửa hàng!`
            : `Đã cập nhật linh kiện "${editForm.name}" thành công!`
        );
        setProductList((prev) =>
          prev.map((item) =>
            (item._id || item.id) === id
              ? {
                  ...item,
                  ...editForm,
                  costPrice: numCostPrice,
                  price: numPrice,
                  stock: numStock,
                  isDeleted: autoHide ? true : item.isDeleted,
                }
              : item
          )
        );
        fetchRevenueData();
        setEditingProduct(null);
      } else {
        showNotification(res.data?.error || "Lỗi cập nhật sản phẩm", "error");
      }
    } catch {
      showNotification("Không thể kết nối máy chủ", "error");
    } finally {
      setEditBusy(false);
    }
  };

  // Xóa mềm / Ẩn sản phẩm khỏi cửa hàng (trang quản lý vẫn thấy)
  const handleToggleHideProduct = async () => {
    if (!editingProduct) return;
    const id = editingProduct._id || editingProduct.id;
    try {
      const res = await api(`/api/admin/products/${id}/toggle-hide`, {
        method: "PATCH",
      });

      if (res.ok) {
        const isHidden = res.data.isDeleted;
        showNotification(
          isHidden
            ? `Đã ẩn "${editingProduct.name}" khỏi cửa hàng (Trang quản lý vẫn thấy)`
            : `Đã khôi phục "${editingProduct.name}" hiển thị trên cửa hàng`
        );
        setProductList((prev) =>
          prev.map((item) =>
            (item._id || item.id) === id ? { ...item, isDeleted: isHidden } : item
          )
        );
        setEditingProduct((prev) => ({ ...prev, isDeleted: isHidden }));
      } else {
        showNotification(res.data?.error || "Lỗi thay đổi trạng thái ẩn", "error");
      }
    } catch {
      showNotification("Không thể kết nối máy chủ", "error");
    }
  };

  // Quản lý Blog: Xét duyệt bài viết (Duyệt đăng hoặc Từ chối)
  const handleReviewArticle = async (art, nextStatus, customReason = "") => {
    const id = art._id || art.id;
    let reason = customReason;

    if (nextStatus === "rejected" && !reviewingArticle && !reason) {
      const entered = window.prompt(
        `Nhập lý do từ chối bài viết "${art.title}" (có thể để trống):`,
        art.rejectionReason || ""
      );
      if (entered === null) return;
      reason = entered;
    }

    setReviewBusyId(id);
    try {
      const res = await api(`/api/admin/articles/${id}/review`, {
        method: "PATCH",
        data: { status: nextStatus, reason },
      });
      if (res.ok && res.data?.article) {
        const updated = {
          ...res.data.article,
          approvalStatus: res.data.article.approvalStatus || nextStatus,
          rejectionReason: res.data.article.rejectionReason || "",
        };
        showNotification(
          res.data.message ||
            (nextStatus === "approved"
              ? `Đã duyệt bài viết "${art.title}" hiển thị lên Blog!`
              : `Đã từ chối bài viết "${art.title}"`)
        );
        setArticleList((prev) =>
          prev.map((item) => ((item._id || item.id) === id ? updated : item))
        );
        if (reviewingArticle && (reviewingArticle._id || reviewingArticle.id) === id) {
          setReviewingArticle(null);
          setRejectReasonInput("");
        }
        if (editingArticle && (editingArticle._id || editingArticle.id) === id) {
          setEditingArticle(updated);
        }
      } else {
        showNotification(res.data?.error || "Lỗi xét duyệt bài viết", "error");
      }
    } catch {
      showNotification("Không thể kết nối máy chủ", "error");
    } finally {
      setReviewBusyId(null);
    }
  };

  // Quản lý Blog: Mở modal chỉnh sửa
  const handleOpenEditArticle = (art) => {
    setEditingArticle(art);
    setEditArticleUploadedFileInfo(null);
    setEditArticleForm({
      title: art.title || "",
      category: art.category || "Tutorials",
      authorName: art.authorName || "VoltCore Dev Team",
      minutes: String(art.minutes || 5),
      excerpt: art.excerpt || "",
      contentHtml: art.contentHtml || "",
      tags: Array.isArray(art.tags) ? art.tags.join(", ") : (art.tags || ""),
      img: art.img || "",
      featured: Boolean(art.featured),
    });
  };

  // Quản lý Blog: Lưu chỉnh sửa bài viết
  const handleSaveEditArticle = async (e) => {
    e.preventDefault();
    if (!editingArticle) return;
    if (!editArticleForm.title.trim()) {
      showNotification("Vui lòng nhập tiêu đề bài viết!", "error");
      return;
    }
    setEditArticleBusy(true);
    const id = editingArticle._id || editingArticle.id;
    try {
      const res = await api(`/api/admin/articles/${id}`, {
        method: "PUT",
        data: {
          ...editArticleForm,
          minutes: Number(editArticleForm.minutes) > 0 ? Number(editArticleForm.minutes) : 5,
        },
      });
      if (res.ok && res.data?.article) {
        showNotification(`Đã cập nhật bài viết "${res.data.article.title}" thành công!`);
        setArticleList((prev) =>
          prev.map((item) => ((item._id || item.id) === id ? res.data.article : item))
        );
        setEditingArticle(null);
      } else {
        showNotification(res.data?.error || "Lỗi cập nhật bài viết", "error");
      }
    } catch {
      showNotification("Không thể kết nối máy chủ", "error");
    } finally {
      setEditArticleBusy(false);
    }
  };

  // Quản lý Blog: Bật/Tắt ẩn bài viết (Xóa mềm - Ẩn khỏi blog, Admin vẫn thấy)
  const handleToggleHideArticle = async () => {
    if (!editingArticle) return;
    const id = editingArticle._id || editingArticle.id;
    try {
      const res = await api(`/api/admin/articles/${id}/toggle-hide`, {
        method: "PATCH",
      });
      if (res.ok) {
        const isHidden = res.data.isDeleted;
        showNotification(
          isHidden
            ? `Đã ẩn bài viết "${editingArticle.title}" khỏi Blog (Trang quản lý vẫn thấy)`
            : `Đã khôi phục hiển thị "${editingArticle.title}" trên Blog`
        );
        setArticleList((prev) =>
          prev.map((item) =>
            (item._id || item.id) === id ? { ...item, isDeleted: isHidden } : item
          )
        );
        setEditingArticle((prev) => ({ ...prev, isDeleted: isHidden }));
      } else {
        showNotification(res.data?.error || "Lỗi thay đổi trạng thái ẩn", "error");
      }
    } catch {
      showNotification("Không thể kết nối máy chủ", "error");
    }
  };

  // Quản lý Blog: Xóa vĩnh viễn bài viết khỏi MongoDB
  const handleDeleteArticle = async (id, title) => {
    if (!window.confirm(`Bạn có chắc muốn xóa vĩnh viễn bài viết "${title}" khỏi MongoDB?`)) return;
    try {
      const res = await api(`/api/admin/articles/${id}`, { method: "DELETE" });
      if (res.ok) {
        showNotification(`Đã xóa bài viết "${title}"`);
        setArticleList((prev) => prev.filter((item) => (item._id || item.id) !== id));
        if (editingArticle && (editingArticle._id || editingArticle.id) === id) {
          setEditingArticle(null);
        }
      } else {
        showNotification(res.data?.error || "Lỗi xóa bài viết", "error");
      }
    } catch {
      showNotification("Không thể kết nối máy chủ", "error");
    }
  };

  const handleResetSeed = async () => {
    if (!window.confirm("Nạp lại dữ liệu mẫu (16 linh kiện, 4 danh mục) vào MongoDB?")) return;
    try {
      const res = await api("/api/admin/reset-seed", {});
      if (res.ok) {
        showNotification("Đã nạp lại dữ liệu thành công!");
        loadAllData();
      }
    } catch {
      showNotification("Lỗi kết nối", "error");
    }
  };

  if (!adminUser) return null;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg)",
        color: "var(--text)",
        fontFamily: MONO,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* 1. TOP HEADER CONSOLE */}
      <header
        style={{
          background: "rgba(14, 21, 32, 0.9)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border)",
          padding: "14px 28px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "var(--green)",
              boxShadow: "0 0 10px var(--green)",
            }}
          />
          <span style={{ fontWeight: 800, fontSize: "1.1rem", letterSpacing: "-0.02em" }}>
            VOLTCORE <span style={{ color: "var(--accent)" }}>DEV_CONSOLE</span>
          </span>
          <span
            style={{
              fontSize: "0.72rem",
              background: "var(--accent-soft)",
              border: "1px solid var(--accent-border)",
              color: "var(--accent)",
              padding: "2px 8px",
              borderRadius: 4,
            }}
          >
            v2.4-STABLE
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Admin: <strong style={{ color: "var(--green)" }}>@{adminUser.username}</strong>
          </span>

          <Link
            to="/"
            style={{
              color: "var(--text-muted)",
              textDecoration: "none",
              fontSize: "0.78rem",
              padding: "6px 12px",
              border: "1px solid var(--border)",
              borderRadius: "6px",
              transition: "color 0.2s",
            }}
          >
            🌐 Xem trang chủ
          </Link>

          <button
            onClick={handleLogout}
            style={{
              background: "var(--status-err-bg)",
              border: "1px solid var(--status-err-border)",
              color: "var(--status-err)",
              padding: "6px 14px",
              borderRadius: "6px",
              fontFamily: "inherit",
              fontSize: "0.78rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Đăng xuất
          </button>
        </div>
      </header>

      {/* THÔNG BÁO TOAST THAO TÁC */}
      {actionAlert && (
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            background: actionAlert.type === "error" ? "var(--status-err)" : "var(--green)",
            color: "var(--accent-contrast)",
            padding: "12px 20px",
            borderRadius: "8px",
            fontWeight: 700,
            fontSize: "0.82rem",
            boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
            zIndex: 9999,
          }}
        >
          {actionAlert.msg}
        </div>
      )}

      {/* 2. TAB CONTROLS */}
      <div
        style={{
          padding: "16px 28px 0",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          gap: "8px",
          background: "var(--bg2)",
        }}
      >
        {[
          { key: "revenue", label: `💰 Quản lý doanh thu (${revenueData?.orders?.length || 0})` },
          { key: "products", label: `📦 Quản lý linh kiện (${productList.length})` },
          {
            key: "articles",
            label: (() => {
              const pendingCnt = articleList.filter(
                (a) => (a.approvalStatus || "approved") === "pending" && !a.isDeleted
              ).length;
              return pendingCnt > 0
                ? `📰 Duyệt & Quản lý Blog (${articleList.length}) • ⏳ ${pendingCnt} chờ duyệt`
                : `📰 Duyệt & Quản lý Blog (${articleList.length})`;
            })(),
          },
          { key: "overview", label: "📊 Tổng quan hệ thống" },
          {
            key: "contacts",
            label: (() => {
              const newCnt = contactData?.summary?.new || 0;
              const totalCnt = contactData?.summary?.total || 0;
              return newCnt > 0
                ? `✉️ Liên hệ & Hỗ trợ (${totalCnt}) • 🔴 ${newCnt} mới`
                : `✉️ Liên hệ & Hỗ trợ (${totalCnt})`;
            })(),
          },
          { key: "users", label: `👥 Quản lý người dùng (${userList.length})` },
          { key: "system", label: "⚙️ Máy chủ & Database" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              padding: "10px 18px",
              background: activeTab === tab.key ? "var(--surface2)" : "transparent",
              color: activeTab === tab.key ? "var(--accent)" : "var(--text-muted)",
              border: "none",
              borderBottom: activeTab === tab.key ? "2px solid var(--accent)" : "2px solid transparent",
              fontFamily: "inherit",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.15s",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3. NỘI DUNG TỪNG TAB */}
      <main style={{ padding: "28px", flex: 1 }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "60px", color: "var(--text-muted)" }}>
            Đang tải dữ liệu Dev Console...
          </div>
        ) : (
          <>
            {/* TAB: QUẢN LÝ DOANH THU & ĐƠN HÀNG */}
            {activeTab === "revenue" && (
              <div style={{ display: "grid", gap: "24px" }}>
                {/* 1. HÀNG THẺ THỐNG KÊ DOANH THU & LỢI NHUẬN (KPI CARDS) */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "16px",
                  }}
                >
                  {/* DOANH THU THỰC TẾ (PAID) */}
                  <div
                    style={{
                      background: "linear-gradient(135deg, var(--status-ok-bg), rgba(0, 229, 255, 0.05))",
                      border: "1px solid rgba(0, 255, 136, 0.35)",
                      borderRadius: "12px",
                      padding: "20px 22px",
                      boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: "0.74rem", fontFamily: MONO, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        Tổng doanh thu thực tế (PAID)
                      </span>
                      <span style={{ fontSize: "1.3rem" }}>💰</span>
                    </div>
                    <div style={{ fontFamily: MONO, fontSize: "1.55rem", fontWeight: 800, color: "var(--green)", letterSpacing: "-0.02em" }}>
                      {vnd(revenueData?.summary?.totalRevenue || 0)}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "6px" }}>
                      ⚡ VietQR: <strong style={{ color: "var(--accent)" }}>{vnd(revenueData?.summary?.vietqrRevenue || 0)}</strong> · COD: {vnd(revenueData?.summary?.codRevenue || 0)}
                    </div>
                  </div>

                  {/* TỔNG LỢI NHUẬN THỰC TẾ (PAID) */}
                  <div
                    style={{
                      background: "linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(56, 189, 248, 0.08))",
                      border: "1px solid rgba(52, 211, 153, 0.45)",
                      borderRadius: "12px",
                      padding: "20px 22px",
                      boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: "0.74rem", fontFamily: MONO, color: "var(--status-ok)", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700 }}>
                        Tổng lợi nhuận ròng (PAID)
                      </span>
                      <span style={{ fontSize: "1.3rem" }}>📈</span>
                    </div>
                    <div
                      style={{
                        fontFamily: MONO,
                        fontSize: "1.55rem",
                        fontWeight: 800,
                        color: (revenueData?.summary?.totalProfit || 0) >= 0 ? "var(--status-ok)" : "var(--status-err)",
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {(revenueData?.summary?.totalProfit || 0) >= 0 ? "+" : ""}
                      {vnd(revenueData?.summary?.totalProfit || 0)}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "6px" }}>
                      Giá vốn: <strong style={{ color: "var(--status-warn)" }}>{vnd(revenueData?.summary?.totalCost || 0)}</strong> · Biên lãi:{" "}
                      <strong style={{ color: "var(--status-ok)" }}>{revenueData?.summary?.profitMargin || 0}%</strong>
                    </div>
                  </div>

                  {/* DOANH THU CHỜ THANH TOÁN (UNPAID) */}
                  <div
                    style={{
                      background: "linear-gradient(135deg, var(--status-warn-bg), rgba(245, 158, 11, 0.04))",
                      border: "1px solid var(--status-warn-border)",
                      borderRadius: "12px",
                      padding: "20px 22px",
                      boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: "0.74rem", fontFamily: MONO, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        Đang chờ thanh toán (UNPAID)
                      </span>
                      <span style={{ fontSize: "1.3rem" }}>⏳</span>
                    </div>
                    <div style={{ fontFamily: MONO, fontSize: "1.55rem", fontWeight: 800, color: "var(--status-warn)", letterSpacing: "-0.02em" }}>
                      {vnd(revenueData?.summary?.pendingRevenue || 0)}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "6px" }}>
                      <strong style={{ color: "var(--status-warn)" }}>{revenueData?.summary?.unpaidOrdersCount || 0}</strong> đơn · Lãi dự kiến:{" "}
                      <strong style={{ color: "var(--status-warn-text)" }}>+{vnd(revenueData?.summary?.pendingProfit || 0)}</strong>
                    </div>
                  </div>

                  {/* TỔNG ĐƠN HÀNG */}
                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--accent-border)",
                      borderRadius: "12px",
                      padding: "20px 22px",
                      boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: "0.74rem", fontFamily: MONO, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        Tổng số đơn hàng
                      </span>
                      <span style={{ fontSize: "1.3rem" }}>📦</span>
                    </div>
                    <div style={{ fontFamily: MONO, fontSize: "1.55rem", fontWeight: 800, color: "var(--accent)" }}>
                      {revenueData?.summary?.totalOrders || 0} <span style={{ fontSize: "0.9rem", color: "var(--text-muted)", fontWeight: 500 }}>đơn</span>
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "6px" }}>
                      ✅ <strong style={{ color: "var(--green)" }}>{revenueData?.summary?.paidOrdersCount || 0}</strong> đã trả · ❌ {revenueData?.summary?.cancelledOrdersCount || 0} đã hủy
                    </div>
                  </div>

                  {/* GIÁ TRỊ TRUNG BÌNH ĐƠN (AOV) */}
                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "12px",
                      padding: "20px 22px",
                      boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: "0.74rem", fontFamily: MONO, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        Trung bình mỗi đơn (AOV)
                      </span>
                      <span style={{ fontSize: "1.3rem" }}>🎯</span>
                    </div>
                    <div style={{ fontFamily: MONO, fontSize: "1.55rem", fontWeight: 800, color: "var(--text)" }}>
                      {vnd(revenueData?.summary?.aov || 0)}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "6px" }}>
                      Lợi nhuận TB/đơn: <strong style={{ color: "var(--status-ok)" }}>+{vnd(revenueData?.summary?.avgProfitPerOrder || 0)}</strong>
                    </div>
                  </div>
                </div>

                {/* 2. BỘ LỌC ĐƠN HÀNG & TÌM KIẾM */}
                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: "12px",
                    padding: "16px 20px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "14px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", flex: 1 }}>
                    {/* Tìm kiếm */}
                    <input
                      type="text"
                      placeholder="Tìm theo mã đơn (VC-...), tên khách, SĐT..."
                      value={revenueFilter.search}
                      onChange={(e) => setRevenueFilter((prev) => ({ ...prev, search: e.target.value }))}
                      style={{
                        padding: "8px 12px",
                        background: "var(--input-bg)",
                        border: "1px solid var(--border-strong)",
                        borderRadius: "6px",
                        color: "var(--text-heading)",
                        fontFamily: MONO,
                        fontSize: "0.8rem",
                        width: "280px",
                      }}
                    />

                    {/* Lọc trạng thái thanh toán */}
                    <select
                      value={revenueFilter.status}
                      onChange={(e) => setRevenueFilter((prev) => ({ ...prev, status: e.target.value }))}
                      style={{
                        padding: "8px 12px",
                        background: "var(--input-bg)",
                        border: "1px solid var(--border-strong)",
                        borderRadius: "6px",
                        color: "var(--accent)",
                        fontFamily: MONO,
                        fontSize: "0.8rem",
                        cursor: "pointer",
                      }}
                    >
                      <option value="all">Tất cả thanh toán</option>
                      <option value="PAID">✅ Đã thanh toán (PAID)</option>
                      <option value="UNPAID">⏳ Chưa thanh toán (UNPAID)</option>
                    </select>

                    {/* Lọc phương thức thanh toán */}
                    <select
                      value={revenueFilter.paymentMethod}
                      onChange={(e) => setRevenueFilter((prev) => ({ ...prev, paymentMethod: e.target.value }))}
                      style={{
                        padding: "8px 12px",
                        background: "var(--input-bg)",
                        border: "1px solid var(--border-strong)",
                        borderRadius: "6px",
                        color: "var(--text)",
                        fontFamily: MONO,
                        fontSize: "0.8rem",
                        cursor: "pointer",
                      }}
                    >
                      <option value="all">Tất cả phương thức</option>
                      <option value="BANK_TRANSFER">⚡ Chuyển khoản VietQR</option>
                      <option value="COD">📦 Tiền mặt (COD)</option>
                    </select>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => setShowGatewayPanel((prev) => !prev)}
                      style={{
                        background: paymentSettings.hasActivePollingGateway
                          ? "rgba(52, 211, 153, 0.14)"
                          : "var(--status-warn-bg)",
                        border: paymentSettings.hasActivePollingGateway
                          ? "1px solid rgba(52, 211, 153, 0.45)"
                          : "1px solid rgba(251, 191, 36, 0.4)",
                        color: paymentSettings.hasActivePollingGateway ? "var(--status-ok)" : "var(--status-warn)",
                        padding: "8px 14px",
                        borderRadius: "6px",
                        fontFamily: MONO,
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <span>{paymentSettings.hasActivePollingGateway ? "🟢" : "⚙️"}</span>
                      <span>
                        {paymentSettings.hasActivePollingGateway
                          ? `Auto-Check MB Bank (${paymentSettings.provider.toUpperCase()})`
                          : "Cấu hình Auto-Check VietQR"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={fetchRevenueData}
                      disabled={revenueLoading}
                      style={{
                        background: "var(--accent-soft)",
                        border: "1px solid var(--accent-border)",
                        color: "var(--accent)",
                        padding: "8px 16px",
                        borderRadius: "6px",
                        fontFamily: MONO,
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        cursor: revenueLoading ? "not-allowed" : "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <span>🔄</span>
                      <span>{revenueLoading ? "Đang tải..." : "Làm mới dữ liệu"}</span>
                    </button>
                  </div>
                </div>

                {/* KHUNG CẤU HÌNH ĐỐI SOÁT THANH TOÁN TỰ ĐỘNG (SEPAY / CASSO / GOOGLE APPS SCRIPT) */}
                {showGatewayPanel && (
                  <form
                    onSubmit={handleSavePaymentSettings}
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--status-ok-border)",
                      borderRadius: "12px",
                      padding: "20px 24px",
                      display: "grid",
                      gap: "16px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                        borderBottom: "1px solid var(--border)",
                        paddingBottom: 12,
                      }}
                    >
                      <div>
                        <h3 style={{ margin: 0, fontSize: "0.95rem", color: "var(--status-ok)", fontFamily: MONO }}>
                          ⚡ Cấu hình tự động kiểm tra chuyển khoản VietQR 24/7 (MB Bank)
                        </h3>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: 4 }}>
                          Trang hóa đơn sẽ tự động quét mỗi 3 giây và xác nhận ĐÃ THANH TOÁN ngay khi khớp số tiền &amp; mã đơn hàng (VC-...).
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowGatewayPanel(false)}
                        style={{
                          background: "transparent",
                          border: "1px solid rgba(255,255,255,0.15)",
                          color: "var(--text-muted)",
                          borderRadius: 6,
                          padding: "4px 10px",
                          cursor: "pointer",
                          fontFamily: MONO,
                          fontSize: "0.75rem",
                        }}
                      >
                        Thu gọn ✕
                      </button>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                        gap: "14px",
                      }}
                    >
                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--text-muted)", marginBottom: 6 }}>
                          Cổng đọc giao dịch Ngân hàng
                        </label>
                        <select
                          value={paymentSettings.provider}
                          onChange={(e) =>
                            setPaymentSettings((prev) => ({ ...prev, provider: e.target.value }))
                          }
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--input-bg)",
                            border: "1px solid var(--status-ok-border)",
                            borderRadius: 6,
                            color: "var(--status-ok)",
                            fontFamily: MONO,
                            fontSize: "0.8rem",
                            fontWeight: 700,
                          }}
                        >
                          <option value="sepay">SePay API (Khuyên dùng cho MB Bank)</option>
                          <option value="casso">Casso API v2</option>
                          <option value="apps_script">Google Apps Script (Gmail / Sheet)</option>
                          <option value="webhook_only">Chỉ nhận Webhook đẩy về</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--text-muted)", marginBottom: 6 }}>
                          Số tài khoản thụ hưởng ({paymentSettings.bankId})
                        </label>
                        <input
                          type="text"
                          value={paymentSettings.accountNo}
                          onChange={(e) =>
                            setPaymentSettings((prev) => ({ ...prev, accountNo: e.target.value }))
                          }
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--input-bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--accent)",
                            fontFamily: MONO,
                            fontSize: "0.8rem",
                            fontWeight: 700,
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--text-muted)", marginBottom: 6 }}>
                          Tên chủ tài khoản
                        </label>
                        <input
                          type="text"
                          value={paymentSettings.accountName}
                          onChange={(e) =>
                            setPaymentSettings((prev) => ({ ...prev, accountName: e.target.value }))
                          }
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--input-bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: MONO,
                            fontSize: "0.8rem",
                          }}
                        />
                      </div>
                    </div>

                    {paymentSettings.provider === "sepay" && (
                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--status-warn)", marginBottom: 6 }}>
                          SePay API Token (Lấy tại my.sepay.vn → Cấu hình Công ty → API Access — hoạt động ngay cả trên localhost)
                        </label>
                        <input
                          type="password"
                          placeholder="Dán SEPAY_API_TOKEN của bạn vào đây..."
                          value={paymentSettings.sepayApiToken}
                          onChange={(e) =>
                            setPaymentSettings((prev) => ({ ...prev, sepayApiToken: e.target.value }))
                          }
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--input-bg)",
                            border: "1px solid rgba(251, 191, 36, 0.35)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: MONO,
                            fontSize: "0.8rem",
                          }}
                        />
                      </div>
                    )}

                    {paymentSettings.provider === "casso" && (
                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--status-warn)", marginBottom: 6 }}>
                          Casso API Key (Lấy tại Thiết lập → API Keys trên Casso.vn — hoạt động ngay cả trên localhost)
                        </label>
                        <input
                          type="password"
                          placeholder="Dán CASSO_API_KEY của bạn vào đây..."
                          value={paymentSettings.cassoApiKey}
                          onChange={(e) =>
                            setPaymentSettings((prev) => ({ ...prev, cassoApiKey: e.target.value }))
                          }
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--input-bg)",
                            border: "1px solid rgba(251, 191, 36, 0.35)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: MONO,
                            fontSize: "0.8rem",
                          }}
                        />
                      </div>
                    )}

                    {paymentSettings.provider === "apps_script" && (
                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--status-warn)", marginBottom: 6 }}>
                          Google Apps Script Web App URL (Trả về JSON danh sách giao dịch MB Bank)
                        </label>
                        <input
                          type="url"
                          placeholder="https://script.google.com/macros/s/.../exec"
                          value={paymentSettings.sheetScriptUrl}
                          onChange={(e) =>
                            setPaymentSettings((prev) => ({ ...prev, sheetScriptUrl: e.target.value }))
                          }
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--input-bg)",
                            border: "1px solid rgba(251, 191, 36, 0.35)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: MONO,
                            fontSize: "0.8rem",
                          }}
                        />
                      </div>
                    )}

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                        gap: "14px",
                        alignItems: "end",
                      }}
                    >
                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--text-muted)", marginBottom: 6 }}>
                          URL nhận Webhook đẩy tức thì (khi chạy tên miền / ngrok)
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={`${window.location.origin}/api/orders/webhook/sepay`}
                          onClick={(e) => e.target.select()}
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--input-bg)",
                            border: "1px solid var(--border-strong)",
                            borderRadius: 6,
                            color: "var(--text-muted)",
                            fontFamily: MONO,
                            fontSize: "0.76rem",
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.74rem", color: "var(--text-muted)", marginBottom: 6 }}>
                          Webhook Secret / API Key bảo vệ (Tùy chọn)
                        </label>
                        <input
                          type="password"
                          placeholder="Bỏ trống nếu không đặt mật khẩu Webhook"
                          value={paymentSettings.webhookSecret}
                          onChange={(e) =>
                            setPaymentSettings((prev) => ({ ...prev, webhookSecret: e.target.value }))
                          }
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--input-bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: MONO,
                            fontSize: "0.8rem",
                          }}
                        />
                      </div>
                    </div>

                    {gatewayTestResult && (
                      <div
                        style={{
                          padding: "10px 14px",
                          borderRadius: 8,
                          fontSize: "0.78rem",
                          fontFamily: MONO,
                          background: gatewayTestResult.ok
                            ? "rgba(52, 211, 153, 0.1)"
                            : "var(--status-warn-bg)",
                          border: gatewayTestResult.ok
                            ? "1px solid var(--status-ok-border)"
                            : "1px solid rgba(251, 191, 36, 0.35)",
                          color: gatewayTestResult.ok ? "var(--status-ok)" : "var(--status-warn)",
                        }}
                      >
                        {gatewayTestResult.ok ? "✅ " : "⚠️ "}
                        {gatewayTestResult.msg}
                      </div>
                    )}

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        disabled={gatewayBusy}
                        onClick={handleTestPaymentGateway}
                        style={{
                          background: "var(--accent-soft)",
                          border: "1px solid var(--accent-border)",
                          color: "var(--accent)",
                          padding: "9px 16px",
                          borderRadius: 6,
                          fontFamily: MONO,
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          cursor: gatewayBusy ? "wait" : "pointer",
                        }}
                      >
                        🔌 Lưu &amp; Kiểm tra kết nối API
                      </button>

                      <button
                        type="submit"
                        disabled={gatewayBusy}
                        style={{
                          background: "var(--green)",
                          border: "none",
                          color: "var(--accent-contrast)",
                          padding: "9px 20px",
                          borderRadius: 6,
                          fontFamily: MONO,
                          fontSize: "0.78rem",
                          fontWeight: 800,
                          cursor: gatewayBusy ? "wait" : "pointer",
                        }}
                      >
                        💾 Lưu cấu hình Auto-Check
                      </button>
                    </div>
                  </form>
                )}

                {/* 3. BẢNG DANH SÁCH ĐƠN HÀNG & HÓA ĐƠN CHI TIẾT */}
                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: "12px",
                    padding: "20px",
                    overflowX: "auto",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "16px",
                      borderBottom: "1px solid var(--border)",
                      paddingBottom: "12px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontSize: "1.1rem" }}>📋</span>
                      <h3 style={{ fontSize: "0.95rem", color: "var(--accent)", margin: 0, fontFamily: MONO, fontWeight: 700 }}>
                        Danh sách hóa đơn &amp; giao dịch ({
                          (revenueData?.orders || []).filter((ord) => {
                            const matchStatus = revenueFilter.status === "all" || ord.paymentStatus === revenueFilter.status;
                            const matchMethod = revenueFilter.paymentMethod === "all" || ord.paymentMethod === revenueFilter.paymentMethod;
                            const q = revenueFilter.search.toLowerCase().trim();
                            const matchSearch = !q || ord.orderCode.toLowerCase().includes(q) || ord.shipping?.fullName?.toLowerCase().includes(q) || ord.shipping?.phone?.includes(q);
                            return matchStatus && matchMethod && matchSearch;
                          }).length
                        })
                      </h3>
                    </div>
                  </div>

                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: "0.8rem",
                      fontFamily: MONO,
                      textAlign: "left",
                    }}
                  >
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border-strong)", color: "var(--text-muted)" }}>
                        <th style={{ padding: "10px 12px" }}>MÃ ĐƠN HÀNG</th>
                        <th style={{ padding: "10px 12px" }}>KHÁCH HÀNG</th>
                        <th style={{ padding: "10px 12px" }}>LINH KIỆN MUA</th>
                        <th style={{ padding: "10px 12px" }}>TỔNG TIỀN</th>
                        <th style={{ padding: "10px 12px" }}>GIÁ VỐN &amp; LỢI NHUẬN</th>
                        <th style={{ padding: "10px 12px" }}>PHƯƠNG THỨC</th>
                        <th style={{ padding: "10px 12px" }}>THANH TOÁN</th>
                        <th style={{ padding: "10px 12px" }}>TIẾN ĐỘ ĐƠN</th>
                        <th style={{ padding: "10px 12px", textAlign: "right" }}>THAO TÁC DEV</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(revenueData?.orders || [])
                        .filter((ord) => {
                          const matchStatus = revenueFilter.status === "all" || ord.paymentStatus === revenueFilter.status;
                          const matchMethod = revenueFilter.paymentMethod === "all" || ord.paymentMethod === revenueFilter.paymentMethod;
                          const q = revenueFilter.search.toLowerCase().trim();
                          const matchSearch = !q || ord.orderCode.toLowerCase().includes(q) || ord.shipping?.fullName?.toLowerCase().includes(q) || ord.shipping?.phone?.includes(q);
                          return matchStatus && matchMethod && matchSearch;
                        })
                        .map((ord) => (
                          <tr
                            key={ord._id}
                            style={{
                              borderBottom: "1px solid var(--border2)",
                              transition: "background 0.15s",
                            }}
                          >
                            {/* Cột 1: Mã đơn & thời gian */}
                            <td style={{ padding: "12px", verticalAlign: "top" }}>
                              <Link
                                to={`/payment/${ord.orderCode}`}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  color: "var(--accent)",
                                  fontWeight: 700,
                                  textDecoration: "none",
                                  display: "block",
                                  marginBottom: "4px",
                                }}
                              >
                                {ord.orderCode} ↗
                              </Link>
                              <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                                {new Date(ord.createdAt).toLocaleDateString("vi-VN")} {new Date(ord.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                              </span>
                            </td>

                            {/* Cột 2: Khách hàng */}
                            <td style={{ padding: "12px", verticalAlign: "top" }}>
                              <div style={{ fontWeight: 700, color: "var(--text-heading)" }}>{ord.shipping?.fullName}</div>
                              <div style={{ color: "var(--text-muted)", fontSize: "0.74rem" }}>{ord.shipping?.phone}</div>
                              <div style={{ color: "var(--text-muted)", fontSize: "0.7rem", marginTop: "2px", maxWidth: 160, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {ord.shipping?.province}
                              </div>
                            </td>

                            {/* Cột 3: Linh kiện mua */}
                            <td style={{ padding: "12px", verticalAlign: "top" }}>
                              <div style={{ color: "var(--text)", maxWidth: 220 }}>
                                {(ord.items || []).map((it, idx) => (
                                  <div key={idx} style={{ fontSize: "0.74rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                    • {it.name} <span style={{ color: "var(--accent)" }}>×{it.quantity}</span>
                                  </div>
                                ))}
                              </div>
                              <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "2px" }}>
                                Tổng: {ord.itemCount} sản phẩm
                              </div>
                            </td>

                            {/* Cột 4: Tổng tiền */}
                            <td style={{ padding: "12px", verticalAlign: "top" }}>
                              <div style={{ fontWeight: 800, color: ord.paymentStatus === "PAID" ? "var(--green)" : "var(--status-warn)", fontSize: "0.92rem" }}>
                                {vnd(ord.totalAmount)}
                              </div>
                              {ord.shippingFee > 0 && (
                                <div style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>
                                  (Ship: {vnd(ord.shippingFee)})
                                </div>
                              )}
                            </td>

                            {/* Cột 4b: Giá vốn & Lợi nhuận */}
                            <td style={{ padding: "12px", verticalAlign: "top" }}>
                              <div
                                style={{
                                  fontWeight: 800,
                                  fontSize: "0.88rem",
                                  color:
                                    ord.status === "CANCELLED"
                                      ? "var(--text-muted)"
                                      : ord.paymentStatus === "PAID"
                                      ? (ord.profit || 0) >= 0
                                        ? "var(--status-ok)"
                                        : "var(--status-err)"
                                      : "var(--status-warn)",
                                  textDecoration: ord.status === "CANCELLED" ? "line-through" : "none",
                                }}
                              >
                                {(ord.profit || 0) >= 0 ? "+" : ""}
                                {vnd(ord.profit || 0)}
                              </div>
                              <div style={{ fontSize: "0.68rem", color: "var(--text-muted)", marginTop: 2 }}>
                                Vốn: {vnd(ord.totalCost || 0)}
                                {ord.paymentStatus !== "PAID" && ord.status !== "CANCELLED" ? " · Dự kiến" : ""}
                              </div>
                            </td>

                            {/* Cột 5: Phương thức */}
                            <td style={{ padding: "12px", verticalAlign: "top" }}>
                              {ord.paymentMethod === "BANK_TRANSFER" ? (
                                <span style={{ color: "var(--accent)", fontWeight: 600 }}>
                                  ⚡ VietQR
                                </span>
                              ) : (
                                <span style={{ color: "var(--text)" }}>
                                  📦 COD
                                </span>
                              )}
                            </td>

                            {/* Cột 6: Trạng thái thanh toán */}
                            <td style={{ padding: "12px", verticalAlign: "top" }}>
                              {ord.paymentStatus === "PAID" ? (
                                <span
                                  style={{
                                    background: "var(--status-ok-bg)",
                                    border: "1px solid rgba(0, 255, 136, 0.35)",
                                    color: "var(--green)",
                                    padding: "3px 8px",
                                    borderRadius: "4px",
                                    fontSize: "0.72rem",
                                    fontWeight: 700,
                                  }}
                                >
                                  ✅ ĐÃ TRẢ
                                </span>
                              ) : (
                                <span
                                  style={{
                                    background: "var(--status-warn-bg)",
                                    border: "1px solid var(--status-warn-border)",
                                    color: "var(--status-warn)",
                                    padding: "3px 8px",
                                    borderRadius: "4px",
                                    fontSize: "0.72rem",
                                    fontWeight: 700,
                                  }}
                                >
                                  ⏳ CHỜ TRẢ
                                </span>
                              )}
                            </td>

                            {/* Cột 7: Tiến độ đơn hàng */}
                            <td style={{ padding: "12px", verticalAlign: "top" }}>
                              <select
                                value={ord.status}
                                onChange={(e) => handleUpdateOrderStatus(ord._id, e.target.value, ord.paymentStatus)}
                                style={{
                                  padding: "4px 8px",
                                  background: "var(--input-bg)",
                                  border: "1px solid var(--border-strong)",
                                  borderRadius: "4px",
                                  color:
                                    ord.status === "COMPLETED"
                                      ? "var(--green)"
                                      : ord.status === "CANCELLED"
                                      ? "var(--status-err)"
                                      : ord.status === "SHIPPING"
                                      ? "var(--accent)"
                                      : "var(--status-warn)",
                                  fontFamily: MONO,
                                  fontSize: "0.72rem",
                                  cursor: "pointer",
                                }}
                              >
                                <option value="PENDING">Chờ xử lý (PENDING)</option>
                                <option value="CONFIRMED">Đã xác nhận (CONFIRMED)</option>
                                <option value="SHIPPING">Đang giao (SHIPPING)</option>
                                <option value="COMPLETED">Hoàn tất (COMPLETED)</option>
                                <option value="CANCELLED">Đã hủy (CANCELLED)</option>
                              </select>
                            </td>

                            {/* Cột 8: Thao tác Dev */}
                            <td style={{ padding: "12px", verticalAlign: "top", textAlign: "right" }}>
                              <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end", flexWrap: "wrap" }}>
                                {ord.paymentStatus !== "PAID" && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateOrderStatus(ord._id, "CONFIRMED", "PAID")}
                                    title="Xác nhận đã nhận chuyển khoản VietQR"
                                    style={{
                                      background: "var(--status-ok-bg)",
                                      border: "1px solid rgba(0, 255, 136, 0.35)",
                                      color: "var(--green)",
                                      padding: "3px 8px",
                                      borderRadius: "4px",
                                      fontFamily: MONO,
                                      fontSize: "0.7rem",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                  >
                                    ✓ Gạch nợ
                                  </button>
                                )}

                                <Link
                                  to={`/payment/${ord.orderCode}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Xem hóa đơn thanh toán VietQR"
                                  style={{
                                    background: "var(--accent-soft)",
                                    border: "1px solid var(--accent-border)",
                                    color: "var(--accent)",
                                    padding: "3px 8px",
                                    borderRadius: "4px",
                                    fontFamily: MONO,
                                    fontSize: "0.7rem",
                                    textDecoration: "none",
                                    fontWeight: 600,
                                  }}
                                >
                                  👁️ Hóa đơn
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteOrder(ord._id, ord.orderCode)}
                                  title="Xóa đơn hàng này"
                                  style={{
                                    background: "rgba(239, 68, 68, 0.1)",
                                    border: "1px solid rgba(239, 68, 68, 0.3)",
                                    color: "var(--status-err)",
                                    padding: "3px 8px",
                                    borderRadius: "4px",
                                    fontFamily: MONO,
                                    fontSize: "0.7rem",
                                    cursor: "pointer",
                                  }}
                                >
                                  🗑️
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}

                      {(revenueData?.orders || []).length === 0 && (
                        <tr>
                          <td colSpan={9} style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)" }}>
                            Chưa có đơn hàng nào được tạo trên hệ thống.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* 4. TOP SẢN PHẨM MANG LẠI DOANH THU & LỢI NHUẬN CAO NHẤT */}
                {(revenueData?.topProducts || []).length > 0 && (
                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "12px",
                      padding: "20px 24px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                      <span style={{ fontSize: "1.1rem" }}>🏆</span>
                      <h3 style={{ fontSize: "0.95rem", color: "var(--accent)", margin: 0, fontFamily: MONO, fontWeight: 700 }}>
                        Top linh kiện đem lại doanh thu &amp; lợi nhuận cao nhất
                      </h3>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                        gap: "14px",
                      }}
                    >
                      {revenueData.topProducts.map((prod, idx) => (
                        <div
                          key={idx}
                          style={{
                            background: "var(--input-bg)",
                            border: "1px solid var(--border)",
                            borderRadius: "8px",
                            padding: "12px 14px",
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                          }}
                        >
                          <div
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: "6px",
                              background: "var(--bg2)",
                              border: "1px solid var(--border)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              overflow: "hidden",
                              flexShrink: 0,
                            }}
                          >
                            {prod.image ? (
                              <img src={prod.image} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                            ) : (
                              <span>🔌</span>
                            )}
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontFamily: MONO, fontSize: "0.78rem", fontWeight: 700, color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {prod.name}
                            </div>
                            <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: 2 }}>
                              Đã bán: <strong style={{ color: "var(--accent)" }}>{prod.quantity}</strong> cái · Vốn: {vnd(prod.totalCost || 0)}
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
                              <span style={{ fontFamily: MONO, fontSize: "0.76rem", color: "var(--text-muted)" }}>
                                Thu: <strong style={{ color: "var(--text)" }}>{vnd(prod.revenue)}</strong>
                              </span>
                              <span style={{ fontFamily: MONO, fontSize: "0.8rem", fontWeight: 800, color: "var(--status-ok)" }}>
                                Lãi: +{vnd(prod.profit || 0)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB: QUẢN LÝ LINH KIỆN */}
            {activeTab === "products" && (
              <div style={{ display: "grid", gap: "24px" }}>
                {/* Form Thêm Sản Phẩm Mới */}
                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: "12px",
                    padding: "24px",
                  }}
                >
                  <h3
                    style={{
                      fontSize: "1rem",
                      color: "var(--accent)",
                      marginBottom: "18px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    ➕ Thêm linh kiện mới vào kho
                  </h3>
                  <form
                    onSubmit={handleCreateProduct}
                    style={{
                      display: "grid",
                      gap: "16px",
                    }}
                  >
                    {/* 5 CỘT CÁCH ĐỀU: Tên sản phẩm, Danh mục, Giá gốc (Vốn), Giá bán, Tồn kho */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                        gap: "16px",
                        width: "100%",
                      }}
                    >
                      <div style={{ width: "100%" }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Tên sản phẩm *
                        </label>
                        <input
                          type="text"
                          placeholder="vd: ESP32-CAM AI Thinker"
                          value={prodForm.name}
                          onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                          }}
                        />
                      </div>

                      <div style={{ width: "100%" }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Danh mục *
                        </label>
                        <select
                          value={prodForm.categoryKey}
                          onChange={(e) => setProdForm({ ...prodForm, categoryKey: e.target.value })}
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                          }}
                        >
                          <option value="iot">IoT & Wireless</option>
                          <option value="robotics">Robotics</option>
                          <option value="displays">Displays</option>
                          <option value="tools">Tools</option>
                        </select>
                      </div>

                      <div style={{ width: "100%" }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--status-warn)", display: "block", marginBottom: 6 }}>
                          Giá gốc / Giá vốn (VNĐ) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="vd: 80000"
                          value={prodForm.costPrice}
                          onKeyDown={(e) => {
                            if (e.key === "-" || e.key === "e") e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
                            setProdForm({ ...prodForm, costPrice: val });
                          }}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(251, 191, 36, 0.35)",
                            borderRadius: 6,
                            color: "var(--status-warn)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                            fontWeight: 700,
                          }}
                        />
                      </div>

                      <div style={{ width: "100%" }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Giá bán (VNĐ) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="vd: 125000"
                          value={prodForm.price}
                          onKeyDown={(e) => {
                            if (e.key === "-" || e.key === "e") e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
                            setProdForm({ ...prodForm, price: val });
                          }}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--green)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                            fontWeight: 700,
                          }}
                        />
                        {prodForm.price !== "" && prodForm.costPrice !== "" && (
                          <div
                            style={{
                              fontSize: "0.7rem",
                              marginTop: 4,
                              color:
                                Number(prodForm.price) - Number(prodForm.costPrice) >= 0
                                  ? "var(--status-ok)"
                                  : "var(--status-err)",
                            }}
                          >
                            Lãi gộp/SP:{" "}
                            {Number(prodForm.price) - Number(prodForm.costPrice) >= 0 ? "+" : ""}
                            {vnd(Number(prodForm.price) - Number(prodForm.costPrice))}
                          </div>
                        )}
                      </div>

                      <div style={{ width: "100%" }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Số lượng tồn kho
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={prodForm.stock}
                          onKeyDown={(e) => {
                            if (e.key === "-" || e.key === "e") e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
                            setProdForm({ ...prodForm, stock: val });
                          }}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border:
                              Number(prodForm.stock) === 0
                                ? "1px solid var(--status-err)"
                                : "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: Number(prodForm.stock) === 0 ? "var(--status-err)" : "#fff",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                          }}
                        />
                        {Number(prodForm.stock) === 0 && (
                          <div style={{ fontSize: "0.7rem", color: "var(--status-err)", marginTop: 4 }}>
                            ⚠️ Tồn kho = 0: Sản phẩm sẽ tự động bị ẩn khỏi cửa hàng
                          </div>
                        )}
                      </div>
                    </div>

                    {/* HÌNH ẢNH SẢN PHẨM: UPLOAD TỪ MÁY TÍNH & LƯU VÀO DATABASE */}
                    <div style={{ gridColumn: "1 / -1" }}>
                      <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                        Hình ảnh sản phẩm * (Tải ảnh từ máy tính để lưu trực tiếp vào Database MongoDB)
                      </label>

                      <div
                        style={{
                          border: prodForm.img
                            ? "1px solid rgba(0, 255, 136, 0.4)"
                            : "2px dashed var(--accent-border)",
                          borderRadius: 10,
                          padding: "16px 20px",
                          background: prodForm.img
                            ? "rgba(0, 255, 136, 0.03)"
                            : "rgba(8, 12, 16, 0.6)",
                          display: "flex",
                          alignItems: "center",
                          gap: "20px",
                          flexWrap: "wrap",
                        }}
                      >
                        {/* Khung xem trước ảnh */}
                        <div
                          style={{
                            width: 76,
                            height: 76,
                            borderRadius: 8,
                            background: "var(--bg)",
                            border: prodForm.img
                              ? "1px solid var(--green)"
                              : "1px dashed rgba(255,255,255,0.2)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            overflow: "hidden",
                            flexShrink: 0,
                          }}
                        >
                          {prodForm.img ? (
                            <img
                              src={prodForm.img}
                              alt="Uploaded preview"
                              style={{ width: "100%", height: "100%", objectFit: "contain" }}
                            />
                          ) : (
                            <span style={{ fontSize: "1.8rem", color: "var(--text-muted)" }}>📷</span>
                          )}
                        </div>

                        {/* Nút bấm tải ảnh & Thông tin chi tiết */}
                        <div style={{ flex: 1, minWidth: "220px" }}>
                          <input
                            type="file"
                            id="product-image-upload"
                            accept="image/png, image/jpeg, image/webp"
                            style={{ display: "none" }}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleImageFileChange(file, (base64, info) => {
                                  setProdForm((prev) => ({ ...prev, img: base64 }));
                                  setUploadedFileInfo(info);
                                });
                              }
                            }}
                          />

                          <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                            <label
                              htmlFor="product-image-upload"
                              style={{
                                background: prodForm.img ? "var(--border)" : "var(--accent)",
                                color: prodForm.img ? "var(--accent)" : "var(--bg)",
                                border: prodForm.img ? "1px solid var(--accent)" : "none",
                                fontWeight: 700,
                                fontSize: "0.82rem",
                                padding: "8px 16px",
                                borderRadius: 6,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                              }}
                            >
                              📁 {prodForm.img ? "Đổi ảnh khác từ máy" : "Chọn ảnh từ máy tính"}
                            </label>

                            {prodForm.img && (
                              <button
                                type="button"
                                onClick={() => {
                                  setProdForm((prev) => ({ ...prev, img: "" }));
                                  setUploadedFileInfo(null);
                                }}
                                style={{
                                  background: "transparent",
                                  border: "1px solid var(--status-err-border)",
                                  color: "var(--status-err)",
                                  fontSize: "0.78rem",
                                  padding: "7px 12px",
                                  borderRadius: 6,
                                  cursor: "pointer",
                                }}
                              >
                                ✕ Gỡ ảnh
                              </button>
                            )}
                          </div>

                          <div style={{ marginTop: 8, fontSize: "0.76rem" }}>
                            {prodForm.img ? (
                              <span style={{ color: "var(--green)", fontWeight: 600 }}>
                                ✓ Đã chọn: {uploadedFileInfo?.name || "Ảnh hợp lệ"} ({uploadedFileInfo?.dimensions || ""} · {uploadedFileInfo?.sizeKb} KB) — Sẵn sàng lưu vào MongoDB Atlas!
                              </span>
                            ) : (
                              <span style={{ color: "var(--text-muted)" }}>
                                Hỗ trợ file ảnh JPG, PNG, WEBP từ máy tính.
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ gridColumn: "1 / -1", width: "100%", boxSizing: "border-box" }}>
                      <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                        Thông số kỹ thuật (Specs tóm tắt)
                      </label>
                      <input
                        type="text"
                        placeholder="vd: Dual Core 240MHz, 4MB Flash, OV2640 Camera"
                        value={prodForm.specs}
                        onChange={(e) => setProdForm({ ...prodForm, specs: e.target.value })}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "9px 12px",
                          background: "var(--bg)",
                          border: "1px solid rgba(255,255,255,0.15)",
                          borderRadius: 6,
                          color: "var(--text-heading)",
                          fontFamily: "inherit",
                          fontSize: "0.82rem",
                        }}
                      />
                    </div>

                    <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
                      <button
                        type="submit"
                        disabled={formBusy}
                        style={{
                          background: "var(--accent)",
                          border: "none",
                          color: "var(--accent-contrast)",
                          fontWeight: 700,
                          fontSize: "0.84rem",
                          padding: "10px 26px",
                          borderRadius: 6,
                          cursor: "pointer",
                          boxShadow: "0 0 12px var(--accent-border)",
                        }}
                      >
                        {formBusy ? "Đang lưu vào Database..." : "+ Lưu linh kiện mới"}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Danh Sách Sản Phẩm (Bảng cách đều các cột) */}
                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    overflow: "hidden",
                  }}
                >
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: "0.82rem",
                      tableLayout: "fixed",
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          background: "rgba(0,0,0,0.4)",
                          color: "var(--text-muted)",
                          borderBottom: "1px solid var(--border)",
                        }}
                      >
                        <th style={{ width: "25%", padding: "14px 16px", textAlign: "left" }}>
                          TÊN SẢN PHẨM
                        </th>
                        <th style={{ width: "14%", padding: "14px 16px", textAlign: "left" }}>
                          DANH MỤC
                        </th>
                        <th style={{ width: "15%", padding: "14px 16px", textAlign: "left" }}>
                          GIÁ GỐC (VỐN)
                        </th>
                        <th style={{ width: "18%", padding: "14px 16px", textAlign: "left" }}>
                          GIÁ BÁN &amp; LÃI/SP
                        </th>
                        <th style={{ width: "13%", padding: "14px 16px", textAlign: "left" }}>
                          TỒN KHO
                        </th>
                        <th style={{ width: "15%", padding: "14px 16px", textAlign: "center" }}>
                          THAO TÁC
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {productList.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            style={{
                              padding: "40px",
                              textAlign: "center",
                              color: "var(--text-muted)",
                            }}
                          >
                            Chưa có sản phẩm nào trong kho. Hãy thêm sản phẩm ở trên hoặc bấm &quot;Nạp lại dữ liệu mẫu&quot; ở tab Máy chủ!
                          </td>
                        </tr>
                      ) : (
                        productList.map((p) => {
                          const id = p._id || p.id;
                          const isOutOfStock = (p.stock ?? 0) <= 0;
                          const isHidden = Boolean(p.isDeleted) || isOutOfStock;
                          const unitPrice = Number(p.price || 0);
                          const unitCost =
                            p.costPrice !== undefined && p.costPrice !== null && Number(p.costPrice) > 0
                              ? Number(p.costPrice)
                              : Math.round(unitPrice * 0.65);
                          const unitProfit = unitPrice - unitCost;
                          return (
                            <tr
                              key={id}
                              style={{
                                borderBottom: "1px solid rgba(255,255,255,0.04)",
                                background: isHidden ? "rgba(255, 75, 75, 0.03)" : "transparent",
                                opacity: isHidden ? 0.75 : 1,
                              }}
                            >
                              {/* CỘT 1: TÊN SẢN PHẨM & HÌNH ẢNH */}
                              <td style={{ padding: "12px 16px", verticalAlign: "middle" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                  <img
                                    src={p.img || "/assets/products/Microcontrollers.png"}
                                    alt=""
                                    onError={(e) => {
                                      e.target.src = "/assets/products/Microcontrollers.png";
                                    }}
                                    style={{
                                      width: 42,
                                      height: 42,
                                      objectFit: "contain",
                                      borderRadius: 6,
                                      background: "var(--bg)",
                                      border: "1px solid var(--border)",
                                      flexShrink: 0,
                                    }}
                                  />
                                  <div style={{ overflow: "hidden" }}>
                                    <div
                                      style={{
                                        fontWeight: 600,
                                        color: isHidden ? "var(--text-muted)" : "#fff",
                                        whiteSpace: "nowrap",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                      }}
                                    >
                                      {p.name}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: "0.72rem",
                                        color: "var(--text-muted)",
                                        whiteSpace: "nowrap",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        marginTop: 2,
                                      }}
                                    >
                                      {p.specs || p.brand}
                                    </div>
                                    {isHidden && (
                                      <span
                                        style={{
                                          display: "inline-block",
                                          marginTop: 4,
                                          fontSize: "0.68rem",
                                          color: "var(--status-err)",
                                          background: "rgba(255, 118, 117, 0.15)",
                                          border: "1px solid rgba(255, 118, 117, 0.3)",
                                          padding: "1px 6px",
                                          borderRadius: 3,
                                          fontWeight: 700,
                                        }}
                                      >
                                        {isOutOfStock
                                          ? "[HẾT HÀNG - ĐÃ ẨN KHỎI CỬA HÀNG]"
                                          : "[ĐÃ ẨN KHỎI CỬA HÀNG]"}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* CỘT 2: DANH MỤC */}
                              <td style={{ padding: "12px 16px", verticalAlign: "middle" }}>
                                <span
                                  style={{
                                    color: "var(--accent)",
                                    background: "var(--accent-soft)",
                                    padding: "3px 8px",
                                    borderRadius: 4,
                                    fontSize: "0.76rem",
                                  }}
                                >
                                  {CATEGORY_MAP[p.categoryKey || p.category] ||
                                    p.categoryKey ||
                                    p.category ||
                                    "Khác"}
                                </span>
                              </td>

                              {/* CỘT 3: GIÁ GỐC (VỐN) */}
                              <td
                                style={{
                                  padding: "12px 16px",
                                  verticalAlign: "middle",
                                  color: "var(--status-warn)",
                                  fontWeight: 700,
                                }}
                              >
                                {vnd(unitCost)}
                              </td>

                              {/* CỘT 4: GIÁ BÁN & LÃI/SP */}
                              <td
                                style={{
                                  padding: "12px 16px",
                                  verticalAlign: "middle",
                                }}
                              >
                                <div style={{ color: "var(--green)", fontWeight: 700 }}>
                                  {vnd(unitPrice)}
                                </div>
                                <div
                                  style={{
                                    fontSize: "0.7rem",
                                    color: unitProfit >= 0 ? "var(--status-ok)" : "var(--status-err)",
                                    marginTop: 2,
                                  }}
                                >
                                  Lãi: {unitProfit >= 0 ? "+" : ""}
                                  {vnd(unitProfit)}/SP
                                </div>
                              </td>

                              {/* CỘT 5: TỒN KHO */}
                              <td style={{ padding: "12px 16px", verticalAlign: "middle" }}>
                                <span
                                  style={{
                                    color: (p.stock ?? 0) > 0 ? "var(--green)" : "var(--status-err)",
                                    fontWeight: 700,
                                    background:
                                      (p.stock ?? 0) > 0
                                        ? "var(--status-ok-bg)"
                                        : "var(--status-err-bg)",
                                    padding: "3px 8px",
                                    borderRadius: 4,
                                  }}
                                >
                                  {p.stock ?? 0} cái
                                </span>
                                {isOutOfStock && (
                                  <div
                                    style={{
                                      fontSize: "0.68rem",
                                      color: "var(--status-err)",
                                      marginTop: 4,
                                      fontWeight: 700,
                                    }}
                                  >
                                    Đã ẩn khỏi Shop
                                  </div>
                                )}
                              </td>

                              {/* CỘT 5: THAO TÁC (NÚT XANH) */}
                              <td
                                style={{
                                  padding: "12px 18px",
                                  verticalAlign: "middle",
                                  textAlign: "center",
                                }}
                              >
                                <button
                                  onClick={() => handleOpenEdit(p)}
                                  style={{
                                    background: "var(--green)",
                                    color: "var(--accent-contrast)",
                                    fontWeight: 700,
                                    border: "none",
                                    borderRadius: 6,
                                    padding: "7px 16px",
                                    fontSize: "0.78rem",
                                    cursor: "pointer",
                                    boxShadow: "0 0 10px var(--status-ok-border)",
                                    transition: "all 0.15s",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 6,
                                  }}
                                  onMouseOver={(e) => {
                                    e.currentTarget.style.boxShadow =
                                      "0 0 16px rgba(0, 255, 136, 0.5)";
                                  }}
                                  onMouseOut={(e) => {
                                    e.currentTarget.style.boxShadow =
                                      "0 0 10px var(--status-ok-border)";
                                  }}
                                >
                                  ⚙️ Sửa / Quản lý
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* MODAL SỬA SẢN PHẨM & ẨN KHỎI CỬA HÀNG (POPUP KHUNG) */}
            {editingProduct && (
              <div
                style={{
                  position: "fixed",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  background: "rgba(0, 0, 0, 0.8)",
                  backdropFilter: "blur(6px)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  zIndex: 999,
                  padding: "20px",
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setEditingProduct(null);
                }}
              >
                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--green)",
                    borderRadius: "14px",
                    width: "100%",
                    maxWidth: "580px",
                    padding: "26px",
                    boxShadow: "0 10px 40px rgba(0, 255, 136, 0.2)",
                    maxHeight: "90vh",
                    overflowY: "auto",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "16px",
                    }}
                  >
                    <h3 style={{ fontSize: "1.05rem", color: "var(--green)", margin: 0 }}>
                      ⚙️ Chỉnh sửa thông tin linh kiện
                    </h3>
                    <button
                      onClick={() => setEditingProduct(null)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "var(--text-muted)",
                        fontSize: "1.2rem",
                        cursor: "pointer",
                      }}
                    >
                      ✕
                    </button>
                  </div>

                  {/* Trạng thái hiển thị */}
                  <div
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      marginBottom: "18px",
                      fontSize: "0.78rem",
                      background:
                        editingProduct.isDeleted || Number(editForm.stock) === 0
                          ? "rgba(255, 75, 75, 0.15)"
                          : "var(--status-ok-bg)",
                      border:
                        editingProduct.isDeleted || Number(editForm.stock) === 0
                          ? "1px solid var(--status-err-border)"
                          : "1px solid var(--status-ok-border)",
                      color:
                        editingProduct.isDeleted || Number(editForm.stock) === 0
                          ? "var(--status-err)"
                          : "var(--green)",
                    }}
                  >
                    {Number(editForm.stock) === 0
                      ? "⚠️ Tồn kho = 0: Sản phẩm sẽ tự động bị ẨN khỏi cửa hàng (Khách không thấy, Admin vẫn thấy)"
                      : editingProduct.isDeleted
                      ? "⚠️ Linh kiện này đang bị ẨN khỏi cửa hàng (Khách không thấy, Admin vẫn thấy)"
                      : "✅ Linh kiện đang HIỂN THỊ công khai trên cửa hàng"}
                  </div>

                  <form onSubmit={handleSaveEdit} style={{ display: "grid", gap: "14px" }}>
                    <div>
                      <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                        Tên sản phẩm *
                      </label>
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        required
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "9px 12px",
                          background: "var(--bg)",
                          border: "1px solid rgba(255,255,255,0.15)",
                          borderRadius: 6,
                          color: "var(--text-heading)",
                          fontFamily: "inherit",
                          fontSize: "0.82rem",
                        }}
                      />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                          Danh mục *
                        </label>
                        <select
                          value={editForm.categoryKey}
                          onChange={(e) =>
                            setEditForm({ ...editForm, categoryKey: e.target.value })
                          }
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                          }}
                        >
                          <option value="iot">IoT & Wireless</option>
                          <option value="robotics">Robotics</option>
                          <option value="displays">Displays</option>
                          <option value="tools">Tools</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                          Số lượng tồn kho
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editForm.stock}
                          onKeyDown={(e) => {
                            if (e.key === "-" || e.key === "e") e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
                            setEditForm({ ...editForm, stock: val });
                          }}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border:
                              Number(editForm.stock) === 0
                                ? "1px solid var(--status-err)"
                                : "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: Number(editForm.stock) === 0 ? "var(--status-err)" : "#fff",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                          }}
                        />
                        {Number(editForm.stock) === 0 && (
                          <div style={{ fontSize: "0.7rem", color: "var(--status-err)", marginTop: 4 }}>
                            ⚠️ Tồn kho = 0: Sản phẩm sẽ bị ẩn khỏi cửa hàng
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px" }}>
                      <div>
                        <label style={{ fontSize: "0.75rem", color: "var(--status-warn)", display: "block", marginBottom: 4 }}>
                          Giá gốc / Giá vốn (VNĐ) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editForm.costPrice}
                          onKeyDown={(e) => {
                            if (e.key === "-" || e.key === "e") e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
                            setEditForm({ ...editForm, costPrice: val });
                          }}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(251, 191, 36, 0.35)",
                            borderRadius: 6,
                            color: "var(--status-warn)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                            fontWeight: 700,
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                          Giá bán (VNĐ) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editForm.price}
                          onKeyDown={(e) => {
                            if (e.key === "-" || e.key === "e") e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
                            setEditForm({ ...editForm, price: val });
                          }}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--green)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                            fontWeight: 700,
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                          Giá cũ (nếu có giảm giá)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editForm.oldPrice}
                          onKeyDown={(e) => {
                            if (e.key === "-" || e.key === "e") e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = e.target.value === "" ? "" : Math.max(0, Number(e.target.value));
                            setEditForm({ ...editForm, oldPrice: val });
                          }}
                          placeholder="Bỏ trống nếu không có"
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-muted)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                          }}
                        />
                      </div>
                    </div>

                    {editForm.price !== "" && editForm.costPrice !== "" && (
                      <div
                        style={{
                          padding: "8px 12px",
                          borderRadius: 6,
                          background: "rgba(52, 211, 153, 0.08)",
                          border: "1px solid rgba(52, 211, 153, 0.25)",
                          fontSize: "0.76rem",
                          color:
                            Number(editForm.price) - Number(editForm.costPrice) >= 0
                              ? "var(--status-ok)"
                              : "var(--status-err)",
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: 8,
                        }}
                      >
                        <span>
                          📈 Lợi nhuận gộp mỗi sản phẩm:{" "}
                          <strong>
                            {Number(editForm.price) - Number(editForm.costPrice) >= 0 ? "+" : ""}
                            {vnd(Number(editForm.price) - Number(editForm.costPrice))}
                          </strong>
                        </span>
                        {Number(editForm.price) > 0 && (
                          <span>
                            Biên lợi nhuận:{" "}
                            <strong>
                              {(
                                ((Number(editForm.price) - Number(editForm.costPrice)) /
                                  Number(editForm.price)) *
                                100
                              ).toFixed(1)}
                              %
                            </strong>
                          </span>
                        )}
                      </div>
                    )}

                    {/* HÌNH ẢNH SẢN PHẨM TRONG MODAL (UPLOAD TỪ MÁY) */}
                    <div>
                      <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                        Hình ảnh sản phẩm (Lưu trên Database)
                      </label>
                      <div
                        style={{
                          border: "1px solid var(--border-strong)",
                          borderRadius: 10,
                          padding: "14px 16px",
                          background: "rgba(8, 12, 16, 0.5)",
                          display: "flex",
                          alignItems: "center",
                          gap: "16px",
                          flexWrap: "wrap",
                        }}
                      >
                        <div
                          style={{
                            width: 64,
                            height: 64,
                            borderRadius: 8,
                            background: "var(--bg)",
                            border: "1px solid rgba(0, 229, 255, 0.4)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            overflow: "hidden",
                            flexShrink: 0,
                          }}
                        >
                          <img
                            src={editForm.img || "/assets/products/Microcontrollers.png"}
                            alt=""
                            onError={(e) => {
                              e.target.src = "/assets/products/Microcontrollers.png";
                            }}
                            style={{ width: "100%", height: "100%", objectFit: "contain" }}
                          />
                        </div>

                        <div style={{ flex: 1, minWidth: "200px" }}>
                          <input
                            type="file"
                            id="modal-image-upload"
                            accept="image/png, image/jpeg, image/webp"
                            style={{ display: "none" }}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleImageFileChange(file, (base64, info) => {
                                  setEditForm((prev) => ({ ...prev, img: base64 }));
                                  setEditUploadedFileInfo(info);
                                });
                              }
                            }}
                          />
                          <label
                            htmlFor="modal-image-upload"
                            style={{
                              background: "var(--border)",
                              color: "var(--accent)",
                              border: "1px solid var(--accent)",
                              fontWeight: 700,
                              fontSize: "0.8rem",
                              padding: "7px 14px",
                              borderRadius: 6,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            📁 Chọn ảnh mới từ máy tính
                          </label>

                          <div style={{ marginTop: 6, fontSize: "0.74rem" }}>
                            {editUploadedFileInfo ? (
                              <span style={{ color: "var(--green)" }}>
                                ✓ Đã chọn ảnh mới: {editUploadedFileInfo.name} ({editUploadedFileInfo.sizeKb} KB)
                              </span>
                            ) : (
                              <span style={{ color: "var(--text-muted)" }}>
                                Bấm nút trên để tải ảnh từ máy tính thay thế ảnh hiện tại
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                        Thông số kỹ thuật (Specs)
                      </label>
                      <input
                        type="text"
                        value={editForm.specs}
                        onChange={(e) => setEditForm({ ...editForm, specs: e.target.value })}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "9px 12px",
                          background: "var(--bg)",
                          border: "1px solid rgba(255,255,255,0.15)",
                          borderRadius: 6,
                          color: "var(--text-heading)",
                          fontFamily: "inherit",
                          fontSize: "0.82rem",
                        }}
                      />
                    </div>

                    {/* Các nút bấm thao tác trong Modal */}
                    <div
                      style={{
                        marginTop: "12px",
                        paddingTop: "16px",
                        borderTop: "1px solid var(--border)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "10px",
                      }}
                    >
                      {/* Nút Ẩn / Xóa mềm (Trang quản lý vẫn thấy) */}
                      <button
                        type="button"
                        onClick={handleToggleHideProduct}
                        style={{
                          background: editingProduct.isDeleted
                            ? "rgba(0, 255, 136, 0.15)"
                            : "rgba(255, 75, 75, 0.15)",
                          border: editingProduct.isDeleted
                            ? "1px solid var(--green)"
                            : "1px solid var(--status-err)",
                          color: editingProduct.isDeleted ? "var(--green)" : "var(--status-err)",
                          padding: "8px 14px",
                          borderRadius: 6,
                          fontFamily: "inherit",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {editingProduct.isDeleted
                          ? "👁️‍🗨️ Bỏ ẩn / Hiện lại trên Shop"
                          : "🗑️ Xóa / Ẩn khỏi cửa hàng"}
                      </button>

                      <div style={{ display: "flex", gap: "10px" }}>
                        <button
                          type="button"
                          onClick={() => setEditingProduct(null)}
                          style={{
                            background: "transparent",
                            border: "1px solid rgba(255,255,255,0.2)",
                            color: "var(--text-muted)",
                            padding: "8px 16px",
                            borderRadius: 6,
                            fontFamily: "inherit",
                            fontSize: "0.78rem",
                            cursor: "pointer",
                          }}
                        >
                          Đóng
                        </button>
                        <button
                          type="submit"
                          disabled={editBusy}
                          style={{
                            background: "var(--green)",
                            border: "none",
                            color: "var(--accent-contrast)",
                            fontWeight: 800,
                            padding: "8px 20px",
                            borderRadius: 6,
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                            cursor: "pointer",
                            boxShadow: "0 0 12px rgba(0, 255, 136, 0.4)",
                          }}
                        >
                          {editBusy ? "Đang lưu..." : "💾 Lưu thay đổi"}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* TAB: KIỂM DUYỆT & QUẢN LÝ BÀI VIẾT BLOG */}
            {activeTab === "articles" &&
              (() => {
                const pendingCount = articleList.filter(
                  (a) => (a.approvalStatus || "approved") === "pending" && !a.isDeleted
                ).length;
                const approvedCount = articleList.filter(
                  (a) => (a.approvalStatus || "approved") === "approved" && !a.isDeleted
                ).length;
                const rejectedCount = articleList.filter(
                  (a) => (a.approvalStatus || "approved") === "rejected" && !a.isDeleted
                ).length;

                const filteredArticles = articleList.filter((a) => {
                  const st = a.approvalStatus || "approved";
                  if (articleStatusFilter === "pending") return st === "pending" && !a.isDeleted;
                  if (articleStatusFilter === "approved") return st === "approved" && !a.isDeleted;
                  if (articleStatusFilter === "rejected") return st === "rejected" && !a.isDeleted;
                  return true;
                });

                return (
                  <div style={{ display: "grid", gap: "20px" }}>
                    {/* BẢNG THỐNG KÊ & BỘ LỌC TRẠNG THÁI XÉT DUYỆT BÀI VIẾT */}
                    <div
                      style={{
                        background: "var(--card-solid)",
                        border: "1px solid var(--border-strong)",
                        borderRadius: "12px",
                        padding: "20px 24px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "12px",
                          marginBottom: "16px",
                        }}
                      >
                        <div>
                          <h3
                            style={{
                              fontSize: "1.02rem",
                              color: "var(--accent)",
                              margin: "0 0 4px",
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                            }}
                          >
                            🛡️ Kiểm duyệt bài viết mới lên Blog
                          </h3>
                          <div style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                            Mọi bài viết mới từ cộng đồng đều ở trạng thái <strong style={{ color: "var(--status-warn)" }}>Chờ duyệt</strong> và chỉ hiển thị trên Blog sau khi Admin bấm <strong style={{ color: "var(--green)" }}>Duyệt đăng</strong>.
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={loadAllData}
                          style={{
                            background: "var(--accent-soft)",
                            border: "1px solid var(--accent-border)",
                            color: "var(--accent)",
                            padding: "7px 14px",
                            borderRadius: 6,
                            fontFamily: "inherit",
                            fontSize: "0.76rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          🔄 Làm mới danh sách
                        </button>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                          gap: "12px",
                        }}
                      >
                        {[
                          {
                            key: "pending",
                            label: "⏳ Chờ xét duyệt",
                            count: pendingCount,
                            color: "var(--status-warn)",
                            bg: "var(--status-warn-bg)",
                            border: "rgba(245, 158, 11, 0.45)",
                          },
                          {
                            key: "approved",
                            label: "✅ Đã duyệt (Hiện trên Blog)",
                            count: approvedCount,
                            color: "var(--green)",
                            bg: "var(--status-ok-bg)",
                            border: "rgba(0, 255, 136, 0.38)",
                          },
                          {
                            key: "rejected",
                            label: "❌ Đã từ chối",
                            count: rejectedCount,
                            color: "var(--status-err)",
                            bg: "var(--status-err-bg)",
                            border: "rgba(255, 75, 75, 0.38)",
                          },
                          {
                            key: "all",
                            label: "📚 Tất cả bài viết",
                            count: articleList.length,
                            color: "var(--accent)",
                            bg: "var(--accent-soft)",
                            border: "rgba(0, 229, 255, 0.38)",
                          },
                        ].map((tabItem) => {
                          const active = articleStatusFilter === tabItem.key;
                          return (
                            <button
                              key={tabItem.key}
                              type="button"
                              onClick={() => setArticleStatusFilter(tabItem.key)}
                              style={{
                                background: active ? tabItem.bg : "var(--bg)",
                                border: `1px solid ${active ? tabItem.border : "var(--border)"}`,
                                borderRadius: "10px",
                                padding: "14px 16px",
                                textAlign: "left",
                                fontFamily: "inherit",
                                cursor: "pointer",
                                transition: "all 0.15s",
                              }}
                            >
                              <div style={{ fontSize: "0.74rem", color: active ? tabItem.color : "var(--text-muted)", fontWeight: 700 }}>
                                {tabItem.label}
                              </div>
                              <div style={{ fontSize: "1.5rem", fontWeight: 800, color: tabItem.color, marginTop: "4px" }}>
                                {tabItem.count}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Danh Sách Bài Viết Blog & Thao Tác Duyệt */}
                    <div
                      style={{
                        background: "var(--card-solid)",
                        border: "1px solid var(--border)",
                        borderRadius: "12px",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          padding: "16px 20px",
                          borderBottom: "1px solid var(--border)",
                          background: "rgba(0, 0, 0, 0.2)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "10px",
                        }}
                      >
                        <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--accent)" }}>
                          📰 Danh sách bài viết ({filteredArticles.length} bài)
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                          * Bấm &quot;👁️ Đọc duyệt&quot; để xem toàn bộ nội dung bài viết trước khi quyết định Duyệt hoặc Từ chối
                        </div>
                      </div>

                      <div style={{ overflowX: "auto" }}>
                        <table
                          style={{
                            width: "100%",
                            borderCollapse: "collapse",
                            fontSize: "0.8rem",
                            tableLayout: "fixed",
                          }}
                        >
                          <thead>
                            <tr
                              style={{
                                background: "rgba(0,0,0,0.4)",
                                color: "var(--text-muted)",
                                borderBottom: "1px solid var(--border)",
                              }}
                            >
                              <th style={{ width: "30%", padding: "14px 18px", textAlign: "left" }}>
                                BÀI VIẾT &amp; ẢNH BÌA
                              </th>
                              <th style={{ width: "13%", padding: "14px 14px", textAlign: "left" }}>
                                CHUYÊN MỤC
                              </th>
                              <th style={{ width: "17%", padding: "14px 14px", textAlign: "left" }}>
                                TÁC GIẢ &amp; NGÀY GỬI
                              </th>
                              <th style={{ width: "15%", padding: "14px 14px", textAlign: "left" }}>
                                TRẠNG THÁI DUYỆT
                              </th>
                              <th style={{ width: "25%", padding: "14px 18px", textAlign: "center" }}>
                                DUYỆT BÀI &amp; QUẢN LÝ
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredArticles.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={5}
                                  style={{
                                    padding: "40px",
                                    textAlign: "center",
                                    color: "var(--text-muted)",
                                  }}
                                >
                                  Không có bài viết nào trong mục lọc này.
                                </td>
                              </tr>
                            ) : (
                              filteredArticles.map((art) => {
                                const id = art._id || art.id;
                                const isHidden = Boolean(art.isDeleted);
                                const status = art.approvalStatus || "approved";
                                const isBusy = reviewBusyId === id;

                                return (
                                  <tr
                                    key={id}
                                    style={{
                                      borderBottom: "1px solid rgba(255,255,255,0.04)",
                                      background:
                                        status === "pending" && !isHidden
                                          ? "rgba(245, 158, 11, 0.05)"
                                          : isHidden
                                          ? "rgba(255, 75, 75, 0.03)"
                                          : "transparent",
                                      opacity: isHidden ? 0.72 : 1,
                                    }}
                                  >
                                    {/* CỘT 1: BÀI VIẾT & ẢNH BÌA */}
                                    <td style={{ padding: "12px 18px", verticalAlign: "middle" }}>
                                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                        <img
                                          src={art.img || "/assets/posts/esp32 getting started.png"}
                                          alt=""
                                          onError={(e) => {
                                            e.target.src = "/assets/posts/esp32 getting started.png";
                                          }}
                                          style={{
                                            width: 54,
                                            height: 38,
                                            objectFit: "cover",
                                            borderRadius: 6,
                                            background: "var(--bg)",
                                            border: "1px solid var(--border)",
                                            flexShrink: 0,
                                          }}
                                        />
                                        <div style={{ overflow: "hidden" }}>
                                          <div
                                            style={{
                                              fontWeight: 600,
                                              color: isHidden ? "var(--text-muted)" : "#fff",
                                              whiteSpace: "nowrap",
                                              overflow: "hidden",
                                              textOverflow: "ellipsis",
                                            }}
                                          >
                                            {art.featured && <span style={{ color: "var(--status-warn)", marginRight: 4 }}>⭐</span>}
                                            {art.title}
                                          </div>
                                          <div
                                            style={{
                                              fontSize: "0.72rem",
                                              color: "var(--text-muted)",
                                              whiteSpace: "nowrap",
                                              overflow: "hidden",
                                              textOverflow: "ellipsis",
                                              marginTop: 2,
                                            }}
                                          >
                                            {art.excerpt || art.slug}
                                          </div>
                                        </div>
                                      </div>
                                    </td>

                                    {/* CỘT 2: CHUYÊN MỤC */}
                                    <td style={{ padding: "12px 14px", verticalAlign: "middle" }}>
                                      <span
                                        style={{
                                          background: "var(--accent-soft)",
                                          border: "1px solid var(--accent-border)",
                                          color: "var(--accent)",
                                          padding: "3px 8px",
                                          borderRadius: 4,
                                          fontSize: "0.73rem",
                                        }}
                                      >
                                        {art.category || "Tutorials"}
                                      </span>
                                    </td>

                                    {/* CỘT 3: TÁC GIẢ & NGÀY GỬI */}
                                    <td style={{ padding: "12px 14px", verticalAlign: "middle" }}>
                                      <div style={{ color: "var(--text)", fontWeight: 600 }}>
                                        {art.authorName || "VoltCore Member"}
                                      </div>
                                      <div style={{ fontSize: "0.71rem", color: "var(--text-muted)", marginTop: 2 }}>
                                        {art.published || "Vừa xong"} • {(art.reads ?? 0).toLocaleString()} lượt đọc
                                      </div>
                                    </td>

                                    {/* CỘT 4: TRẠNG THÁI DUYỆT */}
                                    <td style={{ padding: "12px 14px", verticalAlign: "middle" }}>
                                      {isHidden ? (
                                        <span
                                          style={{
                                            display: "inline-block",
                                            fontSize: "0.72rem",
                                            background: "rgba(255, 75, 75, 0.18)",
                                            color: "var(--status-err)",
                                            padding: "3px 8px",
                                            borderRadius: 5,
                                            border: "1px solid rgba(255, 75, 75, 0.4)",
                                            fontWeight: 700,
                                          }}
                                        >
                                          🔴 Đã ẩn
                                        </span>
                                      ) : status === "pending" ? (
                                        <span
                                          style={{
                                            display: "inline-block",
                                            fontSize: "0.72rem",
                                            background: "rgba(245, 158, 11, 0.16)",
                                            color: "var(--status-warn)",
                                            padding: "3px 9px",
                                            borderRadius: 5,
                                            border: "1px solid rgba(245, 158, 11, 0.45)",
                                            fontWeight: 700,
                                          }}
                                        >
                                          ⏳ Chờ duyệt
                                        </span>
                                      ) : status === "rejected" ? (
                                        <div>
                                          <span
                                            style={{
                                              display: "inline-block",
                                              fontSize: "0.72rem",
                                              background: "rgba(255, 75, 75, 0.15)",
                                              color: "var(--status-err)",
                                              padding: "3px 9px",
                                              borderRadius: 5,
                                              border: "1px solid rgba(255, 75, 75, 0.4)",
                                              fontWeight: 700,
                                            }}
                                          >
                                            ❌ Đã từ chối
                                          </span>
                                          {art.rejectionReason && (
                                            <div
                                              style={{
                                                fontSize: "0.68rem",
                                                color: "var(--status-err)",
                                                marginTop: 3,
                                                whiteSpace: "nowrap",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                              }}
                                              title={art.rejectionReason}
                                            >
                                              Lý do: {art.rejectionReason}
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <span
                                          style={{
                                            display: "inline-block",
                                            fontSize: "0.72rem",
                                            background: "var(--status-ok-bg)",
                                            color: "var(--green)",
                                            padding: "3px 9px",
                                            borderRadius: 5,
                                            border: "1px solid rgba(0, 255, 136, 0.38)",
                                            fontWeight: 700,
                                          }}
                                        >
                                          ✅ Đã duyệt
                                        </span>
                                      )}
                                    </td>

                                    {/* CỘT 5: THAO TÁC DUYỆT & QUẢN LÝ */}
                                    <td style={{ padding: "12px 18px", textAlign: "center", verticalAlign: "middle" }}>
                                      <div style={{ display: "inline-flex", gap: "6px", alignItems: "center", flexWrap: "wrap", justifyContent: "center" }}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReviewingArticle(art);
                                            setRejectReasonInput(art.rejectionReason || "");
                                          }}
                                          style={{
                                            background: "var(--accent-soft)",
                                            border: "1px solid var(--accent-border)",
                                            color: "var(--accent)",
                                            padding: "5px 10px",
                                            borderRadius: 6,
                                            fontFamily: "inherit",
                                            fontSize: "0.73rem",
                                            fontWeight: 700,
                                            cursor: "pointer",
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          👁️ Đọc duyệt
                                        </button>

                                        {status !== "approved" && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleReviewArticle(art, "approved")}
                                            style={{
                                              background: "var(--green)",
                                              border: "none",
                                              color: "var(--accent-contrast)",
                                              padding: "5px 10px",
                                              borderRadius: 6,
                                              fontFamily: "inherit",
                                              fontSize: "0.73rem",
                                              fontWeight: 800,
                                              cursor: isBusy ? "not-allowed" : "pointer",
                                              whiteSpace: "nowrap",
                                            }}
                                          >
                                            ✅ Duyệt
                                          </button>
                                        )}

                                        {status !== "rejected" && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleReviewArticle(art, "rejected")}
                                            style={{
                                              background: "rgba(255, 75, 75, 0.14)",
                                              border: "1px solid rgba(255, 75, 75, 0.4)",
                                              color: "var(--status-err)",
                                              padding: "5px 10px",
                                              borderRadius: 6,
                                              fontFamily: "inherit",
                                              fontSize: "0.73rem",
                                              fontWeight: 700,
                                              cursor: isBusy ? "not-allowed" : "pointer",
                                              whiteSpace: "nowrap",
                                            }}
                                          >
                                            ❌ Từ chối
                                          </button>
                                        )}

                                        <button
                                          type="button"
                                          onClick={() => handleOpenEditArticle(art)}
                                          style={{
                                            background: "var(--border2)",
                                            border: "1px solid rgba(255, 255, 255, 0.16)",
                                            color: "var(--text-sub)",
                                            padding: "5px 9px",
                                            borderRadius: 6,
                                            fontFamily: "inherit",
                                            fontSize: "0.73rem",
                                            fontWeight: 600,
                                            cursor: "pointer",
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          ⚙️ Sửa
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })()}

            {/* MODAL ĐỌC & XÉT DUYỆT CHI TIẾT BÀI VIẾT MỚI */}
            {reviewingArticle && (
              <div
                style={{
                  position: "fixed",
                  inset: 0,
                  background: "rgba(0, 0, 0, 0.82)",
                  backdropFilter: "blur(8px)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  zIndex: 1000,
                  padding: "20px",
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setReviewingArticle(null);
                }}
              >
                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--accent-border)",
                    borderRadius: "14px",
                    width: "95vw",
                    maxWidth: "960px",
                    maxHeight: "90vh",
                    overflowY: "auto",
                    padding: "26px 30px",
                    boxShadow: "0 20px 60px rgba(0, 0, 0, 0.8)",
                    boxSizing: "border-box",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "12px",
                      marginBottom: "16px",
                      paddingBottom: "14px",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "0.74rem", color: "var(--accent)", fontWeight: 700, marginBottom: "6px" }}>
                        🛡️ XEM TRƯỚC &amp; KIỂM DUYỆT BÀI VIẾT
                      </div>
                      <h3 style={{ fontSize: "1.25rem", color: "var(--text-heading)", margin: 0, lineHeight: 1.35 }}>
                        {reviewingArticle.title}
                      </h3>
                      <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "6px" }}>
                        Tác giả: <strong style={{ color: "var(--text)" }}>{reviewingArticle.authorName}</strong> • Chuyên mục:{" "}
                        <strong style={{ color: "var(--accent)" }}>{reviewingArticle.category}</strong> •{" "}
                        {reviewingArticle.minutes || 5} phút đọc
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReviewingArticle(null)}
                      style={{
                        background: "transparent",
                        border: "1px solid rgba(255,255,255,0.16)",
                        color: "var(--text-sub)",
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        cursor: "pointer",
                        fontSize: "1rem",
                      }}
                    >
                      ✕
                    </button>
                  </div>

                  {reviewingArticle.img && (
                    <img
                      src={reviewingArticle.img}
                      alt=""
                      style={{
                        width: "100%",
                        maxHeight: "260px",
                        objectFit: "cover",
                        borderRadius: "10px",
                        marginBottom: "16px",
                        border: "1px solid var(--border)",
                      }}
                    />
                  )}

                  {reviewingArticle.excerpt && (
                    <div
                      style={{
                        padding: "12px 16px",
                        background: "var(--accent-soft)",
                        border: "1px solid rgba(0, 229, 255, 0.28)",
                        borderRadius: "8px",
                        color: "var(--text-sub)",
                        fontSize: "0.84rem",
                        marginBottom: "18px",
                        lineHeight: 1.6,
                      }}
                    >
                      <strong>Tóm tắt:</strong> {reviewingArticle.excerpt}
                    </div>
                  )}

                  {/* Nội dung bài viết đầy đủ */}
                  <div
                    className="admin-review-article-body"
                    style={{
                      background: "var(--bg)",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      padding: "22px 26px",
                      color: "var(--text-sub)",
                      fontSize: "0.88rem",
                      lineHeight: 1.75,
                      marginBottom: "18px",
                    }}
                    dangerouslySetInnerHTML={{
                      __html: sanitizeRichHtml(
                        reviewingArticle.contentHtml ||
                          reviewingArticle.content ||
                          "<p>(Không có nội dung)</p>"
                      ),
                    }}
                  />

                  <style>{`
                    .admin-review-article-body h2 {
                      color: var(--text);
                      font-size: 1.25rem;
                      margin: 18px 0 10px;
                      padding-left: 12px;
                      border-left: 3px solid var(--accent);
                    }
                    .admin-review-article-body h3 {
                      color: var(--text);
                      font-size: 1.05rem;
                      margin: 14px 0 8px;
                    }
                    .admin-review-article-body p,
                    .admin-review-article-body li {
                      color: var(--text-sub);
                      line-height: 1.75;
                    }
                    .admin-review-article-body pre {
                      background: var(--code-bg);
                      padding: 14px 16px;
                      border-radius: 8px;
                      border: 1px solid var(--border);
                      overflow-x: auto;
                    }
                    .admin-review-article-body img {
                      max-width: 100%;
                      border-radius: 8px;
                    }
                  `}</style>

                  {/* Ô ghi chú lý do từ chối + Các nút quyết định Duyệt / Từ chối */}
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                      paddingTop: "14px",
                      borderTop: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <label style={{ fontSize: "0.74rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                        Ghi chú / Lý do từ chối (tùy chọn — sẽ hiển thị cho tác giả nếu bài bị từ chối):
                      </label>
                      <input
                        type="text"
                        value={rejectReasonInput}
                        onChange={(e) => setRejectReasonInput(e.target.value)}
                        placeholder="vd: Vui lòng bổ sung sơ đồ nối dây hoặc kiểm tra lại đoạn code mẫu..."
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "9px 12px",
                          background: "var(--bg)",
                          border: "1px solid rgba(255,255,255,0.15)",
                          borderRadius: 6,
                          color: "var(--text-heading)",
                          fontFamily: "inherit",
                          fontSize: "0.8rem",
                        }}
                      />
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                      <button
                        type="button"
                        onClick={() => setReviewingArticle(null)}
                        style={{
                          background: "transparent",
                          border: "1px solid rgba(255,255,255,0.2)",
                          color: "var(--text-muted)",
                          padding: "9px 18px",
                          borderRadius: 6,
                          fontFamily: "inherit",
                          fontSize: "0.8rem",
                          cursor: "pointer",
                        }}
                      >
                        Đóng
                      </button>

                      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          disabled={reviewBusyId === (reviewingArticle._id || reviewingArticle.id)}
                          onClick={() =>
                            handleReviewArticle(reviewingArticle, "rejected", rejectReasonInput)
                          }
                          style={{
                            background: "rgba(255, 75, 75, 0.16)",
                            border: "1px solid var(--status-err)",
                            color: "var(--status-err)",
                            fontWeight: 700,
                            padding: "9px 18px",
                            borderRadius: 6,
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                            cursor: "pointer",
                          }}
                        >
                          ❌ Từ chối bài viết
                        </button>

                        <button
                          type="button"
                          disabled={reviewBusyId === (reviewingArticle._id || reviewingArticle.id)}
                          onClick={() => handleReviewArticle(reviewingArticle, "approved")}
                          style={{
                            background: "var(--green)",
                            border: "none",
                            color: "var(--accent-contrast)",
                            fontWeight: 800,
                            padding: "9px 22px",
                            borderRadius: 6,
                            fontFamily: "inherit",
                            fontSize: "0.84rem",
                            cursor: "pointer",
                            boxShadow: "0 0 14px rgba(0, 255, 136, 0.35)",
                          }}
                        >
                          ✅ Duyệt &amp; Cho hiển thị lên Blog
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MODAL SỬA BÀI VIẾT BLOG & ẨN KHỎI BLOG */}
            {editingArticle && (
              <div
                style={{
                  position: "fixed",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  background: "rgba(0, 0, 0, 0.8)",
                  backdropFilter: "blur(6px)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  zIndex: 999,
                  padding: "20px",
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setEditingArticle(null);
                }}
              >
                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--green)",
                    borderRadius: "14px",
                    width: "95vw",
                    maxWidth: "1350px",
                    padding: "26px 30px",
                    boxShadow: "0 10px 40px rgba(0, 255, 136, 0.2)",
                    maxHeight: "92vh",
                    overflowY: "auto",
                    overflowX: "hidden",
                    boxSizing: "border-box",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "16px",
                    }}
                  >
                    <h3 style={{ fontSize: "1.1rem", color: "var(--green)", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                      ⚙️ Chỉnh sửa thông tin bài viết Blog
                    </h3>
                    <button
                      onClick={() => setEditingArticle(null)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "var(--text-muted)",
                        fontSize: "1.3rem",
                        cursor: "pointer",
                      }}
                    >
                      ✕
                    </button>
                  </div>

                  {/* Trạng thái hiển thị */}
                  <div
                    style={{
                      padding: "8px 14px",
                      borderRadius: 6,
                      marginBottom: "18px",
                      fontSize: "0.8rem",
                      background: editingArticle.isDeleted ? "rgba(255, 75, 75, 0.15)" : "var(--status-ok-bg)",
                      border: editingArticle.isDeleted
                        ? "1px solid var(--status-err-border)"
                        : "1px solid var(--status-ok-border)",
                      color: editingArticle.isDeleted ? "var(--status-err)" : "var(--green)",
                      fontWeight: 600,
                    }}
                  >
                    {editingArticle.isDeleted
                      ? "🔴 Trạng thái: Đang bị ẨN khỏi trang Blog công khai (Chỉ Admin thấy)"
                      : "🟢 Trạng thái: Đang HIỂN THỊ công khai trên trang Blog"}
                  </div>

                  <form onSubmit={handleSaveEditArticle} style={{ display: "grid", gap: "16px" }}>
                    {/* 4 CỘT CÁCH ĐỀU NHAU: Tiêu đề, Chuyên mục, Tác giả, Thời gian đọc */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                        gap: "16px",
                        width: "100%",
                      }}
                    >
                      <div style={{ width: "100%", minWidth: 0 }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Tiêu đề bài viết *
                        </label>
                        <input
                          type="text"
                          value={editArticleForm.title}
                          onChange={(e) => setEditArticleForm({ ...editArticleForm, title: e.target.value })}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                          }}
                        />
                      </div>

                      <div style={{ width: "100%", minWidth: 0 }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Chuyên mục *
                        </label>
                        <select
                          value={editArticleForm.category}
                          onChange={(e) => setEditArticleForm({ ...editArticleForm, category: e.target.value })}
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                          }}
                        >
                          {BLOG_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div style={{ width: "100%", minWidth: 0 }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Tác giả *
                        </label>
                        <input
                          type="text"
                          value={editArticleForm.authorName}
                          onChange={(e) => setEditArticleForm({ ...editArticleForm, authorName: e.target.value })}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--accent)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                          }}
                        />
                      </div>

                      <div style={{ width: "100%", minWidth: 0 }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Thời gian đọc (phút) *
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={editArticleForm.minutes}
                          onChange={(e) => setEditArticleForm({ ...editArticleForm, minutes: e.target.value })}
                          required
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                          }}
                        />
                      </div>
                    </div>

                    {/* HÀNG 2: ẢNH BÌA & TÓM TẮT NGẮN CẠNH NHAU */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1fr",
                        gap: "16px",
                        width: "100%",
                      }}
                    >
                      {/* Thay đổi ảnh bìa */}
                      <div style={{ minWidth: 0 }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Ảnh bìa bài viết (Tải ảnh từ máy tính hoặc dán URL)
                        </label>
                        <div
                          style={{
                            display: "flex",
                            gap: "12px",
                            alignItems: "center",
                            background: "var(--bg)",
                            border: "1px solid var(--border)",
                            padding: "10px",
                            borderRadius: 6,
                            minWidth: 0,
                          }}
                        >
                          <div
                            style={{
                              width: 75,
                              height: 52,
                              borderRadius: 4,
                              background: "var(--surface2)",
                              border: "1px dashed rgba(0, 229, 255, 0.4)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              overflow: "hidden",
                              flexShrink: 0,
                            }}
                          >
                            {editArticleForm.img ? (
                              <img
                                src={editArticleForm.img}
                                alt="Edit preview"
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : (
                              <span style={{ fontSize: "1.2rem", color: "var(--text-muted)" }}>📰</span>
                            )}
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <input
                              type="file"
                              id="edit-article-image-upload"
                              accept="image/png, image/jpeg, image/webp"
                              style={{ display: "none" }}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  handleImageFileChange(file, (base64, info) => {
                                    setEditArticleForm((prev) => ({ ...prev, img: base64 }));
                                    setEditArticleUploadedFileInfo(info);
                                  });
                                }
                              }}
                            />
                            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                              <label
                                htmlFor="edit-article-image-upload"
                                style={{
                                  background: "var(--accent)",
                                  color: "var(--accent-contrast)",
                                  fontWeight: 700,
                                  fontSize: "0.76rem",
                                  padding: "6px 12px",
                                  borderRadius: 4,
                                  cursor: "pointer",
                                  display: "inline-block",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                📁 Tải ảnh mới từ máy tính
                              </label>

                              {editArticleForm.img && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditArticleForm((prev) => ({ ...prev, img: "" }));
                                    setEditArticleUploadedFileInfo(null);
                                  }}
                                  style={{
                                    background: "transparent",
                                    border: "1px solid var(--status-err-border)",
                                    color: "var(--status-err)",
                                    padding: "5px 10px",
                                    borderRadius: 4,
                                    fontSize: "0.72rem",
                                    cursor: "pointer",
                                  }}
                                >
                                  Gỡ ảnh
                                </button>
                              )}
                            </div>

                            {editArticleUploadedFileInfo && (
                              <div style={{ marginTop: 4, fontSize: "0.7rem", color: "var(--green)" }}>
                                ✓ Đã nén &amp; chọn: {editArticleUploadedFileInfo.name} (~{editArticleUploadedFileInfo.sizeKb} KB)
                              </div>
                            )}

                            <input
                              type="text"
                              placeholder="Hoặc dán URL ảnh (/assets/...)"
                              value={editArticleForm.img || ""}
                              onChange={(e) => {
                                setEditArticleForm({ ...editArticleForm, img: e.target.value });
                                setEditArticleUploadedFileInfo(null);
                              }}
                              style={{
                                width: "100%",
                                boxSizing: "border-box",
                                padding: "6px 10px",
                                background: "var(--input-bg)",
                                border: "1px solid var(--border)",
                                borderRadius: 4,
                                color: "var(--text-heading)",
                                fontFamily: "inherit",
                                fontSize: "0.74rem",
                                marginTop: "6px",
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Tóm tắt ngắn */}
                      <div style={{ minWidth: 0 }}>
                        <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                          Tóm tắt ngắn (Excerpt)
                        </label>
                        <textarea
                          rows={3}
                          value={editArticleForm.excerpt}
                          onChange={(e) => setEditArticleForm({ ...editArticleForm, excerpt: e.target.value })}
                          placeholder="Tóm tắt ngắn nội dung chính của bài viết..."
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "9px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                            resize: "vertical",
                            height: "92px",
                          }}
                        />
                      </div>
                    </div>

                    {/* Nội dung chi tiết (Trình dựng khối) */}
                    <div>
                      <label style={{ fontSize: "0.78rem", color: "var(--accent)", display: "flex", alignItems: "center", gap: "6px", marginBottom: 8, fontWeight: 700 }}>
                        <span>⚡</span> Nội dung chi tiết bài viết (Nhập nội dung bên trái, chọn tính năng nút bên phải):
                      </label>
                      <ArticleContentBuilder
                        key={editingArticle._id || editingArticle.id || "edit-builder"}
                        value={editArticleForm.contentHtml}
                        onChange={(newHtml) => setEditArticleForm((prev) => ({ ...prev, contentHtml: newHtml }))}
                      />
                    </div>

                    {/* Tags & Featured */}
                    <div style={{ display: "flex", gap: "14px", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
                      <div style={{ flex: 1, minWidth: "200px" }}>
                        <label style={{ fontSize: "0.74rem", color: "var(--text-muted)", display: "block", marginBottom: 4 }}>
                          Tags (phân cách bằng dấu phẩy)
                        </label>
                        <input
                          type="text"
                          value={editArticleForm.tags}
                          onChange={(e) => setEditArticleForm({ ...editArticleForm, tags: e.target.value })}
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: "8px 12px",
                            background: "var(--bg)",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: 6,
                            color: "var(--text-heading)",
                            fontFamily: "inherit",
                            fontSize: "0.8rem",
                          }}
                        />
                      </div>

                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          fontSize: "0.8rem",
                          color: "var(--accent)",
                          cursor: "pointer",
                          marginTop: "16px",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={editArticleForm.featured}
                          onChange={(e) => setEditArticleForm({ ...editArticleForm, featured: e.target.checked })}
                          style={{ width: 16, height: 16, accentColor: "var(--accent)", cursor: "pointer" }}
                        />
                        ⭐ Bài viết Nổi bật (Featured)
                      </label>
                    </div>

                    {/* Modal Buttons: Toggle Hide vs Save */}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginTop: "16px",
                        paddingTop: "14px",
                        borderTop: "1px solid var(--border)",
                        flexWrap: "wrap",
                        gap: "10px",
                      }}
                    >
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={handleToggleHideArticle}
                          style={{
                            background: editingArticle.isDeleted ? "rgba(0, 255, 136, 0.15)" : "rgba(255, 75, 75, 0.15)",
                            border: editingArticle.isDeleted ? "1px solid var(--green)" : "1px solid var(--status-err)",
                            color: editingArticle.isDeleted ? "var(--green)" : "var(--status-err)",
                            padding: "8px 14px",
                            borderRadius: 6,
                            fontFamily: "inherit",
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {editingArticle.isDeleted ? "👁️‍🗨️ Bỏ ẩn / Hiện lại trên Blog" : "🗑️ Xóa / Ẩn bài viết khỏi Blog"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteArticle(editingArticle._id || editingArticle.id, editingArticle.title)}
                          style={{
                            background: "transparent",
                            border: "1px solid var(--status-err-border)",
                            color: "var(--status-err)",
                            padding: "8px 12px",
                            borderRadius: 6,
                            fontFamily: "inherit",
                            fontSize: "0.76rem",
                            cursor: "pointer",
                          }}
                        >
                          Xóa vĩnh viễn
                        </button>
                      </div>

                      <div style={{ display: "flex", gap: "10px" }}>
                        <button
                          type="button"
                          onClick={() => setEditingArticle(null)}
                          style={{
                            background: "transparent",
                            border: "1px solid rgba(255,255,255,0.2)",
                            color: "var(--text-muted)",
                            padding: "8px 16px",
                            borderRadius: 6,
                            fontFamily: "inherit",
                            fontSize: "0.78rem",
                            cursor: "pointer",
                          }}
                        >
                          Đóng
                        </button>
                        <button
                          type="submit"
                          disabled={editArticleBusy}
                          style={{
                            background: "var(--green)",
                            border: "none",
                            color: "var(--accent-contrast)",
                            fontWeight: 800,
                            padding: "8px 20px",
                            borderRadius: 6,
                            fontFamily: "inherit",
                            fontSize: "0.82rem",
                            cursor: "pointer",
                            boxShadow: "0 0 12px rgba(0, 255, 136, 0.4)",
                          }}
                        >
                          {editArticleBusy ? "Đang lưu..." : "💾 Lưu thay đổi"}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* TAB: TỔNG QUAN HỆ THỐNG */}
            {activeTab === "overview" && stats && (
              <div style={{ display: "grid", gap: "24px" }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "16px",
                  }}
                >
                  <div
                    onClick={() => setActiveTab("revenue")}
                    style={{
                      background: "linear-gradient(135deg, var(--status-ok-bg), rgba(0, 229, 255, 0.05))",
                      border: "1px solid var(--status-ok-border)",
                      borderRadius: "12px",
                      padding: "20px",
                      cursor: "pointer",
                      transition: "transform 0.15s",
                    }}
                  >
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "8px" }}>
                      TỔNG DOANH THU BÁN HÀNG (PAID)
                    </div>
                    <div style={{ fontSize: "1.8rem", fontWeight: 800, color: "var(--green)" }}>
                      {vnd(revenueData?.summary?.totalRevenue || 0)}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--accent)", marginTop: "6px" }}>
                      💰 {revenueData?.summary?.paidOrdersCount || 0} đơn đã thanh toán (Bấm xem chi tiết →)
                    </div>
                  </div>

                  <div
                    onClick={() => setActiveTab("revenue")}
                    style={{
                      background: "linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(56, 189, 248, 0.06))",
                      border: "1px solid var(--status-ok-border)",
                      borderRadius: "12px",
                      padding: "20px",
                      cursor: "pointer",
                      transition: "transform 0.15s",
                    }}
                  >
                    <div style={{ fontSize: "0.75rem", color: "var(--status-ok)", marginBottom: "8px", fontWeight: 700 }}>
                      TỔNG LỢI NHUẬN RÒNG (PAID)
                    </div>
                    <div style={{ fontSize: "1.8rem", fontWeight: 800, color: "var(--status-ok)" }}>
                      + {vnd(revenueData?.summary?.totalProfit || 0)}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "6px" }}>
                      📈 Biên lãi: <strong style={{ color: "var(--status-ok)" }}>{revenueData?.summary?.profitMargin || 0}%</strong> · Vốn: {vnd(revenueData?.summary?.totalCost || 0)}
                    </div>
                  </div>

                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--border)",
                      borderRadius: "12px",
                      padding: "20px",
                    }}
                  >
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "8px" }}>
                      TỔNG SỐ NGƯỜI DÙNG
                    </div>
                    <div style={{ fontSize: "1.8rem", fontWeight: 800, color: "var(--accent)" }}>
                      {stats.counts.users}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--green)", marginTop: "6px" }}>
                      ⚡ {stats.counts.googleUsers} tài khoản Google OAuth
                    </div>
                  </div>

                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--border)",
                      borderRadius: "12px",
                      padding: "20px",
                    }}
                  >
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "8px" }}>
                      LINH KIỆN TRONG KHO
                    </div>
                    <div style={{ fontSize: "1.8rem", fontWeight: 800, color: "var(--status-warn)" }}>
                      {stats.counts.products}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "6px" }}>
                      Thuộc {stats.counts.categories} danh mục sản phẩm
                    </div>
                  </div>

                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--border)",
                      borderRadius: "12px",
                      padding: "20px",
                    }}
                  >
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "8px" }}>
                      KẾT NỐI MONGODB ATLAS
                    </div>
                    <div
                      style={{
                        fontSize: "1.4rem",
                        fontWeight: 800,
                        color: stats.database.status === "Connected" ? "var(--green)" : "var(--status-err)",
                      }}
                    >
                      {stats.database.status === "Connected" ? "● Connected" : "○ Disconnected"}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "6px" }}>
                      DB: {stats.database.name}
                    </div>
                  </div>

                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--border)",
                      borderRadius: "12px",
                      padding: "20px",
                    }}
                  >
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "8px" }}>
                      UPTIME MÁY CHỦ
                    </div>
                    <div style={{ fontSize: "1.8rem", fontWeight: 800, color: "var(--text)" }}>
                      {stats.system.uptimeSeconds}s
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "6px" }}>
                      Node {stats.system.nodeVersion} · RAM {stats.system.memoryRssMb}MB
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    padding: "22px",
                  }}
                >
                  <h3 style={{ fontSize: "0.95rem", color: "var(--accent)", marginBottom: "12px" }}>
                    🚀 Cấu hình OAuth Google API
                  </h3>
                  <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
                    Trạng thái Client ID:{" "}
                    <strong
                      style={{
                        color: stats.system.googleOauthConfigured ? "var(--green)" : "var(--status-err)",
                      }}
                    >
                      {stats.system.googleOauthConfigured
                        ? "ĐÃ KÍCH HOẠT (ACTIVE)"
                        : "CHƯA CẤU HÌNH"}
                    </strong>
                  </p>
                </div>
              </div>
            )}

            {/* TAB: QUẢN LÝ NGƯỜI DÙNG */}
            {activeTab === "users" && (
              <div
                style={{
                  background: "var(--card-solid)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  overflow: "hidden",
                }}
              >
                <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border2)" }}>
                  <h3 style={{ fontSize: "0.95rem", color: "var(--accent)" }}>
                    Danh sách người dùng đã đăng ký ({userList.length})
                  </h3>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem" }}>
                  <thead>
                    <tr style={{ background: "rgba(0,0,0,0.3)", color: "var(--text-muted)", textAlign: "left" }}>
                      <th style={{ padding: "12px 16px" }}>NGƯỜI DÙNG</th>
                      <th style={{ padding: "12px 16px" }}>EMAIL</th>
                      <th style={{ padding: "12px 16px" }}>PHƯƠNG THỨC ĐĂNG NHẬP</th>
                      <th style={{ padding: "12px 16px" }}>VAI TRÒ</th>
                      <th style={{ padding: "12px 16px", textAlign: "right" }}>THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {userList.map((u) => (
                      <tr key={u.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                        <td style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
                          {u.avatar ? (
                            <img
                              src={u.avatar}
                              alt=""
                              style={{ width: 28, height: 28, borderRadius: "50%" }}
                            />
                          ) : (
                            <span
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: "50%",
                                background: "var(--accent)",
                                color: "var(--accent-contrast)",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 700,
                                fontSize: "0.75rem",
                              }}
                            >
                              {u.username[0]?.toUpperCase()}
                            </span>
                          )}
                          <span style={{ fontWeight: 600 }}>@{u.username}</span>
                        </td>
                        <td style={{ padding: "12px 16px", color: "var(--text-muted)" }}>{u.email}</td>
                        <td style={{ padding: "12px 16px" }}>
                          {u.isGoogleUser ? (
                            <span
                              style={{
                                background: "rgba(66, 133, 244, 0.15)",
                                border: "1px solid rgba(66, 133, 244, 0.4)",
                                color: "var(--status-info)",
                                padding: "2px 8px",
                                borderRadius: 4,
                                fontSize: "0.72rem",
                              }}
                            >
                              ⚡ Google OAuth
                            </span>
                          ) : (
                            <span style={{ color: "var(--text-muted)", fontSize: "0.72rem" }}>
                              Tài khoản thường
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <span
                            style={{
                              color: u.role === "admin" ? "var(--green)" : "var(--text-muted)",
                              fontWeight: u.role === "admin" ? 700 : 400,
                            }}
                          >
                            {u.role.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right" }}>
                          {u.username !== "gay" &&
                          String(u.username || "").toLowerCase() !== "voltcoresupport" &&
                          u.email !== "voltcoresupport@gmail.com" ? (
                            <button
                              onClick={() => handleDeleteUser(u.id, u.username)}
                              style={{
                                background: "var(--status-err-bg)",
                                border: "1px solid var(--status-err-border)",
                                color: "var(--status-err)",
                                padding: "4px 10px",
                                borderRadius: 4,
                                fontSize: "0.72rem",
                                cursor: "pointer",
                              }}
                            >
                              Xóa
                            </button>
                          ) : (
                            <span style={{ fontSize: "0.72rem", color: "var(--green)" }}>Quản trị (Protected)</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB: HỘP THƯ LIÊN HỆ & HỖ TRỢ KỸ THUẬT (VoltCoreSupport@gmail.com) */}
            {activeTab === "contacts" && (
              <div style={{ display: "grid", gap: "20px" }}>
                {/* Thẻ thống kê nhanh */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                    gap: "14px",
                  }}
                >
                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "12px",
                      padding: "18px 20px",
                    }}
                  >
                    <div style={{ fontSize: "0.73rem", color: "var(--text-muted)", marginBottom: 6 }}>
                      HỘP THƯ TIẾP NHẬN CHÍNH
                    </div>
                    <div style={{ fontSize: "0.94rem", fontWeight: 800, color: "var(--accent)", wordBreak: "break-all" }}>
                      {contactData?.recipientInbox || "VoltCoreSupport@gmail.com"}
                    </div>
                    <div style={{ fontSize: "0.73rem", color: "var(--text-muted)", marginTop: 6 }}>
                      Tổng phiếu lưu trữ: <strong style={{ color: "var(--text)" }}>{contactData?.summary?.total || 0}</strong>
                    </div>
                  </div>

                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--status-warn-border)",
                      borderRadius: "12px",
                      padding: "18px 20px",
                    }}
                  >
                    <div style={{ fontSize: "0.73rem", color: "var(--text-muted)", marginBottom: 6 }}>
                      PHIẾU MỚI CHỜ PHẢN HỒI
                    </div>
                    <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--status-warn)" }}>
                      {contactData?.summary?.new || 0}
                    </div>
                    <div style={{ fontSize: "0.73rem", color: "var(--text-muted)", marginTop: 4 }}>
                      Ưu tiên kiểm tra &amp; gọi/gửi mail
                    </div>
                  </div>

                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--status-info-border)",
                      borderRadius: "12px",
                      padding: "18px 20px",
                    }}
                  >
                    <div style={{ fontSize: "0.73rem", color: "var(--text-muted)", marginBottom: 6 }}>
                      ĐANG XỬ LÝ KỸ THUẬT / BÁO GIÁ
                    </div>
                    <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--status-info)" }}>
                      {contactData?.summary?.inProgress || 0}
                    </div>
                    <div style={{ fontSize: "0.73rem", color: "var(--text-muted)", marginTop: 4 }}>
                      Đang trao đổi BOM / kiểm tra bảo hành
                    </div>
                  </div>

                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--status-ok-border)",
                      borderRadius: "12px",
                      padding: "18px 20px",
                    }}
                  >
                    <div style={{ fontSize: "0.73rem", color: "var(--text-muted)", marginBottom: 6 }}>
                      ĐÃ GIẢI QUYẾT HOÀN TẤT
                    </div>
                    <div style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--status-ok)" }}>
                      {contactData?.summary?.resolved || 0}
                    </div>
                    <div style={{ fontSize: "0.73rem", color: "var(--text-muted)", marginTop: 4 }}>
                      Hoàn tất hỗ trợ khách hàng
                    </div>
                  </div>
                </div>

                {/* Bộ lọc & Tìm kiếm */}
                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--border-strong)",
                    borderRadius: "12px",
                    padding: "14px 18px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", flex: 1 }}>
                    <input
                      type="text"
                      placeholder="Tìm mã SUP-..., tên, email, SĐT, VC-..."
                      value={contactFilter.search}
                      onChange={(e) => {
                        const next = { ...contactFilter, search: e.target.value };
                        setContactFilter(next);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") fetchContactsData(contactFilter);
                      }}
                      style={{
                        padding: "8px 12px",
                        background: "var(--input-bg)",
                        border: "1px solid var(--border-strong)",
                        borderRadius: "6px",
                        color: "var(--text)",
                        fontFamily: MONO,
                        fontSize: "0.8rem",
                        minWidth: "250px",
                      }}
                    />

                    <select
                      value={contactFilter.status}
                      onChange={(e) => {
                        const next = { ...contactFilter, status: e.target.value };
                        setContactFilter(next);
                        fetchContactsData(next);
                      }}
                      style={{
                        padding: "8px 12px",
                        background: "var(--input-bg)",
                        border: "1px solid var(--border-strong)",
                        borderRadius: "6px",
                        color: "var(--text)",
                        fontFamily: MONO,
                        fontSize: "0.8rem",
                        cursor: "pointer",
                      }}
                    >
                      <option value="all">Tất cả trạng thái</option>
                      <option value="new">Mới tiếp nhận (new)</option>
                      <option value="in_progress">Đang xử lý (in_progress)</option>
                      <option value="resolved">Đã giải quyết (resolved)</option>
                    </select>

                    <select
                      value={contactFilter.topic}
                      onChange={(e) => {
                        const next = { ...contactFilter, topic: e.target.value };
                        setContactFilter(next);
                        fetchContactsData(next);
                      }}
                      style={{
                        padding: "8px 12px",
                        background: "var(--input-bg)",
                        border: "1px solid var(--border-strong)",
                        borderRadius: "6px",
                        color: "var(--text)",
                        fontFamily: MONO,
                        fontSize: "0.8rem",
                        cursor: "pointer",
                      }}
                    >
                      <option value="all">Tất cả chủ đề</option>
                      <option value="consulting">Tư vấn chọn linh kiện &amp; mạch</option>
                      <option value="bom_quote">Báo giá BOM dự án / Mua số lượng</option>
                      <option value="warranty_support">Bảo hành &amp; Hỗ trợ kỹ thuật</option>
                      <option value="order_payment">Đơn hàng &amp; Thanh toán VietQR</option>
                      <option value="feedback_other">Góp ý / Khác</option>
                    </select>
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => fetchContactsData(contactFilter)}
                      disabled={contactLoading}
                      style={{
                        background: "var(--accent-soft)",
                        border: "1px solid var(--accent-border)",
                        color: "var(--accent)",
                        padding: "8px 14px",
                        borderRadius: "6px",
                        fontFamily: MONO,
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        cursor: contactLoading ? "not-allowed" : "pointer",
                      }}
                    >
                      {contactLoading ? "Đang tải..." : "Lọc / Làm mới"}
                    </button>
                  </div>
                </div>

                {/* Danh sách yêu cầu liên hệ */}
                {(contactData?.items || []).length === 0 ? (
                  <div
                    style={{
                      background: "var(--card-solid)",
                      border: "1px solid var(--border)",
                      borderRadius: "12px",
                      padding: "44px 20px",
                      textAlign: "center",
                      color: "var(--text-muted)",
                      fontSize: "0.85rem",
                    }}
                  >
                    Chưa có phiếu liên hệ nào khớp bộ lọc hiện tại.
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: "14px" }}>
                    {(contactData.items || []).map((item) => {
                      const isBusy = contactBusyId === item._id;
                      const statusMeta =
                        item.status === "resolved"
                          ? {
                              label: "ĐÃ GIẢI QUYẾT",
                              bg: "var(--status-ok-bg)",
                              border: "var(--status-ok-border)",
                              color: "var(--status-ok)",
                            }
                          : item.status === "in_progress"
                          ? {
                              label: "ĐANG XỬ LÝ",
                              bg: "var(--status-info-bg)",
                              border: "var(--status-info-border)",
                              color: "var(--status-info)",
                            }
                          : {
                              label: "PHIẾU MỚI",
                              bg: "var(--status-warn-bg)",
                              border: "var(--status-warn-border)",
                              color: "var(--status-warn)",
                            };

                      const mailSubject = `[VoltCore #${item.ticketCode}] Phản hồi: ${item.topicLabel || "Hỗ trợ kỹ thuật"}`;
                      const mailBody = `Xin chào ${item.fullName},\n\nPhòng Lab VoltCore (${contactData.recipientInbox || "VoltCoreSupport@gmail.com"}) phản hồi phiếu yêu cầu #${item.ticketCode}:\n\n---\nNội dung của bạn:\n${item.message}\n---\n\nPhản hồi từ kỹ sư VoltCore:\n`;
                      const mailHref = `mailto:${encodeURIComponent(item.email)}?cc=${encodeURIComponent("VoltCoreSupport@gmail.com")}&subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`;

                      return (
                        <div
                          key={item._id}
                          style={{
                            background: "var(--card-solid)",
                            border: "1px solid var(--border-strong)",
                            borderRadius: "12px",
                            padding: "18px 20px",
                            display: "grid",
                            gap: "12px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              flexWrap: "wrap",
                              gap: "10px",
                              paddingBottom: "10px",
                              borderBottom: "1px solid var(--border)",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                              <span
                                style={{
                                  fontFamily: MONO,
                                  fontWeight: 800,
                                  fontSize: "0.86rem",
                                  color: "var(--accent)",
                                }}
                              >
                                {item.ticketCode}
                              </span>
                              <span
                                style={{
                                  fontSize: "0.7rem",
                                  fontWeight: 700,
                                  padding: "3px 9px",
                                  borderRadius: "999px",
                                  background: statusMeta.bg,
                                  border: `1px solid ${statusMeta.border}`,
                                  color: statusMeta.color,
                                }}
                              >
                                {statusMeta.label}
                              </span>
                              <span
                                style={{
                                  fontSize: "0.74rem",
                                  padding: "3px 9px",
                                  borderRadius: "6px",
                                  background: "var(--accent-soft)",
                                  color: "var(--text)",
                                }}
                              >
                                {item.topicLabel || item.topic}
                              </span>
                              {item.orderCode && (
                                <Link
                                  to={`/invoice/${encodeURIComponent(item.orderCode)}`}
                                  target="_blank"
                                  style={{
                                    fontSize: "0.74rem",
                                    color: "var(--green)",
                                    textDecoration: "none",
                                    border: "1px solid var(--status-ok-border)",
                                    padding: "2px 8px",
                                    borderRadius: "6px",
                                  }}
                                >
                                  Đơn: {item.orderCode} ↗
                                </Link>
                              )}
                            </div>

                            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                              {item.createdAt
                                ? new Date(item.createdAt).toLocaleString("vi-VN")
                                : ""}
                            </span>
                          </div>

                          <div
                            style={{
                              display: "flex",
                              gap: "18px",
                              flexWrap: "wrap",
                              fontSize: "0.82rem",
                            }}
                          >
                            <div>
                              <span style={{ color: "var(--text-muted)" }}>Khách hàng: </span>
                              <strong style={{ color: "var(--text-heading)" }}>{item.fullName}</strong>
                            </div>
                            <div>
                              <span style={{ color: "var(--text-muted)" }}>SĐT: </span>
                              <a
                                href={`tel:${item.phone}`}
                                style={{ color: "var(--accent)", textDecoration: "none", fontWeight: 700 }}
                              >
                                {item.phone}
                              </a>
                            </div>
                            <div>
                              <span style={{ color: "var(--text-muted)" }}>Email: </span>
                              <a
                                href={mailHref}
                                style={{ color: "var(--accent)", textDecoration: "none" }}
                              >
                                {item.email}
                              </a>
                            </div>
                          </div>

                          <div
                            style={{
                              background: "var(--input-bg)",
                              border: "1px solid var(--border)",
                              borderRadius: "8px",
                              padding: "12px 14px",
                              fontSize: "0.84rem",
                              lineHeight: 1.6,
                              color: "var(--text)",
                              whiteSpace: "pre-wrap",
                            }}
                          >
                            {item.message}
                          </div>

                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              flexWrap: "wrap",
                              gap: "10px",
                            }}
                          >
                            <input
                              type="text"
                              placeholder="Ghi chú xử lý nội bộ của kỹ sư / Admin..."
                              value={contactNotes[item._id] ?? ""}
                              onChange={(e) =>
                                setContactNotes((prev) => ({
                                  ...prev,
                                  [item._id]: e.target.value,
                                }))
                              }
                              style={{
                                flex: "1 1 260px",
                                padding: "7px 11px",
                                background: "var(--input-bg)",
                                border: "1px solid var(--border-strong)",
                                borderRadius: "6px",
                                color: "var(--text)",
                                fontFamily: "inherit",
                                fontSize: "0.78rem",
                              }}
                            />

                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <a
                                href={mailHref}
                                style={{
                                  padding: "6px 12px",
                                  borderRadius: "6px",
                                  background: "var(--accent-soft)",
                                  border: "1px solid var(--accent-border)",
                                  color: "var(--accent)",
                                  textDecoration: "none",
                                  fontSize: "0.75rem",
                                  fontWeight: 700,
                                }}
                              >
                                Phản hồi Email
                              </a>

                              {item.status !== "in_progress" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleUpdateContactStatus(item._id, "in_progress")}
                                  style={{
                                    padding: "6px 12px",
                                    borderRadius: "6px",
                                    background: "var(--status-info-bg)",
                                    border: "1px solid var(--status-info-border)",
                                    color: "var(--status-info)",
                                    fontSize: "0.75rem",
                                    fontWeight: 700,
                                    cursor: isBusy ? "not-allowed" : "pointer",
                                  }}
                                >
                                  Đang xử lý
                                </button>
                              )}

                              {item.status !== "resolved" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleUpdateContactStatus(item._id, "resolved")}
                                  style={{
                                    padding: "6px 12px",
                                    borderRadius: "6px",
                                    background: "var(--status-ok-bg)",
                                    border: "1px solid var(--status-ok-border)",
                                    color: "var(--status-ok)",
                                    fontSize: "0.75rem",
                                    fontWeight: 700,
                                    cursor: isBusy ? "not-allowed" : "pointer",
                                  }}
                                >
                                  Hoàn tất
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateContactStatus(item._id, item.status || "new")}
                                style={{
                                  padding: "6px 11px",
                                  borderRadius: "6px",
                                  background: "transparent",
                                  border: "1px solid var(--border-strong)",
                                  color: "var(--text-sub)",
                                  fontSize: "0.74rem",
                                  cursor: isBusy ? "not-allowed" : "pointer",
                                }}
                              >
                                Lưu ghi chú
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteContact(item._id, item.ticketCode)}
                                style={{
                                  padding: "6px 11px",
                                  borderRadius: "6px",
                                  background: "var(--status-err-bg)",
                                  border: "1px solid var(--status-err-border)",
                                  color: "var(--status-err)",
                                  fontSize: "0.74rem",
                                  cursor: isBusy ? "not-allowed" : "pointer",
                                }}
                              >
                                Xóa
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB: MÁY CHỦ & BẢO TRÌ */}
            {activeTab === "system" && stats && (
              <div style={{ display: "grid", gap: "24px", maxWidth: "800px" }}>
                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    padding: "22px",
                  }}
                >
                  <h3 style={{ fontSize: "0.95rem", color: "var(--accent)", marginBottom: "16px" }}>
                    ⚙️ Thông tin môi trường chạy (Runtime Environment)
                  </h3>
                  <div style={{ display: "grid", gap: "10px", fontSize: "0.82rem" }}>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Hệ điều hành: </span>
                      <strong>{stats.system.platform}</strong>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Phiên bản Node.js: </span>
                      <strong>{stats.system.nodeVersion}</strong>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>Bộ nhớ sử dụng (RSS): </span>
                      <strong>{stats.system.memoryRssMb} MB</strong>
                    </div>
                    <div>
                      <span style={{ color: "var(--text-muted)" }}>MongoDB Host: </span>
                      <strong style={{ color: "var(--green)" }}>{stats.database.host}</strong>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    background: "var(--card-solid)",
                    border: "1px solid rgba(255, 75, 75, 0.2)",
                    borderRadius: "12px",
                    padding: "22px",
                  }}
                >
                  <h3 style={{ fontSize: "0.95rem", color: "var(--status-err)", marginBottom: "8px" }}>
                    ⚠️ Vùng công cụ bảo trì
                  </h3>
                  <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "16px" }}>
                    Bấm nút dưới đây để nạp lại dữ liệu khởi tạo (16 linh kiện mẫu, danh mục, bài viết) nếu database bị xóa.
                  </p>
                  <button
                    onClick={handleResetSeed}
                    style={{
                      background: "var(--accent-soft)",
                      border: "1px solid var(--accent)",
                      color: "var(--accent)",
                      padding: "8px 18px",
                      borderRadius: 6,
                      fontFamily: "inherit",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    🔄 Nạp lại dữ liệu mẫu vào MongoDB
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
