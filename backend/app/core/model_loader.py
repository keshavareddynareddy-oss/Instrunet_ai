"""
Model loader for InstruNet
Loads and manages the CNN model and MultiLabelBinarizer
"""

import logging
import os
import pickle
from typing import Optional, Dict, List, Tuple
import numpy as np

logger = logging.getLogger(__name__)

class ModelLoader:
    """CNN Model loader and manager"""

    def __init__(self, model_path: str, mlb_path: str):
        """
        Initialize model loader

        Args:
            model_path: Path to trained model (.h5 file)
            mlb_path: Path to MultiLabelBinarizer pickle file
        """
        self.model_path = model_path
        self.mlb_path = mlb_path
        self.model = None
        self.mlb = None
        self.loaded = False

    def load_model(self):
        """Load model and multilabel binarizer"""
        try:
            # Import TensorFlow/Keras
            from tensorflow.keras.models import load_model

            # Load model
            if os.path.exists(self.model_path):
                self.model = load_model(self.model_path)
                logger.info(f"CNN model loaded: {self.model_path}")
            else:
                logger.error(f"Model file not found: {self.model_path}")
                return False

            # Load MultiLabelBinarizer
            if os.path.exists(self.mlb_path):
                with open(self.mlb_path, 'rb') as f:
                    self.mlb = pickle.load(f)
                logger.info(f"MultiLabelBinarizer loaded: {self.mlb_path}")
            else:
                logger.error(f"MLB file not found: {self.mlb_path}")
                return False

            self.loaded = True
            return True

        except ImportError:
            logger.error("TensorFlow not installed. Install with: pip install tensorflow")
            return False
        except Exception as e:
            logger.error(f"Error loading model: {e}")
            return False

    def predict(self, mel_spectrogram: np.ndarray, threshold: float = 0.5) -> Tuple[List[str], List[float]]:
        """
        Make prediction on mel spectrogram

        Args:
            mel_spectrogram: Mel spectrogram input (1, height, width, channels)
            threshold: Confidence threshold (0-1)

        Returns:
            Tuple of (instruments, confidences)
        """
        if not self.loaded or self.model is None:
            logger.error("Model not loaded")
            return [], []

        try:
            # Ensure proper input shape
            if len(mel_spectrogram.shape) == 3:
                mel_spectrogram = np.expand_dims(mel_spectrogram, axis=0)

            # Run inference
            predictions = self.model.predict(mel_spectrogram, verbose=0)

            # Get classes above threshold
            instruments = []
            confidences = []

            if predictions.shape[-1] > 0:
                for idx, confidence in enumerate(predictions[0]):
                    if confidence >= threshold:
                        if self.mlb and hasattr(self.mlb, 'classes_'):
                            instrument_name = self.mlb.classes_[idx]
                        else:
                            instrument_name = f"Instrument_{idx}"

                        instruments.append(instrument_name)
                        confidences.append(float(confidence))

            # Sort by confidence descending
            sorted_pairs = sorted(zip(instruments, confidences), key=lambda x: x[1], reverse=True)
            if sorted_pairs:
                instruments, confidences = zip(*sorted_pairs)
                instruments, confidences = list(instruments), list(confidences)

            return instruments, confidences

        except Exception as e:
            logger.error(f"Error during prediction: {e}")
            return [], []

    def get_model_info(self) -> Dict:
        """Get model information"""
        if not self.loaded or self.model is None:
            return {"status": "not_loaded"}

        try:
            from tensorflow.keras.models import Model

            info = {
                "status": "loaded",
                "model_name": self.model.name,
                "input_shape": str(self.model.input_shape),
                "output_shape": str(self.model.output_shape),
                "total_layers": len(self.model.layers),
                "total_params": self.model.count_params(),
                "classes": list(self.mlb.classes_) if self.mlb and hasattr(self.mlb, 'classes_') else []
            }
            return info
        except Exception as e:
            logger.error(f"Error getting model info: {e}")
            return {"status": "error", "error": str(e)}

# Global model instance
_model_instance = None

def get_model(model_path: str = None, mlb_path: str = None) -> Optional[ModelLoader]:
    """Get or create model instance"""
    global _model_instance

    if _model_instance is None:
        if model_path is None or mlb_path is None:
            # Default paths relative to backend directory
            backend_dir = os.path.dirname(os.path.dirname(__file__))
            model_path = os.path.join(backend_dir, "model", "instrument_model.h5")
            mlb_path = os.path.join(backend_dir, "model", "mlb.pkl")

        _model_instance = ModelLoader(model_path, mlb_path)
        _model_instance.load_model()

    return _model_instance