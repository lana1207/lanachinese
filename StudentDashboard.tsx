"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase, Profile, Lesson, Assignment, Submission } from "@/lib/supabase";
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
} from "lucide-react";

function getYoutubeEmbedUrl(url: string) {
  if (!url) return "";
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : "";
}

export default function StudentDashboard({ profile }: { profile: Profile }) {
  const [tab, setTab] = useState<"lessons" | "assignments" | "progress">("lessons");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [showPinyin, setShowPinyin] = useState(true);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);

  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    const [{ data: lData }, { data: aData }, { data: sData }] = await Promise.all([
      supabase.from("lessons").select("*").order("created_at", { ascending: false }),
      supabase.from("assignments").select("*").order("created_at", { ascending: false }),
      supabase.from("submissions").select("*").eq("student_id", profile.id),
    ]);
    if (lData) {
      setLessons(lData);
      if (!selectedLesson && lData.length > 0) setSelectedLesson(lData[0]);
    }
    if (aData) setAssignments(aData);
    if (sData) setSubmissions(sData);
  }, [profile.id, selectedLesson]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  const handleSubmitQuiz = async (assignment: Assignment) => {
    setSubmitting(true);
    try {
      const questions = assignment.quiz_json || [];
      let score = 0;
      const answersArr = questions.map((q, idx) => {
        const chosen = quizAnswers[idx] ?? -1;
        if (chosen === q.correctIndex) score += 1;
        return chosen;
      });

      const { error } = await supabase.from("submissions").upsert(
        {
          assignment_id: assignment.id,
          student_id: profile.id,
          quiz_answers: answersArr,
          score,
          max_score: questions.length,
          status: "graded",
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "assignment_id,student_id" }
      );
      if (error) throw error;
      alert(`Đã nộp bài! Điểm của bạn: ${score}/${questions.length}`);
      setActiveAssignment(null);
      setQuizAnswers({});
      loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi khi nộp bài");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitFile = async (assignment: Assignment) => {
    const fileToUpload = recordedBlob
      ? new File([recordedBlob], `speaking-${Date.now()}.webm`, { type: "audio/webm" })
      : selectedFile;

    if (!fileToUpload) {
      alert("Vui lòng ghi âm hoặc chọn file/ảnh trước khi nộp.");
      return;
    }

    setSubmitting(true);
    try {
      const ext = fileToUpload.name.split(".").pop() || "bin";
      const filePath = `${profile.id}/${assignment.id}-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("homework-files")
        .upload(filePath, fileToUpload, { upsert: true });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("homework-files")
        .getPublicUrl(filePath);

      const { error } = await supabase.from("submissions").upsert(
        {
          assignment_id: assignment.id,
          student_id: profile.id,
          file_url: urlData.publicUrl,
          status: "submitted",
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "assignment_id,student_id" }
      );
      if (error) throw error;

      alert("Nộp bài thành công!");
      setActiveAssignment(null);
      setRecordedBlob(null);
      setSelectedFile(null);
      loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi tải file lên");
    } finally {
      setSubmitting(false);
    }
  };

  const completedCount = submissions.length;
  const totalAssignments = assignments.length;
  const completionRate = totalAssignments > 0 ? Math.round((completedCount / totalAssignments) * 100) : 0;

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      {/* Thanh điều hướng Tab */}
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
          Bài tập được giao ({assignments.length})
        </button>
        <button
          onClick={() => setTab("progress")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "progress" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Tiến độ của tôi
        </button>
      </div>

      {/* TAB 1: ÔN BÀI TRÊN LỚP */}
      {tab === "lessons" && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-2 md:col-span-1">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
              Danh sách bài học
            </h2>
            {lessons.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
                Chưa có bài học nào được đăng.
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
                        {showPinyin ? "Ẩn Pinyin để tự đọc" : "Hiện Pinyin"}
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
                            title="Nghe phát âm mẫu"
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
                Chọn một bài học ở bên trái để ôn lại kiến thức.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LÀM BÀI TẬP */}
      {tab === "assignments" && (
        <div className="space-y-4">
          {assignments.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              Hiện chưa có bài tập nào được giao.
            </p>
          )}

          {assignments.map((a) => {
            const sub = getSubmission(a.id);
            const isOpen = activeAssignment?.id === a.id;
            const typeLabel =
              a.type === "quiz"
                ? "Trắc nghiệm tự chấm"
                : a.type === "speaking"
                ? "Thu âm bài nói"
                : "Chụp ảnh viết chữ Hán";

            return (
              <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                        {typeLabel}
                      </span>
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

                  <div className="flex items-center gap-3">
                    {sub ? (
                      <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        {sub.score !== null ? `Đã nộp (${sub.score}/${sub.max_score ?? 10})` : "Đã nộp"}
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                        Chưa làm
                      </span>
                    )}

                    <button
                      onClick={() => {
                        setActiveAssignment(isOpen ? null : a);
                        setQuizAnswers({});
                        setRecordedBlob(null);
                        setSelectedFile(null);
                      }}
                      className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
                    >
                      {isOpen ? "Đóng" : sub ? "Xem / Nộp lại" : "Làm bài"}
                    </button>
                  </div>
                </div>

                {sub?.teacher_feedback && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                    <span className="font-semibold">Nhận xét của giáo viên:</span> {sub.teacher_feedback}
                  </div>
                )}

                {isOpen && (
                  <div className="mt-5 border-t border-slate-200 pt-5">
                    {a.type === "quiz" && (
                      <div className="space-y-5">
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
                                    name={`q-${qIdx}`}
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
                        <button
                          disabled={submitting}
                          onClick={() => handleSubmitQuiz(a)}
                          className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {submitting ? "Đang chấm điểm..." : "Nộp bài & Xem điểm ngay"}
                        </button>
                      </div>
                    )}

                    {a.type === "speaking" && (
                      <div className="space-y-4">
                        <AudioRecorder onRecorded={(blob) => setRecordedBlob(blob)} />
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-500">
                            Hoặc chọn file ghi âm có sẵn trên máy:
                          </label>
                          <input
                            type="file"
                            accept="audio/*"
                            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                            className="text-sm text-slate-600"
                          />
                        </div>
                        <button
                          disabled={submitting}
                          onClick={() => handleSubmitFile(a)}
                          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <Upload className="h-4 w-4" />
                          {submitting ? "Đang tải lên..." : "Nộp bài nói"}
                        </button>
                      </div>
                    )}

                    {a.type === "handwriting" && (
                      <div className="space-y-4">
                        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
                          <label className="mb-2 block text-sm font-medium text-slate-700">
                            Chọn ảnh hoặc chụp ảnh bài viết chữ Hán của bạn:
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                            className="text-sm text-slate-600"
                          />
                        </div>
                        <button
                          disabled={submitting}
                          onClick={() => handleSubmitFile(a)}
                          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <Upload className="h-4 w-4" />
                          {submitting ? "Đang tải ảnh..." : "Nộp ảnh viết chữ Hán"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: TIẾN ĐỘ CÁ NHÂN */}
      {tab === "progress" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium uppercase text-slate-500">Tổng bài tập</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{totalAssignments}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium uppercase text-slate-500">Đã hoàn thành</div>
              <div className="mt-1 text-2xl font-bold text-emerald-600">{completedCount}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium uppercase text-slate-500">Tỷ lệ hoàn thành</div>
              <div className="mt-1 text-2xl font-bold text-rose-600">{completionRate}%</div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Bài tập</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Điểm số</th>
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
                        {sub ? (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            Đã nộp
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            Chưa nộp
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {sub?.score !== null && sub?.score !== undefined
                          ? `${sub.score}/${sub.max_score ?? 10}`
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
    </div>
  );
}
