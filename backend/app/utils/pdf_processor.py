from typing import List, Tuple


def get_page_count(file_path: str) -> int:
    """Return the number of pages in a PDF file."""
    from pypdf import PdfReader

    reader = PdfReader(file_path)
    return len(reader.pages)


def extract_text_with_pages(file_path: str) -> List[Tuple[int, str]]:
    """
    Extract text from each PDF page.

    Returns:
        List of (page_number, text) tuples (1-indexed, non-empty pages only).
    """
    from pypdf import PdfReader

    reader = PdfReader(file_path)
    pages: List[Tuple[int, str]] = []
    for i, page in enumerate(reader.pages):
        text = page.extract_text() or ""
        text = text.strip()
        if text:
            pages.append((i + 1, text))
    return pages
