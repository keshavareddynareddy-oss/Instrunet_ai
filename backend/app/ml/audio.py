"""
Audio processing utilities for InstruNet
Handles audio file loading, preprocessing, and feature extraction
"""

import logging
import os
from typing import Optional, Tuple, Union, Dict, List
import numpy as np

logger = logging.getLogger(__name__)

class AudioProcessor:
    """Audio processing and feature extraction"""

    def __init__(self, sample_rate: int = 22050, duration: float = 3.0):
        """
        Initialize audio processor

        Args:
            sample_rate: Target sample rate for audio
            duration: Target duration in seconds
        """
        self.sample_rate = sample_rate
        self.duration = duration
        self.target_length = int(sample_rate * duration)

        # Check if librosa is available
        try:
            import librosa
            self.librosa = librosa
        except ImportError:
            logger.error("Librosa not installed. Install with: pip install librosa")
            self.librosa = None

    def preprocess_audio(self, file_path: str, target_sr: int = 22050, duration: float = 3.0) -> Optional[Tuple[np.ndarray, int]]:
        """
        Preprocess audio file with trimming, normalization, and padding

        Args:
            file_path: Path to audio file
            target_sr: Target sample rate
            duration: Target duration in seconds

        Returns:
            Tuple of (processed_audio, sample_rate) or None if failed
        """
        if not os.path.exists(file_path):
            logger.error(f"Audio file not found: {file_path}")
            return None

        if self.librosa is None:
            logger.error("Librosa not available")
            return None

        try:
            # Load audio
            audio, sr = self.librosa.load(file_path, sr=target_sr, mono=True)

            # Trim silence
            audio, _ = self.librosa.effects.trim(audio)

            # Normalize
            audio = self.librosa.util.normalize(audio)

            # Pad or truncate to target length
            max_len = int(target_sr * duration)
            if len(audio) < max_len:
                audio = np.pad(audio, (0, max_len - len(audio)))
            else:
                audio = audio[:max_len]

            logger.info(f"Audio preprocessed: {file_path}, shape: {audio.shape}")
            return audio, sr

        except Exception as e:
            logger.error(f"Error preprocessing audio {file_path}: {e}")
            return None

    def extract_mel_spectrogram(self, audio: np.ndarray, n_mels: int = 128,
                               n_fft: int = 2048, hop_length: int = 512) -> Optional[np.ndarray]:
        """
        Extract mel spectrogram from audio

        Args:
            audio: Audio array
            n_mels: Number of mel bands
            n_fft: FFT window size
            hop_length: Hop length for STFT

        Returns:
            Mel spectrogram array or None if failed
        """
        if self.librosa is None:
            logger.error("Librosa not available")
            return None

        try:
            # Extract mel spectrogram
            mel_spec = self.librosa.feature.melspectrogram(
                y=audio,
                sr=self.sample_rate,
                n_mels=n_mels,
                n_fft=n_fft,
                hop_length=hop_length
            )

            # Convert to log scale (dB)
            mel_spec_db = self.librosa.power_to_db(mel_spec, ref=np.max)

            # Normalize to [0, 1]
            mel_spec_norm = (mel_spec_db - mel_spec_db.min()) / (mel_spec_db.max() - mel_spec_db.min())

            # Add channel dimension for CNN input (height, width, channels)
            mel_spec_norm = np.expand_dims(mel_spec_norm, axis=-1)

            logger.info(f"Mel spectrogram extracted: shape {mel_spec_norm.shape}")
            return mel_spec_norm

        except Exception as e:
            logger.error(f"Error extracting mel spectrogram: {e}")
            return None

    def process_file(self, file_path: str) -> Optional[np.ndarray]:
        """
        Process audio file to mel spectrogram

        Args:
            file_path: Path to audio file

        Returns:
            Mel spectrogram ready for model input or None if failed
        """
        # Preprocess audio
        audio_data = self.preprocess_audio(file_path, self.sample_rate, self.duration)
        if audio_data is None:
            return None

        audio, _ = audio_data

        # Extract features
        mel_spec = self.extract_mel_spectrogram(audio)
        return mel_spec

    def augment_audio(self, audio: np.ndarray, sr: int) -> List[np.ndarray]:
        """
        Apply data augmentation to audio

        Args:
            audio: Input audio array
            sr: Sample rate

        Returns:
            List of augmented audio arrays
        """
        if self.librosa is None:
            logger.error("Librosa not available for augmentation")
            return [audio]

        try:
            augmented = []

            # Original
            augmented.append(audio)

            # Time shift
            augmented.append(np.roll(audio, int(0.2 * sr)))

            # Pitch shift
            augmented.append(self.librosa.effects.pitch_shift(audio, sr=sr, n_steps=2))

            # Time stretch
            augmented.append(self.librosa.effects.time_stretch(audio, rate=1.2))

            # Add noise
            augmented.append(audio + 0.005*np.random.randn(len(audio)))

            # Volume change
            augmented.append(audio * 1.2)

            return augmented

        except Exception as e:
            logger.error(f"Error augmenting audio: {e}")
            return [audio]

# Global processor instance
_processor_instance = None

def get_audio_processor(sample_rate: int = 22050, duration: float = 3.0) -> Optional[AudioProcessor]:
    """Get or create audio processor instance"""
    global _processor_instance

    if _processor_instance is None:
        _processor_instance = AudioProcessor(sample_rate, duration)

    return _processor_instance