import { useState } from "react";
import { useUser } from "@/hooks/use-user";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ArrowLeft, Search, Send, Clock, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { useLocation } from "wouter";
import { format } from "date-fns";
import type { MoneyRequest } from "@shared/schema";
import { motion } from "framer-motion";

export default function RequestFunds() {
  const { user } = useUser();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [recipientUsername, setRecipientUsername] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [success, setSuccess] = useState(false);

  const { data: requests, isLoading: requestsLoading } = useQuery<MoneyRequest[]>({
    queryKey: ["/api/money-requests"],
  });

  const requestMutation = useMutation({
    mutationFn: async (data: { recipientUsername: string; amount: string; note: string }) => {
      const res = await apiRequest("POST", "/api/money-requests", data);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to send request");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/money-requests"] });
      setSuccess(true);
      setRecipientUsername("");
      setAmount("");
      setNote("");
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest("PATCH", `/api/money-requests/${id}/status`, { status });
      if (!res.ok) throw new Error("Failed to update status");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/money-requests"] });
      toast({ title: "Status Updated" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientUsername || !amount) return;
    requestMutation.mutate({ recipientUsername, amount, note });
  };

  

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending": return <Clock className="h-3 w-3 text-yellow-500" />;
      case "accepted": return <CheckCircle2 className="h-3 w-3 text-green-500" />;
      case "rejected": return <XCircle className="h-3 w-3 text-red-500" />;
      case "cancelled": return <AlertCircle className="h-3 w-3 text-gray-500" />;
      default: return null;
    }
  };

  if (success) {
    return (
      <div className="bg-background px-4 py-8 pb-24 space-y-8 animate-in fade-in duration-500">
        <div className="flex flex-col items-center text-center space-y-4">
          <motion.div 
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="w-20 h-20 bg-primary text-primary-foreground rounded-full flex items-center justify-center shadow-lg shadow-primary/20"
          >
            <CheckCircle2 className="w-10 h-10" />
          </motion.div>
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight">Request Sent!</h2>
            <p className="text-muted-foreground text-sm">Your request has been delivered</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button 
            variant="outline" 
            onClick={() => setSuccess(false)}
            className="h-12 rounded-xl font-semibold"
            data-testid="button-request-more"
          >
            Request More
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
          <h1 className="text-xl font-bold tracking-tight text-foreground">Request Funds</h1>
          <p className="text-xs text-muted-foreground">Ask for money from others</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest px-1">Recipient</p>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                className="h-12 pl-10 rounded-xl bg-card border-border/50 focus-visible:ring-primary/20"
                placeholder="Enter username" 
                value={recipientUsername}
                onChange={(e) => setRecipientUsername(e.target.value)}
                data-testid="input-recipient"
              />
            </div>
          </div>

          <div className="flex flex-col items-center justify-center space-y-2 py-4">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-[0.2em]">Enter Amount</p>
            <div className="flex items-center justify-center">
              <span className="text-3xl font-bold text-muted-foreground/40 mr-1.5">£</span>
              <Input
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-16 text-5xl font-bold text-center border-none bg-transparent focus-visible:ring-0 placeholder:text-muted-foreground/10 w-48 px-0 tracking-tighter"
                data-testid="input-amount"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest px-1">Note (Optional)</p>
            <Textarea 
              className="min-h-[100px] rounded-xl bg-card border-border/50 focus-visible:ring-primary/20 resize-none"
              placeholder="What is this for?" 
              value={note}
              onChange={(e) => setNote(e.target.value)}
              data-testid="textarea-note"
            />
          </div>
        </div>

        <Button 
          type="submit" 
          className="w-full h-12 rounded-xl text-sm font-bold no-default-hover-elevate no-default-active-elevate" 
          disabled={requestMutation.isPending}
          data-testid="button-submit-request"
        >
          {requestMutation.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <Send className="w-4 h-4 mr-2" />
              Send Request
            </>
          )}
        </Button>
      </form>

      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-widest">Recent Requests</h2>
        </div>
        
        {requestsLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : requests?.length === 0 ? (
          <div className="bg-card rounded-2xl p-8 text-center border border-dashed border-border/50">
            <p className="text-sm text-muted-foreground">No recent requests</p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests?.map((req) => {
              const isRequester = req.requesterId === user?.id;
              return (
                <Card key={req.id} className="border border-border/50 bg-card rounded-2xl overflow-hidden hover-elevate shadow-sm">
                  <CardContent className="p-4 flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {isRequester ? `Requested from #${req.recipientId}` : `Request from #${req.requesterId}`}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {format(new Date(req.createdAt), "MMM d, h:mm a")}
                      </p>
                      {req.note && <p className="text-xs mt-1 text-muted-foreground italic truncate">"{req.note}"</p>}
                    </div>
                    <div className="text-right flex flex-col items-end gap-1.5">
                      <p className="font-bold text-base">£{Number(req.amount).toFixed(2)}</p>
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary text-[10px] font-bold uppercase tracking-wider">
                        {getStatusIcon(req.status)}
                        <span className="text-[9px]">{req.status}</span>
                      </div>
                      
                      {req.status === "pending" && !isRequester && (
                        <div className="flex gap-2 mt-1">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="h-7 text-[10px] px-3 rounded-lg font-bold"
                            onClick={() => statusMutation.mutate({ id: req.id, status: "accepted" })}
                            data-testid={`button-accept-${req.id}`}
                          >
                            Accept
                          </Button>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="h-7 text-[10px] px-3 rounded-lg font-bold text-destructive"
                            onClick={() => statusMutation.mutate({ id: req.id, status: "rejected" })}
                            data-testid={`button-reject-${req.id}`}
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                      
                      {req.status === "pending" && isRequester && (
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-7 text-[10px] px-3 rounded-lg font-bold mt-1"
                          onClick={() => statusMutation.mutate({ id: req.id, status: "cancelled" })}
                          data-testid={`button-cancel-${req.id}`}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
