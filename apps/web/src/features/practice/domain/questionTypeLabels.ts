import { TEN_DANG_CAU } from "@thuong-ielts/db/src/dangCau";

import type { QuestionType } from "./types";

// Khai kiểu Record để thêm dạng câu mới mà quên đặt tên thì tsc báo.
const LABELS: Record<QuestionType, string> = TEN_DANG_CAU;

export function questionTypeLabel(type: QuestionType): string {
  return LABELS[type];
}
