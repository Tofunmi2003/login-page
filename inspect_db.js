const mongoose = require('mongoose');
require('dotenv').config();

// Define Schemas (must match server.js)
const UserSchema = new mongoose.Schema({
    googleId: String,
    displayName: String,
    email: { type: String, unique: true },
    password: { type: String },
    photos: [Object],
    createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', UserSchema);

const AuditSchema = new mongoose.Schema({
    userId: String,
    url: String,
    timestamp: { type: Date, default: Date.now },
    score: Number,
    vulnerabilities: [Object],
    meta: Object
});
const Audit = mongoose.model('Audit', AuditSchema);

const run = async () => {
    try {
        const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/auditpro';
        console.log(`Connecting to: ${uri}...`);

        await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
        console.log('✅ Connected to MongoDB successfully.\n');

        // Fetch Users
        const users = await User.find().sort({ createdAt: -1 });
        console.log(`--- USERS FOUND: ${users.length} ---`);
        users.forEach(u => {
            console.log(`ID: ${u._id}`);
            console.log(`Email: ${u.email}`);
            console.log(`Created: ${u.createdAt}`);
            console.log('---------------------------');
        });

        // Fetch Audits
        const audits = await Audit.find().sort({ timestamp: -1 });
        console.log(`\n--- AUDITS FOUND: ${audits.length} ---`);
        audits.forEach(a => {
            console.log(`ID: ${a._id}`);
            console.log(`URL: ${a.url}`);
            console.log(`Score: ${a.score}`);
            console.log(`Date: ${a.timestamp}`);
            console.log('---------------------------');
        });

    } catch (err) {
        console.error('❌ Connection Error:', err.message);
    } finally {
        await mongoose.connection.close();
        console.log('\nConnection closed.');
    }
};

run();
