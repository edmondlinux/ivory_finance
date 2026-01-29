import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { type InsertTransaction } from "@shared/schema";

export function useDashboardStats() {
  return useQuery({
    queryKey: [api.dashboard.getStats.path],
    queryFn: async () => {
      const res = await fetch(api.dashboard.getStats.path);
      if (!res.ok) throw new Error("Failed to fetch dashboard stats");
      return api.dashboard.getStats.responses[200].parse(await res.json());
    },
  });
}

export function useTransactions() {
  return useQuery({
    queryKey: [api.transactions.list.path],
    queryFn: async () => {
      const res = await fetch(api.transactions.list.path);
      if (!res.ok) throw new Error("Failed to fetch transactions");
      return api.transactions.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertTransaction & { idempotencyKey?: string }) => {
      // Validate with schema first
      const { idempotencyKey, ...rest } = data;
      const validated = api.transactions.create.input.parse(rest);
      
      const res = await fetch(api.transactions.create.path, {
        method: api.transactions.create.method,
        headers: { 
          "Content-Type": "application/json",
          ...(idempotencyKey ? { "X-Idempotency-Key": idempotencyKey } : {})
        },
        body: JSON.stringify(validated),
      });

      if (!res.ok) {
        if (res.status === 400) {
          const error = api.transactions.create.responses[400].parse(await res.json());
          throw new Error(error.message);
        }
        throw new Error("Failed to create transaction");
      }
      return api.transactions.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.transactions.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.dashboard.getStats.path] });
    },
  });
}

export function useAccounts() {
  return useQuery({
    queryKey: [api.accounts.list.path],
    queryFn: async () => {
      const res = await fetch(api.accounts.list.path);
      if (!res.ok) throw new Error("Failed to fetch accounts");
      return api.accounts.list.responses[200].parse(await res.json());
    },
  });
}
