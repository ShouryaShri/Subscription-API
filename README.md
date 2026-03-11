# Subscription-Based Content API

A backend REST API for a premium content platform built with **Node.js**, **Express**, and **PostgreSQL**. Free users access basic content while Premium subscribers unlock exclusive articles. The system enforces access control based on active subscription status and supports full subscription lifecycle management.

---

## 🚀 Tech Stack

| Technology | Purpose |
|------------|---------|
| **Node.js** | JavaScript runtime for the server |
| **Express.js** | Web framework for routing and middleware |
| **PostgreSQL** | Relational database for all data |
| **JWT (jsonwebtoken)** | Secure stateless authentication |
| **bcryptjs** | Password hashing |
| **Winston** | File-based logging |
| **Docker** | Containerized deployment |

---

## ✨ Features

- **User Roles** — Free and Premium tiers with role-based access control
- **JWT Authentication** — Secure token-based auth on all protected routes
- **Protected Content** — Middleware enforces premium access on every request
- **Subscription Upgrade** — Endpoint to upgrade from Free to Premium with simulated payment
- **Subscription Expiration** — Premium access automatically expires after 30 days *(Optional Enhancement)*
- **Activity Logging** — Every API request logged to files (Winston) and database
- **Admin Dashboard** — Paginated access logs with filtering by user/endpoint
- **Monthly CSV Reports** — Downloadable usage reports grouped by day *(Optional Enhancement)*
- **Docker Support** — Full Docker Compose setup for one-command deployment *(Optional Enhancement)*

---

## 📁 Project Structure

```
subscription-api/
├── src/
│   ├── server.js                    # Entry point — starts the Express server
│   ├── routes/
│   │   ├── auth.js                  # /api/auth routes
│   │   ├── content.js               # /api/content routes
│   │   ├── subscriptions.js         # /api/subscriptions routes
│   │   └── admin.js                 # /api/admin routes
│   ├── controllers/
│   │   ├── authController.js        # Register, login, profile logic
│   │   ├── contentController.js     # Free and premium content logic
│   │   ├── subscriptionController.js # Upgrade and status logic
│   │   └── adminController.js       # Logs and reports logic
│   ├── middleware/
│   │   ├── auth.js                  # JWT verification + premium check
│   │   └── activityLogger.js        # Logs every request to DB
│   ├── models/
│   │   ├── db.js                    # PostgreSQL connection pool
│   │   └── setupDb.js               # Creates tables and seeds data
│   └── utils/
│       └── logger.js                # Winston logger configuration
├── Dockerfile                       # Docker image for Node.js app
├── docker-compose.yml               # Runs API + PostgreSQL together
├── .env.example                     # Environment variable template
└── README.md
```

---

## 🗄️ Database Schema

### `users`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| email | VARCHAR | Unique user email |
| password | VARCHAR | bcrypt hashed password |
| role | VARCHAR | `free` or `premium` |
| subscription_expires_at | TIMESTAMP | When premium access expires |

### `content`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| title | VARCHAR | Article title |
| body | TEXT | Full article content |
| is_premium | BOOLEAN | Whether it requires premium access |
| category | VARCHAR | Article category |

### `access_logs`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| user_id | UUID | FK to users (nullable for unauth) |
| endpoint | VARCHAR | API endpoint called |
| method | VARCHAR | HTTP method |
| status_code | INTEGER | Response status code |
| accessed_at | TIMESTAMP | When the request was made |

### `subscription_history`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| user_id | UUID | FK to users |
| plan | VARCHAR | Subscription plan name |
| amount | DECIMAL | Amount charged |
| transaction_id | VARCHAR | Unique transaction reference |
| started_at | TIMESTAMP | Subscription start date |
| expires_at | TIMESTAMP | Subscription end date |

---

## 🔌 API Endpoints

### Authentication
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | None | Create a new user account |
| POST | `/api/auth/login` | None | Login and receive JWT token |
| GET | `/api/auth/me` | Bearer Token | Get current user info |

### Content
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/content` | Optional | Get all content (premium truncated for free users) |
| GET | `/api/content/free` | None | Get free content only |
| GET | `/api/content/premium` | Bearer Token + Premium | Get full premium content |
| GET | `/api/content/:id` | Optional | Get single content item |

### Subscriptions
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/subscriptions/plans` | None | View available plans |
| GET | `/api/subscriptions/status` | Bearer Token | Get subscription status |
| POST | `/api/subscriptions/upgrade` | Bearer Token | Upgrade to Premium |

### Admin
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/admin/logs` | Bearer Token | View paginated access logs |
| GET | `/api/admin/reports/usage` | Bearer Token | Download monthly CSV report |
| GET | `/api/admin/users` | Bearer Token | View all users |

---

## ⚙️ Setup — Run Locally (Without Docker)

### Prerequisites
- Node.js v18+
- PostgreSQL 14+

### Steps

**1. Clone the repository**
```bash
git clone https://github.com/YOUR_USERNAME/subscription-api.git
cd subscription-api
```

**2. Install dependencies**
```bash
npm install
```

**3. Configure environment variables**
```bash
cp .env.example .env
```
Edit `.env` and fill in your PostgreSQL credentials:
```
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=subscription_api
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=7d
PREMIUM_PRICE=9.99
SUBSCRIPTION_DURATION_DAYS=30
```

**4. Create the database**
```bash
psql -U postgres
CREATE DATABASE subscription_api;
\q
```

**5. Run database setup**
```bash
npm run setup-db
```
This creates all 4 tables and seeds sample content.

**6. Start the server**
```bash
npm run dev
```

**7. Verify it's running**

Visit `http://localhost:3000/health` — you should see:
```json
{ "status": "ok" }
```

---

## 🐳 Setup — Run With Docker

### Prerequisites
- Docker Desktop

### One command to run everything

```bash
docker-compose up --build
```

This automatically:
1. Downloads and starts PostgreSQL
2. Builds the Node.js app
3. Creates all database tables and seeds content
4. Starts the API server at `http://localhost:3000`

**Stop everything:**
```bash
docker-compose down
```

---

## 🔐 Authentication Flow

```
1. POST /api/auth/register  →  creates user, returns JWT token
2. POST /api/auth/login     →  verifies password, returns JWT token
3. Include token in all protected requests:
   Header: Authorization: Bearer <your_token>
```

**Premium Access Flow:**
```
Free user  →  GET /api/content/premium  →  403 Forbidden
                                            ↓
           →  POST /api/subscriptions/upgrade  →  201 Created
                                            ↓
Premium user  →  GET /api/content/premium  →  200 OK
```

---

## 📊 HTTP Status Codes

| Code | Meaning | When Used |
|------|---------|-----------|
| 200 | OK | Successful GET requests |
| 201 | Created | Register, upgrade to premium |
| 400 | Bad Request | Invalid input, already premium |
| 401 | Unauthorized | Missing or invalid JWT token |
| 402 | Payment Required | Simulated payment failure |
| 403 | Forbidden | Free user accessing premium content |
| 404 | Not Found | Content doesn't exist |
| 409 | Conflict | Email already registered |
| 500 | Server Error | Unexpected server errors |

---

## 🧪 Testing With Postman

Import and test all endpoints using Postman:

1. **Register** — `POST /api/auth/register` with `{"email":"test@example.com","password":"123456"}`
2. **Login** — `POST /api/auth/login` — copy the token from response
3. **Try Premium (Free user)** — `GET /api/content/premium` with token → expect 403
4. **Upgrade** — `POST /api/subscriptions/upgrade` with `{"payment_method":"card"}` → expect 201
5. **Access Premium** — `GET /api/content/premium` with same token → expect 200
6. **Admin Logs** — `GET /api/admin/logs` → see all requests recorded

---

## 🔒 Security Features

- Passwords hashed with **bcrypt** (10 salt rounds) — never stored in plain text
- **JWT tokens** expire after 7 days
- **Parameterized SQL queries** prevent SQL injection attacks
- **Environment variables** keep secrets out of source code
- `.env` file excluded from git via `.gitignore`

---

## 📝 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_NAME` | Database name | `subscription_api` |
| `DB_USER` | Database user | `postgres` |
| `DB_PASSWORD` | Database password | — |
| `JWT_SECRET` | Secret key for JWT signing | — |
| `JWT_EXPIRES_IN` | Token expiry duration | `7d` |
| `PREMIUM_PRICE` | Subscription price | `9.99` |
| `SUBSCRIPTION_DURATION_DAYS` | Days of premium access | `30` |

---

## 👤 Author

Built by **Shourya Shrivastava** · March 2026

---

## 📸 Live Demo Screenshots

### 1. Register New User — 201 Created
![Register](screenshots/01-register.png)

### 2. Login — 200 OK
![Login](screenshots/02-login.png)

### 3. Premium Content Blocked (Free User) — 403 Forbidden
![Blocked](screenshots/03-premium-blocked.png)

### 4. Upgrade to Premium — 201 Created
![Upgrade](screenshots/04-upgrade.png)

### 5. Premium Content Access (Premium User) — 200 OK
![Premium Success](screenshots/05-premium-success.png)

### 6. Admin Logs — 200 OK
![Admin Logs](screenshots/06-admin-logs.png)
