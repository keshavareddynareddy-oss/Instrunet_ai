"""
Training script for InstruNet CNN model
Trains the instrument recognition model with data augmentation and callbacks
"""

import os
import logging
from typing import List, Optional
import numpy as np

logger = logging.getLogger(__name__)

def create_model(num_classes: int, input_shape: tuple = (128, 128, 1)) -> 'Sequential':
    """
    Create CNN model architecture for instrument recognition

    Args:
        num_classes: Number of instrument classes
        input_shape: Input shape for the model

    Returns:
        Compiled Keras model
    """
    try:
        from tensorflow.keras.models import Sequential
        from tensorflow.keras.layers import Conv2D, MaxPooling2D, Flatten, Dense, Dropout, BatchNormalization
        from tensorflow.keras.optimizers import Adam

        model = Sequential([
            # Layer 1: Conv + Pool
            Conv2D(32, (3, 3), activation='relu', input_shape=input_shape),
            MaxPooling2D((2, 2)),
            BatchNormalization(),

            # Layer 2: Conv + Pool
            Conv2D(64, (3, 3), activation='relu'),
            MaxPooling2D((2, 2)),
            BatchNormalization(),

            # Layer 3: Conv + Pool
            Conv2D(128, (3, 3), activation='relu'),
            MaxPooling2D((2, 2)),
            BatchNormalization(),

            Flatten(),
            Dense(256, activation='relu'),
            Dropout(0.5),
            Dense(num_classes, activation='softmax')
        ])

        # Compile model
        model.compile(
            optimizer=Adam(learning_rate=0.001),
            loss='categorical_crossentropy',
            metrics=['accuracy']
        )

        logger.info(f"Created model with {num_classes} classes and input shape {input_shape}")
        return model

    except ImportError as e:
        logger.error(f"TensorFlow not available: {e}")
        raise

def create_callbacks(model_path: str = "./model/instrument_model.h5"):
    """
    Create training callbacks

    Args:
        model_path: Path to save the best model

    Returns:
        List of Keras callbacks
    """
    try:
        from tensorflow.keras.callbacks import EarlyStopping, ModelCheckpoint, ReduceLROnPlateau

        callbacks = [
            EarlyStopping(
                monitor='val_loss',
                patience=5,
                restore_best_weights=True,
                verbose=1
            ),
            ModelCheckpoint(
                filepath=model_path,
                monitor='val_accuracy',
                save_best_only=True,
                verbose=1
            ),
            ReduceLROnPlateau(
                monitor='val_loss',
                factor=0.5,
                patience=3,
                min_lr=1e-6,
                verbose=1
            )
        ]

        return callbacks

    except ImportError as e:
        logger.error(f"TensorFlow not available: {e}")
        return []

def train_model(X_train: np.ndarray, y_train: np.ndarray,
               X_test: np.ndarray, y_test: np.ndarray,
               epochs: int = 30, batch_size: int = 32) -> Optional[dict]:
    """
    Train the CNN model

    Args:
        X_train: Training features
        y_train: Training labels
        X_test: Test features
        y_test: Test labels
        epochs: Number of training epochs
        batch_size: Batch size

    Returns:
        Training history or None if failed
    """
    try:
        num_classes = y_train.shape[1]

        # Create model
        model = create_model(num_classes, input_shape=X_train.shape[1:])

        # Create callbacks
        callbacks = create_callbacks()

        logger.info(f"Starting training with {X_train.shape[0]} samples, {num_classes} classes")
        logger.info(f"Training shape: {X_train.shape}, Test shape: {X_test.shape}")

        # Train model
        history = model.fit(
            X_train, y_train,
            epochs=epochs,
            batch_size=batch_size,
            validation_data=(X_test, y_test),
            callbacks=callbacks,
            verbose=1
        )

        # Evaluate final model
        test_loss, test_acc = model.evaluate(X_test, y_test, verbose=0)
        logger.info(f"Training completed. Final test accuracy: {test_acc:.2f}")
        logger.info(f"Final test loss: {test_loss:.4f}")
        return {
            'history': history.history,
            'test_accuracy': test_acc,
            'test_loss': test_loss,
            'model': model
        }

    except Exception as e:
        logger.error(f"Error during training: {e}")
        return None

def save_model_and_mlb(model, mlb, model_path: str = "./model/instrument_model.h5",
                      mlb_path: str = "./model/mlb.pkl"):
    """
    Save trained model and MultiLabelBinarizer

    Args:
        model: Trained Keras model
        mlb: MultiLabelBinarizer instance
        model_path: Path to save model
        mlb_path: Path to save MLB
    """
    try:
        import pickle

        # Create model directory
        os.makedirs(os.path.dirname(model_path), exist_ok=True)

        # Save model
        model.save(model_path)
        logger.info(f"Model saved to {model_path}")

        # Save MLB
        with open(mlb_path, 'wb') as f:
            pickle.dump(mlb, f)
        logger.info(f"MultiLabelBinarizer saved to {mlb_path}")

    except Exception as e:
        logger.error(f"Error saving model/MLB: {e}")

def load_training_data(data_path: str) -> Optional[tuple]:
    """
    Load preprocessed training data

    Args:
        data_path: Path to numpy data files

    Returns:
        Tuple of (X_train, X_test, y_train, y_test) or None if failed
    """
    try:
        X_train = np.load(os.path.join(data_path, 'X_train.npy'))
        X_test = np.load(os.path.join(data_path, 'X_test.npy'))
        y_train = np.load(os.path.join(data_path, 'y_train.npy'))
        y_test = np.load(os.path.join(data_path, 'y_test.npy'))

        logger.info(f"Loaded training data: X_train {X_train.shape}, X_test {X_test.shape}")
        return X_train, X_test, y_train, y_test

    except Exception as e:
        logger.error(f"Error loading training data from {data_path}: {e}")
        return None

if __name__ == "__main__":
    # Example usage
    logging.basicConfig(level=logging.INFO)

    # Load training data (you would need to preprocess your dataset first)
    data_path = "./data/processed"
    training_data = load_training_data(data_path)

    if training_data:
        X_train, X_test, y_train, y_test = training_data

        # Train model
        result = train_model(X_train, y_train, X_test, y_test)

        if result:
            # Save model and MLB (you would need to create MLB during preprocessing)
            from sklearn.preprocessing import MultiLabelBinarizer
            # This is just an example - you need to fit MLB with your actual classes
            mlb = MultiLabelBinarizer()
            # mlb.fit(your_classes_list)

            save_model_and_mlb(result['model'], mlb)
    else:
        logger.error("Could not load training data. Please preprocess your dataset first.")