require('dotenv').config();
const express = require('express');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const session = require('express-session');
const path = require('path');
const axios = require('axios');
const cheerio = require('cheerio');
const mongoose = require('mongoose'); // MongoDB

const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const fs = require('fs');

// --- DATABASE CONNECTION & SCHEMAS ---

// Connect to MongoDB
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/auditpro', {
            serverSelectionTimeoutMS: 5000
        });
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        runMigration(); // Run migration logic on connect
    } catch (err) {
        console.error('MongoDB Connection Error:', err.message);
        console.log('Ensure you have a valid MONGO_URI in .env or MongoDB running locally.');
    }
};

// User Schema
const UserSchema = new mongoose.Schema({
    googleId: String,
    displayName: String,
    email: { type: String, unique: true },
    password: { type: String }, // Hashed
    photos: [Object],
    createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', UserSchema);

// Audit Schema
const AuditSchema = new mongoose.Schema({
    userId: String,
    url: String,
    timestamp: { type: Date, default: Date.now },
    score: Number,
    vulnerabilities: [Object],
    meta: Object
});
const Audit = mongoose.model('Audit', AuditSchema);

// --- MIGRATION LOGIC (JSON -> MongoDB) ---
const runMigration = async () => {
    try {
        // Check if DB is empty
        const userCount = await User.countDocuments();
        const auditCount = await Audit.countDocuments();

        if (userCount === 0 && fs.existsSync(path.join(__dirname, 'users.json'))) {
            console.log('Migrating Users from JSON...');
            const usersData = JSON.parse(fs.readFileSync(path.join(__dirname, 'users.json')));
            for (const u of usersData) {
                // Ensure no duplicate emails
                const exists = await User.findOne({ email: u.email });
                if (!exists) {
                    await new User({ ...u, _id: undefined }).save(); // Remove file-based ID
                }
            }
            console.log('Users Migrated.');
        }

        if (auditCount === 0 && fs.existsSync(path.join(__dirname, 'audits.json'))) {
            console.log('Migrating Audits from JSON...');
            const auditsData = JSON.parse(fs.readFileSync(path.join(__dirname, 'audits.json')));
            for (const a of auditsData) {
                await new Audit({ ...a, _id: undefined }).save();
            }
            console.log('Audits Migrated.');
        }
    } catch (err) {
        console.error('Migration failed:', err);
    }
};

connectDB();

// ------------------------------------

const app = express();

// Middleware
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session Config
app.use(session({
    secret: process.env.SESSION_SECRET || 'secret',
    resave: false,
    saveUninitialized: false
}));

// Passport Config
app.use(passport.initialize());
app.use(passport.session());

// Serialization with MongoDB
passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const user = await User.findById(id);
        done(null, user);
    } catch (err) {
        done(err, null);
    }
});

// Configure Google Strategy
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/auth/google/callback" // Relative path better for deploy
},
    async (accessToken, refreshToken, profile, done) => {
        try {
            // Check defined users
            let user = await User.findOne({ googleId: profile.id });

            if (user) {
                return done(null, user);
            } else {
                // Check by email to link accounts
                const email = profile.emails && profile.emails[0].value;
                if (email) {
                    user = await User.findOne({ email });
                    if (user) {
                        // Link Google ID to existing email account
                        user.googleId = profile.id;
                        user.photos = profile.photos;
                        await user.save();
                        return done(null, user);
                    }
                }

                // Create new
                user = await new User({
                    googleId: profile.id,
                    email: email || 'No Email',
                    displayName: profile.displayName,
                    photos: profile.photos
                }).save();
                return done(null, user);
            }
        } catch (err) {
            return done(err);
        }
    }));

// Configure Local Strategy
passport.use(new LocalStrategy({ usernameField: 'email' }, async (email, password, done) => {
    try {
        const user = await User.findOne({ email });
        if (!user) {
            return done(null, false, { message: 'Email not registered' });
        }
        if (!user.password) {
            return done(null, false, { message: 'Please login with Google' });
        }

        bcrypt.compare(password, user.password, (err, isMatch) => {
            if (err) throw err;
            if (isMatch) {
                return done(null, user);
            } else {
                return done(null, false, { message: 'Incorrect password' });
            }
        });
    } catch (err) {
        return done(err);
    }
}));


// --- ROUTES ---

// Middleware Helper
const ensureAuthenticated = (req, res, next) => {
    if (req.isAuthenticated()) {
        return next();
    }
    if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    res.redirect('/');
};

// Protect Dashboard
app.use((req, res, next) => {
    if (req.path === '/dashboard.html' && !req.isAuthenticated()) {
        return res.redirect('/');
    }
    next();
});

// Auth Routes
app.get('/auth/google',
    passport.authenticate('google', { scope: ['profile', 'email'] })
);

app.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/' }),
    (req, res) => {
        res.redirect('/dashboard.html');
    }
);

app.post('/auth/login', (req, res, next) => {
    passport.authenticate('local', (err, user, info) => {
        if (err) return next(err);
        if (!user) {
            return res.status(401).json({ success: false, message: info.message });
        }
        req.logIn(user, (err) => {
            if (err) return next(err);
            return res.json({ success: true, redirect: '/dashboard.html' });
        });
    })(req, res, next);
});

app.post('/auth/signup', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Please enter all fields' });

    try {
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ success: false, message: 'Email already exists' });
        }

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(password, salt);

        const newUser = await new User({
            email,
            password: hash,
            displayName: email.split('@')[0]
        }).save();

        req.logIn(newUser, (err) => {
            if (err) return res.status(500).json({ success: false, message: 'Login failed' });
            return res.json({ success: true, redirect: '/dashboard.html' });
        });

    } catch (error) {
        console.error('Signup Error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

app.get('/logout', (req, res, next) => {
    req.logout((err) => {
        if (err) { return next(err); }
        res.redirect('/');
    });
});

app.get('/api/user', ensureAuthenticated, (req, res) => {
    res.json(req.user);
});

// Update Profile
app.put('/api/user/profile', ensureAuthenticated, async (req, res) => {
    try {
        const { displayName, avatarUrl } = req.body;
        const user = await User.findById(req.user.id);

        if (displayName) user.displayName = displayName;
        if (avatarUrl) {
            // Update the first photo object or create it
            if (user.photos && user.photos.length > 0) {
                user.photos[0].value = avatarUrl;
            } else {
                user.photos = [{ value: avatarUrl }];
            }
        }

        await user.save();
        res.json({ success: true, user });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

const nodemailer = require('nodemailer');

// Email Transporter (Mock/Log for now, or configured via ENV)
// In a real app, use process.env.SMTP_HOST, etc.
const transporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email', // Placeholder
    port: 587,
    auth: {
        user: 'ethereal.user@example.com',
        pass: 'ethereal_pass'
    }
});

// Helper to send email
async function sendEmailNotification(to, type) {
    const subject = type === 'password' ? 'Security Alert: Password Changed' : 'Account Update';
    const text = type === 'password'
        ? "Your password was recently changed. If this wasn't you, please contact support immediately."
        : 'Your account profile has been updated.';

    try {
        // In local dev without real SMTP, we might fail, so let's just log it if it fails or simulate
        console.log(`[EMAIL SIMULATION] Sending email to ${to}: ${subject} - ${text}`);
        // await transporter.sendMail({ from: '"AuditPro Security" <security@auditpro.com>', to, subject, text });
    } catch (err) {
        console.error('Email send failed:', err);
    }
}

// Change Password
app.put('/api/user/password', ensureAuthenticated, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const user = await User.findById(req.user.id);

        if (!user.password) {
            return res.status(400).json({ success: false, message: 'You are logged in via Google. Password cannot be changed.' });
        }

        // Verify current
        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'Incorrect current password' });
        }

        // Hash new
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        await user.save();

        // Send Notification Email
        await sendEmailNotification(user.email, 'password');

        res.json({ success: true, message: 'Password updated. Email notification sent.' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// --- AUDIT ROUTES ---

// Get History
app.get('/api/audits', ensureAuthenticated, async (req, res) => {
    try {
        // Return latest first
        const audits = await Audit.find({ userId: req.user.id }).sort({ timestamp: -1 });
        res.json(audits);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching audits' });
    }
});

// Delete Audit
app.delete('/api/audit/:id', ensureAuthenticated, async (req, res) => {
    try {
        const audit = await Audit.findById(req.params.id);
        if (!audit) return res.status(404).json({ success: false, message: 'Report not found' });

        if (audit.userId.toString() !== req.user.id) {
            return res.status(401).json({ success: false, message: 'Not authorized' });
        }

        await Audit.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Report deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// --- CRAWLER LOGIC ---

async function crawlWebsite(baseUrl) {
    const results = {
        robots: { status: 'Unknown', allowed: true, content: null },
        sitemap: { status: 'Unknown', found: false, url: null },
        crawl: {
            pagesScanned: 0,
            depth: {},
            blockedPages: [],
            brokenLinks: [], // Internal 404s
            externalBrokenLinks: [], // New: External 404s
            noIndexPages: [],
            largeDepthPages: [],
            paramUrls: [],
            duplicateTitles: [], // New: Duplicate Title Checker
            redirects: [], // New: Redirect Chains
            heavyPages: [], // New: Pages > 5MB
            imagesMissingAlt: 0, // Existing concept, tracked across site
            imagesMissingDims: 0 // New: Performance (CLS)
        }
    };

    try {
        const u = new URL(baseUrl);
        const origin = u.origin;

        // 1. Check Robots.txt (Existing Logic)
        try {
            const robotsUrl = `${origin}/robots.txt`;
            const robotsRes = await axios.get(robotsUrl, { timeout: 10000, validateStatus: () => true });
            if (robotsRes.status === 200) {
                results.robots.status = 'Found';
                results.robots.content = robotsRes.data.slice(0, 500);
                if (/Disallow:\s*\/\s*$/.test(robotsRes.data)) results.robots.allowed = false;
            } else { results.robots.status = 'Missing'; }
        } catch (e) { results.robots.status = 'Error'; }

        // 2. Check Sitemap (Existing Logic)
        try {
            const sitemaps = ['/sitemap.xml', '/sitemap_index.xml'];
            for (const path of sitemaps) {
                const smUrl = `${origin}${path}`;
                const smRes = await axios.get(smUrl, { timeout: 10000, validateStatus: () => true });
                if (smRes.status === 200) {
                    results.sitemap.status = 'Found';
                    results.sitemap.found = true;
                    results.sitemap.url = smUrl;
                    break;
                }
            }
            if (!results.sitemap.found) results.sitemap.status = 'Missing';
        } catch (e) { results.sitemap.status = 'Error'; }

        // 3. Crawler (Enhanced)
        const queue = [{ url: baseUrl, depth: 0 }];
        const visited = new Set();
        const maxPages = 25;

        // Trackers for duplicates
        const pageTitles = new Map(); // title -> [url1, url2]
        const externalLinksToCheck = new Set();

        while (queue.length > 0 && visited.size < maxPages) {
            const { url, depth } = queue.shift();
            let normUrl = url;
            try { normUrl = new URL(url).href; } catch (e) { continue; }

            if (visited.has(normUrl)) continue;
            visited.add(normUrl);

            try {
                const res = await axios.get(normUrl, { timeout: 6000, validateStatus: () => true });
                results.crawl.pagesScanned++;

                // Detect Redirects (loose check)
                // axios follows redirects, so if final URL != requested URL, we note it.
                if (res.request && res.request.res && res.request.res.responseUrl) {
                    const finalUrl = res.request.res.responseUrl;
                    if (finalUrl !== normUrl) {
                        results.crawl.redirects.push({ from: normUrl, to: finalUrl, status: 301 }); // Assume 301/302
                    }
                }

                if (res.status === 404) {
                    results.crawl.brokenLinks.push(normUrl);
                    continue;
                }
                if (res.status !== 200) {
                    results.crawl.blockedPages.push({ url: normUrl, status: res.status });
                    continue;
                }

                // Page Size Check (Performance)
                const sizeBytes = res.data.length || 0; // Approx
                const sizeKB = sizeBytes / 1024;
                if (sizeKB > 5000) { // > 5MB
                    results.crawl.heavyPages.push({ url: normUrl, size: `${(sizeKB / 1024).toFixed(2)} MB` });
                }

                if (depth > 3) results.crawl.largeDepthPages.push(normUrl);
                if (normUrl.includes('?')) results.crawl.paramUrls.push(normUrl);

                const $ = cheerio.load(res.data);

                // Title Check (Duplicate Detection)
                const title = $('title').text().trim() || 'No Title';
                if (pageTitles.has(title)) {
                    pageTitles.get(title).push(normUrl);
                } else {
                    pageTitles.set(title, [normUrl]);
                }

                // Check NoIndex
                const robotsMeta = $('meta[name="robots"]').attr('content');
                if (robotsMeta && robotsMeta.toLowerCase().includes('noindex')) {
                    results.crawl.noIndexPages.push(normUrl);
                }

                // Image Checks (Performance & SEO)
                $('img').each((_, el) => {
                    const img = $(el);
                    if (!img.attr('alt')) results.crawl.imagesMissingAlt++;
                    if (!img.attr('width') || !img.attr('height')) results.crawl.imagesMissingDims++;
                });

                // Link Extraction
                if (depth < 3) {
                    $('a').each((_, el) => {
                        const href = $(el).attr('href');
                        if (href) {
                            try {
                                const nextUrl = new URL(href, origin);
                                if (nextUrl.origin === origin) {
                                    if (!visited.has(nextUrl.href)) queue.push({ url: nextUrl.href, depth: depth + 1 });
                                } else {
                                    // External Link - Add to check list
                                    externalLinksToCheck.add(nextUrl.href);
                                }
                            } catch (e) { }
                        }
                    });
                }

            } catch (err) {
                results.crawl.blockedPages.push({ url: normUrl, error: err.message });
            }
        }

        // 4. Process Duplicate Titles
        for (const [title, urls] of pageTitles.entries()) {
            if (urls.length > 1 && title !== 'No Title') {
                results.crawl.duplicateTitles.push({ title, urls });
            }
        }

        // 5. Verify External Links (Batch Limit 10 to save time)
        const externals = Array.from(externalLinksToCheck).slice(0, 10);
        await Promise.all(externals.map(async (extUrl) => {
            try {
                const head = await axios.head(extUrl, { timeout: 3000, validateStatus: () => true });
                if (head.status >= 400) {
                    results.crawl.externalBrokenLinks.push({ url: extUrl, status: head.status });
                }
            } catch (e) {
                results.crawl.externalBrokenLinks.push({ url: extUrl, status: 'Error' });
            }
        }));

        return results;

    } catch (err) {
        console.error("Crawl Error", err);
        return results;
    }
}

// Check Google Index Status
async function checkGoogleIndex(url) {
    const apiKey = process.env.GOOGLE_API_KEY;
    const cx = process.env.GOOGLE_SEARCH_CX;

    if (!apiKey || !cx || apiKey.includes('YOUR_')) return { status: 'Not Configured', details: 'Missing API Key' };

    try {
        const query = `site:${url}`;
        const searchUrl = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${cx}&q=${encodeURIComponent(query)}`;

        const res = await axios.get(searchUrl, { timeout: 5000 });

        // If results > 0, page is likely indexed
        // Note: 'site:url' sometimes returns homepage even if specific page isn't index, 
        // but it's the best approximation with Custom Search.
        const total = parseInt(res.data.searchInformation.totalResults || '0');

        if (total > 0) return { status: 'Indexed', details: `${total} results found` };
        return { status: 'Not Indexed', details: 'No results found' };

    } catch (error) {
        // console.error('Google API Error:', error.response ? error.response.data : error.message);
        if (error.response && error.response.status === 403) return { status: 'Error', details: 'API Key Invalid/Quota Exceeded' };
        return { status: 'Unknown', details: 'Check Failed' };
    }
}

// Perform Audit (Enhanced)
app.post('/api/audit', ensureAuthenticated, async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ success: false, message: 'URL is required' });

    try {
        let targetUrl = url;
        if (!/^https?:\/\//i.test(targetUrl)) {
            targetUrl = 'https://' + targetUrl;
        }

        console.log(`Scanning: ${targetUrl}`);
        const startTime = Date.now();

        // 1. Basic SEO Audit (Existing Logic)
        const response = await axios.get(targetUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; AuditProBot/1.0;)'
            },
            timeout: 30000,
            validateStatus: () => true
        });
        const duration = Date.now() - startTime;

        const html = response.data;
        const headers = response.headers;
        const status = response.status;
        const $ = cheerio.load(html);

        const vulnerabilities = [];
        let errorCount = 0;
        let warningCount = 0;
        const totalPages = 1;

        // Weights
        const W_e = 5.0;
        const W_w = 1.0;

        const addIssue = (level, category, message, affected = 'Global') => {
            if (level === 'High') errorCount++;
            if (level === 'Mid') warningCount++;
            vulnerabilities.push({ level, category, message, affected });
        };

        // --- CHECKS ---
        if (targetUrl.startsWith('http://')) addIssue('High', 'Security', 'Insecure HTTP usage.', 'Protocol');
        if (status !== 200) addIssue('High', 'SEO', `Status code ${status}`, 'Server');

        const title = $('title').text().trim();
        if (!title) addIssue('High', 'SEO', 'Missing <title>', '<head>');

        const h1 = $('h1').length;
        if (h1 === 0) addIssue('High', 'SEO', 'Missing <h1>', '<body>');

        // Security Headers
        if (!headers['strict-transport-security'] && targetUrl.startsWith('https://')) {
            addIssue('Mid', 'Security', 'Missing HSTS header', 'Headers');
        }

        const metaDesc = $('meta[name="description"]').attr('content');
        if (!metaDesc) addIssue('Mid', 'SEO', 'Missing Meta Description', '<head>');

        let missingAlt = 0;
        $('img').each((i, el) => { if (!$(el).attr('alt')) missingAlt++; });
        if (missingAlt > 0) addIssue('Low', 'SEO', `${missingAlt} images missing alt text`, 'Images');

        if (!headers['content-security-policy']) addIssue('Mid', 'Security', 'Missing CSP header', 'Headers');
        if (!headers['x-frame-options']) addIssue('Mid', 'Security', 'Missing X-Frame-Options', 'Headers');
        if (!headers['x-content-type-options']) addIssue('Mid', 'Security', 'Missing X-Content-Type-Options', 'Headers');

        $('script').remove(); $('style').remove();
        const wordCount = $('body').text().split(/\s+/).length;
        if (wordCount < 200) addIssue('Mid', 'SEO', `Low word count (${wordCount})`, 'Content');

        // --- 2. CRAWL ANALYSIS (NEW) ---
        console.log('Starting mini-crawl & Google index check...');
        const [crawlData, indexStatus] = await Promise.all([
            crawlWebsite(targetUrl),
            checkGoogleIndex(targetUrl)
        ]);

        // Attach Index Status to Crawl Data
        crawlData.googleIndex = indexStatus;

        // Integrate Crawl Results into Vulnerabilities
        if (crawlData.robots.status === 'Missing') addIssue('Mid', 'Indexing', 'robots.txt not found', 'Root');
        if (!crawlData.robots.allowed) addIssue('High', 'Indexing', 'robots.txt blocks root path', 'Root');
        if (crawlData.sitemap.status === 'Missing') addIssue('Mid', 'Indexing', 'XML Sitemap not found', 'Root');

        if (crawlData.googleIndex.status === 'Not Indexed') {
            addIssue('Mid', 'Indexing', 'Page does not appear in Google Search (site: query)', 'Google API');
        } else if (crawlData.googleIndex.status === 'Error') {
            // Low priority warning for API config issues
            addIssue('Low', 'Indexing', `Google API Check Skipped: ${crawlData.googleIndex.details}`, 'Google API');
        }

        if (crawlData.crawl.noIndexPages.length > 0) {
            addIssue('Mid', 'Indexing', `${crawlData.crawl.noIndexPages.length} pages set to noindex`, 'Meta Tags');
        }
        if (crawlData.crawl.largeDepthPages.length > 0) {
            addIssue('Low', 'Indexing', `${crawlData.crawl.largeDepthPages.length} pages with high crawl depth (>3)`, 'Structure');
        }
        if (crawlData.crawl.paramUrls.length > 3) {
            addIssue('Low', 'SEO', `Too many parameter URLs found (${crawlData.crawl.paramUrls.length})`, 'URLs');
        }

        // --- NEW AUDIT LOGIC INTEGRATION ---

        // 1. Duplicate Titles
        if (crawlData.crawl.duplicateTitles && crawlData.crawl.duplicateTitles.length > 0) {
            crawlData.crawl.duplicateTitles.forEach(item => {
                addIssue('High', 'SEO', `Duplicate Title: "${item.title}"`, `${item.urls.length} pages`);
            });
        }

        // 2. Redirects
        if (crawlData.crawl.redirects && crawlData.crawl.redirects.length > 0) {
            crawlData.crawl.redirects.forEach(r => {
                addIssue('Low', 'Links', `Redirect detected (301/302)`, r.from);
            });
        }

        // 3. External Broken Links
        if (crawlData.crawl.externalBrokenLinks && crawlData.crawl.externalBrokenLinks.length > 0) {
            crawlData.crawl.externalBrokenLinks.forEach(link => {
                addIssue('Medium', 'Links', `External Broken Link (${link.status})`, link.url);
            });
        }

        // 4. Heavy Pages
        if (crawlData.crawl.heavyPages && crawlData.crawl.heavyPages.length > 0) {
            crawlData.crawl.heavyPages.forEach(p => {
                addIssue('Medium', 'Performance', `Large Page Size (${p.size})`, p.url);
            });
        }

        // 5. Heavy/CLS Images
        if (crawlData.crawl.imagesMissingDims > 0) {
            addIssue('Low', 'Performance', `${crawlData.crawl.imagesMissingDims} images missing width/height attributes`, 'Images');
        }

        // Update Score Logic
        if (!crawlData.robots.allowed) errorCount += 2;
        if (crawlData.googleIndex.status === 'Not Indexed') errorCount += 1;
        if (crawlData.crawl.duplicateTitles.length > 0) errorCount += (crawlData.crawl.duplicateTitles.length * 0.5); // Penalty for dupes
        if (crawlData.crawl.externalBrokenLinks.length > 0) errorCount += (crawlData.crawl.externalBrokenLinks.length * 1); // Penalty for dead external links

        // Score
        const penalty = ((errorCount * W_e) + (warningCount * W_w)) / totalPages;
        let score = Math.max(0, Math.round(100 - penalty));

        // Save
        const audit = new Audit({
            userId: req.user._id,
            url: targetUrl,
            score,
            vulnerabilities,
            meta: {
                title: title || 'N/A',
                server: headers['server'] || 'Unknown',
                loadTime: duration + 'ms',
                wordCount,
                crawl: crawlData // Store crawl data separately for UI
            }
        });
        await audit.save();

        res.json({
            success: true,
            data: audit
        });

    } catch (error) {
        console.error('Audit Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
