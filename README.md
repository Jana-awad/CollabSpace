# CollabSpace

### AI-Powered Freelance Project Collaboration Platform

## Overview

CollabSpace is a full-stack web application that connects clients with freelancers, simplifying project discovery, hiring, and collaboration.

The platform supports the entire freelance project lifecycle, from project publishing and proposal submission to intelligent matching, communication, deliverable management, and mutual reviews.

## Core Features

- **Authentication & Multi-Role Management:** Secure authentication with email OTP verification, role-based access, and workspace switching.
- **Freelancer Profiles & Portfolios:** Professional profiles, skills, experience, and portfolio management.
- **Project Management:** Project publishing, budgets, application countdowns, and delivery deadlines.
- **Project Discovery:** Browse, search, and filter available projects.
- **Proposal Management:** Proposal submission, comparison, selection, and status tracking.
- **AI Freelancer Matching:** Ranked applicant recommendations for clients after applications close.
- **AI Project Matching:** Personalized project recommendations for freelancers.
- **Client–Freelancer Chat:** Direct messaging and conversation history.
- **Deliverable Management:** Work submissions, approvals, and revision requests.
- **Administration Dashboard:** Platform statistics, project moderation, and skill management.
- **Reviews & Ratings:** Mutual feedback after project completion.

## User Roles

- **Client:** Publishes projects and hires freelancers.
- **Freelancer:** Discovers opportunities and delivers work.
- **Administrator:** Oversees platform operations.

Marketplace users can hold both client and freelancer roles within a single account.

## Technology Stack

| Layer                   | Technologies                    |
| ----------------------- | ------------------------------- |
| Frontend                | React.js, TypeScript, Vite      |
| Backend                 | Node.js, Express.js, TypeScript |
| Database                | PostgreSQL                      |
| AI Integration          | OpenRouter API                  |
| API Architecture        | RESTful APIs                    |
| Containerization        | Docker, Docker Compose          |
| Testing & Documentation | Postman, Swagger                |
| Version Control         | Git, GitHub                     |
| Project Management      | Jira, Agile                     |

## Project Structure

- `frontend/` — React frontend application.
- `backend/` — Express backend application.
- `database/` — Database initialization and seed scripts.
- `docker-compose.yml` — Container configuration.
- `.env.example` — Environment variables template.

## Database Migration Order

1. Start PostgreSQL using Docker Compose.
2. The init.sql file initializes a new database automatically.
3. Apply database/auth_migration.sql to prepare authentication
   tables and login OTP support.
4. Apply the skills migration when required.
5. Import seed data after the required schema migrations.

The authentication migration can be executed again without
accessing previously removed columns.

Do not delete the existing database volume when applying migrations.

## Git Workflow

- `main` — Stable project versions.
- `dev` — Development and integration.
- `feature/*` — Feature implementation.

## Project Status
CollabSpace has been completed as part of our Full-Stack Web Development program at The Digital Hub.
While the current development phase is complete, the project remains open to future enhancements, feature extensions, and further improvements.

## Development Team

Developed as part of the Full-Stack Web Development Program at The Digital Hub — UNRWA.
