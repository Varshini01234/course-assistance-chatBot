# AI Course Material Assistant — Testing Guide

This guide provides a step-by-step walkthrough to test all features implemented in the **AI Course Material Assistant** platform. 

---

## 📋 Features Implemented

1. **User Authentication**: Account registration, login, token rotation, and protected routes.
2. **Dashboard**: High-level statistics of documents, chats, and recent activity.
3. **PDF Ingestion & Processing**: Automatic metadata parsing, text chunking, and database persistence.
4. **FAISS Vector Indexing**: Generating OpenAI embeddings (`text-embedding-3-small`) and saving a local search index.
5. **RAG Streaming Chat**: Streamed response tokens with verified page-level citations and dialog histories.
6. **AI Study Notes (Summaries)**: Auto-generated summaries segmented into tabbed categories (Overview, Key Concepts, Topics, Takeaways).
7. **Semantic Search**: Embedding-based vector similarity search inside documents.

---

## 🛠️ Step 1: Start the Applications

Make sure your PostgreSQL instance is running, and that the `backend/.env` file has a valid `OPENAI_API_KEY`.

### 1. Start the Backend API Server
Open a terminal in the root directory and run:
```powershell
cd backend
.\venv\Scripts\activate
uvicorn app.main:app --port 8000 --reload
```
You should see uvicorn startup logs confirming:
- `INFO: Database Connected`
- `INFO: Migrations Applied`
- `INFO: Upload Directory Ready`
- `INFO: Application Started`

### 2. Start the Frontend Dev Server
Open another terminal in the root directory and run:
```bash
cd frontend
npm run dev
```
The console will indicate Vite is running and serving on [http://localhost:5173](http://localhost:5173).

---

## 👤 Step 2: Testing User Authentication

1. Open your browser and navigate to [http://localhost:5173/register](http://localhost:5173/register).
2. Register a new user:
   - **Full Name**: `Demo User`
   - **Email**: `demo123@gmail.com`
   - **Password**: `Test@12345`
   - **Confirm Password**: `Test@12345`
3. Click **Create Account**. 
   - *Verification*: You should be automatically logged in and redirected to the **Dashboard**.
4. Test logout by clicking **Logout** in the bottom-left sidebar.
5. Navigate to [http://localhost:5173/login](http://localhost:5173/login) and log back in using your new credentials.
   - *Verification*: Protected routes work; attempting to visit `/dashboard` or `/chat` when logged out redirects to `/login`.

---

## 📄 Step 3: PDF Upload & Background Processing

1. Select **Upload PDF** from the sidebar or click **Upload PDF** in the top navbar.
2. Drag and drop a course PDF (e.g. a syllabus, lecture paper, or guide book) or click the upload zone to browse.
3. Observe the upload progress bar. Once uploaded, navigate to **All Documents**.
4. *Verification*: You will see your document in the list with a status transition:
   - **Pending** -> **Processing** -> **Ready**
   - Wait for the status to turn **Ready** (green checkmark). This indicates:
     1. Text has been chunked page-by-page.
     2. Database chunks are stored in `document_chunks`.
     3. FAISS index has been written to `backend/faiss_indexes/`.
     4. Initial AI summaries have been pre-generated.

---

## 💬 Step 4: AI Chat Workspace (RAG)

1. Under **All Documents**, locate your ready PDF and click the blue **Chat** action button on the far right (or click **AI Chat** in the sidebar and choose the document).
2. Type a question specific to the contents of the PDF (e.g., *"What is the main topic of this course?"* or *"Summarize section X"*).
3. Click **Send** (or press Enter).
4. *Verification*: 
   - The AI's response streams word-by-word into the chat bubble.
   - Immediately below the response, a **Page Citations** section will appear.
   - Click the citation card (e.g., **Page 3**). It should expand inline to show a font-mono quote containing the exact text chunk extracted from that page.
5. Click **New Chat** at the top of the sidebar.
   - *Verification*: You are returned to the selection screen. Select the same document or a new one to verify session listing, history switching, and session deletion in the sidebar.

---

## 📚 Step 5: Reading AI Study Notes (Summaries)

1. Select **AI Study Notes** from the sidebar navigation.
2. Choose your ready PDF document.
3. *Verification*: 
   - You should see a tabbed panel displaying the structured study notes.
   - Click through the tabs: **Overview**, **Key Concepts**, **Important Topics**, and **Main Takeaways**.
   - Verify they render as clean, readable Markdown blocks.
4. Click **Regenerate Notes** in the top right.
   - *Verification*: The button turns into a loading spinner, triggers background regeneration, and updates the tabs with new content once complete.

---

## 🔍 Step 6: Conceptual Document Search

1. Select **Document Search** from the sidebar navigation.
2. Choose your ready PDF document.
3. Input a concept or definition query (e.g., *"inheritance"*, *"grading schema"*, or *"final exam"*) and click **Search**.
4. *Verification*:
   - The search results list matched text cards sorted by AI semantic matching.
   - Each card displays the original Page Number and a preview paragraph.
5. Click **Open in Chat** in the top right banner.
   - *Verification*: It seamlessly redirects you back to your active chat session for that PDF.
