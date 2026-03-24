# College LMS

A Learning Management System for colleges where teachers can create batches with join codes (like Google Classroom) and students can join using those codes. Teachers can upload assignments, books, notes, and other materials to batches.

## Features

### Teacher Features
- Create and manage batches
- Generate unique join codes for each batch
- Upload materials (assignments, books, notes, text)
- View enrolled students
- Regenerate join codes

### Student Features
- Join batches using join codes
- View all enrolled batches
- Access batch materials (assignments, books, notes)
- Clean and intuitive interface

## Project Structure

```
College LMS/
├── Backend/
│   ├── src/
│   │   ├── models/          # Database models (Batch, BatchEnrollment, Material, User)
│   │   ├── controllers/     # Route handlers
│   │   ├── routes/          # API routes
│   │   ├── middleware/      # Authentication middleware
│   │   ├── config/          # Database and environment config
│   │   ├── utils/           # Utility functions (email service)
│   │   ├── app.js           # Express app configuration
│   │   └── server.js        # Server entry point
│   └── package.json
├── Frontend-Teacher/        # Teacher portal frontend
│   ├── src/
│   │   ├── api/            # API calls
│   │   ├── components/     # React components
│   │   ├── context/        # Auth context
│   │   ├── pages/          # Page components
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
└── Frontend-Student/        # Student portal frontend
    ├── src/
    │   ├── api/            # API calls
    │   ├── components/     # React components
    │   ├── context/        # Auth context
    │   ├── pages/          # Page components
    │   ├── App.jsx
    │   └── main.jsx
    └── package.json
```

## Setup Instructions

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or cloud instance)
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:
```bash
cd "College LMS/Backend"
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the Backend directory:
```bash
cp .env.example .env
```

4. Update the `.env` file with your configuration:
- Set `MONGODB_URI` to your MongoDB connection string
- Set `JWT_SECRET` to a secure random string
- Configure `SENDGRID_API_KEY` if using email verification (optional)

5. Start the backend server:
```bash
npm start
# or for development with auto-reload
npm run dev
```

The backend will run on `http://localhost:5000`

### Teacher Frontend Setup

1. Navigate to the teacher frontend directory:
```bash
cd "College LMS/Frontend-Teacher"
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file (optional, defaults to localhost:5000):
```env
VITE_API_URL=http://localhost:5000/api
```

4. Start the development server:
```bash
npm run dev
```

The teacher frontend will run on `http://localhost:5173`

### Student Frontend Setup

1. Navigate to the student frontend directory:
```bash
cd "College LMS/Frontend-Student"
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file (optional, defaults to localhost:5000):
```env
VITE_API_URL=http://localhost:5000/api
```

4. Start the development server:
```bash
npm run dev
```

The student frontend will run on `http://localhost:5174`

## Usage

### For Teachers

1. Register/Login at the teacher portal (http://localhost:5173)
2. Create a new batch with a name and optional description
3. Copy the generated join code and share it with students
4. Upload materials (assignments, books, notes) to batches
5. View enrolled students for each batch

### For Students

1. Register/Login at the student portal (http://localhost:5174)
2. Use the "Join Batch" button to enter a join code from your teacher
3. View all your enrolled batches on the dashboard
4. Access materials uploaded by teachers in each batch

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login
- `POST /api/auth/verify-otp` - Verify email OTP
- `GET /api/auth/me` - Get current user

### Batches
- `POST /api/batches` - Create a batch (teacher only)
- `GET /api/batches/teacher` - Get teacher's batches
- `GET /api/batches/student/batches` - Get student's batches
- `GET /api/batches/:batchId` - Get batch details
- `POST /api/batches/join` - Join a batch with code (student)
- `GET /api/batches/teacher/:batchId/students` - Get batch students (teacher)

### Materials
- `POST /api/materials/batch/:batchId` - Upload material (teacher)
- `GET /api/materials/batch/:batchId` - Get batch materials
- `PUT /api/materials/:materialId` - Update material
- `DELETE /api/materials/:materialId` - Delete material

## Technology Stack

### Backend
- Node.js
- Express.js
- MongoDB (Mongoose)
- JWT Authentication
- SendGrid (for email)

### Frontend
- React
- React Router
- Axios
- Tailwind CSS
- React Toastify
- Lucide React (icons)

## Notes

- Both frontends share the same backend and database
- Users are differentiated by their `role` field (teacher/student)
- Join codes are auto-generated 6-character alphanumeric codes
- Email verification is required for all users
- Materials support text content (file uploads can be added in future)

## License

ISC





