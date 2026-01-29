import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { api } from "@shared/routes";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { insertWithdrawalSchema } from "@shared/schema";

import webpush from "web-push";

// VAPID keys should be in environment variables
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || "BAIujMoJtCiCTd85IOF6BcMMTrd1WBcQECbHqfWnMa8BS4ZbqGdweWBWEAh5vhiMK0gQIHJ5Mi_6ZBXxRPk--Lc";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || "KWWhUapsEewh5AKcd3enxV-mmLJyKA2eRLo5ur0i4Mg";

webpush.setVapidDetails(
  "mailto:admin@ivory-finance.com",
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
);

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  setupAuth(app);

  app.get(api.transactions.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const transactions = await storage.getTransactions(req.user.id);
    res.json(transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
  });

  app.post(api.transactions.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const input = api.transactions.create.input.parse(req.body);
      const accountsList = await storage.getAccounts(req.user.id);
      const primaryAccount = accountsList[0];
      
      const amount = Math.abs(Number(input.amount));
      if (Number(primaryAccount.balance) < amount) {
        return res.status(400).json({ message: "Insufficient balance" });
      }

      // Check if recipient exists
      const recipient = await storage.getUserByCredential(input.title);
      
      if (recipient) {
        // Direct transfer
        await storage.createTransaction(req.user.id, {
          ...input,
          amount: (-amount).toString(),
          status: "completed"
        });
        await storage.createTransaction(recipient.id, {
          title: `From ${req.user.username}`,
          amount: amount.toString(),
          type: "credit",
          category: input.category,
          icon: "arrow-down-left",
          status: "completed"
        });
        await storage.updateAccountBalance(req.user.id, (-amount).toString());
        await storage.updateAccountBalance(recipient.id, amount.toString());

        // Notify recipient
        if (recipient.pushSubscription) {
          try {
            const sub = JSON.parse(recipient.pushSubscription);
            await webpush.sendNotification(
              sub,
              JSON.stringify({
                title: "Money Received",
                body: `You received £${amount} from ${req.user.username}`
              })
            );
          } catch (e) {
            console.error("Recipient push failed", e);
          }
        }

        res.status(201).json({ message: "Transfer successful" });
      } else {
        // Pending transfer to email/phone
        const transaction = await storage.createTransaction(req.user.id, {
          ...input,
          amount: (-amount).toString(),
          status: "pending",
          recipientCredential: input.title
        });
        await storage.updateAccountBalance(req.user.id, (-amount).toString());
        res.status(201).json(transaction);
      }
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: "Invalid transaction data",
        });
      }
      console.error("Transaction error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/user-settings", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    let settings = await storage.getUserSettings(req.user.id);
    if (!settings) {
      settings = await storage.createUserSettings(req.user.id);
    }
    res.json(settings);
  });

  app.patch("/api/user-settings", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const settingsSchema = z.object({
        theme: z.enum(["light", "dark"]).optional(),
        emailNotifications: z.boolean().optional(),
      });
      const updates = settingsSchema.parse(req.body);
      const settings = await storage.updateUserSettings(req.user.id, updates);
      res.json(settings);
    } catch (err) {
      res.status(400).json({ message: "Invalid settings data" });
    }
  });

  app.get("/api/user/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    res.json({
      firstName: req.user.firstName,
      lastName: req.user.lastName,
      middleName: req.user.middleName,
      email: req.user.email,
      phone: req.user.phone,
      address: req.user.address,
      country: req.user.country,
      bio: req.user.bio,
      twoFactorEnabled: req.user.twoFactorEnabled,
    });
  });

  app.patch("/api/user/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const profileSchema = z.object({
        firstName: z.string().min(1).optional(),
        lastName: z.string().min(1).optional(),
        middleName: z.string().optional(),
        address: z.string().min(1).optional(),
        country: z.string().min(1).optional(),
        bio: z.string().max(500).optional(),
        twoFactorEnabled: z.boolean().optional(),
      });
      const updates = profileSchema.parse(req.body);
      const user = await storage.updateUserInfo(req.user.id, updates);
      res.json(user);
    } catch (err) {
      res.status(400).json({ message: "Invalid profile data" });
    }
  });

  app.post("/api/add-funds", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const { amount } = req.body;
      const parsedAmount = z.coerce.number().positive().safeParse(amount);
      if (!parsedAmount.success) {
        return res.status(400).json({ message: "Invalid amount" });
      }
      
      const amountVal = parsedAmount.data;
      await storage.updateAccountBalance(req.user.id, amountVal.toString());
      await storage.addDeposit(req.user.id, amount.toString());
      await storage.createTransaction(req.user.id, {
        title: "Funds Added",
        amount: amount.toString(),
        type: "credit",
        category: "deposit",
        icon: "plus",
        status: "completed"
      });
      
      // Send push notification
      if (req.user.pushSubscription) {
        try {
          const subscription = JSON.parse(req.user.pushSubscription);
          await webpush.sendNotification(
            subscription,
            JSON.stringify({ 
              title: "Funds Added Successfully", 
              body: `£${amount} has been added to your account.` 
            })
          );
        } catch (err) {
          console.error("Failed to send push notification:", err);
        }
      }
      
      const settings = await storage.getUserSettings(req.user.id);
      res.status(201).json({ message: "Funds added successfully", settings });
    } catch (err) {
      console.error("Add funds error:", err);
      res.status(400).json({ message: "Failed to add funds" });
    }
  });

  app.post("/api/withdrawals", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const input = insertWithdrawalSchema.omit({ userId: true, status: true }).parse(req.body);
      const accountsList = await storage.getAccounts(req.user.id);
      const primaryAccount = accountsList[0];

      let settings = await storage.getUserSettings(req.user.id);
      if (!settings) {
        settings = await storage.createUserSettings(req.user.id);
      }

      if (!settings.withdrawalEnabled) {
        const remaining = Number(settings.minDepositToActivate) - Number(settings.totalDeposited);
        return res.status(403).json({ 
          code: "WITHDRAWAL_NOT_ACTIVATED",
          message: `Withdrawals are not yet activated. You need to deposit at least £${settings.minDepositToActivate} to activate withdrawals.`,
          minDepositRequired: settings.minDepositToActivate,
          totalDeposited: settings.totalDeposited,
          remainingToActivate: remaining > 0 ? remaining.toString() : "0"
        });
      }

      if (Number(input.amount) < Number(settings.minWithdrawalAmount)) {
        return res.status(400).json({ 
          code: "BELOW_MINIMUM",
          message: `Minimum withdrawal amount is £${settings.minWithdrawalAmount}`,
          minWithdrawalAmount: settings.minWithdrawalAmount
        });
      }

      if (Number(primaryAccount.balance) < Number(input.amount)) {
        return res.status(400).json({ 
          code: "INSUFFICIENT_BALANCE",
          message: "Insufficient balance" 
        });
      }

      const withdrawal = await storage.createWithdrawal(req.user.id, { ...input, status: "pending" });
      await storage.updateAccountBalance(req.user.id, (-Number(input.amount)).toString());
      await storage.createTransaction(req.user.id, {
        title: `Withdrawal to ${input.accountName}`,
        amount: (-Number(input.amount)).toString(),
        type: "debit",
        category: "withdrawal",
        icon: "banknote",
        status: "completed"
      });

      // Notify user
      if (req.user.pushSubscription) {
        try {
          const sub = JSON.parse(req.user.pushSubscription);
          await webpush.sendNotification(
            sub,
            JSON.stringify({
              title: "Withdrawal Requested",
              body: `Your request for £${input.amount} is being processed.`
            })
          );
        } catch (e) {
          console.error("Withdrawal push failed", e);
        }
      }

      res.status(201).json(withdrawal);
    } catch (err) {
      console.error("Withdrawal error:", err);
      res.status(400).json({ message: "Invalid withdrawal data" });
    }
  });

  app.get(api.accounts.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const accounts = await storage.getAccounts(req.user.id);
    res.json(accounts);
  });

  app.get(api.dashboard.getStats.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const accountsList = await storage.getAccounts(req.user.id);
    const transactionsList = await storage.getTransactions(req.user.id);
    
    const totalBalance = accountsList.reduce((acc, curr) => acc + Number(curr.balance), 0);
    const monthlySpending = transactionsList
      .filter(t => t.type === 'debit' && t.status === 'completed')
      .reduce((acc, curr) => acc + Math.abs(Number(curr.amount)), 0);
    const income = transactionsList
      .filter(t => t.type === 'credit' && t.status === 'completed')
      .reduce((acc, curr) => acc + Number(curr.amount), 0);

    // Calculate percentage change
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    
    const thisMonthCredit = transactionsList
      .filter(t => t.type === 'credit' && t.status === 'completed' && new Date(t.date) >= startOfMonth)
      .reduce((acc, curr) => acc + Number(curr.amount), 0);
      
    const lastMonthCredit = transactionsList
      .filter(t => t.type === 'credit' && t.status === 'completed' && new Date(t.date) >= startOfLastMonth && new Date(t.date) < startOfMonth)
      .reduce((acc, curr) => acc + Number(curr.amount), 0);

    let percentageChange = 0;
    if (lastMonthCredit > 0) {
      percentageChange = ((thisMonthCredit - lastMonthCredit) / lastMonthCredit) * 100;
    } else if (thisMonthCredit > 0) {
      percentageChange = 100;
    }

    // Calculate chart data (last 7 days)
    const chartData = [];
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayName = days[d.getDay()];
      const dayStart = new Date(d.setHours(0, 0, 0, 0));
      const dayEnd = new Date(d.setHours(23, 59, 59, 999));
      
      const dayAmount = transactionsList
        .filter(t => t.type === 'debit' && t.status === 'completed' && new Date(t.date) >= dayStart && new Date(t.date) <= dayEnd)
        .reduce((acc, curr) => acc + Math.abs(Number(curr.amount)), 0);

      const dayIncome = transactionsList
        .filter(t => t.type === 'credit' && t.status === 'completed' && new Date(t.date) >= dayStart && new Date(t.date) <= dayEnd)
        .reduce((acc, curr) => acc + Number(curr.amount), 0);
        
      chartData.push({ name: dayName, amount: dayAmount, income: dayIncome });
    }

    res.json({
      totalBalance: totalBalance.toFixed(2),
      monthlySpending: monthlySpending.toFixed(2),
      income: income.toFixed(2),
      percentageChange: percentageChange.toFixed(1),
      chartData
    });
  });

  // Admin Routes
  app.get("/api/admin/users", async (req, res) => {
    if (!req.isAuthenticated() || !req.user.isAdmin) return res.sendStatus(403);
    const users = await storage.getAllUsers();
    const usersWithAccounts = await Promise.all(users.map(async (u) => {
      const userAccounts = await storage.getAccounts(u.id);
      return { ...u, accounts: userAccounts };
    }));
    res.json(usersWithAccounts);
  });

  app.post("/api/admin/users/:id/balance", async (req, res) => {
    if (!req.isAuthenticated() || !req.user.isAdmin) return res.sendStatus(403);
    const { balance } = req.body;
    await storage.updateUserBalance(parseInt(req.params.id), balance);
    res.sendStatus(200);
  });

  app.patch("/api/admin/users/:id", async (req, res) => {
    if (!req.isAuthenticated() || !req.user.isAdmin) return res.sendStatus(403);
    const user = await storage.updateUserInfo(parseInt(req.params.id), req.body);
    res.json(user);
  });

  app.post("/api/notifications/subscribe", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const subscription = req.body;
      if (!subscription || Object.keys(subscription).length === 0) {
        await storage.updateUserInfo(req.user.id, { pushSubscription: null });
        return res.status(200).json({ message: "Unsubscribed successfully" });
      }
      if (!subscription.endpoint) {
        return res.status(400).json({ message: "Invalid subscription" });
      }
      await storage.updateUserInfo(req.user.id, { pushSubscription: JSON.stringify(subscription) });
      res.status(200).json({ message: "Subscribed successfully" });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to subscribe" });
    }
  });

  app.get("/api/notifications/vapid-public-key", (req, res) => {
    res.json({ publicKey: VAPID_PUBLIC_KEY });
  });

  app.post("/api/notifications/token", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const { token } = req.body;
      if (!token) {
        return res.status(400).json({ message: "Token is required" });
      }
      await storage.updateUserPushToken(req.user.id, token);
      res.status(200).json({ message: "Token updated successfully" });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to update notification token" });
    }
  });

  app.post("/api/admin/notify", async (req, res) => {
    if (!req.isAuthenticated() || !req.user.isAdmin) return res.sendStatus(403);
    const { userId, title, message } = req.body;
    
    await storage.createNotification({
      userId: userId ? parseInt(userId) : null,
      title,
      message,
      read: false
    });

    // Send push notification if subscription exists
    if (userId) {
      const user = await storage.getUser(parseInt(userId));
      if (user?.pushSubscription) {
        try {
          const subscription = JSON.parse(user.pushSubscription);
          await webpush.sendNotification(
            subscription,
            JSON.stringify({ title, body: message })
          );
        } catch (err) {
          console.error("Failed to send push notification:", err);
        }
      }
    } else {
      // Send to all users with subscriptions
      const users = await storage.getAllUsers();
      for (const user of users) {
        if (user.pushSubscription) {
          try {
            const subscription = JSON.parse(user.pushSubscription);
            await webpush.sendNotification(
              subscription,
              JSON.stringify({ title, body: message })
            );
          } catch (err) {
            console.error(`Failed to send push to user ${user.id}:`, err);
          }
        }
      }
    }

    console.log(`Notification to ${userId || 'ALL'}: [${title}] ${message}`);
    res.sendStatus(200);
  });

  app.get("/api/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const notifications = await storage.getNotifications(req.user.id);
    res.json(notifications);
  });

  app.post("/api/notifications/:id/read", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    await storage.markNotificationAsRead(parseInt(req.params.id));
    res.sendStatus(200);
  });

  app.get("/api/money-requests", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const requests = await storage.getMoneyRequests(req.user.id);
    res.json(requests);
  });

  app.post("/api/money-requests", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const { recipientUsername, amount, note } = req.body;
      const recipient = await storage.getUserByUsername(recipientUsername);
      
      if (!recipient) {
        return res.status(404).json({ message: "Recipient user not found" });
      }

      if (recipient.id === req.user.id) {
        return res.status(400).json({ message: "You cannot request money from yourself" });
      }

      const request = await storage.createMoneyRequest({
        requesterId: req.user.id,
        recipientId: recipient.id,
        amount,
        note: note || null,
        status: "pending"
      });

      res.status(201).json(request);
    } catch (err) {
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  app.patch("/api/money-requests/:id/status", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      const { status } = req.body;
      const requestId = parseInt(req.params.id);
      
      const requests = await storage.getMoneyRequests(req.user.id);
      const request = requests.find(r => r.id === requestId);
      
      if (!request) {
        return res.status(404).json({ message: "Request not found" });
      }

      if (request.status !== "pending") {
        return res.status(400).json({ message: "Request status can only be updated if it is pending" });
      }

      const validStatuses = ["accepted", "rejected", "cancelled"];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid status value" });
      }

      // Security: Only recipient can accept/reject, requester can only cancel
      if (status === "accepted" || status === "rejected") {
        if (request.recipientId !== req.user.id) {
          return res.status(403).json({ message: "Only the recipient can accept or reject this request" });
        }
      } else if (status === "cancelled") {
        if (request.requesterId !== req.user.id) {
          return res.status(403).json({ message: "Only the requester can cancel this request" });
        }
      }

      const updatedRequest = await storage.updateMoneyRequestStatus(requestId, status);
      res.json(updatedRequest);
    } catch (err: any) {
      console.error("Money request status update error:", err);
      if (err.message === "INSUFFICIENT_BALANCE") {
        return res.status(400).json({ message: "Insufficient balance to fulfill this request" });
      }
      res.status(400).json({ message: err.message || "Failed to update request status" });
    }
  });

  // No automatic seed admin user
  return httpServer;
}
