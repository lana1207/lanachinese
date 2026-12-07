import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type ClassRoom = {
  id: string;
  name: string;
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

export type Assignment = {
  id: string;
  lesson_id: string | null;
  class_id: string | null;
  title: string;
  type: "quiz" | "speaking" | "handwriting";
  instructions: string;
  quiz_json: QuizQuestion[];
  due_date: string | null;
  created_at: string;
};

export type Submission = {
  id: string;
  assignment_id: string;
  student_id: string;
  quiz_answers: number[];
  score: number | null;
  max_score: number | null;
  file_url: string;
  teacher_feedback: string;
  status: "submitted" | "graded";
  submitted_at: string;
};
