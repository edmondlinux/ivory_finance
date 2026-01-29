import { useState, useEffect } from "react";
import { useUser } from "@/hooks/use-user";
import { useLocation } from "wouter";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { insertUserSchema, type InsertUser } from "@shared/schema";
import { z } from "zod";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { User, Mail, Phone, MapPin, Lock, Globe, ArrowLeft, Search, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const COUNTRIES = [
  "United Kingdom", "United States", "Canada", "Australia", "Germany", 
  "France", "Ireland", "Netherlands", "Norway", "Sweden", "Switzerland",
  "Japan", "Singapore", "United Arab Emirates", "South Africa"
];

export default function AuthPage() {
  const [, setLocation] = useLocation();
  const { user, login, register } = useUser();
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");

  if (user) {
    setLocation("/");
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans selection:bg-primary/10">
      <div className="flex-1 flex flex-col max-w-md w-full mx-auto px-6 pt-12 pb-8">
        <header className="mb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary mb-6 shadow-lg shadow-primary/20"
          >
            <Lock className="w-8 h-8 text-primary-foreground" />
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-3xl font-bold tracking-tight mb-2"
          >
            Ivory Finance
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-muted-foreground text-sm"
          >
            Premium Digital Banking
          </motion.p>
        </header>

        <div className="flex-1 flex flex-col justify-center">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
            <TabsList className="grid w-full grid-cols-2 h-12 bg-muted/50 p-1 rounded-xl mb-8">
              <TabsTrigger value="login" className="rounded-lg text-sm font-medium transition-all data-[state=active]:bg-background data-[state=active]:shadow-sm">
                Login
              </TabsTrigger>
              <TabsTrigger value="register" className="rounded-lg text-sm font-medium transition-all data-[state=active]:bg-background data-[state=active]:shadow-sm">
                Sign Up
              </TabsTrigger>
            </TabsList>
            
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <TabsContent value="login" className="mt-0 outline-none">
                  <LoginForm onSubmit={login} />
                </TabsContent>
                
                <TabsContent value="register" className="mt-0 outline-none">
                  <RegisterForm onSubmit={register} />
                </TabsContent>
              </motion.div>
            </AnimatePresence>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function LoginForm({ onSubmit }: { onSubmit: (data: any) => Promise<any> }) {
  const { toast } = useToast();
  const loginSchema = z.object({
    username: z.string().min(1, "Username is required"),
    password: z.string().min(1, "Password is required"),
  });

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" }
  });

  const handleSubmit = async (data: any) => {
    try {
      const result = await onSubmit(data);
      if (!result.ok) {
        let errorText = await result.text();
        try {
          const errorJson = JSON.parse(errorText);
          if (errorJson.message) {
            errorText = errorJson.message;
          }
        } catch (e) {
          // Fallback to raw text if not JSON
        }
        toast({ variant: "destructive", title: "Login Failed", description: errorText });
      }
    } catch (error: any) {
      toast({ variant: "destructive", title: "Login Failed", description: error.message });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <div className="space-y-4">
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Username</FormLabel>
                <FormControl>
                  <div className="group relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/50 transition-colors group-focus-within:text-primary" />
                    <Input className="h-14 pl-12 bg-muted/30 border-none rounded-2xl focus-visible:ring-2 focus-visible:ring-primary/20" placeholder="Enter username" {...field} />
                  </div>
                </FormControl>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Password</FormLabel>
                <FormControl>
                  <div className="group relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/50 transition-colors group-focus-within:text-primary" />
                    <Input className="h-14 pl-12 bg-muted/30 border-none rounded-2xl focus-visible:ring-2 focus-visible:ring-primary/20" type="password" placeholder="••••••••" {...field} />
                  </div>
                </FormControl>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
        </div>
        <Button type="submit" className="w-full h-14 rounded-2xl text-base font-bold shadow-lg shadow-primary/20 active:scale-[0.98] transition-transform" disabled={form.formState.isSubmitting}>
          Sign In
        </Button>
      </form>
    </Form>
  );
}

function RegisterForm({ onSubmit }: { onSubmit: (data: InsertUser) => Promise<any> }) {
  const [step, setStep] = useState(1);
  const [addressSuggestions, setAddressSuggestions] = useState<string[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const { toast } = useToast();
  
  const form = useForm<InsertUser>({
    resolver: zodResolver(insertUserSchema),
    mode: "onChange",
    defaultValues: {
      username: "", password: "", confirmPassword: "", email: "", phone: "",
      firstName: "", lastName: "", middleName: "",
      country: "United Kingdom", address: "",
    },
  });

  const addressValue = form.watch("address");

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (addressValue.length > 3 && !MOCK_ADDRESSES_SET.has(addressValue)) {
        setIsSearchingAddress(true);
        try {
          const response = await fetch(`https://photon.komoot.io/api?q=${encodeURIComponent(addressValue)}&limit=5`);
          const data = await response.json();
          const suggestions = data.features.map((f: any) => {
            const p = f.properties;
            return [p.name, p.street, p.city, p.postcode, p.country].filter(Boolean).join(", ");
          });
          setAddressSuggestions(suggestions);
        } catch (error) {
          console.error("Address fetch error:", error);
        } finally {
          setIsSearchingAddress(false);
        }
      } else {
        setAddressSuggestions([]);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [addressValue]);

  const MOCK_ADDRESSES_SET = new Set();

  const nextStep = async () => {
    let fields: any[] = [];
    if (step === 1) fields = ["firstName", "lastName", "middleName"];
    if (step === 2) fields = ["phone", "email", "address", "country"];
    if (step === 3) fields = ["username"];
    
    const isValid = await form.trigger(fields as any);
    if (isValid) setStep(s => s + 1);
  };

  const prevStep = () => setStep(s => s - 1);

  const handleSubmit = async (data: InsertUser) => {
    try {
      const result = await onSubmit(data);
      if (result.ok) {
        toast({ title: "Welcome!", description: "Account created successfully" });
      } else {
        const errorText = await result.text();
        toast({ variant: "destructive", title: "Error", description: errorText });
      }
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    }
  };

  return (
    <Form {...form}>
      <div className="mb-10 relative h-1 bg-muted/50 rounded-full overflow-hidden">
        <motion.div 
          className="absolute inset-y-0 left-0 bg-primary"
          initial={{ width: "25%" }}
          animate={{ width: `${step * 25}%` }}
        />
      </div>

      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            {step === 1 && (
              <>
                <FormField control={form.control} name="firstName" render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">First Name</FormLabel>
                    <FormControl><Input className="h-14 bg-muted/30 border-none rounded-2xl" placeholder="John" {...field} /></FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )} />
                <FormField control={form.control} name="middleName" render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Middle Name (Optional)</FormLabel>
                    <FormControl><Input className="h-14 bg-muted/30 border-none rounded-2xl" placeholder="Quincy" {...field} value={field.value || ""} /></FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )} />
                <FormField control={form.control} name="lastName" render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Last Name</FormLabel>
                    <FormControl><Input className="h-14 bg-muted/30 border-none rounded-2xl" placeholder="Doe" {...field} /></FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )} />
              </>
            )}

            {step === 2 && (
              <>
                <FormField control={form.control} name="phone" render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Phone</FormLabel>
                    <FormControl><Input className="h-14 bg-muted/30 border-none rounded-2xl" placeholder="+44 7700 900000" {...field} /></FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )} />
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Email</FormLabel>
                    <FormControl><Input className="h-14 bg-muted/30 border-none rounded-2xl" type="email" placeholder="john@example.com" {...field} /></FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )} />
                <FormField control={form.control} name="country" render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Country</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-14 bg-muted/30 border-none rounded-2xl px-4">
                          <SelectValue placeholder="Select Country" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-2xl">
                        {COUNTRIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )} />
                <FormField control={form.control} name="address" render={({ field }) => (
                  <FormItem className="space-y-1.5 relative">
                    <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Address Autocomplete</FormLabel>
                    <FormControl>
                      <div className="relative group">
                        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/50 transition-colors group-focus-within:text-primary" />
                        <Input className="h-14 pl-12 bg-muted/30 border-none rounded-2xl pr-10" placeholder="Start typing address..." {...field} />
                        {isSearchingAddress && (
                          <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-primary animate-spin" />
                        )}
                      </div>
                    </FormControl>
                    {addressSuggestions.length > 0 && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="absolute z-50 w-full bg-background border rounded-2xl mt-2 shadow-2xl max-h-60 overflow-auto py-2"
                      >
                        {addressSuggestions.map((suggestion, idx) => (
                          <div
                            key={idx}
                            className="px-4 py-3 hover:bg-primary/5 cursor-pointer text-sm transition-colors border-b border-muted/30 last:border-0"
                            onClick={() => {
                              MOCK_ADDRESSES_SET.add(suggestion);
                              form.setValue("address", suggestion);
                              setAddressSuggestions([]);
                            }}
                          >
                            <div className="flex items-start gap-3">
                              <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground/50 shrink-0" />
                              <span className="line-clamp-2">{suggestion}</span>
                            </div>
                          </div>
                        ))}
                      </motion.div>
                    )}
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )} />
              </>
            )}

            {step === 3 && (
              <FormField control={form.control} name="username" render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Username</FormLabel>
                  <FormControl><Input className="h-14 bg-muted/30 border-none rounded-2xl" placeholder="johndoe" {...field} /></FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )} />
            )}

            {step === 4 && (
              <>
                <FormField control={form.control} name="password" render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Password</FormLabel>
                    <FormControl><Input className="h-14 bg-muted/30 border-none rounded-2xl" type="password" placeholder="••••••••" {...field} /></FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )} />
                <FormField control={form.control} name="confirmPassword" render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Confirm Password</FormLabel>
                    <FormControl><Input className="h-14 bg-muted/30 border-none rounded-2xl" type="password" placeholder="••••••••" {...field} /></FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )} />
              </>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="flex gap-4 pt-4">
          {step > 1 && (
            <Button type="button" variant="outline" onClick={prevStep} className="h-14 rounded-2xl border-none bg-muted/50 hover:bg-muted active:scale-[0.98] transition-all">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          {step < 4 ? (
            <Button type="button" onClick={nextStep} className="flex-1 h-14 rounded-2xl text-base font-bold shadow-lg shadow-primary/20 active:scale-[0.98] transition-transform">
              Continue
            </Button>
          ) : (
            <Button type="submit" className="flex-1 h-14 rounded-2xl text-base font-bold shadow-lg shadow-primary/20 active:scale-[0.98] transition-transform" disabled={form.formState.isSubmitting}>
              Get Started
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}
