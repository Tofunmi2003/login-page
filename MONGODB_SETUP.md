# MongoDB Atlas Setup Guide

This guide details exactly how to create a cloud database for your Vercel project.

## 1. Create an Account & Cluster
1.  Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register).
2.  Sign up (Google Sign-in is easiest).
3.  You will be prompted to "Deploy a database".
    *   **Choose configuration**: Select **M0 / Shared** (The FREE tier).
    *   **Provider**: AWS (default is fine).
    *   **Region**: Choose the one closest to you (e.g., N. Virginia).
    *   **Name**: Leave as `Cluster0` or name it `AuditProDB`.
    *   Click **Create Deployment**.

## 2. Security Quickstart (Crucial Step)
You will see a "Security Quickstart" screen.

### Authentication (Database User)
1.  **Username**: `admin` (or any name).
2.  **Password**: Click "Autogenerate Secure Password" (or type one).
    *   **IMPORTANT**: **COPY THIS PASSWORD NOW**. You cannot see it later.
3.  Click **Create Database User**.

### Network Access (IP Whitelist)
1.  Scroll down to "IP Access List".
2.  Click **Add Current IP Address** (This lets *you* connect from home).
3.  **FOR VERCEL**: You must verify access from anywhere, because Vercel servers have dynamic IPs.
    *   Click **Add IP Address** again (or "Edit" later).
    *   Select **Allow Access from Anywhere** (or enter `0.0.0.0/0`).
    *   *Note: In a high-security enterprise app, this is discouraged, but for Vercel hobby projects, this is the standard method.*
4.  Click **Finish and Close**.

## 3. Get the Connection String
1.  Go to your **Database** dashboard (click "Database" on the left sidebar).
2.  Click the **Connect** button on your Cluster card.
3.  Select **Drivers**.
4.  **Driver**: Node.js.
5.  **Version**: 5.5 or later (default is fine).
6.  **Copy the Connection String**. It looks like this:
    ```
    mongodb+srv://admin:<db_password>@cluster0.p8xyz.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
    ```

## 4. Final Prep for Vercel
1.  Paste that string into a notepad.
2.  Replace `<db_password>` with the password you copied in Step 2.
    *   Example: If password is `toast123`, the string becomes `mongodb+srv://admin:toast123@...`
3.  **This is your `MONGO_URI`**. You will use this in the Vercel Project Settings.
