/**
 * Tên hiển thị của từng dạng câu.
 *
 * KHÔNG import gì ở đây: component client nạp thẳng file này bằng đường dẫn
 * `@thuong-ielts/db/src/dangCau`. Đi qua `index.ts` là kéo cả `pg` vào bundle.
 */
export const TEN_DANG_CAU = {
  "multiple-choice": "Multiple Choice",
  "multiple-choice-many": "Multiple Choice (Many Answers)",
  "true-false-not-given": "True - False - Not Given",
  "yes-no-not-given": "Yes - No - Not Given",
  "matching-headings": "Matching Headings",
  "matching-endings": "Matching Endings",
  "matching-information": "Matching Information",
  "matching-features": "Matching Features",
  "summary-completion": "Summary Completion",
  "map-diagram-label": "Map / Diagram Label",
  "gap-fill": "Gap Filling",
} as const;
