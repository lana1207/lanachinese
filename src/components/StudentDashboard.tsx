"use client";

import { useState, useEffect, useCallback } from "react";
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
} from "lucide-react";

function getYoutubeEmbedUrl(url: string) {
  if (!url) return "";
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : "";
}

function belongsToClass(itemClassIds: string[] | undefined, itemClassId: string | null, studentClassId: string | null) {
  const ids = itemClassIds && itemClassIds.length > 0 ? itemClassIds : itemClassId ? [itemClassId] : [];
  if (ids.length === 0) return true;
  return studentClassId ? ids.includes(studentClassId) : false;
}

export default function StudentDashboard({
  profile,
  onProfileUpdated,
}: {
  profile: Profile;
  onProfileUpdated: () => void;
}) {
  const [tab, setTab] = useState<"lessons" | "assignments" | "progress" | "account">("lessons");
  const [myClass, setMyClass] = useState<ClassRoom | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [joining, setJoining] = useState(false);

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [showPinyin, setShowPinyin] = useState(true);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [lessonFilter, setLessonFilter] = useState<string>("all");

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

  const loadData = useCallback(async () => {
    const [{ data: lData }, { data: aData }, { data: sData }, classRes] = await Promise.all([
      supabase.from("lessons").select("*").order("created_at", { ascending: false }),
      supabase.from("assignments").select("*").order("created_at", { ascending: false }),
      supabase.from("submissions").select("*").eq("student_id", profile.id),
      profile.class_id
        ? supabase.from("classes").select("*").eq("id", profile.class_id).single()
        : Promise.resolve({ data: null }),
    ]);

    setMyClass(classRes.data || null);

    if (lData) {
      const filteredLessons = lData.filter((l) =>
        belongsToClass(l.class_ids, l.class_id, profile.class_id)
      );
      setLessons(filteredLessons);
      setSelectedLesson((prev) =>
        prev && filteredLessons.some((fl) => fl.id === prev.id) ? prev : filteredLessons[0] || null
      );
    }

    if (aData) {
      const filteredAssignments = aData.filter((a) =>
        belongsToClass(a.class_ids, a.class_id, profile.class_id)
      );
      setAssignments(filteredAssignments);
    }

    if (sData) setSubmissions(sData);
  }, [profile.id, profile.class_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
      const { error: updErr } = await supabase
        .from("profiles")
        .update({ class_id: cls.id })
        .eq("id", profile.id);
      if (updErr) throw updErr;
      alert(`Đã tham gia lớp: ${cls.hsk_level} - ${cls.name}`);
      setJoinCodeInput("");
      onProfileUpdated();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi tham gia lớp");
    } finally {
      setJoining(false);
    }
  };

  const speakChinese = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "zh-CN";
    utter.rate = 0.85;
    window.speechSynthesis.speak(utter);
  };

  const getSubmission = (assignmentId: string) =>
    submissions.find((s) => s.assignment_id === assignmentId);

  const getTypes = (a: Assignment): AssignmentType[] => {
    if (a.types && a.types.length > 0) return a.types;
    if (a.type) return [a.type as AssignmentType];
    return ["quiz"];
  };

  const handleSubmitAssignment = async (a: Assignment) => {
    const types = getTypes(a);
    setSubmitting(true);
    try {
      const questions = a.quiz_json || [];
      let quizScore = 0;
      const quizAnswersArr = questions.map((q, idx) => {
        const chosen = quizAnswers[idx] ?? -1;
        if (chosen === q.correctIndex) quizScore += 1;
        return chosen;
      });

      const essayPrompts = a.essay_json || [];
      const essayAnswersArr = essayPrompts.map((_, idx) => essayAnswers[idx] || "");
      const essayMax = essayPrompts.reduce((sum, p) => sum + (p.maxPoints || 0), 0);

      const speakingPrompts = a.speaking_prompts && a.speaking_prompts.length > 0
        ? a.speaking_prompts
        : types.includes("speaking")
        ? [{ prompt: "Bài nói", maxPoints: 10 }]
        : [];
      const speakingMax = types.includes("speaking")
        ? speakingPrompts.reduce((sum, p) => sum + (p.maxPoints || 0), 0)
        : 0;

      const existingSub = getSubmission(a.id);
      const uploadedSpeakingUrls: string[] = [];

      if (types.includes("speaking")) {
        for (let i = 0; i < speakingPrompts.length; i++) {
          const blob = speakingBlobs[i];
          const f = speakingFiles[i];
          const fileToUp = blob
            ? new File([blob], `speaking-${i}-${Date.now()}.webm`, { type: "audio/webm" })
            : f;
          if (fileToUp) {
            const ext = (fileToUp.name.split(".").pop() || "webm").replace(/[^a-zA-Z0-9]/g, "") || "webm";
            const path = `${profile.id}/${a.id}-sp-${i}-${Date.now()}.${ext}`;
            const { error: upErr } = await supabase.storage
              .from("homework-files")
              .upload(path, fileToUp, { upsert: true });
            if (upErr) throw upErr;
            uploadedSpeakingUrls.push(
              supabase.storage.from("homework-files").getPublicUrl(path).data.publicUrl
            );
          } else if (existingSub?.speaking_urls?.[i]) {
            uploadedSpeakingUrls.push(existingSub.speaking_urls[i]);
          }
        }
      }

      let hwUrl = existingSub?.file_url || "";
      const hwMax = types.includes("handwriting") ? a.handwriting_max_score || 10 : 0;
      if (types.includes("handwriting") && handwritingFile) {
        const ext = (handwritingFile.name.split(".").pop() || "jpg").replace(/[^a-zA-Z0-9]/g, "") || "jpg";
        const path = `${profile.id}/${a.id}-hw-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("homework-files")
          .upload(path, handwritingFile, { upsert: true });
        if (upErr) throw upErr;
        hwUrl = supabase.storage.from("homework-files").getPublicUrl(path).data.publicUrl;
      }

      const needsTeacherReview =
        types.includes("essay") || types.includes("speaking") || types.includes("handwriting");
      const totalMax =
        (types.includes("quiz") ? questions.length : 0) + essayMax + speakingMax + hwMax;

      const { error } = await supabase.from("submissions").upsert(
        {
          assignment_id: a.id,
          student_id: profile.id,
          quiz_answers: types.includes("quiz") ? quizAnswersArr : [],
          quiz_score: types.includes("quiz") ? quizScore : 0,
          quiz_max_score: types.includes("quiz") ? questions.length : 0,
          essay_answers: types.includes("essay") ? essayAnswersArr : [],
          essay_max_score: types.includes("essay") ? essayMax : 0,
          speaking_urls: uploadedSpeakingUrls,
          speaking_max_score: speakingMax,
          file_url: hwUrl,
          handwriting_max_score: hwMax,
          score: needsTeacherReview ? null : quizScore,
          max_score: totalMax,
          status: needsTeacherReview ? "submitted" : "graded",
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "assignment_id,student_id" }
      );
      if (error) throw error;

      alert(
        needsTeacherReview
          ? "Đã nộp bài thành công! Phần trắc nghiệm đã tự chấm, các phần tự luận/ghi âm/chữ Hán đang chờ giáo viên chấm điểm."
          : `Đã nộp bài! Điểm trắc nghiệm của bạn: ${quizScore}/${questions.length}`
      );
      setActiveAssignment(null);
      setReviewAssignmentId(a.id);
      setQuizAnswers({});
      setEssayAnswers({});
      setSpeakingBlobs({});
      setSpeakingFiles({});
      setHandwritingFile(null);
      loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi khi nộp bài");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      const { error: profErr } = await supabase
        .from("profiles")
        .update({ full_name: editName.trim() })
        .eq("id", profile.id);
      if (profErr) throw profErr;

      if (newPassword.trim()) {
        if (newPassword.trim().length < 6) {
          alert("Mật khẩu mới phải có ít nhất 6 ký tự.");
          setSavingAccount(false);
          return;
        }
        const { error: pwErr } = await supabase.auth.updateUser({
          password: newPassword.trim(),
        });
        if (pwErr) throw pwErr;
      }
      alert("Đã cập nhật thông tin tài khoản thành công!");
      setNewPassword("");
      onProfileUpdated();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi cập nhật tài khoản");
    } finally {
      setSavingAccount(false);
    }
  };

  const visibleAssignments =
    lessonFilter === "all"
      ? assignments
      : assignments.filter((a) => a.lesson_id === lessonFilter);

  const completedCount = assignments.filter((a) => getSubmission(a.id)).length;
  const gradedSubs = submissions.filter(
    (s) => s.status === "graded" && s.score !== null && (s.max_score || 0) > 0
  );
  const avgScore10 =
    gradedSubs.length > 0
      ? (
          gradedSubs.reduce((acc, s) => acc + ((s.score || 0) / (s.max_score || 1)) * 10, 0) /
          gradedSubs.length
        ).toFixed(1)
      : "—";
  const completionRate =
    assignments.length > 0 ? Math.round((completedCount / assignments.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-100 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            {myClass ? (
              <>
                <div className="text-sm font-bold text-slate-900">
                  {myClass.hsk_level} • {myClass.name}
                </div>
                {myClass.schedule && (
                  <div className="text-xs text-slate-500">Lịch học: {myClass.schedule}</div>
                )}
              </>
            ) : (
              <>
                <div className="text-sm font-bold text-amber-700">Bạn chưa vào lớp học nào</div>
                <div className="text-xs text-slate-500">
                  Nhập mã lớp gồm 6 chữ số do giáo viên cấp để xem bài của lớp bạn.
                </div>
              </>
            )}
          </div>
        </div>

        <form onSubmit={handleJoinClass} className="flex items-center gap-2">
          <input
            type="text"
            maxLength={6}
            value={joinCodeInput}
            onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, ""))}
            placeholder="Mã lớp (6 số)"
            className="w-32 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono focus:border-rose-500 focus:outline-none"
          />
          <button
            disabled={joining}
            type="submit"
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {joining ? "Đang vào..." : myClass ? "Đổi lớp" : "Vào lớp"}
          </button>
        </form>
      </div>

      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setTab("lessons")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "lessons" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Ôn bài trên lớp ({lessons.length})
        </button>
        <button
          onClick={() => setTab("assignments")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "assignments" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          Bài tập về nhà ({assignments.length})
        </button>
        <button
          onClick={() => setTab("progress")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "progress" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Đánh giá học tập
        </button>
        <button
          onClick={() => setTab("account")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "account" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <UserCog className="h-4 w-4" />
          Tài khoản cá nhân
        </button>
      </div>

      {tab === "lessons" && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-2 md:col-span-1">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
              Danh sách bài học
            </h2>
            {lessons.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
                Chưa có bài học nào cho lớp của bạn.
              </p>
            )}
            {lessons.map((l) => (
              <button
                key={l.id}
                onClick={() => setSelectedLesson(l)}
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  selectedLesson?.id === l.id
                    ? "border-rose-500 bg-rose-50/70"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="font-semibold text-slate-900">{l.title}</div>
                {l.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{l.description}</p>
                )}
              </button>
            ))}
          </div>

          <div className="md:col-span-2">
            {selectedLesson ? (
              <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{selectedLesson.title}</h2>
                  {selectedLesson.description && (
                    <p className="mt-1 text-sm text-slate-600">{selectedLesson.description}</p>
                  )}
                </div>

                {selectedLesson.video_url && (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-slate-800">Video bài giảng</h3>
                    {getYoutubeEmbedUrl(selectedLesson.video_url) ? (
                      <div className="aspect-video overflow-hidden rounded-xl border border-slate-200">
                        <iframe
                          src={getYoutubeEmbedUrl(selectedLesson.video_url)}
                          className="h-full w-full"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <a
                        href={selectedLesson.video_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-rose-600 hover:bg-slate-200"
                      >
                        Mở video bài học
                      </a>
                    )}
                  </div>
                )}

                {selectedLesson.pdf_url && (
                  <div>
                    <a
                      href={selectedLesson.pdf_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-100"
                    >
                      <FileText className="h-4 w-4" />
                      Tải / Xem tài liệu PDF bài học
                    </a>
                  </div>
                )}

                {selectedLesson.vocab_json && selectedLesson.vocab_json.length > 0 && (
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-800">
                        Từ vựng cần nhớ ({selectedLesson.vocab_json.length} từ)
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowPinyin(!showPinyin)}
                        className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        {showPinyin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {showPinyin ? "Ẩn Pinyin" : "Hiện Pinyin"}
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {selectedLesson.vocab_json.map((v, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                        >
                          <div>
                            <div className="text-lg font-bold text-slate-900">{v.hanzi}</div>
                            {showPinyin && (
                              <div className="text-xs font-medium text-rose-600">{v.pinyin}</div>
                            )}
                            <div className="text-xs text-slate-600">{v.meaning}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => speakChinese(v.hanzi)}
                            className="rounded-full bg-white p-2 text-slate-600 shadow-sm hover:text-rose-600"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                Chọn một bài học bên trái để ôn lại kiến thức.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "assignments" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Bài tập phân theo bài học</h2>
            <select
              value={lessonFilter}
              onChange={(e) => setLessonFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">Tất cả bài học</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </div>

          {visibleAssignments.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              Chưa có bài tập nào trong mục này.
            </p>
          )}

          {visibleAssignments.map((a) => {
            const sub = getSubmission(a.id);
            const types = getTypes(a);
            const isOpen = activeAssignment?.id === a.id;
            const isReview = reviewAssignmentId === a.id;
            const lessonObj = lessons.find((l) => l.id === a.lesson_id);

            const typeNames: Record<AssignmentType, string> = {
              quiz: "Trắc nghiệm",
              essay: "Tự luận",
              speaking: "Ghi âm",
              handwriting: "Chữ Hán",
            };

            return (
              <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {lessonObj && (
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                          {lessonObj.title}
                        </span>
                      )}
                      {types.map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800"
                        >
                          {typeNames[t]}
                        </span>
                      ))}
                      {a.due_date && (
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="h-3.5 w-3.5" /> Hạn: {a.due_date}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-bold text-slate-900">{a.title}</h3>
                    {a.instructions && (
                      <p className="mt-1 text-sm text-slate-600">{a.instructions}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {sub ? (
                      sub.status === "graded" ? (
                        <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" />
                          Tổng điểm: {sub.score}/{sub.max_score}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                          Đã nộp • Chờ GV chấm
                        </span>
                      )
                    ) : (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                        Chưa làm
                      </span>
                    )}

                    {sub && (
                      <button
                        onClick={() => {
                          setReviewAssignmentId(isReview ? null : a.id);
                          setActiveAssignment(null);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {isReview ? "Ẩn đáp án" : "Xem lại bài & Đáp án"}
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setActiveAssignment(isOpen ? null : a);
                        setReviewAssignmentId(null);
                      }}
                      className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
                    >
                      {isOpen ? "Đóng" : sub ? "Làm lại" : "Làm bài"}
                    </button>
                  </div>
                </div>

                {isReview && sub && (
                  <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">
                    <div className="rounded-xl bg-slate-50 p-3 text-sm">
                      <div className="font-semibold text-slate-800">Chi tiết điểm từng phần:</div>
                      <div className="mt-1 flex flex-wrap gap-3 text-xs">
                        {types.includes("quiz") && (
                          <span className="rounded bg-white px-2.5 py-1 shadow-sm">
                            Trắc nghiệm: <strong>{sub.quiz_score}/{sub.quiz_max_score}</strong>
                          </span>
                        )}
                        {types.includes("essay") && (
                          <span className="rounded bg-white px-2.5 py-1 shadow-sm">
                            Tự luận:{" "}
                            <strong>
                              {sub.essay_score !== null ? `${sub.essay_score}/${sub.essay_max_score}` : "Chờ GV chấm"}
                            </strong>
                          </span>
                        )}
                        {types.includes("speaking") && (
                          <span className="rounded bg-white px-2.5 py-1 shadow-sm">
                            Ghi âm:{" "}
                            <strong>
                              {sub.speaking_score !== null ? `${sub.speaking_score}/${sub.speaking_max_score}` : "Chờ GV chấm"}
                            </strong>
                          </span>
                        )}
                        {types.includes("handwriting") && (
                          <span className="rounded bg-white px-2.5 py-1 shadow-sm">
                            Chữ Hán:{" "}
                            <strong>
                              {sub.handwriting_score !== null ? `${sub.handwriting_score}/${sub.handwriting_max_score}` : "Chờ GV chấm"}
                            </strong>
                          </span>
                        )}
                      </div>
                      {sub.teacher_feedback && (
                        <div className="mt-2 text-emerald-800">
                          <strong>Nhận xét của giáo viên:</strong> {sub.teacher_feedback}
                        </div>
                      )}
                    </div>

                    {types.includes("quiz") && (a.quiz_json || []).length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold text-slate-800">Đáp án Trắc nghiệm:</h4>
                        {(a.quiz_json || []).map((q, qIdx) => {
                          const chosen = sub.quiz_answers?.[qIdx] ?? -1;
                          const isCorrect = chosen === q.correctIndex;
                          return (
                            <div
                              key={qIdx}
                              className={`rounded-xl border p-3.5 text-sm ${
                                isCorrect ? "border-emerald-200 bg-emerald-50/60" : "border-red-200 bg-red-50/60"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2 font-medium text-slate-900">
                                <span>
                                  Câu {qIdx + 1}: {q.question}
                                </span>
                                {isCorrect ? (
                                  <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-700">
                                    <CheckCircle2 className="h-4 w-4" /> Đúng
                                  </span>
                                ) : (
                                  <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-red-700">
                                    <XCircle className="h-4 w-4" /> Sai
                                  </span>
                                )}
                              </div>
                              <div className="mt-1.5 text-xs text-slate-700">
                                Bạn chọn:{" "}
                                <strong>{chosen >= 0 ? q.options[chosen] : "Chưa chọn"}</strong>
                                {!isCorrect && (
                                  <span className="ml-3 text-emerald-700">
                                    → Đáp án đúng: <strong>{q.options[q.correctIndex]}</strong>
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {types.includes("essay") && (a.essay_json || []).length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-sm font-bold text-slate-800">Bài làm Tự luận của bạn:</h4>
                        {(a.essay_json || []).map((ep, idx) => (
                          <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                            <div className="font-semibold text-slate-800">
                              Câu {idx + 1}: {ep.prompt}
                            </div>
                            <div className="mt-1 text-slate-700">
                              Trả lời: {sub.essay_answers?.[idx] || "(Trống)"}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {isOpen && (
                  <div className="mt-5 space-y-6 border-t border-slate-200 pt-5">
                    {types.includes("quiz") && (a.quiz_json || []).length > 0 && (
                      <div className="space-y-4">
                        <h4 className="font-bold text-slate-800">Phần Trắc nghiệm</h4>
                        {(a.quiz_json || []).map((q, qIdx) => (
                          <div key={qIdx} className="rounded-xl bg-slate-50 p-4">
                            <p className="mb-3 font-medium text-slate-900">
                              Câu {qIdx + 1}: {q.question}
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {q.options.map((opt, oIdx) => (
                                <label
                                  key={oIdx}
                                  className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm ${
                                    quizAnswers[qIdx] === oIdx
                                      ? "border-rose-500 bg-rose-50 font-medium text-rose-900"
                                      : "border-slate-200 bg-white hover:bg-slate-50"
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={`q-${a.id}-${qIdx}`}
                                    checked={quizAnswers[qIdx] === oIdx}
                                    onChange={() =>
                                      setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                    }
                                    className="accent-rose-600"
                                  />
                                  {opt}
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {types.includes("essay") && (a.essay_json || []).length > 0 && (
                      <div className="space-y-4">
                        <h4 className="font-bold text-slate-800">Phần Tự luận</h4>
                        {(a.essay_json || []).map((ep, idx) => (
                          <div key={idx} className="rounded-xl bg-slate-50 p-4">
                            <p className="mb-2 text-sm font-medium text-slate-900">
                              Câu {idx + 1}: {ep.prompt} ({ep.maxPoints} điểm)
                            </p>
                            <textarea
                              rows={3}
                              value={essayAnswers[idx] || ""}
                              onChange={(e) =>
                                setEssayAnswers((prev) => ({ ...prev, [idx]: e.target.value }))
                              }
                              placeholder="Nhập câu trả lời tiếng Trung hoặc giải thích của bạn..."
                              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {types.includes("speaking") && (
                      <div className="space-y-4">
                        <h4 className="font-bold text-slate-800">Phần Ghi âm bài nói</h4>
                        {(a.speaking_prompts && a.speaking_prompts.length > 0
                          ? a.speaking_prompts
                          : [{ prompt: "Thu âm bài đọc / nói theo yêu cầu", maxPoints: 10 }]
                        ).map((sp, idx) => (
                          <div key={idx} className="space-y-2 rounded-xl bg-slate-50 p-4">
                            <p className="text-sm font-medium text-slate-900">
                              Bài nói {idx + 1}: {sp.prompt} ({sp.maxPoints} điểm)
                            </p>
                            <AudioRecorder
                              onRecorded={(blob) =>
                                setSpeakingBlobs((prev) => ({ ...prev, [idx]: blob }))
                              }
                            />
                            <input
                              type="file"
                              accept="audio/*"
                              onChange={(e) =>
                                setSpeakingFiles((prev) => ({
                                  ...prev,
                                  [idx]: e.target.files?.[0] || null,
                                }))
                              }
                              className="text-xs text-slate-600"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {types.includes("handwriting") && (
                      <div className="space-y-3 rounded-xl bg-slate-50 p-4">
                        <h4 className="font-bold text-slate-800">
                          Phần Ghi chữ Hán ({a.handwriting_max_score || 10} điểm)
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700">
                            <Camera className="h-4 w-4" /> Chụp ảnh trực tiếp
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              onChange={(e) => setHandwritingFile(e.target.files?.[0] || null)}
                              className="hidden"
                            />
                          </label>
                          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                            <ImageIcon className="h-4 w-4" /> Tải ảnh lên
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => setHandwritingFile(e.target.files?.[0] || null)}
                              className="hidden"
                            />
                          </label>
                          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                            <Upload className="h-4 w-4" /> Tải file lên (PDF/Word/Ảnh)
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,image/*"
                              onChange={(e) => setHandwritingFile(e.target.files?.[0] || null)}
                              className="hidden"
                            />
                          </label>
                        </div>
                        {handwritingFile && (
                          <p className="text-xs font-medium text-emerald-700">
                            Đã chọn: {handwritingFile.name}
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      disabled={submitting}
                      onClick={() => handleSubmitAssignment(a)}
                      className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {submitting ? "Đang nộp bài..." : "Nộp toàn bộ bài tập"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "progress" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium uppercase text-slate-500">Tổng bài tập</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{assignments.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium uppercase text-slate-500">Đã hoàn thành</div>
              <div className="mt-1 text-2xl font-bold text-emerald-600">{completedCount}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium uppercase text-slate-500">Tỷ lệ chuyên cần</div>
              <div className="mt-1 text-2xl font-bold text-rose-600">{completionRate}%</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium uppercase text-slate-500">Điểm TB (quy đổi 10)</div>
              <div className="mt-1 text-2xl font-bold text-amber-600">{avgScore10}</div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Bài tập</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Điểm tổng</th>
                  <th className="px-4 py-3">Nhận xét giáo viên</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {assignments.map((a) => {
                  const sub = getSubmission(a.id);
                  return (
                    <tr key={a.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{a.title}</td>
                      <td className="px-4 py-3">
                        {!sub ? (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                            Chưa nộp
                          </span>
                        ) : sub.status === "graded" ? (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            Đã chấm xong
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                            Chờ GV chấm
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {sub?.status === "graded" && sub.score !== null
                          ? `${sub.score}/${sub.max_score}`
                          : sub
                          ? `TN: ${sub.quiz_score}/${sub.quiz_max_score} (Chờ chấm)`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {sub?.teacher_feedback || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "account" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Mã ID Học viên của bạn</h2>
            <p className="text-xs text-slate-500">
              Mỗi học viên có một ID duy nhất gồm 10 chữ số để giáo viên tra cứu tiến độ học tập.
            </p>
            <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
              <span className="font-mono text-lg font-bold tracking-wider text-rose-700">
                {profile.student_code || "Đang cập nhật"}
              </span>
              {profile.student_code && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(profile.student_code || "");
                    alert(`Đã copy ID học viên: ${profile.student_code}`);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 shadow-sm hover:bg-rose-100"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy ID
                </button>
              )}
            </div>
            <div className="text-xs text-slate-600">
              Email đăng nhập: <strong>{profile.email}</strong>
            </div>
          </div>

          <form
            onSubmit={handleUpdateAccount}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">Chỉnh sửa thông tin & Đổi mật khẩu</h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Họ và tên</label>
              <input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Mật khẩu mới (để trống nếu không đổi)
              </label>
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              disabled={savingAccount}
              type="submit"
              className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {savingAccount ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
