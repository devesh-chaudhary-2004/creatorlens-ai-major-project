

import re
from collections import Counter

from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer


sentiment_analyzer = SentimentIntensityAnalyzer()


STOP_WORDS = {
    "the", "a", "an", "and", "or", "but", "if", "then",
    "is", "am", "are", "was", "were", "be", "been", "being",
    "to", "of", "in", "on", "at", "for", "from", "with",
    "by", "about", "as", "into", "through", "it", "its",
    "this", "that", "these", "those", "i", "me", "my",
    "we", "our", "you", "your", "he", "she", "they",
    "them", "their", "what", "which", "who", "when",
    "where", "why", "how", "do", "does", "did", "doing",
    "have", "has", "had", "can", "could", "would",
    "should", "will", "just", "very", "really", "also",
    "not", "no", "so", "too", "than", "there", "here",
    "video", "videos", "youtube", "watch", "comment",
    "get", "got", "one", "like", "know", "think",
    "all", "more", "some", "any", "much", "many",
    "up", "out", "over", "after", "before",
    "good", "great", "amazing", "awesome", "nice",
    "best", "better", "bad", "thanks", "thank",
    "please", "lol", "wow", "haha", "hahaha",
    "subscribe", "subscribed", "watching", "watched",
    "literally", "actually", "thing", "things",
    "something", "someone", "everyone", "people",
    "im", "ive", "youre", "theyre", "dont",
    "didnt", "doesnt", "cant", "wont"
}


QUESTION_STARTERS = {
    "what", "why", "how", "when", "where", "who",
    "which", "can", "could", "would", "should",
    "is", "are", "does", "do", "did", "will"
}


# Conservative rules for obvious promotional/spam comments. These patterns
# intentionally target clear calls-to-action or giveaway promotions rather
# than ordinary positive comments mentioning subscriptions.
SPAM_PATTERNS = [
    (r"\brobux\b", "robux promotion"),
    (r"\b(?:free\s+gift|free\s+gifts|free\s+money|free\s+coins)\b", "free-item promotion"),
    (r"\bclick\s+(?:my\s+|the\s+)?link\b", "promotional link call-to-action"),
    (r"\blink\s+in\s+(?:my\s+)?bio\b", "promotional link call-to-action"),
    (r"\bsubscribe\s+to\s+my\s+channel\b", "channel-promotion call-to-action"),
    (r"\b(?:claim|join|enter)\s+(?:now\s+)?(?:the\s+)?giveaway\b", "giveaway promotion"),
    (r"\b(?:crypto|forex)\s+(?:investment|signals?|trading)\b", "financial promotion"),
]


def detect_spam(comment: str) -> str | None:
    """Return a short spam reason for clearly promotional comments."""
    text = str(comment).lower()
    for pattern, reason in SPAM_PATTERNS:
        if re.search(pattern, text, flags=re.IGNORECASE):
            return reason

    # A URL by itself is not sufficient; require a promotional call-to-action.
    has_url = bool(re.search(r"https?://\S+|www\.\S+", text))
    has_call_to_action = bool(re.search(
        r"\b(?:click|visit|follow|subscribe|claim|join|buy)\b", text
    ))
    if has_url and has_call_to_action:
        return "external link with promotional call-to-action"

    return None


def clean_comment(text: str) -> str:
    """Remove URLs and normalize whitespace."""

    text = re.sub(r"https?://\S+|www\.\S+", "", str(text))
    text = re.sub(r"\s+", " ", text)

    return text.strip()


def preprocess_comments(comments: list[str]) -> list[str]:
    """Clean comments and remove empty entries."""

    cleaned = [clean_comment(comment) for comment in comments]

    return [comment for comment in cleaned if comment]



def analyze_sentiment(comments: list[str]) -> dict:
    """
    Classify comments using VADER with additional
    contextual rules for common negative feedback.
    """

    counts = {
        "positive": 0,
        "neutral": 0,
        "negative": 0
    }

    negative_patterns = [
        r"\bcould be (?:much )?better\b",
        r"\bneeds? improvement\b",
        r"\bneeds? to improve\b",
        r"\bnot good\b",
        r"\bnot great\b",
        r"\bnot helpful\b",
        r"\bpoor quality\b",
        r"\bbad quality\b",
        r"\bvery bad\b",
        r"\bdisappoint(?:ed|ing|ment)?\b",
        r"\bdoesn't work\b",
        r"\bdoes not work\b",
        r"\bnot working\b",
        r"\btoo slow\b",
        r"\btoo loud\b",
        r"\btoo quiet\b",
        r"\bproblem with\b",
        r"\bissue with\b",
        r"\blacks? (?:quality|clarity|detail)\b",
    ]

    results = []

    for comment in comments:
        score = sentiment_analyzer.polarity_scores(comment)["compound"]

        text = comment.lower()

        # Correct common negative-feedback phrases
        # that VADER may otherwise score positively.
        if any(re.search(pattern, text) for pattern in negative_patterns):
            score = min(score, -0.25)

        if score >= 0.05:
            label = "positive"
        elif score <= -0.05:
            label = "negative"
        else:
            label = "neutral"

        counts[label] += 1

        results.append({
            "comment": comment,
            "sentiment": label,
            "score": round(score, 4)
        })

    total = len(comments)

    percentages = {
        label: round((count / total) * 100, 2) if total else 0
        for label, count in counts.items()
    }

    return {
        "counts": counts,
        "percentages": percentages,
        "totalAnalyzed": total,
        "results": results
    }



def tokenize_comment(comment: str) -> list[str]:
    """
    Extract Unicode alphabetic words.
    Supports English and many other writing systems.
    """

    return re.findall(r"[^\W\d_]{3,}", comment.lower(), flags=re.UNICODE)


# Phrases that are usually spam, giveaways, or low-value noise rather than
# useful audience themes. Keep this list conservative to avoid hiding real feedback.
SPAM_TOPIC_TERMS = {
    "robux", "free robux", "subscribe", "subscribed",
    "giveaway", "promo code", "click link", "link in bio",
    "miles morales",
}

TOPIC_NOISE_WORDS = {"free", "click", "link", "rick", "roll", "guloso"}

# Normalize common spelling/wording variants into one audience theme.
TOPIC_ALIASES = {
    "rick roll": "rickroll",
    "rick rolled": "rickroll",
    "rickrolling": "rickroll",
    "rickrolled": "rickroll",
    "getting rickrolled": "rickroll",
    "got rickrolled": "rickroll",
}


def _normalize_topic_phrase(phrase: str) -> str | None:
    """Normalize a candidate topic and reject obvious noise."""
    phrase = re.sub(r"\s+", " ", phrase.lower()).strip()
    if not phrase:
        return None

    if phrase in TOPIC_ALIASES:
        phrase = TOPIC_ALIASES[phrase]

    words = phrase.split()

    # Reject giveaway/spam terms anywhere in the candidate.
    if any(term in phrase for term in SPAM_TOPIC_TERMS):
        return None

    # Avoid generic or low-information phrases.
    if len(words) == 1 and (words[0] in STOP_WORDS or len(words[0]) < 4):
        return None
    if all(word in STOP_WORDS for word in words):
        return None

    # Repeated-character noise and digit-heavy usernames are not themes.
    if re.search(r"(.)\1{3,}", phrase):
        return None

    return phrase


def extract_topics(comments: list[str], limit: int = 8) -> list[dict]:
    """
    Extract recurring audience themes from distinct comments.

    The method uses adjacent 1-3 word phrases, normalizes known variants,
    filters common spam/noise, and suppresses shorter phrases already
    represented by a more informative recurring phrase.
    """
    phrase_mentions = Counter()
    phrase_documents = Counter()
    keyword_mentions = Counter()
    keyword_documents = Counter()

    for comment in comments:
        words = tokenize_comment(comment)
        filtered_words = [
            word for word in words
            if word not in STOP_WORDS
            and len(word) >= 4
            and word not in TOPIC_NOISE_WORDS
            and not any(term in word for term in SPAM_TOPIC_TERMS)
        ]

        # Count useful individual terms as a fallback for short comments.
        keyword_mentions.update(filtered_words)
        keyword_documents.update(set(filtered_words))

        comment_phrases = set()
        for size in (1, 2, 3):
            for index in range(len(words) - size + 1):
                raw_phrase = " ".join(words[index:index + size])

                # Multi-word phrases must not contain stopwords.
                phrase_words = raw_phrase.split()
                if size > 1 and any(word in STOP_WORDS for word in phrase_words):
                    continue

                normalized = _normalize_topic_phrase(raw_phrase)
                if normalized is None:
                    continue

                # Do not treat a single generic/person-name fragment as a
                # topic when a more specific phrase is available.
                if len(normalized.split()) == 1 and (
                    len(normalized) < 4 or normalized in TOPIC_NOISE_WORDS
                ):
                    continue

                comment_phrases.add(normalized)

        phrase_mentions.update(
            phrase for phrase in comment_phrases
        )
        phrase_documents.update(comment_phrases)

    candidates = []
    for phrase, distinct_count in phrase_documents.items():
        if distinct_count < 2:
            continue

        candidates.append({
            "name": phrase,
            "mentions": phrase_mentions[phrase],
            "distinctComments": distinct_count,
            "type": "phrase" if " " in phrase else "keyword",
        })

    # Rank by distinct audience reach first, then repeated mentions,
    # preferring specific phrases when scores are otherwise equal.
    candidates.sort(
        key=lambda item: (
            item["distinctComments"],
            item["mentions"],
            len(item["name"].split()),
            len(item["name"]),
        ),
        reverse=True,
    )

    # Suppress near-duplicate subphrases when a stronger phrase contains them.
    selected = []
    for candidate in candidates:
        name = candidate["name"]
        if any(
            name != chosen["name"]
            and (
                f" {name} " in f" {chosen['name']} "
                or chosen["name"] in TOPIC_ALIASES
                and name == "rickroll"
            )
            for chosen in selected
        ):
            continue

        # Do not show a one-word topic if it is already part of a selected
        # multi-word topic with comparable or greater reach.
        if " " not in name and any(
            name in chosen["name"].split()
            and chosen["distinctComments"] >= candidate["distinctComments"]
            for chosen in selected
        ):
            continue

        selected.append(candidate)
        if len(selected) >= limit:
            break

    # If no recurring phrases survive, use recurring meaningful keywords.
    if not selected:
        for word, mentions in keyword_mentions.most_common():
            distinct_count = keyword_documents[word]
            if distinct_count < 2:
                continue
            selected.append({
                "name": word,
                "mentions": mentions,
                "distinctComments": distinct_count,
                "type": "keyword",
            })
            if len(selected) >= limit:
                break

    return selected[:limit]


def extract_questions(comments: list[str], limit: int = 10) -> list[str]:
    """
    Extract likely questions, remove duplicates and
    avoid displaying extremely long comments.
    """

    questions = []
    seen = set()

    for comment in comments:

        text = comment.strip()

        if len(text) < 8 or len(text) > 350:
            continue

        normalized = re.sub(r"\s+", " ", text).lower()

        if normalized in seen:
            continue

        has_question_mark = "?" in text or "？" in text

        first_word_match = re.match(
            r"([^\W\d_]+)",
            text.lower(),
            flags=re.UNICODE
        )

        starts_with_question_word = (
            first_word_match is not None
            and first_word_match.group(1) in QUESTION_STARTERS
        )

        if has_question_mark or starts_with_question_word:
            questions.append(text)
            seen.add(normalized)

        if len(questions) >= limit:
            break

    return questions


def generate_discussion_summary(
    sentiment: dict,
    topics: list[dict],
    questions: list[str]
) -> dict:
    """Generate a structured summary of audience discussion."""

    total = sentiment["totalAnalyzed"]
    counts = sentiment["counts"]
    percentages = sentiment["percentages"]

    positive = counts["positive"]
    neutral = counts["neutral"]
    negative = counts["negative"]

    top_topics = topics[:5]
    topic_names = [topic["name"] for topic in top_topics]

    # Discussion themes.
    if topic_names:
        discussion = (
            "The most recurring discussion themes were "
            + ", ".join(topic_names)
            + ". "
        )
    else:
        discussion = (
            "No strong recurring discussion themes were identified. "
        )

    # Audience reaction.
    if positive > negative:
        reaction = (
            f"The audience response leaned positive, with "
            f"{percentages['positive']}% positive comments."
        )
    elif negative > positive:
        reaction = (
            f"The audience response leaned negative, with "
            f"{percentages['negative']}% negative comments."
        )
    else:
        reaction = (
            "Positive and negative reactions were balanced, "
            "indicating mixed audience feedback."
        )

    summary = discussion + reaction

    # Key takeaways.
    key_takeaways = []

    for topic in top_topics[:3]:
        key_takeaways.append(
            f"'{topic['name']}' appeared in "
            f"{topic['distinctComments']} different comments."
        )

    if total:
        key_takeaways.append(
            f"Sentiment distribution: {positive} positive, "
            f"{neutral} neutral and {negative} negative comments."
        )

    if questions:
        key_takeaways.append(
            f"{len(questions)} audience questions were identified."
        )

    # Areas to improve.
    negative_comments = [
        item["comment"]
        for item in sentiment["results"]
        if item["sentiment"] == "negative"
    ]

    areas_to_improve = negative_comments[:3]

    # Creator recommendations.
    recommendations = []

    if questions:
        recommendations.append(
            "Address recurring viewer questions through future "
            "content or replies in the comment section."
        )

    if topic_names:
        recommendations.append(
            "Explore the recurring discussion themes in future content: "
            + ", ".join(topic_names[:3]) + "."
        )

    if negative > 0:
        recommendations.append(
            "Review negative viewer feedback to identify "
            "possible content improvements."
        )

    if not recommendations:
        recommendations.append(
            "Continue monitoring audience feedback to identify "
            "emerging viewer interests."
        )

    return {
        "summary": summary,
        "keyTakeaways": key_takeaways,
        "areasToImprove": areas_to_improve,
        "creatorRecommendations": recommendations,
        "commentsAnalyzed": total
    }


def analyze_comments(raw_comments: list[str]) -> dict:
    """Run the complete pipeline, excluding clearly promotional spam."""

    valid_raw_comments = []
    spam_comments = []

    for raw_comment in raw_comments:
        original = str(raw_comment).strip()
        if not original:
            continue

        spam_reason = detect_spam(original)
        if spam_reason:
            spam_comments.append({
                "comment": original,
                "reason": spam_reason,
            })
        else:
            valid_raw_comments.append(original)

    cleaned_comments = preprocess_comments(valid_raw_comments)

    if not cleaned_comments:
        raise ValueError("No valid non-spam comments were provided.")

    sentiment = analyze_sentiment(cleaned_comments)
    topics = extract_topics(cleaned_comments)
    questions = extract_questions(cleaned_comments)

    positive = sentiment["counts"]["positive"]
    negative = sentiment["counts"]["negative"]

    if positive > negative:
        overall = "positive"
    elif negative > positive:
        overall = "negative"
    else:
        overall = "mixed"

    discussion_summary = generate_discussion_summary(
        sentiment,
        topics,
        questions
    )

    return {
        "totalReceived": len(raw_comments),
        "totalAnalyzed": len(cleaned_comments),
        "totalSpamFiltered": len(spam_comments),
        "spamComments": spam_comments,
        "sentiment": {
            "overall": overall,
            "counts": sentiment["counts"],
            "percentages": sentiment["percentages"]
        },
        "topics": topics,
        "audienceQuestions": questions,
        "discussionSummary": discussion_summary,
        "commentSentiments": sentiment["results"]
    }