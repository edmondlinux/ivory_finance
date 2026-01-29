import { useTransactions } from "@/hooks/use-banking";
import { ShoppingBag, Coffee, Car, ArrowUpRight, ArrowDownLeft, Wallet, AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

import { useTransactions, useReverseTransaction } from "@/hooks/use-banking";
import { ShoppingBag, Coffee, Car, ArrowUpRight, ArrowDownLeft, Wallet, AlertCircle, RotateCcw, Info } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

const ICONS: Record<string, any> = {
  shopping: ShoppingBag,
  food: Coffee,
  transport: Car,
  transfer: RotateCcw,
  income: ArrowDownLeft,
  default: Wallet,
};

function TransactionSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-4 p-3 rounded-xl bg-card border border-border/50">
          <Skeleton className="w-10 h-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

export function TransactionList({ limit }: { limit?: number }) {
  const { data: transactions, isLoading, error } = useTransactions();
  const reverseMutation = useReverseTransaction();
  const { toast } = useToast();
  const [openId, setOpenId] = useState<number | null>(null);

  if (isLoading) return <TransactionSkeleton />;
  
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground bg-destructive/5 rounded-xl border border-destructive/20">
        <AlertCircle className="w-8 h-8 mb-2 text-destructive" />
        <p>Failed to load transactions</p>
      </div>
    );
  }

  if (!transactions?.length) {
    return (
      <div className="text-center py-12 text-muted-foreground bg-secondary/50 rounded-2xl border border-border/50">
        <Wallet className="w-12 h-12 mx-auto mb-3 opacity-20" />
        <p>No transactions yet</p>
      </div>
    );
  }

  const handleReverse = async (id: number) => {
    try {
      await reverseMutation.mutateAsync(id);
      toast({
        title: "Success",
        description: "Transaction reversed successfully",
      });
      setOpenId(null);
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to reverse transaction",
        variant: "destructive",
      });
    }
  };

  const displayTransactions = limit ? transactions.slice(0, limit) : transactions;

  return (
    <div className="space-y-2">
      {displayTransactions.map((tx) => {
        const Icon = ICONS[tx.icon] || ICONS.default;
        const isCredit = tx.type === 'credit';
        const isPending = tx.status === 'pending';
        const isRefunded = tx.status === 'refunded';
        
        return (
          <Dialog key={tx.id} open={openId === tx.id} onOpenChange={(open) => setOpenId(open ? tx.id : null)}>
            <DialogTrigger asChild>
              <div 
                data-testid={`transaction-${tx.id}`}
                className="flex items-center justify-between p-3 rounded-xl bg-card border border-border/30 active:scale-[0.99] transition-transform duration-150 cursor-pointer hover:bg-accent/5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-2 rounded-full shrink-0 ${isCredit ? 'bg-green-500/10 text-green-600' : 'bg-secondary text-foreground'}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-medium text-sm text-foreground truncate">{tx.title}</h4>
                    <p className="text-[11px] text-muted-foreground">
                      {format(new Date(tx.date), 'MMM d, h:mm a')}
                      {isPending && <span className="ml-2 text-yellow-600 font-medium">Pending</span>}
                      {isRefunded && <span className="ml-2 text-destructive font-medium">Refunded</span>}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`font-semibold text-sm shrink-0 ${isCredit ? 'text-green-600' : 'text-foreground'}`}>
                    {isCredit ? '+' : '-'}£{Math.abs(Number(tx.amount)).toFixed(2)}
                  </div>
                </div>
              </div>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Transaction Details</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-sm text-muted-foreground">Title</span>
                  <span className="text-sm font-medium">{tx.title}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-sm text-muted-foreground">Amount</span>
                  <span className={`text-sm font-bold ${isCredit ? 'text-green-600' : 'text-foreground'}`}>
                    {isCredit ? '+' : '-'}£{Math.abs(Number(tx.amount)).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-sm text-muted-foreground">Date</span>
                  <span className="text-sm font-medium">{format(new Date(tx.date), 'PPPP p')}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-sm text-muted-foreground">Category</span>
                  <span className="text-sm font-medium capitalize">{tx.category}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-sm text-muted-foreground">Status</span>
                  <span className={`text-sm font-medium capitalize ${isPending ? 'text-yellow-600' : isRefunded ? 'text-destructive' : 'text-green-600'}`}>
                    {tx.status}
                  </span>
                </div>
                {tx.recipientCredential && (
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="text-sm text-muted-foreground">Recipient</span>
                    <span className="text-sm font-medium">{tx.recipientCredential}</span>
                  </div>
                )}
                
                {isPending && tx.category === 'transfer' && (
                  <div className="bg-yellow-50 dark:bg-yellow-900/20 p-3 rounded-lg flex gap-3 border border-yellow-200 dark:border-yellow-900/30">
                    <Info className="w-5 h-5 text-yellow-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-yellow-700 dark:text-yellow-400">
                      <p className="font-semibold mb-1">Reversal Possible</p>
                      <p>This recipient hasn't opened an account yet. You can reverse this transaction to get your funds back immediately.</p>
                      <Button 
                        size="sm" 
                        variant="destructive" 
                        className="mt-2 w-full"
                        onClick={() => handleReverse(tx.id)}
                        disabled={reverseMutation.isPending}
                      >
                        {reverseMutation.isPending ? "Reversing..." : "Reverse Transaction"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        );
      })}
    </div>
  );
}

function ArrowRightLeft({ className }: { className?: string }) {
  return <ArrowUpRight className={className} />;
}
