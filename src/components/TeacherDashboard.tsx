"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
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
  X,
} from "lucide-react";

const HSK_LEVELS: HskLevel[] = ["HSK1", "HSK2", "HSK3", "HSK4", "HSK5"];

function itemBelongsToClass(itemClassIds: string[] | undefined, itemClassId: string | null, classId: string) {
  const ids = itemClassIds && itemClassIds.length > 0 ? itemClassIds : itemClassId ? [itemClassId] : [];
  return ids.length === 0 || ids.includes(classId);
}

function getStudentClassIds(st: Profile): string[] {
  if (st.class_ids && st.class_ids.length > 0) return st.class_ids;
  return st.class_id ? [st.class_id] : [];
}

function studentBelongsToClass(st: Profile, classId: string): boolean {
  return getStudentClassIds(st).includes(classId);
}

export default function TeacherDashboard() {
  const [tab, setTab] = useState<"progress" | "classes" | "lessons" | "assignments">("progress");

  // Tab 1: Học viên & Chấm bài filters
  const [hskFilter, setHskFilter] = useState<HskLevel>("HSK1");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentDetail, setSelectedStudentDetail] = useState<Profile | null>(null);

  // Tab 1: Danh sách bài nộp filters
  const [subHskFilter, setSubHskFilter] = useState<HskLevel | "ALL">("HSK1");
  const [subClassFilter, setSubClassFilter] = useState<string>("");
  const [subAssignmentFilter, setSubAssignmentFilter] = useState<string>("all");
  const [subStatusFilter, setSubStatusFilter] = useState<"all" | "submitted" | "graded">("all");

  // Tab 2: Danh sách lớp filter
  const [classListHsk, setClassListHsk] = useState<HskLevel | "ALL">("HSK1");

  // Tab 3 & 4 list filters
  const [lessonListHsk, setLessonListHsk] = useState<HskLevel | "ALL">("ALL");
  const [assignListHsk, setAssignListHsk] = useState<HskLevel | "ALL">("ALL");

  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  // Class CRUD
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [cHsk, setCHsk] = useState<HskLevel>("HSK1");
  const [cName, setCName] = useState("");
  const [cSchedule, setCSchedule] = useState("");
  const [savingClass, setSavingClass] = useState(false);

  // Lesson CRUD + AI + Clone
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lFormHsk, setLFormHsk] = useState<HskLevel>("HSK1");
  const [lClassIds, setLClassIds] = useState<string[]>([]);
  const [lTitle, setLTitle] = useState("");
  const [lDesc, setLDesc] = useState("");
  const [lVideo, setLVideo] = useState("");
  const [lPdfFile, setLPdfFile] = useState<File | null>(null);
  const [lExistingPdfUrl, setLExistingPdfUrl] = useState("");
  const [lVocabText, setLVocabText] = useState("你好 | nǐ hǎo | Xin chào\n谢谢 | xièxie | Cảm ơn");
  const [savingLesson, setSavingLesson] = useState(false);
  const [showLessonJsonPaste, setShowLessonJsonPaste] = useState(false);
  const [lessonJsonPasteText, setLessonJsonPasteText] = useState("");

  // Assignment CRUD + AI + Clone
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [aFormHsk, setAFormHsk] = useState<HskLevel>("HSK1");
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

  // Reuse modal
  const [reuseTarget, setReuseTarget] = useState<{ kind: "lesson" | "assignment"; id: string; currentIds: string[] } | null>(null);
  const [reuseHsk, setReuseHsk] = useState<HskLevel | "ALL">("ALL");
  const [reuseSelectedIds, setReuseSelectedIds] = useState<string[]>([]);

  // Grading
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
    for (let i = 0; i < 30; i++) {
      const candidate = String(Math.floor(100000 + Math.random() * 900000));
      if (!existing.has(candidate)) {
        code = candidate;
        break;
      }
    }
    return code || String(Date.now()).slice(-6);
  };

  // --- CLASS CRUD ---
  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    setSavingClass(true);
    try {
      if (editingClassId) {
        const { error } = await supabase
          .from("classes")
          .update({ hsk_level: cHsk, name: cName.trim(), schedule: cSchedule.trim() })
          .eq("id", editingClassId);
        if (error) throw error;
        setEditingClassId(null);
        alert("Đã cập nhật thông tin lớp học!");
      } else {
        const join_code = generateUniqueClassCode();
        const { error } = await supabase.from("classes").insert({
          hsk_level: cHsk,
          name: cName.trim(),
          schedule: cSchedule.trim(),
          join_code,
        });
        if (error) throw error;
        alert(`Đã tạo lớp ${cHsk} - ${cName.trim()}! Mã lớp của bạn là: ${join_code}`);
      }
      setCName("");
      setCSchedule("");
      await loadAll();
    } catch (err: unknown) {
      alert("Lỗi lưu lớp học: " + (err instanceof Error ? err.message : "Vui lòng thử lại"));
    } finally {
      setSavingClass(false);
    }
  };

  const handleEditClass = (c: ClassRoom) => {
    setEditingClassId(c.id);
    setCHsk(c.hsk_level);
    setCName(c.name);
    setCSchedule(c.schedule || "");
  };

  const handleDeleteClass = async (id: string) => {
    if (!confirm("Bạn chắc chắn muốn xóa lớp này? Học viên trong lớp sẽ chuyển về trạng thái chưa xếp lớp.")) return;
    const { error } = await supabase.from("classes").delete().eq("id", id);
    if (error) {
      alert("Lỗi xóa lớp: " + error.message);
      return;
    }
    await loadAll();
  };

  // --- STUDENT MULTI-CLASS MANAGEMENT ---
  const handleAddStudentToClass = async (student: Profile, classId: string) => {
    if (!classId) return;
    const cur = getStudentClassIds(student);
    if (cur.includes(classId)) return;
    const next = [...cur, classId];
    const { error } = await supabase
      .from("profiles")
      .update({ class_ids: next, class_id: student.class_id || classId })
      .eq("id", student.id);
    if (error) {
      alert("Lỗi xếp lớp: " + error.message);
      return;
    }
    await loadAll();
  };

  const handleRemoveStudentFromClass = async (student: Profile, classId: string) => {
    const cur = getStudentClassIds(student);
    const next = cur.filter((id) => id !== classId);
    const { error } = await supabase
      .from("profiles")
      .update({ class_ids: next, class_id: next[0] || null })
      .eq("id", student.id);
    if (error) {
      alert("Lỗi xóa lớp của học viên: " + error.message);
      return;
    }
    await loadAll();
  };

  // --- LESSON AI & CLONE ---
  const handleCloneLesson = (lessonId: string) => {
    if (!lessonId) return;
    const l = lessons.find((item) => item.id === lessonId);
    if (!l) return;
    setEditingLessonId(null);
    setLTitle(l.title);
    setLDesc(l.description || "");
    setLVideo(l.video_url || "");
    setLExistingPdfUrl(l.pdf_url || "");
    setLPdfFile(null);
    setLVocabText(
      (l.vocab_json || []).map((v) => `${v.hanzi} | ${v.pinyin} | ${v.meaning}`).join("\n")
    );
  };

  const generateLessonAiPrompt = () => {
    return `Bạn là trợ lý giáo viên tiếng Trung. Hãy đọc toàn bộ file bài học đính kèm và tổng hợp thành kiến thức ôn tập ngắn gọn, dễ hiểu để học sinh ôn bài, trả về DUY NHẤT 1 đoạn JSON chuẩn (không kèm lời giải thích ngoài JSON) theo đúng mẫu sau:

{
  "title": "Tên bài học (ví dụ: Bài 1: Xin chào - 你好)",
  "description": "• Điểm ngữ pháp 1: ...\\n• Điểm ngữ pháp 2: ...\\n• Mẫu câu cần nhớ: ...",
  "vocab": [
    { "hanzi": "你好", "pinyin": "nǐ hǎo", "meaning": "Xin chào" },
    { "hanzi": "谢谢", "pinyin": "xièxie", "meaning": "Cảm ơn" }
  ]
}

Yêu cầu:
- Tổng hợp đầy đủ từ vựng trọng tâm của bài (hanzi, pinyin có dấu thanh đầy đủ, nghĩa tiếng Việt tự nhiên).
- Phần description tóm tắt ngắn gọn ngữ pháp, cách dùng và lưu ý phát âm để học sinh ôn bài nhanh.`;
  };

  const applyLessonAiJson = (rawText: string) => {
    try {
      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const data = JSON.parse(cleaned);
      if (data.title) setLTitle(String(data.title));
      if (data.description) setLDesc(String(data.description));
      if (Array.isArray(data.vocab) && data.vocab.length > 0) {
        const lines = data.vocab
          .map((v: { hanzi?: string; pinyin?: string; meaning?: string }) =>
            `${v.hanzi || ""} | ${v.pinyin || ""} | ${v.meaning || ""}`.trim()
          )
          .filter(Boolean);
        if (lines.length > 0) setLVocabText(lines.join("\n"));
      }
      alert("Đã nhập kiến thức ôn tập từ AI thành công! Bạn kiểm tra lại rồi bấm Lưu bài học nhé.");
      setShowLessonJsonPaste(false);
      setLessonJsonPasteText("");
    } catch {
      alert("File hoặc đoạn JSON chưa đúng định dạng. Bạn hãy copy đúng phần JSON từ AI nhé!");
    }
  };

  // --- LESSON CRUD ---
  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lClassIds.length === 0) {
      alert("Vui lòng chọn ít nhất 1 lớp áp dụng cho bài học này!");
      return;
    }
    if (!lTitle.trim()) return;
    setSavingLesson(true);
    try {
      let pdfUrl = lExistingPdfUrl;
      if (lPdfFile) {
        const ext = (lPdfFile.name.split(".").pop() || "pdf").replace(/[^a-zA-Z0-9]/g, "") || "pdf";
        const fileName = `lessons/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("hanyu-files").upload(fileName, lPdfFile);
        if (upErr) throw upErr;
        const { data } = supabase.storage.from("hanyu-files").getPublicUrl(fileName);
        pdfUrl = data.publicUrl;
      }

      const vocab_json = lVocabText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [hanzi = "", pinyin = "", meaning = ""] = line.split("|").map((s) => s.trim());
          return { hanzi, pinyin, meaning };
        });

      const payload = {
        class_id: lClassIds[0] || null,
        class_ids: lClassIds,
        title: lTitle.trim(),
        description: lDesc.trim(),
        video_url: lVideo.trim(),
        pdf_url: pdfUrl,
        vocab_json,
      };

      if (editingLessonId) {
        const updatePayload: Record<string, unknown> = { ...payload };
        if (!lPdfFile && !lExistingPdfUrl) delete updatePayload.pdf_url;
        const { error } = await supabase.from("lessons").update(updatePayload).eq("id", editingLessonId);
        if (error) throw error;
        setEditingLessonId(null);
        alert("Đã cập nhật bài học!");
      } else {
        const { error } = await supabase.from("lessons").insert(payload);
        if (error) throw error;
        alert("Đã đăng bài học mới thành công!");
      }

      setLTitle("");
      setLDesc("");
      setLVideo("");
      setLPdfFile(null);
      setLExistingPdfUrl("");
      await loadAll();
    } catch (err: unknown) {
      alert("Lỗi lưu bài học: " + (err instanceof Error ? err.message : "Vui lòng thử lại"));
    } finally {
      setSavingLesson(false);
    }
  };

  const handleEditLesson = (l: Lesson) => {
    setEditingLessonId(l.id);
    const ids = l.class_ids && l.class_ids.length > 0 ? l.class_ids : l.class_id ? [l.class_id] : [];
    setLClassIds(ids);
    const firstCls = classes.find((c) => ids.includes(c.id));
    if (firstCls) setLFormHsk(firstCls.hsk_level);
    setLTitle(l.title);
    setLDesc(l.description || "");
    setLVideo(l.video_url || "");
    setLExistingPdfUrl(l.pdf_url || "");
    setLPdfFile(null);
    setLVocabText(
      (l.vocab_json || []).map((v) => `${v.hanzi} | ${v.pinyin} | ${v.meaning}`).join("\n")
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteLesson = async (id: string) => {
    if (!confirm("Bạn chắc chắn muốn xóa bài học này?")) return;
    const { error } = await supabase.from("lessons").delete().eq("id", id);
    if (error) {
      alert("Lỗi xóa bài học: " + error.message);
      return;
    }
    await loadAll();
  };

  // --- ASSIGNMENT AI & CLONE ---
  const handleCloneAssignment = (assignmentId: string) => {
    if (!assignmentId) return;
    const a = assignments.find((item) => item.id === assignmentId);
    if (!a) return;
    setEditingAssignmentId(null);
    setATitle(a.title);
    setATypes(a.types?.length ? a.types : a.type ? [a.type as AssignmentType] : ["quiz"]);
    setAInstructions(a.instructions || "");
    setADueDate("");
    if (a.quiz_json?.length) setQuizList(a.quiz_json);
    if (a.essay_json?.length) setEssayList(a.essay_json);
    if (a.speaking_prompts?.length) setSpeakingList(a.speaking_prompts);
    setHandwritingMax(a.handwriting_max_score || 10);
  };

  const toggleAssignmentType = (t: AssignmentType) => {
    setATypes((prev) => {
      if (prev.includes(t)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== t);
      }
      return [...prev, t];
    });
  };

  const generateAiPrompt = () => {
    const schemaParts: string[] = [];
    if (aTypes.includes("quiz")) {
      schemaParts.push(`  "quiz": [
    {
      "question": "Nội dung câu hỏi trắc nghiệm?",
      "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
      "correctIndex": 0
    }
  ]`);
    }
    if (aTypes.includes("essay")) {
      schemaParts.push(`  "essay": [
    { "prompt": "Câu hỏi tự luận / dịch câu?", "maxPoints": 5 }
  ]`);
    }
    if (aTypes.includes("speaking")) {
      schemaParts.push(`  "speaking": [
    { "prompt": "Đoạn văn hoặc câu hỏi cần đọc to / thu âm", "maxPoints": 5 }
  ]`);
    }
    if (aTypes.includes("handwriting")) {
      schemaParts.push(`  "handwritingMaxScore": 10`);
    }

    return `Bạn là trợ lý giáo viên tiếng Trung. Dựa trên file bài khóa tôi đính kèm, hãy tạo bộ bài tập về nhà và trả về DUY NHẤT 1 đoạn JSON chuẩn (không kèm lời giải thích ngoài JSON) theo đúng cấu trúc sau:

{
  "title": "Tên bài tập phù hợp với bài khóa",
  "instructions": "Hướng dẫn ngắn gọn cho học sinh",
${schemaParts.join(",\n")}
}

Lưu ý:
- Với phần quiz: correctIndex là vị trí đáp án đúng (0 là A, 1 là B, 2 là C, 3 là D). Tạo khoảng 5-10 câu bám sát từ vựng và ngữ pháp của bài.
- Với phần essay / speaking: ghi rõ điểm tối đa (maxPoints) cho từng câu.`;
  };

  const applyAiJson = (rawText: string) => {
    try {
      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const data = JSON.parse(cleaned);

      if (data.title) setATitle(String(data.title));
      if (data.instructions) setAInstructions(String(data.instructions));

      const detectedTypes: AssignmentType[] = [];
      if (Array.isArray(data.quiz) && data.quiz.length > 0) {
        setQuizList(
          data.quiz.map((q: { question?: string; options?: string[]; correctIndex?: number }) => ({
            question: q.question || "",
            options: Array.isArray(q.options) && q.options.length === 4 ? q.options : ["", "", "", ""],
            correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
          }))
        );
        detectedTypes.push("quiz");
      }
      if (Array.isArray(data.essay) && data.essay.length > 0) {
        setEssayList(
          data.essay.map((e: { prompt?: string; maxPoints?: number }) => ({
            prompt: e.prompt || "",
            maxPoints: Number(e.maxPoints || 5),
          }))
        );
        detectedTypes.push("essay");
      }
      if (Array.isArray(data.speaking) && data.speaking.length > 0) {
        setSpeakingList(
          data.speaking.map((s: { prompt?: string; maxPoints?: number }) => ({
            prompt: s.prompt || "",
            maxPoints: Number(s.maxPoints || 5),
          }))
        );
        detectedTypes.push("speaking");
      }
      if (data.handwritingMaxScore || aTypes.includes("handwriting")) {
        if (data.handwritingMaxScore) setHandwritingMax(Number(data.handwritingMaxScore));
        if (data.handwritingMaxScore) detectedTypes.push("handwriting");
      }

      if (detectedTypes.length > 0) {
        setATypes(detectedTypes);
      }
      alert("Đã nhập bài tập từ AI thành công! Bạn kiểm tra lại nội dung và hạn nộp rồi bấm Giao bài tập.");
      setShowJsonPaste(false);
      setJsonPasteText("");
    } catch {
      alert("File hoặc đoạn JSON chưa đúng định dạng. Bạn hãy copy đúng phần JSON do AI trả về nhé!");
    }
  };

  // --- ASSIGNMENT CRUD ---
  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aClassIds.length === 0) {
      alert("Vui lòng chọn ít nhất 1 lớp áp dụng cho bài tập này!");
      return;
    }
    if (!aTitle.trim()) return;
    setSavingAssignment(true);
    try {
      const payload = {
        class_id: aClassIds[0] || null,
        class_ids: aClassIds,
        lesson_id: aLessonId || null,
        title: aTitle.trim(),
        type: aTypes[0] || "quiz",
        types: aTypes,
        instructions: aInstructions.trim(),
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
        setEditingAssignmentId(null);
        alert("Đã cập nhật bài tập!");
      } else {
        const { error } = await supabase.from("assignments").insert(payload);
        if (error) throw error;
        alert("Đã giao bài tập mới thành công!");
      }

      setATitle("");
      setAInstructions("");
      setADueDate("");
      await loadAll();
    } catch (err: unknown) {
      alert("Lỗi lưu bài tập: " + (err instanceof Error ? err.message : "Vui lòng thử lại"));
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleEditAssignment = (a: Assignment) => {
    setEditingAssignmentId(a.id);
    const ids = a.class_ids && a.class_ids.length > 0 ? a.class_ids : a.class_id ? [a.class_id] : [];
    setAClassIds(ids);
    const firstCls = classes.find((c) => ids.includes(c.id));
    if (firstCls) setAFormHsk(firstCls.hsk_level);
    setALessonId(a.lesson_id || "");
    setATitle(a.title);
    setATypes(a.types?.length ? a.types : a.type ? [a.type as AssignmentType] : ["quiz"]);
    setAInstructions(a.instructions || "");
    setADueDate(a.due_date || "");
    if (a.quiz_json?.length) setQuizList(a.quiz_json);
    if (a.essay_json?.length) setEssayList(a.essay_json);
    if (a.speaking_prompts?.length) setSpeakingList(a.speaking_prompts);
    setHandwritingMax(a.handwriting_max_score || 10);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!confirm("Bạn chắc chắn muốn xóa bài tập này?")) return;
    const { error } = await supabase.from("assignments").delete().eq("id", id);
    if (error) {
      alert("Lỗi xóa bài tập: " + error.message);
      return;
    }
    await loadAll();
  };

  // --- REUSE MODAL ---
  const handleSaveReuse = async () => {
    if (!reuseTarget) return;
    if (reuseSelectedIds.length === 0) {
      alert("Vui lòng chọn ít nhất 1 lớp áp dụng.");
      return;
    }
    const table = reuseTarget.kind === "lesson" ? "lessons" : "assignments";
    const { error } = await supabase
      .from(table)
      .update({ class_ids: reuseSelectedIds, class_id: reuseSelectedIds[0] || null })
      .eq("id", reuseTarget.id);
    if (error) {
      alert("Lỗi cập nhật lớp áp dụng: " + error.message);
      return;
    }
    setReuseTarget(null);
    await loadAll();
  };

  // --- GRADING ---
  const openGrading = (sub: Submission) => {
    setGradingSubId(sub.id);
    setGEssay(sub.essay_score ?? 0);
    setGSpeaking(sub.speaking_score ?? 0);
    setGHandwriting(sub.handwriting_score ?? 0);
    setGFeedback(sub.teacher_feedback || "");
  };

  const handleSaveGrade = async (sub: Submission) => {
    const essayScore = sub.essay_max_score > 0 ? Number(gEssay) : 0;
    const speakingScore = sub.speaking_max_score > 0 ? Number(gSpeaking) : 0;
    const hwScore = sub.handwriting_max_score > 0 ? Number(gHandwriting) : 0;
    const total = Number(sub.quiz_score || 0) + essayScore + speakingScore + hwScore;
    const maxTotal =
      Number(sub.quiz_max_score || 0) +
      Number(sub.essay_max_score || 0) +
      Number(sub.speaking_max_score || 0) +
      Number(sub.handwriting_max_score || 0);

    const { error } = await supabase
      .from("submissions")
      .update({
        essay_score: sub.essay_max_score > 0 ? essayScore : null,
        speaking_score: sub.speaking_max_score > 0 ? speakingScore : null,
        handwriting_score: sub.handwriting_max_score > 0 ? hwScore : null,
        score: total,
        max_score: maxTotal,
        teacher_feedback: gFeedback,
        status: "graded",
      })
      .eq("id", sub.id);

    if (error) {
      alert("Lỗi lưu điểm: " + error.message);
      return;
    }
    setGradingSubId(null);
    await loadAll();
  };

  // Derived lists
  const classesInSelectedHsk = classes.filter((c) => c.hsk_level === hskFilter);
  const unassignedCount = students.filter((st) => getStudentClassIds(st).length === 0).length;

  const filteredStudents = useMemo(() => {
    return students.filter((st) => {
      if (studentSearch.trim()) {
        const q = studentSearch.trim().toLowerCase();
        return (
          st.full_name.toLowerCase().includes(q) ||
          (st.student_code || "").includes(q) ||
          st.email.toLowerCase().includes(q)
        );
      }
      if (!selectedClassId) return false;
      if (selectedClassId === "unassigned") return getStudentClassIds(st).length === 0;
      return studentBelongsToClass(st, selectedClassId);
    });
  }, [students, studentSearch, selectedClassId]);

  const subClassesInHsk =
    subHskFilter === "ALL" ? classes : classes.filter((c) => c.hsk_level === subHskFilter);

  const subAssignmentsForClass = useMemo(() => {
    if (!subClassFilter) return assignments;
    return assignments.filter((a) => itemBelongsToClass(a.class_ids, a.class_id, subClassFilter));
  }, [assignments, subClassFilter]);

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      const st = students.find((u) => u.id === s.student_id);
      if (!st) return false;

      if (selectedStudentDetail) {
        if (s.student_id !== selectedStudentDetail.id) return false;
      } else {
        if (subClassFilter) {
          if (!studentBelongsToClass(st, subClassFilter)) return false;
        } else if (subHskFilter !== "ALL") {
          const stClassIds = getStudentClassIds(st);
          const inHsk = stClassIds.some((cid) => classes.find((c) => c.id === cid)?.hsk_level === subHskFilter);
          if (!inHsk) return false;
        }
      }

      if (subAssignmentFilter !== "all" && s.assignment_id !== subAssignmentFilter) return false;
      if (subStatusFilter !== "all" && s.status !== subStatusFilter) return false;
      return true;
    });
  }, [
    submissions,
    students,
    classes,
    selectedStudentDetail,
    subClassFilter,
    subHskFilter,
    subAssignmentFilter,
    subStatusFilter,
  ]);

  const ungradedCount = submissions.filter((s) => s.status === "submitted").length;

  const renderClassBadges = (ids?: string[], singleId?: string | null) => {
    const list = ids && ids.length > 0 ? ids : singleId ? [singleId] : [];
    if (list.length === 0) return <span className="text-slate-400">Chưa gắn lớp</span>;
    return list
      .map((id) => {
        const c = classes.find((cls) => cls.id === id);
        return c ? `${c.hsk_level} - ${c.name}` : "";
      })
      .filter(Boolean)
      .join(", ");
  };

  const lFormClasses = classes.filter((c) => c.hsk_level === lFormHsk);
  const aFormClasses = classes.filter((c) => c.hsk_level === aFormHsk);

  const visibleLessonList = useMemo(() => {
    if (lessonListHsk === "ALL") return lessons;
    const idsInHsk = new Set(classes.filter((c) => c.hsk_level === lessonListHsk).map((c) => c.id));
    return lessons.filter((l) => {
      const lIds = l.class_ids?.length ? l.class_ids : l.class_id ? [l.class_id] : [];
      return lIds.some((id) => idsInHsk.has(id));
    });
  }, [lessons, classes, lessonListHsk]);

  const visibleAssignmentList = useMemo(() => {
    if (assignListHsk === "ALL") return assignments;
    const idsInHsk = new Set(classes.filter((c) => c.hsk_level === assignListHsk).map((c) => c.id));
    return assignments.filter((a) => {
      const aIds = a.class_ids?.length ? a.class_ids : a.class_id ? [a.class_id] : [];
      return aIds.some((id) => idsInHsk.has(id));
    });
  }, [assignments, classes, assignListHsk]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* Reuse / Share to Other Classes Modal */}
      {reuseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Chọn lớp áp dụng</h3>
            <p className="mt-1 text-xs text-slate-500">
              Chọn khóa HSK và tick thêm các lớp khác để dùng lại nội dung này.
            </p>
            <div className="mt-3">
              <select
                value={reuseHsk}
                onChange={(e) => setReuseHsk(e.target.value as HskLevel | "ALL")}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-rose-500"
              >
                <option value="ALL">Tất cả khóa HSK</option>
                {HSK_LEVELS.map((h) => (
                  <option key={h} value={h}>
                    Khóa {h}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
              {(reuseHsk === "ALL" ? classes : classes.filter((c) => c.hsk_level === reuseHsk)).map((c) => {
                const checked = reuseSelectedIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm ${
                      checked ? "border-rose-500 bg-rose-50" : "border-slate-200"
                    }`}
                  >
                    <span>
                      <strong>{c.hsk_level}</strong> • {c.name}
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setReuseSelectedIds((prev) =>
                          prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      className="accent-rose-600"
                    />
                  </label>
                );
              })}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setReuseTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveReuse}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Lưu lớp áp dụng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* JSON Paste Modal for Assignments */}
      {showJsonPaste && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Dán nội dung JSON bài tập từ AI</h3>
            <p className="mt-1 text-xs text-slate-500">
              Dán đoạn mã JSON do AI tạo ra vào ô bên dưới rồi bấm Nhập bài tập.
            </p>
            <textarea
              rows={8}
              value={jsonPasteText}
              onChange={(e) => setJsonPasteText(e.target.value)}
              placeholder='{ "title": "...", "quiz": [...] }'
              className="mt-3 w-full rounded-xl border border-slate-200 p-3 font-mono text-xs outline-none focus:border-rose-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setShowJsonPaste(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Đóng
              </button>
              <button
                onClick={() => applyAiJson(jsonPasteText)}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Nhập bài tập
              </button>
            </div>
          </div>
        </div>
      )}

      {/* JSON Paste Modal for Lessons */}
      {showLessonJsonPaste && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Dán nội dung JSON kiến thức ôn tập từ AI</h3>
            <p className="mt-1 text-xs text-slate-500">
              Dán đoạn mã JSON do AI tổng hợp từ file bài học vào ô bên dưới rồi bấm Nhập kiến thức.
            </p>
            <textarea
              rows={8}
              value={lessonJsonPasteText}
              onChange={(e) => setLessonJsonPasteText(e.target.value)}
              placeholder='{ "title": "...", "description": "...", "vocab": [...] }'
              className="mt-3 w-full rounded-xl border border-slate-200 p-3 font-mono text-xs outline-none focus:border-rose-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setShowLessonJsonPaste(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Đóng
              </button>
              <button
                onClick={() => applyLessonAiJson(lessonJsonPasteText)}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Nhập kiến thức
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-4">
        <button
          onClick={() => setTab("progress")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "progress" ? "bg-rose-600 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Users className="h-4 w-4" />
          Học viên & Chấm bài
        </button>
        <button
          onClick={() => setTab("classes")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "classes" ? "bg-rose-600 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <GraduationCap className="h-4 w-4" />
          Quản lý Lớp học ({classes.length})
        </button>
        <button
          onClick={() => setTab("lessons")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "lessons" ? "bg-rose-600 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BookPlus className="h-4 w-4" />
          Bài học ({lessons.length})
        </button>
        <button
          onClick={() => setTab("assignments")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "assignments" ? "bg-rose-600 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ClipboardPlus className="h-4 w-4" />
          Bài tập ({assignments.length})
        </button>
      </div>

      {/* TAB 1: HỌC VIÊN & CHẤM BÀI */}
      {tab === "progress" && (
        <div className="space-y-6">
          {/* Card 1: Danh sách học viên (filter integrated inside card) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                Danh sách học viên ({filteredStudents.length})
              </h2>
            </div>

            <div className="mb-5 grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Chọn khóa HSK</label>
                <select
                  value={hskFilter}
                  onChange={(e) => {
                    const nextHsk = e.target.value as HskLevel;
                    setHskFilter(nextHsk);
                    setSelectedClassId("");
                    setSelectedStudentDetail(null);
                    setSubHskFilter(nextHsk);
                    setSubClassFilter("");
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
                >
                  {HSK_LEVELS.map((h) => (
                    <option key={h} value={h}>
                      {h} ({classes.filter((c) => c.hsk_level === h).length} lớp)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Chọn lớp học</label>
                <select
                  value={selectedClassId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setSelectedClassId(cid);
                    setSelectedStudentDetail(null);
                    if (cid && cid !== "unassigned") {
                      setSubHskFilter(hskFilter);
                      setSubClassFilter(cid);
                      setSubAssignmentFilter("all");
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
                >
                  <option value="">-- Chọn lớp học --</option>
                  {classesInSelectedHsk.map((c) => {
                    const cnt = students.filter((st) => studentBelongsToClass(st, c.id)).length;
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} ({cnt} học viên)
                      </option>
                    );
                  })}
                  <option value="unassigned">Chưa xếp lớp ({unassignedCount})</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Tìm học viên</label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Nhập tên hoặc ID (10 số)..."
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            </div>

            {!studentSearch.trim() && !selectedClassId ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-500">
                Vui lòng chọn <strong>Khóa HSK</strong> và <strong>Lớp học</strong> ở trên để xem toàn bộ danh sách học viên của lớp (hoặc nhập Tên / ID để tìm nhanh).
              </div>
            ) : filteredStudents.length === 0 ? (
              <p className="py-4 text-sm text-slate-500">Không tìm thấy học viên nào trong mục này.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
                      <th className="px-3 py-2.5">ID (10 số)</th>
                      <th className="px-3 py-2.5">Học viên</th>
                      <th className="px-3 py-2.5">Các lớp đang học</th>
                      <th className="px-3 py-2.5">Tiến độ</th>
                      <th className="px-3 py-2.5">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((st) => {
                      const stClassIds = getStudentClassIds(st);
                      const relevantAssignments = assignments.filter((a) =>
                        stClassIds.some((cid) => itemBelongsToClass(a.class_ids, a.class_id, cid))
                      );
                      const stSubs = submissions.filter((s) => s.student_id === st.id);
                      const doneCount = relevantAssignments.filter((a) =>
                        stSubs.some((s) => s.assignment_id === a.id)
                      ).length;
                      const pct =
                        relevantAssignments.length > 0
                          ? Math.round((doneCount / relevantAssignments.length) * 100)
                          : 0;

                      return (
                        <tr key={st.id} className="hover:bg-slate-50">
                          <td className="px-3 py-3 font-mono text-xs font-semibold text-rose-700">
                            {st.student_code || "—"}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-semibold text-slate-900">{st.full_name}</div>
                            <div className="text-xs text-slate-400">{st.email}</div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {stClassIds.map((cid) => {
                                const c = classes.find((cls) => cls.id === cid);
                                if (!c) return null;
                                return (
                                  <span
                                    key={cid}
                                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                                  >
                                    {c.hsk_level} • {c.name}
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveStudentFromClass(st, cid)}
                                      title="Rút khỏi lớp này"
                                      className="text-slate-400 hover:text-rose-600"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </span>
                                );
                              })}
                              <select
                                value=""
                                onChange={(e) => handleAddStudentToClass(st, e.target.value)}
                                className="rounded-lg border border-dashed border-slate-300 bg-white px-2 py-0.5 text-xs text-slate-600 outline-none hover:border-rose-400"
                              >
                                <option value="">+ Thêm lớp</option>
                                {classes
                                  .filter((c) => !stClassIds.includes(c.id))
                                  .map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.hsk_level} - {c.name}
                                    </option>
                                  ))}
                              </select>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-slate-700">
                                {doneCount}/{relevantAssignments.length}
                              </span>
                              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                                <div className="h-full bg-rose-600" style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <button
                              onClick={() =>
                                setSelectedStudentDetail(
                                  selectedStudentDetail?.id === st.id ? null : st
                                )
                              }
                              className="text-xs font-semibold text-rose-600 hover:underline"
                            >
                              {selectedStudentDetail?.id === st.id ? "Đang xem" : "Xem bài nộp →"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Card 2: Danh sách bài nộp & Chấm điểm từng phần */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-slate-900">
                  Danh sách bài nộp & Chấm điểm từng phần
                </h2>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  {ungradedCount} chờ chấm
                </span>
              </div>

              {selectedStudentDetail && (
                <button
                  onClick={() => setSelectedStudentDetail(null)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Đang lọc riêng: {selectedStudentDetail.full_name}
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* 4-column filter bar */}
            <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Khóa HSK</label>
                <select
                  value={subHskFilter}
                  onChange={(e) => {
                    setSubHskFilter(e.target.value as HskLevel | "ALL");
                    setSubClassFilter("");
                    setSubAssignmentFilter("all");
                    setSelectedStudentDetail(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-rose-500"
                >
                  <option value="ALL">Tất cả khóa HSK</option>
                  {HSK_LEVELS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Lớp học</label>
                <select
                  value={subClassFilter}
                  onChange={(e) => {
                    setSubClassFilter(e.target.value);
                    setSubAssignmentFilter("all");
                    setSelectedStudentDetail(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-rose-500"
                >
                  <option value="">Tất cả lớp trong khóa</option>
                  {subClassesInHsk.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.hsk_level} • {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Bài tập</label>
                <select
                  value={subAssignmentFilter}
                  onChange={(e) => setSubAssignmentFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-rose-500"
                >
                  <option value="all">Tất cả bài tập</option>
                  {subAssignmentsForClass.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Trạng thái</label>
                <select
                  value={subStatusFilter}
                  onChange={(e) => setSubStatusFilter(e.target.value as "all" | "submitted" | "graded")}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-rose-500"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="submitted">Chờ chấm</option>
                  <option value="graded">Đã chấm xong</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              {filteredSubmissions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-500">
                  Không có bài nộp nào khớp với bộ lọc hiện tại.
                </div>
              ) : (
                filteredSubmissions.map((sub) => {
                  const st = students.find((u) => u.id === sub.student_id);
                  const a = assignments.find((item) => item.id === sub.assignment_id);
                  const stClassNames = st
                    ? getStudentClassIds(st)
                        .map((cid) => classes.find((c) => c.id === cid))
                        .filter(Boolean)
                        .map((c) => `${c!.hsk_level} - ${c!.name}`)
                        .join(", ")
                    : "";
                  const isEditingGrade = gradingSubId === sub.id;

                  return (
                    <div key={sub.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">{st?.full_name || "Học viên"}</span>
                          {stClassNames && (
                            <span className="ml-2 text-xs text-slate-500">({stClassNames})</span>
                          )}
                          <span className="mx-2 text-slate-300">•</span>
                          <span className="text-sm font-medium text-rose-700">{a?.title || "Bài tập"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              sub.status === "graded"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {sub.status === "graded"
                              ? `Đã chấm: ${sub.score}/${sub.max_score}`
                              : "Chờ chấm"}
                          </span>
                          <button
                            onClick={() => (isEditingGrade ? setGradingSubId(null) : openGrading(sub))}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            {isEditingGrade ? "Đóng" : "Chấm & Lưu"}
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                        {sub.quiz_max_score > 0 && (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                            Trắc nghiệm: {sub.quiz_score}/{sub.quiz_max_score} (Tự chấm)
                          </span>
                        )}
                        {sub.essay_max_score > 0 && (
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
                            Tự luận:{" "}
                            {sub.essay_score !== null ? `${sub.essay_score}/${sub.essay_max_score}` : "Chờ chấm"}
                          </span>
                        )}
                        {sub.speaking_max_score > 0 && (
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
                            Ghi âm:{" "}
                            {sub.speaking_score !== null ? `${sub.speaking_score}/${sub.speaking_max_score}` : "Chờ chấm"}
                          </span>
                        )}
                        {sub.handwriting_max_score > 0 && (
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
                            Chữ Hán:{" "}
                            {sub.handwriting_score !== null
                              ? `${sub.handwriting_score}/${sub.handwriting_max_score}`
                              : "Chờ chấm"}
                          </span>
                        )}
                      </div>

                      {isEditingGrade && (
                        <div className="mt-4 space-y-4 rounded-xl bg-slate-50 p-4">
                          {sub.essay_max_score > 0 && (
                            <div>
                              <div className="mb-1 text-xs font-bold uppercase text-slate-600">
                                Bài làm Tự luận
                              </div>
                              <div className="space-y-2">
                                {(sub.essay_answers || []).map((ans, idx) => (
                                  <div key={idx} className="rounded-lg bg-white p-2.5 text-sm">
                                    <div className="text-xs font-semibold text-slate-500">
                                      Câu {idx + 1}: {a?.essay_json?.[idx]?.prompt}
                                    </div>
                                    <div className="mt-1 text-slate-800">{ans || "(Trống)"}</div>
                                  </div>
                                ))}
                              </div>
                              <div className="mt-2 flex items-center gap-2">
                                <label className="text-xs font-semibold">
                                  Điểm Tự luận (tối đa {sub.essay_max_score}):
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={sub.essay_max_score}
                                  value={gEssay}
                                  onChange={(e) => setGEssay(Number(e.target.value))}
                                  className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-sm"
                                />
                              </div>
                            </div>
                          )}

                          {sub.speaking_max_score > 0 && (
                            <div>
                              <div className="mb-1 text-xs font-bold uppercase text-slate-600">
                                File Ghi âm
                              </div>
                              <div className="space-y-2">
                                {(sub.speaking_urls || []).map((url, idx) => (
                                  <div key={idx} className="rounded-lg bg-white p-2.5">
                                    <div className="mb-1 text-xs font-semibold text-slate-500">
                                      Bài {idx + 1}: {a?.speaking_prompts?.[idx]?.prompt}
                                    </div>
                                    {url ? <audio controls src={url} className="h-8 w-full" /> : <span className="text-xs text-slate-400">Không có file</span>}
                                  </div>
                                ))}
                              </div>
                              <div className="mt-2 flex items-center gap-2">
                                <label className="text-xs font-semibold">
                                  Điểm Ghi âm (tối đa {sub.speaking_max_score}):
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={sub.speaking_max_score}
                                  value={gSpeaking}
                                  onChange={(e) => setGSpeaking(Number(e.target.value))}
                                  className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-sm"
                                />
                              </div>
                            </div>
                          )}

                          {sub.handwriting_max_score > 0 && (
                            <div>
                              <div className="mb-1 text-xs font-bold uppercase text-slate-600">
                                Bài viết chữ Hán / Tải file
                              </div>
                              {sub.file_url ? (
                                <a
                                  href={sub.file_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-block rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:underline"
                                >
                                  Mở ảnh / file bài làm →
                                </a>
                              ) : (
                                <span className="text-xs text-slate-400">Chưa có file đính kèm</span>
                              )}
                              <div className="mt-2 flex items-center gap-2">
                                <label className="text-xs font-semibold">
                                  Điểm Chữ Hán (tối đa {sub.handwriting_max_score}):
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={sub.handwriting_max_score}
                                  value={gHandwriting}
                                  onChange={(e) => setGHandwriting(Number(e.target.value))}
                                  className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-sm"
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Nhận xét gửi học viên
                            </label>
                            <textarea
                              rows={2}
                              value={gFeedback}
                              onChange={(e) => setGFeedback(e.target.value)}
                              placeholder="Ví dụ: Phát âm thanh 4 tốt, chú ý nét phẩy chữ 你..."
                              className="w-full rounded-lg border border-slate-200 p-2 text-sm"
                            />
                          </div>

                          <button
                            onClick={() => handleSaveGrade(sub)}
                            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Check className="h-4 w-4" /> Lưu điểm & Hoàn tất chấm
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QUẢN LÝ LỚP HỌC */}
      {tab === "classes" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveClass}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
          >
            <h2 className="text-lg font-bold text-slate-900">
              {editingClassId ? "Sửa thông tin lớp học" : "Tạo lớp học mới"}
            </h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Chọn khóa HSK</label>
              <select
                value={cHsk}
                onChange={(e) => setCHsk(e.target.value as HskLevel)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
              >
                {HSK_LEVELS.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Tên lớp</label>
              <input
                type="text"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Ví dụ: 1101 hoặc Khai giảng 10/12"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Lịch học</label>
              <input
                type="text"
                value={cSchedule}
                onChange={(e) => setCSchedule(e.target.value)}
                placeholder="Ví dụ: Tối 2-4-6 (19:30 - 21:00)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
              />
            </div>
            <p className="text-xs text-slate-500">
              Hệ thống sẽ tự động tạo 1 mã lớp duy nhất gồm 6 chữ số để bạn copy gửi học sinh.
            </p>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingClass}
                className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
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
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                Danh sách lớp ({classListHsk === "ALL" ? classes.length : classes.filter((c) => c.hsk_level === classListHsk).length})
              </h2>
              <select
                value={classListHsk}
                onChange={(e) => setClassListHsk(e.target.value as HskLevel | "ALL")}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium outline-none focus:border-rose-500"
              >
                <option value="ALL">Tất cả khóa HSK ({classes.length})</option>
                {HSK_LEVELS.map((h) => (
                  <option key={h} value={h}>
                    Khóa {h} ({classes.filter((c) => c.hsk_level === h).length})
                  </option>
                ))}
              </select>
            </div>

            {classes.filter((c) => classListHsk === "ALL" || c.hsk_level === classListHsk).length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có lớp học nào trong khóa này.</p>
            ) : (
              <div className="space-y-3">
                {classes
                  .filter((c) => classListHsk === "ALL" || c.hsk_level === classListHsk)
                  .map((c) => {
                    const count = students.filter((st) => studentBelongsToClass(st, c.id)).length;
                    return (
                      <div key={c.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                              {c.hsk_level}
                            </span>
                            <span className="font-bold text-slate-900">{c.name}</span>
                          </div>
                          {c.schedule && <div className="mt-1 text-xs text-slate-500">{c.schedule}</div>}
                          <div className="mt-2 flex items-center gap-2">
                            <span className="rounded bg-rose-50 px-2 py-0.5 font-mono text-xs font-bold text-rose-700">
                              Mã lớp: {c.join_code}
                            </span>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(c.join_code);
                                alert(`Đã copy mã lớp: ${c.join_code}`);
                              }}
                              className="text-slate-400 hover:text-rose-600"
                              title="Copy mã lớp"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <span className="text-xs text-slate-400">• {count} học viên</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleEditClass(c)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="Sửa lớp"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteClass(c.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Xóa lớp"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BÀI HỌC ÔN TẬP */}
      {tab === "lessons" && (
        <div className="space-y-6">
          <form onSubmit={handleSaveLesson} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingLessonId ? "Chỉnh sửa bài học" : "Thêm bài học ôn tập mới"}
              </h2>

              {!editingLessonId && lessons.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500">Lấy nhanh từ bài trước:</span>
                  <select
                    value=""
                    onChange={(e) => handleCloneLesson(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-rose-500"
                  >
                    <option value="">-- Chọn bài học đã đăng --</option>
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* 2-Column Class Selector */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Chọn khóa HSK</label>
                <select
                  value={lFormHsk}
                  onChange={(e) => setLFormHsk(e.target.value as HskLevel)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
                >
                  {HSK_LEVELS.map((h) => (
                    <option key={h} value={h}>
                      {h} ({classes.filter((c) => c.hsk_level === h).length} lớp)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700">Chọn lớp áp dụng</label>
                  {lFormClasses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const ids = lFormClasses.map((c) => c.id);
                        const allSelected = ids.every((id) => lClassIds.includes(id));
                        setLClassIds(
                          allSelected
                            ? lClassIds.filter((id) => !ids.includes(id))
                            : Array.from(new Set([...lClassIds, ...ids]))
                        );
                      }}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      {lFormClasses.every((c) => lClassIds.includes(c.id)) ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                    </button>
                  )}
                </div>
                <div className="flex min-h-[42px] flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  {lFormClasses.length === 0 ? (
                    <span className="text-xs text-slate-400">Chưa có lớp nào trong khóa {lFormHsk}.</span>
                  ) : (
                    lFormClasses.map((c) => {
                      const checked = lClassIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                            checked
                              ? "border-rose-500 bg-rose-50 text-rose-700"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setLClassIds((prev) =>
                                prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                              )
                            }
                            className="accent-rose-600"
                          />
                          {c.hsk_level} - {c.name}
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* AI Review Knowledge Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
              <div className="text-xs text-amber-900">
                <strong>Tổng hợp kiến thức ôn tập bằng AI (từ file bài học):</strong>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(generateLessonAiPrompt());
                    alert("Đã copy lệnh AI tổng hợp bài học! Hãy dán lệnh này cùng file bài học vào ChatGPT/Gemini.");
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Copy lệnh AI
                </button>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100">
                  <FileUp className="h-3.5 w-3.5" /> Tải file .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => applyLessonAiJson(String(reader.result || ""));
                      reader.readAsText(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowLessonJsonPaste(true)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Dán JSON
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Tên bài học</label>
              <input
                type="text"
                required
                value={lTitle}
                onChange={(e) => setLTitle(e.target.value)}
                placeholder="Ví dụ: Bài 1 - Chào hỏi cơ bản"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Ghi chú / Tóm tắt & Ngữ pháp ôn tập
              </label>
              <textarea
                rows={4}
                value={lDesc}
                onChange={(e) => setLDesc(e.target.value)}
                placeholder="Ngữ pháp trọng tâm và kiến thức ôn tập của buổi học..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-rose-500"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Link Video YouTube</label>
                <input
                  type="url"
                  value={lVideo}
                  onChange={(e) => setLVideo(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Tài liệu PDF</label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setLPdfFile(e.target.files?.[0] || null)}
                  className="w-full text-sm"
                />
                {lExistingPdfUrl && !lPdfFile && (
                  <p className="mt-1 text-xs text-emerald-700">
                    Đang giữ nguyên file PDF có sẵn (tải file mới lên nếu muốn thay thế).
                  </p>
                )}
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
                className="w-full rounded-xl border border-slate-200 p-3 font-mono text-sm outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingLesson}
                className="rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {savingLesson ? "Đang lưu..." : editingLessonId ? "Cập nhật bài học" : "Lưu bài học ôn tập"}
              </button>
              {editingLessonId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLessonId(null);
                    setLTitle("");
                    setLDesc("");
                    setLVideo("");
                    setLExistingPdfUrl("");
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600"
                >
                  Hủy sửa
                </button>
              )}
            </div>
          </form>

          {/* Danh sách bài học đã đăng */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900">
                Danh sách bài học đã đăng ({visibleLessonList.length})
              </h3>
              <select
                value={lessonListHsk}
                onChange={(e) => setLessonListHsk(e.target.value as HskLevel | "ALL")}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-rose-500"
              >
                <option value="ALL">Tất cả khóa HSK</option>
                {HSK_LEVELS.map((h) => (
                  <option key={h} value={h}>
                    Khóa {h}
                  </option>
                ))}
              </select>
            </div>

            {visibleLessonList.length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có bài học nào.</p>
            ) : (
              <div className="space-y-3">
                {visibleLessonList.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                    <div>
                      <div className="font-bold text-slate-900">{l.title}</div>
                      <div className="mt-1 text-xs text-slate-500">
                        Áp dụng: {renderClassBadges(l.class_ids, l.class_id)}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => {
                          const cur = l.class_ids?.length ? l.class_ids : l.class_id ? [l.class_id] : [];
                          setReuseTarget({ kind: "lesson", id: l.id, currentIds: cur });
                          setReuseHsk("ALL");
                          setReuseSelectedIds(cur);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Share2 className="h-3.5 w-3.5" /> Giao cho lớp khác
                      </button>
                      <button
                        onClick={() => handleEditLesson(l)}
                        className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Sửa
                      </button>
                      <button
                        onClick={() => handleDeleteLesson(l.id)}
                        className="flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Xóa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: BÀI TẬP */}
      {tab === "assignments" && (
        <div className="space-y-6">
          <form onSubmit={handleSaveAssignment} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingAssignmentId ? "Chỉnh sửa bài tập" : "Giao bài tập mới cho học sinh"}
              </h2>

              {!editingAssignmentId && assignments.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500">Lấy nhanh từ bài tập trước:</span>
                  <select
                    value=""
                    onChange={(e) => handleCloneAssignment(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-rose-500"
                  >
                    <option value="">-- Chọn bài tập đã giao --</option>
                    {assignments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* 2-Column Class Selector */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Chọn khóa HSK</label>
                <select
                  value={aFormHsk}
                  onChange={(e) => setAFormHsk(e.target.value as HskLevel)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
                >
                  {HSK_LEVELS.map((h) => (
                    <option key={h} value={h}>
                      {h} ({classes.filter((c) => c.hsk_level === h).length} lớp)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700">Chọn lớp áp dụng</label>
                  {aFormClasses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const ids = aFormClasses.map((c) => c.id);
                        const allSelected = ids.every((id) => aClassIds.includes(id));
                        setAClassIds(
                          allSelected
                            ? aClassIds.filter((id) => !ids.includes(id))
                            : Array.from(new Set([...aClassIds, ...ids]))
                        );
                      }}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      {aFormClasses.every((c) => aClassIds.includes(c.id)) ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                    </button>
                  )}
                </div>
                <div className="flex min-h-[42px] flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  {aFormClasses.length === 0 ? (
                    <span className="text-xs text-slate-400">Chưa có lớp nào trong khóa {aFormHsk}.</span>
                  ) : (
                    aFormClasses.map((c) => {
                      const checked = aClassIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                            checked
                              ? "border-rose-500 bg-rose-50 text-rose-700"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setAClassIds((prev) =>
                                prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                              )
                            }
                            className="accent-rose-600"
                          />
                          {c.hsk_level} - {c.name}
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Tiêu đề bài tập</label>
                <input
                  type="text"
                  required
                  value={aTitle}
                  onChange={(e) => setATitle(e.target.value)}
                  placeholder="Ví dụ: BTVN Bài 1"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Thuộc bài học</label>
                <select
                  value={aLessonId}
                  onChange={(e) => setALessonId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500"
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

            {/* Multi-select 1/4 - 4/4 assignment types */}
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Chọn dạng bài tập (có thể chọn nhiều loại kết hợp):
              </label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "quiz", label: "Trắc nghiệm" },
                    { id: "essay", label: "Tự luận" },
                    { id: "speaking", label: "Ghi âm" },
                    { id: "handwriting", label: "Chụp ảnh / Chữ Hán" },
                  ] as const
                ).map((item) => {
                  const checked = aTypes.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                        checked ? "border-rose-500 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-600"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAssignmentType(item.id)}
                        className="accent-rose-600"
                      />
                      {item.label}
                    </label>
                  );
                })}
              </div>
            </div>

            {/* AI Assistant Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
              <div className="text-xs text-amber-900">
                <strong>Tạo nhanh bằng AI</strong> (tự khớp {aTypes.length}/4 phần bạn đã chọn):
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(generateAiPrompt());
                    alert("Đã copy câu lệnh AI khớp đúng các phần bài tập bạn đã chọn!");
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Copy lệnh AI
                </button>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100">
                  <FileUp className="h-3.5 w-3.5" /> Tải file .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => applyAiJson(String(reader.result || ""));
                      reader.readAsText(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowJsonPaste(true)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Dán JSON
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Hướng dẫn làm bài</label>
              <textarea
                rows={2}
                value={aInstructions}
                onChange={(e) => setAInstructions(e.target.value)}
                placeholder="Ghi chú chung cho học viên..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-rose-500"
              />
            </div>

            {/* Part 1: Quiz */}
            {aTypes.includes("quiz") && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Phần Trắc nghiệm ({quizList.length} câu)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuizList([...quizList, { question: "", options: ["", "", "", ""], correctIndex: 0 }])
                    }
                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm câu
                  </button>
                </div>
                {quizList.map((q, qi) => (
                  <div key={qi} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={q.question}
                        onChange={(e) => {
                          const next = [...quizList];
                          next[qi].question = e.target.value;
                          setQuizList(next);
                        }}
                        placeholder={`Câu hỏi ${qi + 1}`}
                        className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      />
                      {quizList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setQuizList(quizList.filter((_, idx) => idx !== qi))}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${qi}`}
                            checked={q.correctIndex === oi}
                            onChange={() => {
                              const next = [...quizList];
                              next[qi].correctIndex = oi;
                              setQuizList(next);
                            }}
                            className="accent-emerald-600"
                          />
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const next = [...quizList];
                              next[qi].options[oi] = e.target.value;
                              setQuizList(next);
                            }}
                            placeholder={`Đáp án ${String.fromCharCode(65 + oi)}`}
                            className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Part 2: Essay */}
            {aTypes.includes("essay") && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Phần Tự luận ({essayList.length} câu)</span>
                  <button
                    type="button"
                    onClick={() => setEssayList([...essayList, { prompt: "", maxPoints: 5 }])}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm câu tự luận
                  </button>
                </div>
                {essayList.map((item, ei) => (
                  <div key={ei} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
                    <input
                      type="text"
                      value={item.prompt}
                      onChange={(e) => {
                        const next = [...essayList];
                        next[ei].prompt = e.target.value;
                        setEssayList(next);
                      }}
                      placeholder={`Câu tự luận ${ei + 1}`}
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                    />
                    <input
                      type="number"
                      min={1}
                      value={item.maxPoints}
                      onChange={(e) => {
                        const next = [...essayList];
                        next[ei].maxPoints = Number(e.target.value);
                        setEssayList(next);
                      }}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                    />
                    <span className="text-xs text-slate-500">điểm</span>
                  </div>
                ))}
              </div>
            )}

            {/* Part 3: Speaking */}
            {aTypes.includes("speaking") && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Phần Ghi âm / Nói ({speakingList.length} bài)</span>
                  <button
                    type="button"
                    onClick={() => setSpeakingList([...speakingList, { prompt: "", maxPoints: 5 }])}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm bài đọc
                  </button>
                </div>
                {speakingList.map((item, si) => (
                  <div key={si} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
                    <input
                      type="text"
                      value={item.prompt}
                      onChange={(e) => {
                        const next = [...speakingList];
                        next[si].prompt = e.target.value;
                        setSpeakingList(next);
                      }}
                      placeholder={`Bài đọc ${si + 1}`}
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                    />
                    <input
                      type="number"
                      min={1}
                      value={item.maxPoints}
                      onChange={(e) => {
                        const next = [...speakingList];
                        next[si].maxPoints = Number(e.target.value);
                        setSpeakingList(next);
                      }}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                    />
                    <span className="text-xs text-slate-500">điểm</span>
                  </div>
                ))}
              </div>
            )}

            {/* Part 4: Handwriting */}
            {aTypes.includes("handwriting") && (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <span className="font-bold text-slate-800">Điểm tối đa phần Chữ Hán / Tải file:</span>
                <input
                  type="number"
                  min={1}
                  value={handwritingMax}
                  onChange={(e) => setHandwritingMax(Number(e.target.value))}
                  className="w-24 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm"
                />
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingAssignment}
                className="rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {savingAssignment
                  ? "Đang lưu..."
                  : editingAssignmentId
                  ? "Cập nhật bài tập"
                  : "Giao bài tập"}
              </button>
              {editingAssignmentId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAssignmentId(null);
                    setATitle("");
                    setAInstructions("");
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600"
                >
                  Hủy sửa
                </button>
              )}
            </div>
          </form>

          {/* Danh sách bài tập đã giao */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900">
                Danh sách bài tập đã giao ({visibleAssignmentList.length})
              </h3>
              <select
                value={assignListHsk}
                onChange={(e) => setAssignListHsk(e.target.value as HskLevel | "ALL")}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-rose-500"
              >
                <option value="ALL">Tất cả khóa HSK</option>
                {HSK_LEVELS.map((h) => (
                  <option key={h} value={h}>
                    Khóa {h}
                  </option>
                ))}
              </select>
            </div>

            {visibleAssignmentList.length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có bài tập nào.</p>
            ) : (
              <div className="space-y-3">
                {visibleAssignmentList.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                    <div>
                      <div className="font-bold text-slate-900">{a.title}</div>
                      <div className="mt-1 text-xs text-slate-500">
                        Lớp: {renderClassBadges(a.class_ids, a.class_id)}
                        {a.due_date ? ` • Hạn nộp: ${a.due_date}` : ""}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => {
                          const cur = a.class_ids?.length ? a.class_ids : a.class_id ? [a.class_id] : [];
                          setReuseTarget({ kind: "assignment", id: a.id, currentIds: cur });
                          setReuseHsk("ALL");
                          setReuseSelectedIds(cur);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Share2 className="h-3.5 w-3.5" /> Giao cho lớp khác
                      </button>
                      <button
                        onClick={() => handleEditAssignment(a)}
                        className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Sửa
                      </button>
                      <button
                        onClick={() => handleDeleteAssignment(a.id)}
                        className="flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Xóa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
