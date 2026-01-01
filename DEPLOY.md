# Deployment Guide: AuditPro on Vercel

This guide outlines the steps to deploy the AuditPro application to Vercel. Because Vercel is a serverless platform, there are specific requirements for the database and environment variables.

## Prerequisites

1.  **Vercel Account**: Sign up at [vercel.com](https://vercel.com).
2.  **GitHub Account**: Required for "GitOps" deployment (simplest method).
3.  **MongoDB Atlas Account**: Required for the cloud database.

---

## Step 1: Prepare the Code

1.  **Push to GitHub**:
    *   Initialize git if you haven't: `git init`
    *   Add files: `git add .`
    *   Commit: `git commit -m "Ready for deploy"`
    *   Create a restart repository on GitHub and push your code there.

---

## Step 2: Set up Cloud Database (MongoDB Atlas)

Since Vercel cannot run a local MongoDB, you must use a cloud provider.

1.  Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) and register.
2.  Create a free **M0 Sandbox** cluster.
3.  **Network Access**: Allow access from anywhere (IP `0.0.0.0/0`) since Vercel IPs change.
4.  **Database Access**: Create a database user (username/password).
5.  **Get Connection String**:
    *   Click "Connect" -> "Connect your application".
    *   Copy the string (e.g., `mongodb+srv://<username>:<password>@cluster0.mongodb.net/?retryWrites=true&w=majority`).
    *   Replace `<password>` with your actual password.

---

## Step 3: Deploy to Vercel

1.  Go to your [Vercel Dashboard](https://vercel.com/dashboard).
2.  Click **"Add New..."** -> **"Project"**.
3.  Import your **GitHub Repository**.
4.  **Configure Project**:
    *   **Framework Preset**: Select "Other" (or leave default, Vercel detects Node.js).
    *   **Root Directory**: Leave as `./`.
    *   **Build Command**: Leave empty (or `npm install` is auto-detected).
    *   **Output Directory**: Leave empty.

5.  **Environment Variables** (Crucial!):
    Expand the **Environment Variables** section and add the following:

    | Key | Value |
    | :--- | :--- |
    | `MONGO_URI` | Your MongoDB Atlas connection string (from Step 2). |
    | `SESSION_SECRET` | A long random string (e.g., `my_super_secret_session_key_123`). |
    | `GOOGLE_CLIENT_ID` | Your Google OAuth Client ID. |
    | `GOOGLE_CLIENT_SECRET` | Your Google OAuth Client Secret. |
    | `GOOGLE_CALLBACK_URL` | `https://<your-project-name>.vercel.app/auth/google/callback` (Update this in Google Cloud Console too!). |

6.  Click **Deploy**.

---

## Step 4: Final Configuration

1.  **Update Google Cloud Console**:
    *   Go to your Google Cloud Console Credentials.
    *   Edit your OAuth Client.
    *   Add your new Vercel domain (e.g., `https://auditpro.vercel.app`) to "Authorized JavaScript origins".
    *   Add `https://auditpro.vercel.app/auth/google/callback` to "Authorized redirect URIs".

2.  **Test**:
    *   Open your Vercel URL.
    *   Try logging in (this tests the database connection).
    *   Try running an audit.

## Troubleshooting

-   **500 Errors**: Check Vercel **Logs** tab. It often indicates a database connection failure (check IP whitelist in Atlas) or missing Environment Variables.
-   **Login Fails**: Ensure `GOOGLE_CALLBACK_URL` matches exactly in both Vercel Envs and Google Cloud Console.

---

## Updating the Deployment

To publish new changes (like the responsive design updates):

### Option 1: Git (Recommended)
1.  Save your changes.
2.  Commit and push to GitHub:
    ```bash
    git add .
    git commit -m "Update responsive design"
    git push origin main
    ```
3.  Vercel detects the push and **automatically redeploys** within minutes.

### Option 2: Vercel CLI (Manual)
If you installed the Vercel CLI:
1.  Run: `vercel --prod`
2.  Wait for the build to finish.
