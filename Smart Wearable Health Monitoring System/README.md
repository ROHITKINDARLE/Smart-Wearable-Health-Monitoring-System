# 💓 Smart Wearable Health Monitoring System

A full-stack, production-ready health monitoring platform with **real-time data ingestion**, **AES encryption**, **JWT authentication**, **ML anomaly detection**, and a **modern React dashboard**.

## Architecture

```
React Dashboard (Vite)  ←→  Socket.io  ←→  Node.js/Express  ←→  MongoDB
                                                    ↓
                                              Flask ML Service
                                           (Isolation Forest)
```

**Data Flow:**
1. User logs in → gets JWT
2. Frontend sends wearable data via WebSocket every 3 seconds
3. Backend encrypts (AES) → stores ciphertext in MongoDB
4. On fetch → decrypts → sends clean JSON
5. Heart rate sent to ML → anomaly alert pushed back via WebSocket

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite, Recharts, Socket.io-client, React Router |
| Backend | Node.js, Express, Socket.io, JWT, bcrypt, CryptoJS |
| Database | MongoDB (Mongoose ODM) |
| ML Service | Python, Flask, scikit-learn (Isolation Forest) |

---

## Project Structure

```
├── backend/
│   ├── config/db.js            # MongoDB connection
│   ├── middleware/auth.js      # JWT auth middleware
│   ├── models/
│   │   ├── User.js             # User schema (bcrypt hashed password)
│   │   └── WearableData.js     # Encrypted wearable data schema
│   ├── routes/
│   │   ├── auth.js             # POST /auth/signup, /auth/login
│   │   ├── user.js             # GET /user/profile (protected)
│   │   └── data.js             # GET /data, POST /detect-anomaly
│   ├── utils/encryption.js     # AES encrypt/decrypt (CryptoJS)
│   ├── websocket/socketHandler.js  # Socket.io with JWT auth
│   ├── server.js               # Express + HTTP + Socket.io
│   └── simulator.js            # Standalone device simulator
├── ml-service/
│   ├── app.py                  # Flask API (POST /detect-anomaly)
│   ├── train_model.py          # Train Isolation Forest model
│   ├── model.pkl               # Pre-trained model
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── context/AuthContext.jsx
│       ├── services/api.js, socket.js
│       ├── components/
│       │   ├── HeartRateChart.jsx
│       │   ├── StepsChart.jsx
│       │   ├── AnomalyAlert.jsx
│       │   └── ProtectedRoute.jsx
│       ├── pages/
│       │   ├── Login.jsx
│       │   ├── Signup.jsx
│       │   └── Dashboard.jsx
│       ├── App.jsx
│       └── index.css
└── README.md
```

---

## Setup Instructions

### Prerequisites
- **Node.js** 18+
- **Python** 3.9+
- **MongoDB** running on `localhost:27017`

### 1. Backend

```bash
cd backend
npm install
# Copy and configure environment variables
cp .env.example .env
# Start backend server
npm start
```

The server starts at `http://localhost:5000`.

### 2. ML Service

```bash
cd ml-service
pip install -r requirements.txt
# Train the anomaly detection model (only needed once)
python train_model.py
# Start ML service
python app.py
```

The ML service starts at `http://localhost:5001`.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend starts at `http://localhost:5173`.

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/signup` | No | Create account, returns JWT |
| POST | `/auth/login` | No | Login, returns JWT |
| GET | `/user/profile` | JWT | Get user profile |
| GET | `/data` | JWT | Fetch decrypted wearable data |
| POST | `/detect-anomaly` | JWT | Check heart rate anomaly (ML) |
| GET | `/health` | No | Server health check |

### WebSocket Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `wearable-data` | Client → Server | Send `{ heartRate, steps, timestamp }` |
| `data-saved` | Server → Client | Confirmation with decrypted data |
| `new-data` | Server → Client | Broadcast new data to user |
| `anomaly-alert` | Server → Client | Alert if abnormal heart rate detected |

### ML Endpoint

| Method | Endpoint | Input | Output |
|--------|----------|-------|--------|
| POST | `/detect-anomaly` | `{ heartRate: number }` | `{ anomaly: true/false }` |

---

## Usage

1. Open `http://localhost:5173`
2. **Sign up** with email and password
3. Navigate to **Dashboard**
4. Click **"Start Simulator"** to stream live wearable data
5. Watch real-time charts update every 3 seconds
6. **Anomaly alerts** appear for abnormal heart rate readings

### Standalone Simulator

```bash
cd backend
JWT_TOKEN=<your_jwt_token> node simulator.js
```

---

## Security Features

- ✅ Passwords hashed with **bcrypt** (12 salt rounds)
- ✅ JWT authentication on all protected routes
- ✅ **AES encryption** (CryptoJS) — only ciphertext stored in DB
- ✅ Data decrypted only when served to authenticated frontend
- ✅ WebSocket connections authenticated via JWT

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 5000 | Backend server port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/health_monitor` | MongoDB connection |
| `JWT_SECRET` | — | JWT signing secret |
| `ENCRYPTION_KEY` | — | AES encryption key |
| `ML_SERVICE_URL` | `http://localhost:5001` | ML service URL |
