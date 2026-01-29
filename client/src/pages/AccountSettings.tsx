import { useState } from "react";
import { useUser } from "@/hooks/use-user";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ChevronLeft, User, Bell, Shield, Palette } from "lucide-react";
import { Link } from "wouter";
import type { UserSettings } from "@shared/schema";

export default function AccountSettings() {
  const { user } = useUser();
  const { toast } = useToast();

  const { data: settings, isLoading: settingsLoading } = useQuery<UserSettings>({
    queryKey: ["/api/user-settings"],
    initialData: {
      id: 0,
      userId: user?.id || 0,
      minDepositToActivate: "50",
      minWithdrawalAmount: "50",
      totalDeposited: "0",
      withdrawalEnabled: false,
      theme: "light",
      emailNotifications: true,
    } as UserSettings,
  });

  const profileMutation = useMutation({
    mutationFn: async (updates: any) => {
      const res = await apiRequest("PATCH", "/api/user/profile", updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({ title: "Profile updated", description: "Your changes have been saved." });
    },
  });

  const settingsMutation = useMutation({
    mutationFn: async (updates: any) => {
      const res = await apiRequest("PATCH", "/api/user-settings", updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user-settings"] });
      toast({ title: "Settings updated", description: "Your preferences have been saved." });
    },
  });

  if (settingsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6 pb-24">
      <div className="flex items-center gap-2 mb-2">
        <Link href="/profile">
          <Button variant="ghost" size="icon" className="h-8 w-8" data-testid="button-back">
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">Settings</h1>
      </div>

      {/* Profile Section */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <User className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Profile Info</CardTitle>
            <CardDescription>Update your public information</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Bio</Label>
            <Textarea 
              placeholder="Tell us a bit about yourself"
              defaultValue={user?.bio || ""}
              onBlur={(e) => profileMutation.mutate({ bio: e.target.value })}
              data-testid="textarea-bio"
            />
          </div>
        </CardContent>
      </Card>

      {/* Preferences Section */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Palette className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Appearance</CardTitle>
            <CardDescription>Customize your app experience</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Theme</Label>
            <Select 
              value={settings?.theme || "light"} 
              onValueChange={(val) => settingsMutation.mutate({ theme: val })}
            >
              <SelectTrigger className="w-[120px]" data-testid="select-theme">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Notifications Section */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Bell className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Notifications</CardTitle>
            <CardDescription>Manage how you receive updates</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <Label>Email Notifications</Label>
            <Switch 
              checked={settings?.emailNotifications}
              onCheckedChange={(val) => settingsMutation.mutate({ emailNotifications: val })}
              data-testid="switch-email-notifications"
            />
          </div>
        </CardContent>
      </Card>

      {/* Security Section */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Shield className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Security</CardTitle>
            <CardDescription>Protect your account</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <Label>Two-Factor Authentication</Label>
            <Switch 
              checked={user?.twoFactorEnabled}
              onCheckedChange={(val) => profileMutation.mutate({ twoFactorEnabled: val })}
              data-testid="switch-2fa"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
