import { useState, useRef, useCallback } from "react";

const SAMPLE_INPUT = `Vatsalyaplayway [P.N.Academy]

Unit-Test

Class -2nd

Sub -Science      Marks -20

1.Write word meaning (any8)   4

लिप्स ,स्पेस,प्रोवाइड, पेस्ट, सीड्स, ब्रांचेस, फाइबर, टर्निप, जिंजर, फूड, ग्रेंस, कार्डमॉम

2. Answer the following question (any 4) 4

A-Which part of plant has seeds inside it?

B-Name the things required by plants to make food?

C-Name three plants whose leaves on eaten?

D-Write two examples of each.

Cerals ________. __________.

Pules__________. __________.

E-Who provide food and shelters to animals?

3. Complete the spelling-2

(a)Cl__ve.

(b) Tur__ __ric

(c)Ca__d__m__n.

(d) B__ack .

(e)P__pp__r.

4.Tick(✓) the correct answer.5

1-Which of the following in is herbs?

(a)Banyan.

(b)Coconut.

(c)Mint.

2-plants are generally?

(a) Black

(b)Red

(c)Green

3-Seeds are present in?

(a)Root

(b)Leaves

(c) Fruits

4-Wheat ,rice and maize are?

(a)Pules

(b)Spices

(c)Cereals

5-Which of the following is not obtained from plants?

(a)Colgate

(b)Paper

(c)Pen

5. Fill in the blanks: 5

Root , trunks, leaves, bamboo ,acacia.

1-We get paper from_____plant.

2-We get gum from______tree.

3-A tree has thick ,hard and woody stem called__________.

4-__________absorb water and minerals from the soil.

5-___________are called the kitchen of a plant.`;

// ─── Parser ───────────────────────────────────────────────────────────────────
function parseQuestionPaper(raw) {
  const lines = raw.split("\n").map(l => l.trimEnd());

  // Extract header info
  const meta = {
    school: "Vatsalyaplayway [P.N.Academy]",
    schoolCode: "70328",
    affiliationNo: "2132601",
    examType: "",
    classInfo: "",
    subject: "",
    marks: "",
  };

  let bodyStartIdx = 0;

  for (let i = 0; i < Math.min(lines.length, 15); i++) {
    const l = lines[i].trim();
    if (!l) continue;
    const ll = l.toLowerCase();
    if (ll.includes("vatsalya") || ll.includes("p.n.academy") || ll.includes("pn academy")) {
      meta.school = l;
    } else if (/unit.?test|half.?yearly|annual|quarterly|mid.?term/i.test(ll)) {
      meta.examType = l;
      bodyStartIdx = i + 1;
    } else if (/class/i.test(ll)) {
      meta.classInfo = l.replace(/class\s*[-:]?\s*/i, "").trim();
      bodyStartIdx = i + 1;
    } else if (/sub|subject/i.test(ll)) {
      const subMatch = l.match(/sub\s*[-:]?\s*([^|,]+)/i);
      const marksMatch = l.match(/marks?\s*[-:]?\s*(\d+)/i);
      if (subMatch) meta.subject = subMatch[1].trim();
      if (marksMatch) meta.marks = marksMatch[1].trim();
      bodyStartIdx = i + 1;
    }
  }

  // Parse questions from remaining lines
  const body = lines.slice(bodyStartIdx);
  const questions = [];
  let currentQ = null;
  let buffer = [];

  const flushQ = () => {
    if (currentQ) {
      currentQ.content = buffer.join("\n").trim();
      questions.push(currentQ);
      buffer = [];
      currentQ = null;
    }
  };

  const mainQRe = /^(\d+)\s*[.\-:)]\s*(.+)/;

  for (let i = 0; i < body.length; i++) {
    const raw = body[i];
    const trimmed = raw.trim();
    if (!trimmed) {
      if (currentQ) buffer.push("");
      continue;
    }

    const mq = trimmed.match(mainQRe);
    if (mq) {
      flushQ();
      const qText = mq[2].trim();
      // detect marks at end: "...some text  5"
      const marksMatch = qText.match(/^(.*?)\s+(\d+)\s*$/) || qText.match(/^(.*?)\s+\((\d+)\s*(?:marks?)?\)\s*$/i);
      let qMarks = "";
      let qTitle = qText;
      if (marksMatch) {
        const candidate = parseInt(marksMatch[2]);
        if (candidate <= 30) { qMarks = marksMatch[2]; qTitle = marksMatch[1].trim(); }
      }
      currentQ = { num: parseInt(mq[1]), title: qTitle, marks: qMarks, content: "", type: detectQType(qTitle) };
    } else if (currentQ) {
      buffer.push(trimmed);
    }
  }
  flushQ();

  return { meta, questions };
}

function detectQType(title) {
  const t = title.toLowerCase();
  if (/word.?mean/i.test(t)) return "wordMeaning";
  if (/spell/i.test(t)) return "spelling";
  if (/tick|correct.?answer|choose/i.test(t)) return "mcq";
  if (/fill.?in|blank/i.test(t)) return "fillBlanks";
  if (/answer|question/i.test(t)) return "shortAnswer";
  if (/match/i.test(t)) return "match";
  return "general";
}

// ─── PDF Generator ────────────────────────────────────────────────────────────
async function generatePDF(parsed, logoDataUrl) {
  const { PDFDocument, rgb, StandardFonts } = await import("https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.esm.min.js");

  const pdfDoc = await PDFDocument.create();
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const PAGE_W = 595.28, PAGE_H = 841.89;
  const MARGIN = 45;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 40;

  const newPage = () => {
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - 40;
    drawHeader(false);
  };

  const checkPage = (needed = 20) => { if (y < MARGIN + needed) newPage(); };

  const drawLine = (thickness = 0.5, color = rgb(0, 0, 0)) => {
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness, color });
    y -= 6;
  };

  const drawText = (text, opts = {}) => {
    const { x = MARGIN, size = 10, font = helvetica, color = rgb(0, 0, 0), align = "left", maxWidth = CONTENT_W } = opts;
    if (!text) return;
    const safeText = text.replace(/[^\x00-\x7E\u0900-\u097F]/g, " ").trim();
    if (!safeText) return;
    // wrap
    const words = safeText.split(/\s+/);
    let line = "";
    const lineH = size * 1.6;
    for (const w of words) {
      const test = line ? line + " " + w : w;
      let tw = 0;
      try { tw = font.widthOfTextAtSize(test, size); } catch { tw = test.length * size * 0.5; }
      if (tw > maxWidth && line) {
        checkPage(lineH + 4);
        let dx = x;
        if (align === "center") { let lw = 0; try { lw = font.widthOfTextAtSize(line, size); } catch { lw = line.length * size * 0.5; } dx = (PAGE_W - lw) / 2; }
        try { page.drawText(line, { x: dx, y, size, font, color }); } catch {}
        y -= lineH;
        line = w;
      } else { line = test; }
    }
    if (line) {
      checkPage(lineH + 4);
      let dx = x;
      if (align === "center") { let lw = 0; try { lw = font.widthOfTextAtSize(line, size); } catch { lw = line.length * size * 0.5; } dx = (PAGE_W - lw) / 2; }
      try { page.drawText(line, { x: dx, y, size, font, color }); } catch {}
      y -= lineH;
    }
  };

  const drawHeader = async (withLogo = true) => {
    // Logo
    if (withLogo && logoDataUrl) {
      try {
        const base64 = logoDataUrl.split(",")[1];
        const mimeType = logoDataUrl.split(";")[0].split(":")[1];
        let img;
        if (mimeType === "image/png") img = await pdfDoc.embedPng(base64);
        else img = await pdfDoc.embedJpg(base64);
        page.drawImage(img, { x: MARGIN, y: y - 55, width: 55, height: 55 });
      } catch {}
    }

    // School name
    const titleY = y - 12;
    try { page.drawText("Vatsalyaplayway [P.N.Academy]", { x: MARGIN, y: titleY, size: 16, font: helveticaBold, color: rgb(0.05, 0.2, 0.5) }); } catch {}
    try { page.drawText(`School Code: ${parsed.meta.schoolCode}   |   Affiliation No: ${parsed.meta.affiliationNo}`, { x: MARGIN, y: titleY - 18, size: 8, font: helvetica, color: rgb(0.3, 0.3, 0.3) }); } catch {}
    y = titleY - 35;
    drawLine(1.5, rgb(0.05, 0.2, 0.5));
    drawLine(0.5, rgb(0.7, 0.7, 0.7));

    // Exam info row
    const fields = [
      parsed.meta.examType && `Exam: ${parsed.meta.examType}`,
      parsed.meta.classInfo && `Class: ${parsed.meta.classInfo}`,
      parsed.meta.subject && `Subject: ${parsed.meta.subject}`,
      parsed.meta.marks && `Total Marks: ${parsed.meta.marks}`,
    ].filter(Boolean);

    if (fields.length) {
      const colW = CONTENT_W / fields.length;
      fields.forEach((f, i) => {
        try { page.drawText(f, { x: MARGIN + i * colW, y, size: 9, font: helveticaBold, color: rgb(0.1, 0.1, 0.1) }); } catch {}
      });
      y -= 16;
    }
    drawLine(0.5, rgb(0.7, 0.7, 0.7));
    y -= 4;
  };

  await drawHeader(true);

  // Questions
  for (const q of parsed.questions) {
    checkPage(30);
    y -= 4;

    // Question title row
    const qLabel = `Q${q.num}. ${q.title}`;
    const marksLabel = q.marks ? `[${q.marks} Marks]` : "";
    try {
      page.drawText(qLabel, { x: MARGIN, y, size: 10.5, font: helveticaBold, color: rgb(0, 0, 0) });
      if (marksLabel) {
        let mw = 0; try { mw = helveticaBold.widthOfTextAtSize(marksLabel, 10); } catch { mw = 60; }
        page.drawText(marksLabel, { x: PAGE_W - MARGIN - mw, y, size: 10, font: helveticaBold, color: rgb(0.05, 0.3, 0.6) });
      }
    } catch {}
    y -= 16;

    // Content
    if (q.content) {
      const contentLines = q.content.split("\n");
      for (const cl of contentLines) {
        const trimCl = cl.trim();
        if (!trimCl) { y -= 6; continue; }
        checkPage(14);
        const isSubQ = /^[A-Ea-e][-.)]\s/.test(trimCl) || /^\([a-e]\)/.test(trimCl) || /^\d+[-.)]\s/.test(trimCl);
        const indent = isSubQ ? MARGIN + 16 : MARGIN + 10;
        try { page.drawText(trimCl, { x: indent, y, size: 9.5, font: helvetica, color: rgb(0.1, 0.1, 0.1) }); } catch {}
        y -= 14;
      }
    }
    y -= 4;
    checkPage(4);
    page.drawLine({ start: { x: MARGIN + 20, y }, end: { x: PAGE_W - MARGIN - 20, y }, thickness: 0.3, color: rgb(0.85, 0.85, 0.85) });
    y -= 8;
  }

  // Footer
  try {
    page.drawText("*** End of Question Paper ***", { x: PAGE_W / 2 - 80, y: MARGIN - 10, size: 9, font: helveticaBold, color: rgb(0.5, 0.5, 0.5) });
  } catch {}

  const bytes = await pdfDoc.save();
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PN_Academy_Question_Paper.pdf";
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Preview Renderer ─────────────────────────────────────────────────────────
function PaperPreview({ parsed, logoUrl }) {
  const { meta, questions } = parsed;

  return (
    <div style={{
      fontFamily: "'Times New Roman', Times, serif",
      background: "#fff",
      color: "#111",
      padding: "32px 40px",
      maxWidth: 760,
      margin: "0 auto",
      boxShadow: "0 4px 32px rgba(0,0,0,0.13)",
      borderRadius: 4,
      minHeight: 600,
    }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, borderBottom: "3px solid #123a6e", paddingBottom: 10 }}>
        {logoUrl
          ? <img src={logoUrl} alt="logo" style={{ width: 64, height: 64, objectFit: "contain", borderRadius: 6, border: "1px solid #ddd" }} />
          : <div style={{ width: 64, height: 64, borderRadius: 6, background: "#e8f0fb", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#123a6e", textAlign: "center", border: "1.5px dashed #123a6e" }}>School<br/>Logo</div>
        }
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 20, fontWeight: "bold", color: "#123a6e", letterSpacing: 0.5 }}>Vatsalyaplayway [P.N.Academy]</div>
          <div style={{ fontSize: 11, color: "#555", marginTop: 2 }}>School Code: {meta.schoolCode} &nbsp;|&nbsp; Affiliation No: {meta.affiliationNo}</div>
        </div>
      </div>

      <div style={{ borderBottom: "1px solid #bbb", marginTop: 2, marginBottom: 8 }} />

      {/* Exam Meta Row */}
      <div style={{ display: "flex", gap: 24, flexWrap: "wrap", fontSize: 12, fontWeight: "bold", marginBottom: 8, color: "#222" }}>
        {meta.examType && <span>📋 {meta.examType}</span>}
        {meta.classInfo && <span>Class: {meta.classInfo}</span>}
        {meta.subject && <span>Subject: {meta.subject}</span>}
        {meta.marks && <span style={{ marginLeft: "auto", color: "#123a6e" }}>Total Marks: {meta.marks}</span>}
      </div>

      <div style={{ borderBottom: "1px solid #aaa", marginBottom: 16 }} />

      {/* Questions */}
      {questions.map(q => (
        <div key={q.num} style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontWeight: "bold", fontSize: 13 }}>Q{q.num}. {q.title}</div>
            {q.marks && <div style={{ fontSize: 12, color: "#123a6e", fontWeight: "bold", whiteSpace: "nowrap" }}>[{q.marks} Marks]</div>}
          </div>
          {q.content && (
            <div style={{ marginTop: 6, paddingLeft: 16, fontSize: 12.5, lineHeight: 1.85, whiteSpace: "pre-wrap" }}>
              {q.content.split("\n").map((line, i) => {
                const trimmed = line.trim();
                if (!trimmed) return <div key={i} style={{ height: 6 }} />;
                const isSubQ = /^[A-Ea-e][-.)]\s/.test(trimmed) || /^\([a-e]\)/.test(trimmed);
                const isNum = /^\d+[-.)]\s/.test(trimmed);
                return (
                  <div key={i} style={{ paddingLeft: (isSubQ || isNum) ? 12 : 0, marginBottom: 2 }}>
                    {trimmed}
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ borderBottom: "1px dashed #ddd", marginTop: 8 }} />
        </div>
      ))}

      <div style={{ textAlign: "center", marginTop: 24, fontSize: 11, color: "#888", borderTop: "1px solid #ddd", paddingTop: 10 }}>
        *** End of Question Paper ***
      </div>
    </div>
  );
}

// ─── Steps Indicator ─────────────────────────────────────────────────────────
function StepDot({ n, active, done, label }) {
  const bg = done ? "#16a34a" : active ? "#1e3a8a" : "#e5e7eb";
  const tc = done || active ? "#fff" : "#9ca3af";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <div style={{ width: 32, height: 32, borderRadius: "50%", background: bg, color: tc, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, transition: "background 0.3s" }}>
        {done ? "✓" : n}
      </div>
      <div style={{ fontSize: 10, color: active ? "#1e3a8a" : "#6b7280", fontWeight: active ? 600 : 400, textAlign: "center", maxWidth: 64 }}>{label}</div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [step, setStep] = useState(1);
  const [logoUrl, setLogoUrl] = useState(null);
  const [rawText, setRawText] = useState("");
  const [parsed, setParsed] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef();

  const handleLogo = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setLogoUrl(ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleGenerate = useCallback(() => {
    setError("");
    if (!rawText.trim()) { setError("Please paste your question paper content first."); return; }
    setGenerating(true);
    setTimeout(() => {
      try {
        const result = parseQuestionPaper(rawText);
        setParsed(result);
        setStep(4);
      } catch (e) {
        setError("Failed to parse the paper. Please check your input.");
      }
      setGenerating(false);
    }, 600);
  }, [rawText]);

  const handleDownload = useCallback(async () => {
    if (!parsed) return;
    setPdfGenerating(true);
    try {
      await generatePDF(parsed, logoUrl);
    } catch (e) {
      setError("PDF generation failed. Please try again.");
    }
    setPdfGenerating(false);
  }, [parsed, logoUrl]);

  const steps = [
    { n: 1, label: "Upload Logo" },
    { n: 2, label: "Paste Content" },
    { n: 3, label: "Generate" },
    { n: 4, label: "Preview" },
    { n: 5, label: "Download" },
  ];

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg,#0f172a 0%,#1e3a8a 60%,#0f172a 100%)",
      fontFamily: "'Segoe UI',system-ui,sans-serif",
      padding: "24px 12px",
    }}>
      {/* Title */}
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{ fontSize: 11, letterSpacing: 3, color: "#93c5fd", fontWeight: 600, marginBottom: 4, textTransform: "uppercase" }}>P.N. Academy</div>
        <h1 style={{ fontSize: "clamp(20px,4vw,32px)", fontWeight: 800, color: "#fff", margin: 0, lineHeight: 1.2 }}>
          Test Paper Generator
        </h1>
        <p style={{ color: "#93c5fd", fontSize: 13, marginTop: 6 }}>Paste raw content → Get professional exam paper PDF</p>
      </div>

      {/* Steps */}
      <div style={{ display: "flex", justifyContent: "center", gap: "clamp(8px,3vw,28px)", marginBottom: 28, flexWrap: "wrap" }}>
        {steps.map((s, i) => (
          <div key={s.n} style={{ display: "flex", alignItems: "center", gap: "clamp(4px,2vw,12px)" }}>
            <StepDot n={s.n} active={step === s.n} done={step > s.n} label={s.label} />
            {i < steps.length - 1 && <div style={{ width: "clamp(16px,4vw,40px)", height: 2, background: step > s.n ? "#16a34a" : "#334155", borderRadius: 1 }} />}
          </div>
        ))}
      </div>

      {/* Card */}
      <div style={{
        maxWidth: 860,
        margin: "0 auto",
        background: "#fff",
        borderRadius: 16,
        boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
        overflow: "hidden",
      }}>
        {/* Step 1 – Logo */}
        {(step === 1 || step >= 1) && (
          <div style={{ padding: "24px 28px", borderBottom: "1px solid #e5e7eb", background: step === 1 ? "#f8fafc" : "#fff" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#1e3a8a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>1</div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "#1e293b" }}>Upload School Logo</div>
              <div style={{ fontSize: 11, color: "#94a3b8", marginLeft: 4 }}>(optional)</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <div
                onClick={() => fileRef.current?.click()}
                style={{ width: 80, height: 80, border: "2px dashed #cbd5e1", borderRadius: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", background: "#f1f5f9", gap: 4, flexShrink: 0 }}
              >
                {logoUrl
                  ? <img src={logoUrl} alt="logo" style={{ width: 72, height: 72, objectFit: "contain", borderRadius: 8 }} />
                  : <>
                      <span style={{ fontSize: 24 }}>🏫</span>
                      <span style={{ fontSize: 10, color: "#64748b" }}>Click to upload</span>
                    </>
                }
              </div>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleLogo} />
              <div style={{ fontSize: 12, color: "#64748b" }}>
                <b>Supported:</b> PNG, JPG, JPEG<br />
                Logo will appear at the top-left of the exam paper.<br />
                {logoUrl && <span style={{ color: "#16a34a" }}>✓ Logo uploaded successfully!</span>}
              </div>
              {step === 1 && (
                <button
                  onClick={() => setStep(2)}
                  style={{ marginLeft: "auto", background: "#1e3a8a", color: "#fff", border: "none", borderRadius: 8, padding: "10px 22px", cursor: "pointer", fontWeight: 600, fontSize: 13 }}
                >
                  Continue →
                </button>
              )}
            </div>
          </div>
        )}

        {/* Step 2 – Paste */}
        {step >= 2 && (
          <div style={{ padding: "24px 28px", borderBottom: "1px solid #e5e7eb", background: step === 2 ? "#f8fafc" : "#fff" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#1e3a8a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>2</div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "#1e293b" }}>Paste Question Paper Content</div>
            </div>
            <textarea
              value={rawText}
              onChange={e => setRawText(e.target.value)}
              placeholder="Paste your raw question paper content here...&#10;&#10;Supports Hindi + English text, MCQs, fill-in-the-blanks, spellings, and more."
              style={{
                width: "100%",
                minHeight: 260,
                border: "1.5px solid #cbd5e1",
                borderRadius: 10,
                padding: "14px 16px",
                fontSize: 13,
                fontFamily: "'Noto Sans', 'Devanagari', 'Segoe UI', sans-serif",
                lineHeight: 1.7,
                resize: "vertical",
                outline: "none",
                color: "#1e293b",
                background: "#f8fafc",
                boxSizing: "border-box",
              }}
            />
            <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
              <button
                onClick={() => setRawText(SAMPLE_INPUT)}
                style={{ background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", borderRadius: 7, padding: "8px 16px", cursor: "pointer", fontSize: 12, fontWeight: 600 }}
              >
                📋 Load Sample Paper
              </button>
              <button
                onClick={() => { setRawText(""); setParsed(null); setStep(2); }}
                style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", borderRadius: 7, padding: "8px 16px", cursor: "pointer", fontSize: 12, fontWeight: 600 }}
              >
                🗑 Clear
              </button>
              <button
                onClick={handleGenerate}
                disabled={generating || !rawText.trim()}
                style={{
                  marginLeft: "auto",
                  background: generating ? "#94a3b8" : "#1e3a8a",
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  padding: "10px 24px",
                  cursor: generating ? "not-allowed" : "pointer",
                  fontWeight: 700,
                  fontSize: 13,
                  transition: "background 0.2s",
                }}
              >
                {generating ? "⏳ Processing..." : "✨ Generate Paper →"}
              </button>
            </div>
            {error && <div style={{ marginTop: 10, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 7, padding: "10px 14px", fontSize: 12, color: "#dc2626" }}>{error}</div>}
          </div>
        )}

        {/* Step 4 – Preview */}
        {step >= 4 && parsed && (
          <div style={{ padding: "24px 28px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#16a34a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>✓</div>
                <div style={{ fontWeight: 700, fontSize: 15, color: "#1e293b" }}>Preview — Formatted Exam Paper</div>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  onClick={() => { setStep(2); setParsed(null); }}
                  style={{ background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", borderRadius: 7, padding: "9px 16px", cursor: "pointer", fontSize: 12, fontWeight: 600 }}
                >
                  ← Edit Content
                </button>
                <button
                  onClick={handleDownload}
                  disabled={pdfGenerating}
                  style={{
                    background: pdfGenerating ? "#94a3b8" : "#15803d",
                    color: "#fff",
                    border: "none",
                    borderRadius: 8,
                    padding: "9px 22px",
                    cursor: pdfGenerating ? "not-allowed" : "pointer",
                    fontWeight: 700,
                    fontSize: 13,
                  }}
                >
                  {pdfGenerating ? "⏳ Generating PDF..." : "⬇ Download PDF"}
                </button>
              </div>
            </div>

            {/* Stats bar */}
            <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
              {[
                { label: "Questions", val: parsed.questions.length, icon: "❓" },
                { label: "Subject", val: parsed.meta.subject || "—", icon: "📚" },
                { label: "Class", val: parsed.meta.classInfo || "—", icon: "🏫" },
                { label: "Total Marks", val: parsed.meta.marks || "—", icon: "🎯" },
              ].map(s => (
                <div key={s.label} style={{ background: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: 9, padding: "10px 16px", fontSize: 12, flex: "1 1 100px" }}>
                  <div style={{ fontSize: 18, marginBottom: 2 }}>{s.icon}</div>
                  <div style={{ fontWeight: 700, color: "#0369a1", fontSize: 15 }}>{s.val}</div>
                  <div style={{ color: "#64748b" }}>{s.label}</div>
                </div>
              ))}
            </div>

            {/* Paper Preview */}
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, overflow: "auto", background: "#f1f5f9", padding: "16px 8px" }}>
              <PaperPreview parsed={parsed} logoUrl={logoUrl} />
            </div>

            {/* Download again at bottom */}
            <div style={{ textAlign: "center", marginTop: 20 }}>
              <button
                onClick={handleDownload}
                disabled={pdfGenerating}
                style={{
                  background: pdfGenerating ? "#94a3b8" : "#1e3a8a",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  padding: "13px 36px",
                  cursor: pdfGenerating ? "not-allowed" : "pointer",
                  fontWeight: 700,
                  fontSize: 15,
                  letterSpacing: 0.3,
                }}
              >
                {pdfGenerating ? "⏳ Generating..." : "⬇ Download as PDF"}
              </button>
              <p style={{ fontSize: 11, color: "#94a3b8", marginTop: 8 }}>A4 print-ready PDF • Hindi + English supported</p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div style={{ background: "#1e293b", padding: "12px 28px", textAlign: "center" }}>
          <span style={{ fontSize: 11, color: "#64748b" }}>
            P.N. Academy Test Paper Generator • School Code: 70328 • Affiliation No: 2132601
          </span>
        </div>
      </div>
    </div>
  );
}
