import type { QuestionTypeCode } from '@mathverse/shared-types';
import type { QuestionFormPayload } from '@/components/shared/question-form';

const TYPE_ALIASES: Record<QuestionTypeCode, string[]> = {
  single_choice: ['trắc nghiệm 1 đáp án', 'trắc nghiệm một đáp án', 'trắc nghiệm', 'single_choice', 'single'],
  multiple_choice: ['trắc nghiệm nhiều đáp án', 'nhiều đáp án', 'multiple_choice', 'multiple'],
  true_false: ['đúng/sai', 'đúng sai', 'đúng-sai', 'true_false'],
  short_answer: ['điền đáp số ngắn', 'điền đáp số', 'đáp số ngắn', 'short_answer'],
  grid_in: ['điền theo ô', 'điền đáp số theo ô', 'grid_in'],
  essay: ['tự luận', 'essay'],
};

// Checked longest-alias-first per code below, but 'vận dụng cao' must also be
// tried before the plain 'vận dụng' it's a superstring of.
const DIFFICULTY_ALIASES: { code: string; aliases: string[] }[] = [
  { code: 'van_dung_cao', aliases: ['vận dụng cao'] },
  { code: 'nhan_biet', aliases: ['nhận biết'] },
  { code: 'thong_hieu', aliases: ['thông hiểu'] },
  { code: 'van_dung', aliases: ['vận dụng'] },
];

function normalize(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

function resolveType(alias: string): QuestionTypeCode | null {
  const n = normalize(alias);
  for (const code of Object.keys(TYPE_ALIASES) as QuestionTypeCode[]) {
    if (TYPE_ALIASES[code].some((a) => normalize(a) === n)) return code;
  }
  return null;
}

function resolveDifficulty(alias: string): string | null {
  const n = normalize(alias);
  for (const { code, aliases } of DIFFICULTY_ALIASES) {
    if (aliases.some((a) => normalize(a) === n)) return code;
  }
  return null;
}

export interface ParsedQuestion {
  typeCode: QuestionTypeCode;
  difficultyCode: string;
  payload: Omit<QuestionFormPayload, 'questionTypeId' | 'difficultyLevelId'>;
}

export interface BulkParseError {
  block: number;
  message: string;
}

export interface BulkParseResult {
  questions: ParsedQuestion[];
  errors: BulkParseError[];
}

const OPTION_LINE = /^([A-Da-d])[.)]\s*(.*)$/;
const TRUE_FALSE_MARK = /^(.*?)[\s-–]*[-–]\s*(đúng|sai)\s*$/i;

function parseBlock(raw: string, index: number): { question?: ParsedQuestion; error?: string } {
  const lines = raw.split('\n').map((l) => l.trimEnd());
  let typeAlias = '';
  let difficultyAlias = '';
  let contentLines: string[] = [];
  let solutionLines: string[] = [];
  let answerLine = '';
  const optionLines: string[] = [];

  type Section = 'none' | 'content' | 'solution';
  let section: Section = 'none';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const loaiMatch = /^loại\s*:\s*(.*)$/i.exec(line);
    const mucDoMatch = /^mức\s*độ\s*:\s*(.*)$/i.exec(line);
    const noiDungMatch = /^nội\s*dung\s*:\s*(.*)$/i.exec(line);
    const dapAnMatch = /^đáp\s*án\s*:\s*(.*)$/i.exec(line);
    const loiGiaiMatch = /^lời\s*giải\s*:\s*(.*)$/i.exec(line);
    const optionMatch = OPTION_LINE.exec(line);

    if (loaiMatch) {
      typeAlias = loaiMatch[1];
      section = 'none';
    } else if (mucDoMatch) {
      difficultyAlias = mucDoMatch[1];
      section = 'none';
    } else if (noiDungMatch) {
      contentLines = [noiDungMatch[1]];
      section = 'content';
    } else if (optionMatch) {
      optionLines.push(line);
      section = 'none';
    } else if (dapAnMatch) {
      answerLine = dapAnMatch[1];
      section = 'none';
    } else if (loiGiaiMatch) {
      solutionLines = [loiGiaiMatch[1]];
      section = 'solution';
    } else if (section === 'content') {
      contentLines.push(line);
    } else if (section === 'solution') {
      solutionLines.push(line);
    }
  }

  const typeCode = resolveType(typeAlias);
  if (!typeCode) {
    return { error: `Không nhận diện được "Loại" ("${typeAlias || '(trống)'}")` };
  }
  const difficultyCode = resolveDifficulty(difficultyAlias);
  if (!difficultyCode) {
    return { error: `Không nhận diện được "Mức độ" ("${difficultyAlias || '(trống)'}")` };
  }
  const content = contentLines.join('\n').trim();
  if (!content) return { error: 'Thiếu "Nội dung"' };
  const solution = solutionLines.join('\n').trim();
  if (!solution) return { error: 'Thiếu "Lời giải"' };

  if (typeCode === 'single_choice' || typeCode === 'multiple_choice') {
    const options = optionLines.map((l) => {
      const m = OPTION_LINE.exec(l)!;
      return { id: m[1].toUpperCase(), text: m[2].trim() };
    });
    if (options.length < 2) return { error: 'Cần ít nhất 2 đáp án (dòng A. B. ...)' };
    const answerIds = answerLine
      .split(/[,、]/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    if (answerIds.length === 0) return { error: 'Thiếu "Đáp án" (VD: Đáp án: A)' };
    const validIds = new Set(options.map((o) => o.id));
    if (!answerIds.every((id) => validIds.has(id))) {
      return { error: `"Đáp án" tham chiếu tới lựa chọn không tồn tại (${answerLine})` };
    }
    if (typeCode === 'single_choice' && answerIds.length !== 1) {
      return { error: 'Trắc nghiệm 1 đáp án chỉ được có đúng 1 "Đáp án"' };
    }
    return {
      question: {
        typeCode,
        difficultyCode,
        payload: {
          content,
          solution,
          options: { options },
          correctAnswer:
            typeCode === 'single_choice'
              ? { correctOption: answerIds[0] }
              : { correctOptions: answerIds },
        },
      },
    };
  }

  if (typeCode === 'true_false') {
    if (optionLines.length === 0) {
      return { error: 'Cần ít nhất 1 mệnh đề (dòng a) ... - Đúng/Sai)' };
    }
    const options: { id: string; text: string }[] = [];
    const correctAnswer: Record<string, boolean> = {};
    for (const l of optionLines) {
      const m = OPTION_LINE.exec(l)!;
      const id = m[1].toLowerCase();
      const tf = TRUE_FALSE_MARK.exec(m[2].trim());
      if (!tf) {
        return { error: `Mệnh đề "${l}" thiếu hậu tố "- Đúng" hoặc "- Sai"` };
      }
      options.push({ id, text: tf[1].trim() });
      correctAnswer[id] = tf[2].toLowerCase() === 'đúng';
    }
    return {
      question: {
        typeCode,
        difficultyCode,
        payload: { content, solution, options: { options }, correctAnswer },
      },
    };
  }

  if (typeCode === 'short_answer' || typeCode === 'grid_in') {
    const answer = answerLine.trim();
    if (!answer) return { error: 'Thiếu "Đáp án"' };
    return {
      question: {
        typeCode,
        difficultyCode,
        payload: {
          content,
          solution,
          correctAnswer: { answer },
          options: typeCode === 'grid_in' ? { cellCount: answer.length } : undefined,
        },
      },
    };
  }

  // essay
  return { question: { typeCode, difficultyCode, payload: { content, solution } } };
}

/** Parses a paste/upload of multiple "---"-delimited question blocks into
 * QuestionFormPayload-shaped objects. Each block is independent — a mistake
 * in one doesn't stop the others from parsing, they're just reported. */
export function parseBulkQuestions(text: string): BulkParseResult {
  const blocks = text
    .split(/\r?\n\s*-{3,}\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const questions: ParsedQuestion[] = [];
  const errors: BulkParseError[] = [];
  blocks.forEach((block, i) => {
    const { question, error } = parseBlock(block, i + 1);
    if (question) questions.push(question);
    else errors.push({ block: i + 1, message: error ?? 'Không phân tích được' });
  });
  return { questions, errors };
}
