import { pgTable, text, serial, integer, boolean, timestamp, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").unique().notNull(),
  password: text("password").notNull(),
  email: text("email").unique().notNull(),
  phone: text("phone").unique().notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  middleName: text("middle_name"),
  country: text("country").notNull(),
  address: text("address").notNull(),
  isAdmin: boolean("is_admin").default(false).notNull(),
  pushToken: text("push_token"),
  pushSubscription: text("push_subscription"),
  bio: text("bio"),
  twoFactorEnabled: boolean("two_factor_enabled").default(false).notNull(),
});

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  title: text("title").notNull(),
  amount: numeric("amount").notNull(),
  type: text("type", { enum: ["credit", "debit"] }).notNull(),
  category: text("category").notNull(),
  icon: text("icon").notNull(),
  date: timestamp("date").defaultNow().notNull(),
  status: text("status", { enum: ["completed", "pending", "refunded"] }).default("completed").notNull(),
  recipientCredential: text("recipient_credential"),
});

export const moneyRequests = pgTable("money_requests", {
  id: serial("id").primaryKey(),
  requesterId: integer("requester_id").references(() => users.id).notNull(),
  recipientId: integer("recipient_id").references(() => users.id).notNull(),
  amount: numeric("amount").notNull(),
  status: text("status", { enum: ["pending", "accepted", "rejected", "expired", "cancelled"] }).default("pending").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  type: text("type").notNull(),
  balance: numeric("balance").notNull(),
  lockedBalance: numeric("locked_balance").default("0").notNull(),
  currency: text("currency").default("GBP").notNull(),
  accountNumber: text("account_number").notNull(),
});

export const idempotencyKeys = pgTable("idempotency_keys", {
  key: text("key").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  responseCode: integer("response_code").notNull(),
  responseBody: text("response_body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertIdempotencyKeySchema = createInsertSchema(idempotencyKeys);
export type IdempotencyKey = typeof idempotencyKeys.$inferSelect;
export type InsertIdempotencyKey = z.infer<typeof insertIdempotencyKeySchema>;

export const withdrawals = pgTable("withdrawals", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  amount: numeric("amount").notNull(),
  sortCode: text("sort_code").notNull(),
  accountNumber: text("account_number").notNull(),
  accountName: text("account_name").notNull(),
  status: text("status", { enum: ["pending", "completed", "failed"] }).default("pending").notNull(),
  date: timestamp("date").defaultNow().notNull(),
});

export const userSettings = pgTable("user_settings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull().unique(),
  minDepositToActivate: numeric("min_deposit_to_activate").default("50").notNull(),
  minWithdrawalAmount: numeric("min_withdrawal_amount").default("50").notNull(),
  totalDeposited: numeric("total_deposited").default("0").notNull(),
  withdrawalEnabled: boolean("withdrawal_enabled").default(false).notNull(),
  theme: text("theme").default("light").notNull(),
  emailNotifications: boolean("email_notifications").default(true).notNull(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id), // null for "ALL"
  title: text("title").notNull(),
  message: text("message").notNull(),
  read: boolean("read").default(false).notNull(),
  date: timestamp("date").defaultNow().notNull(),
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, date: true });
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

export const insertUserSchema = createInsertSchema(users, {
  email: z.string().email("Invalid email address").max(100),
  username: z.string().min(3, "Username must be at least 3 characters").max(20, "Username must be at most 20 characters").regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  firstName: z.string().min(1, "First name is required").max(50),
  lastName: z.string().min(1, "Last name is required").max(50),
  phone: z.string().min(5, "Phone number is required").max(20),
  country: z.string().min(1, "Country is required").max(50),
  address: z.string().min(1, "Address is required").max(200),
}).omit({ id: true }).extend({
  confirmPassword: z.string().min(8, "Please confirm your password"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const insertTransactionSchema = createInsertSchema(transactions, {
  amount: z.string().regex(/^-?\d+(\.\d{1,2})?$/, "Invalid amount format"),
  title: z.string().min(1).max(100),
  category: z.string().min(1).max(50),
}).omit({ id: true, date: true });

export const insertMoneyRequestSchema = createInsertSchema(moneyRequests, {
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid amount format"),
  note: z.string().max(200).optional(),
}).omit({ id: true, createdAt: true, updatedAt: true });

export const insertAccountSchema = createInsertSchema(accounts, {
  balance: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid balance format"),
  accountNumber: z.string().length(8),
}).omit({ id: true });

export const insertWithdrawalSchema = createInsertSchema(withdrawals, {
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid amount format"),
  sortCode: z.string().length(6).regex(/^\d+$/, "Sort code must be numeric"),
  accountNumber: z.string().length(8).regex(/^\d+$/, "Account number must be numeric"),
  accountName: z.string().min(1).max(100),
}).omit({ id: true, date: true });

export const insertUserSettingsSchema = createInsertSchema(userSettings).omit({ id: true });

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Transaction = typeof transactions.$inferSelect;
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type MoneyRequest = typeof moneyRequests.$inferSelect;
export type InsertMoneyRequest = z.infer<typeof insertMoneyRequestSchema>;
export type Account = typeof accounts.$inferSelect;
export type InsertAccount = z.infer<typeof insertAccountSchema>;
export type Withdrawal = typeof withdrawals.$inferSelect;
export type InsertWithdrawal = z.infer<typeof insertWithdrawalSchema>;
export type UserSettings = typeof userSettings.$inferSelect;
export type InsertUserSettings = z.infer<typeof insertUserSettingsSchema>;
