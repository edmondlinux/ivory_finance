import { pgTable, text, serial, integer, boolean, timestamp, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").unique().notNull(), // can be email or phone
  password: text("password").notNull(),
  email: text("email").unique(),
  phone: text("phone").unique(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  middleName: text("middle_name"),
  country: text("country"),
  address: text("address"),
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
  recipientCredential: text("recipient_credential"), // email or phone for pending transfers
});

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  type: text("type").notNull(),
  balance: numeric("balance").notNull(),
  currency: text("currency").default("GBP").notNull(),
  accountNumber: text("account_number").notNull(),
});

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
  minWithdrawalAmount: numeric("min_withdrawal_amount").default("10").notNull(),
  totalDeposited: numeric("total_deposited").default("0").notNull(),
  withdrawalEnabled: boolean("withdrawal_enabled").default(false).notNull(),
});

export const insertUserSchema = createInsertSchema(users).omit({ id: true });
export const insertTransactionSchema = createInsertSchema(transactions).omit({ id: true, date: true });
export const insertAccountSchema = createInsertSchema(accounts).omit({ id: true });
export const insertWithdrawalSchema = createInsertSchema(withdrawals).omit({ id: true, date: true });
export const insertUserSettingsSchema = createInsertSchema(userSettings).omit({ id: true });

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Transaction = typeof transactions.$inferSelect;
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Account = typeof accounts.$inferSelect;
export type InsertAccount = z.infer<typeof insertAccountSchema>;
export type Withdrawal = typeof withdrawals.$inferSelect;
export type InsertWithdrawal = z.infer<typeof insertWithdrawalSchema>;
export type UserSettings = typeof userSettings.$inferSelect;
export type InsertUserSettings = z.infer<typeof insertUserSettingsSchema>;
