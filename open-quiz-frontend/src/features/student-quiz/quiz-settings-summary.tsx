import { QUESTION_DIFFICULTIES, type StudentQuizSession } from "@/api/types"
import { formatMinutes, useLocale } from "@/lib/locale"
import { cn } from "@/lib/utils"
import {
    CircleMinus,
    Clock,
    ListChecks,
    ListOrdered,
    type LucideIcon,
    Undo2,
} from "lucide-react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

const DIFFICULTY_DOT = {
    easy: "bg-emerald-500",
    medium: "bg-amber-500",
    hard: "bg-rose-500",
} as const

/** The rules of the quiz, for the student waiting for it to start. */
export function QuizSettingsSummary({
    session,
}: {
    session: StudentQuizSession
}) {
    const { t } = useTranslation()
    const locale = useLocale()
    const settings = session.quiz_settings
    if (!settings) return null

    const counts = {
        easy: settings.easy_question_count,
        medium: settings.medium_question_count,
        hard: settings.hard_question_count,
    }
    const total = counts.easy + counts.medium + counts.hard

    return (
        <section
            aria-labelledby="quiz-settings-summary-title"
            className="mx-auto w-full max-w-xl rounded-xl border bg-card p-4 sm:p-5"
        >
            <h2
                id="quiz-settings-summary-title"
                className="text-sm font-semibold tracking-wide text-muted-foreground uppercase"
            >
                {t("quiz-settings-summary-title")}
            </h2>
            <dl className="mt-3 divide-y">
                <SettingRow
                    icon={ListOrdered}
                    label={t("quiz-settings-questions")}
                    detail={
                        <span className="flex flex-wrap gap-x-3 gap-y-1 sm:justify-end">
                            {QUESTION_DIFFICULTIES.filter(
                                (difficulty) => counts[difficulty] > 0
                            ).map((difficulty) => (
                                <span
                                    key={difficulty}
                                    className="inline-flex items-center gap-1.5"
                                >
                                    <span
                                        aria-hidden
                                        className={cn(
                                            "size-2 rounded-full",
                                            DIFFICULTY_DOT[difficulty]
                                        )}
                                    />
                                    {t("label-colon", {
                                        label: t(`difficulty-${difficulty}`),
                                    })}{" "}
                                    {counts[difficulty]}
                                </span>
                            ))}
                        </span>
                    }
                >
                    <span className="font-semibold">
                        {t("question-count", { count: total })}
                    </span>
                </SettingRow>
                <SettingRow icon={Clock} label={t("quiz-settings-duration")}>
                    <span className="font-semibold">
                        {formatMinutes(settings.duration_seconds, locale)}
                    </span>
                </SettingRow>
                <SettingRow
                    icon={Undo2}
                    label={t("quiz-settings-previous-questions")}
                >
                    <Allowed allowed={session.allow_previous_questions} />
                </SettingRow>
                <SettingRow
                    icon={ListChecks}
                    label={t("quiz-settings-answer-review")}
                >
                    <Allowed allowed={session.allow_answer_review} />
                </SettingRow>
                <SettingRow
                    icon={CircleMinus}
                    label={t("quiz-settings-negative-points")}
                >
                    <span className="font-semibold">
                        {t(
                            settings.allow_negative_points
                                ? "quiz-settings-negative-points-on"
                                : "quiz-settings-negative-points-off"
                        )}
                    </span>
                </SettingRow>
            </dl>
        </section>
    )
}

function SettingRow({
    icon: Icon,
    label,
    detail,
    children,
}: {
    icon: LucideIcon
    label: string
    /** A second line, under the label on a phone and under the value beyond. */
    detail?: ReactNode
    children: ReactNode
}) {
    return (
        <div className="grid grid-cols-[auto_1fr_auto] items-start gap-x-3 py-2.5 first:pt-0 last:pb-0">
            <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
            <dt className="min-w-0 text-sm text-muted-foreground">{label}</dt>
            <dd className="text-end">{children}</dd>
            {detail && (
                <dd className="col-span-2 col-start-2 mt-1 text-sm text-muted-foreground">
                    {detail}
                </dd>
            )}
        </div>
    )
}

function Allowed({ allowed }: { allowed: boolean }) {
    const { t } = useTranslation()
    return (
        <span className="font-semibold">
            {t(allowed ? "quiz-settings-allowed" : "quiz-settings-not-allowed")}
        </span>
    )
}
