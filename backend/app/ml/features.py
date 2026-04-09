"""
Feature extraction and preprocessing for InstruNet
Handles data preprocessing and feature engineering
"""

import logging
from typing import List, Dict, Any, Optional, Tuple
import numpy as np

logger = logging.getLogger(__name__)

class FeatureExtractor:
    """Feature extraction and preprocessing utilities"""

    def __init__(self):
        """Initialize feature extractor"""
        pass

    def extract_mel_spectrogram(self, audio: np.ndarray, sr: int,
                               n_mels: int = 128, n_fft: int = 2048, hop_length: int = 512) -> Optional[np.ndarray]:
        """
        Extract mel spectrogram from audio

        Args:
            audio: Audio array
            sr: Sample rate
            n_mels: Number of mel bands
            n_fft: FFT window size
            hop_length: Hop length for STFT

        Returns:
            Mel spectrogram array or None if failed
        """
        try:
            import librosa

            # Extract mel spectrogram
            mel_spec = librosa.feature.melspectrogram(
                y=audio,
                sr=sr,
                n_mels=n_mels,
                n_fft=n_fft,
                hop_length=hop_length
            )

            # Convert to log scale (dB)
            mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)

            # Normalize to [0, 1]
            mel_spec_norm = (mel_spec_db - mel_spec_db.min()) / (mel_spec_db.max() - mel_spec_db.min())

            return mel_spec_norm

        except ImportError:
            logger.warning("Librosa not available for mel spectrogram extraction")
            return None
        except Exception as e:
            logger.error(f"Error extracting mel spectrogram: {e}")
            return None

    def preprocess_mel_spectrogram(self, mel_spec: np.ndarray,
                                  target_shape: Tuple[int, int] = (128, 128)) -> Optional[np.ndarray]:
        """
        Preprocess mel spectrogram for model input

        Args:
            mel_spec: Input mel spectrogram
            target_shape: Target shape (height, width)

        Returns:
            Preprocessed mel spectrogram or None if failed
        """
        try:
            # Remove channel dimension if present for processing
            if mel_spec.ndim == 3:
                mel_spec = mel_spec.squeeze(axis=-1)

            # Fix length to target shape
            if mel_spec.shape[1] != target_shape[1]:
                import librosa
                mel_spec = librosa.util.fix_length(mel_spec, size=target_shape[1], axis=1)

            # Ensure proper range [0, 1]
            mel_spec = np.clip(mel_spec, 0.0, 1.0)

            # Add channel dimension back
            mel_spec = np.expand_dims(mel_spec, axis=-1)

            return mel_spec

        except Exception as e:
            logger.error(f"Error preprocessing mel spectrogram: {e}")
            return None

    def extract_audio_features(self, audio: np.ndarray, sr: int) -> Optional[Dict[str, Any]]:
        """
        Extract additional audio features beyond mel spectrogram

        Args:
            audio: Audio array
            sr: Sample rate

        Returns:
            Dict of extracted features or None if failed
        """
        try:
            import librosa

            features = {}

            # MFCCs
            mfccs = librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=13)
            features['mfccs'] = mfccs.mean(axis=1)  # Mean across time

            # Chroma features
            chroma = librosa.feature.chroma_stft(y=audio, sr=sr)
            features['chroma'] = chroma.mean(axis=1)

            # Spectral centroid
            centroid = librosa.feature.spectral_centroid(y=audio, sr=sr)
            features['spectral_centroid'] = centroid.mean()

            # Zero crossing rate
            zcr = librosa.feature.zero_crossing_rate(audio)
            features['zero_crossing_rate'] = zcr.mean()

            # RMS energy
            rms = librosa.feature.rms(y=audio)
            features['rms'] = rms.mean()

            return features

        except ImportError:
            logger.warning("Librosa not available for additional feature extraction")
            return {}
        except Exception as e:
            logger.error(f"Error extracting audio features: {e}")
            return None

    def validate_input(self, mel_spec: np.ndarray) -> bool:
        """
        Validate mel spectrogram input

        Args:
            mel_spec: Input mel spectrogram

        Returns:
            True if valid, False otherwise
        """
        try:
            # Check dimensions
            if mel_spec.ndim not in [2, 3]:
                logger.error(f"Invalid mel spectrogram dimensions: {mel_spec.ndim}")
                return False

            # Check for NaN or infinite values
            if np.any(np.isnan(mel_spec)) or np.any(np.isinf(mel_spec)):
                logger.error("Mel spectrogram contains NaN or infinite values")
                return False

            # Check value range
            if mel_spec.min() < -1.0 or mel_spec.max() > 2.0:
                logger.warning(f"Mel spectrogram values outside expected range: [{mel_spec.min():.3f}, {mel_spec.max():.3f}]")

            return True

        except Exception as e:
            logger.error(f"Error validating input: {e}")
            return False

    def augment_mel_spectrogram(self, mel_spec: np.ndarray,
                               augmentations: List[str] = None) -> List[np.ndarray]:
        """
        Apply data augmentations to mel spectrogram

        Args:
            mel_spec: Input mel spectrogram
            augmentations: List of augmentation types

        Returns:
            List of augmented mel spectrograms
        """
        if augmentations is None:
            augmentations = []

        augmented = [mel_spec.copy()]

        try:
            for aug in augmentations:
                if aug == 'noise':
                    # Add random noise
                    noise = np.random.normal(0, 0.01, mel_spec.shape)
                    augmented.append(np.clip(mel_spec + noise, 0, 1))

                elif aug == 'time_shift':
                    # Time shift
                    shift = np.random.randint(-10, 10)
                    shifted = np.roll(mel_spec, shift, axis=1)
                    augmented.append(shifted)

                elif aug == 'freq_mask':
                    # Frequency masking
                    mask = np.ones_like(mel_spec)
                    f0 = np.random.randint(0, mel_spec.shape[0] // 2)
                    f = np.random.randint(5, 15)
                    mask[f0:f0+f, :] = 0
                    augmented.append(mel_spec * mask)

        except Exception as e:
            logger.error(f"Error applying augmentations: {e}")

        return augmented

# Global extractor instance
_extractor_instance = None

def get_feature_extractor() -> FeatureExtractor:
    """Get or create feature extractor instance"""
    global _extractor_instance

    if _extractor_instance is None:
        _extractor_instance = FeatureExtractor()

    return _extractor_instance