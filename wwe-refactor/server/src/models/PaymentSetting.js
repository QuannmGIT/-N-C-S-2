import mongoose from "mongoose";

const paymentSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    provider: {
      type: String,
      enum: ["sepay", "casso", "apps_script", "webhook_only"],
      default: "sepay",
    },
    bankId: {
      type: String,
      default: "MB",
    },
    bankName: {
      type: String,
      default: "MB Bank (Quân Đội)",
    },
    bankBin: {
      type: String,
      default: "970422",
    },
    accountNo: {
      type: String,
      default: "33669917012007",
    },
    accountName: {
      type: String,
      default: "NGO MINH QUAN",
    },
    sepayApiToken: {
      type: String,
      default: "",
    },
    cassoApiKey: {
      type: String,
      default: "",
    },
    sheetScriptUrl: {
      type: String,
      default: "",
    },
    webhookSecret: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

export default mongoose.model("PaymentSetting", paymentSettingSchema);
