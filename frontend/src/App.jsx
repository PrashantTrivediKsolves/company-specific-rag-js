import React ,{ useRef, useState } from 'react';
import { uploadPDF, askQuestion } from './api';

export default function App() {
  const [companyId, setCompanyId] = useState('acme-inc');
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [indexedInfo, setIndexedInfo] = useState(null);
  const fileRef = useRef(null);

  const handleUpload = async () => {
    if (!fileRef.current?.files?.length) return alert('Choose a PDF');
    if (!companyId.trim()) return alert('Enter a company ID');
    setUploading(true);
    try {
      const file = fileRef.current.files[0];
      const { data } = await uploadPDF(file, companyId.trim());
      setIndexedInfo(data);
      alert('Uploaded & Indexed!');
    } catch (e) {
      alert(e?.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const ask = async () => {
    if (!question.trim()) return;
    setMessages(prev => [...prev, { role: 'user', content: question }]);
    const q = question;
    setQuestion('');
    setAsking(true);
    try {
      const { data } = await askQuestion(companyId.trim(), q);
      setMessages(prev => [...prev, { role: 'assistant', content: data.answer, sources: data.sources }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Error getting answer.' }]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="px-6 py-4 bg-indigo-600 text-white shadow">
        <h1 className="text-xl font-semibold">DocuAssist</h1>
      </header>

      <main className="flex-1 container mx-auto p-4 grid gap-6 md:grid-cols-3">
        <section className="bg-white rounded-2xl shadow p-4 md:col-span-1">
          <h2 className="font-semibold mb-3">1) Upload Document PDF</h2>
          <label className="block text-sm mb-1">Document ID</label>
          <input
            className="w-full border rounded-lg px-3 py-2 mb-3"
            placeholder="acme-inc"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
          />
          <input ref={fileRef} type="file" accept="application/pdf" className="mb-3" />
          <button
            onClick={handleUpload}
            disabled={uploading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 disabled:opacity-60"
          >
            {uploading ? 'Uploading…' : 'Upload File'}
          </button>
          {indexedInfo && (
            <div className="mt-4 text-sm text-slate-700">
              <div>Chunks: <b>{indexedInfo.chunks}</b></div>
              <div>File: <b>{indexedInfo.filename}</b></div>
              <div>Company: <b>{indexedInfo.companyId}</b></div>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl shadow p-4 md:col-span-2 flex flex-col">
          <h2 className="font-semibold mb-3">2) Ask Questions</h2>
          <div className="flex-1 overflow-y-auto space-y-3 mb-3">
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  'max-w-[85%] rounded-xl px-4 py-2 ' +
                  (m.role === 'user' ? 'bg-indigo-600 text-white ml-auto' : 'bg-slate-100 text-slate-900')
                }
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
                {m.role === 'assistant' && m.sources?.length ? (
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer">Sources</summary>
                    <ul className="list-disc ml-5">
                      {m.sources.map((s, idx) => (
                        <li key={idx}>{s?.filename ?? 'pdf'} (chunk {s?.chunk ?? '?'})</li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </div>
            ))}
            {asking && <div className="text-sm text-slate-500">Thinking…</div>}
          </div>

          <div className="flex gap-2">
            <input
              className="flex-1 border rounded-lg px-3 py-2"
              placeholder="Ask a question…"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ask()}
            />
            <button
              onClick={ask}
              disabled={asking}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 disabled:opacity-60"
            >
              Send
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
