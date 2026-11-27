# Dormant Hire - Server

The REST API for Dormant Hire, a job application tracker with an AI chatbot.

> 🚧 **Status: Work in progress**

## Features (Planned)

- API for managing job applications and their status
- Application summaries for the dashboard
- AI chatbot for data analysis and email recommendations

## Tech Stack

- Node.js and Express
- MongoDB and Mongoose
- Passport and express-session
- Joi
- Helmet, CORS, and express-rate-limit

## Getting Started

### Prerequisites

- Node.js and npm
- A MongoDB database
- Google OAuth 2.0 credentials

### Installation

```bash
npm install
```

### Environment Variables

Create a `.env` file in the server folder:

```env
PORT=3000
NODE_ENV=development

MONGODB_URL=
DB_NAME=
SESSION_SECRET=

CORS_ORIGIN=http://localhost:5173
FRONTEND_URL=http://localhost:5173

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:3000/api/v1/oauth/google/callback
GOOGLE_REDIRECT=http://localhost:5173/dashboard/me

RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
```

Never commit the `.env` file to the repository.

### Run the Development Server

```bash
npm run dev
```

The server runs at `http://localhost:3000` by default.