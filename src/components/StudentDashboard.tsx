"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase, Profile, Lesson, Assignment, Submission, ClassRoom, AssignmentType } from "@/lib/supabase";
import AudioRecorder from "./AudioRecorder";
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileText,
  Volume2,
  Eye,
  EyeOff,
  Upload,
  BarChart3,
  Clock,
  GraduationCap,
  UserCog,
  Copy,
  Camera,
  Image as ImageIcon,
  XCircle,
  Plus,
  Search,
  Check,
  PlayCircle,
  Sparkles,
} from "lucide-react";

function getYoutubeEmbedUrl(url: string) {
  if (!url) return "";
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : "";
}

function getStudentClassIds(profile: Profile): string[] {
  if (profile.class_ids && profile.class_ids.length > 0) return profile.class_ids;
  return profile.class_id ? [profile.class_id] : [];
}

function belongsToClass(itemClassIds: string[] | undefined, itemClassId: string | null, activeClassId: string | null) {
  if (!activeClassId) return false;
  const ids = itemClassIds && itemClassIds.length > 0 ? itemClassIds : itemClassId ? [itemClassId] : [];
  if (ids.length === 0) return true;
  return ids.includes(activeClassId);
}

function speakChinese(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "zh-CN";
    utter.rate = 0.85;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors on unsupported browsers
  }
}

export default function StudentDashboard({
  profile,
  onProfileUpdated,
}: {
  profile: Profile;
  onProfileUpdated: () => void;
}) {
  const [tab, setTab] = useState<"lessons" | "assignments" | "progress" | "account">("lessons");
  const [myClasses, setMyClasses] = useState<ClassRoom[]>([]);
  const [activeClassId, setActiveClassId] = useState<string>("");
  const [showJoinBox, setShowJoinBox] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [joining, setJoining] = useState(false);

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [showPinyin, setShowPinyin] = useState(true);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [lessonSearch, setLessonSearch] = useState("");
  const [reviewedIds, setReviewedIds] = useState<string[]>([]);

  const [assignmentLessonFilter, setAssignmentLessonFilter] = useState<string>("all");
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [reviewAssignmentId, setReviewAssignmentId] = useState<string | null>(null);

  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [essayAnswers, setEssayAnswers] = useState<Record<number, string>>({});
  const [speakingBlobs, setSpeakingBlobs] = useState<Record<number, Blob | null>>({});
  const [speakingFiles, setSpeakingFiles] = useState<Record<number, File | null>>({});
  const [handwritingFile, setHandwritingFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editName, setEditName] = useState(profile.full_name);
  const [newPassword, setNewPassword] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem(`hanyu_reviewed_${profile.id}`);
      if (saved) setReviewedIds(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, [profile.id]);

  const toggleReviewed = (lessonId: string) => {
    setReviewedIds((prev) => {
      const next = prev.includes(lessonId) ? prev.filter((id) => id !== lessonId) : [...prev, lessonId];
      if (typeof window !== "undefined") {
        localStorage.setItem(`hanyu_reviewed_${profile.id}`, JSON.stringify(next));
      }
      return next;
    });
  };

  const enrolledIds = useMemo(() => getStudentClassIds(profile), [profile]);

  const loadData = useCallback(async () => {
    const [{ data: lData }, { data: aData }, { data: sData }, classesRes] = await Promise.all([
      supabase.from("lessons").select("*").order("created_at", { ascending: false }),
      supabase.from("assignments").select("*").order("created_at", { ascending: false }),
      supabase.from("submissions").select("*").eq("student_id", profile.id),
      enrolledIds.length > 0
        ? supabase.from("classes").select("*").in("id", enrolledIds)
        : Promise.resolve({ data: [] as ClassRoom[] }),
    ]);

    const loadedClasses = (classesRes.data || []) as ClassRoom[];
    setMyClasses(loadedClasses);

    const currentClassId =
      activeClassId && loadedClasses.some((c) => c.id === activeClassId)
        ? activeClassId
        : loadedClasses[0]?.id || "";
    if (currentClassId !== activeClassId) {
      setActiveClassId(currentClassId);
    }

    if (lData) setLessons(lData);
    if (aData) setAssignments(aData);
    if (sData) setSubmissions(sData);
  }, [profile.id, enrolledIds, activeClassId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeClass = myClasses.find((c) => c.id === activeClassId) || null;

  const classLessons = useMemo(
    () => lessons.filter((l) => belongsToClass(l.class_ids, l.class_id, activeClassId || null)),
    [lessons, activeClassId]
  );

  const visibleLessons = useMemo(() => {
    const q = lessonSearch.trim().toLowerCase();
    if (!q) return classLessons;
    return classLessons.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        (l.description || "").toLowerCase().includes(q)
    );
  }, [classLessons, lessonSearch]);

  useEffect(() => {
    setSelectedLesson((prev) =>
      prev && classLessons.some((l) => l.id === prev.id) ? prev : classLessons[0] || null
    );
    setActiveAssignment(null);
    setReviewAssignmentId(null);
    setAssignmentLessonFilter("all");
  }, [activeClassId, classLessons]);

  const classAssignments = useMemo(
    () => assignments.filter((a) => belongsToClass(a.class_ids, a.class_id, activeClassId || null)),
    [assignments, activeClassId]
  );

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCodeInput.trim();
    if (!code) return;
    setJoining(true);
    try {
      const { data: cls, error: findErr } = await supabase
        .from("classes")
        .select("*")
        .eq("join_code", code)
        .single();
      if (findErr || !cls) {
        alert("Không tìm thấy mã lớp 6 số này. Bạn kiểm tra lại với giáo viên nhé!");
        return;
      }

      if (enrolledIds.includes(cls.id)) {
        setActiveClassId(cls.id);
        setJoinCodeInput("");
        setShowJoinBox(false);
        alert(`Bạn đã ở trong lớp ${cls.hsk_level} • ${cls.name} rồi!`);
        return;
      }

      const nextIds = [...enrolledIds, cls.id];
      const { error: upErr } = await supabase
        .from("profiles")
        .update({ class_ids: nextIds, class_id: profile.class_id || cls.id })
        .eq("id", profile.id);

      if (upErr) {
        alert("Lỗi khi tham gia lớp: " + upErr.message + "\n(Lưu ý: Giáo viên cần chạy SQL V4 trên Supabase để hỗ trợ tham gia nhiều lớp.)");
        return;
      }

      setJoinCodeInput("");
      setShowJoinBox(false);
      setActiveClassId(cls.id);
      alert(`Đã tham gia lớp: ${cls.hsk_level} • ${cls.name}!`);
      onProfileUpdated();
    } finally {
      setJoining(false);
    }
  };

  const getSubmissionFor = (assignmentId: string) =>
    submissions.find((s) => s.assignment_id === assignmentId);

  const getAssignmentTypes = (a: Assignment): AssignmentType[] => {
    if (a.types && a.types.length > 0) return a.types;
    if (a.type) return [a.type as AssignmentType];
    return ["quiz"];
  };

  const handleOpenAssignment = (a: Assignment) => {
    setActiveAssignment(a);
    setReviewAssignmentId(null);
    setQuizAnswers({});
    setEssayAnswers({});
    setSpeakingBlobs({});
    setSpeakingFiles({});
    setHandwritingFile(null);
  };

  const handleSubmitAssignment = async () => {
    if (!activeAssignment) return;
    const types = getAssignmentTypes(activeAssignment);

    setSubmitting(true);
    try {
      let quizScore = 0;
      let quizMax = 0;
      const qAnsArray: number[] = [];

      if (types.includes("quiz") && activeAssignment.quiz_json?.length) {
        quizMax = activeAssignment.quiz_json.length;
        activeAssignment.quiz_json.forEach((q, idx) => {
          const picked = quizAnswers[idx] ?? -1;
          qAnsArray.push(picked);
          if (picked === q.correctIndex) quizScore += 1;
        });
      }

      let essayMax = 0;
      const eAnsArray: string[] = [];
      if (types.includes("essay") && activeAssignment.essay_json?.length) {
        activeAssignment.essay_json.forEach((item, idx) => {
          essayMax += Number(item.maxPoints || 0);
          eAnsArray.push((essayAnswers[idx] || "").trim());
        });
      }

      let speakingMax = 0;
      const sUrls: string[] = [];
      if (types.includes("speaking") && activeAssignment.speaking_prompts?.length) {
        for (let idx = 0; idx < activeAssignment.speaking_prompts.length; idx++) {
          speakingMax += Number(activeAssignment.speaking_prompts[idx].maxPoints || 0);
          const blob = speakingBlobs[idx];
          const file = speakingFiles[idx];
          if (blob) {
            const path = `speaking/${profile.id}/${Date.now()}-${idx}.webm`;
            const { error } = await supabase.storage.from("hanyu-files").upload(path, blob);
            if (error) throw error;
            const { data } = supabase.storage.from("hanyu-files").getPublicUrl(path);
            sUrls.push(data.publicUrl);
          } else if (file) {
            const ext = (file.name.split(".").pop() || "mp3").replace(/[^a-zA-Z0-9]/g, "") || "mp3";
            const path = `speaking/${profile.id}/${Date.now()}-${idx}.${ext}`;
            const { error } = await supabase.storage.from("hanyu-files").upload(path, file);
            if (error) throw error;
            const { data } = supabase.storage.from("hanyu-files").getPublicUrl(path);
            sUrls.push(data.publicUrl);
          } else {
            sUrls.push("");
          }
        }
      }

      let hwMax = 0;
      let hwUrl = "";
      if (types.includes("handwriting")) {
        hwMax = Number(activeAssignment.handwriting_max_score || 10);
        if (handwritingFile) {
          const ext = (handwritingFile.name.split(".").pop() || "jpg").replace(/[^a-zA-Z0-9]/g, "") || "jpg";
          const path = `handwriting/${profile.id}/${Date.now()}.${ext}`;
          const { error } = await supabase.storage.from("hanyu-files").upload(path, handwritingFile);
          if (error) throw error;
          const { data } = supabase.storage.from("hanyu-files").getPublicUrl(path);
          hwUrl = data.publicUrl;
        }
      }

      const needsTeacher =
        types.includes("essay") || types.includes("speaking") || types.includes("handwriting");
      const totalMax = quizMax + essayMax + speakingMax + hwMax;
      const initialTotalScore = needsTeacher ? null : quizScore;

      const { error } = await supabase.from("submissions").insert({
        assignment_id: activeAssignment.id,
        student_id: profile.id,
        quiz_answers: qAnsArray,
        quiz_score: quizScore,
        quiz_max_score: quizMax,
        essay_answers: eAnsArray,
        essay_score: null,
        essay_max_score: essayMax,
        speaking_urls: sUrls,
        speaking_score: null,
        speaking_max_score: speakingMax,
        file_url: hwUrl,
        handwriting_score: null,
        handwriting_max_score: hwMax,
        score: initialTotalScore,
        max_score: totalMax,
        status: needsTeacher ? "submitted" : "graded",
      });

      if (error) throw error;

      alert(
        needsTeacher
          ? `Đã nộp bài thành công!${quizMax > 0 ? ` Phần Trắc nghiệm: ${quizScore}/${quizMax} điểm.` : ""} Các phần còn lại đang chờ giáo viên chấm.`
          : `Nộp bài thành công! Điểm Trắc nghiệm của bạn: ${quizScore}/${quizMax}`
      );
      setActiveAssignment(null);
      await loadData();
    } catch (err: unknown) {
      alert("Lỗi nộp bài: " + (err instanceof Error ? err.message : "Vui lòng thử lại"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      if (editName.trim() && editName.trim() !== profile.full_name) {
        const { error } = await supabase
          .from("profiles")
          .update({ full_name: editName.trim() })
          .eq("id", profile.id);
        if (error) throw error;
      }
      if (newPassword.trim()) {
        if (newPassword.trim().length < 6) {
          alert("Mật khẩu mới cần ít nhất 6 ký tự.");
          setSavingAccount(false);
          return;
        }
        const { error } = await supabase.auth.updateUser({ password: newPassword.trim() });
        if (error) throw error;
      }
      setNewPassword("");
      alert("Đã cập nhật thông tin tài khoản thành công!");
      onProfileUpdated();
    } catch (err: unknown) {
      alert("Lỗi cập nhật: " + (err instanceof Error ? err.message : "Vui lòng thử lại"));
    } finally {
      setSavingAccount(false);
    }
  };

  // Stats scoped to active class
  const classAssignmentIds = new Set(classAssignments.map((a) => a.id));
  const classSubmissions = submissions.filter((s) => classAssignmentIds.has(s.assignment_id));
  const submittedCount = classAssignments.filter((a) => !!getSubmissionFor(a.id)).length;
  const pendingCount = classAssignments.length - submittedCount;
  const gradedSubs = classSubmissions.filter((s) => s.status === "graded" && s.score !== null && s.max_score);
  const avgScore =
    gradedSubs.length > 0
      ? (
          gradedSubs.reduce((acc, s) => acc + ((s.score || 0) / (s.max_score || 1)) * 10, 0) /
          gradedSubs.length
        ).toFixed(1)
      : "—";

  const progressPercent =
    classAssignments.length > 0
      ? Math.round((submittedCount / classAssignments.length) * 100)
      : classLessons.length > 0
      ? Math.round((classLessons.filter((l) => reviewedIds.includes(l.id)).length / classLessons.length) * 100)
      : 0;

  const filteredAssignments =
    assignmentLessonFilter === "all"
      ? classAssignments
      : classAssignments.filter((a) => a.lesson_id === assignmentLessonFilter);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* Top Course Switcher */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {myClasses.map((cls) => {
            const active = cls.id === activeClassId;
            return (
              <button
                key={cls.id}
                onClick={() => setActiveClassId(cls.id)}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-rose-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                {cls.hsk_level} • {cls.name}
                {active && <Check className="h-3.5 w-3.5" />}
              </button>
            );
          })}
          {myClasses.length === 0 && (
            <span className="text-sm font-medium text-slate-500">Bạn chưa tham gia lớp học nào</span>
          )}
        </div>

        <button
          onClick={() => setShowJoinBox((v) => !v)}
          className="flex items-center gap-1.5 rounded-xl border border-dashed border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
        >
          <Plus className="h-4 w-4" />
          Tham gia lớp mới
        </button>
      </div>

      {/* Inline Join New Class Box */}
      {showJoinBox && (
        <form
          onSubmit={handleJoinClass}
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-white p-4 shadow-sm"
        >
          <div className="text-sm text-slate-700">
            Nhập <strong>mã lớp 6 số</strong> do giáo viên cung cấp để tham gia thêm khóa mới (không làm mất các lớp cũ):
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={6}
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              placeholder="Ví dụ: 123456"
              className="w-36 rounded-lg border border-slate-200 px-3 py-1.5 text-center text-sm font-semibold tracking-wider outline-none focus:border-rose-500"
            />
            <button
              type="submit"
              disabled={joining}
              className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {joining ? "Đang vào..." : "Vào lớp"}
            </button>
            <button
              type="button"
              onClick={() => setShowJoinBox(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Đóng
            </button>
          </div>
        </form>
      )}

      {/* Hero Course Overview Banner */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 via-white to-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <div className="text-base font-bold text-slate-900">
              {activeClass ? `${activeClass.hsk_level} • Lớp ${activeClass.name}` : "Chưa có lớp học"}
            </div>
            <div className="text-xs text-slate-500">
              {activeClass
                ? `Lịch học: ${activeClass.schedule || "Theo thông báo giáo viên"}`
                : "Bấm '+ Tham gia lớp mới' ở góc trên để nhập mã lớp 6 số từ giáo viên"}
            </div>
          </div>
        </div>

        {activeClass && (
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-[170px]">
              <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Tiến độ khóa học</span>
                <span className="font-bold text-rose-600">{progressPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-rose-100">
                <div
                  className="h-full rounded-full bg-rose-600 transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
                <span className="font-bold text-slate-900">{classLessons.length}</span>{" "}
                <span className="text-slate-500">Bài học</span>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs">
                <span className="font-bold text-amber-800">{pendingCount}</span>{" "}
                <span className="text-amber-700">Bài tập chờ làm</span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
                <span className="text-slate-500">Điểm TB:</span>{" "}
                <span className="font-bold text-rose-600">{avgScore}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Tabs — strictly separating Ôn bài trên lớp & Bài tập về nhà */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-4">
        <button
          onClick={() => {
            setTab("lessons");
            setActiveAssignment(null);
          }}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "lessons"
              ? "bg-rose-600 text-white shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Ôn bài trên lớp ({classLessons.length})
        </button>
        <button
          onClick={() => setTab("assignments")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "assignments"
              ? "bg-rose-600 text-white shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          Bài tập về nhà ({classAssignments.length})
        </button>
        <button
          onClick={() => setTab("progress")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "progress"
              ? "bg-rose-600 text-white shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Đánh giá học tập
        </button>
        <button
          onClick={() => setTab("account")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "account"
              ? "bg-rose-600 text-white shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <UserCog className="h-4 w-4" />
          Tài khoản cá nhân
        </button>
      </div>

      {/* TAB 1: ÔN BÀI TRÊN LỚP (Strictly separated from homework) */}
      {tab === "lessons" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left sidebar: Search & Lesson cards */}
          <div className="space-y-3 lg:col-span-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Danh sách bài học
            </h2>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={lessonSearch}
                onChange={(e) => setLessonSearch(e.target.value)}
                placeholder="Tìm bài học..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-rose-500"
              />
            </div>

            {visibleLessons.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                {classLessons.length === 0
                  ? "Chưa có bài học nào cho lớp này."
                  : "Không tìm thấy bài học phù hợp."}
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleLessons.map((lesson, idx) => {
                  const isSelected = selectedLesson?.id === lesson.id;
                  const isReviewed = reviewedIds.includes(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      onClick={() => setSelectedLesson(lesson)}
                      className={`w-full rounded-2xl border p-3.5 text-left transition ${
                        isSelected
                          ? "border-rose-500 bg-rose-50/70 shadow-sm"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-slate-900">
                          {lesson.title}
                        </div>
                        {isReviewed ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            #{idx + 1}
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            isReviewed
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {isReviewed ? "Đã ôn" : "Chưa ôn"}
                        </span>
                        {lesson.video_url && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 font-medium text-rose-700">
                            Video
                          </span>
                        )}
                        {lesson.pdf_url && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 font-medium text-blue-700">
                            PDF
                          </span>
                        )}
                        {lesson.vocab_json?.length > 0 && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-700">
                            {lesson.vocab_json.length} từ vựng
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right main content: Selected lesson review */}
          <div className="lg:col-span-8">
            {selectedLesson ? (
              <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{selectedLesson.title}</h2>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {selectedLesson.video_url && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          <PlayCircle className="h-3.5 w-3.5 text-rose-600" /> Video bài giảng
                        </span>
                      )}
                      {selectedLesson.pdf_url && (
                        <a
                          href={selectedLesson.pdf_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <FileText className="h-3.5 w-3.5" /> Mở PDF Bài khóa
                        </a>
                      )}
                      {selectedLesson.vocab_json?.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          <Sparkles className="h-3.5 w-3.5" /> {selectedLesson.vocab_json.length} từ vựng
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => toggleReviewed(selectedLesson.id)}
                    className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      reviewedIds.includes(selectedLesson.id)
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {reviewedIds.includes(selectedLesson.id) ? "Đã ôn xong" : "Đánh dấu đã ôn"}
                  </button>
                </div>

                {/* Kiến thức ôn tập & Ngữ pháp */}
                {selectedLesson.description && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Kiến thức ôn tập & Ngữ pháp trọng tâm
                    </h3>
                    <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {selectedLesson.description}
                    </div>
                  </div>
                )}

                {/* Video YouTube */}
                {getYoutubeEmbedUrl(selectedLesson.video_url) && (
                  <div className="aspect-video overflow-hidden rounded-xl bg-black">
                    <iframe
                      src={getYoutubeEmbedUrl(selectedLesson.video_url)}
                      className="h-full w-full"
                      allowFullScreen
                    />
                  </div>
                )}

                {/* Từ vựng trọng tâm (Flashcard grid with speaker) */}
                {selectedLesson.vocab_json && selectedLesson.vocab_json.length > 0 && (
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <h3 className="font-bold text-slate-800">
                          Từ vựng trọng tâm ({selectedLesson.vocab_json.length} từ)
                        </h3>
                        <p className="text-xs text-slate-500">Bấm biểu tượng loa để nghe phát âm tiếng Trung</p>
                      </div>
                      <button
                        onClick={() => setShowPinyin(!showPinyin)}
                        className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        {showPinyin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {showPinyin ? "Ẩn Pinyin" : "Hiện Pinyin"}
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {selectedLesson.vocab_json.map((v, i) => (
                        <div
                          key={i}
                          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-rose-200 hover:bg-rose-50/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-2xl font-bold text-slate-900">{v.hanzi}</div>
                            <button
                              type="button"
                              onClick={() => speakChinese(v.hanzi)}
                              title="Nghe phát âm"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
                            >
                              <Volume2 className="h-4 w-4" />
                            </button>
                          </div>
                          {showPinyin && (
                            <div className="mt-1 text-sm font-medium text-rose-600">{v.pinyin}</div>
                          )}
                          <div className="mt-1 text-sm text-slate-600">{v.meaning}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                Chọn một bài học bên trái để ôn lại kiến thức.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BÀI TẬP VỀ NHÀ */}
      {tab === "assignments" && (
        <div>
          {!activeAssignment ? (
            <div className="space-y-4">
              {classLessons.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase text-slate-500">Lọc theo bài:</span>
                  <select
                    value={assignmentLessonFilter}
                    onChange={(e) => setAssignmentLessonFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-rose-500"
                  >
                    <option value="all">Tất cả bài tập ({classAssignments.length})</option>
                    {classLessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {filteredAssignments.length === 0 ? (
                  <div className="col-span-2 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                    Chưa có bài tập nào cho lớp này.
                  </div>
                ) : (
                  filteredAssignments.map((a) => {
                    const sub = getSubmissionFor(a.id);
                    const types = getAssignmentTypes(a);
                    const isReviewing = reviewAssignmentId === a.id;
                    return (
                      <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap gap-1.5">
                              {types.map((t) => (
                                <span
                                  key={t}
                                  className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700"
                                >
                                  {t === "quiz"
                                    ? "Trắc nghiệm"
                                    : t === "essay"
                                    ? "Tự luận"
                                    : t === "speaking"
                                    ? "Ghi âm"
                                    : "Chữ Hán"}
                                </span>
                              ))}
                            </div>
                            <h3 className="mt-2 text-lg font-bold text-slate-900">{a.title}</h3>
                          </div>

                          {sub ? (
                            <span
                              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                sub.status === "graded"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {sub.status === "graded" ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {sub.score}/{sub.max_score} điểm
                                </>
                              ) : (
                                <>
                                  <Clock className="h-3.5 w-3.5" />
                                  Chờ chấm
                                </>
                              )}
                            </span>
                          ) : null}
                        </div>

                        {a.instructions && (
                          <p className="mt-2 line-clamp-2 text-sm text-slate-600">{a.instructions}</p>
                        )}
                        {a.due_date && (
                          <p className="mt-2 text-xs text-slate-400">Hạn nộp: {a.due_date}</p>
                        )}

                        {sub ? (
                          <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-sm">
                            <div className="flex flex-wrap gap-2 text-xs">
                              {sub.quiz_max_score > 0 && (
                                <span className="rounded bg-white px-2 py-1 font-medium text-slate-700">
                                  Trắc nghiệm: <strong>{sub.quiz_score}/{sub.quiz_max_score}</strong>
                                </span>
                              )}
                              {sub.essay_max_score > 0 && (
                                <span className="rounded bg-white px-2 py-1 font-medium text-slate-700">
                                  Tự luận:{" "}
                                  <strong>
                                    {sub.essay_score !== null ? `${sub.essay_score}/${sub.essay_max_score}` : "Chờ chấm"}
                                  </strong>
                                </span>
                              )}
                              {sub.speaking_max_score > 0 && (
                                <span className="rounded bg-white px-2 py-1 font-medium text-slate-700">
                                  Ghi âm:{" "}
                                  <strong>
                                    {sub.speaking_score !== null
                                      ? `${sub.speaking_score}/${sub.speaking_max_score}`
                                      : "Chờ chấm"}
                                  </strong>
                                </span>
                              )}
                              {sub.handwriting_max_score > 0 && (
                                <span className="rounded bg-white px-2 py-1 font-medium text-slate-700">
                                  Chữ Hán:{" "}
                                  <strong>
                                    {sub.handwriting_score !== null
                                      ? `${sub.handwriting_score}/${sub.handwriting_max_score}`
                                      : "Chờ chấm"}
                                  </strong>
                                </span>
                              )}
                            </div>

                            {sub.teacher_feedback && (
                              <div className="text-slate-700">
                                <strong>Nhận xét của giáo viên:</strong> {sub.teacher_feedback}
                              </div>
                            )}

                            {a.quiz_json && a.quiz_json.length > 0 && (
                              <button
                                onClick={() => setReviewAssignmentId(isReviewing ? null : a.id)}
                                className="text-xs font-semibold text-rose-600 hover:underline"
                              >
                                {isReviewing ? "Ẩn đáp án chi tiết" : "Xem đáp án trắc nghiệm (đúng/sai)"}
                              </button>
                            )}

                            {isReviewing && a.quiz_json && (
                              <div className="mt-2 space-y-2 border-t border-slate-200 pt-2">
                                {a.quiz_json.map((q, qi) => {
                                  const picked = sub.quiz_answers?.[qi] ?? -1;
                                  const correct = picked === q.correctIndex;
                                  return (
                                    <div key={qi} className="rounded-lg bg-white p-2.5 text-xs">
                                      <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                                        {correct ? (
                                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                        ) : (
                                          <XCircle className="h-3.5 w-3.5 text-rose-600" />
                                        )}
                                        Câu {qi + 1}: {q.question}
                                      </div>
                                      <div className="mt-1 text-slate-600">
                                        Bạn chọn:{" "}
                                        <span className={correct ? "font-semibold text-emerald-700" : "font-semibold text-rose-600"}>
                                          {picked >= 0 ? q.options[picked] : "Chưa chọn"}
                                        </span>
                                        {!correct && (
                                          <>
                                            {" • "}Đáp án đúng:{" "}
                                            <span className="font-semibold text-emerald-700">
                                              {q.options[q.correctIndex]}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ) : (
                          <button
                            onClick={() => handleOpenAssignment(a)}
                            className="mt-4 w-full rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
                          >
                            Làm bài ngay
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <button
                onClick={() => setActiveAssignment(null)}
                className="mb-4 text-sm font-medium text-slate-500 hover:text-slate-800"
              >
                ← Quay lại danh sách bài tập
              </button>
              <h2 className="text-xl font-bold text-slate-900">{activeAssignment.title}</h2>
              {activeAssignment.instructions && (
                <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                  {activeAssignment.instructions}
                </p>
              )}

              <div className="mt-6 space-y-6">
                {/* Quiz Section */}
                {getAssignmentTypes(activeAssignment).includes("quiz") &&
                  activeAssignment.quiz_json?.length > 0 && (
                    <div className="space-y-4">
                      <h3 className="font-bold text-slate-900">
                        Phần 1: Trắc nghiệm ({activeAssignment.quiz_json.length} câu — tự chấm điểm)
                      </h3>
                      {activeAssignment.quiz_json.map((q, qi) => (
                        <div key={qi} className="rounded-xl border border-slate-200 p-4">
                          <div className="font-semibold text-slate-900">
                            Câu {qi + 1}: {q.question}
                          </div>
                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            {q.options.map((opt, oi) => (
                              <label
                                key={oi}
                                className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-sm transition ${
                                  quizAnswers[qi] === oi
                                    ? "border-rose-500 bg-rose-50 font-medium text-rose-800"
                                    : "border-slate-200 hover:bg-slate-50"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`q-${qi}`}
                                  checked={quizAnswers[qi] === oi}
                                  onChange={() => setQuizAnswers({ ...quizAnswers, [qi]: oi })}
                                  className="accent-rose-600"
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                {/* Essay Section */}
                {getAssignmentTypes(activeAssignment).includes("essay") &&
                  activeAssignment.essay_json?.length > 0 && (
                    <div className="space-y-4">
                      <h3 className="font-bold text-slate-900">Phần Tự luận (giáo viên chấm)</h3>
                      {activeAssignment.essay_json.map((item, ei) => (
                        <div key={ei} className="rounded-xl border border-slate-200 p-4">
                          <div className="mb-2 flex items-center justify-between text-sm font-semibold text-slate-900">
                            <span>
                              Câu {ei + 1}: {item.prompt}
                            </span>
                            <span className="text-xs text-slate-500">{item.maxPoints} điểm</span>
                          </div>
                          <textarea
                            rows={3}
                            value={essayAnswers[ei] || ""}
                            onChange={(e) => setEssayAnswers({ ...essayAnswers, [ei]: e.target.value })}
                            placeholder="Nhập câu trả lời của bạn..."
                            className="w-full rounded-lg border border-slate-200 p-2.5 text-sm outline-none focus:border-rose-500"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                {/* Speaking Section */}
                {getAssignmentTypes(activeAssignment).includes("speaking") &&
                  activeAssignment.speaking_prompts?.length > 0 && (
                    <div className="space-y-4">
                      <h3 className="font-bold text-slate-900">Phần Luyện nói / Ghi âm (giáo viên chấm)</h3>
                      {activeAssignment.speaking_prompts.map((item, si) => (
                        <div key={si} className="rounded-xl border border-slate-200 p-4">
                          <div className="mb-3 flex items-center justify-between text-sm font-semibold text-slate-900">
                            <span>
                              Bài đọc {si + 1}: {item.prompt}
                            </span>
                            <span className="text-xs text-slate-500">{item.maxPoints} điểm</span>
                          </div>
                          <AudioRecorder
                            onRecorded={(blob) => setSpeakingBlobs({ ...speakingBlobs, [si]: blob })}
                          />
                          <div className="mt-3 text-xs text-slate-500">
                            Hoặc tải file ghi âm sẵn (.mp3, .m4a, .wav):{" "}
                            <input
                              type="file"
                              accept="audio/*"
                              onChange={(e) =>
                                setSpeakingFiles({ ...speakingFiles, [si]: e.target.files?.[0] || null })
                              }
                              className="mt-1 block text-xs"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                {/* Handwriting Section */}
                {getAssignmentTypes(activeAssignment).includes("handwriting") && (
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="font-bold text-slate-900">Phần Viết chữ Hán / Tải bài làm</h3>
                      <span className="text-xs text-slate-500">
                        {activeAssignment.handwriting_max_score || 10} điểm
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-rose-300 bg-rose-50/50 p-4 text-center text-xs font-semibold text-rose-700 hover:bg-rose-50">
                        <Camera className="h-5 w-5" />
                        Chụp ảnh trực tiếp
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => setHandwritingFile(e.target.files?.[0] || null)}
                        />
                      </label>

                      <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs font-semibold text-slate-700 hover:bg-slate-100">
                        <ImageIcon className="h-5 w-5" />
                        Tải ảnh lên
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => setHandwritingFile(e.target.files?.[0] || null)}
                        />
                      </label>

                      <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs font-semibold text-slate-700 hover:bg-slate-100">
                        <Upload className="h-5 w-5" />
                        Tải file lên (PDF/Word)
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,image/*"
                          className="hidden"
                          onChange={(e) => setHandwritingFile(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>

                    {handwritingFile && (
                      <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                        Đã chọn file: {handwritingFile.name}
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={handleSubmitAssignment}
                  disabled={submitting}
                  className="w-full rounded-xl bg-rose-600 py-3 font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {submitting ? "Đang nộp bài..." : "Nộp bài tập"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ĐÁNH GIÁ HỌC TẬP */}
      {tab === "progress" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-semibold uppercase text-slate-500">Tổng bài tập lớp này</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {submittedCount}/{classAssignments.length} bài đã nộp
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-semibold uppercase text-slate-500">Điểm trung bình (thang 10)</div>
              <div className="mt-1 text-2xl font-bold text-rose-600">{avgScore}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-semibold uppercase text-slate-500">Bài đang chờ chấm</div>
              <div className="mt-1 text-2xl font-bold text-amber-600">
                {classSubmissions.filter((s) => s.status === "submitted").length}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-lg font-bold text-slate-900">Bảng điểm & Nhận xét của giáo viên</h3>
            {classSubmissions.length === 0 ? (
              <p className="text-sm text-slate-500">Bạn chưa nộp bài tập nào trong lớp này.</p>
            ) : (
              <div className="space-y-3">
                {classSubmissions.map((s) => {
                  const a = assignments.find((item) => item.id === s.assignment_id);
                  return (
                    <div key={s.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-slate-900">{a?.title || "Bài tập"}</div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            s.status === "graded"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {s.status === "graded"
                            ? `Tổng điểm: ${s.score}/${s.max_score}`
                            : "Đang chờ giáo viên chấm"}
                        </span>
                      </div>
                      {s.teacher_feedback && (
                        <div className="mt-2 text-sm text-slate-700">
                          <strong>Nhận xét:</strong> {s.teacher_feedback}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: TÀI KHOẢN CÁ NHÂN */}
      {tab === "account" && (
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-slate-900">Thông tin tài khoản học viên</h2>

          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4">
            <div className="text-xs font-semibold uppercase text-rose-700">ID Học viên của bạn (10 số)</div>
            <div className="mt-1 flex items-center justify-between">
              <span className="font-mono text-xl font-bold tracking-wider text-slate-900">
                {profile.student_code || "Chưa có mã"}
              </span>
              {profile.student_code && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(profile.student_code || "");
                    alert("Đã copy ID học viên: " + profile.student_code);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-sm hover:bg-rose-100"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy ID
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Cung cấp ID này cho giáo viên khi cần hỗ trợ tìm tài khoản hoặc xếp lớp.
            </p>
          </div>

          {myClasses.length > 0 && (
            <div className="mb-6">
              <div className="mb-2 text-xs font-semibold uppercase text-slate-500">Các lớp đang tham gia</div>
              <div className="flex flex-wrap gap-2">
                {myClasses.map((c) => (
                  <span
                    key={c.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    {c.hsk_level} • {c.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSaveAccount} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Email đăng nhập</label>
              <input
                type="text"
                disabled
                value={profile.email}
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Họ và tên</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Đổi mật khẩu mới (bỏ trống nếu không muốn đổi)
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Ít nhất 6 ký tự..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingAccount}
              className="w-full rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {savingAccount ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
