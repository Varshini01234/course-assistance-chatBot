# CLIENT HANDOVER DOCUMENTATION

Welcome to the handover package for the **AI Course Material Assistant**. This guide provides default credentials, project structure details, configuration explanations, and troubleshooting steps for a smooth transition.

---

## 1. Default Admin Account & Credentials

For verification and testing purposes, a default account has been pre-configured in the database system.

* **Email:** `demo123@gmail.com`
* **Password:** `Test@12345`
* **Role:** General User / Administrator

---

## 2. Environment Variables Configuration

The application separates concerns between the backend API and frontend client interface. Both directories include a `.env.example` file that must be copied to `.env` and populated:

### Backend Configuration (`backend/.env`)
* `DATABASE_URL`: Connection URL for your PostgreSQL database (e.g. `postgresql://postgres:password@localhost:5432/course_assistant`).
* `SECRET_KEY`: Random 64-character hex string used for JWT authorization signing.
* `OPENAI_API_KEY`: API Key for OpenAI to power vector embeddings and chat features.
* `EMBEDDING_MODEL`: Standardized embedding model (default: `text-embedding-3-small`).
* `CHAT_MODEL`: OpenAI chat model (default: `gpt-4o-mini`).

### Frontend Configuration (`frontend/.env`)
* `VITE_API_URL`: The URL where the backend FastAPI server is listening (default: `http://localhost:8000`).

---

## 3. Project Directory Structure

```text
course-material-assistant/
├── backend/                  # Python FastAPI API Server
│   ├── alembic/              # Database migration version scripts
│   ├── app/                  # Main server codebase (models, schemas, routes)
│   ├── .env.example          # Environment variables template for API
│   ├── Dockerfile            # Multi-stage production container build
│   └── requirements.txt      # Python dependencies list
├── frontend/                 # React (Vite, TypeScript, Tailwind) UI
│   ├── src/                  # Components, layouts, hooks, pages, api hooks
│   ├── .env.example          # Environment variables template for UI
│   ├── index.html            # Main HTML entry point
│   ├── package.json          # Node dependency configuration
│   └── tailwind.config.ts    # Styling theme configuration
├── docker-compose.yml        # Docker Compose configuration file
├── README.md                 # Project guide and running instructions
├── SETUP_DATABASE.md         # Detailed database setup instructions
└── CLIENT_HANDOVER.md        # Handover guide (this file)
```

---

## 4. Troubleshooting Guide

### Issue: "No context found" or Retrieval Failure
* **Cause:** The vector index files (`index.faiss`, `index.pkl`) are missing on disk, or database chunks are out of sync.
* **Resolution:** The backend contains a **Self-Healing Vector Index Rebuilder**. If the FAISS directory is deleted or missing, the system will automatically query the database chunks, rebuild the FAISS index files on disk dynamically, and continue retrieval. Ensure your `OPENAI_API_KEY` is active and correct.

### Issue: PostgreSQL Connection Rejected
* **Cause:** Wrong username/password, or database service is not running.
* **Resolution:** 
  1. Confirm PostgreSQL service is active: `pg_isready` (on Windows, check Services utility).
  2. Verify database `course_assistant` exists by running `CREATE DATABASE course_assistant;` in the PostgreSQL terminal.
  3. Double check the `DATABASE_URL` credentials in `backend/.env`.

### Issue: "Vite dev proxy connection refused" or API errors
* **Cause:** Frontend trying to connect to a different API address or backend is not running.
* **Resolution:** 
  1. Verify the backend is running on `http://localhost:8000`.
  2. Ensure `VITE_API_URL` is set to `http://localhost:8000` in `frontend/.env`.

---

## 5. Contact & Support Information

If you require any assistance with production deployment, scaling, or extending features:
* **Developer Support:** support@example.com
* **Project Documentation:** See [README.md](./README.md)
