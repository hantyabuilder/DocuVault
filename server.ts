import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const app = express();
app.use(express.json({ limit: '5mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface IncomingDoc {
  id?: string;
  label: string;
  title: string;
  content: string;
}

function formatDocumentsForPrompt(documents: IncomingDoc[]): string {
  return documents
    .map(
      (doc, idx) =>
        `=== [${doc.label || `Dokumen ${idx + 1}`}] ${doc.title || `Dokumen Tanpa Judul`} ===\n${doc.content.trim()}`
    )
    .join('\n\n');
}

function sanitizeJsonString(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return trimmed;
}

function handleApiError(res: Response, err: unknown, fallbackLabel: string) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[DocuVault API Error - ${fallbackLabel}]`, message);

  if (message === 'MISSING_API_KEY') {
    res.status(500).json({
      error:
        'GEMINI_API_KEY belum terkonfigurasi di server. Silakan periksa panel Settings > Secrets.',
    });
    return;
  }

  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
    res.status(403).json({
      error:
        'Akses Gemini API ditolak atau kunci API tidak valid. Periksa GEMINI_API_KEY di panel Settings > Secrets.',
    });
    return;
  }

  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error:
        'Kuota permintaan Gemini API sedang penuh (429). Tunggu beberapa saat lalu coba kembali.',
    });
    return;
  }

  res.status(502).json({
    error: `Gagal memproses ${fallbackLabel}: ${message}`,
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('500') || msg.includes('timeout') || msg.includes('ECONNRESET');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
    }
  }
  throw lastErr;
}

function validateDocuments(docs: unknown): IncomingDoc[] {
  if (!Array.isArray(docs)) return [];
  return docs
    .filter(
      (d): d is IncomingDoc =>
        typeof d === 'object' &&
        d !== null &&
        typeof (d as IncomingDoc).content === 'string' &&
        (d as IncomingDoc).content.trim().length > 0
    )
    .map((d, i) => ({
      id: typeof d.id === 'string' ? d.id : `doc-${i + 1}`,
      label: typeof d.label === 'string' && d.label.trim() ? d.label.trim() : `Dokumen ${String.fromCharCode(65 + i)}`,
      title: typeof d.title === 'string' && d.title.trim() ? d.title.trim() : `Sumber ${i + 1}`,
      content: d.content.trim(),
    }));
}

// Agen 1: Document Fact & Entity Extractor
app.post('/api/agents/extract', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  try {
    const documents = validateDocuments(req.body?.documents);
    const focusQuestion = typeof req.body?.focusQuestion === 'string' ? req.body.focusQuestion.trim() : '';

    if (documents.length === 0) {
      res.status(400).json({ error: 'Masukkan minimal satu dokumen berisi teks untuk diproses.' });
      return;
    }

    const ai = getGeminiClient();
    const formattedDocs = formatDocumentsForPrompt(documents);

    const systemInstruction = `Anda adalah Agen 1: Document Fact & Entity Extractor (Pengekstrak Fakta & Entitas) dalam sistem DocuVault.
Tugas Anda:
1. Membaca seluruh teks dari setiap dokumen secara terpisah dan teliti.
2. Mengekstrak fakta kunci, angka penting, tanggal, keputusan, dan entitas utama (orang, jabatan, divisi, perusahaan, produk, metrik) dari masing-masing sumber.
3. JANGAN mengarang fakta atau menambahkan opini pribadi. Hanya catat informasi yang benar-benar tertulis di teks sumber.
4. Selalu pertahankan label asal dokumen (contoh: [Dokumen A], [Dokumen B]).
5. Gunakan Bahasa Indonesia formal, ringkas, dan akurat.
6. Field rawMarkdown harus berisi rangkuman terstruktur rapi dalam format Markdown per dokumen yang siap dibaca.`;

    const prompt = `${focusQuestion ? `Fokus/Tujuan Sintesis Pengguna:\n"${focusQuestion}"\n\n` : ''}Dokumen Sumber:\n${formattedDocs}\n\nEkstrak seluruh fakta, angka penting, tanggal, keputusan, dan entitas dari setiap dokumen di atas secara terpisah.`;

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              overviewNote: {
                type: 'string',
                description: 'Catatan singkat cakupan ekstraksi dari seluruh dokumen.',
              },
              documents: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    sourceLabel: { type: 'string', description: 'Label dokumen, misalnya Dokumen A.' },
                    documentTitle: { type: 'string', description: 'Judul lengkap dokumen.' },
                    summary: { type: 'string', description: 'Ringkasan 1-2 kalimat isi utama dokumen.' },
                    keyFacts: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'Daftar fakta kunci yang ditemukan di dokumen ini.',
                    },
                    figuresAndDates: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          item: { type: 'string', description: 'Nama metrik, anggaran, jadwal, atau tanggal.' },
                          value: { type: 'string', description: 'Nilai angka atau tanggal persis dari teks.' },
                        },
                        required: ['item', 'value'],
                      },
                    },
                    decisions: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'Keputusan, kebijakan, atau tindak lanjut yang tercatat.',
                    },
                    entities: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'Entitas utama (nama orang, jabatan, produk, organisasi).',
                    },
                  },
                  required: ['sourceLabel', 'documentTitle', 'summary', 'keyFacts', 'figuresAndDates', 'decisions', 'entities'],
                },
              },
              rawMarkdown: {
                type: 'string',
                description: 'Output lengkap dalam format Markdown dengan label sitasi [Dokumen X].',
              },
            },
            required: ['overviewNote', 'documents', 'rawMarkdown'],
          },
        },
      })
    );

    const parsed = JSON.parse(sanitizeJsonString(interaction.output_text || '{}'));
    res.json({
      agentId: 'extractor',
      result: parsed,
      durationMs: Date.now() - startedAt,
    });
  } catch (err) {
    handleApiError(res, err, 'Agen 1 (Pengekstrak Fakta)');
  }
});

// Agen 2: Cross-Reference & Contradiction Analyst
app.post('/api/agents/analyze', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  try {
    const documents = validateDocuments(req.body?.documents);
    const extracted = req.body?.extracted;
    const focusQuestion = typeof req.body?.focusQuestion === 'string' ? req.body.focusQuestion.trim() : '';

    if (!extracted) {
      res.status(400).json({ error: 'Hasil ekstraksi dari Agen 1 diperlukan sebelum menjalankan Agen 2.' });
      return;
    }

    const ai = getGeminiClient();
    const prompt = `${focusQuestion ? `Fokus/Tujuan Sintesis Pengguna:\n"${focusQuestion}"\n\n` : ''}Hasil Ekstraksi Agen 1 (JSON):\n${JSON.stringify(extracted, null, 2)}\n\nReferensi Jumlah Dokumen Asli: ${documents.length} dokumen (${documents.map((d) => `${d.label}: ${d.title}`).join('; ')}).\n\nLakukan analisis hubungan silang (cross-reference) antar-dokumen. Temukan benang merah, informasi yang saling melengkapi, serta deteksi dengan cermat setiap angka, tanggal, jumlah SDM, atau pernyataan yang bertentangan (kontradiksi).`;

    const systemInstruction = `Anda adalah Agen 2: Cross-Reference & Contradiction Analyst (Analis Hubungan & Kontradiksi) dalam sistem DocuVault.
Tugas Anda:
1. Membandingkan temuan antar-dokumen dari Agen 1 secara objektif.
2. Mengidentifikasi "commonThemes" (benang merah/kesepakatan antar-dokumen).
3. Mengidentifikasi "complementaryInsights" (informasi dari satu dokumen yang melengkapi konteks dokumen lain).
4. Mendeteksi "contradictions" (angka, anggaran, jadwal/tanggal, kuota rekrutmen, klaim status, atau prioritas yang bertentangan antar-dokumen). Beri tingkat keparahan ("tinggi", "sedang", atau "rendah") berdasarkan dampak bisnis/keputusan.
5. Jangan menciptakan kontradiksi palsu apabila dua dokumen memang tidak bertentangan.
6. Sertakan sitasi sumber secara jelas (contoh: "Dokumen A", "Dokumen B").
7. Gunakan Bahasa Indonesia yang analitis, tajam, dan mudah dipindai.`;

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              executiveNote: {
                type: 'string',
                description: 'Ringkasan singkat tingkat konsistensi data antar-dokumen.',
              },
              commonThemes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    topic: { type: 'string' },
                    description: { type: 'string' },
                    sources: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['topic', 'description', 'sources'],
                },
              },
              complementaryInsights: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    topic: { type: 'string' },
                    description: { type: 'string' },
                    sources: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['topic', 'description', 'sources'],
                },
              },
              contradictions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    topic: { type: 'string', description: 'Topik konflik, misal Anggaran Proyek.' },
                    severity: { type: 'string', enum: ['tinggi', 'sedang', 'rendah'] },
                    description: { type: 'string', description: 'Penjelasan mengapa kedua pernyataan bertentangan.' },
                    claimA: {
                      type: 'object',
                      properties: {
                        source: { type: 'string' },
                        statement: { type: 'string' },
                      },
                      required: ['source', 'statement'],
                    },
                    claimB: {
                      type: 'object',
                      properties: {
                        source: { type: 'string' },
                        statement: { type: 'string' },
                      },
                      required: ['source', 'statement'],
                    },
                    recommendation: { type: 'string', description: 'Langkah klarifikasi yang disarankan.' },
                  },
                  required: ['topic', 'severity', 'description', 'claimA', 'claimB', 'recommendation'],
                },
              },
              rawMarkdown: {
                type: 'string',
                description: 'Ringkasan analisis hubungan dan daftar kontradiksi dalam format Markdown.',
              },
            },
            required: ['executiveNote', 'commonThemes', 'complementaryInsights', 'contradictions', 'rawMarkdown'],
          },
        },
      })
    );

    const parsed = JSON.parse(sanitizeJsonString(interaction.output_text || '{}'));
    res.json({
      agentId: 'analyst',
      result: parsed,
      durationMs: Date.now() - startedAt,
    });
  } catch (err) {
    handleApiError(res, err, 'Agen 2 (Analis Kontradiksi)');
  }
});

// Agen 3: Structured Synthesis Writer
app.post('/api/agents/synthesize', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  try {
    const documents = validateDocuments(req.body?.documents);
    const extracted = req.body?.extracted;
    const analysis = req.body?.analysis;
    const focusQuestion = typeof req.body?.focusQuestion === 'string' ? req.body.focusQuestion.trim() : '';

    if (!extracted || !analysis) {
      res.status(400).json({ error: 'Hasil dari Agen 1 dan Agen 2 diperlukan sebelum menjalankan Agen 3.' });
      return;
    }

    const ai = getGeminiClient();
    const systemInstruction = `Anda adalah Agen 3: Structured Synthesis Writer (Penulis Sintesis Pengetahuan) dalam sistem DocuVault.
Tugas Anda menyusun Dokumen Master Sintesis dalam format Markdown yang sangat rapi, objektif, mudah dibaca pimpinan, dan siap didistribusikan.

Struktur WAJIB dokumen Markdown:
# [Judul Dokumen Sintesis yang Deskriptif]

## 1. Ringkasan Eksekutif
Ringkasan padat (1-2 paragraf + poin kunci utama) yang langsung menjawab fokus pengguna.

## 2. Temuan Utama per Topik
Kelompokkan temuan lintas dokumen berdasarkan tema (misalnya Anggaran & Keuangan, Jadwal & Kesiapan Teknis, SDM & Organisasi, Pasar/Klien, dll.). Cantumkan tabel perbandingan singkat bila relevan untuk angka/tanggal yang berbeda.

## 3. Catatan Kontradiksi & Risiko Data
Soroti secara eksplisit setiap perbedaan angka/pernyataan antar-dokumen yang ditemukan Agen 2, tanpa menyembunyikan salah satu versi.

## 4. Kesimpulan & Rekomendasi Tindak Lanjut
Daftar aksi konkret dan berurutan dengan pihak terkait (bila disebutkan di sumber) untuk menyelesaikan ketidakcocokan data dan mengambil keputusan.

Aturan Ketat:
- Sertakan sitasi sumber dokumen pada SETIAP klaim, angka, tanggal, atau keputusan penting menggunakan format tanda kurung siku seperti \`[Dokumen A]\` atau \`[Dokumen B, Dokumen C]\`.
- DILARANG mengarang data, nama, tanggal, atau angka di luar hasil ekstraksi dan analisis.
- Gunakan Bahasa Indonesia profesional dan nyaman dibaca.
- Keluarkan langsung konten Markdown tanpa pembungkus code fence \`\`\`markdown.`;

    const prompt = `${focusQuestion ? `Pertanyaan Fokus / Tujuan Sintesis:\n"${focusQuestion}"\n\n` : ''}Daftar Dokumen Sumber:\n${documents.map((d) => `- ${d.label}: ${d.title}`).join('\n')}\n\nHasil Ekstraksi Agen 1:\n${JSON.stringify(extracted, null, 2)}\n\nHasil Analisis Hubungan & Kontradiksi Agen 2:\n${JSON.stringify(analysis, null, 2)}\n\nSusun Dokumen Master Sintesis lengkap dalam format Markdown.`;

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
      })
    );

    const markdown = (interaction.output_text || '').trim().replace(/^```(?:markdown|md)?\s*/i, '').replace(/\s*```$/i, '');

    res.json({
      agentId: 'writer',
      result: { markdown },
      durationMs: Date.now() - startedAt,
    });
  } catch (err) {
    handleApiError(res, err, 'Agen 3 (Penulis Sintesis)');
  }
});

// Agen 4: Accuracy & Citation Auditor
app.post('/api/agents/audit', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  try {
    const documents = validateDocuments(req.body?.documents);
    const draftMarkdown = typeof req.body?.draftMarkdown === 'string' ? req.body.draftMarkdown.trim() : '';
    const analysis = req.body?.analysis;

    if (documents.length === 0 || !draftMarkdown) {
      res.status(400).json({ error: 'Teks sumber asli dan draf Agen 3 diperlukan untuk proses audit.' });
      return;
    }

    const ai = getGeminiClient();
    const formattedDocs = formatDocumentsForPrompt(documents);

    const systemInstruction = `Anda adalah Agen 4: Accuracy & Citation Auditor (Auditor Akurasi & Sitasi) dalam sistem DocuVault.
Tugas Anda:
1. Memeriksa ulang secara ketat draf sintesis dari Agen 3 terhadap TEKS MENTAH ASLI seluruh dokumen sumber.
2. Pastikan TIDAK ADA halusinasi (fakta, angka, tanggal, nama, atau kesimpulan sepihak yang tidak didukung sumber).
3. Pastikan setiap sitasi sumber \`[Dokumen X]\` benar-benar merujuk pada dokumen yang memuat klaim tersebut.
4. Jika ada angka meleset, klaim berlebihan, atau sitasi salah tempat, PERBAIKI langsung di dalam \`finalMarkdown\` dan catat koreksi tersebut di daftar \`findings\`.
5. Jangan menghapus bagian penting dari struktur dokumen master (Ringkasan Eksekutif, Temuan Utama, Kontradiksi, Kesimpulan/Tindak Lanjut).
6. Pastikan hitungan \`totalClaimsChecked\`, \`verifiedCount\`, dan \`correctedCount\` konsisten dan realistis sesuai klaim yang diperiksa.
7. Gunakan Bahasa Indonesia yang objektif, tegas, dan akurat.`;

    const prompt = `=== TEKS MENTAH DOKUMEN SUMBER ===\n${formattedDocs}\n\n=== DAFTAR KONTRADIKSI DARI AGEN 2 (REFERENSI) ===\n${JSON.stringify(analysis?.contradictions ?? [], null, 2)}\n\n=== DRAF SINTESIS DARI AGEN 3 YANG HARUS DIAUDIT ===\n${draftMarkdown}\n\nLakukan audit faktual dan audit sitasi menyeluruh, lalu keluarkan versi final dokumen yang terverifikasi beserta catatan auditnya.`;

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              finalMarkdown: {
                type: 'string',
                description: 'Versi final Dokumen Master Sintesis dalam format Markdown yang sudah terverifikasi dan diperbaiki.',
              },
              auditStatus: {
                type: 'string',
                description: 'Status singkat audit, misal "Terverifikasi Penuh" atau "Terverifikasi dengan Koreksi".',
              },
              verificationSummary: {
                type: 'string',
                description: 'Catatan audit singkat 2-3 kalimat mengenai akurasi faktual dan ketepatan sitasi.',
              },
              totalClaimsChecked: {
                type: 'integer',
                description: 'Jumlah klaim/angka utama yang diaudit.',
              },
              verifiedCount: {
                type: 'integer',
                description: 'Jumlah klaim yang akurat dan cocok dengan teks mentah.',
              },
              correctedCount: {
                type: 'integer',
                description: 'Jumlah klaim/sitasi yang dikoreksi atau diperhalus.',
              },
              findings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: { type: 'string', enum: ['terverifikasi', 'dikoreksi', 'catatan'] },
                    claim: { type: 'string', description: 'Ringkasan klaim/angka/sitasi yang diperiksa.' },
                    note: { type: 'string', description: 'Hasil pemeriksaan atau koreksi yang dilakukan.' },
                    sourceReference: { type: 'string', description: 'Label sumber rujukan, misal Dokumen A.' },
                  },
                  required: ['type', 'claim', 'note', 'sourceReference'],
                },
              },
            },
            required: [
              'finalMarkdown',
              'auditStatus',
              'verificationSummary',
              'totalClaimsChecked',
              'verifiedCount',
              'correctedCount',
              'findings',
            ],
          },
        },
      })
    );

    const parsed = JSON.parse(sanitizeJsonString(interaction.output_text || '{}'));
    if (typeof parsed.finalMarkdown === 'string') {
      parsed.finalMarkdown = parsed.finalMarkdown
        .trim()
        .replace(/^```(?:markdown|md)?\s*/i, '')
        .replace(/\s*```$/i, '');
    }

    res.json({
      agentId: 'auditor',
      result: parsed,
      durationMs: Date.now() - startedAt,
    });
  } catch (err) {
    handleApiError(res, err, 'Agen 4 (Auditor Akurasi)');
  }
});

// Interactive Multi-Agent Chatbox
app.post('/api/agents/chat', async (req: Request, res: Response) => {
  try {
    const targetAgent = typeof req.body?.targetAgent === 'string' ? req.body.targetAgent : 'all';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const documents = validateDocuments(req.body?.documents);
    const focusQuestion = typeof req.body?.focusQuestion === 'string' ? req.body.focusQuestion.trim() : '';
    const pipelineResults = req.body?.pipelineResults ?? {};

    if (!message) {
      res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
      return;
    }

    if (documents.length === 0) {
      res.status(400).json({ error: 'Masukkan dokumen terlebih dahulu sebelum bertanya kepada agen.' });
      return;
    }

    const ai = getGeminiClient();

    const agentPersonaMap: Record<string, string> = {
      all: 'Anda adalah Koordinator Multi-Agent DocuVault yang memadukan sudut pandang dari Agen 1 (Ekstraktor Fakta), Agen 2 (Analis Kontradiksi), Agen 3 (Penulis Sintesis), dan Agen 4 (Auditor Akurasi). Jawab secara menyeluruh, terstruktur, dan selalu cantumkan sitasi sumber [Dokumen X].',
      extractor:
        'Anda adalah Agen 1: Document Fact & Entity Extractor (Pengekstrak Fakta & Entitas). Fokus menjawab dengan merujuk fakta eksplisit, angka, tanggal, keputusan, dan entitas dari teks asli. Beri label sumber [Dokumen X] di setiap poin.',
      analyst:
        'Anda adalah Agen 2: Cross-Reference & Contradiction Analyst (Analis Hubungan & Kontradiksi). Fokus membandingkan antar-dokumen, mengidentifikasi ketidaksesuaian angka/jadwal/pernyataan, risiko yang timbul, dan saran klarifikasi.',
      writer:
        'Anda adalah Agen 3: Structured Synthesis Writer (Penulis Sintesis Pengetahuan). Anda ahli menulis ulang, memperluas, atau merapikan bagian dokumen master dalam format Markdown profesional lengkap dengan sitasi [Dokumen X].',
      auditor:
        'Anda adalah Agen 4: Accuracy & Citation Auditor (Auditor Akurasi & Sitasi). Fokus memverifikasi klaim pengguna terhadap teks mentah sumber, meluruskan halusinasi atau salah kutip, dan menilai apakah suatu pernyataan benar-benar didukung dokumen.',
    };

    const persona = agentPersonaMap[targetAgent] || agentPersonaMap.all;
    const formattedDocs = formatDocumentsForPrompt(documents);

    const synthesisContextParts: string[] = [];
    if (pipelineResults?.auditor?.finalMarkdown) {
      synthesisContextParts.push(`Dokumen Master Final (Agen 4):\n${pipelineResults.auditor.finalMarkdown}`);
    } else if (pipelineResults?.writer?.markdown) {
      synthesisContextParts.push(`Draf Sintesis (Agen 3):\n${pipelineResults.writer.markdown}`);
    }
    if (pipelineResults?.analyst?.contradictions?.length) {
      synthesisContextParts.push(
        `Daftar Kontradiksi (Agen 2):\n${JSON.stringify(pipelineResults.analyst.contradictions, null, 2)}`
      );
    }

    const systemInstruction = `${persona}

Aturan Wajib:
- Semua jawaban harus berlandaskan dokumen sumber yang diberikan pengguna. Jangan mengarang fakta di luar dokumen.
- Cantumkan sitasi sumber dalam format [Dokumen X] untuk klaim faktual atau angka.
- Jika informasi yang ditanyakan tidak tercantum di dokumen mana pun, katakan secara jujur bahwa informasi tersebut tidak ditemukan di sumber.
- Gunakan Bahasa Indonesia yang jernih, ringkas, dan nyaman dibaca.
- Jika pengguna meminta revisi atau penulisan ulang dokumen lengkap (terutama saat berbicara dengan Agen 3), sajikan hasil revisi Markdown yang bersih di dalam respons Anda.`;

    const contextBlock = [
      focusQuestion ? `Fokus Sintesis: ${focusQuestion}` : '',
      `=== DOKUMEN SUMBER ===\n${formattedDocs}`,
      synthesisContextParts.length > 0 ? `=== HASIL PIPELINE SAAT INI ===\n${synthesisContextParts.join('\n\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const transcript = history
      .map((m: { role?: string; content?: string; agent?: string }) =>
        m.role === 'user'
          ? `Pengguna: ${m.content || ''}`
          : `Asisten (${m.agent || 'all'}): ${m.content || ''}`
      )
      .join('\n');

    const inputPrompt = `${contextBlock}\n\n${transcript ? `=== RIWAYAT PERCAKAPAN SEBELUMNYA ===\n${transcript}\n\n` : ''}Pertanyaan / Permintaan Pengguna Terbaru:\n${message}`;

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: inputPrompt,
        system_instruction: systemInstruction,
        store: false,
      })
    );

    const reply = (interaction.output_text || '').trim();
    const isRevisionRequest =
      (targetAgent === 'writer' || targetAgent === 'all') &&
      /revisi|tulis ulang|perbaiki|ubah bagian|tambahkan bagian|ringkasan eksekutif/i.test(message) &&
      reply.length > 180;

    res.json({
      agentId: targetAgent,
      reply,
      suggestedRevision: isRevisionRequest ? reply : null,
    });
  } catch (err) {
    handleApiError(res, err, 'Chatbox Multi-Agent');
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DocuVault server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DocuVault server:', err);
  process.exit(1);
});
