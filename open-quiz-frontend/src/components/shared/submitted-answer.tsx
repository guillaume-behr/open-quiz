import type { CodeLanguage } from "@/api/types"
import { StaticCodeBlock } from "@/components/code/code-block"

/**
 * The values of an answer, as a student submitted them or as expected: code
 * in a code block when the question asks for code, other answers as a
 * bulleted list, one value per bullet, and `placeholder` when every value is
 * blank.
 */
export function SubmittedAnswer({
    values,
    language,
    placeholder,
}: {
    values: string[]
    language?: CodeLanguage | null
    placeholder: string
}) {
    const filledValues = values.filter((value) => value.trim() !== "")
    if (!filledValues.length) {
        return <p className="mt-1 text-sm">{placeholder}</p>
    }
    if (language) {
        return (
            <div className="mt-2">
                <StaticCodeBlock code={values.join("\n")} language={language} />
            </div>
        )
    }
    return (
        <ul className="mt-1 list-disc space-y-1 ps-5 text-sm marker:text-muted-foreground">
            {filledValues.map((value, index) => (
                <li key={index} className="whitespace-pre-wrap">
                    {value}
                </li>
            ))}
        </ul>
    )
}
