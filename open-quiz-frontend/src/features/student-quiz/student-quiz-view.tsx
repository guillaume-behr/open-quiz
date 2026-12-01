import type { StudentQuizQuestion, StudentQuizSession } from "@/api/types"
import { LiveReconnectingNotice } from "@/components/shared/live-reconnecting-notice"
import { QuizTimer } from "@/components/shared/quiz-timer"
import { Button } from "@/components/ui/button"
import { ListChecks, LoaderCircle } from "lucide-react"
import { type FormEvent, memo } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"
import { AnswerReview } from "./answer-review"
import { QuizSettingsSummary } from "./quiz-settings-summary"
import { StudentNameBadge } from "./fullscreen-prompt"
import { StudentQuestionForm } from "./student-question-form"
import {
    TranslationNotice,
    type TranslationViewState,
} from "./translation-notice"

type StudentQuizViewProps = {
    session: StudentQuizSession
    question: StudentQuizQuestion | null
    participantToken: string
    title: string
    liveReconnecting: boolean
    contentDirection: "ltr" | "rtl"
    selectedChoiceIds: string[]
    writtenAnswer: string
    isBusy: boolean
    error: string | null
    translation: TranslationViewState
    onToggleTranslation: () => void
    onSelectedChoiceIdsChange: (choiceIds: string[]) => void
    onWrittenAnswerChange: (answer: string) => void
    onNavigate: (questionNumber: number) => void
    onSubmitAnswer: (event: FormEvent<HTMLFormElement>) => void
    onSkipQuestion: () => void
    /** Without it, every question offers to submit its answer. */
    onNextQuestion?: () => void
    onBackToReview: () => void
    onSubmitQuiz: () => void
    onReturnHome: () => void
}

export function StudentQuizView({
    session,
    question,
    participantToken,
    title,
    liveReconnecting,
    contentDirection,
    selectedChoiceIds,
    writtenAnswer,
    isBusy,
    error,
    translation,
    onToggleTranslation,
    onSelectedChoiceIdsChange,
    onWrittenAnswerChange,
    onNavigate,
    onSubmitAnswer,
    onSkipQuestion,
    onNextQuestion,
    onBackToReview,
    onSubmitQuiz,
    onReturnHome,
}: StudentQuizViewProps) {
    const { t } = useTranslation()
    const isReviewing =
        session.awaiting_final_submission && session.status === "in_progress"
    // Correcting an answer leaves the summary; offer the way back to it.
    const canReturnToReview =
        session.allow_answer_review &&
        session.status === "in_progress" &&
        !session.awaiting_final_submission &&
        session.total_questions > 0 &&
        // Every question is answered or skipped.
        new Set([
            ...session.answered_question_numbers,
            ...session.skipped_question_numbers,
        ]).size >= session.total_questions
    const showsQuestionNavigation =
        !isReviewing &&
        session.status === "in_progress" &&
        question !== null &&
        session.allow_previous_questions

    return (
        <div
            className={cn(
                "relative flex w-full max-w-7xl flex-col gap-6 rounded-2xl border bg-secondary px-5 py-6 shadow-lg sm:px-8 sm:py-8 lg:px-12",
                // Room for the question navigation fixed below the card.
                showsQuestionNavigation && "mb-20"
            )}
        >
            <StudentNameBadge name={session.student_name} />
            <QuizHeader
                session={session}
                title={title}
                contentDirection={contentDirection}
            />
            <LiveReconnectingNotice reconnecting={liveReconnecting} />
            {translation.offered && (
                <TranslationNotice
                    translation={translation}
                    onToggle={onToggleTranslation}
                />
            )}
            {isReviewing ? (
                <AnswerReview
                    session={session}
                    contentDirection={contentDirection}
                    isBusy={isBusy}
                    error={error}
                    onNavigate={onNavigate}
                    onSubmitQuiz={onSubmitQuiz}
                />
            ) : (
                <>
                    <QuizStatus session={session} onReturnHome={onReturnHome} />
                    {session.status === "in_progress" && question && (
                        <>
                            {canReturnToReview && (
                                <div className="flex justify-center">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={isBusy}
                                        onClick={onBackToReview}
                                    >
                                        <ListChecks />
                                        {t("back-to-answer-review")}
                                    </Button>
                                </div>
                            )}
                            <StudentQuestionForm
                                session={session}
                                question={question}
                                participantToken={participantToken}
                                contentDirection={contentDirection}
                                selectedChoiceIds={selectedChoiceIds}
                                writtenAnswer={writtenAnswer}
                                isBusy={isBusy}
                                error={error}
                                onSelectedChoiceIdsChange={
                                    onSelectedChoiceIdsChange
                                }
                                onWrittenAnswerChange={onWrittenAnswerChange}
                                onNavigate={onNavigate}
                                onSubmit={onSubmitAnswer}
                                // Without going back, a skipped question would
                                // be lost for good: no skip is offered.
                                onSkip={
                                    session.allow_previous_questions
                                        ? onSkipQuestion
                                        : undefined
                                }
                                onNext={onNextQuestion}
                            />
                        </>
                    )}
                </>
            )}
        </div>
    )
}

// Memoised: the student's typing re-renders the page, not the timer.
const QuizHeader = memo(function QuizHeader({
    session,
    title,
    contentDirection,
}: {
    session: StudentQuizSession
    title: string
    contentDirection: "ltr" | "rtl"
}) {
    const running = session.status === "in_progress"
    return (
        <>
            {running && (
                // The time left sits in the card's top corner: on a phone it
                // keeps its own line above the title instead.
                <div className="-mb-3 flex justify-end sm:absolute sm:end-6 sm:top-6 sm:mb-0 lg:end-8 lg:top-8">
                    <QuizTimer
                        endsAt={session.ends_at}
                        serverNow={session.server_now}
                    />
                </div>
            )}
            <div
                className={cn(
                    "-mb-2 text-center",
                    // Clear of the time left in the corner.
                    running && "sm:px-32"
                )}
            >
                <h1 className="text-3xl font-extrabold" dir={contentDirection}>
                    {title}
                </h1>
            </div>
        </>
    )
})

function QuizStatus({
    session,
    onReturnHome,
}: {
    session: StudentQuizSession
    onReturnHome: () => void
}) {
    const { t } = useTranslation()

    if (session.status === "waiting") {
        return (
            <div className="flex flex-col gap-4">
                <QuizSettingsSummary session={session} />
                <p className="flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                    {t("student-waiting-for-start")}
                    <LoaderCircle
                        aria-hidden
                        className="size-[1em] shrink-0 animate-spin text-primary motion-reduce:animate-none"
                    />
                </p>
            </div>
        )
    }

    if (session.status === "paused") {
        return (
            <div className="rounded-xl border border-dashed p-8 text-center">
                <LoaderCircle className="mx-auto size-8 animate-spin text-primary motion-reduce:animate-none" />
                <p className="mt-3 text-xl font-bold">
                    {t("student-quiz-paused")}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                    {t("student-quiz-paused-help")}
                </p>
            </div>
        )
    }

    if (session.status === "cancelled" || session.status === "finished") {
        const cancelled = session.status === "cancelled"
        return (
            <div
                className={
                    cancelled
                        ? "rounded-xl bg-destructive/10 p-6 text-center sm:p-8"
                        : "rounded-xl bg-primary/10 p-6 text-center sm:p-8"
                }
            >
                <p className="text-2xl font-bold">
                    {t(
                        cancelled
                            ? "student-quiz-cancelled"
                            : "student-quiz-finished"
                    )}
                </p>
                <Button
                    className="mx-auto mt-5"
                    size="lg"
                    onClick={onReturnHome}
                >
                    {t("back-home")}
                </Button>
            </div>
        )
    }

    if (session.has_answered && !session.question) {
        return (
            <div className="rounded-xl border border-dashed p-8 text-center">
                <LoaderCircle className="mx-auto size-8 animate-spin text-primary motion-reduce:animate-none" />
                <p className="mt-3 font-semibold">
                    {t("student-answer-recorded")}
                </p>
                <p className="text-sm text-muted-foreground">
                    {t("student-waiting-next")}
                </p>
            </div>
        )
    }

    return null
}
