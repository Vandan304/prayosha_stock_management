# Prayosha Jewellers – Stock Management System

A professional MERN stack jewellery stock management application.

> **Current status:** Phase 1 complete (project initialization, folder structure, and frontend/backend configuration). Database connection, authentication, models, and dashboard features will be implemented in subsequent phases.

## Technology Stack

### Frontend
- React.js (Vite)
- JavaScript (ES Modules)
- Tailwind CSS v4 (`@tailwindcss/vite`)
- React Router DOM
- Axios
- Lucide React

### Backend
- Node.js & Express.js
- MongoDB with Mongoose *(configuration prepared; connection deferred to Phase 2)*
- dotenv, cors, helmet, cookie-parser
- bcrypt, jsonwebtoken
- nodemon (development)

## Folder Structure

```text
prayosha_stock_management/├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── utils/
│   │   ├── styles/
│   │   │   └── index.css
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── .env.example
│   └── .gitignore
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   │   └── errorHandler.js
│   ├── models/
│   ├── routes/
│   │   └── healthRoutes.js
│   ├── services/
│   ├── utils/
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   ├── .env.example
│   └── .gitignore
├── README.md
└── .gitignore
```

## Installation

Install dependencies separately for backend and frontend:

```bash
cd backend
npm install

cd ../frontend
npm install
```

## Environment Variables

Copy `.env.example` to `.env` in both `backend/` and `frontend/` and fill in required values.

- **Backend (`backend/.env`):**
  ```env
  PORT=5000
  NODE_ENV=development
  MONGO_URI=your_mongodb_connection_string
  SESSION_SECRET=your_session_secret
  FRONTEND_URL=http://localhost:5173
  ```
- **Frontend (`frontend/.env`):**
  ```env
  VITE_API_BASE_URL=http://localhost:5000/api
  ```

> Never commit `.env` files or place secrets in `frontend/.env`.

## Running the Application

### Start Backend (Port 5000)

```bash
cd backend
npm run dev
```

Health check endpoint: `GET http://localhost:5000/api/health`

Expected response:
```json
{
  "success": true,
  "message": "Prayosha Jewellers API is running"
}
```

### Start Frontend (Port 5173)

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.
