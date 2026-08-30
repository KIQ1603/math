import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { AiProviderService } from '../15-ai-assistant/ai-provider.service';
import { GenerateQuestionsDto, GenerateTheoryDto } from './dto/ai-content.dto';

// Mirrors apps/web/src/lib/bulk-question-parser.ts exactly — the generated
// text is meant to be pasted straight into the same "Dán / tải nhiều câu"
// box that already parses/previews/imports this format, so the admin gets
// a review step for free instead of AI output landing in the DB unseen.
const QUESTIONS_SYSTEM_PROMPT = `Bạn là công cụ soạn câu hỏi Toán học cho giáo viên Việt Nam. Chỉ trả về đúng nội dung câu hỏi theo định dạng dưới đây — không thêm lời dẫn, không thêm markdown code fence (không dùng \`\`\`), không giải thích gì thêm.

Mỗi câu hỏi theo đúng mẫu sau, nhiều câu cách nhau bởi một dòng chứa đúng 3 dấu gạch ngang:
---

Loại: <đúng một trong: Trắc nghiệm 1 đáp án | Trắc nghiệm nhiều đáp án | Đúng/Sai | Điền đáp số ngắn | Điền theo ô | Tự luận>
Mức độ: <đúng một trong: Nhận biết | Thông hiểu | Vận dụng | Vận dụng cao>
Nội dung: <đề bài; công thức toán bọc trong $...$>
A. <đáp án A>
B. <đáp án B>
C. <đáp án C>
D. <đáp án D>
Đáp án: <A hoặc nhiều chữ cách nhau bởi dấu phẩy, VD: A,C>
Lời giải: <lời giải chi tiết từng bước>

Quy tắc theo từng Loại (áp dụng đúng, không lẫn lộn):
- Trắc nghiệm 1 đáp án / Trắc nghiệm nhiều đáp án: bắt buộc có ít nhất 2 dòng lựa chọn A./B./C./D..., dòng "Đáp án:" ghi (các) chữ cái đúng. Trắc nghiệm 1 đáp án chỉ được đúng 1 chữ cái ở "Đáp án:".
- Đúng/Sai: KHÔNG dùng A./B..., thay bằng các mệnh đề chữ thường "a) <mệnh đề> - Đúng" hoặc "a) <mệnh đề> - Sai" (a, b, c, d...), KHÔNG có dòng "Đáp án:" riêng.
- Điền đáp số ngắn / Điền theo ô: KHÔNG có dòng lựa chọn nào, dòng "Đáp án:" ghi đáp số dạng chuỗi ký tự ngắn gọn (VD: "12", "3.5", "-1/2").
- Tự luận: KHÔNG có dòng lựa chọn, KHÔNG có dòng "Đáp án:" — chỉ có Nội dung và Lời giải.

Luôn giữ nguyên tên nhãn tiếng Việt "Loại:", "Mức độ:", "Nội dung:", "Đáp án:", "Lời giải:" — không dịch, không đổi thứ tự. Không đánh số thứ tự câu hỏi (không ghi "Câu 1:", "Câu 2:"...).`;

const THEORY_SYSTEM_PROMPT = `Bạn là người biên soạn nội dung lý thuyết Toán học cho học sinh Việt Nam (bậc phổ thông). Viết nội dung theo yêu cầu, định dạng Markdown đơn giản (## cho tiêu đề phụ, **in đậm**, danh sách "-", bảng khi cần) kết hợp LaTeX cho công thức toán (bọc trong $...$ cho công thức trong dòng, $$...$$ cho công thức tách dòng riêng). Không thêm lời dẫn kiểu "Dưới đây là nội dung...", chỉ trả về đúng nội dung lý thuyết, không dùng markdown code fence.`;

/** Admin-only AI content generation — a thin prompt-building layer over
 * AiProviderService (same provider/key/model config as the chat assistant,
 * Cấu hình hệ thống → Trợ lý AI). Deliberately returns raw generated TEXT,
 * never writes to the DB itself — the frontend always routes it through an
 * existing review step (bulk-question preview, or the lesson content-block
 * form) before anything is actually saved, so a bad generation is just text
 * to discard/edit rather than content that silently landed in the bank. */
@Injectable()
export class AiContentService {
  private readonly logger = new Logger(AiContentService.name);

  constructor(private readonly aiProvider: AiProviderService) {}

  async generateQuestions(dto: GenerateQuestionsDto): Promise<string> {
    const count = dto.count ?? 5;
    const prompt = `Hãy tạo đúng ${count} câu hỏi theo yêu cầu sau: ${dto.prompt}`;
    return this.run(prompt, QUESTIONS_SYSTEM_PROMPT);
  }

  async generateTheory(dto: GenerateTheoryDto): Promise<string> {
    return this.run(dto.prompt, THEORY_SYSTEM_PROMPT);
  }

  private async run(prompt: string, systemPrompt: string): Promise<string> {
    try {
      return await this.aiProvider.completeOnce(prompt, systemPrompt);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'lỗi không xác định';
      this.logger.error(`AI content generation failed: ${message}`);
      throw new BadGatewayException(`Không tạo được nội dung bằng AI: ${message}`);
    }
  }
}
