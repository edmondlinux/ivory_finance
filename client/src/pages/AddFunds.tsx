import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Loader2, CheckCircle2, Plus, CreditCard, Banknote, Smartphone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";

const addFundsSchema = z.object({
  amount: z.string().min(1, "Amount is required").refine(
    (val) => Number(val) > 0,
    "Amount must be greater than 0"
  ),
});

interface UserSettings {
  minDepositToActivate: string;
  totalDeposited: string;
  withdrawalEnabled: boolean;
  minWithdrawalAmount: string;
}

export default function AddFunds() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [addedAmount, setAddedAmount] = useState("");

  const { data: settings } = useQuery<UserSettings>({
    queryKey: ["/api/user-settings"],
  });

  const form = useForm<z.infer<typeof addFundsSchema>>({
    resolver: zodResolver(addFundsSchema),
    defaultValues: { amount: "" },
  });

  const onSubmit = async (data: z.infer<typeof addFundsSchema>) => {
    setIsSubmitting(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      const res = await apiRequest("POST", "/api/add-funds", { amount: data.amount }, {
        "X-Idempotency-Key": idempotencyKey
      });
      if (res.ok) {
        setAddedAmount(data.amount);
        setSuccess(true);
        queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
        queryClient.invalidateQueries({ queryKey: ["/api/user-settings"] });
        form.reset();
      } else {
        const err = await res.json();
        throw new Error(err.message);
      }
    } catch (err: any) {
      toast({ title: "Failed to add funds", description: err.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const quickAmounts = ["10", "25", "50", "100", "200", "500"];

  if (success) {
    return (
      <div className="bg-background px-4 py-8 pb-24 space-y-8 animate-in fade-in duration-500">
        <div className="flex flex-col items-center text-center space-y-4">
          <motion.div 
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="w-20 h-20 bg-green-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-green-500/20"
          >
            <CheckCircle2 className="w-10 h-10" />
          </motion.div>
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight">Funds Added!</h2>
            <p className="text-muted-foreground text-sm">Your account has been credited</p>
          </div>
        </div>

        <Card className="border border-border/50 bg-card rounded-2xl overflow-hidden shadow-sm">
          <CardContent className="p-0">
            <div className="bg-muted/30 p-6 text-center space-y-1">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em]">Amount Added</p>
              <h3 className="text-4xl font-bold tracking-tighter">£{Number(addedAmount).toFixed(2)}</h3>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Date</span>
                <span className="font-medium">
                  {new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Status</span>
                <span className="font-medium text-green-600">Completed</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Button 
            variant="outline" 
            onClick={() => setSuccess(false)}
            className="h-12 rounded-xl font-semibold"
            data-testid="button-add-more"
          >
            Add More
          </Button>
          <Button 
            onClick={() => setLocation("/")} 
            className="h-12 rounded-xl font-bold no-default-hover-elevate no-default-active-elevate"
            data-testid="button-done"
          >
            Done
          </Button>
        </div>
      </div>
    );
  }

  const totalDeposited = Number(settings?.totalDeposited || 0);
  const minRequired = Number(settings?.minDepositToActivate || 50);
  const remaining = Math.max(0, minRequired - totalDeposited);
  const progressPercent = Math.min(100, (totalDeposited / minRequired) * 100);

  return (
    <div className="bg-background px-4 py-6 pb-24 space-y-6">
      <header className="flex items-center gap-3">
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => setLocation("/")}
          className="rounded-full"
          data-testid="button-back"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Add Funds</h1>
          <p className="text-xs text-muted-foreground">Top up your account</p>
        </div>
      </header>

      {!settings?.withdrawalEnabled && (
        <Card className="border border-primary/20 bg-primary/5">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5 text-primary" />
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-sm">Activate Withdrawals</h3>
                <p className="text-xs text-muted-foreground">
                  Deposit £{remaining.toFixed(0)} more to unlock withdrawals
                </p>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-medium">£{totalDeposited.toFixed(0)} / £{minRequired.toFixed(0)}</span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="flex flex-col items-center justify-center space-y-2 py-6">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-[0.2em]">Enter Amount</p>
          <div className="flex items-center justify-center">
            <span className="text-3xl font-bold text-muted-foreground/40 mr-1.5">£</span>
            <Input
              {...form.register("amount")}
              type="number"
              placeholder="0.00"
              className="h-16 text-5xl font-bold text-center border-none bg-transparent focus-visible:ring-0 placeholder:text-muted-foreground/10 w-48 px-0 tracking-tighter"
              data-testid="input-amount"
            />
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest px-1">Quick Select</p>
          <div className="grid grid-cols-3 gap-2">
            {quickAmounts.map((amount) => (
              <Button
                key={amount}
                type="button"
                variant="outline"
                onClick={() => form.setValue("amount", amount)}
                className="h-11 rounded-xl font-semibold text-sm"
                data-testid={`button-quick-${amount}`}
              >
                £{amount}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest px-1">Payment Method</p>
          <div className="space-y-2">
            <Card className="border border-primary bg-primary/5 cursor-pointer">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <CreditCard className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-sm">Debit/Credit Card</p>
                  <p className="text-xs text-muted-foreground">Instant transfer</p>
                </div>
                <div className="w-5 h-5 rounded-full border-2 border-primary bg-primary flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-white" />
                </div>
              </CardContent>
            </Card>
            <Card className="border border-border/50 cursor-pointer opacity-50">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 bg-muted rounded-xl flex items-center justify-center">
                  <Smartphone className="w-5 h-5 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-sm">Apple Pay</p>
                  <p className="text-xs text-muted-foreground">Coming soon</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <Button 
          type="submit" 
          className="w-full h-12 rounded-xl text-sm font-bold no-default-hover-elevate no-default-active-elevate" 
          disabled={isSubmitting}
          data-testid="button-add-funds"
        >
          {isSubmitting ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <Plus className="w-4 h-4 mr-2" />
              Add Funds
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
