BEGIN;

CREATE TEMP TABLE additional_projects (
    owner TEXT,
    title TEXT,
    description TEXT,
    category TEXT,
    budget NUMERIC(12,2),
    application_days INTEGER,
    delivery_days INTEGER,
    required_skills TEXT[]
) ON COMMIT DROP;

INSERT INTO additional_projects VALUES

-- WEB DEVELOPMENT

(
    'karim',
    'Online Fashion Store Development',
    'Develop a responsive online fashion store with product filtering, shopping cart and an intuitive interface.',
    'Web Development',
    1200, 7, 30,
    ARRAY['React', 'TypeScript', 'Node.js']
),

(
    'maya',
    'Restaurant Reservation Website',
    'Build a modern restaurant website allowing customers to view menus and reserve tables.',
    'Web Development',
    750, 5, 21,
    ARRAY['React', 'Node.js', 'PostgreSQL']
),

(
    'nour',
    'Educational Learning Platform',
    'Develop an interactive learning platform with course listings, student dashboards and learning resources.',
    'Web Development',
    1500, 10, 35,
    ARRAY['React', 'TypeScript', 'PostgreSQL']
),

-- GRAPHIC DESIGN

(
    'dalia',
    'Luxury Perfume Brand Identity',
    'Create an elegant logo, packaging design, color palette and complete brand guidelines for a perfume brand.',
    'Graphic Design',
    650, 7, 20,
    ARRAY['Brand Identity', 'Adobe Illustrator', 'Adobe Photoshop']
),

(
    'maya',
    'Wedding Invitation Collection',
    'Design elegant digital and printable wedding invitations with matching stationery.',
    'Graphic Design',
    250, 5, 14,
    ARRAY['Graphic Design', 'Adobe Illustrator', 'Canva']
),

-- UI/UX DESIGN

(
    'karim',
    'Mobile Banking App UI Design',
    'Design an accessible mobile banking application with a modern dashboard and transaction screens.',
    'UI/UX Design',
    900, 8, 25,
    ARRAY['Figma', 'UI/UX Design', 'User Research']
),

(
    'nour',
    'Online Learning App Redesign',
    'Improve the student experience through wireframes, user flows and an interactive Figma prototype.',
    'UI/UX Design',
    550, 6, 20,
    ARRAY['Figma', 'UI/UX Design', 'User Research']
),

-- DIGITAL MARKETING

(
    'dalia',
    'Skincare Product Launch Campaign',
    'Develop a digital marketing strategy, social media calendar and promotional content for a skincare launch.',
    'Digital Marketing',
    700, 7, 25,
    ARRAY['Digital Marketing', 'Social Media Marketing', 'Content Strategy']
),

(
    'maya',
    'Hotel Google Ads Campaign',
    'Plan a targeted advertising campaign to increase hotel reservations and track campaign performance.',
    'Digital Marketing',
    450, 5, 18,
    ARRAY['Google Ads', 'Digital Marketing', 'SEO']
),

-- WRITING AND TRANSLATION

(
    'nour',
    'Bilingual Company Website Content',
    'Write engaging English and Arabic website content for a growing consulting company.',
    'Writing & Translation',
    400, 7, 20,
    ARRAY['Content Writing', 'Arabic Translation', 'English Translation']
),

(
    'dalia',
    'Health and Lifestyle Blog Articles',
    'Write eight well-researched lifestyle articles with SEO-friendly headlines and engaging content.',
    'Writing & Translation',
    320, 6, 18,
    ARRAY['Content Writing', 'SEO', 'Proofreading']
),

-- PHOTOGRAPHY

(
    'maya',
    'Luxury Hotel Photography',
    'Produce professional photographs of hotel rooms, restaurants and guest facilities for promotional use.',
    'Photography',
    850, 7, 21,
    ARRAY['Photography', 'Adobe Lightroom', 'Adobe Photoshop']
),

(
    'karim',
    'Jewelry Product Photography',
    'Capture high-resolution photographs of a jewelry collection for an online catalog.',
    'Photography',
    500, 5, 16,
    ARRAY['Product Photography', 'Photography', 'Adobe Lightroom']
),

-- VIDEO AND ANIMATION

(
    'dalia',
    'Animated Startup Explainer Video',
    'Produce a 60-second animated video introducing a startup and explaining its services.',
    'Video & Animation',
    800, 7, 24,
    ARRAY['Motion Graphics', 'After Effects', 'Video Editing']
),

(
    'maya',
    'Boutique Hotel Promotional Film',
    'Create a cinematic promotional video highlighting hotel facilities and guest experiences.',
    'Video & Animation',
    1100, 8, 30,
    ARRAY['Videography', 'Video Editing', 'Adobe Premiere Pro']
),

-- ARCHITECTURE AND INTERIOR DESIGN

(
    'maya',
    'Modern Apartment Interior Design',
    'Develop a modern apartment interior concept with furniture layouts, mood boards and 3D renders.',
    'Architecture & Interior Design',
    1300, 10, 35,
    ARRAY['Interior Design', 'SketchUp', '3D Rendering']
),

(
    'karim',
    'Coffee Shop Space Planning',
    'Create a functional coffee shop layout that balances customer comfort and efficient space usage.',
    'Architecture & Interior Design',
    850, 7, 25,
    ARRAY['Space Planning', 'AutoCAD', 'Interior Design']
),

-- FINANCE AND ACCOUNTING

(
    'karim',
    'Small Business Financial Planning',
    'Prepare an Excel financial model covering expenses, monthly cash flow and annual budget projections.',
    'Finance & Accounting',
    500, 6, 21,
    ARRAY['Excel', 'Financial Analysis', 'Budgeting']
),

-- DATA AND ANALYTICS

(
    'karim',
    'Customer Behavior Analytics Dashboard',
    'Analyze customer purchase patterns and create an interactive dashboard showing useful business insights.',
    'Data & Analytics',
    650, 7, 24,
    ARRAY['Power BI', 'Data Visualization', 'Excel']
),

-- EDUCATION

(
    'nour',
    'Interactive Mathematics Learning Resources',
    'Create illustrated mathematics worksheets, practice exercises and interactive learning activities for middle school students.',
    'Education & Tutoring',
    350, 6, 18,
    ARRAY['Curriculum Design', 'Tutoring', 'Canva']
);


-- Insert projects using existing client profile IDs.

INSERT INTO projects (
    client_id,
    title,
    description,
    category,
    budget,
    currency,
    application_deadline,
    delivery_deadline,
    status,
    created_at,
    updated_at
)
SELECT
    ui.id,
    ap.title,
    ap.description,
    ap.category,
    ap.budget,
    'USD',
    NOW() + ap.application_days * INTERVAL '1 day',
    NOW() + ap.delivery_days * INTERVAL '1 day',
    'open',
    NOW(),
    NOW()
FROM additional_projects ap
JOIN users_account ua
    ON ua.email = 'demo.' || ap.owner || '@example.com'
JOIN users_info ui
    ON ui.account_id = ua.id
WHERE 'client' = ANY(ua.role)
AND NOT EXISTS (
    SELECT 1
    FROM projects p
    WHERE p.client_id = ui.id
    AND p.title = ap.title
);


-- Associate each project with its required skills.

INSERT INTO project_skills (project_id, skill_id)
SELECT
    p.id,
    s.id
FROM additional_projects ap
JOIN users_account ua
    ON ua.email = 'demo.' || ap.owner || '@example.com'
JOIN users_info ui
    ON ui.account_id = ua.id
JOIN projects p
    ON p.client_id = ui.id
    AND p.title = ap.title
CROSS JOIN LATERAL UNNEST(ap.required_skills) AS required(skill_name)
JOIN skills s
    ON LOWER(TRIM(s.name)) = LOWER(TRIM(required.skill_name))
WHERE 'client' = ANY(ua.role)
ON CONFLICT (project_id, skill_id) DO NOTHING;

COMMIT;