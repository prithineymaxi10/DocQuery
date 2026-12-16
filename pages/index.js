import { useState } from "react";

export default function Home() {
  const [file, setFile] = useState(null);
  const [text, setText] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState(null);
  const [loading, setLoading] = useState(false);

  // Set this in Vercel env: NEXT_PUBLIC_API_URL=https://your-backend-url
  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  async function handleSubmit(e) {
    e.preventDefault();
    if (!question || (!file && !text)) {
      if (!question) alert("Please enter a question");
      else alert("Please upload a PDF or paste text");
      return;
    }

    setLoading(true);
    setAnswer(null);

    try {
      const formData = new FormData();
      formData.append("question", question);
      if (file) formData.append("file", file);
      else formData.append("text", text);

      const res = await fetch(`${API_URL}/answer`, {
        method: "POST",
        body: formData
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setAnswer(data);
    } catch (err) {
      console.error(err);
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: "40px auto", fontFamily: "Inter, system-ui" }}>
      <h1>Document QA — Next.js frontend (Vercel)</h1>

      <form onSubmit={handleSubmit} style={{ marginTop: 20 }}>
        <div style={{ marginBottom: 12 }}>
          <label style={{ display: "block", marginBottom: 6 }}>Upload PDF (optional)</label>
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => {
              setFile(e.target.files[0]);
              setText(""); // prefer file if present
            }}
          />
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: "block", marginBottom: 6 }}>Or paste text</label>
          <textarea
            rows={8}
            style={{ width: "100%", padding: 8, fontFamily: "inherit" }}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value) setFile(null);
            }}
          />
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ display: "block", marginBottom: 6 }}>Question</label>
          <input
            type="text"
            style={{ width: "100%", padding: 8 }}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask something about the document..."
          />
        </div>

        <div>
          <button type="submit" style={{ padding: "8px 16px", cursor: "pointer" }} disabled={loading}>
            {loading ? "Thinking…" : "Ask"}
          </button>
        </div>
      </form>

      {answer && (
        <div style={{ marginTop: 24, padding: 16, border: "1px solid #e5e5e5", borderRadius: 8 }}>
          <h3>Answer</h3>
          <p style={{ fontSize: 18 }}>{answer.answer}</p>
          <p style={{ color: "#666", fontSize: 13 }}>score: {answer.score?.toFixed(3)}</p>

          <details style={{ marginTop: 12 }}>
            <summary>Source chunks used</summary>
            <div style={{ marginTop: 8 }}>
              {answer.top_chunks?.map((c, i) => (
                <pre key={i} style={{ whiteSpace: "pre-wrap", background: "#fafafa", padding: 8 }}>{c}</pre>
              ))}
            </div>
          </details>
        </div>
      )}

      <footer style={{ marginTop: 36, color: "#666" }}>
        <small>
          Frontend runs on Vercel — backend (model) must be deployed separately (Render / Railway / Hugging Face). Set NEXT_PUBLIC_API_URL in your Vercel
          environment variables.
        </small>
      </footer>
    </div>
  );
}
