"""CV upload, text extraction and deterministic parsing.

The parser is intentionally local and deterministic. It gives the product a
working "upload a CV and prefill the profile" flow without an external model
dependency. A future LLM parser can replace :func:`parse_cv` behind the same
shape.
"""

from __future__ import annotations

import re
from io import BytesIO
from pathlib import Path
from uuid import UUID, uuid4

from docx import Document
from pypdf import PdfReader

PARSER_VERSION = "local-cv-parser-v1"
MAX_TEXT_CHARS = 200_000
SUPPORTED_EXTENSIONS = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "txt": "text/plain",
}
GENERIC_CONTENT_TYPES = {"application/octet-stream", "binary/octet-stream"}


class CVValidationError(ValueError):
    """A user-facing CV upload or parsing problem."""


def extension_for(filename: str) -> str:
    suffix = Path(filename).suffix.lower().lstrip(".")
    if suffix not in SUPPORTED_EXTENSIONS:
        allowed = ", ".join(sorted(SUPPORTED_EXTENSIONS))
        raise CVValidationError(f"Unsupported CV format. Upload one of: {allowed}.")
    return suffix


def extract_text(filename: str, content: bytes) -> str:
    """Extract readable text from a PDF, DOCX or plain-text CV."""

    extension = extension_for(filename)
    try:
        if extension == "pdf":
            text = _pdf_text(content)
        elif extension == "docx":
            text = _docx_text(content)
        else:
            text = _text_file(content)
    except CVValidationError:
        raise
    except Exception as error:  # noqa: BLE001 - parser libraries raise many types
        raise CVValidationError("The CV could not be read. Try another file.") from error

    text = normalize_text(text)
    if not text.strip():
        raise CVValidationError(
            "No text could be extracted from this CV. It may be a scanned image; "
            "upload a text-based PDF, DOCX or TXT file."
        )
    return text[:MAX_TEXT_CHARS]


def _pdf_text(content: bytes) -> str:
    reader = PdfReader(BytesIO(content))
    if reader.is_encrypted:
        try:
            reader.decrypt("")
        except Exception as error:  # noqa: BLE001
            raise CVValidationError("Password-protected PDFs are not supported.") from error
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def _docx_text(content: bytes) -> str:
    document = Document(BytesIO(content))
    parts = [paragraph.text for paragraph in document.paragraphs]
    for table in document.tables:
        for row in table.rows:
            parts.append(" | ".join(cell.text for cell in row.cells))
    return "\n".join(parts)


def _text_file(content: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-16", "latin-1"):
        try:
            return content.decode(encoding)
        except UnicodeDecodeError:
            continue
    return content.decode("utf-8", errors="replace")


def normalize_text(text: str) -> str:
    cleaned = text.replace("\x00", " ").replace("\xa0", " ")
    cleaned = cleaned.replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in cleaned.split("\n")]
    collapsed: list[str] = []
    blank = False
    for line in lines:
        if line:
            collapsed.append(line)
            blank = False
        elif not blank:
            collapsed.append("")
            blank = True
    return "\n".join(collapsed).strip()


# ---------------------------------------------------------------------------
# Section detection


_SECTION_ALIASES: dict[str, tuple[str, ...]] = {
    "summary": (
        "summary",
        "professional summary",
        "profile",
        "about",
        "about me",
        "objective",
        "career objective",
        "personal statement",
    ),
    "education": (
        "education",
        "academic background",
        "academic qualifications",
        "qualifications",
        "education and training",
        "academic history",
    ),
    "research_interests": (
        "research interests",
        "research interest",
        "interests",
        "areas of interest",
        "research focus",
        "research areas",
    ),
    "skills": (
        "skills",
        "technical skills",
        "core skills",
        "key skills",
        "competencies",
        "technical proficiencies",
    ),
    "publications": (
        "publications",
        "selected publications",
        "journal publications",
        "conference papers",
        "papers",
    ),
    "research_experience": (
        "research experience",
        "research positions",
        "professional experience",
        "work experience",
        "employment history",
        "research and teaching experience",
        "experience",
    ),
    "awards": ("awards", "honors", "honours", "awards and honors", "scholarships"),
    "test_scores": (
        "test scores",
        "standardized tests",
        "standardised tests",
        "tests",
        "examination scores",
    ),
    "projects": ("projects", "research projects", "selected projects"),
    "certifications": ("certifications", "certificates", "licenses"),
    "languages": ("languages", "language skills"),
    "references": ("references",),
}

_ALIAS_TO_SECTION = {
    alias: section for section, aliases in _SECTION_ALIASES.items() for alias in aliases
}


def split_sections(text: str) -> dict[str, list[str]]:
    """Split CV text into sections, keeping unknown lines in ``header``/``other``."""

    sections: dict[str, list[str]] = {"header": []}
    current = "header"
    for line in text.split("\n"):
        stripped = line.strip()
        if not stripped:
            sections.setdefault(current, []).append("")
            continue
        normalized = re.sub(r"\s+", " ", stripped.strip(" :")).lower()
        match = _ALIAS_TO_SECTION.get(normalized)
        remainder = ""
        if match is None:
            for alias, section in _ALIAS_TO_SECTION.items():
                prefix = f"{alias}:"
                if normalized.startswith(prefix) and len(normalized) <= len(prefix) + 60:
                    match = section
                    remainder = stripped[len(alias) :].lstrip(": ").strip()
                    break
        if match is not None:
            current = match
            sections.setdefault(current, [])
            if remainder:
                sections[current].append(remainder)
            continue
        sections.setdefault(current, []).append(stripped)
    return sections


def _section_text(sections: dict[str, list[str]], name: str) -> str:
    return " ".join(line for line in sections.get(name, []) if line).strip()


# ---------------------------------------------------------------------------
# Parser


_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_PHONE_RE = re.compile(
    r"(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{3,5}[\s.-]\d{3,5}(?:[\s.-]\d{2,5})?"
)
_YEAR_RE = re.compile(r"\b(?:19|20)\d{2}\b")
_GPA_RE = re.compile(
    r"(?:GPA|CGPA|Grade Point Average)\s*[:\-]?\s*"
    r"([0-9]+(?:\.[0-9]+)?(?:\s*/\s*[0-9]+(?:\.[0-9]+)?)?)",
    re.IGNORECASE,
)
_URL_RE = re.compile(r"https?://\S+")

_STOP_NAME_WORDS = {
    "curriculum",
    "vitae",
    "resume",
    "cv",
    "profile",
    "contact",
    "address",
    "email",
    "phone",
    "linkedin",
    "github",
    "summary",
    "objective",
}
_INSTITUTION_WORDS = (
    "university",
    "institute",
    "college",
    "school",
    "academy",
    "polytechnic",
    "laboratory",
    "centre",
    "center",
)

_DEGREE_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\bph\.?\s?d\.?\b|\bdoctor(?:ate|al)?\b", re.IGNORECASE), "PhD"),
    (re.compile(r"\bpostdoc(?:toral)?\b", re.IGNORECASE), "Postdoc"),
    (re.compile(r"\bm\.?\s?phil\.?\b", re.IGNORECASE), "MPhil"),
    (re.compile(r"\bm\.?\s?sc\.?\b|\bmaster of science\b", re.IGNORECASE), "MSc"),
    (re.compile(r"\bm\.?\s?eng\.?\b|\bmaster of engineering\b", re.IGNORECASE), "MEng"),
    (re.compile(r"\bmba\b|\bmaster of business administration\b", re.IGNORECASE), "MBA"),
    (re.compile(r"\bm\.?\s?tech\.?\b|\bmaster of technology\b", re.IGNORECASE), "MTech"),
    (re.compile(r"\bm\.?\s?a\.?\b|\bmaster of arts\b", re.IGNORECASE), "MA"),
    (re.compile(r"\bmaster(?:'s)?\b", re.IGNORECASE), "Masters"),
    (re.compile(r"\bb\.?\s?sc\.?\b|\bbachelor of science\b", re.IGNORECASE), "BSc"),
    (re.compile(r"\bb\.?\s?eng\.?\b|\bbachelor of engineering\b", re.IGNORECASE), "BEng"),
    (re.compile(r"\bb\.?\s?tech\.?\b|\bbachelor of technology\b", re.IGNORECASE), "BTech"),
    (re.compile(r"\bbba\b|\bbachelor of business administration\b", re.IGNORECASE), "BBA"),
    (re.compile(r"\bb\.?\s?com\.?\b|\bbachelor of commerce\b", re.IGNORECASE), "BCom"),
    (re.compile(r"\bb\.?\s?a\.?\b|\bbachelor of arts\b", re.IGNORECASE), "BA"),
    (re.compile(r"\bbachelor(?:'s)?\b", re.IGNORECASE), "Bachelors"),
    (re.compile(r"\bassociate(?:'s)? degree\b", re.IGNORECASE), "Associate"),
)

_DEGREE_RANK = {
    "Postdoc": 8,
    "PhD": 7,
    "MPhil": 6,
    "MSc": 5,
    "MEng": 5,
    "MBA": 5,
    "MTech": 5,
    "MA": 5,
    "Masters": 4,
    "BSc": 3,
    "BEng": 3,
    "BTech": 3,
    "BBA": 3,
    "BCom": 3,
    "BA": 3,
    "Bachelors": 2,
    "Associate": 1,
}

_TEST_RE = re.compile(
    r"\b(TOEFL|IELTS|GRE|GMAT|SAT|PTE|Duolingo)\b[^0-9\n]{0,25}"
    r"([0-9]{1,3}(?:\.[0-9])?(?:\s*/\s*[0-9]{1,3})?)",
    re.IGNORECASE,
)

_SKILL_VOCAB = (
    "Python",
    "R",
    "SQL",
    "Java",
    "C++",
    "C#",
    "JavaScript",
    "TypeScript",
    "MATLAB",
    "Julia",
    "Go",
    "Rust",
    "TensorFlow",
    "PyTorch",
    "Keras",
    "scikit-learn",
    "pandas",
    "NumPy",
    "SciPy",
    "Spark",
    "Hadoop",
    "Docker",
    "Kubernetes",
    "AWS",
    "Azure",
    "GCP",
    "Git",
    "Linux",
    "LaTeX",
    "Excel",
    "Tableau",
    "Power BI",
    "SPSS",
    "STATA",
    "SAS",
    "Machine Learning",
    "Deep Learning",
    "Natural Language Processing",
    "Computer Vision",
    "Data Analysis",
    "Data Visualization",
    "Statistics",
    "Bayesian Statistics",
    "Bioinformatics",
    "Genomics",
    "CRISPR",
    "Microscopy",
    "Simulation",
    "Modeling",
    "Survey Design",
    "Qualitative Research",
    "Academic Writing",
    "Grant Writing",
)
_SKILL_LOOKUP = {skill.lower(): skill for skill in _SKILL_VOCAB}


def parse_cv(text: str) -> dict:
    """Parse a CV into a profile-shaped dictionary."""

    sections = split_sections(text)
    header_lines = [line for line in sections.get("header", []) if line]
    full_text = text

    full_name = _find_name(header_lines or text.split("\n")[:8])
    email = _first(_EMAIL_RE.search(full_text))
    phone = _find_phone(full_text)
    education = _parse_education(sections)
    test_scores = _parse_test_scores(full_text)
    skills = _parse_skills(sections, full_text)
    research_interests = _section_text(sections, "research_interests") or None
    publications = _parse_publications(sections)
    research_experience = _section_text(sections, "research_experience") or None
    summary = _section_text(sections, "summary") or None

    graduation_year = max(
        (entry["end_year"] or entry["start_year"] for entry in education if entry),
        default=None,
    )
    if graduation_year is None:
        graduation = re.search(
            r"\bgraduat\w*[^\n]{0,25}\b((?:19|20)\d{2})\b", full_text, re.IGNORECASE
        )
        if graduation:
            graduation_year = int(graduation.group(1))

    preferred_degree = _find_preferred_degree(full_text)

    warnings: list[str] = []
    if not full_name:
        warnings.append("No name detected. Add it manually.")
    if not email:
        warnings.append("No email address detected.")
    if not education:
        warnings.append("No education entries detected.")
    if not test_scores:
        warnings.append("No test scores detected.")
    if not skills:
        warnings.append("No skills detected.")
    if not research_interests:
        warnings.append("No research interests detected.")
    if len(text) < 200:
        warnings.append("The extracted text is short; the CV may be scanned or incomplete.")

    return {
        "full_name": full_name,
        "email": email,
        "phone": phone,
        "summary": _truncate(summary, 1000),
        "education": education,
        "test_scores": test_scores,
        "skills": skills,
        "research_interests": _truncate(research_interests, 800),
        "publications": publications,
        "research_experience": _truncate(research_experience, 1500),
        "graduation_year": graduation_year,
        "preferred_degree": preferred_degree,
        "warnings": warnings,
    }


def _first(match: re.Match[str] | None) -> str | None:
    return match.group(0) if match else None


def _truncate(value: str | None, limit: int) -> str | None:
    if not value:
        return None
    value = re.sub(r"\s+", " ", value).strip()
    return value if len(value) <= limit else value[: limit - 1].rstrip() + "…"


def _find_phone(text: str) -> str | None:
    for match in _PHONE_RE.finditer(text):
        candidate = match.group(0).strip()
        digits = re.sub(r"\D", "", candidate)
        if 7 <= len(digits) <= 15:
            return candidate
    return None


def _find_name(lines: list[str]) -> str | None:
    for line in lines[:10]:
        candidate = line.strip(" |,-")
        if not candidate or "@" in candidate or "http" in candidate.lower():
            continue
        if any(character.isdigit() for character in candidate):
            continue
        lowered = candidate.lower()
        if any(word in lowered for word in _STOP_NAME_WORDS):
            continue
        if any(word in lowered for word in _INSTITUTION_WORDS):
            continue
        words = candidate.split()
        if not 2 <= len(words) <= 5:
            continue
        if not all(_name_word(word) for word in words):
            continue
        return " ".join(word[:1].upper() + word[1:] for word in words)
    return None


def _name_word(word: str) -> bool:
    cleaned = word.strip(".,'-")
    if not cleaned or not any(character.isalpha() for character in cleaned):
        return False
    return cleaned[0].isupper() or cleaned.isupper()


def _degree_level(line: str) -> str | None:
    for pattern, level in _DEGREE_PATTERNS:
        if pattern.search(line):
            return level
    return None


def _has_institution(line: str) -> bool:
    lowered = line.lower()
    return any(word in lowered for word in _INSTITUTION_WORDS)


def _clean_chunk(chunk: str) -> str:
    chunk = chunk.strip(" .,;|-–—•*")
    chunk = re.sub(r"^(?:in|of|the|from)\s+", "", chunk, flags=re.IGNORECASE)
    chunk = re.sub(r"\b(?:candidate|student|program|programme)\b", "", chunk, flags=re.IGNORECASE)
    return chunk.strip(" .,;|-–—•*")


def _parse_education(sections: dict[str, list[str]]) -> list[dict]:
    lines = [line for line in sections.get("education", []) if line]
    if not lines:
        lines = [line for section in sections.values() for line in section if line]

    entries: list[dict] = []
    seen: set[tuple] = set()
    index = 0
    while index < len(lines):
        line = lines[index]
        level = _degree_level(line)
        if level is None:
            index += 1
            continue
        block = [line]
        cursor = index + 1
        while cursor < len(lines) and cursor <= index + 3:
            following = lines[cursor]
            if not following:
                cursor += 1
                continue
            if _degree_level(following) is not None:
                break
            if (
                _has_institution(following)
                or _YEAR_RE.search(following)
                or _GPA_RE.search(following)
            ):
                block.append(following)
                cursor += 1
                continue
            if len(block) == 1 and len(following) <= 80 and not following.endswith(":"):
                block.append(following)
                cursor += 1
                continue
            break

        combined = ", ".join(block)
        without_degree = combined
        for pattern, _ in _DEGREE_PATTERNS:
            without_degree = pattern.sub(" ", without_degree)
        institution = _extract_institution(block, without_degree)
        field = _extract_field(without_degree, institution)
        gpa_match = _GPA_RE.search(combined)
        years = [int(year) for year in _YEAR_RE.findall(combined)]
        start_year = min(years) if len(years) >= 2 else None
        end_year = max(years) if years else None

        signature = (level, field, institution, end_year)
        if signature not in seen:
            seen.add(signature)
            entries.append(
                {
                    "degree_level": level,
                    "field_of_study": _truncate(field, 200),
                    "institution": _truncate(institution, 300),
                    "start_year": start_year,
                    "end_year": end_year,
                    "gpa": gpa_match.group(1).strip() if gpa_match else None,
                }
            )
        index = max(cursor, index + 1)

    return entries[:10]


def _extract_institution(block: list[str], without_degree: str) -> str | None:
    chunks = re.split(r"[,|;•·]", without_degree)
    for chunk in chunks:
        cleaned = _clean_chunk(chunk)
        if cleaned and _has_institution(cleaned):
            return _truncate(cleaned, 300)
    for line in block:
        if _has_institution(line):
            cleaned = _clean_chunk(line)
            return _truncate(cleaned, 300)
    return None


def _extract_field(without_degree: str, institution: str | None) -> str | None:
    for chunk in re.split(r"[,|;•·–—]", without_degree):
        cleaned = _clean_chunk(chunk)
        if not cleaned or _has_institution(cleaned):
            continue
        if institution and cleaned in institution:
            continue
        if _YEAR_RE.fullmatch(cleaned) or _GPA_RE.search(cleaned):
            continue
        if re.search(r"^(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}$", cleaned):
            continue
        if len(cleaned) > 3:
            return cleaned
    return None


def _parse_test_scores(text: str) -> list[dict]:
    scores: list[dict] = []
    seen: set[tuple[str, str]] = set()
    for match in _TEST_RE.finditer(text):
        test_type = match.group(1).upper()
        if test_type == "DUOLINGO":
            test_type = "Duolingo"
        score = re.sub(r"\s+", "", match.group(2))
        key = (test_type.lower(), score)
        if key in seen:
            continue
        seen.add(key)
        scores.append({"test_type": test_type, "score": score, "test_date": None})
    return scores[:12]


def _parse_skills(sections: dict[str, list[str]], text: str) -> list[str]:
    skills: list[str] = []
    seen: set[str] = set()

    def add(skill: str) -> None:
        cleaned = skill.strip(" .,;|-–—•*")
        if not 1 <= len(cleaned) <= 50:
            return
        key = cleaned.lower()
        if key in seen or key in {"skills", "technical skills", "and", "etc"}:
            return
        seen.add(key)
        skills.append(_SKILL_LOOKUP.get(key, cleaned))

    for line in sections.get("skills", []):
        for part in re.split(r"[,;|•·/]", line):
            add(part)

    lowered = text.lower()
    for key, canonical in _SKILL_LOOKUP.items():
        if len(key) <= 3:
            continue
        if re.search(rf"(?<![a-z]){re.escape(key)}(?![a-z])", lowered):
            add(canonical)

    return skills[:25]


def _parse_publications(sections: dict[str, list[str]]) -> list[dict]:
    publications: list[dict] = []
    seen: set[str] = set()
    for raw in sections.get("publications", []):
        line = raw.strip()
        if not line or line.endswith(":") or len(line) < 10:
            continue
        line = re.sub(r"^(?:\[\d+\]|\d+[.)]|[-–—•*])\s*", "", line)
        url_match = _URL_RE.search(line)
        url = url_match.group(0) if url_match else None
        if url:
            line = line.replace(url, "").strip()

        year_match = None
        for candidate in _YEAR_RE.finditer(line):
            year_match = candidate
        year = int(year_match.group(0)) if year_match else None
        line = re.sub(r"\((?:19|20)\d{2}\)", "", line)

        venue = None
        title = line
        if ". " in line:
            title, venue = line.split(". ", 1)
        elif " — " in line:
            title, venue = line.split(" — ", 1)
        elif " - " in line:
            title, venue = line.split(" - ", 1)
        title = title.strip(' .,;"')
        if len(title) < 5:
            continue
        key = title.lower()
        if key in seen:
            continue
        seen.add(key)
        publications.append(
            {
                "title": _truncate(title, 500),
                "venue": _truncate(venue, 300) if venue else None,
                "year": year,
                "url": url,
            }
        )
    return publications[:20]


def _find_preferred_degree(text: str) -> str | None:
    match = re.search(r"preferred degree\s*[:\-]\s*([^\n]{2,60})", text, re.IGNORECASE)
    if match:
        value = match.group(1).strip(" .,")
        return _truncate(value, 100)
    match = re.search(
        r"\b(?:seeking|pursue|pursuing|apply(?:ing)? (?:for|to)|goal is|objective is)\b"
        r"[^.\n]{0,80}\b(ph\.?\s?d\.?|doctorate|master(?:'s)?|m\.?\s?sc\.?)\b",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    value = match.group(1).lower()
    if value.startswith("ph") or value.startswith("doctor"):
        return "PhD"
    if value.startswith("m"):
        return "Masters"
    return None


# ---------------------------------------------------------------------------
# Applying parsed values to the profile


_ACADEMIC_FIELDS = (
    "degree_level",
    "field_of_study",
    "previous_university",
    "gpa",
    "graduation_year",
    "english_test_score",
)
_RESEARCH_FIELDS = (
    "research_interests",
    "skills",
    "publications",
    "research_experience",
    "preferred_degree",
)
APPLYABLE_FIELDS = ("full_name", *_ACADEMIC_FIELDS, *_RESEARCH_FIELDS)


def applyable_values(parsed: dict | None) -> dict[str, object]:
    """Build the profile values that can be applied from a parsed CV."""

    if not parsed:
        return {}
    education = [item for item in parsed.get("education", []) if item]
    ranked = sorted(
        education,
        key=lambda item: (
            _DEGREE_RANK.get(item.get("degree_level") or "", 0),
            item.get("end_year") or 0,
        ),
        reverse=True,
    )
    highest = ranked[0] if ranked else {}

    english_tests = [
        f"{item['test_type']} {item['score']}"
        for item in parsed.get("test_scores", [])
        if item.get("test_type") in {"TOEFL", "IELTS", "PTE", "Duolingo"} and item.get("score")
    ]
    publications = []
    for item in parsed.get("publications", []):
        title = item.get("title")
        if not title:
            continue
        publications.append(f"{title} ({item['year']})" if item.get("year") else title)

    values: dict[str, object] = {
        "full_name": parsed.get("full_name"),
        "degree_level": highest.get("degree_level"),
        "field_of_study": highest.get("field_of_study"),
        "previous_university": highest.get("institution"),
        "gpa": highest.get("gpa"),
        "graduation_year": parsed.get("graduation_year"),
        "english_test_score": "; ".join(english_tests) or None,
        "research_interests": parsed.get("research_interests"),
        "skills": ", ".join(parsed.get("skills", [])) or None,
        "publications": "; ".join(publications) or None,
        "research_experience": parsed.get("research_experience"),
        "preferred_degree": parsed.get("preferred_degree"),
    }
    return {key: value for key, value in values.items() if value not in (None, "", [], {})}


# ---------------------------------------------------------------------------
# Local file storage


class CVStorage:
    def __init__(self, base: Path) -> None:
        self.base = Path(base)

    def save(self, user_id: UUID, extension: str, content: bytes) -> str:
        key = f"{user_id.hex}/{uuid4().hex}.{extension}"
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        return key

    def path(self, key: str) -> Path:
        path = self._path(key)
        if not path.is_file():
            raise FileNotFoundError(key)
        return path

    def delete(self, key: str | None) -> None:
        if not key:
            return
        try:
            self._path(key).unlink(missing_ok=True)
        except CVValidationError:
            return

    def _path(self, key: str) -> Path:
        base = self.base.resolve()
        path = (base / key).resolve()
        if path != base and base not in path.parents:
            raise CVValidationError("Invalid CV storage location.")
        return path
