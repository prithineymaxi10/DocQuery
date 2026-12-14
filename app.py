import os
from flask import Flask, request, jsonify
from flask_cors import CORS
import fitz  # PyMuPDF
import numpy as np
from sentence_transformers import SentenceTransformer
import faiss
from transformers import pipeline

app = Flask(__name__)
CORS(app)

# models (change via ENV if you want)
EMBED_MODEL = os.getenv("EMBED_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
QA_MODEL = os.getenv("QA_MODEL", "deepset/roberta-base-squad2")

print("Loading embedding model:", EMBED_MODEL)
embed_model = SentenceTransformer(EMBED_MODEL)
print("Loading QA model:", QA_MODEL)
qa_pipeline = pipeline("question-answering", model=QA_MODEL, tokenizer=QA_MODEL)

def extract_text_from_pdf_bytes(pdf_bytes):
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    txt = []
    for page in doc:
        txt.append(page.get_text("text"))
    return "\n".join(txt)

def chunk_text(text, chunk_size=800, overlap=150):
    # naive fixed-character chunker (works reasonably well)
    chunks = []
    start = 0
    text_len = len(text)
    while start < text_len:
        end = min(start + chunk_size, text_len)
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        start += chunk_size - overlap
    return chunks

@app.route("/health")
def health():
    return jsonify({"ok": True})

@app.route("/answer", methods=["POST"])
def answer():
    try:
        question = request.form.get("question")
        if not question:
            return jsonify({"error": "Missing 'question' parameter"}), 400

        if "file" in request.files:
            uploaded = request.files["file"]
            pdf_bytes = uploaded.read()
            text = extract_text_from_pdf_bytes(pdf_bytes)
        else:
            text = request.form.get("text", "")
            if not text:
                return jsonify({"error": "Provide a PDF file or text"}), 400

        # chunking
        chunks = chunk_text(text)

        if len(chunks) == 0:
            return jsonify({"error": "No text extracted from document"}), 400

        # embeddings
        embeddings = embed_model.encode(chunks, convert_to_numpy=True, show_progress_bar=False)
        dim = embeddings.shape[1]

        # build index
        index = faiss.IndexFlatL2(dim)
        index.add(embeddings)

        # embed query
        q_emb = embed_model.encode([question], convert_to_numpy=True)
        k = min(5, len(chunks))
        D, I = index.search(q_emb, k)

        # assemble context from top chunks
        top_chunks = [chunks[i] for i in I[0]]

        context = "\n\n".join(top_chunks)

        # run extractive QA over context
        qa_input = {"question": question, "context": context}
        result = qa_pipeline(qa_input)

        response = {
            "answer": result.get("answer"),
            "score": float(result.get("score", 0.0)),
            "top_chunks": top_chunks
        }
        return jsonify(response)

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))
