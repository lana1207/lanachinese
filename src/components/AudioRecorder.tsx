"use client";

import { useState, useRef } from "react";
import { Mic, Square, RotateCcw } from "lucide-react";

interface AudioRecorderProps {
  onRecorded: (blob: Blob) => void;
}

export default function AudioRecorder({ onRecorded }: AudioRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        onRecorded(blob);
        stream.getTracks().forEach((t) => t.stop());
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
    } catch {
      alert("Không thể truy cập micro. Hãy cấp quyền micro cho trình duyệt hoặc tải file ghi âm có sẵn lên.");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const reset = () => {
    setAudioUrl(null);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center gap-3">
        {!recording ? (
          <button
            type="button"
            onClick={startRecording}
            className="flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
          >
            <Mic className="h-4 w-4" />
            {audioUrl ? "Ghi âm lại" : "Bấm để ghi âm bài nói"}
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="flex animate-pulse items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
          >
            <Square className="h-4 w-4" />
            Đang ghi âm... Bấm để dừng
          </button>
        )}

        {audioUrl && !recording && (
          <button
            type="button"
            onClick={reset}
            className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Xóa bản ghi
          </button>
        )}
      </div>

      {audioUrl && (
        <div className="mt-3">
          <p className="mb-1 text-xs font-medium text-slate-500">Nghe lại bản ghi của bạn:</p>
          <audio controls src={audioUrl} className="w-full" />
        </div>
      )}
    </div>
  );
}
