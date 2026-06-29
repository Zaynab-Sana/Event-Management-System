# EventHub – Event Management System

Full-stack Event Management System built with React, Node.js, Express, and SQL Server. The application supports authentication, role-based access, event management, booking functionality, analytics, reporting, and notifications.

---

## Features

### Authentication & Authorization

* User registration and login
* JWT authentication
* Role-based access control
* Persistent login session
* Password update functionality

### Event Management

* Create, edit, and delete events
* Event sessions support
* Event filtering and sorting
* Event cancellation
* Event analytics

### Booking System

* Ticket booking
* Booking cancellation
* Booking history
* Organizer booking management

### Dashboard & Reports

* Admin dashboard
* Organizer dashboard
* Revenue reports
* Charts and analytics
* Export reports to PDF and Excel

### Notifications

* Real-time notifications
* Mark single notification as read
* Mark all notifications as read

### Search

* Global search
* Debounced search optimization

---

## Tech Stack

### Frontend

* React
* Vite
* Tailwind CSS
* Axios
* React Router DOM
* Recharts
* React Hot Toast

### Backend

* Node.js
* Express.js
* JWT Authentication
* Multer
* Helmet
* Express Rate Limit

### Database

* SQL Server
* Stored Procedures
* Views

---

## Project Structure

```text
eventhub/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   └── server.js
│   │
│   ├── uploads/
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── context/
│   │   └── App.jsx
│   │
│   ├── package.json
│   └── vite.config.js
│
├── database/
│   ├── scripts/
│   └── procedures/
│
├── README.md
└── .gitignore
```

---

## Installation & Setup

### Clone Repository

```bash
git clone https://github.com/yourusername/eventhub.git

cd eventhub
```

---

## Backend Setup

Move into backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create `.env`:

```bash
cp .env.example .env
```

Configure environment variables:

```env
PORT=5000

NODE_ENV=development

CLIENT_URL=http://localhost:3000

DB_SERVER=localhost
DB_DATABASE=EventManagementDB
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_PORT=1433

DB_ENCRYPT=false
DB_TRUST_CERT=true

JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=7d
```

Start backend server:

```bash
npm run dev
```

Backend runs on:

```text
http://localhost:5000
```

---

## Frontend Setup

Move into frontend folder:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start frontend:

```bash
npm run dev
```

Frontend runs on:

```text
http://localhost:3000
```

---

## Database Setup

Open SQL Server Management Studio (SSMS).

Run scripts in this order:

```sql
database/scripts/01_schema.sql

database/procedures/stored_procedures.sql

database/scripts/02_seed.sql
```

---

## API Endpoints

### Authentication

```text
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me
PUT    /api/auth/profile
PUT    /api/auth/change-password
```

### Events

```text
GET     /api/events
GET     /api/events/:id
POST    /api/events
PUT     /api/events/:id
PATCH   /api/events/:id/cancel
```

### Bookings

```text
POST    /api/bookings
GET     /api/bookings/my
DELETE  /api/bookings/:id
```

### Reports

```text
GET /api/reports/revenue
GET /api/reports/export/excel
GET /api/reports/export/pdf
```

---

## Architecture

* MVC architecture pattern
* JWT authentication
* Stored procedures for write operations
* SQL views for complex queries
* Global error handling middleware
* Axios interceptors
* Debounced search optimization
* Role-based authorization

---

## Future Improvements

* Email notifications
* Payment integration
* Real-time chat
* Docker containerization
* CI/CD pipeline

---

## Author

Zainab Sana

Software Engineering Student
