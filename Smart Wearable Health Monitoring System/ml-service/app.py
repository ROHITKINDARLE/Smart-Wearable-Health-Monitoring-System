"""
ML Anomaly Detection Microservice
Flask API with Isolation Forest model for heart rate anomaly detection.

Run: python app.py
Endpoint: POST /detect-anomaly
"""

import os
import numpy as np
import joblib
import traceback
from flask import Flask, request, jsonify
from flask_cors import CORS

import train_model  # Import our new trainer module

app = Flask(__name__)
CORS(app)

# Load model at startup
MODEL_PATH = os.path.join(os.path.dirname(__file__), 'model.pkl')
model = None

def load_model():
    """Load the trained Isolation Forest model."""
    global model
    if os.path.exists(MODEL_PATH):
        try:
            model = joblib.load(MODEL_PATH)
            print("✅ ML Model loaded successfully")
        except Exception as e:
            print(f"⚠️ Error loading model: {e}")
            model = None
    else:
        print("⚠️ Model not found. Run 'python train_model.py' first.")
        print("   Using fallback threshold-based detection.")

@app.route('/detect-anomaly', methods=['POST'])
def detect_anomaly():
    """Detect anomaly in heart rate data."""
    try:
        data = request.get_json()
        
        if not data or 'heartRate' not in data:
            return jsonify({'error': 'heartRate is required'}), 400
        
        heart_rate = float(data['heartRate'])
        
        is_anomaly = False
        
        # Hard threshold check: requested as HR > 120 OR HR < 50
        if heart_rate > 120 or heart_rate < 50:
            is_anomaly = True
            
        elif model is not None:
            # Use Isolation Forest prediction
            prediction = model.predict(np.array([[heart_rate]]))[0]
            if prediction == -1:  # -1 = anomaly, 1 = normal
                is_anomaly = True
        
        return jsonify({
            'anomaly': bool(is_anomaly),
            'heartRate': heart_rate,
            'confidence': 'ml-model' if model is not None else 'threshold-fallback',
        })
    
    except ValueError:
        return jsonify({'error': 'Invalid heartRate value'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/retrain-model', methods=['POST'])
def retrain_model_endpoint():
    """Endpoint to trigger retraining of the model with latest MongoDB data."""
    global model
    try:
        print("🔄 Retraining requested via API...")
        # Train and get the new model instance
        new_model = train_model.train_model()
        model = new_model
        return jsonify({
            'status': 'success',
            'message': 'Model successfully retrained with real DB data and reloaded.'
        })
    except Exception as e:
        print(f"❌ Retraining failed: {traceback.format_exc()}")
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint."""
    return jsonify({
        'status': 'ok',
        'model_loaded': model is not None,
    })

if __name__ == '__main__':
    load_model()
    port = int(os.environ.get('PORT', 5001))
    print(f"🧠 ML Service running on http://localhost:{port}")
    app.run(host='0.0.0.0', port=port, debug=False)
