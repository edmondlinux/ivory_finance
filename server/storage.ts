import { users, transactions, accounts, withdrawals, userSettings, notifications, moneyRequests, idempotencyKeys, type User, type InsertUser, type Transaction, type InsertTransaction, type Account, type InsertAccount, type Withdrawal, type InsertWithdrawal, type UserSettings, type InsertUserSettings, type Notification, type InsertNotification, type MoneyRequest, type InsertMoneyRequest, type IdempotencyKey } from "@shared/schema";
import { db } from "./db";
import { eq, and, or, sql } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByCredential(credential: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getTransactions(userId: number): Promise<Transaction[]>;
  createTransaction(userId: number, transaction: Omit<InsertTransaction, "userId">): Promise<Transaction>;
  
  getAccounts(userId: number): Promise<Account[]>;
  createAccount(userId: number, account: Omit<InsertAccount, "userId">): Promise<Account>;
  updateAccountBalance(userId: number, amount: string): Promise<void>;

  createWithdrawal(userId: number, withdrawal: Omit<InsertWithdrawal, "userId">): Promise<Withdrawal>;
  
  getUserSettings(userId: number): Promise<UserSettings | undefined>;
  createUserSettings(userId: number): Promise<UserSettings>;
  updateUserSettings(userId: number, updates: Partial<Omit<InsertUserSettings, "userId">>): Promise<UserSettings>;
  addDeposit(userId: number, amount: string): Promise<void>;
  
  claimPendingTransfers(user: User): Promise<void>;
  processExpiredTransfers(): Promise<void>;

  // Admin and Notification methods
  getAllUsers(): Promise<User[]>;
  updateUserBalance(userId: number, amount: string): Promise<void>;
  updateUserPushToken(userId: number, token: string | null): Promise<void>;
  updateUserInfo(userId: number, info: Partial<User>): Promise<User>;

  getNotifications(userId: number): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(notificationId: number): Promise<void>;

  getMoneyRequests(userId: number): Promise<MoneyRequest[]>;
  createMoneyRequest(request: InsertMoneyRequest): Promise<MoneyRequest>;
  updateMoneyRequestStatus(requestId: number, status: string): Promise<MoneyRequest>;
  
  // Idempotency and Atomic Operations
  executeIdempotentTransaction<T>(
    userId: number,
    idempotencyKey: string,
    operation: (tx: any) => Promise<{ code: number; body: T }>
  ): Promise<{ code: number; body: T }>;
  
  transferFunds(
    fromUserId: number,
    toUserId: number,
    amount: string,
    category: string,
    title: string
  ): Promise<void>;

  sessionStore: session.Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool,
      createTableIfMissing: true,
    });
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByCredential(credential: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(
      or(
        eq(users.username, credential),
        eq(users.email, credential),
        eq(users.phone, credential)
      )
    );
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getTransactions(userId: number): Promise<(Transaction & { senderName?: string; recipientName?: string })[]> {
    const results = await db
      .select({
        transaction: transactions,
        sender: users,
      })
      .from(transactions)
      .leftJoin(users, eq(transactions.userId, users.id))
      .where(eq(transactions.userId, userId))
      .orderBy(transactions.date);

    return results.map(r => ({
      ...r.transaction,
      senderName: r.sender ? `${r.sender.firstName} ${r.sender.lastName}` : undefined,
    }));
  }

  async createTransaction(userId: number, insertTransaction: Omit<InsertTransaction, "userId">): Promise<Transaction> {
    const [transaction] = await db
      .insert(transactions)
      .values({ ...insertTransaction, userId })
      .returning();
    return transaction;
  }

  async getAccounts(userId: number): Promise<Account[]> {
    return await db.select().from(accounts).where(eq(accounts.userId, userId));
  }

  async createAccount(userId: number, insertAccount: Omit<InsertAccount, "userId">): Promise<Account> {
    const [account] = await db
      .insert(accounts)
      .values({ ...insertAccount, userId })
      .returning();
    return account;
  }

  async updateAccountBalance(userId: number, amount: string): Promise<void> {
    const [account] = await this.getAccounts(userId);
    if (account) {
      await db.update(accounts)
        .set({ balance: (Number(account.balance) + Number(amount)).toFixed(2).toString() })
        .where(eq(accounts.id, account.id));
    }
  }

  async createWithdrawal(userId: number, insertWithdrawal: Omit<InsertWithdrawal, "userId">): Promise<Withdrawal> {
    const [withdrawal] = await db
      .insert(withdrawals)
      .values({ ...insertWithdrawal, userId })
      .returning();
    return withdrawal;
  }

  async getUserSettings(userId: number): Promise<UserSettings | undefined> {
    const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
    return settings;
  }

  async createUserSettings(userId: number): Promise<UserSettings> {
    const [settings] = await db.insert(userSettings).values({ userId }).returning();
    return settings;
  }

  async updateUserSettings(userId: number, updates: Partial<Omit<InsertUserSettings, "userId">>): Promise<UserSettings> {
    const [settings] = await db
      .update(userSettings)
      .set(updates)
      .where(eq(userSettings.userId, userId))
      .returning();
    return settings;
  }

  async addDeposit(userId: number, amount: string): Promise<void> {
    const settings = await this.getUserSettings(userId);
    if (!settings) {
      await this.createUserSettings(userId);
    }
    
    const currentSettings = await this.getUserSettings(userId);
    const newTotal = Number(currentSettings!.totalDeposited) + Number(amount);
    const minRequired = Number(currentSettings!.minDepositToActivate);
    
    await db.update(userSettings)
      .set({ 
        totalDeposited: newTotal.toFixed(2).toString(),
        withdrawalEnabled: newTotal >= minRequired
      })
      .where(eq(userSettings.userId, userId));
  }

  async claimPendingTransfers(user: User): Promise<void> {
    const pending = await db.select().from(transactions).where(
      and(
        eq(transactions.status, "pending"),
        or(
          eq(transactions.recipientCredential, user.username),
          user.email ? eq(transactions.recipientCredential, user.email) : undefined,
          user.phone ? eq(transactions.recipientCredential, user.phone) : undefined
        )
      )
    );

    for (const t of pending) {
      await db.transaction(async (tx) => {
        await tx.update(transactions).set({ status: "completed" }).where(eq(transactions.id, t.id));
        await tx.insert(transactions).values({
          userId: user.id,
          title: `Received from ${user.firstName} ${user.lastName}`,
          amount: Math.abs(Number(t.amount)).toFixed(2).toString(),
          type: "credit",
          category: "transfer",
          icon: "arrow-down-left",
          status: "completed"
        });
        await tx.update(accounts).set({ balance: sql`${accounts.balance} + ${Math.abs(Number(t.amount)).toFixed(2).toString()}` }).where(eq(accounts.userId, user.id));
      });
    }
  }

  async processExpiredTransfers(): Promise<void> {
    const fiveDaysAgo = new Date();
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);

    const expired = await db.select().from(transactions).where(
      and(
        eq(transactions.status, "pending"),
        sql`${transactions.date} < ${fiveDaysAgo}`
      )
    );

    for (const t of expired) {
      await db.transaction(async (tx) => {
        await tx.update(transactions).set({ status: "refunded" }).where(eq(transactions.id, t.id));
        await tx.insert(transactions).values({
          userId: t.userId,
          title: `Refund: Expired Transfer to ${t.recipientCredential}`,
          amount: Math.abs(Number(t.amount)).toString(),
          type: "credit",
          category: "transfer",
          icon: "rotate-ccw",
          status: "completed"
        });
        await tx.update(accounts).set({ balance: sql`${accounts.balance} + ${Math.abs(Number(t.amount)).toString()}` }).where(eq(accounts.userId, t.userId));
      });
    }
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async updateUserBalance(userId: number, amount: string): Promise<void> {
    await db.update(accounts)
      .set({ balance: amount })
      .where(eq(accounts.userId, userId));
  }

  async updateUserPushToken(userId: number, token: string | null): Promise<void> {
    await db.update(users).set({ pushToken: token }).where(eq(users.id, userId));
  }

  async updateUserInfo(userId: number, info: Partial<User>): Promise<User> {
    const [user] = await db.update(users).set(info).where(eq(users.id, userId)).returning();
    return user;
  }

  async getNotifications(userId: number): Promise<Notification[]> {
    return await db.select().from(notifications).where(
      or(
        eq(notifications.userId, userId),
        sql`${notifications.userId} IS NULL`
      )
    ).orderBy(sql`${notifications.date} DESC`);
  }

  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const [notification] = await db.insert(notifications).values(insertNotification).returning();
    return notification;
  }

  async markNotificationAsRead(notificationId: number): Promise<void> {
    await db.update(notifications).set({ read: true }).where(eq(notifications.id, notificationId));
  }

  async getMoneyRequests(userId: number): Promise<(MoneyRequest & { requesterName: string; recipientName: string })[]> {
    const results = await db
      .select({
        request: moneyRequests,
        requester: users,
        recipient: sql<User>`r`,
      })
      .from(moneyRequests)
      .leftJoin(users, eq(moneyRequests.requesterId, users.id))
      .leftJoin(sql`${users} as r`, eq(moneyRequests.recipientId, sql`r.id`))
      .where(
        or(
          eq(moneyRequests.requesterId, userId),
          eq(moneyRequests.recipientId, userId)
        )
      )
      .orderBy(sql`${moneyRequests.createdAt} DESC`);

    return results.map(r => ({
      ...r.request,
      requesterName: r.requester ? `${r.requester.firstName} ${r.requester.lastName}` : "Unknown",
      recipientName: (r.recipient as any) ? `${(r.recipient as any).firstName} ${(r.recipient as any).lastName}` : "Unknown",
    }));
  }

  async createMoneyRequest(insertRequest: InsertMoneyRequest): Promise<MoneyRequest> {
    const [request] = await db.insert(moneyRequests).values(insertRequest).returning();
    return request;
  }

  async updateMoneyRequestStatus(requestId: number, status: string): Promise<MoneyRequest> {
    return await db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(moneyRequests)
        .where(eq(moneyRequests.id, requestId))
        .for("update"); // Row-level lock to prevent race conditions

      if (!request) throw new Error("Request not found");
      if (request.status !== "pending") throw new Error("Request no longer pending");

      if (status === "accepted") {
        const [senderAccount] = await tx.select().from(accounts).where(eq(accounts.userId, request.recipientId)).for("update");
        if (!senderAccount || Number(senderAccount.balance) < Number(request.amount)) {
          throw new Error("INSUFFICIENT_BALANCE");
        }

        const [recipientAccount] = await tx.select().from(accounts).where(eq(accounts.userId, request.requesterId)).for("update");
        if (!recipientAccount) throw new Error("Recipient account not found");

        // Execute fund transfer
        await tx.update(accounts)
          .set({ balance: (Number(senderAccount.balance) - Number(request.amount)).toString() })
          .where(eq(accounts.id, senderAccount.id));

        await tx.update(accounts)
          .set({ balance: (Number(recipientAccount.balance) + Number(request.amount)).toString() })
          .where(eq(accounts.id, recipientAccount.id));

        // Create audit transactions
        await tx.insert(transactions).values({
          userId: request.recipientId,
          title: `Request paid to user #${request.requesterId}`,
          amount: (-Number(request.amount)).toString(),
          type: "debit",
          category: "transfer",
          icon: "arrow-up-right",
          status: "completed"
        });

        await tx.insert(transactions).values({
          userId: request.requesterId,
          title: `Money received from user #${request.recipientId}`,
          amount: Number(request.amount).toString(),
          type: "credit",
          category: "transfer",
          icon: "arrow-down-left",
          status: "completed"
        });
      }

      const [updatedRequest] = await tx
        .update(moneyRequests)
        .set({ status: status as any, updatedAt: new Date() })
        .where(eq(moneyRequests.id, requestId))
        .returning();
      
      return updatedRequest;
    });
  }

  async executeIdempotentTransaction<T>(
    userId: number,
    idempotencyKey: string,
    operation: (tx: any) => Promise<{ code: number; body: T }>
  ): Promise<{ code: number; body: T }> {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(idempotencyKeys)
        .where(eq(idempotencyKeys.key, idempotencyKey))
        .for("update");

      if (existing) {
        if (existing.userId !== userId) throw new Error("Unauthorized idempotency key");
        return {
          code: existing.responseCode,
          body: JSON.parse(existing.responseBody)
        };
      }

      try {
        const result = await operation(tx);
        await tx.insert(idempotencyKeys).values({
          key: idempotencyKey,
          userId,
          responseCode: result.code,
          responseBody: JSON.stringify(result.body)
        });
        return result;
      } catch (err: any) {
        // Log the error and rollback (handled by tx closure)
        throw err;
      }
    });
  }

  async transferFunds(
    fromUserId: number,
    toUserId: number,
    amount: string,
    category: string,
    title: string
  ): Promise<void> {
    await db.transaction(async (tx) => {
      const [fromAccount] = await tx.select().from(accounts).where(eq(accounts.userId, fromUserId)).for("update");
      const [toAccount] = await tx.select().from(accounts).where(eq(accounts.userId, toUserId)).for("update");

      if (!fromAccount || Number(fromAccount.balance) < Number(amount)) {
        throw new Error("INSUFFICIENT_BALANCE");
      }
      if (!toAccount) throw new Error("RECIPIENT_ACCOUNT_NOT_FOUND");

      // Lock funds
      await tx.update(accounts)
        .set({ 
          balance: (Number(fromAccount.balance) - Number(amount)).toString(),
          lockedBalance: (Number(fromAccount.lockedBalance) + Number(amount)).toString()
        })
        .where(eq(accounts.id, fromAccount.id));

      // Finalize Transfer
      await tx.update(accounts)
        .set({ 
          lockedBalance: sql`${accounts.lockedBalance} - ${amount}`
        })
        .where(eq(accounts.id, fromAccount.id));

      await tx.update(accounts)
        .set({ balance: (Number(toAccount.balance) + Number(amount)).toString() })
        .where(eq(accounts.id, toAccount.id));

      // Record transactions
      await tx.insert(transactions).values({
        userId: fromUserId,
        title: `Transfer to ${title}`,
        amount: (-Number(amount)).toString(),
        type: "debit",
        category,
        icon: "arrow-up-right",
        status: "completed"
      });

      await tx.insert(transactions).values({
        userId: toUserId,
        title: `Transfer from user #${fromUserId}`,
        amount,
        type: "credit",
        category,
        icon: "arrow-down-left",
        status: "completed"
      });
    });
  }
}

export const storage = new DatabaseStorage();
