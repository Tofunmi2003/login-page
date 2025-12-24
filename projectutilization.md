# AuditPro - Project Documentation

## 1. About the App
**AuditPro** is a modern, web-based SEO and Security Audit dashboard designed to help users analyze websites for vulnerabilities, performance issues, and SEO health. It provides a sleek, glassmorphism-inspired interface for managing audit projects and generating professional reports.

## 2. Problem It Solving
Website owners and developers often struggle to identify technical SEO issues and security vulnerabilities without expensive enterprise tools. AuditPro solves this by providing:
- **Instant Insights**: Quick scanning of URLs to detect common issues.
- **Simplified Reporting**: Automatic generation of PDF reports that are easy to understand.
- **Centralized Management**: A dashboard to track audit history and project health over time.
- **User-Friendly Experience**: A focus on design (Glassmorphism) to make technical data approachable and visually appealing.

## 3. Key Features
### Authentication & Onboarding
- **Secure Login/Signup**: Support for Local Email/Password and Google OAuth.
- **Enhanced Onboarding**: Custom "Welcome Onboard" glassmorphism popup with jet animation upon successful signup.
- **Session Management**: Persistent sessions using Passport.js and MongoDB.

### Dashboard & Auditing
- **Real-time Notifications**: Custom dropdown notification system (replacing browser alerts) for system events.
- **Audit Execution**: Input a URL to trigger a scan (simulated/integrated scanner logic).
- **Health Score**: Visual circular progress bar showing the site's health score.
- **Audit History**: Table view of all previous scans with status and scores.
- **PDF Export**: One-click generation of detailed PDF reports for any audit.
- **Project grouping**: Automatically groups audits by domain in the "Projects" view.

### Settings & Personalization
- **Profile Management**: Update Display Name and Profile Picture (supports Image URL or Local File Upload via Base64).
- **Security**: Change Password functionality with current password verification.
- **Theme Support**: Full Dark Mode (default) and Light Mode toggle, accessible from Login and Dashboard. Automatically syncs with device system preferences.

## 4. Methods & Languages Used
The project is built using a robust **MERN-like stack** (excluding React for Vanilla JS) to ensure performance and simplicity.

### Frontend
- **HTML5**: Semantic structure for semantic and accessible content.
- **CSS3**: Custom "Glassmorphism" design system using CSS variables, Flexbox, and Grid. No external CSS frameworks (Tailwind/Bootstrap) were used, ensuring a unique custom look.
- **Vanilla JavaScript**: Client-side logic for DOM manipulation, AJAX/Fetch API calls, and UI interactivity.
- **Libraries**:
    - `RemixIcon`: For consistent, high-quality iconography.
    - `jsPDF` & `autoTable`: For client-side PDF generation.

### Backend
- **Node.js**: Runtime environment.
- **Express.js**: Web server framework for handling API routes and page serving.
- **SSR/Static Serving**: The backend serves static HTML/CSS/JS files directly from the `public` directory.

### Database
- **MongoDB**: NoSQL database for storing User profiles and Audit records.
- **Mongoose**: ODM library for schema definition and data validation.

### Security
- **Bcrypt**: For hashing and salting user passwords.
- **Passport.js**: For handling authentication strategies (Local, Google).
- **Express-Session**: For maintaining server-side user sessions.
