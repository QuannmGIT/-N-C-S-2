import mongoose from "mongoose";

export const CONTACT_TOPICS = [
  "consulting",
  "bom_quote",
  "warranty_support",
  "order_payment",
  "feedback_other",
];

export const CONTACT_STATUSES = ["new", "in_progress", "resolved"];

const contactMessageSchema = new mongoose.Schema(
  {
    ticketCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      index: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 24,
    },
    topic: {
      type: String,
      enum: CONTACT_TOPICS,
      default: "consulting",
      index: true,
    },
    topicLabel: {
      type: String,
      default: "Tư vấn chọn linh kiện & mạch",
      trim: true,
      maxlength: 120,
    },
    orderCode: {
      type: String,
      default: "",
      trim: true,
      maxlength: 40,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    recipientEmail: {
      type: String,
      default: "VoltCoreSupport@gmail.com",
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    locale: {
      type: String,
      enum: ["vi", "en"],
      default: "vi",
    },
    status: {
      type: String,
      enum: CONTACT_STATUSES,
      default: "new",
      index: true,
    },
    adminNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
    handledBy: {
      type: String,
      default: "",
      trim: true,
    },
    handledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

contactMessageSchema.index({ createdAt: -1 });

export default mongoose.model("ContactMessage", contactMessageSchema);
