# Subscription-Based Content API

A secure backend REST API for a premium content platform built with **Node.js**, **Express**, and **PostgreSQL**. Free users access basic content while Premium subscribers unlock exclusive articles. The system enforces access control based on active subscription status and supports full subscription lifecycle management.

---

## 🚀 Tech Stack

| Technology | Purpose |
|------------|---------|
| **Node.js** | JavaScript runtime for the server |
| **Express.js** | Web framework for routing and middleware |
| **PostgreSQL** | Relational database for all data |
| **JWT (jsonwebtoken)** | Secure stateless authentication |
| **bcryptjs** | Password hashing (12 salt rounds) |
| **Helmet** | HTTP security headers |
| **express-rate-limit** | Rate limiting and brute-force protection |
| **Winston** | File-based logging |
| **Docker** | Containerized deployment |

---

## 🔒 Security Features

| Feature | Implementation |
|---------|---------------|
| **Strong password policy** | Min 8 chars, uppercase, lowercase, number required |
| **bcrypt hashing** | 12 salt rounds — 4x harder to crack than default |
| **Rate limiting** | 10 login attempts / 15 min per IP |
| **Account lockout** | Locked 15 min after 5 failed login attempts |
| **Timing attack prevention** | bcrypt always runs — even for non-existent emails |
| **JWT issuer/audience claims** | Tokens from other systems are rejected |
| **sanitizeUser()** | Password hash never sent to frontend |
| **Helmet headers** | 11 HTTP security headers on every response |
| **Request body limit** | 10kb max — prevents DoS via large payloads |
| **Change password endpoint** | Requires current password verification first |
| **X-Powered-By removed** | Tech stack not exposed to attackers |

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
│   ├── server.js                    # Entry point — helmet, rate limiting, routes
│   ├── routes/
│   │   ├── auth.js                  # /api/auth — with per-route rate limiters
│   │   ├── content.js               # /api/content routes
│   │   ├── subscriptions.js         # /api/subscriptions routes
│   │   └── admin.js                 # /api/admin routes
│   ├── controllers/
│   │   ├── authController.js        # Secure register, login, change-password
│   │   ├── contentController.js     # Free and premium content logic
│   │   ├── subscriptionController.js # Upgrade and status logic
│   │   └── adminController.js       # Logs and reports logic
│   ├── middleware/
│   │   ├── auth.js                  # JWT verification + issuer/audience + lockout check
│   │   └── activityLogger.js        # Logs every request to DB
│   ├── models/
│   │   ├── db.js                    # PostgreSQL connection pool
│   │   └── setupDb.js               # Creates tables and seeds data
│   └── utils/
│       └── logger.js                # Winston logger configuration
├── Dockerfile                       # Non-root user, npm ci, production build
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
| password | VARCHAR | bcrypt hashed (12 rounds) — never returned to client |
| role | VARCHAR | `free` or `premium` |
| subscription_expires_at | TIMESTAMP | When premium access expires |
| failed_login_attempts | INTEGER | Increments on wrong password |
| locked_until | TIMESTAMP | Account locked until this time |
| last_login | TIMESTAMP | Last successful login timestamp |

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
| user_id | UUID | FK to users (nullable for unauthenticated) |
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
| Method | Endpoint | Auth | Rate Limit | Description |
|--------|----------|------|------------|-------------|
| POST | `/api/auth/register` | None | 5/hr per IP | Create a new user account |
| POST | `/api/auth/login` | None | 10/15min per IP | Login and receive JWT token |
| GET | `/api/auth/me` | Bearer Token | Global | Get current user info |
| POST | `/api/auth/change-password` | Bearer Token | Global | Change password (requires current password) |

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
git clone https://github.com/ShouryaShri/Subscription-API.git
cd Subscription-API
```

**2. Install dependencies**
```bash
npm install
```

**3. Configure environment variables**
```bash
cp .env.example .env
```
Edit `.env`:
```
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=subscription_api
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your_long_random_secret_minimum_32_chars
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

**6. Start the server**
```bash
npm run dev
```

**7. Verify**
```
http://localhost:3000/health  →  { "status": "ok" }
```

---

## 🐳 Setup — Run With Docker

### Prerequisites
- Docker Desktop

```bash
docker-compose up --build
```

This automatically downloads PostgreSQL, builds the app, creates tables, seeds content, and starts the server at `http://localhost:3000`.

```bash
docker-compose down   # Stop everything
```

---

## 🔐 Authentication Flow

```
POST /api/auth/register  →  strong password validated → bcrypt(12) → JWT returned
POST /api/auth/login     →  rate limited → lockout checked → timing-safe compare → JWT returned
                             ↓ wrong password 5x
                             423 Locked for 15 minutes
```

**Premium Access Flow:**
```
Free user  →  GET /api/content/premium  →  403 Forbidden
                                            ↓
           →  POST /api/subscriptions/upgrade  →  201 Created
                                            ↓
Premium user  →  GET /api/content/premium  →  200 OK (expires after 30 days)
```

---

## 📊 HTTP Status Codes

| Code | Meaning | When Used |
|------|---------|-----------|
| 200 | OK | Successful requests |
| 201 | Created | Register, upgrade to premium |
| 400 | Bad Request | Invalid input, weak password |
| 401 | Unauthorized | Missing, invalid, or expired JWT |
| 402 | Payment Required | Simulated payment failure |
| 403 | Forbidden | Free user accessing premium content |
| 404 | Not Found | Content doesn't exist |
| 409 | Conflict | Email already registered |
| 423 | Locked | Account locked after failed attempts |
| 500 | Server Error | Unexpected server errors |

---

## 📸 Live Demo Screenshots

### Core API Flow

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

---

### Security Features Demo

### 7. Weak Password Rejected — 400 Bad Request
![Weak Password](screenshots/07-weak-password.png)

### 8. Strong Password Accepted — No Password in Response
![Strong Password](screenshots/08-strong-password.png)

### 9. Rate Limit Headers on Every Response
![Rate Limit Headers](screenshots/09-rate-limit-headers.png)

### 10. Account Locked After 5 Failed Attempts — 423 Locked
![Account Locked](screenshots/10-account-locked.png)

### 11. Helmet Security Headers
![Helmet Headers](screenshots/11-helmet-headers.png)

### 12. Change Password — 200 OK
![Change Password](screenshots/12-change-password.png)

### 13. Wrong Current Password Rejected — 401 Unauthorized
![Wrong Current Password](screenshots/13-wrong-current-password.png)

### 14. Invalid Token — 401 Unauthorized
![Invalid Token](screenshots/14-invalid-token.png)

---

## 📝 Environment Variables

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default: 3000) |
| `DB_HOST` | PostgreSQL host |
| `DB_PORT` | PostgreSQL port (default: 5432) |
| `DB_NAME` | Database name |
| `DB_USER` | Database user |
| `DB_PASSWORD` | Database password |
| `JWT_SECRET` | Secret key — minimum 32 random characters |
| `JWT_EXPIRES_IN` | Token expiry (default: 7d) |
| `PREMIUM_PRICE` | Subscription price (default: 9.99) |
| `SUBSCRIPTION_DURATION_DAYS` | Days of premium access (default: 30) |

---

## 👤 Author

Built by **Shourya Shrivastava** · March 2026
