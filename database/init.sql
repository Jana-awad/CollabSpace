-- ==========================================
-- 1. USERS ACCOUNT
-- ==========================================

CREATE TABLE users_account (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(200) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    "passwordHash" TEXT NOT NULL,
    role TEXT[] NOT NULL,

    CHECK (
        role IN (
            ARRAY['client'],
            ARRAY['freelancer'],
            ARRAY['admin'],
            ARRAY['client', 'freelancer'],
            ARRAY['freelancer', 'client']
        )
    )
);


-- ==========================================
-- 2. USERS INFO
-- ==========================================

CREATE TABLE users_info (
    id SERIAL PRIMARY KEY,
    account_id INTEGER NOT NULL UNIQUE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT,
    role TEXT[] NOT NULL,
    profile_image_url TEXT,
    bio TEXT,
    professional_title VARCHAR(150),
    years_of_experience INTEGER DEFAULT 0,
    availability_status VARCHAR(20) DEFAULT 'available',
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (account_id)
        REFERENCES users_account(id) ON DELETE CASCADE,

    CHECK (
        role IN (
            ARRAY['client'],
            ARRAY['freelancer'],
            ARRAY['admin'],
            ARRAY['client', 'freelancer'],
            ARRAY['freelancer', 'client']
        )
    ),

    CHECK (years_of_experience >= 0),

    CHECK (
        availability_status IN (
            'available',
            'busy',
            'unavailable'
        )
    )
);


-- ==========================================
-- 3. AUTHENTICATION TOKENS
-- ==========================================

CREATE TABLE auth_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL,
    token_type VARCHAR(30) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (user_id)
        REFERENCES users_info(id) ON DELETE CASCADE,

    CHECK (expires_at > created_at)
);


-- ==========================================
-- 4. SKILLS
-- ==========================================

CREATE TABLE skills (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);


-- ==========================================
-- 5. USER SKILLS
-- ==========================================

CREATE TABLE user_skills (
    user_id INTEGER NOT NULL,
    skill_id INTEGER NOT NULL,
    proficiency_level VARCHAR(20),

    PRIMARY KEY (user_id, skill_id),

    FOREIGN KEY (user_id)
        REFERENCES users_info(id) ON DELETE CASCADE,

    FOREIGN KEY (skill_id)
        REFERENCES skills(id) ON DELETE CASCADE,

    CHECK (
        proficiency_level IN (
            'beginner',
            'intermediate',
            'advanced'
        )
    )
);


-- ==========================================
-- 6. PORTFOLIO ITEMS
-- ==========================================

CREATE TABLE portfolio_items (
    id SERIAL PRIMARY KEY,
    freelancer_id INTEGER NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    project_url TEXT,
    image_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (freelancer_id)
        REFERENCES users_info(id) ON DELETE CASCADE
);


-- ==========================================
-- 7. PROJECTS
-- ==========================================

CREATE TABLE projects (
    id SERIAL PRIMARY KEY,
    client_id INTEGER NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    budget DECIMAL(12,2) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    application_deadline TIMESTAMPTZ NOT NULL,
    delivery_deadline TIMESTAMPTZ NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,

    FOREIGN KEY (client_id)
        REFERENCES users_info(id),

    CHECK (budget > 0),

    CHECK (application_deadline > created_at),

    CHECK (delivery_deadline > application_deadline),

    CHECK (
        status IN (
            'open',
            'applications_closed',
            'in_progress',
            'completed',
            'cancelled'
        )
    )
);


-- ==========================================
-- 8. PROJECT SKILLS
-- ==========================================

CREATE TABLE project_skills (
    project_id INTEGER NOT NULL,
    skill_id INTEGER NOT NULL,

    PRIMARY KEY (project_id, skill_id),

    FOREIGN KEY (project_id)
        REFERENCES projects(id) ON DELETE CASCADE,

    FOREIGN KEY (skill_id)
        REFERENCES skills(id) ON DELETE CASCADE
);


-- ==========================================
-- 9. PROPOSALS
-- ==========================================

CREATE TABLE proposals (
    id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL,
    freelancer_id INTEGER NOT NULL,
    cover_letter TEXT NOT NULL,
    proposed_price DECIMAL(12,2) NOT NULL,
    estimated_duration_days INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (project_id, freelancer_id),

    FOREIGN KEY (project_id)
        REFERENCES projects(id) ON DELETE CASCADE,

    FOREIGN KEY (freelancer_id)
        REFERENCES users_info(id),

    CHECK (proposed_price > 0),

    CHECK (estimated_duration_days > 0),

    CHECK (
        status IN (
            'pending',
            'accepted',
            'rejected',
            'withdrawn'
        )
    )
);


-- ==========================================
-- 10. CONVERSATIONS
-- ==========================================

CREATE TABLE conversations (
    id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL,
    client_id INTEGER NOT NULL,
    freelancer_id INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (project_id, client_id, freelancer_id),

    FOREIGN KEY (project_id)
        REFERENCES projects(id) ON DELETE CASCADE,

    FOREIGN KEY (client_id)
        REFERENCES users_info(id),

    FOREIGN KEY (freelancer_id)
        REFERENCES users_info(id),

    CHECK (client_id <> freelancer_id)
);


-- ==========================================
-- 11. MESSAGES
-- ==========================================

CREATE TABLE messages (
    id SERIAL PRIMARY KEY,
    conversation_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (conversation_id)
        REFERENCES conversations(id) ON DELETE CASCADE,

    FOREIGN KEY (sender_id)
        REFERENCES users_info(id),

    CHECK (content <> '')
);


-- ==========================================
-- 12. DELIVERABLES
-- ==========================================

CREATE TABLE deliverables (
    id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL,
    freelancer_id INTEGER NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    file_url TEXT,
    submission_url TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'submitted',
    revision_feedback TEXT,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,

    FOREIGN KEY (project_id)
        REFERENCES projects(id) ON DELETE CASCADE,

    FOREIGN KEY (freelancer_id)
        REFERENCES users_info(id),

    CHECK (
        status IN (
            'submitted',
            'revision_requested',
            'approved'
        )
    ),

    CHECK (
        file_url IS NOT NULL
        OR submission_url IS NOT NULL
    ),

    CHECK (
        status <> 'revision_requested'
        OR revision_feedback IS NOT NULL
    )
);


-- ==========================================
-- 13. REVIEWS
-- ==========================================

CREATE TABLE reviews (
    id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL,
    reviewer_id INTEGER NOT NULL,
    reviewee_id INTEGER NOT NULL,
    rating INTEGER NOT NULL,
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (project_id, reviewer_id),

    FOREIGN KEY (project_id)
        REFERENCES projects(id) ON DELETE CASCADE,

    FOREIGN KEY (reviewer_id)
        REFERENCES users_info(id),

    FOREIGN KEY (reviewee_id)
        REFERENCES users_info(id),

    CHECK (rating BETWEEN 1 AND 5),

    CHECK (reviewer_id <> reviewee_id)
);


-- ==========================================
-- 14. AI MATCHES
-- ==========================================

CREATE TABLE ai_matches (
    id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    match_type VARCHAR(30) NOT NULL,
    match_score DECIMAL(5,2) NOT NULL,
    explanation TEXT NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (project_id, user_id, match_type),

    FOREIGN KEY (project_id)
        REFERENCES projects(id) ON DELETE CASCADE,

    FOREIGN KEY (user_id)
        REFERENCES users_info(id) ON DELETE CASCADE,

    CHECK (
        match_type IN (
            'freelancer_match',
            'project_match'
        )
    ),

    CHECK (match_score BETWEEN 0 AND 100)
);


-- ==========================================
-- ONLY ONE ACCEPTED PROPOSAL PER PROJECT
-- ==========================================

CREATE UNIQUE INDEX one_accepted_proposal
ON proposals (project_id)
WHERE status = 'accepted';