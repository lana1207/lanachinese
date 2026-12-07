"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase, Profile } from "@/lib/supabase";
import AuthForm from "@/components/AuthForm";
import StudentDashboard from "@/components/StudentDashboard";
import TeacherDashboard from "@/components/TeacherDashboard";
import { BookOpen, LogOut, Loader2 } from "lucide-react";

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .single();

    setProfile(data || null);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadProfile();
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      loadProfile();
    });
    return () => listener.subscription.unsubscribe();
  }, [loadProfile]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-rose-600" />
      </div>
    );
  }

  if (!profile) {
    return <AuthForm onAuthSuccess={loadProfile} />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-600 text-white">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900">HanyuClass</div>
              <div className="text-xs text-slate-500">
                {profile.role === "teacher" ? "Trang Giáo viên" : "Trang Học viên"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-medium text-slate-700 sm:inline">
              Xin chào, {profile.full_name}
            </span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main>
        {profile.role === "teacher" ? (
          <TeacherDashboard />
        ) : (
          <StudentDashboard profile={profile} onProfileUpdated={loadProfile} />
        )}
      </main>
    </div>
  );
}
