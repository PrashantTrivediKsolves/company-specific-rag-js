import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { Pinecone } from '@pinecone-database/pinecone';
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { PineconeStore } from '@langchain/pinecone';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { Document } from '@langchain/core/documents';
import Groq from 'groq-sdk';
// To this (if using ES modules):
import pdfParse from 'pdf-parse/lib/pdf-parse.js'; 
const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// ✅ Validate environment variables
const REQUIRED_ENV = ['PINECONE_API_KEY', 'PINECONE_INDEX_NAME', 'GEMINI_API_KEY', 'GROQ_API_KEY'];
for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`❌ Missing environment variable: ${key}`);
    process.exit(1);
  }
}

// ✅ Init clients
const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
const pineconeIndex = pinecone.index(process.env.PINECONE_INDEX_NAME);

const embeddings = new GoogleGenerativeAIEmbeddings({
  model: 'embedding-001',
  apiKey: process.env.GEMINI_API_KEY,
});

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ✅ Multer in-memory
const upload = multer({ storage: multer.memoryStorage() });

// ✅ Cache Pinecone stores
const storeCache = new Map();
async function getStore(companyId) {
  if (storeCache.has(companyId)) return storeCache.get(companyId);
  const store = await PineconeStore.fromExistingIndex(embeddings, {
    pineconeIndex,
    namespace: companyId,
    maxConcurrency: 5,
  });
  storeCache.set(companyId, store);
  return store;
}

// ✅ Health check
app.get('/health', (_req, res) => res.json({ ok: true }));

// ✅ Upload & index PDF
app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { companyId } = req.body;
    if (!companyId) return res.status(400).json({ error: 'companyId is required' });
    if (!req.file) return res.status(400).json({ error: 'PDF file is required' });

    if (!req.file.originalname.toLowerCase().endsWith('.pdf')) {
      return res.status(400).json({ error: 'Only PDF files are supported' });
    }

    // Extract text
    const pdfData = await pdfParse(req.file.buffer);
    const rawText = (pdfData.text || '').trim();
    if (!rawText) return res.status(400).json({ error: 'No text extracted from PDF' });

    // Split text into chunks
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });
    const chunks = await splitter.splitText(rawText);
    const docs = chunks.map((chunk, i) =>
      new Document({
        pageContent: chunk,
        metadata: { companyId, filename: req.file.originalname, chunk: i },
      })
    );

    // Store in Pinecone (company-specific namespace)
    const store = await getStore(companyId);
    await store.addDocuments(docs);

    res.json({ ok: true, companyId, chunks: docs.length, filename: req.file.originalname });
  } catch (err) {
    console.error('❌ Upload Error:', err);
    res.status(500).json({ error: 'Upload/index failed', details: err?.message });
  }
});

// ✅ Ask a question
app.post('/ask', async (req, res) => {
  try {
    const { companyId, question, k = 4 } = req.body;
    if (!companyId) return res.status(400).json({ error: 'companyId is required' });
    if (!question) return res.status(400).json({ error: 'question is required' });

    const store = await getStore(companyId);

    // Retrieve relevant chunks
    const matches = await store.similaritySearch(question, Number(k));
    const context = matches.map(m => m.pageContent).join('\n\n');

    // LLM prompt
    const SYSTEM_PROMPT =
      'You are a helpful assistant answering strictly from the provided company policy context. If unsure, say "I don’t know" and suggest where to find it in the policy.';
    const userMessage = `Question: ${question}\n\nContext:\n${context}\n\nAnswer:`;

    // Groq API call
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.2,
    });

    const answer = completion.choices?.[0]?.message?.content ?? 'No answer';
    res.json({ answer, sources: matches.map(m => m.metadata) });
  } catch (err) {
    console.error('❌ Ask Error:', err);
    res.status(500).json({ error: 'Ask failed', details: err?.message });
  }
});

// ✅ Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`✅ API running on http://localhost:${PORT}`));
