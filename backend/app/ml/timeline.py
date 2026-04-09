"""
Timeline analysis for InstruNet
Handles temporal analysis of instruments in audio files
"""

import logging
from typing import List, Dict, Any, Optional, Tuple
import numpy as np

logger = logging.getLogger(__name__)

class TimelineAnalyzer:
    """Timeline analysis for instrument detection over time"""

    def __init__(self, model_loader, audio_processor, feature_extractor,
                 window_size: float = 1.0, hop_size: float = 0.5):
        """
        Initialize timeline analyzer

        Args:
            model_loader: ModelLoader instance
            audio_processor: AudioProcessor instance
            feature_extractor: FeatureExtractor instance
            window_size: Analysis window size in seconds
            hop_size: Hop size between windows in seconds
        """
        self.model_loader = model_loader
        self.audio_processor = audio_processor
        self.feature_extractor = feature_extractor
        self.window_size = window_size
        self.hop_size = hop_size

    def analyze_timeline(self, file_path: str, threshold: float = 0.3) -> Optional[Dict[str, Any]]:
        """
        Analyze instrument presence over time

        Args:
            file_path: Path to audio file
            threshold: Confidence threshold

        Returns:
            Timeline analysis result or None if failed
        """
        try:
            # Load full audio
            audio_data = self.audio_processor.preprocess_audio(file_path)
            if audio_data is None:
                return None

            audio, sr = audio_data
            duration = len(audio) / sr

            # Analyze in segments
            timeline = []
            current_time = 0.0
            segment_duration = self.hop_size
            segment_samples = int(segment_duration * sr)

            for i in range(0, len(audio), segment_samples):
                segment = audio[i:i+segment_samples]
                if len(segment) == segment_samples:
                    # Extract mel spectrogram
                    mel_spec = self.feature_extractor.extract_mel_spectrogram(segment, sr)
                    if mel_spec is not None:
                        # Preprocess
                        processed_spec = self.feature_extractor.preprocess_mel_spectrogram(mel_spec)
                        if processed_spec is not None:
                            # Predict
                            instruments, confidences = self.model_loader.predict(processed_spec, threshold)

                            # Add to timeline
                            timeline_entry = {
                                "time": round(current_time, 2),
                                "instruments": instruments,
                                "confidences": [round(c, 3) for c in confidences]
                            }
                            timeline.append(timeline_entry)

                current_time += segment_duration

            # Calculate instrument presence statistics
            instrument_presence = self._calculate_presence_stats(timeline)

            result = {
                "filename": file_path.split("/")[-1].split("\\")[-1],
                "duration": round(duration, 2),
                "window_size": self.window_size,
                "hop_size": self.hop_size,
                "timeline": timeline,
                "instrument_presence": instrument_presence,
                "total_windows": len(timeline),
                "status": "success"
            }

            logger.info(f"Timeline analysis completed for {file_path}: {len(timeline)} windows analyzed")
            return result

            # Calculate instrument presence statistics
            instrument_presence = self._calculate_presence_stats(timeline)

            result = {
                "filename": file_path.split("/")[-1].split("\\")[-1],
                "duration": round(duration, 2),
                "window_size": self.window_size,
                "hop_size": self.hop_size,
                "timeline": timeline,
                "instrument_presence": instrument_presence,
                "total_windows": len(timeline),
                "status": "success"
            }

            logger.info(f"Timeline analysis completed for {file_path}: {len(timeline)} windows analyzed")
            return result

        except Exception as e:
            logger.error(f"Error analyzing timeline for {file_path}: {e}")
            return {
                "filename": file_path.split("/")[-1].split("\\")[-1],
                "error": str(e),
                "status": "error"
            }

    def _calculate_presence_stats(self, timeline: List[Dict]) -> Dict[str, Any]:
        """
        Calculate instrument presence statistics from timeline

        Args:
            timeline: Timeline data

        Returns:
            Presence statistics
        """
        if not timeline:
            return {}

        # Collect all instruments and their presence
        instrument_stats = {}
        total_windows = len(timeline)

        for entry in timeline:
            instruments = entry.get("instruments", [])
            confidences = entry.get("confidences", [])

            for i, instrument in enumerate(instruments):
                if instrument not in instrument_stats:
                    instrument_stats[instrument] = {
                        "presence_count": 0,
                        "total_confidence": 0,
                        "max_confidence": 0,
                        "avg_confidence": 0,
                        "presence_ratio": 0
                    }

                confidence = confidences[i] if i < len(confidences) else 0
                stats = instrument_stats[instrument]

                stats["presence_count"] += 1
                stats["total_confidence"] += confidence
                stats["max_confidence"] = max(stats["max_confidence"], confidence)

        # Calculate derived stats
        for instrument, stats in instrument_stats.items():
            if stats["presence_count"] > 0:
                stats["avg_confidence"] = round(stats["total_confidence"] / stats["presence_count"], 3)
                stats["presence_ratio"] = round(stats["presence_count"] / total_windows, 3)
            stats["total_confidence"] = round(stats["total_confidence"], 3)
            stats["max_confidence"] = round(stats["max_confidence"], 3)

        return instrument_stats

    def detect_instrument_changes(self, timeline: List[Dict],
                                min_gap: float = 2.0) -> List[Dict[str, Any]]:
        """
        Detect instrument appearance/disappearance events

        Args:
            timeline: Timeline data
            min_gap: Minimum gap between events in seconds

        Returns:
            List of change events
        """
        if not timeline:
            return []

        events = []
        previous_instruments = set()
        last_event_time = -min_gap

        for entry in timeline:
            current_time = entry["time"]
            current_instruments = set(entry.get("instruments", []))

            # Check for changes
            appeared = current_instruments - previous_instruments
            disappeared = previous_instruments - current_instruments

            # Only record events if enough time has passed
            if (appeared or disappeared) and (current_time - last_event_time) >= min_gap:
                event = {
                    "time": current_time,
                    "appeared": list(appeared),
                    "disappeared": list(disappeared),
                    "active_instruments": list(current_instruments)
                }
                events.append(event)
                last_event_time = current_time

            previous_instruments = current_instruments

        return events

# Global analyzer instance
_analyzer_instance = None

def get_timeline_analyzer(model_loader=None, audio_processor=None, feature_extractor=None,
                         window_size: float = 1.0, hop_size: float = 0.5) -> Optional[TimelineAnalyzer]:
    """Get or create timeline analyzer instance"""
    global _analyzer_instance

    if _analyzer_instance is None:
        if model_loader is None or audio_processor is None or feature_extractor is None:
            # Import and create instances
            from app.core.model_loader import get_model
            from app.ml.audio import get_audio_processor
            from app.ml.features import get_feature_extractor

            model_loader = get_model()
            audio_processor = get_audio_processor()
            feature_extractor = get_feature_extractor()

        _analyzer_instance = TimelineAnalyzer(
            model_loader, audio_processor, feature_extractor,
            window_size, hop_size
        )

    return _analyzer_instance