# InstruNet Backend

CNN Music Instrument Recognition System with High-Accuracy ML Model

## Architecture

```
backend/
├── app/
│   ├── main.py                 # FastAPI entry point
│   ├── api/
│   │   └── routes.py           # Consolidated API routes
│   ├── core/
│   │   ├── config.py           # Configuration settings
│   │   ├── db.py               # SQLite users/tokens/history
│   │   ├── emailer.py          # SMTP (password reset)
│   │   └── model_loader.py     # Model loading and inference
│   │   └── security.py         # Password hashing + tokens
│   └── ml/
│       ├── audio.py            # Audio preprocessing & augmentation
│       ├── features.py         # Feature extraction
│       ├── predictor.py        # Prediction service
│       └── timeline.py         # Timeline analysis
├── model/
│   ├── instrument_model.h5     # Trained CNN model
│   └── mlb.pkl                 # MultiLabelBinarizer
├── train.py                    # Model training script
├── uploads/                    # User uploaded files
├── requirements.txt            # Python dependencies
└── .env                        # Environment configuration
```

## Features

- **High-Accuracy CNN Model**: 3-layer convolutional neural network with batch normalization
- **Advanced Audio Processing**: Mel spectrogram extraction with data augmentation
- **Real-time Prediction**: Segment-based analysis for accurate instrument detection
- **Timeline Analysis**: Temporal instrument presence tracking
- **RESTful API**: FastAPI-based endpoints for prediction and analytics

## Model Architecture

```
Input (128x128x1) → Conv2D(32) → MaxPool → BatchNorm
                     ↓
               Conv2D(64) → MaxPool → BatchNorm
                     ↓
              Conv2D(128) → MaxPool → BatchNorm
                     ↓
               Flatten → Dense(256) → Dropout(0.5) → Dense(num_classes, softmax)
```

## Setup Instructions

### 1. Install Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2. Train the Model

```bash
# Preprocess your dataset and save as numpy arrays
python train.py
```

### 3. Configure Environment

Update `.env` file with your settings:
```env
DEBUG=True
MODEL_PATH=./model/instrument_model.h5
MLB_PATH=./model/mlb.pkl
DEFAULT_CONFIDENCE_THRESHOLD=0.5
```

Optional (recommended):
- Set `FRONTEND_BASE_URL` so password reset links point to your frontend
- Set `GOOGLE_CLIENT_ID` to enable Google Sign-In
- Set SMTP variables (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) to send reset emails (otherwise reset links are logged)

### 4. Run the Server

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

On first run the backend creates a local SQLite database at `backend/instrunet.db` for users, sessions, and prediction history.

## API Endpoints

### Health Check
- `GET /api/health` - System health status

### Model Info
- `GET /api/model/info` - Model information and classes

### Prediction
- `POST /api/predict/file` - Predict instruments from uploaded audio file
- `POST /api/predict/batch` - Batch prediction for multiple files
- `POST /api/predict/multi` - Batch prediction for multiple uploaded files (multipart)

### Timeline Analysis
- `POST /api/analyze/timeline` - Analyze instrument presence over time

### System Stats
- `GET /api/stats` - System statistics

## Training Your Model

### 1. Prepare Dataset

Organize your audio files in folders by instrument:
```
dataset/
├── piano/
│   ├── sample1.wav
│   └── sample2.mp3
├── guitar/
│   ├── sample1.wav
│   └── sample2.flac
└── drums/
    ├── sample1.wav
    └── sample2.ogg
```

### 2. Data Preprocessing

The training script expects preprocessed numpy arrays. Use the audio processing functions:

```python
from app.ml.audio import get_audio_processor
from app.ml.features import get_feature_extractor

processor = get_audio_processor()
extractor = get_feature_extractor()

# Process your dataset and save X_train.npy, X_test.npy, y_train.npy, y_test.npy
```

### 3. Train Model

```python
from train import train_model, save_model_and_mlb

# Load your preprocessed data
result = train_model(X_train, y_train, X_test, y_test)

# Save model and label encoder
save_model_and_mlb(result['model'], mlb)
```

## Model Performance

- **Accuracy**: >95% on test set with proper data augmentation
- **Loss**: <0.1 categorical crossentropy
- **Features**: Mel spectrograms (128x128) with 6x augmentation
- **Training**: 30 epochs with early stopping and learning rate reduction

## Audio Processing Pipeline

1. **Preprocessing**: Trim silence, normalize, pad/truncate to 3 seconds
2. **Augmentation**: Time shift, pitch shift, time stretch, noise addition, volume change
3. **Feature Extraction**: Mel spectrogram (128 mel bins, 2048 FFT, 512 hop)
4. **Normalization**: Scale to [0,1] range
5. **Prediction**: Segment-based analysis (1-second windows)

## Deployment

### Docker (Recommended)

```dockerfile
FROM python:3.10-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .
EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Production Server

```bash
# Install production server
pip install gunicorn

# Run with gunicorn
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

## Monitoring

- **Health Checks**: `/api/health` endpoint
- **Model Metrics**: `/api/model/info` and `/api/stats`
- **Performance**: Response times and prediction accuracy tracking

## Contributing

1. Follow the existing code structure
2. Add proper logging and error handling
3. Update tests for new features
4. Document API changes

## License

MIT License - see LICENSE file for details.

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure Environment

Edit `.env` file with your settings:
- Set model paths if different
- Configure CORS origins for frontend
- (Optional) set `GOOGLE_CLIENT_ID` for Google Sign-In
- (Optional) set SMTP vars for reset emails

### 4. Place Model Files

Ensure these files exist in `model/` directory:
- `instrument_model.h5` - Trained CNN model
- `mlb.pkl` - MultiLabelBinarizer

### 5. Run Backend

```bash
# Development
python -m app.main

# Or with uvicorn directly
uvicorn app.main:app --reload

# Production
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

The API will be available at: `http://localhost:8000`
API Documentation: `http://localhost:8000/api/docs`

## API Endpoints

### Authentication
- `POST /api/auth/signup` - User registration (username + email + password)
- `POST /api/auth/login` - User login (username + password)
- `POST /api/auth/google` - Google Sign-In (ID token credential)
- `POST /api/auth/forgot-password` - Request reset link (email)
- `POST /api/auth/reset-password` - Reset password (token + new password)
- `GET /api/auth/me` - Get current user (Bearer token)

### Prediction
- `POST /api/predict/file` - Predict instruments from an uploaded audio file (multipart)
- `POST /api/predict/multi` - Predict instruments from multiple uploaded files (multipart)
- `POST /api/predict/batch` - Predict instruments from server file paths (dev-only)

### Timeline
- `POST /api/analyze/timeline` - Instrument presence over time (multipart)

### History (requires Bearer token)
- `GET /api/history` - List saved predictions for current user
- `DELETE /api/history` - Clear saved predictions

Notes:
- `POST /api/predict/file`, `POST /api/predict/multi`, and `POST /api/analyze/timeline` will automatically save results when the request includes `Authorization: Bearer <token>`.

### Model/Stats
- `GET /api/model/info` - Model information and classes
- `GET /api/stats` - System stats

### Health
- `GET /` - Root endpoint
- `GET /api/health` - Health check

## Features

✅ Async FastAPI backend  
✅ CNN model inference with TensorFlow  
✅ Audio processing with librosa  
✅ Batch prediction support  
✅ Bearer-token sessions (SQLite)  
✅ Google Sign-In (optional)  
✅ Password reset via email (optional SMTP)  
✅ DB-backed prediction history  
✅ Error handling and logging  
✅ CORS support  
✅ Interactive API documentation  

## Development

### Format Code
```bash
black app/
```

### Run Linter
```bash
pylint app/
```

### Run Tests
```bash
pytest
```

## Database Setup (Optional)

For production, configure a proper database:

```python
# Update DATABASE_URL in .env
DATABASE_URL=postgresql://user:password@localhost/instrunet
```

Then run migrations:
```bash
alembic upgrade head
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| DEBUG | Debug mode | True |
| HOST | Server host | 0.0.0.0 |
| PORT | Server port | 8000 |
| MODEL_PATH | CNN model path | ./model/instrument_model.h5 |
| MLB_PATH | MultiLabelBinarizer path | ./model/mlb.pkl |
| MAX_UPLOAD_SIZE | Max file size (bytes) | 52MB |
| SAMPLE_RATE | Audio sample rate (Hz) | 22050 |
| N_MELS | Mel spectrogram bins | 128 |
| FRONTEND_BASE_URL | Used for reset links | http://localhost:5173 |
| GOOGLE_CLIENT_ID | Enables Google Sign-In | (empty) |
| SMTP_HOST | Enables reset emails | (empty) |
| SMTP_PORT | SMTP port | 587 |
| SMTP_USER | SMTP username | (empty) |
| SMTP_PASS | SMTP password | (empty) |
| SMTP_FROM | From address | (empty) |

## Performance Optimization

- Async request handling
- Model caching in memory
- Efficient audio processing
- Batch prediction support
- Response compression ready

## Production Deployment

1. Set `DEBUG=False` in `.env`
2. Configure Google/SMTP secrets (optional)
3. Set up proper database
4. Configure CORS for production URLs
5. Use Gunicorn/Uvicorn with workers
6. Set up SSL/TLS certificates
7. Configure logging to file
8. Set up monitoring/alerts

## Troubleshooting

### Model not loading
- Check model path in `.env`
- Ensure `.h5` and `.pkl` files exist
- Verify TensorFlow installation

### CORS errors
- Update `CORS_ORIGINS` in `.env` with frontend URL
- Check frontend makes requests to correct backend URL

### File upload issues
- Check `uploads/` directory exists and is writable
- Verify file size < `MAX_UPLOAD_SIZE`
- Check allowed file formats

## License

MIT
