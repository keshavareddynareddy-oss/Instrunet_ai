"""
Prediction service for InstruNet
Handles instrument prediction and result formatting
"""

import logging
from typing import List, Dict, Any, Optional, Tuple
import time
from datetime import datetime
import numpy as np

logger = logging.getLogger(__name__)

class InstrumentPredictor:
    """Instrument prediction service"""

    def __init__(self, model_loader, audio_processor, feature_extractor):
        """
        Initialize predictor

        Args:
            model_loader: ModelLoader instance
            audio_processor: AudioProcessor instance
            feature_extractor: FeatureExtractor instance
        """
        self.model_loader = model_loader
        self.audio_processor = audio_processor
        self.feature_extractor = feature_extractor

    def predict_file(self, file_path: str, threshold: float = 0.5) -> Optional[Dict[str, Any]]:
        """
        Predict instruments from audio file

        Args:
            file_path: Path to audio file
            threshold: Confidence threshold

        Returns:
            Prediction result dict or None if failed
        """
        start_time = time.time()

        try:
            # Process audio file
            audio_data = self.audio_processor.preprocess_audio(file_path)
            if audio_data is None:
                return None

            audio, sr = audio_data

            # Create segments for prediction (1 second each)
            segments = []
            segment_duration = 1.0  # 1 second segments
            segment_samples = int(sr * segment_duration)

            for i in range(0, len(audio), segment_samples):
                segment = audio[i:i+segment_samples]
                if len(segment) == segment_samples:
                    # Extract mel spectrogram for segment
                    mel_spec = self.feature_extractor.extract_mel_spectrogram(segment, sr)
                    if mel_spec is not None:
                        # Preprocess for model
                        processed_spec = self.feature_extractor.preprocess_mel_spectrogram(mel_spec)
                        if processed_spec is not None:
                            segments.append(processed_spec)

            if not segments:
                return None

            # Stack segments
            segments_array = np.array(segments)

            # Make predictions on all segments
            predictions = self.model_loader.model.predict(segments_array, verbose=0)

            # Average predictions across segments
            avg_predictions = np.mean(predictions, axis=0)

            # Get instruments above threshold from averaged predictions
            instruments = []
            confidences = []

            if self.model_loader.mlb and hasattr(self.model_loader.mlb, 'classes_'):
                for idx, confidence in enumerate(avg_predictions):
                    if confidence >= threshold:
                        instrument_name = self.model_loader.mlb.classes_[idx]
                        instruments.append(instrument_name)
                        confidences.append(float(confidence))
            else:
                # Fallback if MLB not available
                for idx, confidence in enumerate(avg_predictions):
                    if confidence >= threshold:
                        instruments.append(f"Instrument_{idx}")
                        confidences.append(float(confidence))

            # Sort by confidence descending
            sorted_pairs = sorted(zip(instruments, confidences), key=lambda x: x[1], reverse=True)
            if sorted_pairs:
                instruments, confidences = zip(*sorted_pairs)
                instruments, confidences = list(instruments), list(confidences)

            # Calculate processing time
            processing_time = time.time() - start_time

            # Format result
            result = {
                "filename": file_path.split("/")[-1].split("\\")[-1],
                "instruments": instruments,
                "confidences": confidences,
                "top_instrument": instruments[0] if instruments else None,
                "top_confidence": confidences[0] if confidences else None,
                "num_instruments": len(instruments),
                "threshold": threshold,
                "processing_time": round(processing_time, 3),
                "timestamp": datetime.now().isoformat(),
                "status": "success",
                "segments_analyzed": len(segments)
            }

            logger.info(f"Prediction completed for {file_path}: {len(instruments)} instruments detected from {len(segments)} segments")
            return result

        except Exception as e:
            logger.error(f"Error predicting file {file_path}: {e}")
            return {
                "filename": file_path.split("/")[-1].split("\\")[-1],
                "error": str(e),
                "status": "error",
                "processing_time": round(time.time() - start_time, 3),
                "timestamp": datetime.now().isoformat()
            }

    def predict_batch(self, file_paths: List[str], threshold: float = 0.5) -> List[Dict[str, Any]]:
        """
        Predict instruments from multiple audio files

        Args:
            file_paths: List of audio file paths
            threshold: Confidence threshold

        Returns:
            List of prediction results
        """
        results = []

        for file_path in file_paths:
            result = self.predict_file(file_path, threshold)
            if result:
                results.append(result)
            else:
                # Add error result for failed files
                results.append({
                    "filename": file_path.split("/")[-1].split("\\")[-1],
                    "error": "Failed to process file",
                    "status": "error",
                    "timestamp": datetime.now().isoformat()
                })

        return results

    def get_prediction_stats(self, results: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Calculate prediction statistics

        Args:
            results: List of prediction results

        Returns:
            Statistics dict
        """
        if not results:
            return {}

        successful = [r for r in results if r.get("status") == "success"]
        total_files = len(results)
        successful_files = len(successful)

        # Instrument frequency
        instrument_counts = {}
        confidence_sum = 0
        confidence_count = 0

        for result in successful:
            instruments = result.get("instruments", [])
            confidences = result.get("confidences", [])

            for instrument in instruments:
                instrument_counts[instrument] = instrument_counts.get(instrument, 0) + 1

            confidence_sum += sum(confidences)
            confidence_count += len(confidences)

        avg_confidence = confidence_sum / confidence_count if confidence_count > 0 else 0

        # Processing time stats
        processing_times = [r.get("processing_time", 0) for r in successful]
        avg_processing_time = sum(processing_times) / len(processing_times) if processing_times else 0

        return {
            "total_files": total_files,
            "successful_files": successful_files,
            "success_rate": successful_files / total_files if total_files > 0 else 0,
            "total_predictions": sum(len(r.get("instruments", [])) for r in successful),
            "unique_instruments": len(instrument_counts),
            "instrument_frequency": instrument_counts,
            "avg_confidence": round(avg_confidence, 3),
            "avg_processing_time": round(avg_processing_time, 3),
            "most_common_instrument": max(instrument_counts, key=instrument_counts.get) if instrument_counts else None
        }

# Global predictor instance
_predictor_instance = None

def get_predictor(model_loader=None, audio_processor=None, feature_extractor=None) -> Optional[InstrumentPredictor]:
    """Get or create predictor instance"""
    global _predictor_instance

    if _predictor_instance is None:
        if model_loader is None or audio_processor is None or feature_extractor is None:
            # Import and create instances
            from app.core.model_loader import get_model
            from app.ml.audio import get_audio_processor
            from app.ml.features import get_feature_extractor

            model_loader = get_model()
            audio_processor = get_audio_processor()
            feature_extractor = get_feature_extractor()

        _predictor_instance = InstrumentPredictor(model_loader, audio_processor, feature_extractor)

    return _predictor_instance
