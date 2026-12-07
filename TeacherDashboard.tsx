"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase, Profile, Lesson, Assignment, Submission, QuizQuestion } from "@/lib/supabase";
import { BookPlus, ClipboardPlus, Users, Plus, Trash2, Check } from "lucide-react";

export default function TeacherDashboard() {
  const [tab, setTab] = useState<"lessons" | "assignments" | "progress">("progress");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  // Form Bài học mới
  const [lTitle, setLTitle] = useState("");
  const [lDesc, setLDesc] = useState("");
  const [lVideo, setLVideo] = useState("");
  const [lPdfFile, setLPdfFile] = useState<File | null>(null);
  const [lVocabText, setLVocabText] = useState("你好 | nǐ hǎo | Xin chào\n谢谢 | xièxie | Cảm ơn");
  const [savingLesson, setSavingLesson] = useState(false);

  // Form Bài tập mới
  const [aTitle, setATitle] = useState("");
  const [aType, setAType] = useState<"quiz" | "speaking" | "handwriting">("quiz");
  const [aLessonId, setALessonId] = useState("");
  const [aInstructions, setAInstructions] = useState("");
  const [aDueDate, setADueDate] = useState("");
  const [quizList, setQuizList] = useState<QuizQuestion[]>([
    { question: "Từ '你好' đọc là gì?", options: ["nǐ hǎo", "xièxie", "zàijiàn", "duìbuqǐ"], correctIndex: 0 },
  ]);
  const [savingAssignment, setSavingAssignment] = useState(false);

  // State chấm bài
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [gradeScore, setGradeScore] = useState<number>(10);
  const [gradeFeedback, setGradeFeedback] = useState<string>("");

  const loadAll = useCallback(async () => {
    const [{ data: lData }, { data: aData }, { data: stData }, { data: sData }] = await Promise.all([
      supabase.from("lessons").select("*").order("created_at", { ascending: false }),
      supabase.from("assignments").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").eq("role", "student").order("full_name"),
      supabase.from("submissions").select("*"),
    ]);
    if (lData) setLessons(lData);
    if (aData) setAssignments(aData);
    if (stData) setStudents(stData);
    if (sData) setSubmissions(sData);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLesson(true);
    try {
      let pdfUrl = "";
      if (lPdfFile) {
        const path = `lessons/${Date.now()}-${lPdfFile.name}`;
        const { error: upErr } = await supabase.storage.from("homework-files").upload(path, lPdfFile);
        if (upErr) throw upErr;
        pdfUrl = supabase.storage.from("homework-files").getPublicUrl(path).data.publicUrl;
      }

      const vocabJson = lVocabText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [hanzi = "", pinyin = "", meaning = ""] = line.split("|").map((s) => s.trim());
          return { hanzi, pinyin, meaning };
        });

      const { error } = await supabase.from("lessons").insert({
        title: lTitle,
        description: lDesc,
        video_url: lVideo,
        pdf_url: pdfUrl,
        vocab_json: vocabJson,
      });
      if (error) throw error;

      alert("Đã đăng bài học mới!");
      setLTitle("");
      setLDesc("");
      setLVideo("");
      setLPdfFile(null);
      loadAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi tạo bài học");
    } finally {
      setSavingLesson(false);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAssignment(true);
    try {
      const { error } = await supabase.from("assignments").insert({
        lesson_id: aLessonId || null,
        title: aTitle,
        type: aType,
        instructions: aInstructions,
        quiz_json: aType === "quiz" ? quizList : [],
        due_date: aDueDate || null,
      });
      if (error) throw error;

      alert("Đã giao bài tập mới!");
      setATitle("");
      setAInstructions("");
      setADueDate("");
      loadAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi giao bài tập");
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleSaveGrade = async (submissionId: string) => {
    try {
      const { error } = await supabase
        .from("submissions")
        .update({
          score: gradeScore,
          max_score: 10,
          teacher_feedback: gradeFeedback,
          status: "graded",
        })
        .eq("id", submissionId);
      if (error) throw error;
      setGradingId(null);
      loadAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi lưu điểm");
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setTab("progress")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "progress" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Users className="h-4 w-4" />
          Theo dõi tiến độ & Chấm bài
        </button>
        <button
          onClick={() => setTab("lessons")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "lessons" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BookPlus className="h-4 w-4" />
          Đăng bài ôn tập ({lessons.length})
        </button>
        <button
          onClick={() => setTab("assignments")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "assignments" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ClipboardPlus className="h-4 w-4" />
          Giao bài tập ({assignments.length})
        </button>
      </div>

      {/* TAB 1: THEO DÕI TIẾN ĐỘ & CHẤM BÀI */}
      {tab === "progress" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Tổng quan tiến độ học viên ({students.length} học sinh)
            </h2>
            {students.length === 0 ? (
              <p className="text-sm text-slate-500">
                Chưa có học viên nào đăng ký. Hãy gửi đường dẫn trang web để học viên tạo tài khoản.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Học viên</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Đã nộp</th>
                      <th className="px-4 py-3">Tiến độ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {students.map((st) => {
                      const stSubs = submissions.filter((s) => s.student_id === st.id);
                      const pct =
                        assignments.length > 0
                          ? Math.round((stSubs.length / assignments.length) * 100)
                          : 0;
                      return (
                        <tr key={st.id}>
                          <td className="px-4 py-3 font-semibold text-slate-900">{st.full_name}</td>
                          <td className="px-4 py-3 text-slate-500">{st.email}</td>
                          <td className="px-4 py-3">
                            {stSubs.length}/{assignments.length} bài
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full bg-emerald-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-xs font-medium text-slate-700">{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Danh sách bài nộp cần xem & chấm điểm ({submissions.length})
            </h2>
            <div className="space-y-4">
              {submissions.map((sub) => {
                const student = students.find((s) => s.id === sub.student_id);
                const assignment = assignments.find((a) => a.id === sub.assignment_id);
                if (!student || !assignment) return null;

                return (
                  <div key={sub.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900">{student.full_name}</span>
                        <span className="mx-2 text-slate-400">•</span>
                        <span className="font-medium text-rose-600">{assignment.title}</span>
                      </div>
                      <span className="text-xs text-slate-500">
                        Điểm hiện tại:{" "}
                        <strong>
                          {sub.score !== null ? `${sub.score}/${sub.max_score ?? 10}` : "Chưa chấm"}
                        </strong>
                      </span>
                    </div>

                    {sub.file_url && assignment.type === "speaking" && (
                      <div className="mt-3">
                        <audio controls src={sub.file_url} className="w-full max-w-md" />
                      </div>
                    )}

                    {sub.file_url && assignment.type === "handwriting" && (
                      <div className="mt-3">
                        <a href={sub.file_url} target="_blank" rel="noreferrer">
                          <img
                            src={sub.file_url}
                            alt="Bài viết chữ Hán"
                            className="max-h-64 rounded-lg border border-slate-200 object-contain"
                          />
                        </a>
                      </div>
                    )}

                    <div className="mt-3">
                      {gradingId === sub.id ? (
                        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3">
                          <input
                            type="number"
                            min={0}
                            max={10}
                            value={gradeScore}
                            onChange={(e) => setGradeScore(Number(e.target.value))}
                            className="w-20 rounded border border-slate-300 px-2 py-1 text-sm"
                            placeholder="Điểm"
                          />
                          <input
                            type="text"
                            value={gradeFeedback}
                            onChange={(e) => setGradeFeedback(e.target.value)}
                            className="min-w-[240px] flex-1 rounded border border-slate-300 px-3 py-1 text-sm"
                            placeholder="Nhận xét phát âm / nét chữ cho học sinh..."
                          />
                          <button
                            onClick={() => handleSaveGrade(sub.id)}
                            className="flex items-center gap-1 rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" /> Lưu điểm
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setGradingId(sub.id);
                            setGradeScore(sub.score ?? 10);
                            setGradeFeedback(sub.teacher_feedback || "");
                          }}
                          className="text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Chấm điểm & Viết nhận xét
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ĐĂNG BÀI ÔN TẬP */}
      {tab === "lessons" && (
        <form
          onSubmit={handleCreateLesson}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-bold text-slate-900">Thêm bài học ôn tập mới</h2>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Tên bài học</label>
            <input
              required
              value={lTitle}
              onChange={(e) => setLTitle(e.target.value)}
              placeholder="Ví dụ: Bài 1 - Chào hỏi cơ bản"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Ghi chú / Tóm tắt bài</label>
            <textarea
              rows={2}
              value={lDesc}
              onChange={(e) => setLDesc(e.target.value)}
              placeholder="Ngữ pháp trọng tâm của buổi học..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Link Video YouTube (Không công khai)
              </label>
              <input
                value={lVideo}
                onChange={(e) => setLVideo(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Tài liệu PDF đính kèm
              </label>
              <input
                type="file"
                accept=".pdf"
                onChange={(e) => setLPdfFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-slate-600"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Danh sách từ vựng (Mỗi dòng 1 từ theo mẫu: Chữ Hán | Pinyin | Nghĩa)
            </label>
            <textarea
              rows={4}
              value={lVocabText}
              onChange={(e) => setLVocabText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <button
            disabled={savingLesson}
            type="submit"
            className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {savingLesson ? "Đang lưu..." : "Đăng bài học"}
          </button>
        </form>
      )}

      {/* TAB 3: GIAO BÀI TẬP */}
      {tab === "assignments" && (
        <form
          onSubmit={handleCreateAssignment}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-bold text-slate-900">Giao bài tập mới cho học sinh</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Tiêu đề bài tập</label>
              <input
                required
                value={aTitle}
                onChange={(e) => setATitle(e.target.value)}
                placeholder="Ví dụ: Bài tập về nhà Buổi 1"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Loại bài tập</label>
              <select
                value={aType}
                onChange={(e) => setAType(e.target.value as "quiz" | "speaking" | "handwriting")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="quiz">Trắc nghiệm tự chấm điểm</option>
                <option value="speaking">Thu âm bài nói tiếng Trung</option>
                <option value="handwriting">Chụp ảnh viết chữ Hán</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Gắn với bài học</label>
              <select
                value={aLessonId}
                onChange={(e) => setALessonId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">-- Không gắn bài cụ thể --</option>
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Hạn nộp</label>
              <input
                type="date"
                value={aDueDate}
                onChange={(e) => setADueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Hướng dẫn làm bài</label>
            <textarea
              rows={2}
              value={aInstructions}
              onChange={(e) => setAInstructions(e.target.value)}
              placeholder="Ví dụ: Đọc to 5 câu hội thoại trang 12 rồi thu âm nộp lại..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {aType === "quiz" && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">Danh sách câu hỏi trắc nghiệm</h3>
                <button
                  type="button"
                  onClick={() =>
                    setQuizList((prev) => [
                      ...prev,
                      { question: "", options: ["", "", "", ""], correctIndex: 0 },
                    ])
                  }
                  className="flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 shadow-sm hover:bg-rose-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm câu hỏi
                </button>
              </div>

              {quizList.map((q, qIdx) => (
                <div key={qIdx} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      required
                      value={q.question}
                      onChange={(e) => {
                        const copy = [...quizList];
                        copy[qIdx].question = e.target.value;
                        setQuizList(copy);
                      }}
                      placeholder={`Nội dung câu hỏi ${qIdx + 1}`}
                      className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                    {quizList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQuizList(quizList.filter((_, i) => i !== qIdx))}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={q.correctIndex === oIdx}
                          onChange={() => {
                            const copy = [...quizList];
                            copy[qIdx].correctIndex = oIdx;
                            setQuizList(copy);
                          }}
                          title="Chọn làm đáp án đúng"
                          className="accent-emerald-600"
                        />
                        <input
                          required
                          value={opt}
                          onChange={(e) => {
                            const copy = [...quizList];
                            copy[qIdx].options[oIdx] = e.target.value;
                            setQuizList(copy);
                          }}
                          placeholder={`Đáp án ${oIdx + 1}`}
                          className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            disabled={savingAssignment}
            type="submit"
            className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {savingAssignment ? "Đang giao bài..." : "Giao bài tập"}
          </button>
        </form>
      )}
    </div>
  );
}
