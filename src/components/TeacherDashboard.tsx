"use client";

import { useState, useEffect, useCallback } from "react";
import {
  supabase,
  Profile,
  Lesson,
  Assignment,
  Submission,
  QuizQuestion,
  PromptItem,
  ClassRoom,
  HskLevel,
  AssignmentType,
} from "@/lib/supabase";
import DateInputVN from "./DateInputVN";
import {
  BookPlus,
  ClipboardPlus,
  Users,
  Plus,
  Trash2,
  Check,
  GraduationCap,
  Copy,
  FileUp,
  Sparkles,
  Pencil,
  Search,
  Share2,
} from "lucide-react";

function itemBelongsToClass(itemClassIds: string[] | undefined, itemClassId: string | null, classId: string) {
  const ids = itemClassIds && itemClassIds.length > 0 ? itemClassIds : itemClassId ? [itemClassId] : [];
  return ids.length === 0 || ids.includes(classId);
}

export default function TeacherDashboard() {
  const [tab, setTab] = useState<"progress" | "classes" | "lessons" | "assignments">("progress");

  const [hskFilter, setHskFilter] = useState<HskLevel>("HSK1");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [classListHsk, setClassListHsk] = useState<HskLevel>("HSK1");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentDetail, setSelectedStudentDetail] = useState<Profile | null>(null);

  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [cHsk, setCHsk] = useState<HskLevel>("HSK1");
  const [cName, setCName] = useState("");
  const [cSchedule, setCSchedule] = useState("");
  const [savingClass, setSavingClass] = useState(false);

  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lClassIds, setLClassIds] = useState<string[]>([]);
  const [lTitle, setLTitle] = useState("");
  const [lDesc, setLDesc] = useState("");
  const [lVideo, setLVideo] = useState("");
  const [lPdfFile, setLPdfFile] = useState<File | null>(null);
  const [lVocabText, setLVocabText] = useState("你好 | nǐ hǎo | Xin chào\n谢谢 | xièxie | Cảm ơn");
  const [savingLesson, setSavingLesson] = useState(false);

  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [aClassIds, setAClassIds] = useState<string[]>([]);
  const [aLessonId, setALessonId] = useState("");
  const [aTitle, setATitle] = useState("");
  const [aTypes, setATypes] = useState<AssignmentType[]>(["quiz"]);
  const [aInstructions, setAInstructions] = useState("");
  const [aDueDate, setADueDate] = useState("");
  const [quizList, setQuizList] = useState<QuizQuestion[]>([
    { question: "Từ '你好' đọc là gì?", options: ["nǐ hǎo", "xièxie", "zàijiàn", "duìbuqǐ"], correctIndex: 0 },
  ]);
  const [essayList, setEssayList] = useState<PromptItem[]>([
    { prompt: "Dịch câu sau sang tiếng Trung: Hôm nay bạn có khỏe không?", maxPoints: 5 },
  ]);
  const [speakingList, setSpeakingList] = useState<PromptItem[]>([
    { prompt: "Đọc to bài hội thoại 1 trong sách giáo khoa", maxPoints: 5 },
  ]);
  const [handwritingMax, setHandwritingMax] = useState<number>(10);
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [showJsonPaste, setShowJsonPaste] = useState(false);
  const [jsonPasteText, setJsonPasteText] = useState("");

  const [reuseTarget, setReuseTarget] = useState<{ kind: "lesson" | "assignment"; id: string; currentIds: string[] } | null>(null);
  const [reuseSelectedIds, setReuseSelectedIds] = useState<string[]>([]);

  const [gradingSubId, setGradingSubId] = useState<string | null>(null);
  const [gEssay, setGEssay] = useState<number>(0);
  const [gSpeaking, setGSpeaking] = useState<number>(0);
  const [gHandwriting, setGHandwriting] = useState<number>(0);
  const [gFeedback, setGFeedback] = useState<string>("");

  const loadAll = useCallback(async () => {
    const [{ data: cData }, { data: lData }, { data: aData }, { data: stData }, { data: sData }] =
      await Promise.all([
        supabase.from("classes").select("*").order("created_at", { ascending: false }),
        supabase.from("lessons").select("*").order("created_at", { ascending: false }),
        supabase.from("assignments").select("*").order("created_at", { ascending: false }),
        supabase.from("profiles").select("*").eq("role", "student").order("full_name"),
        supabase.from("submissions").select("*"),
      ]);
    if (cData) setClasses(cData);
    if (lData) setLessons(lData);
    if (aData) setAssignments(aData);
    if (stData) setStudents(stData);
    if (sData) setSubmissions(sData);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const generateUniqueClassCode = () => {
    const existing = new Set(classes.map((c) => c.join_code));
    let code = "";
    do {
      code = String(Math.floor(100000 + Math.random() * 900000));
    } while (existing.has(code));
    return code;
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingClass(true);
    try {
      if (editingClassId) {
        const { error } = await supabase
          .from("classes")
          .update({ hsk_level: cHsk, name: cName.trim(), schedule: cSchedule.trim() })
          .eq("id", editingClassId);
        if (error) throw error;
        alert("Đã cập nhật lớp học!");
      } else {
        const code = generateUniqueClassCode();
        const { error } = await supabase.from("classes").insert({
          hsk_level: cHsk,
          name: cName.trim(),
          schedule: cSchedule.trim(),
          join_code: code,
        });
        if (error) throw error;
        alert(`Đã tạo lớp ${cHsk} - ${cName} với mã lớp duy nhất: ${code}`);
      }
      setEditingClassId(null);
      setCName("");
      setCSchedule("");
      loadAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi lưu lớp học");
    } finally {
      setSavingClass(false);
    }
  };

  const handleDeleteClass = async (id: string) => {
    if (!confirm("Xóa lớp học này?")) return;
    await supabase.from("classes").delete().eq("id", id);
    loadAll();
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLesson(true);
    try {
      let pdfUrl = "";
      if (lPdfFile) {
        const ext = (lPdfFile.name.split(".").pop() || "pdf").replace(/[^a-zA-Z0-9]/g, "") || "pdf";
        const path = `lessons/${Date.now()}.${ext}`;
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

      const payload: Record<string, unknown> = {
        class_ids: lClassIds,
        class_id: lClassIds[0] || null,
        title: lTitle,
        description: lDesc,
        vocab_json: vocabJson,
        video_url: lVideo,
      };
      if (pdfUrl) payload.pdf_url = pdfUrl;

      if (editingLessonId) {
        const { error } = await supabase.from("lessons").update(payload).eq("id", editingLessonId);
        if (error) throw error;
        alert("Đã cập nhật bài học!");
      } else {
        const { error } = await supabase.from("lessons").insert(payload);
        if (error) throw error;
        alert("Đã đăng bài học mới!");
      }
      setEditingLessonId(null);
      setLTitle("");
      setLDesc("");
      setLVideo("");
      setLPdfFile(null);
      setLClassIds([]);
      loadAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi lưu bài học");
    } finally {
      setSavingLesson(false);
    }
  };

  const startEditLesson = (l: Lesson) => {
    setEditingLessonId(l.id);
    setLClassIds(l.class_ids && l.class_ids.length > 0 ? l.class_ids : l.class_id ? [l.class_id] : []);
    setLTitle(l.title);
    setLDesc(l.description || "");
    setLVideo(l.video_url || "");
    setLVocabText(
      (l.vocab_json || []).map((v) => `${v.hanzi} | ${v.pinyin} | ${v.meaning}`).join("\n")
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteLesson = async (id: string) => {
    if (!confirm("Xóa bài học này?")) return;
    await supabase.from("lessons").delete().eq("id", id);
    loadAll();
  };

  const buildDynamicAiPrompt = () => {
    const partsDesc: string[] = [];
    const schemaParts: string[] = [];
    if (aTypes.includes("quiz")) {
      partsDesc.push("5 câu Trắc nghiệm (quiz)");
      schemaParts.push(`  "quiz": [
    { "question": "Câu hỏi trắc nghiệm", "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"], "correctIndex": 0 }
  ]`);
    }
    if (aTypes.includes("essay")) {
      partsDesc.push("5 câu Tự luận (essay)");
      schemaParts.push(`  "essay": [
    { "prompt": "Yêu cầu câu tự luận (dịch câu / đặt câu / trả lời)", "maxPoints": 2 }
  ]`);
    }
    if (aTypes.includes("speaking")) {
      partsDesc.push("3 bài Ghi âm nói (speaking)");
      schemaParts.push(`  "speaking": [
    { "prompt": "Câu hoặc đoạn hội thoại cần đọc/nói", "maxPoints": 3 }
  ]`);
    }
    if (aTypes.includes("handwriting")) {
      partsDesc.push("1 bài Tập viết chữ Hán (handwritingInstructions)");
      schemaParts.push(`  "handwritingInstructions": "Hướng dẫn viết các chữ Hán trọng tâm của bài"`);
    }

    return `Dựa vào bài khóa tiếng Trung tôi gửi kèm, hãy tạo bộ bài tập gồm: ${partsDesc.join(", ")}.
Xuất kết quả dưới dạng MỘT file JSON (hoặc đoạn mã JSON thuần) theo đúng cấu trúc sau để tôi nhập vào web:
{
${schemaParts.join(",\n")}
}`;
  };

  const parseAndLoadAiJson = (rawText: string) => {
    try {
      const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleaned);

      if (Array.isArray(parsed)) {
        setQuizList(
          parsed.map((item) => ({
            question: String(item.question || ""),
            options: Array.isArray(item.options) ? item.options.slice(0, 4).map(String) : ["", "", "", ""],
            correctIndex: typeof item.correctIndex === "number" ? item.correctIndex : 0,
          }))
        );
        if (!aTypes.includes("quiz")) setATypes((p) => [...p, "quiz"]);
        alert(`Đã nhập ${parsed.length} câu Trắc nghiệm từ AI!`);
      } else if (parsed && typeof parsed === "object") {
        if (Array.isArray(parsed.quiz)) {
          setQuizList(
            parsed.quiz.map((item: QuizQuestion) => ({
              question: String(item.question || ""),
              options: Array.isArray(item.options) ? item.options.slice(0, 4).map(String) : ["", "", "", ""],
              correctIndex: typeof item.correctIndex === "number" ? item.correctIndex : 0,
            }))
          );
        }
        if (Array.isArray(parsed.essay)) {
          setEssayList(
            parsed.essay.map((item: PromptItem) => ({
              prompt: String(item.prompt || ""),
              maxPoints: Number(item.maxPoints) || 2,
            }))
          );
        }
        if (Array.isArray(parsed.speaking)) {
          setSpeakingList(
            parsed.speaking.map((item: PromptItem) => ({
              prompt: String(item.prompt || ""),
              maxPoints: Number(item.maxPoints) || 3,
            }))
          );
        }
        if (parsed.handwritingInstructions) {
          setAInstructions((prev) =>
            prev ? `${prev}\n${parsed.handwritingInstructions}` : String(parsed.handwritingInstructions)
          );
        }
        alert("Đã nhập đầy đủ các phần bài tập từ AI thành công!");
      }
      setShowJsonPaste(false);
      setJsonPasteText("");
    } catch {
      alert("Không đọc được file/mã JSON. Hãy kiểm tra lại định dạng JSON từ AI.");
    }
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aTypes.length === 0) {
      alert("Vui lòng chọn ít nhất 1 loại bài tập!");
      return;
    }
    setSavingAssignment(true);
    try {
      const payload = {
        class_ids: aClassIds,
        class_id: aClassIds[0] || null,
        lesson_id: aLessonId || null,
        title: aTitle,
        type: aTypes[0],
        types: aTypes,
        instructions: aInstructions,
        quiz_json: aTypes.includes("quiz") ? quizList : [],
        essay_json: aTypes.includes("essay") ? essayList : [],
        speaking_prompts: aTypes.includes("speaking") ? speakingList : [],
        handwriting_max_score: aTypes.includes("handwriting") ? handwritingMax : 0,
        due_date: aDueDate || null,
      };

      if (editingAssignmentId) {
        const { error } = await supabase
          .from("assignments")
          .update(payload)
          .eq("id", editingAssignmentId);
        if (error) throw error;
        alert("Đã cập nhật bài tập!");
      } else {
        const { error } = await supabase.from("assignments").insert(payload);
        if (error) throw error;
        alert("Đã giao bài tập mới!");
      }
      setEditingAssignmentId(null);
      setATitle("");
      setAInstructions("");
      setADueDate("");
      setAClassIds([]);
      loadAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi lưu bài tập");
    } finally {
      setSavingAssignment(false);
    }
  };

  const startEditAssignment = (a: Assignment) => {
    setEditingAssignmentId(a.id);
    setAClassIds(a.class_ids && a.class_ids.length > 0 ? a.class_ids : a.class_id ? [a.class_id] : []);
    setALessonId(a.lesson_id || "");
    setATitle(a.title);
    setATypes(a.types && a.types.length > 0 ? a.types : a.type ? [a.type as AssignmentType] : ["quiz"]);
    setAInstructions(a.instructions || "");
    setADueDate(a.due_date || "");
    if (a.quiz_json?.length) setQuizList(a.quiz_json);
    if (a.essay_json?.length) setEssayList(a.essay_json);
    if (a.speaking_prompts?.length) setSpeakingList(a.speaking_prompts);
    setHandwritingMax(a.handwriting_max_score || 10);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!confirm("Xóa bài tập này?")) return;
    await supabase.from("assignments").delete().eq("id", id);
    loadAll();
  };

  const handleSaveReuse = async () => {
    if (!reuseTarget) return;
    const table = reuseTarget.kind === "lesson" ? "lessons" : "assignments";
    const { error } = await supabase
      .from(table)
      .update({ class_ids: reuseSelectedIds, class_id: reuseSelectedIds[0] || null })
      .eq("id", reuseTarget.id);
    if (error) alert(error.message);
    else {
      alert("Đã cập nhật danh sách lớp áp dụng!");
      setReuseTarget(null);
      loadAll();
    }
  };

  const handleSavePartGrades = async (sub: Submission, assignment: Assignment) => {
    const types = assignment.types?.length ? assignment.types : [assignment.type as AssignmentType];
    const qScore = types.includes("quiz") ? sub.quiz_score || 0 : 0;
    const eScore = types.includes("essay") ? gEssay : 0;
    const sScore = types.includes("speaking") ? gSpeaking : 0;
    const hScore = types.includes("handwriting") ? gHandwriting : 0;
    const total = qScore + eScore + sScore + hScore;

    const { error } = await supabase
      .from("submissions")
      .update({
        essay_score: types.includes("essay") ? eScore : null,
        speaking_score: types.includes("speaking") ? sScore : null,
        handwriting_score: types.includes("handwriting") ? hScore : null,
        score: total,
        teacher_feedback: gFeedback,
        status: "graded",
      })
      .eq("id", sub.id);

    if (error) alert(error.message);
    else {
      setGradingSubId(null);
      loadAll();
    }
  };

  const handleAssignStudentClass = async (studentId: string, classId: string) => {
    const { error } = await supabase
      .from("profiles")
      .update({ class_id: classId || null })
      .eq("id", studentId);
    if (error) alert(error.message);
    else loadAll();
  };

  const filteredClasses = classes.filter((c) => c.hsk_level === hskFilter);
  const isSearching = studentSearch.trim().length > 0;

  const filteredStudents = students.filter((st) => {
    if (isSearching) {
      const q = studentSearch.trim().toLowerCase();
      const matchName = st.full_name.toLowerCase().includes(q);
      const matchId = (st.student_code || "").includes(q);
      const matchEmail = st.email.toLowerCase().includes(q);
      return matchName || matchId || matchEmail;
    }
    if (!selectedClassId) return false;
    if (selectedClassId === "none") return !st.class_id;
    return st.class_id === selectedClassId;
  });

  const renderClassBadges = (ids: string[] | undefined, legacyId: string | null) => {
    const list = ids && ids.length > 0 ? ids : legacyId ? [legacyId] : [];
    if (list.length === 0) return "Tất cả lớp";
    return list
      .map((id) => {
        const c = classes.find((cl) => cl.id === id);
        return c ? `${c.hsk_level} - ${c.name}` : "";
      })
      .filter(Boolean)
      .join(", ");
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
          Học viên & Chấm bài
        </button>
        <button
          onClick={() => setTab("classes")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "classes" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <GraduationCap className="h-4 w-4" />
          Quản lý Lớp học ({classes.length})
        </button>
        <button
          onClick={() => setTab("lessons")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "lessons" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BookPlus className="h-4 w-4" />
          Bài học ({lessons.length})
        </button>
        <button
          onClick={() => setTab("assignments")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "assignments" ? "bg-rose-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ClipboardPlus className="h-4 w-4" />
          Bài tập ({assignments.length})
        </button>
      </div>

      {reuseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="mb-3 text-lg font-bold text-slate-900">Chọn các lớp áp dụng</h3>
            <div className="mb-4 max-h-60 space-y-2 overflow-y-auto">
              {classes.map((c) => {
                const checked = reuseSelectedIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-2.5 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setReuseSelectedIds((prev) =>
                          checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      className="accent-rose-600"
                    />
                    <span className="font-semibold text-rose-700">{c.hsk_level}</span>
                    <span>{c.name}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setReuseTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveReuse}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Lưu áp dụng
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "progress" && (
        <div className="space-y-6">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Tìm nhanh theo Tên hoặc ID học sinh (10 số)..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
              />
            </div>

            {!isSearching && (
              <div className="space-y-3 border-t border-slate-100 pt-3">
                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase text-slate-500">
                    Bước 1: Chọn khóa HSK
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["HSK1", "HSK2", "HSK3", "HSK4", "HSK5"] as HskLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => {
                          setHskFilter(lvl);
                          setSelectedClassId("");
                        }}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                          hskFilter === lvl
                            ? "bg-slate-900 text-white"
                            : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {lvl} ({classes.filter((c) => c.hsk_level === lvl).length} lớp)
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase text-slate-500">
                    Bước 2: Chọn lớp thuộc khóa {hskFilter}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {filteredClasses.length === 0 && (
                      <span className="text-xs text-slate-400">Chưa có lớp nào trong khóa {hskFilter}.</span>
                    )}
                    {filteredClasses.map((c) => {
                      const cnt = students.filter((s) => s.class_id === c.id).length;
                      return (
                        <button
                          key={c.id}
                          onClick={() => setSelectedClassId(c.id)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                            selectedClassId === c.id
                              ? "bg-rose-600 text-white"
                              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {c.name} ({cnt} học viên)
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setSelectedClassId("none")}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                        selectedClassId === "none"
                          ? "bg-amber-600 text-white"
                          : "border border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      Chưa xếp lớp ({students.filter((s) => !s.class_id).length})
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Danh sách học viên ({filteredStudents.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">ID (10 số)</th>
                    <th className="px-4 py-3">Học viên</th>
                    <th className="px-4 py-3">Lớp học</th>
                    <th className="px-4 py-3">Tiến độ</th>
                    <th className="px-4 py-3">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredStudents.map((st) => {
                    const stAssignments = assignments.filter((a) =>
                      st.class_id ? itemBelongsToClass(a.class_ids, a.class_id, st.class_id) : false
                    );
                    const stSubs = submissions.filter(
                      (s) =>
                        s.student_id === st.id && stAssignments.some((a) => a.id === s.assignment_id)
                    );
                    const pct =
                      stAssignments.length > 0
                        ? Math.round((stSubs.length / stAssignments.length) * 100)
                        : 0;

                    return (
                      <tr key={st.id}>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-rose-700">
                          {st.student_code || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{st.full_name}</div>
                          <div className="text-xs text-slate-500">{st.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={st.class_id || ""}
                            onChange={(e) => handleAssignStudentClass(st.id, e.target.value)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            <option value="">-- Chưa xếp lớp --</option>
                            {classes.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.hsk_level} - {c.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-600">
                              {stSubs.length}/{stAssignments.length}
                            </span>
                            <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() =>
                              setSelectedStudentDetail(
                                selectedStudentDetail?.id === st.id ? null : st
                              )
                            }
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            {selectedStudentDetail?.id === st.id ? "Đóng" : "Xem bài nộp"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              {selectedStudentDetail
                ? `Bài nộp của học viên: ${selectedStudentDetail.full_name}`
                : "Danh sách bài nộp & Chấm điểm từng phần"}
            </h2>
            <div className="space-y-4">
              {submissions
                .filter((sub) => {
                  if (selectedStudentDetail) return sub.student_id === selectedStudentDetail.id;
                  return filteredStudents.some((st) => st.id === sub.student_id);
                })
                .map((sub) => {
                  const student = students.find((s) => s.id === sub.student_id);
                  const assignment = assignments.find((a) => a.id === sub.assignment_id);
                  if (!student || !assignment) return null;
                  const types = assignment.types?.length
                    ? assignment.types
                    : [assignment.type as AssignmentType];

                  return (
                    <div key={sub.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">{student.full_name}</span>
                          <span className="mx-2 text-slate-400">•</span>
                          <span className="font-medium text-rose-600">{assignment.title}</span>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            sub.status === "graded"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {sub.status === "graded"
                            ? `Tổng điểm: ${sub.score}/${sub.max_score}`
                            : "Chờ giáo viên chấm"}
                        </span>
                      </div>

                      {types.includes("quiz") && (
                        <div className="mt-2 text-xs text-slate-600">
                          Trắc nghiệm (tự chấm): <strong>{sub.quiz_score}/{sub.quiz_max_score}</strong>
                        </div>
                      )}

                      {types.includes("essay") && (assignment.essay_json || []).length > 0 && (
                        <div className="mt-3 space-y-1.5 rounded-lg bg-slate-50 p-3 text-xs">
                          <div className="font-semibold text-slate-800">Bài làm Tự luận:</div>
                          {(assignment.essay_json || []).map((ep, idx) => (
                            <div key={idx}>
                              <span className="font-medium">{idx + 1}. {ep.prompt}:</span>{" "}
                              <span className="text-slate-700">{sub.essay_answers?.[idx] || "(Trống)"}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {types.includes("speaking") && (sub.speaking_urls || []).length > 0 && (
                        <div className="mt-3 space-y-2">
                          <div className="text-xs font-semibold text-slate-700">File ghi âm:</div>
                          {(sub.speaking_urls || []).map((u, idx) => (
                            <audio key={idx} controls src={u} className="w-full max-w-md" />
                          ))}
                        </div>
                      )}

                      {types.includes("handwriting") && sub.file_url && (
                        <div className="mt-3">
                          <div className="mb-1 text-xs font-semibold text-slate-700">Bài viết chữ Hán:</div>
                          {sub.file_url.match(/\.(jpg|jpeg|png|webp|gif)/i) ? (
                            <a href={sub.file_url} target="_blank" rel="noreferrer">
                              <img
                                src={sub.file_url}
                                alt="Chữ Hán"
                                className="max-h-56 rounded-lg border border-slate-200 object-contain"
                              />
                            </a>
                          ) : (
                            <a
                              href={sub.file_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-semibold text-rose-600 underline"
                            >
                              Mở file bài làm chữ Hán
                            </a>
                          )}
                        </div>
                      )}

                      <div className="mt-3">
                        {gradingSubId === sub.id ? (
                          <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs">
                            <div className="flex flex-wrap gap-3">
                              {types.includes("essay") && (
                                <label className="flex items-center gap-1">
                                  Điểm Tự luận (tối đa {sub.essay_max_score}):
                                  <input
                                    type="number"
                                    min={0}
                                    max={sub.essay_max_score}
                                    value={gEssay}
                                    onChange={(e) => setGEssay(Number(e.target.value))}
                                    className="w-16 rounded border border-slate-300 bg-white px-2 py-1"
                                  />
                                </label>
                              )}
                              {types.includes("speaking") && (
                                <label className="flex items-center gap-1">
                                  Điểm Ghi âm (tối đa {sub.speaking_max_score}):
                                  <input
                                    type="number"
                                    min={0}
                                    max={sub.speaking_max_score}
                                    value={gSpeaking}
                                    onChange={(e) => setGSpeaking(Number(e.target.value))}
                                    className="w-16 rounded border border-slate-300 bg-white px-2 py-1"
                                  />
                                </label>
                              )}
                              {types.includes("handwriting") && (
                                <label className="flex items-center gap-1">
                                  Điểm Chữ Hán (tối đa {sub.handwriting_max_score}):
                                  <input
                                    type="number"
                                    min={0}
                                    max={sub.handwriting_max_score}
                                    value={gHandwriting}
                                    onChange={(e) => setGHandwriting(Number(e.target.value))}
                                    className="w-16 rounded border border-slate-300 bg-white px-2 py-1"
                                  />
                                </label>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <input
                                type="text"
                                value={gFeedback}
                                onChange={(e) => setGFeedback(e.target.value)}
                                placeholder="Nhận xét cho học sinh..."
                                className="min-w-[240px] flex-1 rounded border border-slate-300 bg-white px-3 py-1.5"
                              />
                              <button
                                onClick={() => handleSavePartGrades(sub, assignment)}
                                className="flex items-center gap-1 rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                              >
                                <Check className="h-3.5 w-3.5" /> Lưu & Cộng tổng điểm
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setGradingSubId(sub.id);
                              setGEssay(sub.essay_score ?? sub.essay_max_score ?? 0);
                              setGSpeaking(sub.speaking_score ?? sub.speaking_max_score ?? 0);
                              setGHandwriting(sub.handwriting_score ?? sub.handwriting_max_score ?? 0);
                              setGFeedback(sub.teacher_feedback || "");
                            }}
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            Chấm điểm từng phần & Nhận xét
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

      {tab === "classes" && (
        <div className="grid gap-6 md:grid-cols-2">
          <form
            onSubmit={handleSaveClass}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">
              {editingClassId ? "Chỉnh sửa lớp học" : "Tạo lớp học mới"}
            </h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Chọn khóa HSK</label>
              <select
                value={cHsk}
                onChange={(e) => setCHsk(e.target.value as HskLevel)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="HSK1">HSK1</option>
                <option value="HSK2">HSK2</option>
                <option value="HSK3">HSK3</option>
                <option value="HSK4">HSK4</option>
                <option value="HSK5">HSK5</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Tên lớp</label>
              <input
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Ví dụ: Khai giảng 10/12"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Lịch học</label>
              <input
                value={cSchedule}
                onChange={(e) => setCSchedule(e.target.value)}
                placeholder="Ví dụ: Tối 2-4-6 (19:30 - 21:00)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {!editingClassId && (
              <p className="text-xs text-slate-500">
                Hệ thống sẽ tự động tạo 1 mã lớp duy nhất gồm 6 chữ số để bạn copy gửi học sinh.
              </p>
            )}
            <div className="flex gap-2">
              <button
                disabled={savingClass}
                type="submit"
                className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {savingClass ? "Đang lưu..." : editingClassId ? "Cập nhật lớp" : "Tạo lớp học"}
              </button>
              {editingClassId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingClassId(null);
                    setCName("");
                    setCSchedule("");
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-600"
                >
                  Hủy sửa
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Danh sách lớp theo khóa</h2>
            <div className="flex flex-wrap gap-1.5 pb-2">
              {(["HSK1", "HSK2", "HSK3", "HSK4", "HSK5"] as HskLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setClassListHsk(lvl)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    classListHsk === lvl
                      ? "bg-rose-600 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {lvl} ({classes.filter((c) => c.hsk_level === lvl).length})
                </button>
              ))}
            </div>
            {classes.filter((c) => c.hsk_level === classListHsk).length === 0 && (
              <p className="text-xs text-slate-400">Chưa có lớp nào thuộc khóa {classListHsk}.</p>
            )}
            {classes.filter((c) => c.hsk_level === classListHsk).map((c) => {
              const count = students.filter((s) => s.class_id === c.id).length;
              return (
                <div
                  key={c.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                        {c.hsk_level}
                      </span>
                      <span className="font-bold text-slate-900">{c.name}</span>
                    </div>
                    {c.schedule && <div className="mt-1 text-xs text-slate-500">{c.schedule}</div>}
                    <div className="mt-2 flex items-center gap-2">
                      <span className="rounded bg-rose-100 px-2 py-0.5 font-mono text-xs font-bold text-rose-700">
                        Mã lớp: {c.join_code}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(c.join_code);
                          alert(`Đã copy mã lớp: ${c.join_code}`);
                        }}
                        className="text-slate-500 hover:text-slate-800"
                        title="Copy mã lớp"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs text-slate-500">• {count} học viên</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingClassId(c.id);
                        setCHsk(c.hsk_level || "HSK1");
                        setCName(c.name);
                        setCSchedule(c.schedule || "");
                      }}
                      className="text-slate-500 hover:text-rose-600"
                      title="Sửa lớp"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteClass(c.id)}
                      className="text-slate-400 hover:text-red-600"
                      title="Xóa lớp"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "lessons" && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveLesson}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">
              {editingLessonId ? "Chỉnh sửa bài học" : "Thêm bài học ôn tập mới"}
            </h2>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Chọn lớp áp dụng (không tick = tất cả lớp)
              </label>
              <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                {classes.map((c) => {
                  const checked = lClassIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        checked ? "border-rose-500 bg-rose-50 text-rose-800" : "border-slate-200 bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setLClassIds((prev) =>
                            checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className="accent-rose-600"
                      />
                      <span>{c.hsk_level} - {c.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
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
              <label className="mb-1 block text-sm font-medium text-slate-700">Ghi chú / Tóm tắt</label>
              <textarea
                rows={2}
                value={lDesc}
                onChange={(e) => setLDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Link Video YouTube</label>
                <input
                  value={lVideo}
                  onChange={(e) => setLVideo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Tài liệu PDF</label>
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
                Từ vựng (Chữ Hán | Pinyin | Nghĩa)
              </label>
              <textarea
                rows={4}
                value={lVocabText}
                onChange={(e) => setLVocabText(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                disabled={savingLesson}
                type="submit"
                className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {savingLesson ? "Đang lưu..." : editingLessonId ? "Lưu chỉnh sửa" : "Đăng bài học"}
              </button>
              {editingLessonId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLessonId(null);
                    setLTitle("");
                    setLDesc("");
                    setLVideo("");
                    setLClassIds([]);
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-600"
                >
                  Hủy sửa
                </button>
              )}
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-lg font-bold text-slate-900">
              Danh sách bài học đã đăng ({lessons.length})
            </h3>
            <div className="space-y-3">
              {lessons.map((l) => (
                <div
                  key={l.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <div className="font-bold text-slate-900">{l.title}</div>
                    <div className="text-xs text-slate-500">
                      Áp dụng: {renderClassBadges(l.class_ids, l.class_id)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const cur = l.class_ids?.length ? l.class_ids : l.class_id ? [l.class_id] : [];
                        setReuseSelectedIds(cur);
                        setReuseTarget({ kind: "lesson", id: l.id, currentIds: cur });
                      }}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Share2 className="h-3.5 w-3.5" /> Giao cho lớp khác
                    </button>
                    <button
                      onClick={() => startEditLesson(l)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-rose-600"
                      title="Sửa"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteLesson(l.id)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:text-red-600"
                      title="Xóa"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "assignments" && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveAssignment}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">
              {editingAssignmentId ? "Chỉnh sửa bài tập" : "Giao bài tập mới cho học sinh"}
            </h2>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Giao cho lớp (tick từng lớp, không tick = tất cả lớp)
              </label>
              <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                {classes.map((c) => {
                  const checked = aClassIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        checked ? "border-rose-500 bg-rose-50 text-rose-800" : "border-slate-200 bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setAClassIds((prev) =>
                            checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className="accent-rose-600"
                      />
                      <span>{c.hsk_level} - {c.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Tiêu đề bài tập</label>
                <input
                  required
                  value={aTitle}
                  onChange={(e) => setATitle(e.target.value)}
                  placeholder="Ví dụ: BTVN Bài 1"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Thuộc bài học</label>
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
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Hạn nộp (Năm/Tháng/Ngày)
                </label>
                <DateInputVN value={aDueDate} onChange={setADueDate} />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Chọn dạng bài tập (có thể chọn nhiều loại kết hợp):
              </label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "quiz", label: "Trắc nghiệm" },
                    { id: "essay", label: "Tự luận" },
                    { id: "speaking", label: "Ghi âm" },
                    { id: "handwriting", label: "Chụp ảnh / Chữ Hán" },
                  ] as { id: AssignmentType; label: string }[]
                ).map((item) => {
                  const checked = aTypes.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
                        checked ? "border-rose-500 bg-rose-50 text-rose-800" : "border-slate-200 bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setATypes((prev) =>
                            checked ? prev.filter((t) => t !== item.id) : [...prev, item.id]
                          )
                        }
                        className="accent-rose-600"
                      />
                      {item.label}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <span className="text-xs font-medium text-amber-900">
                Tạo nhanh bằng AI (tự khớp {aTypes.length}/4 phần bạn đã chọn):
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(buildDynamicAiPrompt());
                    alert("Đã copy câu lệnh AI khớp đúng các phần bài tập bạn đã chọn!");
                  }}
                  className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Copy lệnh AI
                </button>
                <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                  <FileUp className="h-3.5 w-3.5" /> Tải file .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) parseAndLoadAiJson(await f.text());
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowJsonPaste(!showJsonPaste)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Dán JSON
                </button>
              </div>
            </div>

            {showJsonPaste && (
              <div className="space-y-2 rounded-xl border border-amber-200 bg-white p-3">
                <textarea
                  rows={5}
                  value={jsonPasteText}
                  onChange={(e) => setJsonPasteText(e.target.value)}
                  placeholder="Dán đoạn mã JSON do AI tạo vào đây..."
                  className="w-full rounded border border-slate-300 p-2 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => parseAndLoadAiJson(jsonPasteText)}
                  className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Nhập vào bài tập
                </button>
              </div>
            )}

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Hướng dẫn chung</label>
              <textarea
                rows={2}
                value={aInstructions}
                onChange={(e) => setAInstructions(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {aTypes.includes("quiz") && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800">
                    Phần Trắc nghiệm ({quizList.length} câu)
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setQuizList((p) => [...p, { question: "", options: ["", "", "", ""], correctIndex: 0 }])
                    }
                    className="flex items-center gap-1 rounded bg-white px-2.5 py-1 text-xs font-semibold text-rose-600 shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm câu
                  </button>
                </div>
                {quizList.map((q, qIdx) => (
                  <div key={qIdx} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
                    <div className="flex gap-2">
                      <input
                        required
                        value={q.question}
                        onChange={(e) => {
                          const c = [...quizList];
                          c[qIdx].question = e.target.value;
                          setQuizList(c);
                        }}
                        placeholder={`Câu ${qIdx + 1}`}
                        className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-sm"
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
                            name={`c-${qIdx}`}
                            checked={q.correctIndex === oIdx}
                            onChange={() => {
                              const c = [...quizList];
                              c[qIdx].correctIndex = oIdx;
                              setQuizList(c);
                            }}
                            className="accent-emerald-600"
                          />
                          <input
                            required
                            value={opt}
                            onChange={(e) => {
                              const c = [...quizList];
                              c[qIdx].options[oIdx] = e.target.value;
                              setQuizList(c);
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

            {aTypes.includes("essay") && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800">
                    Phần Tự luận ({essayList.length} câu)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEssayList((p) => [...p, { prompt: "", maxPoints: 2 }])}
                    className="flex items-center gap-1 rounded bg-white px-2.5 py-1 text-xs font-semibold text-rose-600 shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm câu
                  </button>
                </div>
                {essayList.map((ep, idx) => (
                  <div key={idx} className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-3">
                    <input
                      required
                      value={ep.prompt}
                      onChange={(e) => {
                        const c = [...essayList];
                        c[idx].prompt = e.target.value;
                        setEssayList(c);
                      }}
                      placeholder={`Đề tự luận ${idx + 1}`}
                      className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-sm"
                    />
                    <input
                      type="number"
                      min={1}
                      value={ep.maxPoints}
                      onChange={(e) => {
                        const c = [...essayList];
                        c[idx].maxPoints = Number(e.target.value);
                        setEssayList(c);
                      }}
                      className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                      title="Điểm tối đa"
                    />
                    {essayList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setEssayList(essayList.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {aTypes.includes("speaking") && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800">
                    Phần Ghi âm ({speakingList.length} bài)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSpeakingList((p) => [...p, { prompt: "", maxPoints: 3 }])}
                    className="flex items-center gap-1 rounded bg-white px-2.5 py-1 text-xs font-semibold text-rose-600 shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm bài nói
                  </button>
                </div>
                {speakingList.map((sp, idx) => (
                  <div key={idx} className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-3">
                    <input
                      required
                      value={sp.prompt}
                      onChange={(e) => {
                        const c = [...speakingList];
                        c[idx].prompt = e.target.value;
                        setSpeakingList(c);
                      }}
                      placeholder={`Đề bài nói ${idx + 1}`}
                      className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-sm"
                    />
                    <input
                      type="number"
                      min={1}
                      value={sp.maxPoints}
                      onChange={(e) => {
                        const c = [...speakingList];
                        c[idx].maxPoints = Number(e.target.value);
                        setSpeakingList(c);
                      }}
                      className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                      title="Điểm tối đa"
                    />
                    {speakingList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSpeakingList(speakingList.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {aTypes.includes("handwriting") && (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <span className="font-bold text-slate-800">Điểm tối đa phần Viết chữ Hán:</span>
                <input
                  type="number"
                  min={1}
                  value={handwritingMax}
                  onChange={(e) => setHandwritingMax(Number(e.target.value))}
                  className="w-20 rounded border border-slate-300 bg-white px-2.5 py-1"
                />
              </div>
            )}

            <div className="flex gap-2">
              <button
                disabled={savingAssignment}
                type="submit"
                className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {savingAssignment
                  ? "Đang lưu..."
                  : editingAssignmentId
                  ? "Lưu chỉnh sửa bài tập"
                  : "Giao bài tập"}
              </button>
              {editingAssignmentId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAssignmentId(null);
                    setATitle("");
                    setAInstructions("");
                    setADueDate("");
                    setAClassIds([]);
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-600"
                >
                  Hủy sửa
                </button>
              )}
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="mb-4 text-lg font-bold text-slate-900">
              Danh sách bài tập đã giao ({assignments.length})
            </h3>
            <div className="space-y-3">
              {assignments.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <div className="font-bold text-slate-900">{a.title}</div>
                    <div className="text-xs text-slate-500">
                      Lớp: {renderClassBadges(a.class_ids, a.class_id)}
                      {a.due_date ? ` • Hạn: ${a.due_date}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const cur = a.class_ids?.length ? a.class_ids : a.class_id ? [a.class_id] : [];
                        setReuseSelectedIds(cur);
                        setReuseTarget({ kind: "assignment", id: a.id, currentIds: cur });
                      }}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Share2 className="h-3.5 w-3.5" /> Giao cho lớp khác
                    </button>
                    <button
                      onClick={() => startEditAssignment(a)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-rose-600"
                      title="Sửa"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteAssignment(a.id)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:text-red-600"
                      title="Xóa"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
