import { User, Settings, Shield, HelpCircle, LogOut, ChevronRight, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Link } from "wouter";
import { useUser } from "@/hooks/use-user";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Profile() {
  const { logout, user } = useUser();
  const { toast } = useToast();

  return (
    <div className="bg-background px-4 py-5">
      <header className="flex flex-col items-center mb-6 pt-2">
        <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-primary to-accent p-[2px] mb-3 shadow-lg shadow-primary/20">
          <div className="w-full h-full rounded-full bg-background flex items-center justify-center">
            <User className="w-8 h-8 text-foreground" />
          </div>
        </div>
        <h1 data-testid="text-username" className="text-xl font-bold">
          {user ? `${user.firstName} ${user.lastName}` : "Alex Morgan"}
        </h1>
        <p className="text-sm text-muted-foreground">{user?.email || "alex.morgan@example.com"}</p>
        <div className="mt-3 px-3 py-1 bg-primary/10 text-primary text-[10px] font-bold rounded-full uppercase tracking-wider">
          Premium Member
        </div>
      </header>

      <div className="space-y-5">
        <Section title="General">
          {user?.isAdmin && (
            <Link href="/admin">
              <ProfileItem icon={Shield} label="Admin Dashboard" />
            </Link>
          )}
          <Link href="/account-settings">
            <ProfileItem icon={Settings} label="Account Settings" />
          </Link>
          <ProfileItem icon={Bell} label="Notifications">
            <Switch 
              checked={!!user?.pushToken} 
              onCheckedChange={async (checked) => {
                if (checked) {
                  try {
                    // Check if browser supports notifications
                    if (!("Notification" in window)) {
                      toast({ title: "Error", description: "Notifications not supported in this browser", variant: "destructive" });
                      return;
                    }

                    const permission = await Notification.requestPermission();
                    if (permission === 'granted') {
                      // In a real app, you'd use a service worker to get a real push token
                      // For now, we generate a unique persistent identifier for this browser/user session
                      const token = "push-v1-" + Math.random().toString(36).substring(2) + Date.now().toString(36);
                      const response = await apiRequest("POST", "/api/notifications/token", { token });
                      if (!response.ok) {
                        throw new Error("Failed to save token");
                      }
                      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
                      toast({ title: "Notifications Enabled", description: "You will now receive alerts for account activity" });
                    } else if (permission === 'denied') {
                      toast({ title: "Permission Denied", description: "Please enable notifications in your browser settings", variant: "destructive" });
                    }
                  } catch (e) {
                    toast({ title: "Error", description: "Failed to enable notifications", variant: "destructive" });
                  }
                } else {
                  try {
                    await apiRequest("POST", "/api/notifications/token", { token: null });
                    queryClient.invalidateQueries({ queryKey: ["/api/user"] });
                    toast({ title: "Notifications Disabled" });
                  } catch (e) {
                    toast({ title: "Error", description: "Failed to disable notifications", variant: "destructive" });
                  }
                }
              }}
              data-testid="switch-notifications" 
            />
          </ProfileItem>
          <Link href="/privacy-security">
            <ProfileItem icon={Shield} label="Privacy & Security" />
          </Link>
        </Section>

        <Section title="Support">
          <ProfileItem icon={HelpCircle} label="Help & Support" />
        </Section>

        <Button 
          data-testid="button-logout"
          variant="ghost" 
          className="w-full h-12 rounded-xl text-destructive hover:text-destructive hover:bg-destructive/10 font-semibold justify-start px-4 gap-3"
          onClick={() => logout()}
        >
          <LogOut className="w-5 h-5" />
          Log Out
        </Button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-1">{title}</h3>
      <div className="bg-card rounded-xl border border-border/50 overflow-hidden divide-y divide-border/30">
        {children}
      </div>
    </div>
  );
}

function ProfileItem({ icon: Icon, label, children }: { icon: any, label: string, children?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between p-3.5 gap-3 cursor-pointer active:bg-secondary/50 transition-colors">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-secondary text-foreground">
          <Icon className="w-4 h-4" />
        </div>
        <span className="font-medium text-sm">{label}</span>
      </div>
      {children || <ChevronRight className="w-4 h-4 text-muted-foreground" />}
    </div>
  );
}
