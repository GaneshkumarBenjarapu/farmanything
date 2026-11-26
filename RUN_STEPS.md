# How to Run FarmAnything 2.0 (Sampurn Kisan AI Assistant)

This guide provides simple, step-by-step instructions to run the entire project (Backend AI API and Frontend Web UI).

---

## 🚀 Recommended Method: Local Development (Fastest)

Running locally is instant because all dependencies and packages are already installed on your system.

You will need **two terminal tabs/windows**.

---

### **Step 1: Start the Backend Server (Terminal 1)**

1. Open your terminal.
2. Navigate into the project folder, activate the virtual environment, and launch Uvicorn:

```bash
cd ~/Desktop/farmanything2.0/farmanything
source venv/bin/activate
uvicorn src.api.app:app --reload --port 8000
```

> **Expected Output:**
> ```text
> INFO: Application startup complete.
> INFO: Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
> ```
> - **Backend API:** `http://127.0.0.1:8000`
> - **Interactive Swagger Docs:** `http://127.0.0.1:8000/docs`

---

### **Step 2: Start the Frontend UI (Terminal 2)**

1. Open a **new terminal tab or window**.
2. Navigate to the `frontend` folder and start Vite:

```bash
cd ~/Desktop/farmanything2.0/farmanything/frontend
npm run dev
```

> **Expected Output:**
> ```text
> VITE v8.3.0 ready in 150 ms
> ➜ Local: http://localhost:5175/
> ```

---

### **Step 3: Open in Browser**

Open your web browser and go to:
👉 **[http://localhost:5175](http://localhost:5175)**

*(The frontend automatically forwards all API requests to the backend on port 8000 via Vite's proxy).*

---

## 🛑 How to Stop the Project

- To stop the backend or frontend: Press **`Ctrl + C`** in their respective terminals.

---

## 🧪 How to Run Automated Tests (Optional)

To verify all 37 backend unit & integration tests:

```bash
cd ~/Desktop/farmanything2.0/farmanything
source venv/bin/activate
pytest tests/
```

---

## 🐳 Alternative Method: One-Command Docker Setup

If you prefer running everything (FastAPI, React Web App, Redis, MongoDB, and Qdrant) in isolated containers:

```bash
cd ~/Desktop/farmanything2.0/farmanything
docker compose up --build
```

- **Frontend App:** `http://localhost`
- **Backend API Docs:** `http://localhost:8000/docs`
- **To Stop Docker:** Press `Ctrl + C` or run `docker compose down`.

---

## ⚠️ Important Tips

1. **Always run commands from `farmanything`**:  
   The actual project files (`src/`, `venv/`, `frontend/`) are located inside `~/Desktop/farmanything2.0/farmanything`, not in the parent folder.
2. **Always activate the virtual environment**:  
   Run `source venv/bin/activate` before executing python commands so all installed libraries (`fastapi`, `pandas`, `scikit-learn`, `uvicorn`) are loaded.
