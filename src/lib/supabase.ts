import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type HskLevel = "HSK1" | "HSK2" | "HSK3" | "HSK4" | "HSK5";

export type ClassRoom = {
  id: string;
  name: string;
  hsk_level: HskLevel;
  schedule: string;
  join_code: string;
  created_at: string;
};

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: "teacher" | "student";
  class_id: string | null;
  class_ids?: string[];
  student_code: string | null;
  created_at: string;
};

export type VocabItem = {
  hanzi: string;
  pinyin: string;
  meaning: string;
};

export type Lesson = {
  id: string;
  class_id: string | null;
  class_ids: string[];
  title: string;
  description: string;
  video_url: string;
  pdf_url: string;
  vocab_json: VocabItem[];
  created_at: string;
};

export type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
};

export type PromptItem = {
  prompt: string;
  maxPoints: number;
};

export type AssignmentType = "quiz" | "essay" | "speaking" | "handwriting";

export type Assignment = {
  id: string;
  lesson_id: string | null;
  class_id: string | null;
  class_ids: string[];
  title: string;
  type: string | null;
  types: AssignmentType[];
  instructions: string;
  quiz_json: QuizQuestion[];
  essay_json: PromptItem[];
  speaking_prompts: PromptItem[];
  handwriting_max_score: number;
  due_date: string | null;
  created_at: string;
};

export type Submission = {
  id: string;
  assignment_id: string;
  student_id: string;
  quiz_answers: number[];
  quiz_score: number;
  quiz_max_score: number;
  essay_answers: string[];
  essay_score: number | null;
  essay_max_score: number;
  speaking_urls: string[];
  speaking_score: number | null;
  speaking_max_score: number;
  file_url: string;
  handwriting_score: number | null;
  handwriting_max_score: number;
  score: number | null;
  max_score: number | null;
  teacher_feedback: string;
  status: "submitted" | "graded";
  submitted_at: string;
};
