"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  ListChecks,
  Timer,
} from "lucide-react";

import {
  formatClock,
  useReadingSession,
} from "../application/useReadingSession";
import { LEVEL_LABELS } from "../domain/catalog";
import { questionRangeOf } from "../domain/paper";
import { groupReadingQuestions, normalizeReadingQuestion } from "../domain/readingQuestionType";
import { countAnswered } from "../domain/scoring";
import { isChoiceQuestion, type ReadingPaper } from "../domain/types";
import { useAnnotations } from "../application/useAnnotations";
import { useExitGuard } from "../application/useExitGuard";
import { highlightsFor } from "../domain/annotations";
import BusyOverlay from "../../../components/BusyOverlay";
import ExitWarningDialog from "./ExitWarningDialog";
import HighlightableText from "./HighlightableText";
import ReadingQuestionGroup from "./ReadingQuestionGroup";
import SelectionPopup from "./SelectionPopup";
import ReadingResultPanel from "./ReadingResultPanel";

/**
 * The exam screen. It owns layout and nothing else: every piece of behaviour —
 * answers, clock, submission, grading result — comes from `useReadingSession`.
 * Swapping this for a different layout (mobile, print, embedded) requires no
 * change to the rules.
 *
 * Một passage lẻ và cả test ba passage dùng chung màn này: chỉ khác số phần
 * trong `paper.sections`. Đồng hồ, phiếu trả lời và lần chấm là một, đúng như
 * phòng thi thật — chuyển passage không phải là bắt đầu bài mới.
 */
export default function ReadingPlayer({
  paper,
  resume = false,
  timed = true,
  vocabularySupport = false,
}: {
  paper: ReadingPaper;
  resume?: boolean;
  timed?: boolean;
  vocabularySupport?: boolean;
}) {
  const session = useReadingSession(paper, resume, timed);
  // Mobile only: the two panes do not fit side by side under `md`.
  const [mobilePane, setMobilePane] = useState<"passage" | "questions">("passage");
  const [headingDropTarget, setHeadingDropTarget] = useState<string | null>(null);
  const [selectedHeading, setSelectedHeading] = useState<string | null>(null);
  const [columnWidth, setColumnWidth] = useState(50);
  /** Which question the student is typing in, so it can be highlighted. */
  const [activeNumber, setActiveNumber] = useState<number | null>(null);

  const section = paper.sections[session.sectionIndex] ?? paper.sections[0];
  const multi = paper.sections.length > 1;

  // Tô màu và ghi chú lưu theo từng passage, nên khoá là slug của passage đang
  // mở — chuyển tab là đổi luôn tập chú thích.
  const marks = useAnnotations(section.slug);

  /** The question a selection belongs to, so the popup can offer a bookmark. */
  const selectedQuestion = marks.pending
    ? section.questions.find((q) => q.id === marks.pending!.blockId)
    : undefined;

  const reviewByQuestion = useMemo(() => {
    if (!session.result) return null;
    return new Map(session.result.items.map((item) => [item.questionId, item]));
  }, [session.result]);

  // Cambridge papers keep their original numbering when a full test is split by
  // passage (14-26, 27-40), so the heading follows the data, not a 1-based count.
  const questionRange = questionRangeOf(section.questions);
  const normalizedQuestions = useMemo(() => section.questions.map(normalizeReadingQuestion), [section.questions]);
  const questionGroups = useMemo(() => groupReadingQuestions(normalizedQuestions), [normalizedQuestions]);
  const headingQuestions = useMemo(() => normalizedQuestions.filter((question) => question.type === "matching-headings"), [normalizedQuestions]);

  const isReview = session.status === "finished";
  const lowTime = timed && session.remainingSeconds <= 120 && !isReview;
  const progress = session.totalQuestions
    ? Math.round((session.answeredCount / session.totalQuestions) * 100)
    : 0;

  // Chỉ chặn khi bài đang tính giờ. Nộp xong rồi thì trang này là màn xem đáp
  // án — rời đi lúc đó không mất gì, hỏi lại chỉ tổ phiền.
  const exit = useExitGuard(!isReview);

  /**
   * Hỏi lại khi còn câu bỏ trống — giống hệt bên Listening.
   *
   * Chạy thử với persona "làm vội": bấm nộp lúc mới điền 3/13 câu thì bài chấm
   * ngay, không hỏi gì. Nộp là hết bài, nên một cú bấm nhầm là mất luôn lượt
   * làm. Ai điền đủ thì không bị hỏi.
   */
  const confirmSubmit = () => {
    const missing = session.totalQuestions - session.answeredCount;
    if (missing > 0) {
      const ok = window.confirm(
        `Bạn còn ${missing} câu chưa trả lời. Nộp bây giờ là kết thúc bài và không làm tiếp được. Vẫn nộp?`,
      );
      if (!ok) return;
    }
    session.submit();
  };

  return (
    <div className="max-w-7xl mx-auto gutter">
      {/*
        Lối tắt cho người dùng bàn phím. Đo được: vào bài rồi phải Tab thêm 5
        lần mới tới ô đáp án đầu tiên, mà mỗi lần chuyển passage lại phải đi
        lại từ đầu.

        Cố ý KHÔNG tự đặt con trỏ vào ô đầu tiên: trên điện thoại làm vậy là
        bàn phím ảo bật lên che mất nửa màn hình ngay khi vừa vào bài. Nút này
        chỉ hiện khi có người Tab tới nó, nên chuột và cảm ứng không thấy gì.
      */}
      <button
        type="button"
        onClick={() => {
          const first = section.questions[0];
          if (!first) return;
          const target = document.getElementById(`question-${first.number}`);
          const field =
            target instanceof HTMLInputElement
              ? target
              : target?.querySelector("input");
          target?.scrollIntoView({ behavior: "smooth", block: "center" });
          field?.focus({ preventScroll: true });
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-24 focus:left-1/2 focus:-translate-x-1/2 focus:z-50 focus:rounded-full focus:bg-brand focus:px-5 focus:py-3 focus:text-xs focus:font-semibold focus:text-white"
      >
        Tới câu hỏi đầu tiên
      </button>

      {/* Sticky exam bar */}
      <div className="sticky top-16 md:top-20 z-30 -mx-4 md:-mx-8 lg:-mx-12 px-4 md:px-8 lg:px-12 py-3 bg-cream/90 backdrop-blur-md border-b border-black/5">
        <div className="flex items-center gap-3 md:gap-5">
          <Link
            href="/phong-luyen-tap/reading"
            className="shrink-0 h-9 w-9 rounded-full border border-black/10 bg-white flex items-center justify-center text-ink/60 hover:text-brand hover:border-brand/40 transition-colors"
            aria-label="Quay lại danh sách đề"
          >
            <ArrowLeft size={16} />
          </Link>

          <div className="min-w-0 hidden sm:block">
            <span className="text-2xs text-brand font-medium block">
              {paper.collection} · {LEVEL_LABELS[paper.level]}
              {multi && ` · ${paper.sections.length} passage`}
            </span>
            <h1 className="text-sm md:text-base font-bold text-ink truncate">
              {paper.title}
            </h1>
          </div>

          <div className="ml-auto flex items-center gap-3 md:gap-4">
            <div className="hidden md:flex flex-col items-end">
              <span className="text-2xs text-ink/65 font-medium">
                Đã làm {session.answeredCount}/{session.totalQuestions}
              </span>
              <div className="h-1 w-28 bg-black/[0.08] rounded-full overflow-hidden mt-1.5">
                <div
                  className="h-full bg-brand rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <span
              className={`flex items-center gap-1.5 font-mono text-sm font-bold px-3 py-1.5 rounded-full tabular-nums ${isReview ? "bg-black/[0.05] text-ink/75" : lowTime ? "bg-red-50 text-red-600 border border-red-200" : "bg-white border border-black/10 text-brand"}`}
            >
              <Timer size={14} />
              {timed ? formatClock(session.remainingSeconds) : "Không giới hạn"}
            </span>

            {!isReview && (
              <button
                type="button"
                onClick={confirmSubmit}
                disabled={session.status === "submitting"}
                className="px-4 md:px-6 py-2.5 bg-brand hover:bg-brand-deep disabled:opacity-60 disabled:cursor-wait text-white font-bold text-2xs rounded-full transition-colors cursor-pointer tracking-wider uppercase whitespace-nowrap"
              >
                {session.status === "submitting" ? "Đang chấm..." : "Nộp bài"}
              </button>
            )}
          </div>
        </div>

        {/*
          Chuyển passage khi thi cả test. Không phải điều hướng: đồng hồ vẫn
          chạy, câu đã điền vẫn giữ — nên đây là nút, không phải link.
        */}
        {multi && (
          <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar -mx-1 px-1">
            {paper.sections.map((item, index) => {
              const done = countAnswered(item.questions, session.answers);
              const active = index === session.sectionIndex;

              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => session.setSectionIndex(index)}
                  aria-current={active ? "true" : undefined}
                  className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full border text-2xs font-medium transition-colors cursor-pointer ${active ? "bg-brand text-white border-brand" : "bg-white text-ink/65 border-black/10 hover:border-brand/40 hover:text-brand"}`}
                >
                  Passage {index + 1}
                  <span
                    className={`tabular-nums ${
                      active
                        ? "text-white/70"
                        : done === item.questions.length
                          ? "text-brand"
                          : "text-ink/35"
                    }`}
                  >
                    {done}/{item.questions.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Mobile pane switch */}
        <div className="flex md:hidden gap-2 mt-3">
          {(["passage", "questions"] as const).map((pane) => (
            <button
              key={pane}
              type="button"
              onClick={() => setMobilePane(pane)}
              className={`flex-1 py-2 rounded-full text-2xs font-medium border transition-colors ${mobilePane === pane ? "bg-brand text-white border-brand" : "bg-white text-ink/65 border-black/10"}`}
            >
              {pane === "passage"
                ? "Bài đọc"
                : `Câu hỏi (${section.questions.length})`}
            </button>
          ))}
        </div>
      </div>

      {session.error && (
        <div className="mt-5 flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>{session.error}</span>
        </div>
      )}

      {/*
        One listener for the whole paper: a selection is only meaningful once
        the mouse comes back up, and the handler works out for itself which
        block it landed in.
      */}
      <div style={{ "--reading-columns": `${columnWidth}fr 18px ${100 - columnWidth}fr` } as CSSProperties} className="grid md:grid-cols-[var(--reading-columns)] gap-3 py-8 md:h-screen md:min-h-screen" onMouseUp={marks.captureSelection}>
        {/* Passage */}
        <div className={`${mobilePane === "passage" ? "block" : "hidden"} min-w-0 md:block md:min-h-0 md:overflow-y-auto md:overscroll-y-contain md:pr-2`}>
          <div className="bg-white border border-black/5 rounded-2xl p-6 md:p-8 shadow-sm">
            <span className="text-2xs text-brand font-medium flex items-center gap-1.5 mb-3">
              <BookOpen size={12} />
              {multi
                ? `Reading Passage ${session.sectionIndex + 1}`
                : "Reading Passage"}
            </span>
            {section.passage.intro && (
              <p className="font-sans italic text-sm text-ink/65 mb-3 border-l-2 border-leaf pl-3">
                {section.passage.intro}
              </p>
            )}
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-ink leading-tight">
              {section.passage.title}
            </h2>

            <div className="mt-6 space-y-5">
              {section.passage.paragraphs.map((paragraph, index) => {
                const headingQuestion = headingQuestions.find((question) => {
                  const label = paragraph.label?.replace(/[.\s]/g, "");
                  return label && new RegExp(`(?:paragraph|section)\\s+${label}\\b`, "i").test(question.prompt);
                });
                const headingOptions = headingQuestion && isChoiceQuestion(headingQuestion) ? headingQuestion.options : [];
                const headingValue = headingQuestion ? session.answers[headingQuestion.id] ?? "" : "";
                return (
                <div key={index}>
                  {headingQuestion && (
                    <div className="mb-3 flex items-center gap-2">
                      <label
                        onClickCapture={(event) => {
                          if (selectedHeading && headingOptions.includes(selectedHeading) && !isReview && session.status !== "submitting") {
                            event.preventDefault();
                            session.setAnswer(headingQuestion.id, selectedHeading);
                            setSelectedHeading(null);
                          }
                        }}
                        onDragOver={(event) => {
                          if (!isReview && session.status !== "submitting") event.preventDefault();
                        }}
                        onDragEnter={() => setHeadingDropTarget(headingQuestion.id)}
                        onDragLeave={() => setHeadingDropTarget((current) => current === headingQuestion.id ? null : current)}
                        onDrop={(event) => {
                          event.preventDefault();
                          setHeadingDropTarget(null);
                          const option = event.dataTransfer.getData("text/plain");
                          if (!isReview && session.status !== "submitting" && headingOptions.includes(option)) {
                            session.setAnswer(headingQuestion.id, option);
                            setSelectedHeading(null);
                          }
                        }}
                        className={`flex min-h-11 flex-1 items-center rounded-lg border-2 border-dashed px-3 text-sm transition-colors ${headingDropTarget === headingQuestion.id ? "border-brand bg-leaf/25" : headingValue ? "border-brand/50 bg-leaf/15" : "border-brand/35 bg-leaf/10"}`}
                      >
                        <strong className="mr-2">{headingQuestion.number}</strong>
                        <select
                          value={session.answers[headingQuestion.id] ?? ""}
                          onChange={(event) => session.setAnswer(headingQuestion.id, event.target.value)}
                          disabled={isReview || session.status === "submitting"}
                          className="min-w-0 flex-1 bg-transparent py-2 outline-none"
                          aria-label={`Heading for paragraph ${paragraph.label ?? index + 1}`}
                        >
                          <option value="">Choose a heading</option>
                          {headingOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </label>
                    </div>
                  )}
                <p className="text-base leading-[1.8] text-ink/85">
                  {paragraph.label && (
                    <span className="font-bold text-brand mr-2">
                      {paragraph.label}
                    </span>
                  )}
                  <HighlightableText
                    blockId={`p${index}`}
                    text={paragraph.text}
                    highlights={highlightsFor(marks.annotations, `p${index}`)}
                    onRemove={marks.selectExistingHighlight}
                  />
                </p>
                </div>
              );})}
            </div>
          </div>
        </div>

        <div role="separator" aria-label="Điều chỉnh độ rộng bài đọc và câu hỏi" aria-orientation="vertical" aria-valuemin={25} aria-valuemax={75} aria-valuenow={columnWidth} tabIndex={0}
          onKeyDown={(event) => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); setColumnWidth((value) => Math.max(25, Math.min(75, value + (event.key === "ArrowLeft" ? -2 : 2)))); } }}
          onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); event.preventDefault(); }}
          onPointerMove={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; const bounds = event.currentTarget.parentElement!.getBoundingClientRect(); setColumnWidth(Math.max(25, Math.min(75, (event.clientX - bounds.left) / bounds.width * 100))); }}
          onPointerUp={(event) => event.currentTarget.releasePointerCapture(event.pointerId)}
          className="hidden md:flex cursor-col-resize touch-none items-center justify-center bg-black/5 hover:bg-brand/15 focus-visible:outline-2 focus-visible:outline-brand">
          <span className="rounded border border-brand/30 bg-white py-3 text-brand">↔</span>
        </div>
        {/* Questions */}
        <div className={`${mobilePane === "questions" ? "block" : "hidden"} min-w-0 md:block md:min-h-0 md:overflow-y-auto md:overscroll-y-contain md:pl-2`}>
          {isReview && session.result && (
            <div className="mb-6">
              <ReadingResultPanel
                result={session.result}
                timedOut={session.timedOut}
                closedByTeacher={session.closedByTeacher}
                onRestart={session.restart}
              />
            </div>
          )}

          <div className="flex items-center gap-1.5 mb-4">
            <ListChecks size={13} className="text-brand" />
            <span className="text-2xs text-brand font-medium">
              {isReview
                ? `Đáp án & giải thích · câu ${questionRange}`
                : `Câu hỏi ${questionRange}`}
            </span>
          </div>

          {/*
            One continuous paper rather than a stack of cards: the instructions
            head their block exactly as printed, and each answer is written into
            the line it belongs to.
          */}
          <div className="bg-white border border-black/5 rounded-2xl p-6 md:p-8 shadow-sm space-y-1">
            {questionGroups.map((questions) => (
              <ReadingQuestionGroup
                key={`${questions[0].number}-${questions.at(-1)?.number}`}
                questions={questions}
                answers={session.answers}
                onChange={session.setAnswer}
                reviewByQuestion={reviewByQuestion}
                disabled={isReview || session.status === "submitting"}
                activeNumber={activeNumber}
                onFocus={setActiveNumber}
                selectedHeading={selectedHeading}
                onSelectHeading={(option) => { setSelectedHeading(option); if (option) setMobilePane("passage"); }}
              />
            ))}
          </div>

          {/*
            Còn passage phía sau thì nút dưới cùng đưa sang passage kế, không
            nộp bài — nộp sớm là mất luôn hai passage chưa làm. Nút "Nộp bài"
            trên thanh trên cùng vẫn ở đó cho ai muốn nộp sớm thật.
          */}
          {!isReview &&
            (multi && session.sectionIndex < paper.sections.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  session.setSectionIndex(session.sectionIndex + 1);
                  setMobilePane("passage");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-full mt-8 py-4 bg-brand hover:bg-brand-deep text-white font-bold text-xs rounded-full transition-colors cursor-pointer tracking-wider uppercase"
              >
                Sang passage {session.sectionIndex + 2} ({session.answeredCount}
                /{session.totalQuestions} câu đã làm)
              </button>
            ) : (
              <button
                type="button"
                onClick={confirmSubmit}
                disabled={session.status === "submitting"}
                className="w-full mt-8 py-4 bg-leaf hover:bg-leaf-dark disabled:opacity-60 disabled:cursor-wait text-brand font-bold text-xs rounded-full transition-colors cursor-pointer tracking-wider uppercase"
              >
                {session.status === "submitting"
                  ? "Đang chấm bài..."
                  : `Nộp bài (${session.answeredCount}/${session.totalQuestions} câu)`}
              </button>
            ))}
        </div>
      </div>

      <SelectionPopup
        selection={marks.pending}
        onHighlight={marks.highlightSelection}
        onRemove={marks.removeHighlight}
        onRemoveAll={marks.removeAll}
        onBookmark={
          selectedQuestion
            ? () => {
                marks.toggleQuestionBookmark(selectedQuestion.number);
                marks.clearSelection();
              }
            : undefined
        }
        bookmarked={
          selectedQuestion
            ? marks.annotations.bookmarks.includes(selectedQuestion.number)
            : false
        }
        onLookup={
          vocabularySupport
            ? () => {
                const word = window.getSelection()?.toString().trim();
                if (word)
                  window.open(
                    `https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(word)}`,
                    "_blank",
                    "noopener,noreferrer",
                  );
              }
            : undefined
        }
      />

      <ExitWarningDialog
        open={exit.pending !== null}
        onStay={exit.stay}
        onLeave={exit.leave}
        detail={`${timed ? "Đồng hồ vẫn đang chạy. " : ""}Thoát bây giờ thì ${session.answeredCount}/${session.totalQuestions} câu đã điền sẽ mất và bài không được chấm.`}
      />

      {/* Nộp xong là hết lượt, nên chặn luôn cả phòng thi trong lúc chờ server
          chấm — gõ thêm lúc này không vào đâu cả, xem chú thích ở BusyOverlay. */}
      <BusyOverlay
        open={session.status === "submitting"}
        label="Đang chấm bài…"
        hint="Đừng đóng tab, kết quả hiện ngay sau đây."
      />
    </div>
  );
}
