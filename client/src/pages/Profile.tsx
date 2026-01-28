import { User, Settings, Shield, HelpCircle, LogOut, ChevronRight, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Link } from "wouter";
import { useUser } from "@/hooks/use-user";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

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
              checked={!!user?.pushSubscription} 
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
                      const registration = await navigator.serviceWorker.ready;
                      
                      // Get VAPID public key from server
                      const vapidResponse = await fetch("/api/notifications/vapid-public-key");
                      const { publicKey } = await vapidResponse.json();
                      
                      const subscription = await registration.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: urlBase64ToUint8Array(publicKey)
                      });

                      const response = await apiRequest("POST", "/api/notifications/subscribe", subscription);
                      if (!response.ok) {
                        throw new Error("Failed to save subscription");
                      }
                      
                      // Also update the simple token for UI state
                      await apiRequest("POST", "/api/notifications/token", { token: subscription.endpoint });
                      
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
                    await apiRequest("POST", "/api/notifications/subscribe", null);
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
