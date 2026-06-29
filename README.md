# 🎓 AI Course Material Assistant

> Upload Course Material. Chat With Knowledge. Learn Faster.

A production-quality full-stack AI application that lets you upload PDF course materials and interact with them through an AI-powered chat system built on **Retrieval-Augmented Generation (RAG)**.

---

## ✨ Features

* **User Authentication:** Registration, login, and token-based authentication (JWT access + refresh tokens).
* **Interactive Dashboard:** Tracks total uploaded documents, chats, questions asked, and study progress.
* **Document Management:** Upload PDFs (drag-and-drop with progress bars), view document lists, statuses, page details, and delete files with database cascading cleanup.
* **AI-Powered Chat:** Stream interactive chat messages and receive precise conceptual answers derived from document contexts.
* **AI Study Notes:** Automatically generate study guides structured into Overview, Key Concepts, Important Topics, and Main Takeaways tabs.
* **Semantic Document Search:** Conceptual semantic vector queries matching excerpts inside your PDFs using OpenAI embeddings.
* **Source Citations:** Page numbers and contextual excerpt references are integrated with chat messages.
* **Self-Healing Search Index:** Automatic detection and rebuilding of missing FAISS vector files on disk using DB chunks.
* **Polished Dark Mode Theme:** Instant and cohesive styling toggles across all pages (Dashboard, Documents, Profile, Search, and summaries).

---

## 🛠 Tech Stack

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v6, React Query v5, Zustand, Lucide Icons.
* **Backend:** FastAPI (Python 3.11+), SQLAlchemy, Alembic, PostgreSQL, LangChain, FAISS Vector Store, OpenAI API.
* **Containerization:** Docker & Docker Compose.

---

## ⚙️ Environment Variables Configuration

Before running the application, copy the example files to `.env` and fill in your keys.

### Backend Environment Setup (`backend/.env`)
Create a `.env` file in the `backend/` directory:
```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/course_assistant
SECRET_KEY=your_secret_key
OPENAI_API_KEY=your_openai_api_key
EMBEDDING_MODEL=text-embedding-3-small
CHAT_MODEL=gpt-4o-mini
```
* **DATABASE_URL:** PostgreSQL database connection string.
* **SECRET_KEY:** Random secret key for JWT session tokens.
* **OPENAI_API_KEY:** Your OpenAI developer platform API key.
* **EMBEDDING_MODEL:** Standardized embedding model (`text-embedding-3-small`).
* **CHAT_MODEL:** Chat model selection (`gpt-4o-mini`).

### Frontend Environment Setup (`frontend/.env`)
Create a `.env` file in the `frontend/` directory:
```env
VITE_API_URL=http://localhost:8000
```
* **VITE_API_URL:** The URL of the FastAPI backend server.

---

## 🚀 Local Installation & Setup

### Prerequisites
* Python 3.11+
* Node.js 18+
* PostgreSQL 14+

### 1. Database Setup
Please refer to [SETUP_DATABASE.md](./SETUP_DATABASE.md) for full instructions on setting up and migrating your PostgreSQL database instance.

### 2. Run the Backend API
Navigate to the `backend/` directory:
```bash
cd backend

# Create a virtual environment
python -m venv venv

# Activate the virtual environment
# On Windows PowerShell:
.\venv\Scripts\Activate.ps1
# On macOS/Linux:
source venv/bin/activate

# Install backend dependencies
pip install -r requirements.txt

# Run migrations to update database schema
alembic upgrade head

# Start backend server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
* Backend will be available at: **http://localhost:8000**
* Interactive API documentation: **http://localhost:8000/docs**

### 3. Run the Frontend UI
Navigate to the `frontend/` directory:
```bash
cd ../frontend

# Install node dependencies
npm install

# Start the local React server
npm run dev
```
* Frontend client will be available at: **http://localhost:5173**

---

## 🐳 Running with Docker

You can launch the entire stack (PostgreSQL, Backend, Frontend) with a single command using Docker Compose:

1. Copy `backend/.env.example` to `backend/.env` and insert your active `OPENAI_API_KEY`.
2. Start the Docker containers:
   ```bash
   docker-compose up --build
   ```
3. The frontend interface will be active at: **http://localhost** (port 80).
4. The backend server will be active at: **http://localhost:8000**.

---

## 🔒 Security Features
* **bcrypt** password hashing for secure credentials storage.
* Short-lived JWT access tokens with long-lived refresh tokens (using rotation verification).
* Protected API endpoints with dependency verification.
* File type extension and header verification for uploaded PDFs.
