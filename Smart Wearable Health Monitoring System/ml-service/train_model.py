"""
Train an Isolation Forest model for heart rate anomaly detection using real dataset from MongoDB.
Uses tighter contamination to reduce false positives in the 50-120 bpm range.
"""

import os
import json
import base64
import hashlib
import numpy as np
import joblib
from sklearn.ensemble import IsolationForest
from pymongo import MongoClient
from Crypto.Cipher import AES

# AES settings
ENCRYPTION_KEY = os.environ.get('ENCRYPTION_KEY', 'my_aes_encryption_secret_32chars!')

def evp_bytestokey(password_bytes, salt, key_len, iv_len):
    """Derive key and IV from password and salt using md5, matching CryptoJS default."""
    d = d_i = b''
    while len(d) < key_len + iv_len:
        d_i = hashlib.md5(d_i + password_bytes + salt).digest()
        d += d_i
    key = d[:key_len]
    iv = d[key_len:key_len+iv_len]
    return key, iv

def decrypt_data(ciphertext_b64):
    """Decrypt CryptoJS AES ciphertext."""
    try:
        data = base64.b64decode(ciphertext_b64)
        if data[:8] != b'Salted__':
            raise ValueError("Invalid CryptoJS ciphertext (missing Salted__ prefix)")
        salt = data[8:16]
        ciphertext = data[16:]
        
        password_bytes = ENCRYPTION_KEY.encode('utf-8')
        key, iv = evp_bytestokey(password_bytes, salt, 32, 16)
        
        cipher = AES.new(key, AES.MODE_CBC, iv)
        decrypted_padded = cipher.decrypt(ciphertext)
        
        # PKCS7 unpad
        padding_len = decrypted_padded[-1]
        decrypted = decrypted_padded[:-padding_len].decode('utf-8')
        return json.loads(decrypted)
    except Exception as e:
        print(f"Decryption error: {e}")
        return None

def fetch_real_data():
    """Fetch and decrypt recent wearable data from MongoDB."""
    mongo_uri = os.environ.get('MONGO_URI', 'mongodb://127.0.0.1:27017/health_monitor')
    
    try:
        client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
        db = client.get_database() # Uses the DB from URI, or default to health_monitor
        collection = db['wearabledatas']
        
        # Fetch last 1000 records
        cursor = collection.find().sort('timestamp', -1).limit(1000)
        records = list(cursor)
        
        heart_rates = []
        for record in records:
            if 'encryptedData' in record:
                decrypted = decrypt_data(record['encryptedData'])
                if decrypted and 'heartRate' in decrypted:
                    hr = float(decrypted['heartRate'])
                    heart_rates.append([hr])
        
        return np.array(heart_rates)
    except Exception as e:
        print(f"Error fetching data from MongoDB: {e}")
        return np.array([])
    
def generate_synthetic_data(n_samples=10000):
    """Generate synthetic normal heart rate data (fallback)."""
    np.random.seed(42)
    # Normal resting heart rate: mean ~75, std ~12
    # Include some exercise range (up to 110)
    resting_hr = np.random.normal(loc=75, scale=12, size=int(n_samples * 0.7))
    active_hr = np.random.normal(loc=95, scale=10, size=int(n_samples * 0.3))
    normal_hr = np.concatenate([resting_hr, active_hr])
    # Clip to realistic normal range
    normal_hr = np.clip(normal_hr, 48, 125)
    return normal_hr.reshape(-1, 1)

def train_model():
    """Train Isolation Forest and save model."""
    print("📊 Fetching historical data from MongoDB...")
    X_train = fetch_real_data()
    
    if X_train.shape[0] < 50:
        print(f"⚠️ Not enough real data ({X_train.shape[0]} samples). Falling back to synthetic data...")
        X_train = generate_synthetic_data()
    else:
        print(f"✅ Found {X_train.shape[0]} real data samples.")
    
    print(f"📈 Training Isolation Forest on {len(X_train)} samples...")
    model = IsolationForest(
        n_estimators=200,
        contamination=0.03,  # Between 0.02 and 0.05
        random_state=42,
        max_samples='auto',
    )
    model.fit(X_train)
    
    # Save model
    model_path = os.path.join(os.path.dirname(__file__), 'model.pkl')
    joblib.dump(model, model_path)
    print("✅ Model saved to model.pkl")
    
    # Test with example values
    test_values = np.array([[72], [80], [96], [98], [110], [120], [35], [180], [55], [200], [90], [25], [130], [45]])
    predictions = model.predict(test_values)
    scores = model.decision_function(test_values)
    
    print("\n📋 Test predictions:")
    for val, pred, score in zip(test_values.flatten(), predictions, scores):
        status = "✅ Normal" if pred == 1 else "🚨 Anomaly"
        print(f"   HR: {val:>3.0f} bpm → {status}  (score: {score:.3f})")
    
    return model

if __name__ == '__main__':
    train_model()
