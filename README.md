# Frame2Frame 

**Live Demo: https://frame2frame-two.vercel.app**

**Smart Production Planning & Digital Call Sheet Management**

Frame2Frame is a web-based production planning application designed to simplify film and video shoot coordination. It helps production teams create professional call sheets, organize shooting schedules, manage cast and crew, and share production information in one place.

##  Features

- **Production Management:** Create and manage production details, shooting dates, locations and general call times.
- **Multi-Day Scheduling:** Organize multiple shooting days and manage scenes and cast call times separately for each day.
- **Cast & Crew Management:** Add cast members, character names and individual reporting times.
- **Scene Management:** Create scenes, assign cast members, add shooting times and include optional scene notes.
- **AI Scene Import:** Upload screenplay documents (PDF, DOCX or TXT) or paste screenplay text to extract scene information using AI.
- **Production Announcements:** Create production-wide or shooting-day-specific announcements with priority levels.
- **Smart Schedule Checker:** Identify scheduling issues such as missing cast assignments and conflicting scene timings.
- **Live Call Sheet Preview:** View the call sheet as production details are updated.
- **Print-Ready Call Sheets:** Generate professional A4 call sheets.
- **Shareable Call Sheets:** Share production information through generated links with read-only or editable access.
- **Responsive Interface:** Designed for desktop and mobile screens.
- **Quick Start Guide:** Built-in help guide to explain the application's features.

##  Technology Stack

### Frontend
- React
- Vite
- Tailwind CSS
- JavaScript
- Lucide React
- LZ-String

### Backend
- Python
- FastAPI
- Uvicorn
- Groq API
- PyPDF
- Python-docx

### AI Integration
- Groq API for screenplay analysis and scene extraction.

### Storage
- Browser LocalStorage for production data.
- Compressed shareable URLs for sharing call sheets.

##  Project Structure

```text
Frame2Frame/
│
├── public/
│   └── frame2frame-logo.png
│
├── src/
│   ├── components/
│   │   ├── CallSheetPreview.jsx
│   │   └── ScreenplayImporter.jsx
│   │
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
│
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── .env
│
├── index.html
├── package.json
├── vite.config.js
├── .gitignore
└── README.md
```

*The structure above describes the main application files; additional project files may be present.*

##  Getting Started

### Prerequisites

Install the following:

- Node.js and npm
- Python 3
- A Groq API key for AI screenplay analysis

### 1. Clone the repository

```bash
git clone [GITHUB_REPOSITORY_URL](https://github.com/Nilvaa/frame2frame.git)
cd Frame2Frame
```

### 2. Set up the frontend

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

The frontend will normally be available at:

```text
http://localhost:5173
```

### 3. Set up the backend

Open another terminal:

```bash
cd backend
```

Create a virtual environment:

```bash
python3 -m venv .venv
```

Activate it on macOS/Linux:

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 4. Configure environment variables

Create a `.env` file inside the `backend/` directory:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
```

Never commit your actual API key to GitHub.

### 5. Run the backend

From the `backend/` directory:

```bash
uvicorn main:app --reload --port 8000
```

The backend will be available at:

```text
http://localhost:8000
```

API documentation:

```text
http://localhost:8000/docs
```

##  API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Backend welcome endpoint |
| GET | `/api/health` | Backend health check |
| POST | `/api/extract-text` | Extract text from screenplay files or pasted text |
| GET | `/api/groq/status` | Check Groq API connectivity |
| POST | `/api/analyze-screenplay` | Analyze screenplay text and extract scene information |

##  Frontend Environment Variables

For production deployment, configure the frontend API URL using:

```env
VITE_API_BASE_URL=[https://backend-url](http://localhost:8000)
```

For local development, the frontend uses `http://localhost:8000` as its default API URL.

##  Security Notes

- Keep API keys in backend environment variables.
- Never expose the Groq API key in frontend code.
- Do not commit `.env` files or virtual environments.
- Configure backend CORS to allow only the required frontend origins in production.
- Treat shareable links as access links and avoid sharing sensitive production information publicly.

##  Deployment

The application can be deployed using:

- **Frontend:** Vercel
- **Backend:** A Python-compatible hosting platform such as Render.

For production deployment:

1. Push the project to GitHub.
2. Deploy the backend and configure its environment variables.
3. Configure production CORS to allow the deployed frontend domain.
4. Deploy the frontend.
5. Set `VITE_API_BASE_URL` to the deployed backend URL.
6. Test AI screenplay import, sharing, editing and printing on the deployed application.

Check hosting provider limits and free-tier availability before deployment.

##  Future Improvements

- User authentication and production accounts.
- Cloud-based production data storage.
- Team collaboration and role-based access.
- Automated call sheet notifications.
- Advanced scheduling and conflict detection.
- Production-specific dashboards.

##  Developed By

**Avlin Antony**

Frame2Frame - Making production planning simpler, clearer and more organized.

---

*Built with React, FastAPI and AI integration.*
