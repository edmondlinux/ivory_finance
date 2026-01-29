import { useState } from "react";
import { useUser } from "@/hooks/use-user";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ChevronLeft, Search, Send, Clock, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import type { MoneyRequest } from "@shared/schema";

export default function RequestFunds() {
  const { user } = useUser();
  const { toast } = useToast();
  const [recipientUsername, setRecipientUsername] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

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
      toast({ title: "Request Sent", description: `You've requested £${amount} from ${recipientUsername}` });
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
      case "pending": return <Clock className="h-4 w-4 text-yellow-500" />;
      case "accepted": return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "rejected": return <XCircle className="h-4 w-4 text-red-500" />;
      case "cancelled": return <AlertCircle className="h-4 w-4 text-gray-500" />;
      default: return null;
    }
  };

  return (
    <div className="p-4 space-y-6 pb-24">
      <div className="flex items-center gap-2 mb-2">
        <Link href="/">
          <Button variant="ghost" size="icon" className="h-8 w-8" data-testid="button-back">
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">Request Funds</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Send a Request</CardTitle>
          <CardDescription>Ask for money from another Ivory user</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Recipient Username</Label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input 
                  className="pl-9"
                  placeholder="Enter username" 
                  value={recipientUsername}
                  onChange={(e) => setRecipientUsername(e.target.value)}
                  data-testid="input-recipient"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Amount (£)</Label>
              <Input 
                type="number" 
                placeholder="0.00" 
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                data-testid="input-amount"
              />
            </div>
            <div className="space-y-2">
              <Label>Note (Optional)</Label>
              <Textarea 
                placeholder="What is this for?" 
                value={note}
                onChange={(e) => setNote(e.target.value)}
                data-testid="textarea-note"
              />
            </div>
            <Button 
              type="submit" 
              className="w-full" 
              disabled={requestMutation.isPending}
              data-testid="button-submit-request"
            >
              {requestMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Send Request
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Recent Requests</h2>
        {requestsLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : requests?.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">No requests found</p>
        ) : (
          <div className="space-y-3">
            {requests?.map((req) => {
              const isRequester = req.requesterId === user?.id;
              return (
                <Card key={req.id} className="hover-elevate">
                  <CardContent className="p-4 flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">
                        {isRequester ? `Requested from recipient #${req.recipientId}` : `Request from user #${req.requesterId}`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(req.createdAt), "MMM d, h:mm a")}
                      </p>
                      {req.note && <p className="text-sm mt-1 text-muted-foreground italic truncate">"{req.note}"</p>}
                    </div>
                    <div className="text-right flex flex-col items-end gap-2">
                      <p className="font-bold text-lg">£{req.amount}</p>
                      <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-secondary text-[10px] font-medium uppercase">
                        {getStatusIcon(req.status)}
                        {req.status}
                      </div>
                      {req.status === "pending" && !isRequester && (
                        <div className="flex gap-2 mt-1">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="h-7 text-[10px]"
                            onClick={() => statusMutation.mutate({ id: req.id, status: "accepted" })}
                            data-testid={`button-accept-${req.id}`}
                          >
                            Accept
                          </Button>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="h-7 text-[10px] text-destructive"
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
                          className="h-7 text-[10px] mt-1"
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
