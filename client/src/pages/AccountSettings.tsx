import { useState } from "react";
import { useUser } from "@/hooks/use-user";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ArrowLeft, User, Bell, Shield, Palette, ChevronRight } from "lucide-react";
import { useLocation } from "wouter";
import type { UserSettings } from "@shared/schema";

export default function AccountSettings() {
  const { user } = useUser();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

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
    <div className="bg-background px-4 py-6 pb-24 space-y-6">
      <header className="flex items-center gap-3">
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => setLocation("/profile")}
          className="rounded-full"
          data-testid="button-back"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Settings</h1>
          <p className="text-xs text-muted-foreground">Manage your account preferences</p>
        </div>
      </header>

      <div className="space-y-5">
        <Section title="Profile Info">
          <div className="p-4 space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Bio</Label>
              <Textarea 
                placeholder="Tell us a bit about yourself"
                defaultValue={user?.bio || ""}
                onBlur={(e) => profileMutation.mutate({ bio: e.target.value })}
                className="min-h-[100px] rounded-xl bg-muted/30 border-border/50 focus-visible:ring-primary/20 resize-none"
                data-testid="textarea-bio"
              />
            </div>
          </div>
        </Section>

        <Section title="Appearance">
          <SettingsItem icon={Palette} label="Theme">
            <Select 
              value={settings?.theme || "light"} 
              onValueChange={(val) => settingsMutation.mutate({ theme: val })}
            >
              <SelectTrigger className="w-[100px] h-8 text-xs rounded-lg border-border/50 bg-muted/30" data-testid="select-theme">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
              </SelectContent>
            </Select>
          </SettingsItem>
        </Section>

        <Section title="Notifications">
          <SettingsItem icon={Bell} label="Email Notifications">
            <Switch 
              checked={settings?.emailNotifications}
              onCheckedChange={(val) => settingsMutation.mutate({ emailNotifications: val })}
              data-testid="switch-email-notifications"
            />
          </SettingsItem>
        </Section>

        <Section title="Security">
          <SettingsItem icon={Shield} label="Two-Factor Auth">
            <Switch 
              checked={user?.twoFactorEnabled}
              onCheckedChange={(val) => profileMutation.mutate({ twoFactorEnabled: val })}
              data-testid="switch-2fa"
            />
          </SettingsItem>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest px-1">{title}</h3>
      <div className="bg-card rounded-2xl border border-border/50 overflow-hidden divide-y divide-border/30 shadow-sm">
        {children}
      </div>
    </div>
  );
}

function SettingsItem({ icon: Icon, label, children }: { icon: any, label: string, children?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between p-4 gap-3">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-secondary text-foreground shadow-sm border border-border/10">
          <Icon className="w-4 h-4" />
        </div>
        <span className="font-semibold text-sm">{label}</span>
      </div>
      {children || <ChevronRight className="w-4 h-4 text-muted-foreground" />}
    </div>
  );
}
