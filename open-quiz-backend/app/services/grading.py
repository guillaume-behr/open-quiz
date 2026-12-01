"""Grading: how an answer scores and the best score a question allows.

selected_choice_score is the single scoring rule for choice questions;
question_maximum_scores derives each question's reachable maximum from that
same rule, compute_final_scores applies it to every answer of a session,
regrade_question applies it to every unpublished answer to one edited
question, and training_result totals a training attempt. rounded_score is the
one rounding rule for every score or maximum the API reports.
"""

import json
from collections import defaultdict
from typing import Any

from sqlalchemy import and_, case, func, select, update
from sqlalchemy.orm import Session

from app.enums import AnswerMode, SessionStatus
from app.models import (
    Question,
    QuestionChoice,
    QuizAnswer,
    QuizParticipant,
    QuizSession,
)
from app.records.questions import load_question_records
from app.services.question_assignments import session_question_ids


def rounded_score(value: float | None) -> float:
    """A score or maximum as reported: two decimals, never float noise.

    Scores and points are stored as floats, so a sum such as 0.1 + 0.2
    comes back as 0.30000000000000004 from SQL or Python alike. Every total,
    maximum and median goes through here before it leaves the API.
    """
    return round(float(value or 0), 2)


def selected_choice_score(
    choices: list[QuestionChoice],
    selected_ids: set[int],
    *,
    allow_negative_points: bool,
) -> float:
    """Score one answer, never paying for a selection wider than the key.

    Picking an incorrect choice has to cost something, or ticking every box
    collects every positive point and scores full marks without reading the
    question. Without negative points nothing can express that cost, so each
    incorrect choice selected takes away its share of the question: the share
    of incorrect choices selected is subtracted from the share of the key
    earned. With four correct and two incorrect choices, three correct and one
    incorrect selected earn 3/4 - 1/2 = 1/4 of the question. Ticking every box
    earns the whole key minus the whole question, so it never pays. The
    question never goes below zero this way.

    Enabling negative points must not weaken that. A choice the teacher gave a
    negative value carries its own penalty and is charged as written; one still
    sitting at zero or above carries none — the editor defaults distractors to
    zero — so it falls back to the same proportional rule rather than being
    free. The share is taken among those unpriced distractors only, so ticking
    every box still costs the whole question before the priced ones are
    charged.
    """
    selected = [choice for choice in choices if choice.id in selected_ids]

    def is_priced(choice: QuestionChoice) -> bool:
        return allow_negative_points and choice.points < 0

    key_points = sum(
        choice.points for choice in choices if choice.is_correct and choice.points > 0
    )
    earned = sum(
        choice.points for choice in selected if choice.is_correct and choice.points > 0
    )
    unpriced_distractors = [
        choice for choice in choices if not choice.is_correct and not is_priced(choice)
    ]
    unpriced_selected = sum(
        1 for choice in selected if not choice.is_correct and not is_priced(choice)
    )
    if unpriced_selected:
        earned -= key_points * unpriced_selected / len(unpriced_distractors)
    penalties = sum(choice.points for choice in selected if is_priced(choice))
    return round(max(earned, 0.0) + penalties, 2)


def decoded_answer_data(answer: QuizAnswer) -> dict[str, Any]:
    """Read a stored answer payload, treating an unreadable one as empty.

    The answer route only stores JSON objects, so this is a safeguard against
    rows changed outside the application, such as a hand-edited database or a
    damaged backup: scoring that session must not fail on one bad row.
    """
    return decoded_answer_payload(answer.answer_data)


def decoded_answer_payload(answer_data: str) -> dict[str, Any]:
    try:
        submitted = json.loads(answer_data)
    except TypeError, ValueError:
        return {}
    return submitted if isinstance(submitted, dict) else {}


BLANK_ANSWER_DATA = "{}"


def is_blank_answer_payload(answer_data: str) -> bool:
    """Whether a stored answer is the empty one of a skipped question.

    The end of a session stores it for each question skipped and left
    unanswered (store_blank_answers_for_skipped_questions): it scores zero
    without a teacher having to mark it. An unreadable row is not blank: it
    keeps waiting for a teacher.
    """
    return answer_data == BLANK_ANSWER_DATA


def selected_choice_ids(answer: QuizAnswer) -> set[int]:
    return stored_choice_ids(answer.answer_data)


def stored_choice_ids(answer_data: str) -> set[int]:
    """Choice ids of a stored answer, ignoring any entry that is not an id.

    The answer route validates every id as an integer before storing it, so
    this only matters for a row changed outside the application. Such a row
    could hold nested lists or objects, which are unhashable, or booleans,
    which would compare equal to ids 0 and 1.
    """
    selected = decoded_answer_payload(answer_data).get("selected_choice_ids")
    if not isinstance(selected, list):
        return set()
    return {
        choice_id
        for choice_id in selected
        if isinstance(choice_id, int) and not isinstance(choice_id, bool)
    }


def compute_final_scores(quiz_session: QuizSession, session: Session) -> None:
    answers = list(
        session.scalars(
            select(QuizAnswer).where(QuizAnswer.session_id == quiz_session.id)
        )
    )
    question_ids = {answer.question_id for answer in answers}
    choices_by_question: dict[int, list[QuestionChoice]] = defaultdict(list)
    if question_ids:
        for choice in session.scalars(
            select(QuestionChoice).where(QuestionChoice.question_id.in_(question_ids))
        ):
            choices_by_question[choice.question_id].append(choice)
    questions = {
        question.id: question
        for question in session.scalars(
            select(Question).where(Question.id.in_(question_ids))
        )
    }
    for answer in answers:
        question = questions.get(answer.question_id)
        choices = choices_by_question.get(answer.question_id, [])
        if question is None:
            answer.score = 0
            answer.is_graded = True
        elif question.answer_mode == AnswerMode.WRITTEN:
            if not answer.is_graded:
                answer.score = 0
                # A skipped question has nothing for a teacher to mark.
                answer.is_graded = is_blank_answer_payload(answer.answer_data)
        else:
            answer.score = selected_choice_score(
                choices,
                selected_choice_ids(answer),
                allow_negative_points=bool(quiz_session.allow_negative_points),
            )
            answer.is_graded = True


def regrade_question(
    question: Question,
    choices: list[QuestionChoice],
    session: Session,
    *,
    became_written: bool = False,
) -> None:
    """Rescore the answers to one edited question, in one read and one write.

    Only finished sessions whose grades are not published yet are rescored:
    published marks never change as a side effect of an edit. Each answer is
    scored with the same rule compute_final_scores applies, but only this
    question's answers are touched, so the cost follows the number of answers
    rather than one round of queries per session.

    ``became_written``: the edit turned a choice question into a written one.
    Its answers then only hold automatic marks, which all wait for a teacher.
    """
    rows = session.execute(
        select(
            QuizAnswer.id,
            QuizAnswer.answer_data,
            QuizAnswer.is_graded,
            QuizSession.allow_negative_points,
        )
        .join(QuizSession, QuizSession.id == QuizAnswer.session_id)
        .where(
            QuizAnswer.question_id == question.id,
            QuizSession.status == SessionStatus.FINISHED,
            QuizSession.grades_published_at.is_(None),
        )
    ).all()
    if question.answer_mode == AnswerMode.WRITTEN:
        # A written answer keeps the mark a teacher gave it; one still waiting
        # for a mark counts as zero, as compute_final_scores does.
        changes = [
            {
                "id": answer_id,
                "score": 0.0,
                "is_graded": is_blank_answer_payload(answer_data),
            }
            for answer_id, answer_data, is_graded, _ in rows
            if became_written or not is_graded
        ]
    else:
        changes = [
            {
                "id": answer_id,
                "score": selected_choice_score(
                    choices,
                    stored_choice_ids(answer_data),
                    allow_negative_points=bool(allow_negative_points),
                ),
                "is_graded": True,
            }
            for answer_id, answer_data, _, allow_negative_points in rows
        ]
    if changes:
        # ORM bulk UPDATE by primary key: a single executemany.
        session.execute(update(QuizAnswer), changes)


def question_maximum_scores(
    question_ids: list[int],
    session: Session,
) -> dict[int, float]:
    """Best score a participant can actually reach on each question.

    This has to follow the same rule as selected_choice_score, where selecting
    an incorrect choice either zeroes the question or subtracts. Answering the
    key exactly is therefore the best any selection can do, in both negative
    and non-negative point modes, so the ceiling does not depend on the mode.
    Counting distractors would report a ceiling nobody can reach.
    """
    if not question_ids:
        return {}
    positive_points = case(
        (
            and_(QuestionChoice.is_correct.is_(True), QuestionChoice.points > 0),
            QuestionChoice.points,
        ),
        else_=0,
    )
    maximums = {
        question_id: float(maximum or 0)
        for question_id, maximum in session.execute(
            select(
                QuestionChoice.question_id,
                case(
                    (
                        Question.answer_mode == AnswerMode.SINGLE,
                        func.max(positive_points),
                    ),
                    else_=func.sum(positive_points),
                ),
            )
            .join(Question, Question.id == QuestionChoice.question_id)
            .where(QuestionChoice.question_id.in_(question_ids))
            .group_by(QuestionChoice.question_id, Question.answer_mode)
        )
    }
    return {
        question_id: rounded_score(maximums.get(question_id))
        for question_id in question_ids
    }


def session_question_points(
    quiz_session: QuizSession,
    session: Session,
    participant: QuizParticipant,
) -> dict[int, float]:
    question_ids = session_question_ids(quiz_session, session, participant)
    return question_maximum_scores(question_ids, session)


def training_result(
    quiz_session: QuizSession,
    participant: QuizParticipant,
    session: Session,
) -> tuple[float, float, int]:
    question_ids = session_question_ids(quiz_session, session, participant)
    if not question_ids:
        return 0.0, 0.0, 0
    questions, choices_by_question = load_question_records(question_ids, session)
    answers = {
        answer.question_id: answer
        for answer in session.scalars(
            select(QuizAnswer).where(
                QuizAnswer.session_id == quiz_session.id,
                QuizAnswer.participant_id == participant.id,
            )
        )
    }
    score = 0.0
    maximum = 0.0
    pending = 0
    maximums = question_maximum_scores(question_ids, session)
    for question_id in question_ids:
        question = questions.get(question_id)
        if question is None:
            continue
        if question.answer_mode == AnswerMode.WRITTEN:
            if question_id in answers:
                pending += 1
            continue
        choices = choices_by_question[question_id]
        maximum += maximums.get(question_id, 0)
        answer = answers.get(question_id)
        if answer is None:
            continue
        selected_ids = selected_choice_ids(answer)
        score += selected_choice_score(
            choices,
            selected_ids,
            allow_negative_points=False,
        )
    return round(score, 2), round(maximum, 2), pending
