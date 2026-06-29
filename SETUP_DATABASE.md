# SETUP DATABASE - PostgreSQL Configuration Guide

Follow these steps to install, configure, and run database migrations for the AI Course Material Assistant.

---

## 1. Install PostgreSQL

If you do not already have PostgreSQL installed on your system:

* **Windows:** Download and run the installer from the [PostgreSQL Official Website](https://www.postgresql.org/download/windows/). Follow the prompts and configure a password for the default `postgres` user (e.g., `password`).
* **macOS:** Install via Homebrew:
  ```bash
  brew install postgresql@16
  brew services start postgresql@16
  ```
* **Linux (Ubuntu/Debian):** Install using package manager:
  ```bash
  sudo apt update
  sudo apt install postgresql postgresql-contrib
  ```

---

## 2. Create the Database

Log in to your PostgreSQL CLI (`psql`) or database management utility (like pgAdmin or DBeaver) and create a database named `course_assistant`:

Using the default postgres terminal (`psql`):
```bash
psql -U postgres
```

Inside the PostgreSQL shell, run:
```sql
CREATE DATABASE course_assistant;
```

*(You can verify it is created by typing `\l` to list databases or `\q` to exit.)*

---

## 3. Configure the `.env` File

1. Navigate to the `backend/` directory of the project.
2. Copy `.env.example` to a new file named `.env`:
   ```bash
   cp .env.example .env
   ```
3. Open `backend/.env` in your editor and configure the `DATABASE_URL` line to match your PostgreSQL server credentials (user, password, host, port, and database name):
   ```env
   DATABASE_URL=postgresql://postgres:password@localhost:5432/course_assistant
   ```
   *Replace `postgres` and `password` with your local PostgreSQL username and password.*

---

## 4. Run Migrations

To set up all the database tables (Users, Documents, DocumentChunks, ChatSessions, Messages), run the Alembic database migrations from the `backend/` directory:

1. Activate your virtual environment:
   * **Windows Powershell:** `.\venv\Scripts\Activate.ps1`
   * **macOS/Linux:** `source venv/bin/activate`
2. Upgrade the database schema to the latest version:
   ```bash
   alembic upgrade head
   ```

You are now ready to start the backend application!
