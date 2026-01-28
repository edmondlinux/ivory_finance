import { useQuery, useMutation } from "@tanstack/react-query";
import { User, Account } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Send, Save, ArrowLeft, Shield } from "lucide-react";
import { useState } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

type UserWithAccounts = User & { accounts: Account[] };

export default function AdminDashboard() {
  const { toast } = useToast();
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [notifyUserId, setNotifyUserId] = useState<number | null | 'all'>(null);
  const [notification, setNotification] = useState({ title: "", message: "" });

  const { data: users, isLoading } = useQuery<UserWithAccounts[]>({
    queryKey: ["/api/admin/users"],
  });

  const updateBalanceMutation = useMutation({
    mutationFn: async ({ userId, balance }: { userId: number; balance: string }) => {
      await apiRequest("POST", `/api/admin/users/${userId}/balance`, { balance });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "Success", description: "Balance updated successfully" });
      setEditingUserId(null);
    },
  });

  const sendNotifyMutation = useMutation({
    mutationFn: async (data: { userId?: number; title: string; message: string }) => {
      await apiRequest("POST", "/api/admin/notify", data);
    },
    onSuccess: () => {
      toast({ title: "Sent", description: "Notification sent successfully" });
      setNotifyUserId(null);
      setNotification({ title: "", message: "" });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center gap-2">
        <Link href="/profile">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" />
          Admin Dashboard
        </h1>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>User Management</CardTitle>
            <CardDescription>Manage user balances and information</CardDescription>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setNotifyUserId('all')}
            data-testid="button-notify-all"
          >
            <Send className="h-4 w-4 mr-2" />
            Notify All
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email/Phone</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users?.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="font-medium">{u.firstName} {u.lastName}</div>
                      <div className="text-xs text-muted-foreground">@{u.username}</div>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs">{u.email}</div>
                      <div className="text-xs">{u.phone}</div>
                    </TableCell>
                    <TableCell>
                      {editingUserId === u.id ? (
                        <div className="flex items-center gap-2">
                          <Input 
                            className="w-24 h-8 text-xs"
                            defaultValue={u.accounts[0]?.balance || "0"}
                            id={`balance-${u.id}`}
                          />
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-8 w-8"
                            onClick={() => {
                              const input = document.getElementById(`balance-${u.id}`) as HTMLInputElement;
                              updateBalanceMutation.mutate({ userId: u.id, balance: input.value });
                            }}
                          >
                            <Save className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <span className="font-mono text-xs">£{Number(u.accounts[0]?.balance || 0).toFixed(2)}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8"
                          onClick={() => setEditingUserId(editingUserId === u.id ? null : u.id)}
                          data-testid={`button-edit-${u.id}`}
                        >
                          <Save className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-primary"
                          onClick={() => setNotifyUserId(u.id)}
                          data-testid={`button-notify-${u.id}`}
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {(notifyUserId !== null) && (
        <Card className="border-primary/50">
          <CardHeader>
            <CardTitle>Send Notification {notifyUserId === 'all' ? 'to All Users' : ''}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input 
              placeholder="Title" 
              value={notification.title} 
              onChange={e => setNotification({...notification, title: e.target.value})}
              data-testid="input-notify-title"
            />
            <Input 
              placeholder="Message" 
              value={notification.message} 
              onChange={e => setNotification({...notification, message: e.target.value})}
              data-testid="input-notify-message"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setNotifyUserId(null)}>Cancel</Button>
              <Button 
                onClick={() => sendNotifyMutation.mutate({ 
                  userId: notifyUserId === 'all' ? undefined : notifyUserId,
                  ...notification 
                })}
                disabled={!notification.title || !notification.message}
                data-testid="button-send-notify"
              >
                Send
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}