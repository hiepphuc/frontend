"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Session } from "@supabase/supabase-js";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  setPauseAuthRedirect: (paused: boolean) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [pauseAuthRedirect, setPauseAuthRedirect] = useState(false);

  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (loading || pauseAuthRedirect) return;
    const isAuthPage = pathname === "/auth";

    if (!session && !isAuthPage) {
      router.replace("/auth");
    } else if (session && isAuthPage) {
      router.replace("/");
    }
  }, [loading, session, pathname, pauseAuthRedirect, router]);

  const isAuthPage = pathname === "/auth";
  const shouldBlock =
    loading || (!isAuthPage && !session) || (isAuthPage && session && !pauseAuthRedirect);

  return (
    <AuthContext.Provider value={{ session, loading, setPauseAuthRedirect }}>
      {shouldBlock ? (
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-zinc-500">
          <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
          <p className="text-sm">Đang kiểm tra phiên đăng nhập...</p>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth phải được dùng bên trong AuthProvider");
  }
  return ctx;
}