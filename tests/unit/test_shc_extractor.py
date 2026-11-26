"""
Unit tests for Soil Health Card Parameter Extractor Service.
"""

import pytest
from unittest.mock import AsyncMock, patch
from src.services.shc_extractor import SoilHealthCardExtractor


def test_sample_extracted_data():
    extractor = SoilHealthCardExtractor()
    sample = extractor.get_sample_extracted_data()
    assert sample["state"] == "Haryana"
    assert sample["district"] == "Gurgaon"
    assert sample["nitrogen"] > 0
    assert sample["phosphorus"] > 0
    assert sample["potassium"] > 0
    assert sample["ph"] == 9.3
    assert len(sample["recommendations"]) > 0


def test_clean_and_parse_json():
    extractor = SoilHealthCardExtractor()

    # Raw JSON
    raw_1 = '{"nitrogen": 120.0, "ph": 7.2}'
    assert extractor._clean_and_parse_json(raw_1) == {"nitrogen": 120.0, "ph": 7.2}

    # Markdown fenced
    raw_2 = '```json\n{"nitrogen": 150.0, "ph": 6.5}\n```'
    assert extractor._clean_and_parse_json(raw_2) == {"nitrogen": 150.0, "ph": 6.5}

    # Surrounding prose
    raw_3 = 'Here is the extracted data:\n{"nitrogen": 130.0, "ph": 6.9}\nHope this helps.'
    assert extractor._clean_and_parse_json(raw_3) == {"nitrogen": 130.0, "ph": 6.9}


@pytest.mark.asyncio
async def test_extract_from_file_offline_fallback():
    extractor = SoilHealthCardExtractor()
    dummy_bytes = b"fake-image-bytes-12345"

    # Should gracefully return fallback data when network is unreachable
    result = await extractor.extract_from_file(dummy_bytes, filename="test_card.jpg")
    assert result is not None
    assert "nitrogen" in result
    assert "ph" in result
    assert result["nitrogen"] > 0
