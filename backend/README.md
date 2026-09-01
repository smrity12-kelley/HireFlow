# Recruitment Management Platform — Backend

## Stack
Node.js, Express.js, MongoDB, Mongoose, JWT, Multer.

## Setup
1. Install Node.js and MongoDB.
2. `npm install`
3. Copy `.env.example` to `.env` and update values.
4. `npm run dev`

API runs on `http://localhost:5000`.

## Roles
- candidate: register, profile, resume, browse/apply, track applications, interviews
- hr: jobs, applications, interviews, dashboard
- admin: same management capabilities as HR

## Main API groups
`/api/auth`, `/api/users`, `/api/jobs`, `/api/applications`, `/api/interviews`, `/api/dashboard`